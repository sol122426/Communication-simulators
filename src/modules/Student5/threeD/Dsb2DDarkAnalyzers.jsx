import React, { useEffect, useRef, useState } from 'react';
import katex from 'katex';
import { DERIVATION_STEPS } from './dsb3dCurriculum.js';

export function DarkSpectrumAnalyzerCanvas({
  simData,
  fc,
  fm,
  Am,
  Ac,
  noiseEnabled,
  snrDb,
}) {
  const canvasRef = useRef(null);
  const [viewBand, setViewBand] = useState('passband');
  const [magScale, setMagScale] = useState('linear');
  const [zoomFactor, setZoomFactor] = useState(1);
  const [cursorRatio, setCursorRatio] = useState(0.5);

  const { spectrum, bandwidthHz, effFm } = simData;

  const freqs = viewBand === 'passband' ? spectrum.fPassFreqs : spectrum.fBaseFreqs;
  const mags = viewBand === 'passband' ? spectrum.fPassMag : spectrum.fBaseMag;
  const nPts = freqs.length;
  const centerIdx = Math.floor(nPts * 0.5);
  const halfSpanIdx = Math.max(12, Math.floor((nPts * 0.5) / zoomFactor));
  const minIdx = viewBand === 'passband' ? Math.max(0, centerIdx - halfSpanIdx) : 0;
  const maxIdx =
    viewBand === 'passband'
      ? Math.min(nPts - 1, centerIdx + halfSpanIdx)
      : Math.min(nPts - 1, Math.floor((nPts - 1) / zoomFactor));

  const cursorIdx = Math.min(
    maxIdx,
    Math.max(minIdx, Math.round(minIdx + cursorRatio * (maxIdx - minIdx)))
  );
  const cursorFreqHz = freqs[cursorIdx] || 0;
  const cursorMagLin = mags[cursorIdx] || 0;
  const cursorMagDb = 20 * Math.log10(Math.max(1e-4, cursorMagLin));

  let peakIdx = minIdx;
  let peakVal = -Infinity;
  for (let i = minIdx; i <= maxIdx; i++) {
    if (mags[i] > peakVal) {
      peakVal = mags[i];
      peakIdx = i;
    }
  }

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = canvas.clientWidth || 640;
    const h = canvas.clientHeight || 280;
    canvas.width = w * dpr;
    canvas.height = h * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    ctx.fillStyle = '#060D1A';
    ctx.fillRect(0, 0, w, h);

    const padL = 52;
    const padR = 20;
    const padT = 28;
    const padB = 34;
    const plotW = w - padL - padR;
    const plotH = h - padT - padB;

    ctx.strokeStyle = 'rgba(56, 189, 248, 0.12)';
    ctx.lineWidth = 1;
    for (let g = 0; g <= 4; g++) {
      const y = padT + (g / 4) * plotH;
      ctx.beginPath();
      ctx.moveTo(padL, y);
      ctx.lineTo(padL + plotW, y);
      ctx.stroke();
    }

    const fStart = freqs[minIdx];
    const fEnd = freqs[maxIdx];
    const fRange = Math.max(1, fEnd - fStart);

    const maxLin = Math.max(0.25, peakVal * 1.18, 0.5 * Am * Ac * 1.15);
    const mapY = (linVal) => {
      if (magScale === 'db') {
        const db = Math.max(-50, Math.min(6, 20 * Math.log10(Math.max(1e-3, linVal))));
        const norm = (db + 50) / 56;
        return padT + plotH * (1 - norm);
      }
      return padT + plotH * (1 - Math.min(1, linVal / maxLin));
    };

    const mapX = (freqHz) => padL + ((freqHz - fStart) / fRange) * plotW;

    if (viewBand === 'passband' && fc >= fStart && fc <= fEnd) {
      const cx = mapX(fc);
      ctx.save();
      ctx.setLineDash([4, 4]);
      ctx.strokeStyle = '#94A3B8';
      ctx.beginPath();
      ctx.moveTo(cx, padT);
      ctx.lineTo(cx, padT + plotH);
      ctx.stroke();
      ctx.restore();

      ctx.fillStyle = '#94A3B8';
      ctx.font = '600 10px ui-monospace, monospace';
      ctx.textAlign = 'center';
      ctx.fillText(`Suppressed f_c (${(fc / 1000).toFixed(1)}k)`, cx, padT - 10);
    }

    const fLsb = fc - effFm;
    const fUsb = fc + effFm;
    if (viewBand === 'passband' && fLsb >= fStart && fUsb <= fEnd) {
      const xL = mapX(fLsb);
      const xU = mapX(fUsb);
      const yBr = padT + 14;
      ctx.strokeStyle = '#2DD4BF';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(xL, yBr + 5);
      ctx.lineTo(xL, yBr);
      ctx.lineTo(xU, yBr);
      ctx.lineTo(xU, yBr + 5);
      ctx.stroke();

      ctx.fillStyle = '#2DD4BF';
      ctx.font = '700 10px ui-monospace, monospace';
      ctx.textAlign = 'center';
      ctx.fillText(`B = 2f_m = ${bandwidthHz.toLocaleString()} Hz`, (xL + xU) / 2, yBr - 4);
    }

    ctx.beginPath();
    for (let i = minIdx; i <= maxIdx; i++) {
      const x = mapX(freqs[i]);
      const y = mapY(mags[i]);
      if (i === minIdx) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.strokeStyle = viewBand === 'passband' ? '#34D399' : '#38BDF8';
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.lineTo(mapX(freqs[maxIdx]), padT + plotH);
    ctx.lineTo(mapX(freqs[minIdx]), padT + plotH);
    ctx.closePath();
    ctx.fillStyle =
      viewBand === 'passband' ? 'rgba(52, 211, 153, 0.14)' : 'rgba(56, 189, 248, 0.14)';
    ctx.fill();

    if (viewBand === 'passband') {
      [
        { label: `LSB ${(fLsb / 1000).toFixed(2)}k`, f: fLsb, color: '#38BDF8' },
        { label: `USB ${(fUsb / 1000).toFixed(2)}k`, f: fUsb, color: '#A78BFA' },
      ].forEach((mk) => {
        if (mk.f >= fStart && mk.f <= fEnd) {
          const x = mapX(mk.f);
          ctx.fillStyle = mk.color;
          ctx.font = '700 10px ui-monospace, monospace';
          ctx.textAlign = 'center';
          ctx.fillText(mk.label, x, padT + plotH + 24);
        }
      });
    }

    const curX = mapX(cursorFreqHz);
    const curY = mapY(cursorMagLin);
    ctx.strokeStyle = '#FBBF24';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(curX, padT);
    ctx.lineTo(curX, padT + plotH);
    ctx.stroke();
    ctx.fillStyle = '#FBBF24';
    ctx.beginPath();
    ctx.arc(curX, curY, 4, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#94A3B8';
    ctx.font = '500 10px ui-monospace, monospace';
    ctx.textAlign = 'right';
    ctx.fillText(magScale === 'db' ? '+6 dB' : maxLin.toFixed(2), padL - 6, padT + 6);
    ctx.fillText(magScale === 'db' ? '-22 dB' : (maxLin * 0.5).toFixed(2), padL - 6, padT + plotH * 0.5 + 3);
    ctx.fillText(magScale === 'db' ? '-50 dB' : '0.00', padL - 6, padT + plotH);

    ctx.textAlign = 'left';
    ctx.fillText(`${(fStart / 1000).toFixed(2)} kHz`, padL, padT + plotH + 13);
    ctx.textAlign = 'right';
    ctx.fillText(`${(fEnd / 1000).toFixed(2)} kHz`, padL + plotW, padT + plotH + 13);
  }, [
    freqs,
    mags,
    minIdx,
    maxIdx,
    viewBand,
    magScale,
    peakVal,
    Am,
    Ac,
    fc,
    effFm,
    bandwidthHz,
    cursorFreqHz,
    cursorMagLin,
  ]);

  const handleCanvasMove = (ev) => {
    const rect = ev.currentTarget.getBoundingClientRect();
    const ratio = Math.min(1, Math.max(0, (ev.clientX - rect.left - 52) / Math.max(1, rect.width - 72)));
    setCursorRatio(ratio);
  };

  return (
    <div className="w-full h-full flex flex-col bg-[#060D1A] p-3 gap-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setViewBand('passband')}
            className={`px-2.5 py-1 rounded font-mono text-[11px] border cursor-pointer ${
              viewBand === 'passband'
                ? 'bg-emerald-500/20 border-emerald-400 text-emerald-300'
                : 'bg-[#0B172B] border-slate-700 text-slate-300'
            }`}
          >
            Passband |S(f)|
          </button>
          <button
            type="button"
            onClick={() => setViewBand('baseband')}
            className={`px-2.5 py-1 rounded font-mono text-[11px] border cursor-pointer ${
              viewBand === 'baseband'
                ? 'bg-cyan-500/20 border-cyan-400 text-cyan-300'
                : 'bg-[#0B172B] border-slate-700 text-slate-300'
            }`}
          >
            Recovered |Y(f)|
          </button>
          <button
            type="button"
            onClick={() => setMagScale((m) => (m === 'linear' ? 'db' : 'linear'))}
            className="px-2.5 py-1 rounded font-mono text-[11px] bg-[#0B172B] border border-slate-700 text-slate-200 hover:border-cyan-400 cursor-pointer"
          >
            Scale: {magScale === 'linear' ? 'Linear (V)' : 'Log (dB)'}
          </button>
        </div>

        <div className="flex items-center gap-2 font-mono text-[11px] text-slate-300">
          <span>Zoom: {zoomFactor}x</span>
          <input
            type="range"
            min={1}
            max={4}
            step={0.5}
            value={zoomFactor}
            onChange={(e) => setZoomFactor(Number(e.target.value))}
            className="w-20 accent-cyan-400"
          />
        </div>
      </div>

      <canvas
        ref={canvasRef}
        onMouseMove={handleCanvasMove}
        className="w-full flex-1 min-h-[210px] rounded border border-slate-800 cursor-crosshair"
      />

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11px] font-mono tabular-nums">
        <div className="bg-[#0B172B] border border-slate-800 rounded px-2.5 py-1.5">
          <div className="text-slate-400">CURSOR</div>
          <div className="text-amber-300 font-semibold">
            {(cursorFreqHz / 1000).toFixed(2)} kHz ·{' '}
            {magScale === 'db' ? `${cursorMagDb.toFixed(1)} dB` : `${cursorMagLin.toFixed(3)} V`}
          </div>
        </div>
        <div className="bg-[#0B172B] border border-slate-800 rounded px-2.5 py-1.5">
          <div className="text-slate-400">PEAK DETECTED</div>
          <div className="text-emerald-300 font-semibold">
            {(freqs[peakIdx] / 1000).toFixed(2)} kHz ({peakVal.toFixed(3)} V)
          </div>
        </div>
        <div className="bg-[#0B172B] border border-slate-800 rounded px-2.5 py-1.5">
          <div className="text-slate-400">BANDWIDTH (B = 2W)</div>
          <div className="text-cyan-300 font-semibold">
            {bandwidthHz.toLocaleString()} Hz (f_m={fm} Hz)
          </div>
        </div>
        <div className="bg-[#0B172B] border border-slate-800 rounded px-2.5 py-1.5">
          <div className="text-slate-400">CARRIER &amp; NOISE</div>
          <div className="text-slate-200 font-semibold">
            P_c=0 · {noiseEnabled ? `SNR ${snrDb} dB` : 'Clean'}
          </div>
        </div>
      </div>
    </div>
  );
}

