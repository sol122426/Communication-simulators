import React, { useState, useRef } from 'react';
import {
  Play,
  Pause,
  Volume2,
  ChevronDown,
  Mic,
  Square,
  Upload,
} from 'lucide-react';
import ParameterPanel from '../../components/platform/ParameterPanel.jsx';

const WAVEFORM_OPTIONS = [
  { id: 'sine', label: 'Sinusoidal' },
  { id: 'triangle', label: 'Triangle' },
  { id: 'square', label: 'Square' },
  { id: 'voice', label: 'Voice' },
];

export default function ModulationControls({
  Am,
  setAm,
  fm,
  setFm,
  Ac,
  setAc,
  fc,
  setFc,
  phiDeg,
  setPhiDeg,
  waveform,
  setWaveform,
  noiseEnabled,
  setNoiseEnabled,
  snrDb,
  setSnrDb,
  audioVolume,
  setAudioVolume,
  onResetAll,
  isQuadratureNull,
  isPlaying,
  onTogglePlayPause,
  timerRemaining,
  isCustomVoice = false,
  voicePreset = 'talk',
  onSelectVoicePreset,
  isRecordingMic = false,
  recordingSeconds = 0,
  onToggleMicRecord,
  onUploadVoiceFile,
  onUseDefaultVoice,
  isCollapsed = false,
  onToggleCollapse,
  presets = null,
  selectedPresetId = '',
  onSelectPreset = null,
}) {
  const [showOptions, setShowOptions] = useState(false);
  const fileInputRef = useRef(null);
  const isVoice = waveform === 'voice';

  const handleFileChange = (e) => {
    const file = e.target.files?.[0];
    if (file && onUploadVoiceFile) {
      onUploadVoiceFile(file);
    }
    e.target.value = '';
  };

  const playButton = onTogglePlayPause ? (
    <button
      type="button"
      onClick={onTogglePlayPause}
      className="px-3 py-1.5 rounded-lg bg-[#7C3AED] hover:bg-[#6D28D9] text-[#FFFFFF] text-[14px] font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0 shadow-xs"
      title={isPlaying ? 'Pause' : 'Play'}
    >
      {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
      <span className="tabular-nums">
        {typeof timerRemaining === 'number'
          ? `${timerRemaining.toFixed(0)}s`
          : isPlaying
          ? 'Pause'
          : 'Play'}
      </span>
    </button>
  ) : null;

  return (
    <ParameterPanel
      title="Modulation Controls"
      isCollapsed={isCollapsed}
      onToggleCollapse={onToggleCollapse}
      onReset={onResetAll}
      headerActions={playButton}
      presets={presets}
      selectedPresetId={selectedPresetId}
      onSelectPreset={onSelectPreset}
    >
      {/* Group 1: Waveform Source */}
      <div className="space-y-1">
        <label htmlFor="s5-waveform-select" className="text-[14px] font-medium text-[#475569] block">
          Message Waveform
        </label>
        <select
          id="s5-waveform-select"
          value={waveform}
          onChange={(e) => setWaveform(e.target.value)}
          className="w-full px-2.5 py-1.5 rounded-xl bg-[#FFFFFF] border border-[#CBD5E1] text-[14px] font-medium text-[#0F172A] focus:outline-none focus:border-[#7C3AED] cursor-pointer"
        >
          {WAVEFORM_OPTIONS.map((opt) => (
            <option key={opt.id} value={opt.id}>
              {opt.label}
            </option>
          ))}
        </select>
      </div>

      {/* Group 2: Parameter Sliders */}
      <div className="space-y-2.5 pt-2.5 border-t border-[#E2E8F0]">
        <div className="space-y-1">
          <div className="flex justify-between items-center text-[14px]">
            <span className="text-[#475569] font-medium">
              Message Amp (A<sub>m</sub>)
            </span>
            <span className="font-mono text-[#7C3AED] font-medium tabular-nums">
              {Am.toFixed(2)} V
            </span>
          </div>
          <input
            type="range"
            min="0.2"
            max="2.0"
            step="0.05"
            value={Am}
            onChange={(e) => setAm(parseFloat(e.target.value))}
            className="w-full"
            aria-label="Message Amplitude Am"
          />
        </div>

        {!isVoice ? (
          <div className="space-y-1">
            <div className="flex justify-between items-center text-[14px]">
              <span className="text-[#475569] font-medium">
                Message Freq (f<sub>m</sub>)
              </span>
              <span className="font-mono text-[#7C3AED] font-medium tabular-nums">{fm} Hz</span>
            </div>
            <input
              type="range"
              min="100"
              max="2000"
              step="10"
              value={fm}
              onChange={(e) => setFm(parseInt(e.target.value, 10))}
              className="w-full"
              aria-label="Message Frequency fm"
            />
          </div>
        ) : (
          <div className="flex justify-between items-center text-[14px] glass-row rounded-xl px-3 py-1.5">
            <span className="text-[#475569] font-medium">Voice Bandwidth</span>
            <span className="font-mono text-[#7C3AED] font-medium tabular-nums">3.6 kHz</span>
          </div>
        )}

        <div className="space-y-1">
          <div className="flex justify-between items-center text-[14px]">
            <span className="text-[#475569] font-medium">
              Carrier Amp (A<sub>c</sub>)
            </span>
            <span className="font-mono text-[#7C3AED] font-medium tabular-nums">
              {Ac.toFixed(2)} V
            </span>
          </div>
          <input
            type="range"
            min="0.2"
            max="2.0"
            step="0.05"
            value={Ac}
            onChange={(e) => setAc(parseFloat(e.target.value))}
            className="w-full"
            aria-label="Carrier Amplitude Ac"
          />
        </div>

        <div className="space-y-1">
          <div className="flex justify-between items-center text-[14px]">
            <span className="text-[#475569] font-medium">
              Carrier Freq (f<sub>c</sub>)
            </span>
            <span className="font-mono text-[#7C3AED] font-medium tabular-nums">
              {(fc / 1000).toFixed(1)} kHz
            </span>
          </div>
          <input
            type="range"
            min="5000"
            max="50000"
            step="1000"
            value={fc}
            onChange={(e) => setFc(parseInt(e.target.value, 10))}
            className="w-full"
            aria-label="Carrier Frequency fc"
          />
        </div>

        <div className="space-y-1">
          <div className="flex justify-between items-center text-[14px]">
            <span className={`font-medium ${isQuadratureNull ? 'text-[#B91C1C]' : 'text-[#475569]'}`}>
              {isQuadratureNull ? 'Phase Error (φ) · Null' : 'Phase Error (φ)'}
            </span>
            <span
              className={`font-mono font-medium tabular-nums ${
                isQuadratureNull ? 'text-[#B91C1C]' : 'text-[#7C3AED]'
              }`}
            >
              {phiDeg}°
            </span>
          </div>
          <input
            type="range"
            min="0"
            max="180"
            step="1"
            value={phiDeg}
            onChange={(e) => setPhiDeg(parseInt(e.target.value, 10))}
            className="w-full"
            aria-label="Carrier Phase phi"
          />
        </div>
      </div>

      {/* Group 3: Voice Source */}
      <div className="pt-2.5 border-t border-[#E2E8F0] space-y-2">
        <span className="text-[14px] font-medium text-[#475569] block">
          Voice Source
        </span>
        <div className="grid grid-cols-1 gap-1 p-1 rounded-xl bg-[#FFFFFF] border border-[#CBD5E1]">
          <button
            type="button"
            onClick={() => onSelectVoicePreset && onSelectVoicePreset('talk')}
            className={`px-2.5 py-1.5 rounded-lg text-[14px] font-medium cursor-pointer whitespace-nowrap transition-colors ${
              !isCustomVoice && voicePreset === 'talk'
                ? 'bg-[#7C3AED] text-[#FFFFFF]'
                : 'text-[#475569] hover:text-[#0F172A]'
            }`}
            title="Built-in voice sample"
          >
            Voice
          </button>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onToggleMicRecord}
            className={`flex-1 px-2.5 py-1.5 rounded-xl border text-[14px] font-medium flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap transition-colors ${
              isRecordingMic
                ? 'bg-[#DC2626] border-[#B91C1C] text-[#FFFFFF]'
                : 'bg-[#FFFFFF] hover:bg-[#F1F5F9] border-[#CBD5E1] text-[#0F172A]'
            }`}
            title={isRecordingMic ? 'Stop microphone recording' : 'Record your own voice (up to 60s)'}
          >
            {isRecordingMic ? (
              <>
                <Square className="w-3.5 h-3.5" />
                <span className="tabular-nums">Stop {recordingSeconds}s</span>
              </>
            ) : (
              <>
                <Mic className="w-3.5 h-3.5 text-[#7C3AED]" />
                <span>Record Mic</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={() => fileInputRef.current && fileInputRef.current.click()}
            className="px-2.5 py-1.5 rounded-xl bg-[#FFFFFF] hover:bg-[#F1F5F9] border border-[#CBD5E1] text-[14px] font-medium text-[#0F172A] flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 transition-colors"
            title="Upload audio file (up to 60s)"
          >
            <Upload className="w-3.5 h-3.5 text-[#7C3AED]" />
            <span>Upload</span>
          </button>

          <input
            ref={fileInputRef}
            type="file"
            accept="audio/*"
            onChange={handleFileChange}
            className="hidden"
          />
        </div>

        {isCustomVoice && onUseDefaultVoice && (
          <button
            type="button"
            onClick={onUseDefaultVoice}
            className="w-full text-left text-[14px] text-[#7C3AED] hover:text-[#5B21B6] font-medium cursor-pointer"
          >
            Restore built-in voice
          </button>
        )}
      </div>

      {/* Group 4: Collapsible Channel & Audio */}
      <div className="pt-2.5 border-t border-[#E2E8F0]">
        <button
          type="button"
          onClick={() => setShowOptions((v) => !v)}
          className="w-full flex items-center justify-between text-[14px] font-medium text-[#475569] hover:text-[#0F172A] cursor-pointer py-1 transition-colors"
        >
          <span>Channel &amp; Audio Options</span>
          <ChevronDown
            className={`w-4 h-4 text-[#475569] transition-transform ${showOptions ? 'rotate-180' : ''}`}
          />
        </button>

        {showOptions && (
          <div className="pt-2.5 space-y-2.5">
            <div className="space-y-1">
              <div className="flex justify-between items-center text-[14px]">
                <span className="flex items-center gap-1.5 text-[#475569] font-medium">
                  <Volume2 className="w-4 h-4 text-[#7C3AED]" />
                  <span>Audio Volume</span>
                </span>
                <span className="font-mono text-[#7C3AED] font-medium tabular-nums">
                  {Math.round((audioVolume / 0.5) * 100)}%
                </span>
              </div>
              <input
                type="range"
                min="0"
                max="0.5"
                step="0.02"
                value={audioVolume}
                onChange={(e) => setAudioVolume(parseFloat(e.target.value))}
                className="w-full"
                aria-label="Audio Volume"
              />
            </div>

            <div className="space-y-1.5">
              <label className="flex items-center justify-between text-[14px] font-medium text-[#475569] cursor-pointer">
                <span>AWGN Channel Noise</span>
                <input
                  type="checkbox"
                  checked={noiseEnabled}
                  onChange={(e) => setNoiseEnabled(e.target.checked)}
                  className="accent-[#7C3AED] w-4 h-4 rounded cursor-pointer"
                />
              </label>

              {noiseEnabled && (
                <div className="space-y-1 pt-1">
                  <div className="flex justify-between text-[14px]">
                    <span className="text-[#475569] font-medium">Channel SNR</span>
                    <span className="font-mono text-[#7C3AED] font-medium tabular-nums">
                      {snrDb} dB
                    </span>
                  </div>
                  <input
                    type="range"
                    min="0"
                    max="40"
                    step="1"
                    value={snrDb}
                    onChange={(e) => setSnrDb(parseInt(e.target.value, 10))}
                    className="w-full"
                    aria-label="AWGN SNR in dB"
                  />
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </ParameterPanel>
  );
}
