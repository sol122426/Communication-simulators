/**
 * Real-time Web Audio API engine for the Voice and Noise Effect Simulation.
 * Uses immutable clean voice samples, exact mathematical AWGN mixing,
 * and shared linear headroom scaling to prevent DAC clipping across all SNRs.
 */

import {
  VOICE_PRESETS,
  extractCleanVoiceData,
  generateUnitGaussianNoise,
  mixVoiceWithAwgn,
  computeSafeHeadroomScale,
} from './voiceNoiseMath.js';

class VoiceNoiseAudioEngine {
  constructor() {
    this.ctx = null;
    this.headroomGain = null;
    this.volumeGain = null;
    this.activeSource = null;

    this.presetCache = {};
    this.loadPromises = {};
    this.lastError = null;

    this.activePlayer = null; // null | 'clean' | 'noisy'
    this.isPlaying = false;
    this.volume = 0.85;

    this.startCtxTime = 0;
    this.startOffsetSec = 0;
    this.currentDuration = 0;
    this.headroomScale = 1;

    this.onEndedCallback = null;
  }

  ensureContext() {
    if (this.ctx) return true;
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) {
        this.lastError = 'Web Audio API is not supported in this browser.';
        return false;
      }
      this.ctx = new AudioCtx();
      this.headroomGain = this.ctx.createGain();
      this.headroomGain.gain.setValueAtTime(1, this.ctx.currentTime);

      this.volumeGain = this.ctx.createGain();
      this.volumeGain.gain.setValueAtTime(this.volume, this.ctx.currentTime);