export function EnvelopeInversionPanel({ simData }) {
  const canvasRef = useRef(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !simData) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = canvas.clientWidth || 600;
    const h = canvas.clientHeight || 200;
    canvas.width = w * dpr;
    canvas.height = h * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    ctx.fillStyle = '#071123';
    ctx.fillRect(0, 0, w, h);

    const { mValues, sValues, absEnvPos } = simData;
    const maxVal = Math.max(0.5, ...Array.from(absEnvPos));
    const padL = 16;
    const padR = 16;
    const cy1 = h * 0.3;
    const cy2 = h * 0.74;
    const ampPx = h * 0.19;

    ctx.strokeStyle = 'rgba(148,163,184,0.22)';
    ctx.beginPath();
    ctx.moveTo(padL, cy1);
    ctx.lineTo(w - padR, cy1);
    ctx.moveTo(padL, cy2);
    ctx.lineTo(w - padR, cy2);
    ctx.stroke();

    const drawTrace = (arr, cy, color, lineWidth = 1.6, dash = []) => {
      ctx.save();
      ctx.setLineDash(dash);
      ctx.strokeStyle = color;
      ctx.lineWidth = lineWidth;
      ctx.beginPath();
      for (let i = 0; i < arr.length; i += 2) {
        const x = padL + (i / (arr.length - 1)) * (w - padL - padR);
        const y = cy - (arr[i] / maxVal) * ampPx;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
      ctx.restore();
    };

    drawTrace(mValues, cy1, '#38BDF8', 2.0);
    const absM = new Float64Array(mValues.length);
    for (let i = 0; i < mValues.length; i++) absM[i] = Math.abs(mValues[i]);
    drawTrace(absM, cy1, '#F59E0B', 1.6, [5, 3]);

    drawTrace(sValues, cy2, '#34D399', 1.3);
    drawTrace(absEnvPos, cy2, '#F59E0B', 1.1, [4, 4]);

    for (let i = 1; i < mValues.length; i++) {
      if ((mValues[i - 1] >= 0 && mValues[i] < 0) || (mValues[i - 1] <= 0 && mValues[i] > 0)) {
        const x = padL + (i / (mValues.length - 1)) * (w - padL - padR);
        ctx.strokeStyle = 'rgba(251, 113, 133, 0.55)';
        ctx.beginPath();
        ctx.moveTo(x, 12);
        ctx.lineTo(x, h - 10);
        ctx.stroke();
      }
    }

    ctx.fillStyle = '#38BDF8';
    ctx.font = '600 11px ui-monospace, monospace';
    ctx.fillText('1. Message m(t) (cyan) vs Rectified |m(t)| (amber dashed)', padL, 16);
    ctx.fillStyle = '#34D399';
    ctx.fillText('2. DSB-SC s(t): 180° phase flip at red zero-crossings', padL, h * 0.52);
  }, [simData]);

  return (
    <div className="bg-[#091529] border border-cyan-500/25 rounded-lg p-3 space-y-2">
      <div className="flex items-center justify-between text-xs">
        <span className="font-semibold text-cyan-300">Envelope Detector Failure &amp; Phase-Inversion Comparison</span>
        <span className="font-mono text-[11px] text-amber-300">Envelope follows |m(t)| ≠ m(t)</span>
      </div>
      <canvas ref={canvasRef} className="w-full h-44 rounded border border-slate-800" />
      <p className="text-xs text-slate-300 leading-relaxed">
        Notice that wherever <span className="font-mono text-cyan-300">m(t)</span> crosses zero, a diode envelope detector folds the negative half upward into{' '}
        <span className="font-mono text-amber-300">|m(t)|</span> (doubling apparent frequency &amp; destroying polarity), whereas coherent demodulation tracks the 180° carrier phase reversal.
      </p>
    </div>
  );
}

