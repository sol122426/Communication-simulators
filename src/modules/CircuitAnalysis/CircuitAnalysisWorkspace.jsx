import React, { useState, useMemo, useCallback, useEffect } from 'react';
import {
  Play,
  GitCompareArrows,
  AlertCircle,
  AlertTriangle,
  Cpu,
  RotateCw,
  Trash2,
  Zap,
  Sparkles,
} from 'lucide-react';
import {
  COMPONENT_TYPES,
  COMPONENT_LIST,
  STARTER_CIRCUITS,
  getComponentPinsWorld,
  snapToGrid,
} from './circuitTypes.js';
import {
  extractNetlist,
  evaluateCircuitCapabilities,
} from './circuitTopology.js';
import {
  analyzeCircuit,
  buildBeforeAfterComparison,
} from './circuitSolver.js';
import CircuitCanvas from './CircuitCanvas.jsx';
import CircuitStepSolution from './CircuitStepSolution.jsx';

const UNIT_PRESETS = {
  resistor: [
    { label: 'Ω', factor: 1 },
    { label: 'kΩ', factor: 1e3 },
    { label: 'MΩ', factor: 1e6 },
  ],
  capacitor: [
    { label: 'pF', factor: 1e-12 },
    { label: 'nF', factor: 1e-9 },
    { label: 'μF', factor: 1e-6 },
    { label: 'mF', factor: 1e-3 },
  ],
  inductor: [
    { label: 'μH', factor: 1e-6 },
    { label: 'mH', factor: 1e-3 },
    { label: 'H', factor: 1 },
  ],
  current_source: [
    { label: 'mA', factor: 1e-3 },
    { label: 'A', factor: 1 },
  ],
  ac_freq: [
    { label: 'Hz', factor: 1 },
    { label: 'kHz', factor: 1e3 },
  ],
};

function pickUnitFactor(value, options) {
  const abs = Math.abs(value);
  for (let i = options.length - 1; i >= 0; i--) {
    if (abs >= options[i].factor * 0.999) return options[i];
  }
  return options[0];
}

function MiniLibraryIcon({ type }) {
  const stroke = '#0F172A';
  const accent = '#7C3AED';
  switch (type) {
    case 'resistor':
      return (
        <svg viewBox="-26 -12 52 24" className="w-8 h-4 shrink-0">
          <line x1="-24" y1="0" x2="-14" y2="0" stroke={stroke} strokeWidth="2" />
          <polyline points="-14,0 -11,-6 -6,6 -1,-6 4,6 9,-6 14,0" fill="none" stroke={stroke} strokeWidth="2" strokeLinejoin="round" />
          <line x1="14" y1="0" x2="24" y2="0" stroke={stroke} strokeWidth="2" />
        </svg>
      );
    case 'capacitor':
      return (
        <svg viewBox="-26 -12 52 24" className="w-8 h-4 shrink-0">
          <line x1="-24" y1="0" x2="-3" y2="0" stroke={stroke} strokeWidth="2" />
          <line x1="-3" y1="-9" x2="-3" y2="9" stroke={stroke} strokeWidth="2.4" />
          <line x1="3" y1="-9" x2="3" y2="9" stroke={stroke} strokeWidth="2.4" />
          <line x1="3" y1="0" x2="24" y2="0" stroke={stroke} strokeWidth="2" />
        </svg>
      );
    case 'inductor':
      return (
        <svg viewBox="-26 -12 52 24" className="w-8 h-4 shrink-0">
          <line x1="-24" y1="0" x2="-16" y2="0" stroke={stroke} strokeWidth="2" />
          <path d="M -16 0 A 4 5 0 0 1 -8 0 A 4 5 0 0 1 0 0 A 4 5 0 0 1 8 0 A 4 5 0 0 1 16 0" fill="none" stroke={stroke} strokeWidth="2" />
          <line x1="16" y1="0" x2="24" y2="0" stroke={stroke} strokeWidth="2" />
        </svg>
      );
    case 'dc_source':
      return (
        <svg viewBox="-14 -14 28 28" className="w-6 h-5 shrink-0">
          <circle cx="0" cy="0" r="10" fill="#FFF" stroke={stroke} strokeWidth="2" />
          <path d="M -3 -4 H 3 M 0 -7 V -1" stroke={accent} strokeWidth="1.8" />
          <line x1="-3" y1="5" x2="3" y2="5" stroke={stroke} strokeWidth="1.8" />
        </svg>
      );
    case 'current_source':
      return (
        <svg viewBox="-14 -14 28 28" className="w-6 h-5 shrink-0">
          <circle cx="0" cy="0" r="10" fill="#FFF" stroke={stroke} strokeWidth="2" />
          <line x1="0" y1="6" x2="0" y2="-5" stroke={accent} strokeWidth="1.8" />
          <polyline points="-3,-2 0,-6 3,-2" fill="none" stroke={accent} strokeWidth="1.8" />
        </svg>
      );
    case 'ac_source':
      return (
        <svg viewBox="-14 -14 28 28" className="w-6 h-5 shrink-0">
          <circle cx="0" cy="0" r="10" fill="#FFF" stroke={stroke} strokeWidth="2" />
          <path d="M -6 0 Q -3 -6, 0 0 T 6 0" fill="none" stroke={accent} strokeWidth="1.8" />
        </svg>
      );
    case 'ground':
      return (
        <svg viewBox="-14 -12 28 24" className="w-6 h-4 shrink-0">
          <line x1="0" y1="-10" x2="0" y2="0" stroke={stroke} strokeWidth="2" />
          <line x1="-9" y1="0" x2="9" y2="0" stroke={stroke} strokeWidth="2.2" />
          <line x1="-6" y1="4.5" x2="6" y2="4.5" stroke={stroke} strokeWidth="2" />
          <line x1="-2.5" y1="9" x2="2.5" y2="9" stroke={stroke} strokeWidth="1.8" />
        </svg>
      );
    case 'switch':
      return (
        <svg viewBox="-26 -12 52 24" className="w-8 h-4 shrink-0">
          <line x1="-24" y1="0" x2="-10" y2="0" stroke={stroke} strokeWidth="2" />
          <line x1="-9" y1="0" x2="8" y2="-8" stroke={accent} strokeWidth="2" />
          <line x1="10" y1="0" x2="24" y2="0" stroke={stroke} strokeWidth="2" />
          <circle cx="-10" cy="0" r="2.2" fill="#FFF" stroke={stroke} strokeWidth="1.6" />
          <circle cx="10" cy="0" r="2.2" fill="#FFF" stroke={stroke} strokeWidth="1.6" />
        </svg>
      );
    case 'diode':
      return (
        <svg viewBox="-26 -12 52 24" className="w-8 h-4 shrink-0">
          <line x1="-24" y1="0" x2="-7" y2="0" stroke={stroke} strokeWidth="2" />
          <polygon points="-7,-7 -7,7 7,0" fill="#FFF" stroke={stroke} strokeWidth="2" />
          <line x1="7" y1="-8" x2="7" y2="8" stroke={accent} strokeWidth="2.4" />
          <line x1="7" y1="0" x2="24" y2="0" stroke={stroke} strokeWidth="2" />
        </svg>
      );
    case 'npn_bjt':
      return (
        <svg viewBox="-16 -14 32 28" className="w-6 h-5 shrink-0">
          <circle cx="0" cy="0" r="11" fill="#FFF" stroke={stroke} strokeWidth="1.6" />
          <line x1="-14" y1="0" x2="-4" y2="0" stroke={stroke} strokeWidth="2" />
          <line x1="-4" y1="-6" x2="-4" y2="6" stroke={stroke} strokeWidth="2.2" />
          <line x1="-4" y1="-3" x2="7" y2="-10" stroke={stroke} strokeWidth="1.8" />
          <line x1="-4" y1="3" x2="7" y2="10" stroke={accent} strokeWidth="1.8" />
        </svg>
      );
    case 'opamp':
      return (
        <svg viewBox="-16 -14 32 28" className="w-6 h-5 shrink-0">
          <polygon points="-10,-10 -10,10 12,0" fill="#FFF" stroke={stroke} strokeWidth="2" />
          <text x="-6" y="-2" fontSize="7" fontWeight="700" fill="#16A34A">+</text>
          <text x="-6" y="7" fontSize="8" fontWeight="700" fill={accent}>−</text>
        </svg>
      );
    default:
      return null;
  }
}

