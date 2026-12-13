import React, { useState, useRef, useEffect, useCallback } from 'react';
import { createPortal } from 'react-dom';
import {
  ZoomIn,
  ZoomOut,
  RotateCcw,
  Maximize2,
  Minimize2,
  Scan,
} from 'lucide-react';
import { useWorkspaceNav } from './WorkspaceNavContext.jsx';

/**
 * Legacy helper retained as a no-op export in case external utilities import it.
 * PNG export buttons have been removed from plot toolbars per design spec.
 */
export function exportVisualAsPng() {}

/**
 * Measures the enclosing plot container via ResizeObserver so SVG viewBox
 * dimensions stay 1:1 with the rendered stage (100% occupancy, zero distortion).
 */
export function usePlotSize(fallbackW = 520, fallbackH = 270) {
  const ref = useRef(null);
  const [size, setSize] = useState({ width: fallbackW, height: fallbackH });

  useEffect(() => {
    const el = ref.current;
    if (!el) return undefined;
    let rafId = null;
    const measure = () => {
      const w = Math.floor(el.clientWidth);
      const h = Math.floor(el.clientHeight);
      if (w > 40 && h > 40) {
        setSize((prev) =>
          prev.width === w && prev.height === h ? prev : { width: w, height: h }
        );
      }
    };
    measure();
    if (typeof ResizeObserver !== 'undefined') {
      const ro = new ResizeObserver(() => {
        if (rafId) cancelAnimationFrame(rafId);
        rafId = requestAnimationFrame(measure);
      });
      ro.observe(el);
      return () => {
        if (rafId) cancelAnimationFrame(rafId);
        ro.disconnect();
      };
    }
    return undefined;
  }, []);

  return [ref, size];
}

/**
 * Compact plot action toolbar at top-right of each graph card:
 * Zoom In, Zoom Out, Reset, Auto-Fit, and Expand / Shrink (fullscreen).
 */
export function GraphToolbar({
  zoom = 1,
  autoFit = false,
  showAutoFit = true,
  showZoom = true,
  showReset = false,
  isFullscreen = false,
  onZoomIn,
  onZoomOut,
  onResetZoom,
  onToggleAutoFit,
  onToggleFullscreen,
  overlay = false,
}) {
  const btnCls =
    'w-7 h-7 rounded-lg border border-[#E2E8F0] bg-[#FFFFFF] hover:border-[#C4B5FD] hover:bg-[#F5F3FF] hover:text-[#6D28D9] active:bg-[#EDE9FE] active:border-[#7C3AED] active:scale-[0.96] disabled:opacity-35 disabled:pointer-events-none text-[#334155] inline-flex items-center justify-center cursor-pointer transition-all duration-150';

  return (
    <div
      className={
        overlay
          ? 'flex items-center gap-1 bg-[#FFFFFF]/95 backdrop-blur-xs border border-[#E2E8F0] rounded-lg px-1 py-0.5 shadow-xs shrink-0'
          : 'flex items-center gap-1 shrink-0'
      }
    >
      {showZoom && onZoomIn && onZoomOut && (
        <>
          <button
            type="button"
            onClick={onZoomIn}
            disabled={zoom >= 5}
            title="Zoom In"
            aria-label="Zoom In"
            className={btnCls}
          >
            <ZoomIn className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={onZoomOut}
            disabled={zoom <= 0.5}
            title="Zoom Out"
            aria-label="Zoom Out"
            className={btnCls}
          >
            <ZoomOut className="w-3.5 h-3.5" />
          </button>
        </>
      )}

      {showReset && onResetZoom && (
        <button
          type="button"
          onClick={onResetZoom}
          title="Reset View"
          aria-label="Reset View"
          className={btnCls}
        >
          <RotateCcw className="w-3.5 h-3.5" />
        </button>
      )}

      {showAutoFit && onToggleAutoFit && (
        <button
          type="button"
          onClick={onToggleAutoFit}
          aria-pressed={autoFit}
          title={autoFit ? 'Auto-Fit Active' : 'Auto-Fit to Viewport'}
          aria-label="Fit graph"
          className={`inline-flex items-center justify-center w-7 h-7 rounded-lg border transition-all duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7C3AED] active:scale-[0.96] ${
            autoFit
              ? 'border-[#7C3AED] bg-[#F5F3FF] text-[#6D28D9]'
              : 'border-[#E2E8F0] bg-[#FFFFFF] text-[#334155] hover:border-[#C4B5FD] hover:bg-[#F5F3FF] hover:text-[#6D28D9]'
          }`}
        >
          <Scan className="w-3.5 h-3.5" />
        </button>
      )}

      {onToggleFullscreen && (
        <button
          type="button"
          onClick={onToggleFullscreen}
          aria-pressed={isFullscreen}
          title={isFullscreen ? 'Shrink Graph (Esc)' : 'Expand Graph Fullscreen'}
          aria-label={isFullscreen ? 'Shrink graph' : 'Expand graph'}
          className={`inline-flex items-center justify-center gap-1 h-7 rounded-lg border font-sans text-[11.5px] font-semibold transition-all duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7C3AED] active:scale-[0.96] ${
            isFullscreen
              ? 'px-2 border-[#7C3AED] bg-[#7C3AED] text-[#FFFFFF] hover:bg-[#6D28D9]'
              : 'w-7 border-[#E2E8F0] bg-[#FFFFFF] text-[#334155] hover:border-[#C4B5FD] hover:bg-[#F5F3FF] hover:text-[#6D28D9]'
          }`}
        >
          {isFullscreen ? (
            <>
              <Minimize2 className="w-3.5 h-3.5" />
              <span>Shrink</span>
            </>
          ) : (
            <Maximize2 className="w-3.5 h-3.5" />
          )}
        </button>
      )}
    </div>
  );
}