export function LpfAnalyzerPanel({ simData, lpfCutoff, lpfOrder, onSelectLpfPreset }) {
  const canvasRef = useRef(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !simData) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = canvas.clientWidth || 600;
    const h = canvas.clientHeight || 190;
    canvas.width = w * dpr;
    canvas.height = h * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    ctx.fillStyle = '#071123';
    ctx.fillRect(0, 0, w, h);

    const { fMixerPreLpfFreqs, fMixerPreLpfMag, fLpfRespMag, maxMixerF } = simData.spectrum;
    const padL = 38;
    const padR = 16;
    const padT = 20;
    const padB = 26;
    const plotW = w - padL - padR;
    const plotH = h - padT - padB;

    const maxMag = Math.max(0.5, ...Array.from(fMixerPreLpfMag));
    const mapX = (f) => padL + (f / maxMixerF) * plotW;

    ctx.strokeStyle = '#FB7185';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    for (let i = 0; i < fMixerPreLpfFreqs.length; i++) {
      const x = mapX(fMixerPreLpfFreqs[i]);
      const y = padT + plotH * (1 - fMixerPreLpfMag[i] / maxMag);
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();

    ctx.save();
    ctx.setLineDash([5, 3]);
    ctx.strokeStyle = '#38BDF8';
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let i = 0; i < fMixerPreLpfFreqs.length; i++) {
      const x = mapX(fMixerPreLpfFreqs[i]);
      const y = padT + plotH * (1 - fLpfRespMag[i]);
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
    ctx.restore();

    const cx = mapX(Math.min(maxMixerF, lpfCutoff));
    ctx.strokeStyle = '#2DD4BF';
    ctx.beginPath();
    ctx.moveTo(cx, padT);
    ctx.lineTo(cx, padT + plotH);
    ctx.stroke();

    ctx.fillStyle = '#94A3B8';
    ctx.font = '600 10px ui-monospace, monospace';
    ctx.fillText('Pre-LPF v(t) Spectrum (baseband + 2f_c)', padL, 13);
    ctx.fillStyle = '#38BDF8';
    ctx.fillText(`|H(f)| Butterworth (${lpfOrder}th order) · Cutoff ${lpfCutoff} Hz`, padL, h - 7);
  }, [simData, lpfCutoff, lpfOrder]);

  return (
    <div className="bg-[#091529] border border-cyan-500/25 rounded-lg p-3 space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs font-semibold text-cyan-300">LPF Magnitude Response |H(f)| vs Mixer Spectrum</span>
        <div className="flex flex-wrap gap-1.5">
          <button
            type="button"
            onClick={() => onSelectLpfPreset('low')}
            className="px-2 py-1 rounded text-[11px] font-mono bg-rose-500/15 border border-rose-400/40 text-rose-200 hover:bg-rose-500/25 cursor-pointer"
          >
            Cutoff Too Low (150 Hz)
          </button>
          <button
            type="button"
            onClick={() => onSelectLpfPreset('proper')}
            className="px-2 py-1 rounded text-[11px] font-mono bg-emerald-500/15 border border-emerald-400/40 text-emerald-200 hover:bg-emerald-500/25 cursor-pointer"
          >
            Proper Cutoff
          </button>
          <button
            type="button"
            onClick={() => onSelectLpfPreset('high')}
            className="px-2 py-1 rounded text-[11px] font-mono bg-amber-500/15 border border-amber-400/40 text-amber-200 hover:bg-amber-500/25 cursor-pointer"
          >
            Cutoff Too High (11 kHz)
          </button>
        </div>
      </div>
      <canvas ref={canvasRef} className="w-full h-44 rounded border border-slate-800" />
    </div>
  );
}

