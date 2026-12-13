import React, { useRef, useEffect, useCallback } from 'react';
import {
  extractWaveformEnvelope,
  computeInstantaneousRms,
} from './voiceNoiseMath.js';

/**
 * High-detail 45ms zoomed live oscilloscope trace + instantaneous RMS level meter.
 * Shows actual vocal wave cycles (clean) vs Gaussian noise spikes (noisy) in real time.
 */
function LiveDetailOscilloscope({
  samples,
  sampleRate,
  currentTimeSec,
  yBound,
  strokeColor,
  isPlaying,
  label,
}) {
  const scopeRef = useRef(null);
  const rms = computeInstantaneousRms(samples, sampleRate, currentTimeSec, 55);
  const levelPct = Math.min(100, Math.round((rms / Math.max(0.25, yBound * 0.45)) * 100));

  useEffect(() => {
    const canvas = scopeRef.current;
    if (!canvas) return;
    const width = canvas.clientWidth || 320;
    const height = 46;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    if (canvas.width !== Math.floor(width * dpr) || canvas.height !== Math.floor(height * dpr)) {
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
    }

    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    ctx.fillStyle = '#F8FAFC';
    ctx.fillRect(0, 0, width, height);

    const midY = height / 2;
    ctx.strokeStyle = '#E2E8F0';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, midY);
    ctx.lineTo(width, midY);
    ctx.stroke();

    if (!samples || samples.length === 0 || !sampleRate) return;

    // 45ms zoomed waveform detail at current playback/cursor position
    const spanSamples = Math.max(64, Math.floor(sampleRate * 0.045));
    const centerIdx = Math.min(
      samples.length - 1,
      Math.max(0, Math.floor(currentTimeSec * sampleRate))
    );
    const startIdx = Math.max(0, centerIdx - Math.floor(spanSamples * 0.5));
    const endIdx = Math.min(samples.length - 1, startIdx + spanSamples);
    const actualSpan = Math.max(1, endIdx - startIdx);
    const safeBound = Math.max(0.5, yBound || 1);

    ctx.strokeStyle = strokeColor;
    ctx.lineWidth = isPlaying ? 1.75 : 1.35;
    ctx.beginPath();
    for (let px = 0; px < width; px++) {
      const idx = startIdx + Math.floor((px / Math.max(1, width - 1)) * actualSpan);
      const val = samples[Math.min(samples.length - 1, idx)] || 0;
      const clamped = Math.max(-safeBound, Math.min(safeBound, val));
      const y = midY - (clamped / safeBound) * (height * 0.44);
      if (px === 0) ctx.moveTo(px, y);
      else ctx.lineTo(px, y);
    }
    ctx.stroke();
  }, [samples, sampleRate, currentTimeSec, yBound, strokeColor, isPlaying]);

  return (
    <div className="mt-2 pt-2 border-t border-[#F1F5F9] flex items-center gap-3">
      <div className="shrink-0 w-[112px]">
        <div className="flex items-center justify-between text-[11px] font-sans font-semibold text-[#475569] mb-1">
          <span>{isPlaying ? 'Live Signal' : label}</span>
          <span className="font-mono tabular-nums" style={{ color: strokeColor }}>
            {rms.toFixed(2)}
          </span>
        </div>
        <div className="w-full h-2 rounded-full bg-[#E2E8F0] overflow-hidden">
          <div
            className="h-full rounded-full transition-[width] duration-75"
            style={{
              width: `${levelPct}%`,
              backgroundColor: strokeColor,
            }}
          />
        </div>
      </div>

      <div className="flex-1 min-w-0">
        <canvas
          ref={scopeRef}
          aria-label={`${label} 45 millisecond oscilloscope trace`}
          className="w-full h-[46px] rounded-lg border border-[#E2E8F0] block"
        />
      </div>
    </div>
  );
}

/**
 * Interactive High-DPI Canvas 2D waveform plot with smooth scrolling during playback,
 * click/drag seeking, independent moving cursor, and zoomed live oscilloscope trace.
 */