function SiParamControl({ label, value, unitOptions, min = 0, onChange }) {
  const initialUnit = pickUnitFactor(value, unitOptions);
  const [unitFactor, setUnitFactor] = useState(initialUnit.factor);

  useEffect(() => {
    setUnitFactor(pickUnitFactor(value, unitOptions).factor);
  }, [unitOptions, value]);

  const displayVal = Number((value / unitFactor).toPrecision(5));

  return (
    <div className="space-y-1">
      <label className="font-sans text-[14px] font-medium text-[#475569] block">{label}</label>
      <div className="flex gap-1.5">
        <input
          type="number"
          step="any"
          min={min}
          value={Number.isFinite(displayVal) ? displayVal : 0}
          onChange={(e) => {
            const raw = parseFloat(e.target.value);
            if (!Number.isNaN(raw)) {
              onChange(Math.max(min, raw * unitFactor));
            }
          }}
          className="flex-1 min-w-0 px-2.5 py-1.5 rounded-xl bg-[#FFFFFF] border border-[#CBD5E1] text-[14px] font-mono font-medium tabular-nums text-[#0F172A] focus:outline-none focus:border-[#7C3AED]"
        />
        <select
          value={unitFactor}
          onChange={(e) => setUnitFactor(Number(e.target.value))}
          className="px-2 py-1.5 rounded-xl bg-[#FFFFFF] border border-[#CBD5E1] text-[14px] font-sans font-medium text-[#0F172A] cursor-pointer focus:outline-none focus:border-[#7C3AED]"
        >
          {unitOptions.map((u) => (
            <option key={u.label} value={u.factor} className="bg-[#FFFFFF] text-[#0F172A]">
              {u.label}
            </option>
          ))}
        </select>
      </div>
    </div>
  );
}

/**
 * Interactive Circuit Analysis Designer & Multi-Method Solver Workspace
 */