export function PowerAnalysisPanel({ simData, Am, Ac, waveform }) {
  const { power } = simData;
  return (
    <div className="bg-[#091529] border border-cyan-500/25 rounded-lg p-3 space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <span className="font-semibold text-cyan-300">
          Power Analysis (Theoretical vs Sample-Averaged · Explicit Load R = {power.resistanceOhm.toFixed(0)} Ω)
        </span>
        <span className="font-mono text-[11px] text-emerald-300">
          Zero-Mean Carrier Power = 0.0000 W (100% Sideband Allocation)
        </span>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2 text-[11px] font-mono tabular-nums">
        <div className="bg-[#060E1E] border border-slate-800 rounded p-2">
          <div className="text-slate-400">MESSAGE (THEORY)</div>
          <div className="text-cyan-300 font-bold text-sm">{power.pMsgTheory.toFixed(4)} W</div>
          <div className="text-slate-500">{waveform === 'sine' ? 'A_m² / (2R)' : 'Waveform mean²'}</div>
        </div>
        <div className="bg-[#060E1E] border border-slate-800 rounded p-2">
          <div className="text-slate-400">MESSAGE (SAMPLE)</div>
          <div className="text-cyan-200 font-bold text-sm">{power.pMsgNum.toFixed(4)} W</div>
          <div className="text-slate-500">(1/N) Σ m²(t)/R</div>
        </div>
        <div className="bg-[#060E1E] border border-slate-800 rounded p-2">
          <div className="text-slate-400">DSB-SC (THEORY)</div>
          <div className="text-emerald-300 font-bold text-sm">{power.pDsbTheory.toFixed(4)} W</div>
          <div className="text-slate-500">{waveform === 'sine' ? 'A_c² A_m² / (4R)' : '½ A_c² ⟨m²⟩/R'}</div>
        </div>
        <div className="bg-[#060E1E] border border-slate-800 rounded p-2">
          <div className="text-slate-400">DSB-SC (SAMPLE)</div>
          <div className="text-emerald-200 font-bold text-sm">{power.pDsbNum.toFixed(4)} W</div>
          <div className="text-slate-500">(1/N) Σ s²(t)/R</div>
        </div>
        <div className="bg-[#060E1E] border border-slate-800 rounded p-2">
          <div className="text-slate-400">EACH SIDEBAND</div>
          <div className="text-violet-300 font-bold text-sm">{power.pSidebandSingleTheory.toFixed(4)} W</div>
          <div className="text-slate-500">LSB = USB = ½ P_s</div>
        </div>
        <div className="bg-[#060E1E] border border-slate-800 rounded p-2">
          <div className="text-slate-400">NOISE / RX</div>
          <div className="text-amber-300 font-bold text-sm">
            {power.pNoiseNum > 1e-6 ? `${power.pNoiseNum.toFixed(4)} W` : '0.0000 W'}
          </div>
          <div className="text-slate-500">P_rx = {power.pRxNum.toFixed(4)} W</div>
        </div>
      </div>

      <p className="text-[11px] text-slate-300">
        Note: {power.efficiencyNote} Current settings: A_m = {Am.toFixed(2)} V, A_c = {Ac.toFixed(2)} V, R = 1 Ω.
      </p>
    </div>
  );
}

