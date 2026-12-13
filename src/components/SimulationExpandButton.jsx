import React from 'react';
import { Maximize2, Minimize2, ZoomIn, ZoomOut, RotateCcw } from 'lucide-react';
import { useWorkspaceNav } from './platform/WorkspaceNavContext.jsx';

export function TopGraphZoomControls() {
  const { graphZoom = 1, onGraphZoomIn, onGraphZoomOut, onGraphZoomReset } = useWorkspaceNav();
  if (!onGraphZoomIn || !onGraphZoomOut) return null;

  const btnCls =
    'inline-flex items-center justify-center w-7 h-7 rounded text-[#475569] hover:text-[#0F172A] hover:bg-[#F1F5F9] transition-colors cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7C3AED]';

  return (
    <div className="inline-flex items-center gap-0.5 bg-[#FFFFFF] border border-[#CBD5E1] rounded-md px-1 py-0.5 shrink-0">
      <button
        type="button"
        onClick={onGraphZoomOut}
        disabled={graphZoom <= 0.5}
        title="Zoom Out Graphs"
        aria-label="Zoom out graphs"
        className={btnCls}
      >
        <ZoomOut className="w-3.5 h-3.5" />
      </button>

      <span className="font-mono text-[11px] font-medium text-[#475569] tabular-nums px-1 select-none min-w-[36px] text-center">
        {Math.round(graphZoom * 100)}%
      </span>

      <button
        type="button"
        onClick={onGraphZoomIn}
        disabled={graphZoom >= 2.5}
        title="Zoom In Graphs"
        aria-label="Zoom in graphs"
        className={btnCls}
      >
        <ZoomIn className="w-3.5 h-3.5" />
      </button>

      {graphZoom !== 1 && onGraphZoomReset && (
        <button
          type="button"
          onClick={onGraphZoomReset}
          title="Reset Graph Zoom"
          aria-label="Reset graph zoom"
          className={btnCls}
        >
          <RotateCcw className="w-3.5 h-3.5" />
        </button>
      )}
    </div>
  );
}

/**
 * Shared Expand / Shrink toggle button rendered at the top of each simulation.
 * Toggles full-viewport focus mode for the active simulation workspace.
 */
export default function SimulationExpandButton({ isExpanded = false, onToggle }) {
  if (!onToggle) return null;

  return (
    <button
      type="button"
      onClick={onToggle}
      aria-pressed={isExpanded}
      aria-label={isExpanded ? 'Exit fullscreen simulation' : 'Expand simulation to fullscreen'}
      title={isExpanded ? 'Exit fullscreen (Esc)' : 'Expand graphs to full screen'}
      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border font-sans text-[13px] font-semibold transition-all duration-150 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7C3AED] active:scale-[0.98] ${
        isExpanded
          ? 'bg-[#7C3AED] hover:bg-[#6D28D9] border-[#7C3AED] text-[#FFFFFF] shadow-[0_2px_6px_rgba(124,58,237,0.2)]'
          : 'bg-[#FFFFFF] hover:bg-[#F5F3FF] hover:border-[#C4B5FD] hover:text-[#6D28D9] active:bg-[#EDE9FE] active:border-[#7C3AED] border-[#E2E8F0] text-[#0F172A]'
      }`}
    >
      {isExpanded ? (
        <Minimize2 className="w-3.5 h-3.5 shrink-0" />
      ) : (
        <Maximize2 className="w-3.5 h-3.5 shrink-0" />
      )}
      <span>{isExpanded ? 'Shrink' : 'Expand'}</span>
    </button>
  );
}