/**
 * Unified Graph Card matching Module 1.1:
 * - Outer card: pure white #FFFFFF, rounded-2xl, border-[#E5E7EB], generous bottom padding.
 * - Header: Topic <h2> title ONLY on the left; Zoom/Reset/Fit/Fullscreen controls on right (no PNG download).
 * - Inset Plot Frame: rounded-xl border-[#E5E7EB] bg-[#F8F9FC] enclosing SVG/Canvas/3D scene.
 * - Compact Bottom Footer: legend and live readout metrics placed cleanly below the inset plot.
 */
export default function ChartBox({
  title,
  headerMeta = null,
  headerActions = null,
  legend = null,
  footer = null,
  disablePanZoom = false,
  hideToolbar = false,
  externalZoom = null,
  onResetCustom = null,
  onCustomZoomIn = null,
  onCustomZoomOut = null,
  defaultMinHeight = null,
  minHeightClass = 'h-[320px] sm:h-[360px] lg:h-[400px]',
  naturalHeight = false,
  embedded = false,
  className = '',
  children,
}) {
  const stageRef = useRef(null);
  const panDragRef = useRef(null);
  const { graphZoom = 1, isExpanded: isWorkspaceExpanded = false, onGraphZoomReset } = useWorkspaceNav();

  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [autoFit, setAutoFit] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [isPanning, setIsPanning] = useState(false);

  const baseZoom = externalZoom !== null ? externalZoom : zoom;
  const effectiveZoom = disablePanZoom
    ? 1
    : Math.max(0.5, Math.min(5, Number((baseZoom * graphZoom).toFixed(2))));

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

  const handleZoomIn = useCallback(() => {
    if (onCustomZoomIn) {
      onCustomZoomIn();
      return;
    }
    setAutoFit(false);
    setZoom((z) => Math.min(5, Number((z * 1.25).toFixed(2))));
  }, [onCustomZoomIn]);

  const handleZoomOut = useCallback(() => {
    if (onCustomZoomOut) {
      onCustomZoomOut();
      return;
    }
    setZoom((z) => {
      const next = Math.max(0.5, Number((z / 1.25).toFixed(2)));
      if (next <= 1.02) {
        setPan({ x: 0, y: 0 });
      }
      return Math.abs(next - 1) < 0.04 ? 1 : next;
    });
  }, [onCustomZoomOut]);

  const handleReset = useCallback(() => {
    setZoom(1);
    setPan({ x: 0, y: 0 });
    setAutoFit(false);
    if (onGraphZoomReset) onGraphZoomReset();
    if (onResetCustom) onResetCustom();
  }, [onGraphZoomReset, onResetCustom]);

  const handleToggleAutoFit = useCallback(() => {
    setAutoFit((prev) => {
      const next = !prev;
      if (next) {
        setZoom(1);
        setPan({ x: 0, y: 0 });
      }
      return next;
    });
  }, []);

  const handlePanStart = (e) => {
    if (disablePanZoom || effectiveZoom <= 1) return;
    setIsPanning(true);
    panDragRef.current = {
      startX: e.clientX,
      startY: e.clientY,
      originX: pan.x,
      originY: pan.y,
    };
  };

  const handlePanMove = (e) => {
    if (!panDragRef.current) return;
    const dx = e.clientX - panDragRef.current.startX;
    const dy = e.clientY - panDragRef.current.startY;
    const maxOffset = 220 * (effectiveZoom - 1);
    setPan({
      x: Math.max(-maxOffset, Math.min(maxOffset, panDragRef.current.originX + dx)),
      y: Math.max(-maxOffset * 0.65, Math.min(maxOffset * 0.65, panDragRef.current.originY + dy)),
    });
  };

  const handlePanEnd = () => {
    setIsPanning(false);
    panDragRef.current = null;
  };

  const transformStyle =
    !disablePanZoom && (Math.abs(effectiveZoom - 1) > 0.02 || autoFit)
      ? {
          transform: `translate(${pan.x}px, ${pan.y}px) scale(${autoFit ? 1.04 : effectiveZoom})`,
          transformOrigin: 'center center',
        }
      : undefined;

  const showZoomBtns = !disablePanZoom || Boolean(onCustomZoomIn && onCustomZoomOut);
  const hasFooterContent = Boolean(legend || headerMeta || footer);

  // Normalize stage height so inset plot frames stay crisp & aligned across rows
  const resolvedStageHeight = isFullscreen
    ? 'flex-1 min-h-[340px]'
    : naturalHeight
    ? 'min-h-[240px]'
    : isWorkspaceExpanded
    ? 'h-[450px] sm:h-[510px] lg:h-[570px]'
    : minHeightClass;

  const cardInner = (
    <div
      data-chart-box="true"
      style={
        !isFullscreen && !isWorkspaceExpanded && defaultMinHeight
          ? { minHeight: `${defaultMinHeight}px` }
          : undefined
      }
      className={`relative group/chart w-full min-w-0 flex flex-col gap-2 text-[#0F172A] ${
        embedded
          ? 'bg-transparent p-0'
          : isFullscreen
          ? 'bg-[#FFFFFF] border border-[#E5E7EB] rounded-2xl p-4 sm:p-5 flex-1 h-full shadow-lg'
          : 'bg-[#FFFFFF] border border-[#E5E7EB] rounded-2xl pt-3.5 px-3.5 pb-4 sm:pt-4 sm:px-4 sm:pb-5 shadow-[0_1px_2px_rgba(15,23,42,0.03)] h-full'
      }`}
    >
      {/* Clean Header: Full Graph Title on Left, Compact Viewport Controls on Right */}
      <div className="flex items-start justify-between gap-3 mb-1.5 shrink-0">
        <div className="min-w-0 flex flex-wrap items-baseline gap-2">
          {title && (
            <h2 className="font-title text-[16px] sm:text-[16.5px] font-bold text-[#0F172A] leading-snug">
              {title}
            </h2>
          )}
          {!disablePanZoom && Math.abs(effectiveZoom - 1) > 0.02 && (
            <span className="font-mono text-[12px] font-semibold text-[#6D28D9] tabular-nums shrink-0">
              {effectiveZoom.toFixed(1)}×
            </span>
          )}
        </div>

        {(headerActions || !hideToolbar) && (
          <div className="flex items-center gap-1.5 shrink-0 ml-auto pt-0.5">
            {headerActions}
            {!hideToolbar && (
              <GraphToolbar
                zoom={effectiveZoom}
                autoFit={autoFit}
                showZoom={showZoomBtns}
                showAutoFit={!disablePanZoom}
                showReset={false}
                isFullscreen={isFullscreen}
                onZoomIn={handleZoomIn}
                onZoomOut={handleZoomOut}
                onResetZoom={handleReset}
                onToggleAutoFit={handleToggleAutoFit}
                onToggleFullscreen={() => setIsFullscreen((p) => !p)}
              />
            )}
          </div>
        )}
      </div>

      {/* Inset Plot Stage (#F8F9FC smooth backdrop inside pure white outer card) */}
      <div
        ref={stageRef}
        onMouseDown={handlePanStart}
        onMouseMove={handlePanMove}
        onMouseUp={handlePanEnd}
        onMouseLeave={handlePanEnd}
        className={`w-full border border-[#E5E7EB] rounded-xl bg-[#F8F9FC] p-1.5 sm:p-2 overflow-hidden flex flex-col justify-center shrink-0 ${resolvedStageHeight} ${
          !disablePanZoom && effectiveZoom > 1
            ? isPanning
              ? 'cursor-grabbing'
              : 'cursor-grab'
            : ''
        }`}
      >
        <div
          style={transformStyle}
          className="w-full h-full flex-1 min-h-0 flex flex-col justify-center chart-svg-fill transition-transform duration-100 ease-out"
        >
          {children}
        </div>
      </div>

      {/* Compact Bottom Footer Row for Legend & Live Metrics */}
      {hasFooterContent && (
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1.5 font-sans text-[12px] font-medium text-[#334155] mt-auto pt-2 shrink-0">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 min-w-0">
            {legend}
            {footer}
          </div>
          {headerMeta && (
            <div className="inline-flex items-center gap-1.5 font-mono text-[12px] text-[#334155] tabular-nums ml-auto">
              {headerMeta}
            </div>
          )}
        </div>
      )}
    </div>
  );

  if (isFullscreen && typeof document !== 'undefined') {
    return (
      <>
        <div className={`w-full min-w-0 flex ${className}`} aria-hidden="true">
          <div className="w-full h-full min-h-[340px] bg-[#FFFFFF] border border-[#E5E7EB] rounded-2xl" />
        </div>
        {createPortal(
          <div
            style={{ background: '#F8F9FC' }}
            className="fixed inset-0 z-[9999] w-screen h-screen flex flex-col p-4 text-[#0F172A]"
            data-chart-fullscreen="true"
            role="dialog"
            aria-modal="true"
            aria-label={`${title || 'Graph'} Fullscreen`}
          >
            {cardInner}
          </div>,
          document.body
        )}
      </>
    );
  }

  return (
    <div className={`w-full min-w-0 flex ${className}`}>
      {cardInner}
    </div>
  );
}