export function AnimatedDerivationPanel({ stepIndex, onStepChange }) {
  const step = DERIVATION_STEPS[stepIndex] || DERIVATION_STEPS[0];
  const html = katex.renderToString(step.latex, { throwOnError: false, displayMode: true });

  return (
    <div className="bg-[#091529] border border-cyan-500/30 rounded-lg p-3 space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="px-2 py-0.5 rounded bg-cyan-500/20 border border-cyan-400/40 font-mono text-[11px] text-cyan-300">
            STEP {step.step} / {DERIVATION_STEPS.length}
          </span>
          <span className="text-xs font-semibold text-white">{step.title}</span>
        </div>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            disabled={stepIndex === 0}
            onClick={() => onStepChange(Math.max(0, stepIndex - 1))}
            className="px-2.5 py-1 rounded text-[11px] font-mono border border-slate-700 bg-[#0B172B] text-slate-200 disabled:opacity-40 cursor-pointer"
          >
            PREVIOUS
          </button>
          <button
            type="button"
            disabled={stepIndex >= DERIVATION_STEPS.length - 1}
            onClick={() => onStepChange(Math.min(DERIVATION_STEPS.length - 1, stepIndex + 1))}
            className="px-2.5 py-1 rounded text-[11px] font-mono border border-cyan-400 bg-cyan-500/20 text-cyan-200 disabled:opacity-40 cursor-pointer"
          >
            NEXT STEP
          </button>
          <button
            type="button"
            onClick={() => onStepChange(0)}
            className="px-2 py-1 rounded text-[11px] font-mono border border-slate-700 text-slate-400 hover:text-white cursor-pointer"
          >
            RESTART
          </button>
        </div>
      </div>

      <div
        className="bg-[#050B16] border border-slate-800 rounded px-3 py-2 text-cyan-200 overflow-x-auto"
        dangerouslySetInnerHTML={{ __html: html }}
      />
      <p className="text-xs text-slate-300 leading-relaxed">{step.explanation}</p>
    </div>
  );
}
