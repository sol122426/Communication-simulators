import React, { useState, useRef, useMemo, useEffect, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { GraphToolbar, exportVisualAsPng } from '../../components/platform/ChartBox.jsx';
import { useWorkspaceNav } from '../../components/platform/WorkspaceNavContext.jsx';
import { SvgPlayhead, usePlayhead } from '../../components/platform/PlayheadContext.jsx';
import { TASK1_WAVEFORMS } from './fourierMath.js';

const HARMONIC_COLORS = [
  '#0369A1',
  '#EA580C',
  '#16A34A',
  '#0D9488',
  '#B45309',
  '#DC2626',
  '#475569',
];

const WAVEFORM_LABEL_MAP = Object.fromEntries(
  TASK1_WAVEFORMS.map((w) => [w.id, w.label])
);

function useStageDimensions(ref, fallbackW = 620, fallbackH = 215, remeasureKey = false) {
  const [size, setSize] = useState({ width: fallbackW, height: fallbackH });

  useEffect(() => {
    const el = ref.current;
    if (!el) return undefined;
    let rafId = null;
    const update = () => {
      const rect = el.getBoundingClientRect();
      const w = Math.max(300, Math.floor(rect.width));
      const h = Math.max(150, Math.floor(rect.height));
      if (rect.width > 40 && rect.height > 40) {
        setSize((prev) => (prev.width === w && prev.height === h ? prev : { width: w, height: h }));
      }
    };
    const schedule = () => {
      if (rafId !== null) window.cancelAnimationFrame(rafId);
      rafId = window.requestAnimationFrame(() => {
        rafId = null;
        update();
      });
    };
    update();
    if (typeof ResizeObserver !== 'undefined') {
      const obs = new ResizeObserver(schedule);
      obs.observe(el);
      return () => {
        if (rafId !== null) window.cancelAnimationFrame(rafId);
        obs.disconnect();
      };
    }
    window.addEventListener('resize', schedule);
    return () => {
      if (rafId !== null) window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', schedule);
    };
  }, [ref, remeasureKey]);

  return size;
}

/**
 * Interactive Time-Domain Chart with Zoom, Pan, Auto-Fit, Resizable Height, Fullscreen, Collapse, and PNG Export.
 */
export function TimeDomainChart({
  waveformData,
  compareWaveformData = null,
  compareLabel = null,
  amplitude,
  harmonicsCount,
  waveform = 'square',
  modulationMode = 'none',
  showHarmonics = false,
  compactMode = false,
  isCollapsed = false,
  onToggleCollapse,
  syncZoom = false,
  syncedView = null,
  onSyncedViewChange = null,
  resetSignal = 0,
  heightClass = null,
  embedded = false,
  hideToolbar = false,
  barePlot = false,
  externalAutoFit = null,
  isBoxFullscreen = false,
  externalSvgRef = null,
  viewState = null,
  onViewStateChange = null,
  remeasureKey = null,
}) {
  const internalSvgRef = useRef(null);
  const svgRef = externalSvgRef || internalSvgRef;
  const fullscreenSvgRef = useRef(null);
  const stageContainerRef = useRef(null);
  const dragRef = useRef(null);
  const { playheadNorm, isPlaying } = usePlayhead();
  const { isExpanded: isWorkspaceExpanded = false, graphZoom = 1 } = useWorkspaceNav();
  const stageSize = useStageDimensions(
    stageContainerRef,
    680,
    380,
    `${isBoxFullscreen}-${remeasureKey ?? ''}`
  );

  const [hoverIdx, setHoverIdx] = useState(null);
  const [localView, setLocalView] = useState({ zoom: 1, panNorm: 0.5, yPanFrac: 0 });
  const [localAutoFit, setLocalAutoFit] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [isPanning, setIsPanning] = useState(false);

  const autoFit = externalAutoFit !== null ? externalAutoFit : localAutoFit;
  const setAutoFit = setLocalAutoFit;
  const view = viewState || (syncZoom && syncedView ? syncedView : localView);
  const setView = useCallback(
    (updater) => {
      if (onViewStateChange) {
        onViewStateChange((prev) => (typeof updater === 'function' ? updater(prev) : updater));
      } else if (syncZoom && onSyncedViewChange) {
        onSyncedViewChange((prev) => (typeof updater === 'function' ? updater(prev) : updater));
      } else {
        setLocalView((prev) => (typeof updater === 'function' ? updater(prev) : updater));
      }
    },
    [onViewStateChange, syncZoom, onSyncedViewChange]
  );

  // Reset local view & autoFit when global Reset All triggers
  useEffect(() => {
    if (resetSignal > 0) {
      setLocalView({ zoom: 1, panNorm: 0.5, yPanFrac: 0 });
      setAutoFit(false);
      setIsFullscreen(false);
    }
  }, [resetSignal]);

  // Escape key exits graph fullscreen
  useEffect(() => {
    if (!isFullscreen) return undefined;
    const onKey = (e) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        setIsFullscreen(false);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isFullscreen]);

  const {
    tStart,
    tEnd,
    points,
    individualTraces,
    maxAbsSignal,
  } = waveformData;

  const width = isFullscreen ? 960 : stageSize.width;
  const height = isFullscreen ? 480 : stageSize.height || (compactMode ? 260 : 310);
  const padding = { top: 10, right: 14, bottom: 44, left: 52 };
  const plotW = Math.max(120, width - padding.left - padding.right);
  const plotH = Math.max(80, height - padding.top - padding.bottom);

  // Compute zoomed X window
  const fullSpan = Math.max(1e-6, tEnd - tStart);
  const visibleSpan = fullSpan / Math.max(1, view.zoom);
  const centerT = tStart + view.panNorm * fullSpan;
  const clampedCenterT = Math.max(
    tStart + visibleSpan / 2,
    Math.min(tEnd - visibleSpan / 2, centerT)
  );
  const viewTStart = view.zoom <= 1 ? tStart : clampedCenterT - visibleSpan / 2;
  const viewTEnd = view.zoom <= 1 ? tEnd : clampedCenterT + visibleSpan / 2;

  // Compute Y bounds (supports Auto-Fit tight scaling + Y-zoom when zoomed > 1)
  const { yMin, yMax, yTicks } = useMemo(() => {
    let rawBound = Math.max(0.8, maxAbsSignal || amplitude, amplitude * 1.15);
    if (compareWaveformData?.maxAbsSignal) {
      rawBound = Math.max(rawBound, compareWaveformData.maxAbsSignal);
    }

    if (autoFit && points.length > 0) {
      let minV = Infinity;
      let maxV = -Infinity;
      for (let i = 0; i < points.length; i++) {
        const pt = points[i];
        if (pt.t < viewTStart || pt.t > viewTEnd) continue;
        if (pt.reconstructed < minV) minV = pt.reconstructed;
        if (pt.reconstructed > maxV) maxV = pt.reconstructed;
        if (modulationMode === 'none') {
          if (pt.ideal < minV) minV = pt.ideal;
          if (pt.ideal > maxV) maxV = pt.ideal;
        }
      }
      if (Number.isFinite(minV) && Number.isFinite(maxV)) {
        const span = Math.max(0.2, maxV - minV);
        const pad = span * 0.12;
        const y0 = minV - pad;
        const y1 = maxV + pad;
        const mid = (y0 + y1) / 2;
        return {
          yMin: y0,
          yMax: y1,
          yTicks: [y0, (y0 + mid) / 2, mid, (mid + y1) / 2, y1],
        };
      }
    }

    const raw = rawBound * 1.18;
    const step = raw <= 1.5 ? 0.5 : raw <= 3.5 ? 1.0 : raw <= 7 ? 2.0 : 5.0;
    const bound = Math.ceil(raw / step) * step;
    const halfSpan = bound / Math.max(1, 1 + (view.zoom - 1) * 0.35);
    const maxShift = Math.max(0, bound - halfSpan);
    const yCenter = Math.max(-maxShift, Math.min(maxShift, (view.yPanFrac || 0) * bound));
    const lo = yCenter - halfSpan;
    const hi = yCenter + halfSpan;
    return {
      yMin: lo,
      yMax: hi,
      yTicks: [lo, (lo + yCenter) / 2, yCenter, (yCenter + hi) / 2, hi],
    };
  }, [
    maxAbsSignal,
    compareWaveformData,
    amplitude,
    autoFit,
    points,
    viewTStart,
    viewTEnd,
    modulationMode,
    view.zoom,
    view.yPanFrac,
  ]);

  const xTicks = useMemo(() => {
    const arr = [];
    for (let i = 0; i <= 4; i++) {
      arr.push(viewTStart + (i / 4) * (viewTEnd - viewTStart));
    }
    return arr;
  }, [viewTStart, viewTEnd]);

  const getX = useCallback(
    (t) => padding.left + ((t - viewTStart) / (viewTEnd - viewTStart || 1)) * plotW,
    [padding.left, viewTStart, viewTEnd, plotW]
  );
  const getY = useCallback(
    (v) => padding.top + (1 - (v - yMin) / (yMax - yMin || 1)) * plotH,
    [padding.top, yMin, yMax, plotH]
  );

  const zeroY = getY(0);
  const showZeroLine = zeroY >= padding.top && zeroY <= height - padding.bottom;

  const hasEnvelope = modulationMode !== 'none' && points.length > 0 && points[0].envPos !== null;
  const hasRefTrace =
    (modulationMode === 'fm_wave' || modulationMode === 'fm_carrier') &&
    points.length > 0 &&
    points[0].refTrace !== null;

  const {
    idealPath,
    sumPath,
    comparePath,
    envPosPath,
    envNegPath,
    refPath,
    harmonicPaths,
  } = useMemo(() => {
    const ideal = points
      .map((pt, i) => `${i === 0 ? 'M' : 'L'} ${getX(pt.t).toFixed(1)} ${getY(pt.ideal).toFixed(1)}`)
      .join(' ');

    const sum = points
      .map(
        (pt, i) =>
          `${i === 0 ? 'M' : 'L'} ${getX(pt.t).toFixed(1)} ${getY(pt.reconstructed).toFixed(1)}`
      )
      .join(' ');

    const cmp =
      compareWaveformData && compareWaveformData.points?.length > 0
        ? compareWaveformData.points
            .map(
              (pt, i) =>
                `${i === 0 ? 'M' : 'L'} ${getX(pt.t).toFixed(1)} ${getY(pt.reconstructed).toFixed(1)}`
            )
            .join(' ')
        : '';

    const envP = hasEnvelope
      ? points
          .map(
            (pt, i) =>
              `${i === 0 ? 'M' : 'L'} ${getX(pt.t).toFixed(1)} ${getY(pt.envPos).toFixed(1)}`
          )
          .join(' ')
      : '';

    const envN = hasEnvelope
      ? points
          .map(
            (pt, i) =>
              `${i === 0 ? 'M' : 'L'} ${getX(pt.t).toFixed(1)} ${getY(pt.envNeg).toFixed(1)}`
          )
          .join(' ')
      : '';

    const refP = hasRefTrace
      ? points
          .map(
            (pt, i) =>
              `${i === 0 ? 'M' : 'L'} ${getX(pt.t).toFixed(1)} ${getY(pt.refTrace).toFixed(1)}`
          )
          .join(' ')
      : '';

    const hPaths =
      showHarmonics && modulationMode === 'none'
        ? individualTraces.map((tr, tIdx) => ({
            order: tr.order,
            color: HARMONIC_COLORS[tIdx % HARMONIC_COLORS.length],
            d: tr.values
              .map(
                (v, i) =>
                  `${i === 0 ? 'M' : 'L'} ${getX(points[i].t).toFixed(1)} ${getY(v).toFixed(1)}`
              )
              .join(' '),
          }))
        : [];

    return {
      idealPath: ideal,
      sumPath: sum,
      comparePath: cmp,
      envPosPath: envP,
      envNegPath: envN,
      refPath: refP,
      harmonicPaths: hPaths,
    };
  }, [
    points,
    compareWaveformData,
    individualTraces,
    showHarmonics,
    modulationMode,
    hasEnvelope,
    hasRefTrace,
    getX,
    getY,
  ]);

  const handleZoomIn = () => {
    setView((prev) => ({
      ...prev,
      zoom: Math.min(8, Number((prev.zoom * 1.4).toFixed(2))),
    }));
  };

  const handleZoomOut = () => {
    setView((prev) => {
      const nextZ = Math.max(1, Number((prev.zoom / 1.4).toFixed(2)));
      return nextZ <= 1.02
        ? { zoom: 1, panNorm: 0.5, yPanFrac: 0 }
        : { ...prev, zoom: nextZ };
    });
  };

  const handleResetZoom = () => {
    setView({ zoom: 1, panNorm: 0.5, yPanFrac: 0 });
    setAutoFit(false);
  };

  const handleToggleAutoFit = () => {
    setAutoFit((prev) => !prev);
  };

  const handleWheel = (e) => {
    if (Math.abs(e.deltaY) < 2) return;
    e.preventDefault();
    if (e.deltaY < 0) handleZoomIn();
    else handleZoomOut();
  };

  const handlePointerDown = (e) => {
    if (view.zoom <= 1) return;
    setIsPanning(true);
    dragRef.current = {
      startX: e.clientX,
      startY: e.clientY,
      startPanNorm: view.panNorm,
      startYPanFrac: view.yPanFrac || 0,
    };
  };

  const handlePointerMove = (e, activeSvg) => {
    if (dragRef.current && activeSvg) {
      const rect = activeSvg.getBoundingClientRect();
      const dxNorm = (e.clientX - dragRef.current.startX) / (rect.width || 1);
      const dyNorm = (e.clientY - dragRef.current.startY) / (rect.height || 1);
      const halfSpanNorm = 0.5 / Math.max(1, view.zoom);
      const nextPan = Math.max(
        halfSpanNorm,
        Math.min(1 - halfSpanNorm, dragRef.current.startPanNorm - dxNorm / view.zoom)
      );
      const nextYPan = Math.max(
        -0.7,
        Math.min(0.7, dragRef.current.startYPanFrac + dyNorm * 0.9)
      );
      setView((prev) => ({ ...prev, panNorm: nextPan, yPanFrac: nextYPan }));
      return;
    }

    if (!activeSvg || points.length === 0) return;
    const rect = activeSvg.getBoundingClientRect();
    const scaleX = width / rect.width;
    const svgX = (e.clientX - rect.left) * scaleX;
    const ratio = Math.max(0, Math.min(1, (svgX - padding.left) / plotW));
    const targetT = viewTStart + ratio * (viewTEnd - viewTStart);
    const pointRatio = Math.max(0, Math.min(1, (targetT - tStart) / fullSpan));
    setHoverIdx(Math.round(pointRatio * (points.length - 1)));
  };

  const handlePointerUp = () => {
    setIsPanning(false);
    dragRef.current = null;
  };

  const hovered = hoverIdx !== null && points[hoverIdx] ? points[hoverIdx] : null;
  const waveformName = WAVEFORM_LABEL_MAP[waveform] || 'Signal';
  const titleText =
    modulationMode === 'carrier'
      ? '1. Time Domain · AM Carrier s(t)'
      : modulationMode === 'envelope'
      ? '1. Time Domain · Envelope AM y(t)'
      : modulationMode === 'fm_wave'
      ? `1. Time Domain · FM Signal (N=${harmonicsCount})`
      : modulationMode === 'fm_carrier'
      ? '1. Time Domain · FM Carrier s(t)'
      : `1. Time Domain · ${waveformName} (N=${harmonicsCount})`;

  const clipId = isFullscreen ? 'td-clip-fs' : 'td-clip';

  const renderSvg = (refTarget, isFs = false) => (
    <svg
      ref={refTarget}
      viewBox={`0 0 ${width} ${height}`}
      style={{ touchAction: 'none' }}
      className={`w-full ${isFs || barePlot ? 'h-full max-h-full block' : 'h-auto'} select-none ${
        view.zoom > 1 ? (isPanning ? 'cursor-grabbing' : 'cursor-grab') : 'cursor-crosshair'
      }`}
      onWheel={handleWheel}
      onDoubleClick={handleResetZoom}
      onMouseDown={handlePointerDown}
      onMouseMove={(e) => handlePointerMove(e, refTarget.current)}
      onMouseUp={handlePointerUp}
      onMouseLeave={() => {
        handlePointerUp();
        setHoverIdx(null);
      }}
    >
      <defs>
        <clipPath id={clipId}>
          <rect x={padding.left} y={padding.top} width={plotW} height={plotH} />
        </clipPath>
      </defs>

      {/* Y Gridlines & Labels */}
      {yTicks.map((yt, idx) => {
        const yPos = getY(yt);
        return (
          <g key={`tyt-${idx}`}>
            <line
              x1={padding.left}
              y1={yPos}
              x2={width - padding.right}
              y2={yPos}
              stroke="#E2E8F0"
              strokeDasharray="3 3"
              strokeWidth={1}
            />
            <text
              x={padding.left - 8}
              y={yPos + 4}
              textAnchor="end"
              fill="#475569"
              fontSize={12.5}
              fontWeight={500}
              className="font-mono tabular-nums"
            >
              {yt.toFixed(1)}
            </text>
          </g>
        );
      })}

      {/* X Gridlines & Labels */}
      {xTicks.map((xt, idx) => {
        const xPos = getX(xt);
        return (
          <g key={`txt-${idx}`}>
            <line
              x1={xPos}
              y1={padding.top}
              x2={xPos}
              y2={height - padding.bottom}
              stroke="#E2E8F0"
              strokeDasharray="3 3"
              strokeWidth={1}
            />
            <text
              x={xPos}
              y={height - padding.bottom + 18}
              textAnchor="middle"
              fill="#475569"
              fontSize={12.5}
              fontWeight={500}
              className="font-mono tabular-nums"
            >
              {xt.toFixed(2)}
            </text>
          </g>
        );
      })}

      {/* Crisp Light Axes */}
      <line
        x1={padding.left}
        y1={padding.top}
        x2={padding.left}
        y2={height - padding.bottom}
        stroke="#94A3B8"
        strokeWidth={1.4}
      />
      <line
        x1={padding.left}
        y1={height - padding.bottom}
        x2={width - padding.right}
        y2={height - padding.bottom}
        stroke="#94A3B8"
        strokeWidth={1.4}
      />

      {/* Clipped Plot Area */}
      <g clipPath={`url(#${clipId})`}>
        {showZeroLine && (
          <line
            x1={padding.left}
            y1={zeroY}
            x2={width - padding.right}
            y2={zeroY}
            stroke="#CBD5E1"
            strokeWidth={1.2}
          />
        )}

        {/* Harmonic Components */}
        {harmonicPaths.map((hp) => (
          <path
            key={`harm-trace-${hp.order}`}
            d={hp.d}
            fill="none"
            stroke={hp.color}
            strokeOpacity={0.72}
            strokeWidth={1.5}
            strokeLinecap="round"
          />
        ))}

        {/* Compare Mode Reference Trace */}
        {comparePath && (
          <path
            d={comparePath}
            fill="none"
            stroke="#0D9488"
            strokeOpacity={0.92}
            strokeWidth={2}
            strokeDasharray="6 4"
            strokeLinejoin="round"
          />
        )}

        {/* Target Ideal Waveform */}
        {modulationMode === 'none' && (
          <path
            d={idealPath}
            fill="none"
            stroke="#0D9488"
            strokeOpacity={0.82}
            strokeWidth={1.8}
            strokeDasharray="5 4"
            strokeLinejoin="round"
          />
        )}

        {/* Reference Trace for FM */}
        {hasRefTrace && (
          <path
            d={refPath}
            fill="none"
            stroke="#EA580C"
            strokeOpacity={0.85}
            strokeWidth={1.8}
            strokeDasharray="4 3"
            strokeLinejoin="round"
          />
        )}

        {/* AM / Constant FM Envelopes */}
        {hasEnvelope && (
          <>
            <path
              d={envPosPath}
              fill="none"
              stroke="#0D9488"
              strokeOpacity={0.95}
              strokeWidth={2.0}
              strokeDasharray="4 2.5"
            />
            <path
              d={envNegPath}
              fill="none"
              stroke="#EA580C"
              strokeOpacity={0.95}
              strokeWidth={2.0}
              strokeDasharray="4 2.5"
            />
          </>
        )}

        {/* Primary Waveform Curve (PoleLab Violet #7C3AED) */}
        <path
          d={sumPath}
          fill="none"
          stroke="#7C3AED"
          strokeWidth={2.8}
          strokeLinecap="round"
          strokeLinejoin="round"
        />

        {/* Synchronized Playhead Sweep */}
        {points.length > 1 && (() => {
          const idx = Math.min(points.length - 1, Math.max(0, Math.round(playheadNorm * (points.length - 1))));
          const pt = points[idx];
          if (!pt || pt.t < viewTStart || pt.t > viewTEnd) return null;
          return (
            <SvgPlayhead
              x={getX(pt.t)}
              yTop={padding.top}
              yBottom={height - padding.bottom}
              cy={getY(pt.reconstructed)}
              visible={isPlaying || playheadNorm > 0}
            />
          );
        })()}

        {/* Hover Marker & Floating Live Readout */}
        {hovered && hovered.t >= viewTStart && hovered.t <= viewTEnd && (() => {
          const hx = getX(hovered.t);
          const hy = getY(hovered.reconstructed);
          const showIdeal = modulationMode === 'none';
          const line1 = `t=${hovered.t.toFixed(3)}s  xₙ=${hovered.reconstructed.toFixed(2)}V`;
          const line2 = showIdeal ? `ideal x=${hovered.ideal.toFixed(2)}V` : '';
          const boxW = Math.max(line1.length, line2.length) * 7.4 + 18;
          const boxH = showIdeal ? 42 : 26;
          const boxX =
            hx + 10 + boxW > width - padding.right
              ? Math.max(padding.left + 4, hx - boxW - 10)
              : hx + 10;
          const boxY = Math.max(
            padding.top + 4,
            Math.min(height - padding.bottom - boxH - 4, hy - boxH / 2)
          );
          return (
            <g pointerEvents="none">
                <line
                  x1={hx}
                  y1={padding.top}
                  x2={hx}
                  y2={height - padding.bottom}
                  stroke="#7C3AED"
                  strokeDasharray="4 3"
                  strokeWidth={1.35}
                />
                {showIdeal && (
                  <circle
                    cx={hx}
                    cy={getY(hovered.ideal)}
                    r={4}
                    fill="#0D9488"
                    stroke="#FFFFFF"
                    strokeWidth={1.5}
                  />
                )}
                <circle
                  cx={hx}
                  cy={hy}
                  r={5.5}
                  fill="#7C3AED"
                  stroke="#FFFFFF"
                  strokeWidth={2}
                />
                <rect
                  x={boxX}
                  y={boxY}
                  width={boxW}
                  height={boxH}
                  rx={6}
                  fill="rgba(255, 255, 255, 0.96)"
                  stroke="#CBD5E1"
                  strokeWidth={1.2}
                />
                <text
                  x={boxX + 9}
                  y={boxY + 16}
                  fill="#0F172A"
                  fontSize={11.5}
                  fontWeight={600}
                  className="font-mono tabular-nums"
                >
                  {line1}
                </text>
                {showIdeal && (
                  <text
                    x={boxX + 9}
                    y={boxY + 32}
                    fill="#0D9488"
                    fontSize={11}
                    fontWeight={600}
                    className="font-mono tabular-nums"
                  >
                    {line2}
                  </text>
                )}
              </g>
            );
          })()}
      </g>

      {/* Axis Labels */}
      <text
        x={(padding.left + width - padding.right) / 2}
        y={height - 8}
        textAnchor="middle"
        fill="#475569"
        fontSize={13}
        fontWeight={600}
        className="font-sans"
      >
        Time t (s)
      </text>
      <text
        x={18}
        y={padding.top + plotH / 2}
        textAnchor="middle"
        transform={`rotate(-90 18 ${padding.top + plotH / 2})`}
        fill="#475569"
        fontSize={13}
        fontWeight={600}
        className="font-sans"
      >
        Amplitude (V)
      </text>
    </svg>
  );

  const cardHeader = (
    <div className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 border-b border-[#E2E8F0] shrink-0 bg-[#FFFFFF]">
      <div className="flex flex-wrap items-center gap-2 min-w-0">
        <div className="inline-flex items-center gap-2 font-sans text-[13.5px] sm:text-[14px] font-bold text-[#0F172A]">
          <span className="w-2.5 h-2.5 rounded-full bg-[#2563EB] shrink-0" />
          <span>{titleText}</span>
          {view.zoom > 1 && (
            <span className="text-[12px] font-mono font-semibold text-[#6D28D9] tabular-nums">
              {view.zoom.toFixed(1)}×
            </span>
          )}
        </div>
        {modulationMode === 'none' && compareLabel && (
          <div className="hidden sm:inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-[#F8FAFC] border border-[#E2E8F0] text-[10px] font-sans text-[#475569]">
            <span className="w-2.5 border-t-2 border-dashed border-[#0D9488]" />
            {compareLabel}
          </div>
        )}
      </div>
      {hideToolbar && (
        <span className="font-mono text-[11.5px] font-medium text-[#475569] hidden sm:inline">
          Hover to inspect · Scroll to zoom
        </span>
      )}

      {!hideToolbar && (
        <GraphToolbar
          zoom={view.zoom}
          autoFit={autoFit}
          isFullscreen={isFullscreen}
          onZoomIn={handleZoomIn}
          onZoomOut={handleZoomOut}
          onResetZoom={handleResetZoom}
          onToggleAutoFit={handleToggleAutoFit}
          onToggleFullscreen={() => setIsFullscreen((p) => !p)}
          onExportPng={() =>
            exportVisualAsPng(
              isFullscreen ? fullscreenSvgRef.current : svgRef.current,
              'fourier-time-domain.png',
              titleText
            )
          }
        />
      )}
    </div>
  );

  if (barePlot) {
    return (
      <div
        ref={stageContainerRef}
        className="w-full h-full flex-1 min-h-0 overflow-hidden flex flex-col justify-center"
      >
        {renderSvg(svgRef)}
      </div>
    );
  }

  return (
    <>
      <div
        data-chart-box="true"
        className={`relative group/chart w-full bg-[#FFFFFF] p-0 text-[#0F172A] flex flex-col overflow-hidden shrink-0 ${
          embedded
            ? heightClass || 'h-[280px]'
            : `border border-[#E2E8F0] rounded-2xl shadow-[0_4px_16px_rgba(15,23,42,0.05)] ${
                heightClass
                  ? heightClass
                  : isWorkspaceExpanded
                  ? 'min-[900px]:shrink max-[899px]:h-[280px] min-[900px]:h-[58vh]'
                  : 'min-[900px]:shrink max-[899px]:h-[270px] min-[900px]:h-[54vh] min-[900px]:max-h-[64vh]'
              }`
        }`}
      >
        {cardHeader}

        <div
          ref={stageContainerRef}
          className="w-full flex-1 min-h-0 px-2 py-1 overflow-hidden flex flex-col justify-center"
        >
          <div
            style={
              graphZoom !== 1
                ? { transform: `scale(${graphZoom})`, transformOrigin: 'center center' }
                : undefined
            }
            className="w-full h-full flex-1 min-h-0 flex flex-col justify-center chart-svg-fill transition-transform duration-100 ease-out"
          >
            {renderSvg(svgRef)}
          </div>
        </div>
      </div>

      {isFullscreen &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            role="dialog"
            aria-modal="true"
            aria-label={`${titleText} Fullscreen`}
            data-chart-fullscreen="true"
            style={{
              background: '#FFFFFF',
            }}
            className="fixed inset-0 z-[9999] w-screen h-screen flex flex-col p-3 text-[#0F172A]"
          >
            <div
              data-chart-box="true"
              className="relative flex-1 min-h-0 bg-[#FFFFFF] border border-[#E2E8F0] rounded-2xl p-0 flex flex-col overflow-hidden shadow-lg"
            >
              {cardHeader}
              <div className="w-full flex-1 min-h-0 chart-svg-fill">
                {renderSvg(fullscreenSvgRef, true)}
              </div>
            </div>
          </div>,
          document.body
        )}
    </>
  );
}

/**
 * Interactive Frequency-Domain Spectrum Chart with Zoom, Pan, Auto-Fit, Resizable Height, Fullscreen, Collapse, and PNG Export.
 */
export function FrequencySpectrumChart({
  spectrumData,
  compareSpectrumData = null,
  compareLabel = null,
  mode = 'linear',
  compactMode = false,
  isCollapsed = false,
  onToggleCollapse,
  syncZoom = false,
  syncedView = null,
  onSyncedViewChange = null,
  resetSignal = 0,
  heightClass = null,
  embedded = false,
  hideToolbar = false,
  barePlot = false,
  externalAutoFit = null,
  isBoxFullscreen = false,
  externalSvgRef = null,
  viewState = null,
  onViewStateChange = null,
  remeasureKey = null,
}) {
  const internalSvgRef = useRef(null);
  const svgRef = externalSvgRef || internalSvgRef;
  const fullscreenSvgRef = useRef(null);
  const stageContainerRef = useRef(null);
  const dragRef = useRef(null);
  const { isExpanded: isWorkspaceExpanded = false, graphZoom = 1 } = useWorkspaceNav();
  const stageSize = useStageDimensions(
    stageContainerRef,
    560,
    380,
    `${isBoxFullscreen}-${remeasureKey ?? ''}`
  );

  const [hoveredPeak, setHoveredPeak] = useState(null);
  const [localView, setLocalView] = useState({ zoom: 1, panNorm: 0.5, yPanFrac: 0 });
  const [localAutoFit, setLocalAutoFit] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [isPanning, setIsPanning] = useState(false);

  const autoFit = externalAutoFit !== null ? externalAutoFit : localAutoFit;
  const setAutoFit = setLocalAutoFit;
  const view = viewState || (syncZoom && syncedView ? syncedView : localView);
  const setView = useCallback(
    (updater) => {
      if (onViewStateChange) {
        onViewStateChange((prev) => (typeof updater === 'function' ? updater(prev) : updater));
      } else if (syncZoom && onSyncedViewChange) {
        onSyncedViewChange((prev) => (typeof updater === 'function' ? updater(prev) : updater));
      } else {
        setLocalView((prev) => (typeof updater === 'function' ? updater(prev) : updater));
      }
    },
    [onViewStateChange, syncZoom, onSyncedViewChange]
  );

  useEffect(() => {
    if (resetSignal > 0) {
      setLocalView({ zoom: 1, panNorm: 0.5, yPanFrac: 0 });
      setAutoFit(false);
      setIsFullscreen(false);
    }
  }, [resetSignal]);

  useEffect(() => {
    if (!isFullscreen) return undefined;
    const onKey = (e) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        setIsFullscreen(false);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isFullscreen]);

  const {
    modulationMode,
    maxFreq,
    components,
    modStems = [],
    envelopeLinear,
    envelopeRelative,
    envelopeDb,
    envelopePower,
    fundamentalAmp,
  } = spectrumData;

  const width = isFullscreen ? 960 : stageSize.width;
  const height = isFullscreen ? 480 : stageSize.height || (compactMode ? 260 : 310);
  const padding = { top: 10, right: 14, bottom: 44, left: 52 };
  const plotW = Math.max(120, width - padding.left - padding.right);
  const plotH = Math.max(80, height - padding.top - padding.bottom);

  const { yMin, yMax, yTicks, getVal, getEnvVal, envelopeData, yTitle } = useMemo(() => {
    if (mode === 'relative' && modulationMode === 'none') {
      const top = autoFit
        ? Math.max(0.2, ...components.map((c) => (c.isActive ? c.relativeRatio : 0))) * 1.12
        : 1.15;
      return {
        yMin: 0,
        yMax: top,
        yTicks: [0, top / 2, top],
        getVal: (c) => (c.isActive ? c.relativeRatio : 0),
        getEnvVal: (pt) => pt.val,
        envelopeData: envelopeRelative,
        yTitle: 'c_n / c₁',
      };
    }
    if (mode === 'db' && modulationMode === 'none') {
      const vals = components.filter((c) => c.isActive && c.amplitude > 1e-6).map((c) => c.dbValue);
      const minDb = autoFit && vals.length ? Math.max(-60, Math.floor(Math.min(...vals) / 5) * 5 - 5) : -40;
      const maxDb = autoFit && vals.length ? Math.ceil(Math.max(...vals, 0) / 5) * 5 + 3 : 5;
      return {
        yMin: minDb,
        yMax: maxDb,
        yTicks: [minDb, (minDb + maxDb) / 2, maxDb],
        getVal: (c) => (c.isActive ? Math.max(minDb, c.dbValue) : minDb),
        getEnvVal: (pt) => Math.max(minDb, pt.val),
        envelopeData: envelopeDb,
        yTitle: 'Mag (dB)',
      };
    }
    if (mode === 'power' && modulationMode === 'none') {
      const activeMaxP = Math.max(0.05, ...components.map((c) => (c.isActive ? c.powerWatts : 0)));
      const pMax = autoFit ? activeMaxP : Math.max(0.25, 0.5 * fundamentalAmp * fundamentalAmp);
      const step = pMax <= 1 ? 0.25 : pMax <= 3 ? 0.5 : 1.0;
      const top = autoFit ? pMax * 1.12 : Math.ceil((pMax * 1.15) / step) * step;
      return {
        yMin: 0,
        yMax: top,
        yTicks: [0, top / 2, top],
        getVal: (c) => (c.isActive ? c.powerWatts : 0),
        getEnvVal: (pt) => pt.val,
        envelopeData: envelopePower,
        yTitle: 'Power (W)',
      };
    }

    const activeMaxA = Math.max(
      0.1,
      ...components.map((c) => (c.isActive ? c.amplitude : 0)),
      ...(compareSpectrumData?.components?.map((c) => (c.isActive ? c.amplitude : 0)) || [0])
    );
    const rawMax = autoFit ? activeMaxA * 1.12 : Math.max(0.6, fundamentalAmp * 1.15);
    const step = rawMax <= 1.5 ? 0.5 : rawMax <= 3.5 ? 1.0 : 1.5;
    const top = autoFit ? rawMax : Math.ceil(rawMax / step) * step;
    return {
      yMin: 0,
      yMax: top,
      yTicks: [0, top / 2, top],
      getVal: (c) => (c.isActive ? c.amplitude : 0),
      getEnvVal: (pt) => pt.val,
      envelopeData: modulationMode === 'none' ? envelopeLinear : [],
      yTitle:
        modulationMode === 'carrier' || modulationMode === 'fm_carrier' ? '|S(f)| (V)' : 'c_n (V)',
    };
  }, [
    mode,
    modulationMode,
    fundamentalAmp,
    envelopeLinear,
    envelopeRelative,
    envelopeDb,
    envelopePower,
    autoFit,
    components,
    compareSpectrumData,
  ]);

  // Compute zoomed frequency window
  const fullFMax = Math.max(1, maxFreq * 1.05);
  const visibleFSpan = fullFMax / Math.max(1, view.zoom);
  const centerF = view.panNorm * fullFMax;
  const clampedCenterF = Math.max(
    visibleFSpan / 2,
    Math.min(fullFMax - visibleFSpan / 2, centerF)
  );
  const viewFStart = view.zoom <= 1 ? 0 : clampedCenterF - visibleFSpan / 2;
  const viewFEnd = view.zoom <= 1 ? fullFMax : clampedCenterF + visibleFSpan / 2;

  const getX = useCallback(
    (f) => padding.left + ((f - viewFStart) / (viewFEnd - viewFStart || 1)) * plotW,
    [padding.left, viewFStart, viewFEnd, plotW]
  );
  const getY = useCallback(
    (v) => {
      const clamped = Math.max(yMin, Math.min(yMax, v));
      return padding.top + (1 - (clamped - yMin) / (yMax - yMin || 1)) * plotH;
    },
    [padding.top, yMin, yMax, plotH]
  );
  const baseY = getY(yMin);

  const xTicks = useMemo(() => {
    const arr = [];
    for (let i = 0; i <= 4; i++) {
      arr.push(viewFStart + (i / 4) * (viewFEnd - viewFStart));
    }
    return arr;
  }, [viewFStart, viewFEnd]);

  const envelopePath = useMemo(() => {
    if (!envelopeData || envelopeData.length === 0) return '';
    return envelopeData
      .map(
        (pt, i) =>
          `${i === 0 ? 'M' : 'L'} ${getX(pt.freqHz).toFixed(1)} ${getY(getEnvVal(pt)).toFixed(1)}`
      )
      .join(' ');
  }, [envelopeData, getX, getY, getEnvVal]);

  // Continuous Gaussian-lobe spectral curves (no discrete vertical stems)
  const { basebandCurve, basebandArea, compareCurve, modSidebandCurve, modSidebandArea, modCarrierCurve } = useMemo(() => {
    const samples = 240;
    const fSpan = Math.max(1e-3, viewFEnd - viewFStart);
    const sigma = Math.max(0.18, fSpan * 0.015);
    const invTwoSigSq = 1 / (2 * sigma * sigma);

    const buildGaussianPath = (peaks, isFloorZero = true) => {
      if (!peaks || peaks.length === 0) return { line: '', area: '' };
      const pts = [];
      for (let i = 0; i <= samples; i++) {
        const f = viewFStart + (i / samples) * fSpan;
        let val = isFloorZero ? yMin : 0;
        for (let k = 0; k < peaks.length; k++) {
          const p = peaks[k];
          const df = f - p.freqHz;
          if (Math.abs(df) > sigma * 4) continue;
          const weight = Math.exp(-df * df * invTwoSigSq);
          val += (p.val - (isFloorZero ? yMin : 0)) * weight;
        }
        val = Math.max(yMin, Math.min(yMax, val));
        pts.push({ x: getX(f), y: getY(val) });
      }
      if (pts.length === 0) return { line: '', area: '' };
      const line = pts.map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' ');
      const area = `${line} L ${pts[pts.length - 1].x.toFixed(1)} ${baseY.toFixed(1)} L ${pts[0].x.toFixed(1)} ${baseY.toFixed(1)} Z`;
      return { line, area };
    };

    const basePeaks =
      modulationMode === 'none' || modulationMode === 'envelope'
        ? components
            .filter((c) => c.isActive && c.amplitude > 1e-6)
            .map((c) => ({ freqHz: c.freqHz, val: getVal(c) }))
        : [];

    const cmpPeaks =
      compareSpectrumData && (modulationMode === 'none' || modulationMode === 'envelope')
        ? compareSpectrumData.components
            .filter((c) => c.isActive && c.amplitude > 1e-6)
            .map((c) => ({ freqHz: c.freqHz, val: getVal(c) }))
        : [];

    const sidePeaks =
      modulationMode !== 'none'
        ? modStems.filter((s) => s.kind !== 'carrier').map((s) => ({ freqHz: s.freqHz, val: s.amp }))
        : [];

    const carPeaks =
      modulationMode !== 'none'
        ? modStems.filter((s) => s.kind === 'carrier').map((s) => ({ freqHz: s.freqHz, val: s.amp }))
        : [];

    const baseRes = buildGaussianPath(basePeaks, true);
    const cmpRes = buildGaussianPath(cmpPeaks, true);
    const sideRes = buildGaussianPath(sidePeaks, true);
    const carRes = buildGaussianPath(carPeaks, true);

    return {
      basebandCurve: baseRes.line,
      basebandArea: baseRes.area,
      compareCurve: cmpRes.line,
      modSidebandCurve: sideRes.line,
      modSidebandArea: sideRes.area,
      modCarrierCurve: carRes.line,
    };
  }, [
    viewFStart,
    viewFEnd,
    yMin,
    yMax,
    baseY,
    getX,
    getY,
    modulationMode,
    components,
    compareSpectrumData,
    modStems,
    getVal,
  ]);

  const handleZoomIn = () => {
    setView((prev) => ({
      ...prev,
      zoom: Math.min(8, Number((prev.zoom * 1.4).toFixed(2))),
    }));
  };

  const handleZoomOut = () => {
    setView((prev) => {
      const nextZ = Math.max(1, Number((prev.zoom / 1.4).toFixed(2)));
      return nextZ <= 1.02
        ? { zoom: 1, panNorm: 0.5, yPanFrac: 0 }
        : { ...prev, zoom: nextZ };
    });
  };

  const handleResetZoom = () => {
    setView({ zoom: 1, panNorm: 0.5, yPanFrac: 0 });
    setAutoFit(false);
  };

  const handleWheel = (e) => {
    if (Math.abs(e.deltaY) < 2) return;
    e.preventDefault();
    if (e.deltaY < 0) handleZoomIn();
    else handleZoomOut();
  };

  const handlePointerDown = (e) => {
    if (view.zoom <= 1) return;
    setIsPanning(true);
    dragRef.current = {
      startX: e.clientX,
      startPanNorm: view.panNorm,
    };
  };

  const handlePointerMove = (e, activeSvg) => {
    if (dragRef.current && activeSvg) {
      const rect = activeSvg.getBoundingClientRect();
      const dxNorm = (e.clientX - dragRef.current.startX) / (rect.width || 1);
      const halfSpanNorm = 0.5 / Math.max(1, view.zoom);
      const nextPan = Math.max(
        halfSpanNorm,
        Math.min(1 - halfSpanNorm, dragRef.current.startPanNorm - dxNorm / view.zoom)
      );
      setView((prev) => ({ ...prev, panNorm: nextPan }));
      return;
    }

    if (!activeSvg) return;
    const rect = activeSvg.getBoundingClientRect();
    if (!rect.width) return;
    const svgX = ((e.clientX - rect.left) / rect.width) * width;
    const ratio = Math.max(0, Math.min(1, (svgX - padding.left) / plotW));
    const cursorFreq = viewFStart + ratio * (viewFEnd - viewFStart);

    const candidates =
      modulationMode === 'none' || modulationMode === 'envelope'
        ? components
            .filter((c) => c.isActive && c.freqHz >= viewFStart && c.freqHz <= viewFEnd)
            .map((c) => ({
              freqHz: c.freqHz,
              val: getVal(c),
              order: c.order,
              label:
                c.order === 0
                  ? `DC (n=0) · ${c.freqHz.toFixed(1)} Hz`
                  : `n=${c.order} · ${c.freqHz.toFixed(1)} Hz`,
            }))
        : modStems
            .filter((s) => s.freqHz >= viewFStart && s.freqHz <= viewFEnd)
            .map((s) => ({
              freqHz: s.freqHz,
              val: s.amp,
              order: null,
              label: `${s.kind === 'carrier' ? 'Carrier' : 'Sideband'} · ${s.freqHz.toFixed(1)} Hz`,
            }));

    if (candidates.length === 0) {
      setHoveredPeak(null);
      return;
    }

    let nearest = candidates[0];
    let bestDist = Math.abs(candidates[0].freqHz - cursorFreq);
    for (let i = 1; i < candidates.length; i++) {
      const d = Math.abs(candidates[i].freqHz - cursorFreq);
      if (d < bestDist) {
        bestDist = d;
        nearest = candidates[i];
      }
    }
    setHoveredPeak(nearest);
  };

  const handlePointerUp = () => {
    setIsPanning(false);
    dragRef.current = null;
  };

  const titleText =
    modulationMode === 'carrier'
      ? '2. Frequency Domain · AM Spectrum |S(f)|'
      : modulationMode === 'envelope'
      ? '2. Frequency Domain · Modulated Spectrum'
      : modulationMode === 'fm_wave'
      ? '2. Frequency Domain · FM Bessel Spectrum'
      : modulationMode === 'fm_carrier'
      ? '2. Frequency Domain · FM Carrier Spectrum'
      : '2. Frequency Domain · Harmonic Spectrum c_n';

  const clipId = isFullscreen ? 'fd-clip-fs' : 'fd-clip';

  const renderSvg = (refTarget, isFs = false) => (
    <svg
      ref={refTarget}
      viewBox={`0 0 ${width} ${height}`}
      style={{ touchAction: 'none' }}
      className={`w-full ${isFs || barePlot ? 'h-full max-h-full block' : 'h-auto'} select-none ${
        view.zoom > 1 ? (isPanning ? 'cursor-grabbing' : 'cursor-grab') : 'cursor-crosshair'
      }`}
      onWheel={handleWheel}
      onDoubleClick={handleResetZoom}
      onMouseDown={handlePointerDown}
      onMouseMove={(e) => handlePointerMove(e, refTarget.current)}
      onMouseUp={handlePointerUp}
      onMouseLeave={() => {
        handlePointerUp();
        setHoveredPeak(null);
      }}
    >
      <defs>
        <clipPath id={clipId}>
          <rect x={padding.left} y={padding.top} width={plotW} height={plotH} />
        </clipPath>
      </defs>

      {/* Y Gridlines */}
      {yTicks.map((yt, idx) => {
        const yPos = getY(yt);
        return (
          <g key={`fyt-${idx}`}>
            <line
              x1={padding.left}
              y1={yPos}
              x2={width - padding.right}
              y2={yPos}
              stroke="#E2E8F0"
              strokeDasharray="3 3"
              strokeWidth={1}
            />
            <text
              x={padding.left - 8}
              y={yPos + 4}
              textAnchor="end"
              fill="#475569"
              fontSize={12.5}
              fontWeight={500}
              className="font-mono tabular-nums"
            >
              {yt.toFixed(mode === 'relative' && modulationMode === 'none' ? 2 : 1)}
            </text>
          </g>
        );
      })}

      {/* X Gridlines & Labels */}
      {xTicks.map((ft, idx) => {
        const xPos = getX(ft);
        return (
          <g key={`fxt-${idx}`}>
            <line
              x1={xPos}
              y1={padding.top}
              x2={xPos}
              y2={height - padding.bottom}
              stroke="#E2E8F0"
              strokeDasharray="3 3"
              strokeWidth={1}
            />
            <text
              x={xPos}
              y={height - padding.bottom + 18}
              textAnchor="middle"
              fill="#475569"
              fontSize={12.5}
              fontWeight={500}
              className="font-mono tabular-nums"
            >
              {ft >= 10 ? ft.toFixed(0) : ft.toFixed(1)}
            </text>
          </g>
        );
      })}

      {/* Crisp Light Axes */}
      <line
        x1={padding.left}
        y1={padding.top}
        x2={padding.left}
        y2={height - padding.bottom}
        stroke="#94A3B8"
        strokeWidth={1.4}
      />
      <line
        x1={padding.left}
        y1={height - padding.bottom}
        x2={width - padding.right}
        y2={height - padding.bottom}
        stroke="#94A3B8"
        strokeWidth={1.4}
      />

      {/* Clipped Spectrum Content */}
      <g clipPath={`url(#${clipId})`}>
        {envelopePath && (
          <path
            d={envelopePath}
            fill="none"
            stroke="#64748B"
            strokeOpacity={0.65}
            strokeWidth={1.5}
            strokeDasharray="4 4"
          />
        )}

        {/* Baseband Continuous Spectral Curve */}
        {basebandArea && (
          <path d={basebandArea} fill="rgba(13, 148, 136, 0.12)" />
        )}
        {basebandCurve && (
          <path
            d={basebandCurve}
            fill="none"
            stroke="#0D9488"
            strokeWidth={2.6}
            strokeLinejoin="round"
            strokeLinecap="round"
          />
        )}

        {/* Compare Mode Ghost Continuous Curve */}
        {compareCurve && (
          <path
            d={compareCurve}
            fill="none"
            stroke="#7C3AED"
            strokeOpacity={0.85}
            strokeWidth={2.0}
            strokeDasharray="5 3"
            strokeLinejoin="round"
          />
        )}

        {/* Modulated Sideband & Carrier Continuous Spectral Curves */}
        {modSidebandArea && (
          <path d={modSidebandArea} fill="rgba(13, 148, 136, 0.14)" />
        )}
        {modSidebandCurve && (
          <path
            d={modSidebandCurve}
            fill="none"
            stroke="#0D9488"
            strokeWidth={2.6}
            strokeLinejoin="round"
          />
        )}
        {modCarrierCurve && (
          <path
            d={modCarrierCurve}
            fill="none"
            stroke="#EA580C"
            strokeWidth={2.8}
            strokeLinejoin="round"
          />
        )}

        {/* Interactive Snap-to-Peak Crosshair & Floating Tooltip */}
        {hoveredPeak && (() => {
          const hx = getX(hoveredPeak.freqHz);
          const hy = getY(hoveredPeak.val);
          if (hx < padding.left || hx > width - padding.right) return null;
          const unit =
            mode === 'db' && modulationMode === 'none'
              ? ' dB'
              : mode === 'power' && modulationMode === 'none'
              ? ' W'
              : mode === 'relative' && modulationMode === 'none'
              ? '×c₁'
              : ' V';
          const line1 = hoveredPeak.label;
          const line2 = `Mag: ${hoveredPeak.val.toFixed(2)}${unit}`;
          const boxW = Math.max(line1.length, line2.length) * 7.4 + 18;
          const boxH = 42;
          const boxX =
            hx + 10 + boxW > width - padding.right
              ? Math.max(padding.left + 4, hx - boxW - 10)
              : hx + 10;
          const boxY = Math.max(
            padding.top + 4,
            Math.min(height - padding.bottom - boxH - 4, hy - 22)
          );
          return (
            <g pointerEvents="none">
              <line
                x1={hx}
                y1={padding.top}
                x2={hx}
                y2={height - padding.bottom}
                stroke="#0D9488"
                strokeDasharray="4 3"
                strokeWidth={1.35}
              />
              <circle
                cx={hx}
                cy={hy}
                r={5.5}
                fill="#0D9488"
                stroke="#FFFFFF"
                strokeWidth={2}
              />
              <rect
                x={boxX}
                y={boxY}
                width={boxW}
                height={boxH}
                rx={6}
                fill="rgba(255, 255, 255, 0.96)"
                stroke="#CBD5E1"
                strokeWidth={1.2}
              />
              <text
                x={boxX + 9}
                y={boxY + 16}
                fill="#0F172A"
                fontSize={11.5}
                fontWeight={600}
                className="font-mono tabular-nums"
              >
                {line1}
              </text>
              <text
                x={boxX + 9}
                y={boxY + 32}
                fill="#0F766E"
                fontSize={11.5}
                fontWeight={700}
                className="font-mono tabular-nums"
              >
                {line2}
              </text>
            </g>
          );
        })()}
      </g>

      {/* Axis Labels */}
      <text
        x={(padding.left + width - padding.right) / 2}
        y={height - 8}
        textAnchor="middle"
        fill="#475569"
        fontSize={13}
        fontWeight={600}
        className="font-sans"
      >
        Frequency f (Hz)
      </text>
      <text
        x={18}
        y={padding.top + plotH / 2}
        textAnchor="middle"
        transform={`rotate(-90 18 ${padding.top + plotH / 2})`}
        fill="#475569"
        fontSize={13}
        fontWeight={600}
        className="font-sans"
      >
        {yTitle}
      </text>
    </svg>
  );

  const spectrumHeader = (
    <div className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 border-b border-[#E2E8F0] shrink-0 bg-[#FFFFFF]">
      <div className="flex flex-wrap items-center gap-2 min-w-0">
        <div className="inline-flex items-center gap-2 font-sans text-[13.5px] sm:text-[14px] font-bold text-[#0F172A]">
          <span className="w-2.5 h-2.5 rounded-full bg-[#0D9488] shrink-0" />
          <span>{titleText}</span>
          {view.zoom > 1 && (
            <span className="text-[12px] font-mono font-semibold text-[#6D28D9] tabular-nums">
              {view.zoom.toFixed(1)}×
            </span>
          )}
        </div>
        {compareLabel && modulationMode === 'none' && (
          <span className="hidden sm:inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-[#F8FAFC] border border-[#E2E8F0] text-[10px] font-sans text-[#475569]">
            {compareLabel}
          </span>
        )}
      </div>
      {hideToolbar && (
        <span className="font-mono text-[11.5px] font-medium text-[#475569] hidden sm:inline">
          Hover peak · Scroll to zoom
        </span>
      )}

      {!hideToolbar && (
        <GraphToolbar
          zoom={view.zoom}
          autoFit={autoFit}
          isFullscreen={isFullscreen}
          onZoomIn={handleZoomIn}
          onZoomOut={handleZoomOut}
          onResetZoom={handleResetZoom}
          onToggleAutoFit={() => setAutoFit((p) => !p)}
          onToggleFullscreen={() => setIsFullscreen((p) => !p)}
          onExportPng={() =>
            exportVisualAsPng(
              isFullscreen ? fullscreenSvgRef.current : svgRef.current,
              'fourier-frequency-spectrum.png',
              titleText
            )
          }
        />
      )}
    </div>
  );

  if (barePlot) {
    return (
      <div
        ref={stageContainerRef}
        className="w-full h-full flex-1 min-h-0 overflow-hidden flex flex-col justify-center"
      >
        {renderSvg(svgRef)}
      </div>
    );
  }

  return (
    <>
      <div
        data-chart-box="true"
        className={`relative group/chart w-full bg-[#FFFFFF] p-0 text-[#0F172A] flex flex-col overflow-hidden shrink-0 ${
          embedded
            ? heightClass || 'h-[270px]'
            : `border border-[#E2E8F0] rounded-2xl shadow-[0_4px_16px_rgba(15,23,42,0.05)] ${
                heightClass
                  ? heightClass
                  : isWorkspaceExpanded
                  ? 'min-[900px]:shrink max-[899px]:h-[280px] min-[900px]:h-[58vh]'
                  : 'min-[900px]:shrink max-[899px]:h-[270px] min-[900px]:h-[54vh] min-[900px]:max-h-[64vh]'
              }`
        }`}
      >
        {spectrumHeader}

        <div
          ref={stageContainerRef}
          className="w-full flex-1 min-h-0 px-2 py-1 overflow-hidden flex flex-col justify-center"
        >
          <div
            style={
              graphZoom !== 1
                ? { transform: `scale(${graphZoom})`, transformOrigin: 'center center' }
                : undefined
            }
            className="w-full h-full flex-1 min-h-0 flex flex-col justify-center chart-svg-fill transition-transform duration-100 ease-out"
          >
            {renderSvg(svgRef)}
          </div>
        </div>
      </div>

      {isFullscreen &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            role="dialog"
            aria-modal="true"
            aria-label={`${titleText} Fullscreen`}
            data-chart-fullscreen="true"
            style={{
              background: '#FFFFFF',
            }}
            className="fixed inset-0 z-[9999] w-screen h-screen flex flex-col p-3 text-[#0F172A]"
          >
            <div
              data-chart-box="true"
              className="relative flex-1 min-h-0 bg-[#FFFFFF] border border-[#E2E8F0] rounded-2xl p-0 flex flex-col overflow-hidden shadow-lg"
            >
              {spectrumHeader}
              <div className="w-full flex-1 min-h-0 chart-svg-fill">
                {renderSvg(fullscreenSvgRef, true)}
              </div>
            </div>
          </div>,
          document.body
        )}
    </>
  );
}