export default function CircuitAnalysisWorkspace({
  initialStarterId = null,
  embedded = false,
  isExpanded = false,
  onToggleExpand,
}) {
  const defaultStarter =
    STARTER_CIRCUITS.find((s) => s.id === initialStarterId) || STARTER_CIRCUITS[0];

  const [starterId, setStarterId] = useState(defaultStarter.id);
  const [components, setComponents] = useState(() => structuredClone(defaultStarter.components));
  const [wires, setWires] = useState(() => structuredClone(defaultStarter.wires));

  // History stack for Undo / Redo
  const [history, setHistory] = useState(() => [
    { components: structuredClone(defaultStarter.components), wires: structuredClone(defaultStarter.wires) },
  ]);
  const [historyIndex, setHistoryIndex] = useState(0);

  const [selectedCompId, setSelectedCompId] = useState(defaultStarter.components[1]?.id || null);
  const [selectedWireId, setSelectedWireId] = useState(null);
  const [pendingPlaceType, setPendingPlaceType] = useState(null);
  const [toolMode, setToolMode] = useState('select'); // 'select' | 'wire' | 'pan'
  const [showTelemetry, setShowTelemetry] = useState(true);

  const [analysisMethod, setAnalysisMethod] = useState('dc'); // 'dc' | 'ac' | 'transient' | 'opamp'
  const [dcSubMethod, setDcSubMethod] = useState('auto'); // 'auto' | 'ohms' | 'mesh' | 'kcl_kvl'
  const [transientMode, setTransientMode] = useState('charge'); // 'charge' | 'discharge'
  const [autoAnalyze, setAutoAnalyze] = useState(true);
  const [manualTrigger, setManualTrigger] = useState(0);
  const [baselineResult, setBaselineResult] = useState(null);

  const pushHistory = useCallback(
    (nextComps, nextWires) => {
      setHistory((prev) => {
        const truncated = prev.slice(0, historyIndex + 1);
        const snap = {
          components: structuredClone(nextComps),
          wires: structuredClone(nextWires),
        };
        const updated = [...truncated, snap].slice(-30);
        setHistoryIndex(updated.length - 1);
        return updated;
      });
    },
    [historyIndex]
  );

  const handleUndo = useCallback(() => {
    if (historyIndex <= 0) return;
    const nextIdx = historyIndex - 1;
    const snap = history[nextIdx];
    setComponents(structuredClone(snap.components));
    setWires(structuredClone(snap.wires));
    setHistoryIndex(nextIdx);
    setSelectedCompId(null);
    setSelectedWireId(null);
  }, [history, historyIndex]);

  const handleRedo = useCallback(() => {
    if (historyIndex >= history.length - 1) return;
    const nextIdx = historyIndex + 1;
    const snap = history[nextIdx];
    setComponents(structuredClone(snap.components));
    setWires(structuredClone(snap.wires));
    setHistoryIndex(nextIdx);
    setSelectedCompId(null);
    setSelectedWireId(null);
  }, [history, historyIndex]);

  const handleLoadStarter = useCallback((id) => {
    const found = STARTER_CIRCUITS.find((s) => s.id === id);
    if (!found) return;
    const nextComps = structuredClone(found.components);
    const nextWires = structuredClone(found.wires);
    setStarterId(id);
    setComponents(nextComps);
    setWires(nextWires);
    setHistory([{ components: structuredClone(nextComps), wires: structuredClone(nextWires) }]);
    setHistoryIndex(0);
    setSelectedCompId(nextComps[0]?.id || null);
    setSelectedWireId(null);
    setPendingPlaceType(null);
    setBaselineResult(null);
    if (found.recommendedMethod) setAnalysisMethod(found.recommendedMethod);
  }, []);

  const handlePlaceComponent = useCallback(
    (type, gx, gy) => {
      const spec = COMPONENT_TYPES[type];
      if (!spec) return;
      const existingOfType = components.filter((c) => c.type === type).length;
      const label = type === 'ground' ? 'GND' : `${spec.prefix}${existingOfType + 1}`;
      const newComp = {
        id: `${type}_${Date.now()}_${Math.floor(Math.random() * 1000)}`,
        type,
        label,
        x: snapToGrid(gx),
        y: snapToGrid(gy),
        rotation: spec.defaultRotation || 0,
        params: structuredClone(spec.defaultParams),
      };
      const nextComps = [...components, newComp];
      setComponents(nextComps);
      pushHistory(nextComps, wires);
      setSelectedCompId(newComp.id);
      setSelectedWireId(null);
      setPendingPlaceType(null);
      setToolMode('select');
    },
    [components, wires, pushHistory]
  );

  const handleMoveComponent = useCallback((compId, newGx, newGy) => {
    setComponents((prev) =>
      prev.map((c) => (c.id === compId ? { ...c, x: snapToGrid(newGx), y: snapToGrid(newGy) } : c))
    );
  }, []);

  const handleMoveEnd = useCallback(() => {
    pushHistory(components, wires);
  }, [components, wires, pushHistory]);

  const handleRotateSelected = useCallback(() => {
    if (!selectedCompId) return;
    const nextComps = components.map((c) =>
      c.id === selectedCompId ? { ...c, rotation: ((c.rotation || 0) + 90) % 360 } : c
    );
    setComponents(nextComps);
    pushHistory(nextComps, wires);
  }, [selectedCompId, components, wires, pushHistory]);

  const handleDeleteSelected = useCallback(() => {
    if (selectedCompId) {
      const nextComps = components.filter((c) => c.id !== selectedCompId);
      setComponents(nextComps);
      pushHistory(nextComps, wires);
      setSelectedCompId(null);
    } else if (selectedWireId) {
      const nextWires = wires.filter((w) => w.id !== selectedWireId);
      setWires(nextWires);
      pushHistory(components, nextWires);
      setSelectedWireId(null);
    }
  }, [selectedCompId, selectedWireId, components, wires, pushHistory]);

  const handleToggleSwitch = useCallback(
    (compId) => {
      const nextComps = components.map((c) =>
        c.id === compId
          ? { ...c, params: { ...c.params, closed: c.params?.closed === false } }
          : c
      );
      setComponents(nextComps);
      pushHistory(nextComps, wires);
    },
    [components, wires, pushHistory]
  );

  const handleAddWires = useCallback(
    (segments) => {
      const added = segments.map((seg, i) => ({
        id: `w_${Date.now()}_${i}_${Math.floor(Math.random() * 1000)}`,
        ...seg,
      }));
      const nextWires = [...wires, ...added];
      setWires(nextWires);
      pushHistory(components, nextWires);
    },
    [components, wires, pushHistory]
  );

  const handleClearCanvas = useCallback(() => {
    setComponents([]);
    setWires([]);
    pushHistory([], []);
    setSelectedCompId(null);
    setSelectedWireId(null);
    setBaselineResult(null);
  }, [pushHistory]);

  const handleUpdateCompParam = useCallback((compId, key, val) => {
    setComponents((prev) =>
      prev.map((c) =>
        c.id === compId ? { ...c, params: { ...c.params, [key]: val } } : c
      )
    );
  }, []);

  const handleUpdateCompLabel = useCallback((compId, newLabel) => {
    setComponents((prev) =>
      prev.map((c) => (c.id === compId ? { ...c, label: newLabel } : c))
    );
  }, []);

  // Netlist + Capability Validation
  const netlist = useMemo(() => extractNetlist(components, wires), [components, wires]);
  const capabilities = useMemo(() => evaluateCircuitCapabilities(netlist), [netlist]);

  // Ensure active analysisMethod switches cleanly if current selection becomes invalid for edited circuit
  useEffect(() => {
    if (!capabilities.availableMethods[analysisMethod]?.enabled) {
      const fallback = capabilities.recommendedMethod;
      if (capabilities.availableMethods[fallback]?.enabled) {
        setAnalysisMethod(fallback);
      }
    }
  }, [capabilities, analysisMethod]);

  const handleAutoAttachGround = useCallback(() => {
    const src = components.find((c) => c.type === 'dc_source' || c.type === 'ac_source');
    if (!src) {
      handlePlaceComponent('ground', 360, 408);
      return;
    }
    const pins = getComponentPinsWorld(src);
    const negPin = pins[1] || pins[0];
    const gx = negPin.x;
    const gy = snapToGrid(negPin.y + 48);
    const gndComp = {
      id: `ground_${Date.now()}`,
      type: 'ground',
      label: 'GND',
      x: gx,
      y: gy,
      rotation: 0,
      params: {},
    };
    const newWire = { id: `wgnd_${Date.now()}`, x1: negPin.x, y1: negPin.y, x2: gx, y2: gy - 24 };
    const nextComps = [...components, gndComp];
    const nextWires = [...wires, newWire];
    setComponents(nextComps);
    setWires(nextWires);
    pushHistory(nextComps, nextWires);
  }, [components, wires, pushHistory, handlePlaceComponent]);

  const [snapshotAnalysis, setSnapshotAnalysis] = useState(null);

  const liveAnalysisResult = useMemo(() => {
    if (capabilities.isEmpty) return null;
    if (capabilities.errors.length > 0) {
      return { ok: false, error: capabilities.errors[0] };
    }
    if (!capabilities.availableMethods[analysisMethod]?.enabled) {
      return {
        ok: false,
        error: capabilities.availableMethods[analysisMethod]?.reason || 'Selected analysis method is not valid for this circuit.',
      };
    }
    return analyzeCircuit(netlist, analysisMethod, { dcSubMethod, transientMode });
  }, [capabilities, netlist, analysisMethod, dcSubMethod, transientMode, manualTrigger]);

  useEffect(() => {
    if (autoAnalyze) {
      setSnapshotAnalysis(liveAnalysisResult);
    }
  }, [autoAnalyze, liveAnalysisResult]);

  const activeAnalysisResult = autoAnalyze ? liveAnalysisResult : snapshotAnalysis;

  const comparisonDiffs = useMemo(
    () => buildBeforeAfterComparison(baselineResult, activeAnalysisResult),
    [baselineResult, activeAnalysisResult]
  );

  const selectedComp = useMemo(
    () => components.find((c) => c.id === selectedCompId) || null,
    [components, selectedCompId]
  );

  const categories = ['Passive', 'Sources', 'Connections', 'Semiconductors', 'Active IC'];

  const methodButtons = [
    { id: 'dc', label: 'DC Analysis' },
    { id: 'ac', label: 'AC Analysis' },
    { id: 'transient', label: 'Transient' },
    { id: 'opamp', label: 'Op-Amp' },
  ];

  return (
    <div className="w-full flex-1 flex flex-col gap-4 py-1">
      {/* Header Bar */}
      <div className={`border-b border-[#CBD5E1] pb-3.5 flex flex-col lg:flex-row lg:items-center justify-between gap-3 ${embedded ? 'pt-1' : ''}`}>
        {!embedded ? (
          <div className="min-w-0">
            <p className="font-sans text-[14px] font-medium text-[#475569]">
              Interactive Laboratory · Circuit Analysis
            </p>
            <h2 className="font-title text-[28px] font-semibold leading-[1.25] tracking-[-0.01em] text-[#0F172A] mt-0.5">
              Circuit Designer &amp; Multi-Method Analyzer
            </h2>
            <p className="font-sans text-[14px] leading-[1.5] text-[#64748B] mt-1 max-w-3xl">
              Construct DC, AC, transient, semiconductor, or Op-Amp circuits on the schematic grid and inspect exact step-by-step calculations.
            </p>
          </div>
        ) : (
          <div className="min-w-0">
            <p className="font-sans text-[14px] leading-[1.5] text-[#64748B]">
              Custom Circuit Sandbox — Drag components, wire terminals, and run DC, AC, Transient, or Op-Amp MNA analysis.
            </p>
          </div>
        )}

        {/* Starter Circuit Selector + Analyze Controls */}
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <label className="inline-flex items-center gap-1.5 font-sans text-[14px] font-medium text-[#475569]">
            <span className="hidden sm:inline">Example / Starter:</span>
            <select
              value={starterId}
              onChange={(e) => handleLoadStarter(e.target.value)}
              className="px-2.5 py-1.5 rounded-xl bg-[#FFFFFF] border border-[#CBD5E1] text-[14px] font-sans font-medium text-[#0F172A] cursor-pointer focus:outline-none focus:border-[#7C3AED]"
            >
              {STARTER_CIRCUITS.map((sc) => (
                <option key={sc.id} value={sc.id} className="bg-[#FFFFFF] text-[#0F172A]">
                  {sc.label}
                </option>
              ))}
            </select>
          </label>

          <button
            type="button"
            onClick={() => {
              setManualTrigger((n) => n + 1);
              setSnapshotAnalysis(liveAnalysisResult);
            }}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[#7C3AED] hover:bg-[#6D28D9] text-[#FFFFFF] font-sans text-[14px] font-medium transition-colors cursor-pointer whitespace-nowrap"
          >
            <Play className="w-3.5 h-3.5" />
            <span>Analyze Circuit</span>
          </button>
        </div>
      </div>

      {/* Diagnostic Banner (Missing GND / Errors / Warnings) */}
      {(capabilities.errors.length > 0 || capabilities.warnings.length > 0) && !capabilities.isEmpty && (
        <div
          className={`rounded-2xl border px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 font-sans text-[14px] leading-[1.5] ${
            capabilities.errors.length > 0
              ? 'bg-[#FEE2E2] border-[#FCA5A5] text-[#991B1B]'
              : 'bg-[#FEF3C7] border-[#FCD34D] text-[#92400E]'
          }`}
        >
          <div className="flex items-center gap-2 min-w-0">
            {capabilities.errors.length > 0 ? (
              <AlertCircle className="w-4 h-4 shrink-0" />
            ) : (
              <AlertTriangle className="w-4 h-4 shrink-0" />
            )}
            <span className="font-medium">
              {capabilities.errors[0] || capabilities.warnings[0]}
            </span>
          </div>

          {!capabilities.hasGround && (
            <button
              type="button"
              onClick={handleAutoAttachGround}
              className="px-3 py-1 rounded-xl bg-[#7C3AED] hover:bg-[#6D28D9] text-[#FFFFFF] font-sans text-[14px] font-medium cursor-pointer shrink-0"
            >
              + Attach Ground (GND)
            </button>
          )}
        </div>
      )}

      {/* Main 3-Column Designer Workspace */}
      <div className="flex flex-col lg:flex-row items-start gap-4">
        {/* A. Left: Component Library */}
        <aside className="w-full lg:w-56 xl:w-60 shrink-0 glass-panel rounded-2xl p-3.5 space-y-3 sim-scroll-pane max-h-[70vh] lg:max-h-[calc(100vh-152px)] overflow-y-auto text-[#0F172A]">
          <div className="flex items-center justify-between border-b border-[#CBD5E1] pb-2">
            <div className="flex items-center gap-1.5">
              <Cpu className="w-4 h-4 text-[#7C3AED]" />
              <h3 className="font-title text-[17px] font-semibold leading-[1.25] text-[#334155]">
                Components
              </h3>
            </div>
            {pendingPlaceType && (
              <button
                type="button"
                onClick={() => setPendingPlaceType(null)}
                className="font-sans text-[14px] font-medium text-[#7C3AED] hover:underline cursor-pointer"
              >
                Cancel
              </button>
            )}
          </div>

          <p className="font-sans text-[14px] text-[#64748B] leading-[1.5]">
            Drag onto the grid, or click to place on next grid click.
          </p>

          <div className="space-y-3">
            {categories.map((cat) => {
              const items = COMPONENT_LIST.filter((c) => c.category === cat);
              if (!items.length) return null;
              return (
                <div key={cat} className="space-y-1.5">
                  <div className="font-sans text-[13px] font-medium text-[#475569]">
                    {cat}
                  </div>
                  <div className="grid grid-cols-2 lg:grid-cols-1 gap-1.5">
                    {items.map((spec) => {
                      const isPlacing = pendingPlaceType === spec.type;
                      return (
                        <button
                          key={spec.type}
                          type="button"
                          draggable
                          onDragStart={(e) => {
                            e.dataTransfer.setData('application/x-circuit-component', spec.type);
                            e.dataTransfer.effectAllowed = 'copy';
                          }}
                          onClick={() => {
                            setPendingPlaceType((prev) => (prev === spec.type ? null : spec.type));
                            setToolMode('select');
                          }}
                          title={spec.description}
                          className={`flex items-center justify-between gap-2 px-2.5 py-2 rounded-2xl border text-left transition-colors cursor-grab active:cursor-grabbing ${
                            isPlacing
                              ? 'bg-[#EDE9FE] border-[#7C3AED] text-[#5B21B6]'
                              : 'bg-[#FFFFFF] hover:bg-[#F1F5F9] border-[#CBD5E1] text-[#0F172A]'
                          }`}
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            <span className="bg-[#F8FAFC] border border-[#E2E8F0] rounded-lg px-1 py-0.5 shrink-0 inline-flex items-center justify-center">
                              <MiniLibraryIcon type={spec.type} />
                            </span>
                            <span className="font-sans text-[14px] font-medium">{spec.name}</span>
                          </div>
                          <span className="text-[13px] font-mono font-medium tabular-nums text-[#475569] shrink-0">
                            {spec.shortLabel}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        </aside>

        {/* B. Center: Circuit Canvas */}
        <div className="flex-1 min-w-0 w-full flex flex-col sim-scroll-pane max-h-[70vh] lg:max-h-[calc(100vh-152px)] overflow-y-auto pr-1">
          <CircuitCanvas
            components={components}
            wires={wires}
            netlist={netlist}
            analysisResult={activeAnalysisResult}
            selectedCompId={selectedCompId}
            selectedWireId={selectedWireId}
            pendingPlaceType={pendingPlaceType}
            toolMode={toolMode}
            showTelemetry={showTelemetry}
            canUndo={historyIndex > 0}
            canRedo={historyIndex < history.length - 1}
            onSelectComp={(id) => {
              setSelectedCompId(id);
              if (id) setSelectedWireId(null);
            }}
            onSelectWire={(id) => {
              setSelectedWireId(id);
              if (id) setSelectedCompId(null);
            }}
            onChangeToolMode={(mode) => {
              setToolMode(mode);
              setPendingPlaceType(null);
            }}
            onToggleTelemetry={() => setShowTelemetry((p) => !p)}
            onPlaceComponent={handlePlaceComponent}
            onMoveComponent={handleMoveComponent}
            onMoveEnd={handleMoveEnd}
            onRotateSelected={handleRotateSelected}
            onDeleteSelected={handleDeleteSelected}
            onToggleSwitch={handleToggleSwitch}
            onAddWires={handleAddWires}
            onUndo={handleUndo}
            onRedo={handleRedo}
            onClear={handleClearCanvas}
            onResetStarter={() => handleLoadStarter(starterId)}
            isExpanded={isExpanded}
            onToggleExpand={onToggleExpand}
          />
        </div>

        {/* C. Right: Component Parameters + Analysis Method */}
        <aside className="w-full lg:w-72 xl:w-80 shrink-0 flex flex-col gap-3 [&>*]:shrink-0 sim-scroll-pane max-h-[70vh] lg:max-h-[calc(100vh-152px)] overflow-y-auto pr-1">
          {/* Component Parameters Card */}
          <div className="glass-panel rounded-2xl p-4 space-y-3 text-[#0F172A]">
            <div className="flex items-center justify-between border-b border-[#CBD5E1] pb-2">
              <h3 className="font-title text-[17px] font-semibold leading-[1.25] text-[#334155]">
                Component Properties
              </h3>
              {selectedComp && (
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={handleRotateSelected}
                    title="Rotate 90°"
                    className="p-1.5 rounded-xl bg-[#FFFFFF] hover:bg-[#F1F5F9] border border-[#CBD5E1] text-[#475569] cursor-pointer"
                  >
                    <RotateCw className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={handleDeleteSelected}
                    title="Delete Component"
                    className="p-1.5 rounded-xl bg-[#FFFFFF] hover:bg-[#FEE2E2] border border-[#CBD5E1] text-[#B91C1C] cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}
            </div>

            {!selectedComp ? (
              <div className="space-y-2.5">
                <p className="font-sans text-[14px] leading-[1.5] text-[#64748B]">
                  Click any component on the grid to edit its values, rotate, or delete it.
                </p>
                {components.length > 0 && (
                  <div className="space-y-1 max-h-36 overflow-y-auto pr-1">
                    {components
                      .filter((c) => c.type !== 'ground')
                      .map((c) => (
                        <button
                          key={c.id}
                          type="button"
                          onClick={() => setSelectedCompId(c.id)}
                          className="w-full flex items-center justify-between px-2.5 py-1.5 rounded-xl glass-row hover:bg-[#F1F5F9] font-sans text-[14px] cursor-pointer"
                        >
                          <span className="font-medium text-[#0F172A]">{c.label}</span>
                          <span className="font-mono text-[13px] font-medium text-[#475569]">
                            {COMPONENT_TYPES[c.type]?.shortLabel}
                          </span>
                        </button>
                      ))}
                  </div>
                )}
              </div>
            ) : (
              <div className="space-y-2.5">
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="font-sans text-[14px] font-medium text-[#475569] block mb-1">
                      Label
                    </label>
                    <input
                      type="text"
                      value={selectedComp.label || ''}
                      onChange={(e) => handleUpdateCompLabel(selectedComp.id, e.target.value)}
                      className="w-full px-2.5 py-1 rounded-xl bg-[#FFFFFF] border border-[#CBD5E1] font-sans text-[14px] font-medium text-[#0F172A] focus:outline-none focus:border-[#7C3AED]"
                    />
                  </div>
                  <div>
                    <label className="font-sans text-[14px] font-medium text-[#475569] block mb-1">
                      Orientation
                    </label>
                    <div className="px-2.5 py-1 rounded-xl bg-[#FFFFFF] border border-[#CBD5E1] text-[14px] font-mono font-medium text-[#7C3AED] tabular-nums flex items-center justify-between">
                      <span>{selectedComp.rotation || 0}°</span>
                      <button
                        type="button"
                        onClick={handleRotateSelected}
                        className="text-[14px] font-sans font-medium text-[#475569] hover:text-[#0F172A] hover:underline cursor-pointer"
                      >
                        +90°
                      </button>
                    </div>
                  </div>
                </div>

                {selectedComp.type === 'resistor' && (
                  <SiParamControl
                    label="Resistance (R)"
                    value={selectedComp.params.resistance}
                    unitOptions={UNIT_PRESETS.resistor}
                    min={0.01}
                    onChange={(v) => handleUpdateCompParam(selectedComp.id, 'resistance', v)}
                  />
                )}

                {selectedComp.type === 'capacitor' && (
                  <>
                    <SiParamControl
                      label="Capacitance (C)"
                      value={selectedComp.params.capacitance}
                      unitOptions={UNIT_PRESETS.capacitor}
                      min={1e-12}
                      onChange={(v) => handleUpdateCompParam(selectedComp.id, 'capacitance', v)}
                    />
                    <div className="space-y-1">
                      <div className="flex justify-between text-[14px]">
                        <span className="font-sans font-medium text-[#475569]">Initial Voltage V₀</span>
                        <span className="font-mono font-medium tabular-nums text-[#7C3AED]">{Number(selectedComp.params.initialVoltage || 0).toFixed(1)} V</span>
                      </div>
                      <input
                        type="number"
                        step="0.5"
                        value={selectedComp.params.initialVoltage ?? 0}
                        onChange={(e) =>
                          handleUpdateCompParam(selectedComp.id, 'initialVoltage', parseFloat(e.target.value) || 0)
                        }
                        className="w-full px-2.5 py-1.5 rounded-xl bg-[#FFFFFF] border border-[#CBD5E1] text-[14px] font-mono font-medium text-[#0F172A] focus:outline-none focus:border-[#7C3AED]"
                      />
                    </div>
                  </>
                )}

                {selectedComp.type === 'inductor' && (
                  <SiParamControl
                    label="Inductance (L)"
                    value={selectedComp.params.inductance}
                    unitOptions={UNIT_PRESETS.inductor}
                    min={1e-9}
                    onChange={(v) => handleUpdateCompParam(selectedComp.id, 'inductance', v)}
                  />
                )}

                {selectedComp.type === 'dc_source' && (
                  <div className="space-y-1.5">
                    <div className="flex justify-between text-[14px]">
                      <span className="font-sans font-medium text-[#475569]">DC Voltage (V)</span>
                      <span className="font-mono font-medium tabular-nums text-[#7C3AED]">
                        {Number(selectedComp.params.voltage).toFixed(2)} V
                      </span>
                    </div>
                    <input
                      type="range"
                      min="-24"
                      max="24"
                      step="0.5"
                      value={selectedComp.params.voltage}
                      onChange={(e) =>
                        handleUpdateCompParam(selectedComp.id, 'voltage', parseFloat(e.target.value))
                      }
                      className="w-full"
                    />
                    <input
                      type="number"
                      step="0.5"
                      value={selectedComp.params.voltage}
                      onChange={(e) =>
                        handleUpdateCompParam(selectedComp.id, 'voltage', parseFloat(e.target.value) || 0)
                      }
                      className="w-full px-2.5 py-1 rounded-xl bg-[#FFFFFF] border border-[#CBD5E1] text-[14px] font-mono font-medium text-[#0F172A] focus:outline-none focus:border-[#7C3AED]"
                    />
                  </div>
                )}

                {selectedComp.type === 'current_source' && (
                  <SiParamControl
                    label="DC Current (I)"
                    value={selectedComp.params.current}
                    unitOptions={UNIT_PRESETS.current_source}
                    min={-10}
                    onChange={(v) => handleUpdateCompParam(selectedComp.id, 'current', v)}
                  />
                )}

                {selectedComp.type === 'ac_source' && (
                  <div className="space-y-2">
                    <div>
                      <label className="font-sans text-[14px] font-medium text-[#475569] block mb-1">
                        Peak Amplitude Vm (V)
                      </label>
                      <input
                        type="number"
                        step="0.5"
                        value={selectedComp.params.amplitude}
                        onChange={(e) =>
                          handleUpdateCompParam(selectedComp.id, 'amplitude', parseFloat(e.target.value) || 0)
                        }
                        className="w-full px-2.5 py-1.5 rounded-xl bg-[#FFFFFF] border border-[#CBD5E1] text-[14px] font-mono font-medium text-[#0F172A] focus:outline-none focus:border-[#7C3AED]"
                      />
                    </div>
                    <SiParamControl
                      label="Frequency (f)"
                      value={selectedComp.params.frequency}
                      unitOptions={UNIT_PRESETS.ac_freq}
                      min={1}
                      onChange={(v) => handleUpdateCompParam(selectedComp.id, 'frequency', v)}
                    />
                    <div>
                      <div className="flex justify-between text-[14px] mb-1">
                        <span className="font-sans font-medium text-[#475569]">Phase (ϕ)</span>
                        <span className="font-mono font-medium tabular-nums text-[#7C3AED]">{selectedComp.params.phaseDeg || 0}°</span>
                      </div>
                      <input
                        type="range"
                        min="-180"
                        max="180"
                        step="5"
                        value={selectedComp.params.phaseDeg || 0}
                        onChange={(e) =>
                          handleUpdateCompParam(selectedComp.id, 'phaseDeg', parseFloat(e.target.value))
                        }
                        className="w-full"
                      />
                    </div>
                  </div>
                )}

                {selectedComp.type === 'switch' && (
                  <button
                    type="button"
                    onClick={() => handleToggleSwitch(selectedComp.id)}
                    className={`w-full px-3 py-2 rounded-2xl border font-sans text-[14px] font-medium cursor-pointer transition-colors ${
                      selectedComp.params.closed !== false
                        ? 'bg-[#DCFCE7] border-[#86EFAC] text-[#166534]'
                        : 'bg-[#FEE2E2] border-[#FCA5A5] text-[#991B1B]'
                    }`}
                  >
                    Switch State: {selectedComp.params.closed !== false ? 'Closed (Conducting)' : 'Open (Disconnected)'}
                  </button>
                )}

                {selectedComp.type === 'diode' && (
                  <div className="space-y-2">
                    <div>
                      <label className="font-sans text-[14px] font-medium text-[#475569] block mb-1">
                        Forward Drop Vf (V)
                      </label>
                      <input
                        type="number"
                        step="0.05"
                        min="0"
                        max="5"
                        value={selectedComp.params.forwardVoltage}
                        onChange={(e) =>
                          handleUpdateCompParam(selectedComp.id, 'forwardVoltage', parseFloat(e.target.value) || 0.7)
                        }
                        className="w-full px-2.5 py-1.5 rounded-xl bg-[#FFFFFF] border border-[#CBD5E1] text-[14px] font-mono font-medium text-[#0F172A] focus:outline-none focus:border-[#7C3AED]"
                      />
                    </div>
                    <div>
                      <label className="font-sans text-[14px] font-medium text-[#475569] block mb-1">
                        Bulk On-Resistance (Ω)
                      </label>
                      <input
                        type="number"
                        step="0.5"
                        min="0.05"
                        value={selectedComp.params.onResistance}
                        onChange={(e) =>
                          handleUpdateCompParam(selectedComp.id, 'onResistance', parseFloat(e.target.value) || 1)
                        }
                        className="w-full px-2.5 py-1.5 rounded-xl bg-[#FFFFFF] border border-[#CBD5E1] text-[14px] font-mono font-medium text-[#0F172A] focus:outline-none focus:border-[#7C3AED]"
                      />
                    </div>
                  </div>
                )}

                {selectedComp.type === 'npn_bjt' && (
                  <div className="space-y-2">
                    <div>
                      <label className="font-sans text-[14px] font-medium text-[#475569] block mb-1">
                        Forward Gain (β / hFE)
                      </label>
                      <input
                        type="number"
                        step="10"
                        min="5"
                        max="500"
                        value={selectedComp.params.beta}
                        onChange={(e) =>
                          handleUpdateCompParam(selectedComp.id, 'beta', parseFloat(e.target.value) || 100)
                        }
                        className="w-full px-2.5 py-1.5 rounded-xl bg-[#FFFFFF] border border-[#CBD5E1] text-[14px] font-mono font-medium text-[#0F172A] focus:outline-none focus:border-[#7C3AED]"
                      />
                    </div>
                    <div>
                      <label className="font-sans text-[14px] font-medium text-[#475569] block mb-1">
                        V_BE(on) Threshold (V)
                      </label>
                      <input
                        type="number"
                        step="0.05"
                        min="0.1"
                        max="2"
                        value={selectedComp.params.vbeOn}
                        onChange={(e) =>
                          handleUpdateCompParam(selectedComp.id, 'vbeOn', parseFloat(e.target.value) || 0.7)
                        }
                        className="w-full px-2.5 py-1.5 rounded-xl bg-[#FFFFFF] border border-[#CBD5E1] text-[14px] font-mono font-medium text-[#0F172A] focus:outline-none focus:border-[#7C3AED]"
                      />
                    </div>
                  </div>
                )}

                {selectedComp.type === 'opamp' && (
                  <div className="space-y-2">
                    <div>
                      <label className="font-sans text-[14px] font-medium text-[#475569] block mb-1">
                        Open-Loop Gain (A_OL)
                      </label>
                      <input
                        type="number"
                        step="10000"
                        min="100"
                        value={selectedComp.params.openLoopGain}
                        onChange={(e) =>
                          handleUpdateCompParam(selectedComp.id, 'openLoopGain', parseFloat(e.target.value) || 100000)
                        }
                        className="w-full px-2.5 py-1.5 rounded-xl bg-[#FFFFFF] border border-[#CBD5E1] text-[14px] font-mono font-medium text-[#0F172A] focus:outline-none focus:border-[#7C3AED]"
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="font-sans text-[14px] font-medium text-[#475569] block mb-1">
                          +V_sat (V)
                        </label>
                        <input
                          type="number"
                          step="1"
                          value={selectedComp.params.vSatPos}
                          onChange={(e) =>
                            handleUpdateCompParam(selectedComp.id, 'vSatPos', parseFloat(e.target.value) || 15)
                          }
                          className="w-full px-2 py-1 rounded-xl bg-[#FFFFFF] border border-[#CBD5E1] text-[14px] font-mono font-medium text-[#0F172A] focus:outline-none focus:border-[#7C3AED]"
                        />
                      </div>
                      <div>
                        <label className="font-sans text-[14px] font-medium text-[#475569] block mb-1">
                          −V_sat (V)
                        </label>
                        <input
                          type="number"
                          step="1"
                          value={selectedComp.params.vSatNeg}
                          onChange={(e) =>
                            handleUpdateCompParam(selectedComp.id, 'vSatNeg', parseFloat(e.target.value) || -15)
                          }
                          className="w-full px-2 py-1 rounded-xl bg-[#FFFFFF] border border-[#CBD5E1] text-[14px] font-mono font-medium text-[#0F172A] focus:outline-none focus:border-[#7C3AED]"
                        />
                      </div>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Analysis Method Selector Card */}
          <div className="glass-panel rounded-2xl p-4 space-y-3 text-[#0F172A]">
            <div className="flex items-center justify-between border-b border-[#CBD5E1] pb-2">
              <div className="flex items-center gap-1.5">
                <Zap className="w-4 h-4 text-[#7C3AED]" />
                <h3 className="font-title text-[17px] font-semibold leading-[1.25] text-[#334155]">
                  Analysis Method
                </h3>
              </div>
              <label className="inline-flex items-center gap-1.5 font-sans text-[14px] font-medium text-[#475569] cursor-pointer">
                <input
                  type="checkbox"
                  checked={autoAnalyze}
                  onChange={(e) => setAutoAnalyze(e.target.checked)}
                  className="accent-[#7C3AED] rounded cursor-pointer"
                />
                <span>Live Auto</span>
              </label>
            </div>

            <div className="grid grid-cols-2 gap-1.5">
              {methodButtons.map((m) => {
                const cap = capabilities.availableMethods[m.id];
                const enabled = Boolean(cap?.enabled);
                const active = analysisMethod === m.id && enabled;
                return (
                  <button
                    key={m.id}
                    type="button"
                    disabled={!enabled}
                    onClick={() => setAnalysisMethod(m.id)}
                    title={cap?.reason || m.label}
                    className={`px-2.5 py-2 rounded-xl border font-sans text-[14px] font-medium transition-colors text-center ${
                      !enabled
                        ? 'bg-[#F1F5F9] border-[#CBD5E1] text-[#475569] opacity-65 cursor-not-allowed'
                        : active
                        ? 'bg-[#7C3AED] border-[#7C3AED] text-[#FFFFFF] cursor-pointer'
                        : 'bg-[#FFFFFF] hover:bg-[#F1F5F9] border-[#CBD5E1] text-[#0F172A] cursor-pointer'
                    }`}
                  >
                    {m.label}
                  </button>
                );
              })}
            </div>

            {analysisMethod === 'dc' && capabilities.availableMethods.dc.enabled && (
              <div className="space-y-1">
                <label className="font-sans text-[14px] font-medium text-[#475569] block">
                  DC Derivation Focus
                </label>
                <select
                  value={dcSubMethod}
                  onChange={(e) => setDcSubMethod(e.target.value)}
                  className="w-full px-2.5 py-1.5 rounded-xl bg-[#FFFFFF] border border-[#CBD5E1] font-sans text-[14px] font-medium text-[#0F172A] cursor-pointer focus:outline-none focus:border-[#7C3AED]"
                >
                  <option value="auto" className="bg-[#FFFFFF] text-[#0F172A]">Auto (Node Voltage MNA + All Checks)</option>
                  <option value="ohms" className="bg-[#FFFFFF] text-[#0F172A]">Ohm&apos;s Law &amp; Equivalent Resistance Req</option>
                  <option value="mesh" className="bg-[#FFFFFF] text-[#0F172A]">Mesh Current &amp; Loop Equations</option>
                  <option value="kcl_kvl" className="bg-[#FFFFFF] text-[#0F172A]">KCL &amp; KVL Verification</option>
                </select>
              </div>
            )}

            {analysisMethod === 'transient' && capabilities.availableMethods.transient.enabled && (
              <div className="grid grid-cols-2 gap-1 bg-[#F1F5F9] p-1 rounded-xl border border-[#CBD5E1]">
                <button
                  type="button"
                  onClick={() => setTransientMode('charge')}
                  className={`py-1 rounded-lg font-sans text-[14px] font-medium cursor-pointer ${
                    transientMode === 'charge' ? 'bg-[#7C3AED] text-[#FFFFFF]' : 'text-[#475569] hover:text-[#0F172A]'
                  }`}
                >
                  Charging
                </button>
                <button
                  type="button"
                  onClick={() => setTransientMode('discharge')}
                  className={`py-1 rounded-lg font-sans text-[14px] font-medium cursor-pointer ${
                    transientMode === 'discharge' ? 'bg-[#7C3AED] text-[#FFFFFF]' : 'text-[#475569] hover:text-[#0F172A]'
                  }`}
                >
                  Discharging
                </button>
              </div>
            )}

            {/* Before vs After Snapshot Button */}
            <div className="pt-2 border-t border-[#CBD5E1] flex items-center gap-2">
              <button
                type="button"
                disabled={!activeAnalysisResult?.ok}
                onClick={() => setBaselineResult(activeAnalysisResult)}
                className="flex-1 inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-[#FFFFFF] hover:bg-[#F1F5F9] border border-[#CBD5E1] font-sans text-[14px] font-medium text-[#0F172A] disabled:opacity-40 cursor-pointer"
                title="Save current solved values as Before snapshot, then modify R/C/L/V to compare"
              >
                <GitCompareArrows className="w-3.5 h-3.5 text-[#7C3AED]" />
                <span>{baselineResult ? 'Update Before Baseline' : 'Lock Before Baseline'}</span>
              </button>
            </div>

            {activeAnalysisResult?.ok && activeAnalysisResult.summaryMetrics?.[0] && (
              <div className="glass-row rounded-2xl px-3 py-2 flex items-center justify-between text-[14px]">
                <span className="font-sans font-medium text-[#475569] flex items-center gap-1">
                  <Sparkles className="w-3.5 h-3.5 text-[#7C3AED]" />
                  {activeAnalysisResult.summaryMetrics[0].label}
                </span>
                <span className="font-mono font-medium text-[#7C3AED] tabular-nums">
                  {activeAnalysisResult.summaryMetrics[0].value}
                </span>
              </div>
            )}
          </div>
        </aside>
      </div>

      {/* D. Lower Collapsible Panel: 8-Step Solution, Values Table & Plots */}
      <CircuitStepSolution
        analysisResult={activeAnalysisResult}
        comparisonDiffs={comparisonDiffs}
        hasBaseline={Boolean(baselineResult)}
        onClearBaseline={() => setBaselineResult(null)}
      />
    </div>
  );
}
