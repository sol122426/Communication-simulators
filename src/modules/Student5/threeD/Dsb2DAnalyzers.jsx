import React, { useEffect, useRef, useState } from 'react';

export function SpectrumAnalyzerCanvas({
  simData,
  fc,
  fm,
  Am,
  Ac,
  noiseEnabled,
  snrDb,
}) {
  const canvasRef = useRef(null);
  const [viewBand, setViewBand] = useState('passband'); // 'passband' | 'baseband'
  const [magScale, setMagScale] = useState('linear'); // 'linear' | 'db'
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

    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, w, h);

    const padL = 64;
    const padR = 24;
    const padT = 32;
    const padB = 46;
    const plotW = w - padL - padR;
    const plotH = h - padT - padB;

    // Grid
    ctx.strokeStyle = '#E2E8F0';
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

    const maxLin = Math.max(2.5, peakVal * 1.05);
    const mapY = (linVal) => {
      if (magScale === 'db') {
        const db = Math.max(-50, Math.min(6, 20 * Math.log10(Math.max(1e-3, linVal))));
        const norm = (db + 50) / 56;
        return padT + plotH * (1 - norm);
      }
      return padT + plotH * (1 - Math.min(1, linVal / maxLin));
    };

    const mapX = (freqHz) => padL + ((freqHz - fStart) / fRange) * plotW;

    // Suppressed carrier dashed line at fc
    if (viewBand === 'passband' && fc >= fStart && fc <= fEnd) {
      const cx = mapX(fc);
      ctx.save();
      ctx.setLineDash([4, 4]);
      ctx.strokeStyle = '#EA580C';
      ctx.beginPath();
      ctx.moveTo(cx, padT);
      ctx.lineTo(cx, padT + plotH);
      ctx.stroke();
      ctx.restore();

      ctx.fillStyle = '#EA580C';
      ctx.font = '500 13px "JetBrains Mono", ui-monospace, monospace';
      ctx.textAlign = 'center';
      ctx.fillText(`Suppressed f_c (${(fc / 1000).toFixed(1)} kHz)`, cx, padT - 14);
    }

    // Bandwidth bracket B = 2*fm
    const fLsb = fc - effFm;
    const fUsb = fc + effFm;
    if (viewBand === 'passband' && fLsb >= fStart && fUsb <= fEnd) {
      const xL = mapX(fLsb);
      const xU = mapX(fUsb);
      const yBr = padT + 16;
      ctx.strokeStyle = '#2563EB';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(xL, yBr + 5);
      ctx.lineTo(xL, yBr);
      ctx.lineTo(xU, yBr);
      ctx.lineTo(xU, yBr + 5);
      ctx.stroke();

      ctx.fillStyle = '#2563EB';
      ctx.font = '500 13px "JetBrains Mono", ui-monospace, monospace';
      ctx.textAlign = 'center';
      ctx.fillText(`B = 2f_m = ${bandwidthHz.toLocaleString()} Hz`, (xL + xU) / 2, yBr - 4);
    }

    // Spectrum fill + trace
    ctx.beginPath();
    for (let i = minIdx; i <= maxIdx; i++) {
      const x = mapX(freqs[i]);
      const y = mapY(mags[i]);
      if (i === minIdx) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.strokeStyle = viewBand === 'passband' ? '#EA580C' : '#16A34A';
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.lineTo(mapX(freqs[maxIdx]), padT + plotH);
    ctx.lineTo(mapX(freqs[minIdx]), padT + plotH);
    ctx.closePath();
    ctx.fillStyle =
      viewBand === 'passband' ? 'rgba(234, 88, 12, 0.12)' : 'rgba(22, 163, 74, 0.12)';
    ctx.fill();

    if (viewBand === 'passband') {
      const xL = mapX(fLsb);
      const xU = mapX(fUsb);
      const tight = xU - xL < 110;
      [
        { label: `LSB ${(fLsb / 1000).toFixed(2)}k`, f: fLsb, color: '#2563EB', align: tight ? 'right' : 'center', dx: tight ? -6 : 0 },
        { label: `USB ${(fUsb / 1000).toFixed(2)}k`, f: fUsb, color: '#7C3AED', align: tight ? 'left' : 'center', dx: tight ? 6 : 0 },
      ].forEach((mk) => {
        if (mk.f >= fStart && mk.f <= fEnd) {
          const x = mapX(mk.f);
          ctx.fillStyle = mk.color;
          ctx.font = '500 13px "JetBrains Mono", ui-monospace, monospace';
          ctx.textAlign = mk.align;
          ctx.fillText(mk.label, x + mk.dx, padT + plotH + 36);
        }
      });
    }

    // Interactive cursor line
    const curX = mapX(cursorFreqHz);
    const curY = mapY(cursorMagLin);
    ctx.strokeStyle = '#7C3AED';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(curX, padT);
    ctx.lineTo(curX, padT + plotH);
    ctx.stroke();
    ctx.fillStyle = '#7C3AED';
    ctx.beginPath();
    ctx.arc(curX, curY, 4, 0, Math.PI * 2);
    ctx.fill();

    // Axis labels
    ctx.fillStyle = '#334155';
    ctx.font = '500 13px "JetBrains Mono", ui-monospace, monospace';
    ctx.textAlign = 'right';
    ctx.fillText(magScale === 'db' ? '+6 dB' : maxLin.toFixed(2), padL - 8, padT + 8);
    ctx.fillText(
      magScale === 'db' ? '-22 dB' : (maxLin * 0.5).toFixed(2),
      padL - 8,
      padT + plotH * 0.5 + 4
    );
    ctx.fillText(magScale === 'db' ? '-50 dB' : '0.00', padL - 8, padT + plotH + 2);

    ctx.textAlign = 'left';
    ctx.fillText(`${(fStart / 1000).toFixed(2)} kHz`, padL, padT + plotH + 17);
    ctx.textAlign = 'right';
    ctx.fillText(`${(fEnd / 1000).toFixed(2)} kHz`, padL + plotW, padT + plotH + 17);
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
    const ratio = Math.min(1, Math.max(0, (ev.clientX - rect.left - 64) / Math.max(1, rect.width - 88)));
    setCursorRatio(ratio);
  };

  return (
    <div className="w-full h-full flex flex-col p-3.5 gap-2.5 text-[#0F172A]">
      <div className="flex flex-wrap items-center justify-between gap-2 text-[14px]">
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setViewBand('passband')}
            className={`px-2.5 py-1 rounded-lg font-sans text-[14px] font-medium border cursor-pointer transition-colors ${
              viewBand === 'passband'
                ? 'bg-[#7C3AED] border-[#7C3AED] text-[#FFFFFF]'
                : 'bg-[#FFFFFF] border-[#CBD5E1] text-[#475569] hover:text-[#0F172A]'
            }`}
          >
            Passband |S(f)|
          </button>
          <button
            type="button"
            onClick={() => setViewBand('baseband')}
            className={`px-2.5 py-1 rounded-lg font-sans text-[14px] font-medium border cursor-pointer transition-colors ${
              viewBand === 'baseband'
                ? 'bg-[#7C3AED] border-[#7C3AED] text-[#FFFFFF]'
                : 'bg-[#FFFFFF] border-[#CBD5E1] text-[#475569] hover:text-[#0F172A]'
            }`}
          >
            Baseband |Y(f)|
          </button>
          <button
            type="button"
            onClick={() => setMagScale((m) => (m === 'linear' ? 'db' : 'linear'))}
            className="px-2.5 py-1 rounded-lg font-sans text-[14px] font-medium bg-[#FFFFFF] border border-[#CBD5E1] text-[#0F172A] hover:bg-[#F1F5F9] cursor-pointer transition-colors"
          >
            Scale: {magScale === 'linear' ? 'Linear (V)' : 'Log (dB)'}
          </button>
        </div>

        <div className="flex items-center gap-2 font-sans text-[14px] font-medium text-[#475569]">
          <span>
            Zoom: <span className="font-mono font-medium text-[#7C3AED] tabular-nums">{zoomFactor}x</span>
          </span>
          <input
            type="range"
            min={1}
            max={4}
            step={0.5}
            value={zoomFactor}
            onChange={(e) => setZoomFactor(Number(e.target.value))}
            className="w-20"
          />
        </div>
      </div>

      <div className="w-full flex-1 min-h-[220px] plot-stage-light border border-[#E2E8F0] rounded-2xl overflow-hidden">
        <canvas
          ref={canvasRef}
          onMouseMove={handleCanvasMove}
          className="w-full h-full cursor-crosshair block"
        />
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[14px] tabular-nums">
        <div className="glass-row rounded-xl px-2.5 py-1.5">
          <div className="font-sans text-[13px] font-medium text-[#475569]">Cursor</div>
          <div className="font-mono text-[14px] text-[#7C3AED] font-medium">
            {(cursorFreqHz / 1000).toFixed(2)} kHz ·{' '}
            {magScale === 'db' ? `${cursorMagDb.toFixed(1)} dB` : `${cursorMagLin.toFixed(3)} V`}
          </div>
        </div>
        <div className="glass-row rounded-xl px-2.5 py-1.5">
          <div className="font-sans text-[13px] font-medium text-[#475569]">Peak Detected</div>
          <div className="font-mono text-[14px] text-[#16A34A] font-medium">
            {(freqs[peakIdx] / 1000).toFixed(2)} kHz ({peakVal.toFixed(3)} V)
          </div>
        </div>
        <div className="glass-row rounded-xl px-2.5 py-1.5">
          <div className="font-sans text-[13px] font-medium text-[#475569]">Bandwidth (B = 2W)</div>
          <div className="font-mono text-[14px] text-[#2563EB] font-medium">
            {bandwidthHz.toLocaleString()} Hz (f_m={fm} Hz)
          </div>
        </div>
        <div className="glass-row rounded-xl px-2.5 py-1.5">
          <div className="font-sans text-[13px] font-medium text-[#475569]">Carrier &amp; Noise</div>
          <div className="font-mono text-[14px] text-[#0F172A] font-medium">
            P_c=0 · {noiseEnabled ? `SNR ${snrDb} dB` : 'Clean'}
          </div>
        </div>
      </div>
    </div>
  );
}