export default function VoiceWaveformCanvas({
  title,
  equationTag,
  statusText,
  samples,
  sampleRate,
  duration,
  windowStartSec,
  windowDurationSec,
  currentTimeSec,
  yBound,
  strokeColor = '#7C3AED',
  fillColor = 'rgba(124, 58, 237, 0.16)',
  playheadColor = '#0F172A',
  isPlayingThis = false,
  oscilloscopeLabel = '45ms Zoom',
  onSeekTime,
}) {
  const containerRef = useRef(null);
  const canvasRef = useRef(null);
  const isDraggingRef = useRef(false);
  const dragWindowRef = useRef(null);

  const draw = useCallback(() => {
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container) return;

    const width = container.clientWidth;
    const height = container.clientHeight;
    if (width <= 0 || height <= 0) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const targetW = Math.floor(width * dpr);
    const targetH = Math.floor(height * dpr);
    if (canvas.width !== targetW || canvas.height !== targetH) {
      canvas.width = targetW;
      canvas.height = targetH;
    }

    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const padLeft = 52;
    const padRight = 14;
    const padTop = 10;
    const padBottom = 30;
    const plotW = Math.max(20, width - padLeft - padRight);
    const plotH = Math.max(20, height - padTop - padBottom);
    const midY = padTop + plotH / 2;

    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, width, height);

    ctx.fillStyle = '#F8FAFC';
    ctx.fillRect(padLeft, padTop, plotW, plotH);

    // Horizontal grid lines
    const safeBound = Math.max(0.5, yBound || 1);
    const yFracs = [-1, -0.5, 0, 0.5, 1];
    ctx.font = '500 10.5px "JetBrains Mono", ui-monospace, monospace';
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';

    yFracs.forEach((frac) => {
      const y = midY - frac * (plotH / 2);
      ctx.strokeStyle = frac === 0 ? '#CBD5E1' : '#E2E8F0';
      ctx.lineWidth = frac === 0 ? 1.2 : 1;
      ctx.beginPath();
      ctx.moveTo(padLeft, y);
      ctx.lineTo(padLeft + plotW, y);
      ctx.stroke();

      const labelVal = (frac * safeBound).toFixed(1);
      ctx.fillStyle = '#64748B';
      ctx.fillText(labelVal, padLeft - 6, y);
    });

    // Y-axis title ("Amplitude")
    ctx.save();
    ctx.translate(12, padTop + plotH / 2);
    ctx.rotate(-Math.PI / 2);
    ctx.font = '600 10.5px "Inter", system-ui, sans-serif';
    ctx.fillStyle = '#475569';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('Amplitude', 0, 0);
    ctx.restore();

    // Vertical time ticks aligned to actual scrolling/static time
    const numTimeTicks = 5;
    ctx.font = '500 10.5px "JetBrains Mono", ui-monospace, monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    for (let i = 0; i <= numTimeTicks; i++) {
      const u = i / numTimeTicks;
      const x = padLeft + u * plotW;
      ctx.strokeStyle = '#E2E8F0';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(x, padTop);
      ctx.lineTo(x, padTop + plotH);
      ctx.stroke();

      const tVal = windowStartSec + u * windowDurationSec;
      ctx.fillStyle = '#64748B';
      ctx.fillText(`${tVal.toFixed(1)}s`, x, padTop + plotH + 4);
    }

    // X-axis title ("Time (s)")
    ctx.font = '600 10.5px "Inter", system-ui, sans-serif';
    ctx.fillStyle = '#475569';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'bottom';
    ctx.fillText('Time (s)', padLeft + plotW / 2, height - 2);

    ctx.strokeStyle = '#E2E8F0';
    ctx.lineWidth = 1;
    ctx.strokeRect(padLeft, padTop, plotW, plotH);

    // Waveform min/max envelope
    if (samples && samples.length > 0 && sampleRate > 0) {
      const bins = Math.min(840, Math.max(240, Math.floor(plotW)));
      const { minArr, maxArr } = extractWaveformEnvelope(
        samples,
        sampleRate,
        windowStartSec,
        windowDurationSec,
        bins
      );

      const clipEndU =
        windowDurationSec > 0
          ? Math.max(0, Math.min(1, (duration - windowStartSec) / windowDurationSec))
          : 1;
      const maxBin = Math.floor(clipEndU * bins);

      if (maxBin > 1) {
        ctx.save();
        ctx.beginPath();
        ctx.rect(padLeft, padTop, plotW, plotH);
        ctx.clip();

        if (isPlayingThis && currentTimeSec > windowStartSec) {
          const playedU = Math.max(
            0,
            Math.min(1, (currentTimeSec - windowStartSec) / Math.max(1e-6, windowDurationSec))
          );
          ctx.fillStyle = 'rgba(124, 58, 237, 0.05)';
          ctx.fillRect(padLeft, padTop, playedU * plotW, plotH);
        }

        ctx.fillStyle = fillColor;
        ctx.beginPath();
        for (let b = 0; b < maxBin; b++) {
          const x = padLeft + ((b + 0.5) / bins) * plotW;
          const yTop = midY - (maxArr[b] / safeBound) * (plotH / 2);
          if (b === 0) ctx.moveTo(x, yTop);
          else ctx.lineTo(x, yTop);
        }
        for (let b = maxBin - 1; b >= 0; b--) {
          const x = padLeft + ((b + 0.5) / bins) * plotW;
          const yBot = midY - (minArr[b] / safeBound) * (plotH / 2);
          ctx.lineTo(x, yBot);
        }
        ctx.closePath();
        ctx.fill();

        ctx.strokeStyle = strokeColor;
        ctx.lineWidth = 1.25;
        ctx.beginPath();
        for (let b = 0; b < maxBin; b++) {
          const x = padLeft + ((b + 0.5) / bins) * plotW;
          const yTop = midY - (maxArr[b] / safeBound) * (plotH / 2);
          const yBot = midY - (minArr[b] / safeBound) * (plotH / 2);
          ctx.moveTo(x, yTop);
          ctx.lineTo(x, Math.abs(yBot - yTop) < 1 ? yTop + 1 : yBot);
        }
        ctx.stroke();

        ctx.restore();
      }
    }

    // Independent playback indicator
    if (
      duration > 0 &&
      currentTimeSec >= windowStartSec &&
      currentTimeSec <= windowStartSec + windowDurationSec
    ) {
      const u = (currentTimeSec - windowStartSec) / Math.max(1e-6, windowDurationSec);
      const px = padLeft + u * plotW;
      ctx.strokeStyle = isPlayingThis ? strokeColor : playheadColor;
      ctx.lineWidth = isPlayingThis ? 2.2 : 1.6;
      ctx.beginPath();
      ctx.moveTo(px, padTop);
      ctx.lineTo(px, padTop + plotH);
      ctx.stroke();

      ctx.fillStyle = isPlayingThis ? strokeColor : playheadColor;
      ctx.beginPath();
      ctx.arc(px, padTop + 4, 3.8, 0, Math.PI * 2);
      ctx.fill();
    }
  }, [
    samples,
    sampleRate,
    duration,
    windowStartSec,
    windowDurationSec,
    currentTimeSec,
    yBound,
    strokeColor,
    fillColor,
    playheadColor,
    isPlayingThis,
  ]);

  useEffect(() => {
    draw();
  }, [draw]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container || typeof ResizeObserver === 'undefined') return undefined;
    const ro = new ResizeObserver(() => draw());
    ro.observe(container);
    return () => ro.disconnect();
  }, [draw]);

  const seekFromClientX = useCallback(
    (clientX, commitAudio = false) => {
      if (!onSeekTime || !containerRef.current || duration <= 0) return;
      const win = dragWindowRef.current || {
        start: windowStartSec,
        span: windowDurationSec,
      };
      const rect = containerRef.current.getBoundingClientRect();
      const padLeft = 52;
      const padRight = 14;
      const plotW = Math.max(20, rect.width - padLeft - padRight);
      const u = Math.max(0, Math.min(1, (clientX - rect.left - padLeft) / plotW));
      const targetSec = Math.max(0, Math.min(duration, win.start + u * win.span));
      onSeekTime(targetSec, commitAudio);
    },
    [onSeekTime, duration, windowStartSec, windowDurationSec]
  );

  return (
    <div
      className={`bg-[#FFFFFF] border rounded-2xl p-3.5 transition-colors ${
        isPlayingThis ? 'border-[#7C3AED] shadow-[0_2px_10px_rgba(124,58,237,0.08)]' : 'border-[#E5E7EB]'
      }`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
        <div className="flex flex-wrap items-baseline gap-2 min-w-0">
          <h3 className="font-title text-[15px] font-bold text-[#0F172A] truncate">
            {title}
          </h3>
          {equationTag && (
            <span className="font-mono text-[12px] font-medium text-[#64748B]">
              {equationTag}
            </span>
          )}
        </div>
        {statusText && (
          <span
            className="font-sans text-[12px] font-semibold tabular-nums"
            style={{ color: strokeColor }}
          >
            {statusText}
          </span>
        )}
      </div>

      <div
        ref={containerRef}
        onPointerDown={(e) => {
          isDraggingRef.current = true;
          dragWindowRef.current = { start: windowStartSec, span: windowDurationSec };
          e.currentTarget.setPointerCapture?.(e.pointerId);
          seekFromClientX(e.clientX, true);
        }}
        onPointerMove={(e) => {
          if (isDraggingRef.current) {
            seekFromClientX(e.clientX, false);
          }
        }}
        onPointerUp={(e) => {
          if (isDraggingRef.current) {
            isDraggingRef.current = false;
            seekFromClientX(e.clientX, true);
            dragWindowRef.current = null;
          }
        }}
        onPointerCancel={() => {
          isDraggingRef.current = false;
          dragWindowRef.current = null;
        }}
        className="w-full h-[185px] sm:h-[205px] cursor-pointer select-none touch-none"
      >
        <canvas ref={canvasRef} className="w-full h-full block" />
      </div>

      <LiveDetailOscilloscope
        samples={samples}
        sampleRate={sampleRate}
        currentTimeSec={currentTimeSec}
        yBound={yBound}
        strokeColor={strokeColor}
        isPlaying={isPlayingThis}
        label={oscilloscopeLabel}
      />
    </div>
  );
}
