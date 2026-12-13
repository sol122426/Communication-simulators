import React, { useRef, useEffect, useCallback } from 'react';

function formatMillisecondsTick(sec) {
  return (sec * 1000).toFixed(1);
}

function formatAxisTick(val) {
  return val.toFixed(1);
}

function hexToRgba(hex, alpha) {
  const clean = hex.replace('#', '');
  const r = parseInt(clean.substring(0, 2), 16);
  const g = parseInt(clean.substring(2, 4), 16);
  const b = parseInt(clean.substring(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

/**
 * HiDPI oscilloscope canvas matching the #F8F9FC inset plot frame and #64748B/#E2E8F0 grid palette.
 */
export function WaveformCanvas({
  tValues,
  yValues,
  overlayValues = null,
  envelopeValues = null,
  showOverlay = true,
  yMin = -2.2,
  yMax = 2.2,
  color = '#7C3AED',
  strokeWidth = 2.4,
  fillEnvelope = false,
  yAxisLabel = 'Amplitude (V)',
  xAxisLabel = 'Time t (ms)',
  playheadNorm = null,
}) {
  const canvasRef = useRef(null);

  const drawWaveform = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas || !tValues || !yValues) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = Math.max(2, window.devicePixelRatio || 1);
    const rect = canvas.getBoundingClientRect();
    const w = rect.width;
    const h = rect.height;
    if (w <= 0 || h <= 0) return;

    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    ctx.scale(dpr, dpr);

    ctx.fillStyle = '#F8F9FC';
    ctx.fillRect(0, 0, w, h);

    const padL = 50;
    const padR = 12;
    const padT = 10;
    const padB = 42;
    const plotW = w - padL - padR;
    const plotH = h - padT - padB;

    if (plotW <= 20 || plotH <= 20) return;

    const tMin = tValues[0];
    const tMax = tValues[tValues.length - 1];
    const tSpan = Math.max(1e-9, tMax - tMin);

    const mapX = (t) => padL + ((t - tMin) / tSpan) * plotW;
    const mapY = (val) => padT + ((yMax - val) / Math.max(1e-6, yMax - yMin)) * plotH;
    const zeroY = mapY(0);

    // Y gridlines & ticks
    const yTicks = 5;
    for (let i = 0; i < yTicks; i++) {
      const frac = i / (yTicks - 1);
      const yVal = yMax - frac * (yMax - yMin);
      const py = padT + frac * plotH;

      ctx.strokeStyle = '#E2E8F0';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(padL, py);
      ctx.lineTo(w - padR, py);
      ctx.stroke();

      ctx.fillStyle = '#475569';
      ctx.font = '500 12px "JetBrains Mono", ui-monospace, monospace';
      ctx.textAlign = 'right';
      ctx.textBaseline = 'middle';
      ctx.fillText(formatAxisTick(yVal), padL - 7, py);
    }

    // X gridlines & ticks (ms)
    const xTicks = 5;
    for (let i = 0; i < xTicks; i++) {
      const frac = i / (xTicks - 1);
      const px = padL + frac * plotW;
      const tVal = tMin + frac * tSpan;

      ctx.strokeStyle = '#E2E8F0';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(px, padT);
      ctx.lineTo(px, h - padB);
      ctx.stroke();

      ctx.fillStyle = '#475569';
      ctx.font = '500 12px "JetBrains Mono", ui-monospace, monospace';
      ctx.textAlign = i === 0 ? 'left' : i === xTicks - 1 ? 'right' : 'center';
      ctx.textBaseline = 'top';
      ctx.fillText(formatMillisecondsTick(tVal), px, h - padB + 6);
    }

    // Dashed zero reference guide
    ctx.strokeStyle = '#CBD5E1';
    ctx.lineWidth = 1.2;
    ctx.setLineDash([4, 3]);
    ctx.beginPath();
    ctx.moveTo(padL, zeroY);
    ctx.lineTo(w - padR, zeroY);
    ctx.stroke();
    ctx.setLineDash([]);

    // L-frame axes (#64748B)
    ctx.strokeStyle = '#64748B';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(padL, padT);
    ctx.lineTo(padL, h - padB);
    ctx.lineTo(w - padR, h - padB);
    ctx.stroke();

    ctx.save();
    ctx.beginPath();
    ctx.rect(padL, padT, plotW, plotH);
    ctx.clip();

    // Optional symmetric +/- envelope guide & subtle fill for DSB-SC modulated signal
    if (envelopeValues && envelopeValues.length === tValues.length) {
      if (fillEnvelope) {
        ctx.fillStyle = hexToRgba(color, 0.08);
        ctx.beginPath();
        for (let i = 0; i < tValues.length; i++) {
          const px = mapX(tValues[i]);
          const py = mapY(envelopeValues[i]);
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        for (let i = tValues.length - 1; i >= 0; i--) {
          ctx.lineTo(mapX(tValues[i]), mapY(-envelopeValues[i]));
        }
        ctx.closePath();
        ctx.fill();
      }

      ctx.strokeStyle = 'rgba(22, 163, 74, 0.85)';
      ctx.lineWidth = 1.6;
      ctx.setLineDash([4, 3]);

      ctx.beginPath();
      for (let i = 0; i < tValues.length; i++) {
        const px = mapX(tValues[i]);
        const py = mapY(envelopeValues[i]);
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.stroke();

      ctx.strokeStyle = 'rgba(220, 38, 38, 0.78)';
      ctx.beginPath();
      for (let i = 0; i < tValues.length; i++) {
        const px = mapX(tValues[i]);
        const py = mapY(-envelopeValues[i]);
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.stroke();
      ctx.setLineDash([]);
    }

    // Optional reference m(t) overlay
    if (overlayValues && showOverlay && overlayValues.length === tValues.length) {
      ctx.strokeStyle = 'rgba(124, 58, 237, 0.78)';
      ctx.lineWidth = 1.8;
      ctx.setLineDash([4, 3]);
      ctx.beginPath();
      for (let i = 0; i < tValues.length; i++) {
        const px = mapX(tValues[i]);
        const py = mapY(overlayValues[i]);
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.stroke();
      ctx.setLineDash([]);
    }

    // Crisp waveform trace
    ctx.strokeStyle = color;
    ctx.lineWidth = strokeWidth;
    ctx.lineJoin = strokeWidth < 2.2 ? 'miter' : 'round';
    ctx.lineCap = 'round';
    ctx.beginPath();
    for (let i = 0; i < tValues.length; i++) {
      const px = mapX(tValues[i]);
      const py = mapY(yValues[i]);
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.stroke();

    // Synchronized playhead
    if (typeof playheadNorm === 'number' && Number.isFinite(playheadNorm) && tValues.length > 1) {
      const clamped = Math.max(0, Math.min(1, playheadNorm));
      const idx = Math.min(tValues.length - 1, Math.max(0, Math.round(clamped * (tValues.length - 1))));
      const px = padL + clamped * plotW;
      const py = mapY(yValues[idx]);

      ctx.strokeStyle = '#DC2626';
      ctx.lineWidth = 1.4;
      ctx.setLineDash([4, 3]);
      ctx.beginPath();
      ctx.moveTo(px, padT);
      ctx.lineTo(px, h - padB);
      ctx.stroke();
      ctx.setLineDash([]);

      if (Number.isFinite(py)) {
        ctx.fillStyle = 'rgba(220, 38, 38, 0.2)';
        ctx.beginPath();
        ctx.arc(px, py, 8, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#DC2626';
        ctx.strokeStyle = '#F8F9FC';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(px, py, 4.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
    }

    ctx.restore();

    // Rotated Y-axis label
    ctx.save();
    ctx.fillStyle = '#475569';
    ctx.font = '500 12px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.translate(12, padT + plotH / 2);
    ctx.rotate(-Math.PI / 2);
    ctx.fillText(yAxisLabel, 0, 0);
    ctx.restore();

    // Bottom X-axis label (well clear of X ticks)
    ctx.fillStyle = '#475569';
    ctx.font = '500 12px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'bottom';
    ctx.fillText(xAxisLabel, padL + plotW / 2, h - 6);
  }, [
    tValues,
    yValues,
    overlayValues,
    envelopeValues,
    showOverlay,
    yMin,
    yMax,
    color,
    strokeWidth,
    fillEnvelope,
    yAxisLabel,
    xAxisLabel,
    playheadNorm,
  ]);

  useEffect(() => {
    drawWaveform();
  }, [drawWaveform]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return undefined;
    let frameId = null;
    const observer = new ResizeObserver(() => {
      if (frameId !== null) window.cancelAnimationFrame(frameId);
      frameId = window.requestAnimationFrame(() => {
        frameId = null;
        drawWaveform();
      });
    });
    observer.observe(canvas);
    return () => {
      if (frameId !== null) window.cancelAnimationFrame(frameId);
      observer.disconnect();
    };
  }, [drawWaveform]);

  return (
    <div className="w-full h-full flex-1 min-h-0 overflow-hidden chart-canvas-fill">
      <canvas ref={canvasRef} className="w-full h-full block" />
    </div>
  );
}

/**
 * DSB-SC Magnitude Spectrum |S(f)| Canvas matching the #F8F9FC inset plot frame and #64748B/#E2E8F0 grid palette.
 */
export function SpectrumCanvas({
  mode = 'passband',
  isVoice = false,
  fMin,
  fMax,
  fc,
  fm,
  fFrequencies,
  fMagnitudes,
  peakHeight = 0.5,
  yMax = 2.2,
  yAxisLabel = '|S(f)| (V)',
  xAxisLabel = 'Frequency f (Hz)',
  color = '#0D9488',
}) {
  const canvasRef = useRef(null);

  const drawSpectrum = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas || !fFrequencies || !fMagnitudes) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = Math.max(2, window.devicePixelRatio || 1);
    const rect = canvas.getBoundingClientRect();
    const w = rect.width;
    const h = rect.height;
    if (w <= 0 || h <= 0) return;

    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    ctx.scale(dpr, dpr);

    ctx.fillStyle = '#F8F9FC';
    ctx.fillRect(0, 0, w, h);

    const padL = 50;
    const padR = 12;
    const padT = 18;
    const padB = 42;
    const plotW = w - padL - padR;
    const plotH = h - padT - padB;

    if (plotW <= 20 || plotH <= 20) return;

    const fSpan = Math.max(100, fMax - fMin);
    const magMax = Math.max(1.0, yMax);

    const mapX = (fHz) => padL + ((fHz - fMin) / fSpan) * plotW;
    const mapY = (mag) => padT + ((magMax - mag) / magMax) * plotH;

    // Shaded passband / LPF band + dashed boundary lines
    if (mode === 'passband') {
      const xBw1 = Math.max(padL, mapX(fc - fm));
      const xBw2 = Math.min(w - padR, mapX(fc + fm));
      const bwWidth = Math.max(2, xBw2 - xBw1);
      ctx.fillStyle = 'rgba(13, 148, 136, 0.1)';
      ctx.fillRect(xBw1, padT, bwWidth, plotH);

      ctx.strokeStyle = '#0D9488';
      ctx.lineWidth = 1.4;
      ctx.setLineDash([4, 3]);
      ctx.strokeRect(xBw1, padT, bwWidth, plotH);
      ctx.setLineDash([]);
    } else {
      const xBwEnd = Math.min(w - padR, mapX(fm));
      const bwWidth = Math.max(2, xBwEnd - padL);
      ctx.fillStyle = 'rgba(124, 58, 237, 0.1)';
      ctx.fillRect(padL, padT, bwWidth, plotH);

      ctx.strokeStyle = '#7C3AED';
      ctx.lineWidth = 1.4;
      ctx.setLineDash([4, 3]);
      ctx.strokeRect(padL, padT, bwWidth, plotH);
      ctx.setLineDash([]);
    }

    // Y ticks & solid light grid
    const yTicks = 4;
    for (let i = 0; i < yTicks; i++) {
      const frac = i / (yTicks - 1);
      const magVal = magMax * (1 - frac);
      const py = padT + frac * plotH;

      ctx.strokeStyle = '#E2E8F0';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(padL, py);
      ctx.lineTo(w - padR, py);
      ctx.stroke();

      ctx.fillStyle = '#475569';
      ctx.font = '500 12px "JetBrains Mono", ui-monospace, monospace';
      ctx.textAlign = 'right';
      ctx.textBaseline = 'middle';
      ctx.fillText(formatAxisTick(magVal), padL - 7, py);
    }

    // X ticks
    const xTicks = 5;
    for (let i = 0; i < xTicks; i++) {
      const frac = i / (xTicks - 1);
      const px = padL + frac * plotW;
      const fValHz = fMin + frac * fSpan;

      ctx.strokeStyle = '#E2E8F0';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(px, padT);
      ctx.lineTo(px, h - padB);
      ctx.stroke();

      ctx.fillStyle = '#475569';
      ctx.font = '500 12px "JetBrains Mono", ui-monospace, monospace';
      ctx.textAlign = i === 0 ? 'left' : i === xTicks - 1 ? 'right' : 'center';
      ctx.textBaseline = 'top';
      ctx.fillText(`${Math.round(fValHz)}`, px, h - padB + 6);
    }

    // L-frame axes (#64748B)
    ctx.strokeStyle = '#64748B';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(padL, padT);
    ctx.lineTo(padL, h - padB);
    ctx.lineTo(w - padR, h - padB);
    ctx.stroke();

    // Suppressed carrier reference line at fc
    if (mode === 'passband') {
      const xFc = mapX(fc);
      if (xFc >= padL && xFc <= w - padR) {
        ctx.strokeStyle = '#64748B';
        ctx.lineWidth = 1.3;
        ctx.setLineDash([4, 3]);
        ctx.beginPath();
        ctx.moveTo(xFc, padT);
        ctx.lineTo(xFc, h - padB);
        ctx.stroke();
        ctx.setLineDash([]);

        ctx.fillStyle = '#334155';
        ctx.font = '600 12px "JetBrains Mono", ui-monospace, monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'bottom';
        ctx.fillText('fc', xFc, padT - 4);
      }
    }

    ctx.save();
    ctx.beginPath();
    ctx.rect(padL, padT, plotW, plotH);
    ctx.clip();

    ctx.beginPath();
    ctx.moveTo(mapX(fFrequencies[0]), h - padB);
    for (let i = 0; i < fFrequencies.length; i++) {
      ctx.lineTo(mapX(fFrequencies[i]), mapY(fMagnitudes[i]));
    }
    ctx.lineTo(mapX(fFrequencies[fFrequencies.length - 1]), h - padB);
    ctx.closePath();
    ctx.fillStyle = hexToRgba(color, 0.14);
    ctx.fill();

    ctx.strokeStyle = color;
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    for (let i = 0; i < fFrequencies.length; i++) {
      const px = mapX(fFrequencies[i]);
      const py = mapY(fMagnitudes[i]);
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.stroke();

    // Dynamic LSB / USB or Baseband labels
    if (mode === 'passband') {
      if (isVoice) {
        ctx.fillStyle = '#334155';
        ctx.font = '600 12px "JetBrains Mono", ui-monospace, monospace';
        ctx.textBaseline = 'top';
        ctx.textAlign = 'center';
        ctx.fillText('LSB', padL + plotW * 0.25, padT + 4);
        ctx.fillText('USB', padL + plotW * 0.75, padT + 4);
      } else {
        const xLsb = mapX(fc - fm);
        const xUsb = mapX(fc + fm);
        const yPeak = Math.max(padT + 26, mapY(peakHeight) - 4);
        const crowded = xUsb - xLsb < 60;
        ctx.fillStyle = '#334155';
        ctx.font = '600 12px "JetBrains Mono", ui-monospace, monospace';
        ctx.textBaseline = 'bottom';
        ctx.textAlign = crowded ? 'right' : 'center';
        ctx.fillText('LSB', crowded ? xLsb - 5 : xLsb, yPeak);
        ctx.textAlign = crowded ? 'left' : 'center';
        ctx.fillText('USB', crowded ? xUsb + 5 : xUsb, yPeak);
      }
    } else if (!isVoice) {
      const xFm = mapX(fm);
      const yPeak = Math.max(padT + 14, mapY(peakHeight) - 4);
      if (xFm >= padL + 10 && xFm <= w - padR - 10) {
        ctx.fillStyle = '#334155';
        ctx.font = '600 12px "JetBrains Mono", ui-monospace, monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'bottom';
        ctx.fillText('fm', xFm, yPeak);
      }
    }
    ctx.restore();

    // Axis Labels
    ctx.save();
    ctx.fillStyle = '#475569';
    ctx.font = '500 12px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.translate(12, padT + plotH / 2);
    ctx.rotate(-Math.PI / 2);
    ctx.fillText(yAxisLabel, 0, 0);
    ctx.restore();

    ctx.fillStyle = '#475569';
    ctx.font = '500 12px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'bottom';
    ctx.fillText(xAxisLabel, padL + plotW / 2, h - 6);
  }, [
    mode,
    isVoice,
    fMin,
    fMax,
    fc,
    fm,
    fFrequencies,
    fMagnitudes,
    peakHeight,
    yMax,
    yAxisLabel,
    xAxisLabel,
    color,
  ]);

  useEffect(() => {
    drawSpectrum();
  }, [drawSpectrum]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return undefined;
    let frameId = null;
    const observer = new ResizeObserver(() => {
      if (frameId !== null) window.cancelAnimationFrame(frameId);
      frameId = window.requestAnimationFrame(() => {
        frameId = null;
        drawSpectrum();
      });
    });
    observer.observe(canvas);
    return () => {
      if (frameId !== null) window.cancelAnimationFrame(frameId);
      observer.disconnect();
    };
  }, [drawSpectrum]);

  return (
    <div className="w-full h-full flex-1 min-h-0 overflow-hidden chart-canvas-fill">
      <canvas ref={canvasRef} className="w-full h-full block" />
    </div>
  );
}