      this.headroomGain.connect(this.volumeGain);
      this.volumeGain.connect(this.ctx.destination);
      this.lastError = null;
      return true;
    } catch (err) {
      this.lastError = err?.message || 'Unable to initialize Web Audio API.';
      return false;
    }
  }

  getDecodeContext() {
    if (this.ctx) return this.ctx;
    const OfflineCtx = window.OfflineAudioContext || window.webkitOfflineAudioContext;
    if (OfflineCtx) {
      return new OfflineCtx(1, 1, 24000);
    }
    this.ensureContext();
    return this.ctx;
  }

  async loadVoicePreset(presetKey = 'speaker2') {
    const preset = VOICE_PRESETS[presetKey] || VOICE_PRESETS.speaker2;
    const key = VOICE_PRESETS[presetKey] ? presetKey : 'speaker2';

    if (this.presetCache[key]) {
      return this.presetCache[key];
    }
    if (this.loadPromises[key]) {
      return this.loadPromises[key];
    }

    this.loadPromises[key] = (async () => {
      try {
        const res = await fetch(preset.url);
        if (!res.ok) {
          throw new Error(`Could not load ${preset.label} (${res.status}).`);
        }
        const arrBuf = await res.arrayBuffer();
        const decodeCtx = this.getDecodeContext();
        if (!decodeCtx) {
          throw new Error('Audio decoding context is unavailable.');
        }
        const decoded = await decodeCtx.decodeAudioData(arrBuf);
        const voiceData = extractCleanVoiceData(decoded, {
          id: key,
          label: preset.label,
          isCustom: false,
        });
        const unitNoise = generateUnitGaussianNoise(voiceData.samples.length);
        const bundle = { voiceData, unitNoise };
        this.presetCache[key] = bundle;
        this.lastError = null;
        return bundle;
      } catch (err) {
        this.lastError = err?.message || 'Failed to load voice recording.';
        return null;
      } finally {
        delete this.loadPromises[key];
      }
    })();

    return this.loadPromises[key];
  }

  async decodeBlob(blob, label = 'Custom Voice') {
    try {
      const arrBuf = await blob.arrayBuffer();
      const decodeCtx = this.getDecodeContext();
      if (!decodeCtx) {
        throw new Error('Web Audio API decoding is unavailable.');
      }
      const decoded = await decodeCtx.decodeAudioData(arrBuf);
      const voiceData = extractCleanVoiceData(decoded, {
        id: 'custom',
        label,
        isCustom: true,
      });
      const unitNoise = generateUnitGaussianNoise(voiceData.samples.length);
      this.lastError = null;
      return { voiceData, unitNoise };
    } catch (err) {
      this.lastError =
        err?.message || 'Could not decode this audio file. Try WAV, MP3, M4A, or WebM.';
      return null;
    }
  }

  setVolume(vol) {
    this.volume = Math.max(0, Math.min(1, Number(vol) || 0));
    if (this.ctx && this.volumeGain) {
      this.volumeGain.gain.setTargetAtTime(this.volume, this.ctx.currentTime, 0.015);
    }
  }

  setOnEnded(cb) {
    this.onEndedCallback = cb;
  }

  getPlaybackPosition() {
    if (!this.isPlaying || !this.ctx) {
      return this.startOffsetSec;
    }
    const elapsed = Math.max(0, this.ctx.currentTime - this.startCtxTime);
    return Math.min(this.currentDuration, this.startOffsetSec + elapsed);
  }

  stopSourceOnly() {
    if (this.activeSource) {
      this.activeSource.onended = null;
      try {
        this.activeSource.stop();
      } catch {
        // ignore if already stopped
      }
      try {
        this.activeSource.disconnect();
      } catch {
        // ignore
      }
      this.activeSource = null;
    }
  }

  stop() {
    if (this.isPlaying && this.ctx) {
      this.startOffsetSec = this.getPlaybackPosition();
    }
    this.stopSourceOnly();
    this.isPlaying = false;
    this.activePlayer = null;
  }

  async playBufferSamples({
    playerType,
    samples,
    sampleRate,
    duration,
    cleanPeak,
    signalPower,
    offsetSec = 0,
    peakOverride = null,
  }) {
    if (!samples || samples.length === 0) return false;
    if (!this.ensureContext() || !this.ctx || !this.headroomGain || !this.volumeGain) {
      return false;
    }

    try {
      if (this.ctx.state === 'suspended') {
        await this.ctx.resume();
      }

      this.stopSourceOnly();

      const audioBuffer = this.ctx.createBuffer(1, samples.length, sampleRate);
      audioBuffer.copyToChannel(samples, 0);

      // Compute anti-clipping linear headroom scale shared by clean & noisy players,
      // and clamp if a rare >4.2-sigma sample exists in the noisy realization.
      const baseScale = computeSafeHeadroomScale(cleanPeak, signalPower, -5);
      let bufferPeak = peakOverride;
      if (bufferPeak === null) {
        bufferPeak = 0;
        for (let i = 0; i < samples.length; i++) {
          const a = Math.abs(samples[i]);
          if (a > bufferPeak) bufferPeak = a;
        }
      }
      const peakSafeScale = bufferPeak > 1e-6 ? 0.96 / bufferPeak : 1;
      const finalHeadroom = Math.min(baseScale, peakSafeScale);
      this.headroomScale = finalHeadroom;

      const safeStart =
        offsetSec >= Math.max(0, duration - 0.08) ? 0 : Math.max(0, offsetSec);

      const source = this.ctx.createBufferSource();
      source.buffer = audioBuffer;
      source.connect(this.headroomGain);

      const now = this.ctx.currentTime;
      this.headroomGain.gain.cancelScheduledValues(now);
      this.headroomGain.gain.setValueAtTime(0, now);
      this.headroomGain.gain.linearRampToValueAtTime(finalHeadroom, now + 0.012);

      this.volumeGain.gain.cancelScheduledValues(now);
      this.volumeGain.gain.setValueAtTime(this.volume, now);

      this.activeSource = source;
      this.activePlayer = playerType;
      this.isPlaying = true;
      this.startCtxTime = now;
      this.startOffsetSec = safeStart;
      this.currentDuration = duration;

      source.onended = () => {
        if (this.activeSource === source) {
          this.activeSource = null;
          this.isPlaying = false;
          this.activePlayer = null;
          this.startOffsetSec = 0;
          if (this.onEndedCallback) {
            this.onEndedCallback(playerType);
          }
        }
      };

      source.start(now, safeStart);
      this.lastError = null;
      return true;
    } catch (err) {
      this.lastError = err?.message || 'Unable to play voice audio.';
      this.stopSourceOnly();
      this.isPlaying = false;
      this.activePlayer = null;
      return false;
    }
  }

  async playClean(voiceData, offsetSec = 0) {
    if (!voiceData) return false;
    return this.playBufferSamples({
      playerType: 'clean',
      samples: voiceData.samples,
      sampleRate: voiceData.sampleRate,
      duration: voiceData.duration,
      cleanPeak: voiceData.cleanPeak,
      signalPower: voiceData.signalPower,
      offsetSec,
      peakOverride: voiceData.cleanPeak,
    });
  }

  async playNoisy(voiceData, unitNoise, noiseEnabled, snrDb, offsetSec = 0) {
    if (!voiceData) return null;
    const mixed = mixVoiceWithAwgn(
      voiceData.samples,
      unitNoise,
      voiceData.signalPower,
      noiseEnabled,
      snrDb
    );
    const ok = await this.playBufferSamples({
      playerType: 'noisy',
      samples: mixed.noisySamples,
      sampleRate: voiceData.sampleRate,
      duration: voiceData.duration,
      cleanPeak: voiceData.cleanPeak,
      signalPower: voiceData.signalPower,
      offsetSec,
      peakOverride: mixed.noisyPeak,
    });
    return ok ? mixed : null;
  }
}

export const voiceAudioEngine = new VoiceNoiseAudioEngine();
