import React, { useRef, useState, useCallback, useEffect } from 'react';
import {
  MousePointer2,
  Cable,
  Hand,
  RotateCw,
  Trash2,
  Undo2,
  Redo2,
  ZoomIn,
  ZoomOut,
  RotateCcw,
  Eraser,
  Maximize2,
  Minimize2,
  Eye,
  EyeOff,
} from 'lucide-react';
import {
  GRID_SIZE,
  CANVAS_WIDTH,
  CANVAS_HEIGHT,
  COMPONENT_TYPES,
  getComponentPinsWorld,
  snapToGrid,
} from './circuitTypes.js';
import { SchematicSymbolGlyph, ComponentTelemetryOverlay } from './SchematicSymbols.jsx';

/**
 * Interactive grid-based SVG Circuit Schematic Editor:
 *  - Drag & drop from library OR click-to-place mode
 *  - Click pin-to-pin wiring (both in Wire mode and directly from any terminal in Select mode!)
 *  - Orthogonal 90-degree wire routing with toggleable corner direction
 *  - Move components snapped to 24px grid, Rotate 90°, Delete, Undo/Redo, Zoom, Pan, Fullscreen
 *  - Live solved Node Voltage & Branch Current annotations
 */
export default function CircuitCanvas({
  components,
  wires,
  netlist,
  analysisResult,
  selectedCompId,
  selectedWireId,
  pendingPlaceType,
  toolMode,
  showTelemetry,
  canUndo,
  canRedo,
  onSelectComp,
  onSelectWire,
  onChangeToolMode,
  onToggleTelemetry,
  onPlaceComponent,
  onMoveComponent,
  onMoveEnd,
  onRotateSelected,
  onDeleteSelected,
  onToggleSwitch,
  onAddWires,
  onUndo,
  onRedo,
  onClear,
  onResetStarter,
  isExpanded,
  onToggleExpand,
}) {
  const svgRef = useRef(null);
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [hoveredCompId, setHoveredCompId] = useState(null);
  const [hoveredPinKey, setHoveredPinKey] = useState(null);
  const [cursorGrid, setCursorGrid] = useState(null);
  const [wireStart, setWireStart] = useState(null); // { x, y, pinKey }
  const [wireElbowFlip, setWireElbowFlip] = useState(false);

  const dragStateRef = useRef(null); // { kind: 'comp' | 'pan', ... }

  const clientToSvgWorld = useCallback(
    (clientX, clientY) => {
      const svg = svgRef.current;
      if (!svg) return { x: 0, y: 0, gx: 0, gy: 0 };
      const rect = svg.getBoundingClientRect();
      if (!rect.width || !rect.height) return { x: 0, y: 0, gx: 0, gy: 0 };

      const vbW = CANVAS_WIDTH / zoom;
      const vbH = CANVAS_HEIGHT / zoom;
      const vbX = pan.x;
      const vbY = pan.y;

      const worldX = vbX + ((clientX - rect.left) / rect.width) * vbW;
      const worldY = vbY + ((clientY - rect.top) / rect.height) * vbH;
      return {
        x: worldX,
        y: worldY,
        gx: Math.max(24, Math.min(CANVAS_WIDTH - 24, snapToGrid(worldX))),
        gy: Math.max(24, Math.min(CANVAS_HEIGHT - 24, snapToGrid(worldY))),
      };
    },
    [zoom, pan]
  );

  // Keyboard shortcuts (Esc cancels wiring, R rotates, Delete deletes, Tab flips wire corner)
  useEffect(() => {
    const onKey = (e) => {
      const tag = e.target?.tagName?.toLowerCase();
      if (tag === 'input' || tag === 'textarea' || tag === 'select') return;
      if (e.key === 'Escape') {
        setWireStart(null);
      } else if (e.key === 'Tab' && wireStart) {
        e.preventDefault();
        setWireElbowFlip((p) => !p);
      } else if ((e.key === 'r' || e.key === 'R') && selectedCompId) {
        e.preventDefault();
        onRotateSelected();
      } else if (e.key === 'Delete' || e.key === 'Backspace') {
        if (selectedCompId || selectedWireId) {
          e.preventDefault();
          onDeleteSelected();
        }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [wireStart, selectedCompId, selectedWireId, onRotateSelected, onDeleteSelected]);

  const finishWireAt = useCallback(
    (endX, endY) => {
      if (!wireStart) return;
      const sx = snapToGrid(wireStart.x);
      const sy = snapToGrid(wireStart.y);
      const ex = snapToGrid(endX);
      const ey = snapToGrid(endY);
      if (sx === ex && sy === ey) {
        setWireStart(null);
        return;
      }

      const newSegments = [];
      if (sx === ex || sy === ey) {
        newSegments.push({ x1: sx, y1: sy, x2: ex, y2: ey });
      } else if (!wireElbowFlip) {
        newSegments.push({ x1: sx, y1: sy, x2: ex, y2: sy });
        newSegments.push({ x1: ex, y1: sy, x2: ex, y2: ey });
      } else {
        newSegments.push({ x1: sx, y1: sy, x2: sx, y2: ey });
        newSegments.push({ x1: sx, y1: ey, x2: ex, y2: ey });
      }
      onAddWires(newSegments);
      setWireStart(null);
    },
    [wireStart, wireElbowFlip, onAddWires]
  );

  const handleSvgMouseDown = (e) => {
    const pt = clientToSvgWorld(e.clientX, e.clientY);

    // Middle mouse or Pan mode or Shift+drag pans
    if (e.button === 1 || toolMode === 'pan' || e.shiftKey) {
      e.preventDefault();
      dragStateRef.current = {
        kind: 'pan',
        startClientX: e.clientX,
        startClientY: e.clientY,
        origPanX: pan.x,
        origPanY: pan.y,
      };
      return;
    }

    // Place mode from Component Library click
    if (pendingPlaceType) {
      onPlaceComponent(pendingPlaceType, pt.gx, pt.gy);
      return;
    }

    // Wire mode click on canvas
    if (toolMode === 'wire') {
      if (!wireStart) {
        setWireStart({ x: pt.gx, y: pt.gy, pinKey: null });
      } else {
        finishWireAt(pt.gx, pt.gy);
      }
      return;
    }

    // Empty background click in Select mode clears selection or active wire
    if (wireStart) {
      finishWireAt(pt.gx, pt.gy);
      return;
    }
    onSelectComp(null);
    onSelectWire(null);
  };

  const handleSvgMouseMove = (e) => {
    const pt = clientToSvgWorld(e.clientX, e.clientY);
    setCursorGrid({ x: pt.gx, y: pt.gy });

    const ds = dragStateRef.current;
    if (!ds) return;

    if (ds.kind === 'pan') {
      const svg = svgRef.current;
      if (!svg) return;
      const rect = svg.getBoundingClientRect();
      const scaleX = (CANVAS_WIDTH / zoom) / Math.max(1, rect.width);
      const scaleY = (CANVAS_HEIGHT / zoom) / Math.max(1, rect.height);
      const nextX = ds.origPanX - (e.clientX - ds.startClientX) * scaleX;
      const nextY = ds.origPanY - (e.clientY - ds.startClientY) * scaleY;
      setPan({
        x: Math.max(-240, Math.min(CANVAS_WIDTH - 240, nextX)),
        y: Math.max(-180, Math.min(CANVAS_HEIGHT - 180, nextY)),
      });
    } else if (ds.kind === 'comp') {
      const dx = snapToGrid(pt.x - ds.offsetX) - ds.lastGx;
      const dy = snapToGrid(pt.y - ds.offsetY) - ds.lastGy;
      if (dx !== 0 || dy !== 0) {
        ds.lastGx += dx;
        ds.lastGy += dy;
        onMoveComponent(ds.compId, ds.lastGx, ds.lastGy);
      }
    }
  };

  const handleSvgMouseUp = () => {
    if (dragStateRef.current?.kind === 'comp') {
      onMoveEnd();
    }
    dragStateRef.current = null;
  };

  const handlePinMouseDown = (e, pin) => {
    e.stopPropagation();
    if (toolMode === 'pan') return;
    if (!wireStart) {
      setWireStart({ x: pin.x, y: pin.y, pinKey: pin.pinKey });
    } else if (wireStart.x === pin.x && wireStart.y === pin.y) {
      setWireStart(null);
    } else {
      finishWireAt(pin.x, pin.y);
    }
  };

  const handleCompMouseDown = (e, comp) => {
    if (toolMode === 'wire' || toolMode === 'pan' || pendingPlaceType) return;
    e.stopPropagation();
    onSelectComp(comp.id);
    const pt = clientToSvgWorld(e.clientX, e.clientY);
    dragStateRef.current = {
      kind: 'comp',
      compId: comp.id,
      offsetX: pt.x - comp.x,
      offsetY: pt.y - comp.y,
      lastGx: comp.x,
      lastGy: comp.y,
    };
  };

  const handleDrop = (e) => {
    e.preventDefault();
    const type = e.dataTransfer.getData('application/x-circuit-component');
    if (!type || !COMPONENT_TYPES[type]) return;
    const pt = clientToSvgWorld(e.clientX, e.clientY);
    onPlaceComponent(type, pt.gx, pt.gy);
  };

  const handleWheel = (e) => {
    if (!e.ctrlKey && !e.metaKey) return;
    e.preventDefault();
    const factor = e.deltaY < 0 ? 1.15 : 1 / 1.15;
    setZoom((z) => Math.max(0.6, Math.min(2.4, Number((z * factor).toFixed(2)))));
  };

  const handleZoomIn = () => setZoom((z) => Math.min(2.4, Number((z * 1.2).toFixed(2))));
  const handleZoomOut = () => setZoom((z) => Math.max(0.6, Number((z / 1.2).toFixed(2))));
  const handleResetView = () => {
    setZoom(1);
    setPan({ x: 0, y: 0 });
  };

  // Build wire preview orthogonal points
  const previewPoints = (() => {
    if (!wireStart || !cursorGrid) return null;
    const sx = wireStart.x;
    const sy = wireStart.y;
    const ex = cursorGrid.x;
    const ey = cursorGrid.y;
    const mx = wireElbowFlip ? sx : ex;
    const my = wireElbowFlip ? ey : sy;
    return `${sx},${sy} ${mx},${my} ${ex},${ey}`;
  })();

  const vbW = CANVAS_WIDTH / zoom;
  const vbH = CANVAS_HEIGHT / zoom;

  const resultById = new Map(
    (analysisResult?.componentResults || []).map((r) => [r.id, r])
  );

  // Deduplicate node voltage display positions (pick top-most or first coordinate per node)
  const nodeLabelBadges = [];
  if (showTelemetry && analysisResult?.ok && Array.isArray(analysisResult.nodeVoltages) && netlist?.nodeCoords) {
    netlist.nodeCoords.forEach((pts, nid) => {
      if (nid === 0 || !pts.length) return;
      const v = analysisResult.nodeVoltages[nid];
      if (typeof v !== 'number' || Number.isNaN(v)) return;
      const sorted = [...pts].sort((a, b) => a.y - b.y || a.x - b.x);
      const anchor = sorted[0];
      nodeLabelBadges.push({ nid, x: anchor.x, y: anchor.y, v });
    });
  }

  const toolBtn = (active) =>
    `inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl font-sans text-[14px] font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7C3AED] border ${
      active
        ? 'bg-[#7C3AED] text-[#FFFFFF] border-[#7C3AED]'
        : 'bg-[#FFFFFF] hover:bg-[#F1F5F9] text-[#0F172A] border-[#CBD5E1]'
    }`;

  return (
    <div className="glass-panel rounded-2xl flex flex-col overflow-hidden min-w-0 text-[#0F172A]">
      {/* Canvas Top Toolbar */}
      <div className="px-3.5 py-2.5 bg-[#F1F5F9] border-b border-[#CBD5E1] flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => {
              setWireStart(null);
              onChangeToolMode('select');
            }}
            className={toolBtn(toolMode === 'select' && !pendingPlaceType)}
            title="Select, drag components, or click any terminal to wire"
          >
            <MousePointer2 className="w-3.5 h-3.5" />
            <span>Select</span>
          </button>

          <button
            type="button"
            onClick={() => onChangeToolMode('wire')}
            className={toolBtn(toolMode === 'wire')}
            title="Click terminals or grid points to draw orthogonal wires (Tab flips elbow)"
          >
            <Cable className="w-3.5 h-3.5" />
            <span>Wire</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setWireStart(null);
              onChangeToolMode('pan');
            }}
            className={toolBtn(toolMode === 'pan')}
            title="Drag canvas to pan (or Shift+Drag anytime)"
          >
            <Hand className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Pan</span>
          </button>

          <div className="w-px h-5 bg-[#CBD5E1] mx-0.5" aria-hidden="true" />

          <button
            type="button"
            onClick={onRotateSelected}
            disabled={!selectedCompId}
            title="Rotate selected component 90° (R)"
            className="inline-flex items-center gap-1 px-2 py-1.5 rounded-xl bg-[#FFFFFF] hover:bg-[#F1F5F9] border border-[#CBD5E1] font-sans text-[14px] font-medium text-[#0F172A] disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer"
          >
            <RotateCw className="w-3.5 h-3.5 text-[#475569]" />
            <span className="hidden md:inline">Rotate</span>
          </button>

          <button
            type="button"
            onClick={onDeleteSelected}
            disabled={!selectedCompId && !selectedWireId}
            title="Delete selected component or wire (Del)"
            className="inline-flex items-center gap-1 px-2 py-1.5 rounded-xl bg-[#FFFFFF] hover:bg-[#FEE2E2] border border-[#CBD5E1] font-sans text-[14px] font-medium text-[#0F172A] disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5 text-[#B91C1C]" />
            <span className="hidden md:inline">Delete</span>
          </button>

          <div className="w-px h-5 bg-[#CBD5E1] mx-0.5" aria-hidden="true" />

          <button
            type="button"
            onClick={onUndo}
            disabled={!canUndo}
            title="Undo"
            aria-label="Undo"
            className="p-1.5 rounded-xl bg-[#FFFFFF] hover:bg-[#F1F5F9] border border-[#CBD5E1] text-[#0F172A] disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer"
          >
            <Undo2 className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={onRedo}
            disabled={!canRedo}
            title="Redo"
            aria-label="Redo"
            className="p-1.5 rounded-xl bg-[#FFFFFF] hover:bg-[#F1F5F9] border border-[#CBD5E1] text-[#0F172A] disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer"
          >
            <Redo2 className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Right Canvas Actions */}
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={onToggleTelemetry}
            aria-pressed={showTelemetry}
            title="Toggle live node voltage and branch current indicators on canvas"
            className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl border font-sans text-[14px] font-medium cursor-pointer transition-colors ${
              showTelemetry
                ? 'bg-[#EDE9FE] border-[#C4B5FD] text-[#6D28D9]'
                : 'bg-[#FFFFFF] border-[#CBD5E1] text-[#475569] hover:text-[#0F172A]'
            }`}
          >
            {showTelemetry ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
            <span className="hidden xl:inline">Live Values</span>
          </button>

          <div className="inline-flex items-center bg-[#FFFFFF] border border-[#CBD5E1] rounded-xl p-0.5">
            <button
              type="button"
              onClick={handleZoomOut}
              title="Zoom Out"
              aria-label="Zoom Out"
              className="p-1 rounded-lg hover:bg-[#F1F5F9] text-[#475569] hover:text-[#0F172A] cursor-pointer"
            >
              <ZoomOut className="w-3.5 h-3.5" />
            </button>
            <span className="px-1.5 text-[14px] font-mono font-medium text-[#7C3AED] tabular-nums">
              {Math.round(zoom * 100)}%
            </span>
            <button
              type="button"
              onClick={handleZoomIn}
              title="Zoom In"
              aria-label="Zoom In"
              className="p-1 rounded-lg hover:bg-[#F1F5F9] text-[#475569] hover:text-[#0F172A] cursor-pointer"
            >
              <ZoomIn className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={handleResetView}
              title="Reset Zoom & Pan"
              aria-label="Reset Zoom and Pan"
              className="p-1 rounded-lg hover:bg-[#F1F5F9] text-[#475569] hover:text-[#0F172A] cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
          </div>

          <button
            type="button"
            onClick={onClear}
            title="Clear entire canvas"
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-[#FFFFFF] hover:bg-[#F1F5F9] border border-[#CBD5E1] font-sans text-[14px] font-medium text-[#0F172A] cursor-pointer"
          >
            <Eraser className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Clear</span>
          </button>

          <button
            type="button"
            onClick={onResetStarter}
            title="Reset active circuit to default values"
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-[#FFFFFF] hover:bg-[#F1F5F9] border border-[#CBD5E1] font-sans text-[14px] font-medium text-[#0F172A] cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Reset</span>
          </button>

          {onToggleExpand && (
            <button
              type="button"
              onClick={onToggleExpand}
              title={isExpanded ? 'Exit Fullscreen' : 'Fullscreen Workspace'}
              aria-label={isExpanded ? 'Exit Fullscreen' : 'Fullscreen Workspace'}
              className="p-1.5 rounded-xl bg-[#FFFFFF] hover:bg-[#F1F5F9] border border-[#CBD5E1] text-[#0F172A] cursor-pointer"
            >
              {isExpanded ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
            </button>
          )}
        </div>
      </div>

      {/* Helper Prompt Strip when Wiring or Placing */}
      {(pendingPlaceType || wireStart) && (
        <div className="px-3.5 py-2 bg-[#FEF3C7] border-b border-[#FCD34D] flex items-center justify-between gap-2 font-sans text-[14px] leading-[1.5] text-[#92400E]">
          {pendingPlaceType ? (
            <span>
              <strong>Click anywhere on the grid</strong> to place{' '}
              <span className="font-semibold text-[#7C3AED]">
                {COMPONENT_TYPES[pendingPlaceType]?.name}
              </span>
              .
            </span>
          ) : (
            <span>
              <strong>Click destination terminal or grid point</strong> to complete wire · Press{' '}
              <kbd className="px-1.5 py-0.5 bg-[#FFFFFF] border border-[#CBD5E1] rounded text-[13px] font-mono text-[#0F172A]">Tab</kbd>{' '}
              to flip corner or{' '}
              <kbd className="px-1.5 py-0.5 bg-[#FFFFFF] border border-[#CBD5E1] rounded text-[13px] font-mono text-[#0F172A]">Esc</kbd>{' '}
              to cancel.
            </span>
          )}
        </div>
      )}

      {/* Main Grid SVG Schematic Canvas */}
      <div
        className="relative w-full bg-[#FFFFFF] overflow-hidden select-none"
        style={{ height: isExpanded ? '62vh' : '460px' }}
        onDragOver={(e) => {
          e.preventDefault();
          e.dataTransfer.dropEffect = 'copy';
        }}
        onDrop={handleDrop}
      >
        <svg
          ref={svgRef}
          viewBox={`${pan.x} ${pan.y} ${vbW} ${vbH}`}
          preserveAspectRatio="xMidYMid meet"
          onMouseDown={handleSvgMouseDown}
          onMouseMove={handleSvgMouseMove}
          onMouseUp={handleSvgMouseUp}
          onMouseLeave={() => {
            setCursorGrid(null);
            handleSvgMouseUp();
          }}
          onWheel={handleWheel}
          className={`w-full h-full block ${
            toolMode === 'pan'
              ? 'cursor-grab active:cursor-grabbing'
              : pendingPlaceType || toolMode === 'wire' || wireStart
              ? 'cursor-crosshair'
              : 'cursor-default'
          }`}
        >
          <defs>
            <pattern id="circuitMinorGrid" width={GRID_SIZE} height={GRID_SIZE} patternUnits="userSpaceOnUse">
              <path
                d={`M ${GRID_SIZE} 0 L 0 0 0 ${GRID_SIZE}`}
                fill="none"
                stroke="#F1F5F9"
                strokeWidth="0.9"
              />
            </pattern>
            <pattern id="circuitMajorGrid" width={GRID_SIZE * 5} height={GRID_SIZE * 5} patternUnits="userSpaceOnUse">
              <rect width={GRID_SIZE * 5} height={GRID_SIZE * 5} fill="url(#circuitMinorGrid)" />
              <path
                d={`M ${GRID_SIZE * 5} 0 L 0 0 0 ${GRID_SIZE * 5}`}
                fill="none"
                stroke="#E2E8F0"
                strokeWidth="1.2"
              />
            </pattern>
          </defs>

          {/* Grid Backdrop */}
          <rect x="-400" y="-400" width={CANVAS_WIDTH + 800} height={CANVAS_HEIGHT + 800} fill="url(#circuitMajorGrid)" />

          {/* Wires */}
          <g>
            {wires.map((w) => {
              const isWireSel = w.id === selectedWireId;
              return (
                <g
                  key={w.id}
                  onMouseDown={(e) => {
                    if (toolMode === 'pan' || toolMode === 'wire') return;
                    e.stopPropagation();
                    onSelectWire(w.id);
                  }}
                  className="cursor-pointer"
                >
                  <line
                    x1={w.x1}
                    y1={w.y1}
                    x2={w.x2}
                    y2={w.y2}
                    stroke="transparent"
                    strokeWidth="12"
                  />
                  <line
                    x1={w.x1}
                    y1={w.y1}
                    x2={w.x2}
                    y2={w.y2}
                    stroke={isWireSel ? '#7C3AED' : '#0F172A'}
                    strokeWidth={isWireSel ? '3.4' : '2.2'}
                    strokeLinecap="round"
                  />
                </g>
              );
            })}
          </g>

          {/* Junction Dots */}
          <g className="pointer-events-none">
            {(netlist?.junctions || []).map((j, idx) => (
              <circle
                key={`${j.x}-${j.y}-${idx}`}
                cx={j.x}
                cy={j.y}
                r="4"
                fill="#0F172A"
              />
            ))}
          </g>

          {/* Active Wire Drawing Preview */}
          {wireStart && previewPoints && (
            <polyline
              points={previewPoints}
              fill="none"
              stroke="#7C3AED"
              strokeWidth="2.2"
              strokeDasharray="6 4"
              className="pointer-events-none"
            />
          )}

          {/* Components */}
          <g>
            {components.map((comp) => {
              const isSelected = comp.id === selectedCompId;
              const isHovered = comp.id === hoveredCompId;
              const pins = getComponentPinsWorld(comp);
              const resRow = resultById.get(comp.id);

              return (
                <g key={comp.id}>
                  {/* Invisible hit box for smooth dragging & double-click switch toggle */}
                  <g
                    transform={`translate(${comp.x}, ${comp.y})`}
                    onMouseDown={(e) => handleCompMouseDown(e, comp)}
                    onMouseEnter={() => setHoveredCompId(comp.id)}
                    onMouseLeave={() => setHoveredCompId(null)}
                    onDoubleClick={(e) => {
                      e.stopPropagation();
                      if (comp.type === 'switch') onToggleSwitch(comp.id);
                    }}
                    className={toolMode === 'wire' ? 'cursor-crosshair' : 'cursor-move'}
                  >
                    <rect
                      x="-36"
                      y="-32"
                      width="72"
                      height="64"
                      rx="8"
                      fill={isSelected ? '#7C3AED' : 'transparent'}
                      fillOpacity={isSelected ? 0.06 : 0}
                      stroke={isSelected ? '#7C3AED' : 'transparent'}
                      strokeDasharray={isSelected ? '4 3' : undefined}
                      strokeWidth="1.2"
                    />
                    <SchematicSymbolGlyph
                      comp={comp}
                      isSelected={isSelected}
                      isHovered={isHovered}
                    />
                  </g>

                  {/* Live Current & Polarity Telemetry */}
                  {showTelemetry && resRow && (
                    <ComponentTelemetryOverlay comp={comp} resultRow={resRow} />
                  )}

                  {/* Terminal Pins */}
                  {pins.map((pin) => {
                    const isPinHot =
                      hoveredPinKey === pin.pinKey ||
                      wireStart?.pinKey === pin.pinKey;
                    return (
                      <g
                        key={pin.pinKey}
                        onMouseDown={(e) => handlePinMouseDown(e, pin)}
                        onMouseEnter={() => setHoveredPinKey(pin.pinKey)}
                        onMouseLeave={() => setHoveredPinKey(null)}
                        className="cursor-crosshair"
                      >
                        <circle cx={pin.x} cy={pin.y} r="10" fill="transparent" />
                        <circle
                          cx={pin.x}
                          cy={pin.y}
                          r={isPinHot ? 5.5 : 3.5}
                          fill={isPinHot ? '#7C3AED' : '#FFFFFF'}
                          stroke={isPinHot ? '#5B21B6' : '#7C3AED'}
                          strokeWidth="1.6"
                        />
                      </g>
                    );
                  })}
                </g>
              );
            })}
          </g>

          {/* Live Node Voltage Badges */}
          {showTelemetry && (
            <g className="pointer-events-none select-none">
              {nodeLabelBadges.map((nb) => (
                <g key={nb.nid} transform={`translate(${nb.x + 8}, ${nb.y - 12})`}>
                  <rect
                    x="-4"
                    y="-10"
                    width="60"
                    height="15"
                    rx="4"
                    fill="#EDE9FE"
                    stroke="#C4B5FD"
                    strokeWidth="0.9"
                  />
                  <text
                    x="26"
                    y="1"
                    textAnchor="middle"
                    fontSize="9.5"
                    fontFamily='"JetBrains Mono", ui-monospace, monospace'
                    fontWeight="600"
                    fill="#6D28D9"
                  >
                    {`N${nb.nid}: ${nb.v.toFixed(2)}V`}
                  </text>
                </g>
              ))}
            </g>
          )}

          {/* Ghost Preview when Placing from Library */}
          {pendingPlaceType && cursorGrid && (
            <g
              transform={`translate(${cursorGrid.x}, ${cursorGrid.y})`}
              opacity="0.55"
              className="pointer-events-none"
            >
              <SchematicSymbolGlyph
                comp={{
                  id: 'preview',
                  type: pendingPlaceType,
                  label: COMPONENT_TYPES[pendingPlaceType]?.shortLabel,
                  x: cursorGrid.x,
                  y: cursorGrid.y,
                  rotation: 0,
                  params: COMPONENT_TYPES[pendingPlaceType]?.defaultParams,
                }}
                isSelected={true}
                isHovered={false}
              />
            </g>
          )}

          {/* Snap Cursor Dot in Wire Mode */}
          {toolMode === 'wire' && cursorGrid && (
            <circle
              cx={cursorGrid.x}
              cy={cursorGrid.y}
              r="3.5"
              fill="#7C3AED"
              opacity="0.7"
              className="pointer-events-none"
            />
          )}
        </svg>

        {/* Empty State Hint */}
        {components.length === 0 && (
          <div className="absolute inset-0 pointer-events-none flex items-center justify-center p-6">
            <div className="bg-white/95 border border-[#E2E8F0] rounded-xl px-5 py-4 text-center max-w-md space-y-1.5">
              <p className="font-title text-[17px] font-semibold leading-[1.25] text-[#334155]">Build Your Custom Circuit</p>
              <p className="font-sans text-[14px] text-[#64748B] leading-[1.5]">
                Drag any component from the left Component Library onto the grid (or click a component then click on the grid). Connect terminals by clicking any pin dot, and add a Ground (GND) symbol before analyzing.
              </p>
            </div>
          </div>
        )}
      </div>

      {/* Bottom Canvas Hint Bar */}
      <div className="px-3.5 py-2 bg-[#F1F5F9] border-t border-[#CBD5E1] flex flex-wrap items-center justify-between gap-2 font-sans text-[14px] text-[#475569]">
        <span>
          Click any terminal circle to wire · Drag components to reposition · Double-click switches to toggle
        </span>
        <span className="font-mono font-medium tabular-nums text-[#7C3AED]">
          {components.length} components · {wires.length} wires · {Math.max(0, (netlist?.nodeCount || 1) - 1)} nodes
        </span>
      </div>
    </div>
  );
}
