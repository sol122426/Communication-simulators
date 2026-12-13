import React, { useState, useMemo } from 'react';
import katex from 'katex';
import { RotateCcw, GitCompareArrows, Cpu, Wrench } from 'lucide-react';
import {
  TOPIC_CIRCUIT_CONFIGS,
  computeTopicCircuit,
} from '../../modules/CircuitAnalysis/topicCircuitEngine.js';
import { formatSI } from '../../modules/CircuitAnalysis/circuitTypes.js';
import TopicCircuitSchematic from '../../modules/CircuitAnalysis/TopicCircuitSchematic.jsx';
import CircuitAnalysisWorkspace from '../../modules/CircuitAnalysis/CircuitAnalysisWorkspace.jsx';
import ChartBox from './ChartBox.jsx';

function KatexFormula({ tex }) {
  const html = useMemo(() => {
    try {
      return katex.renderToString(String(tex || ''), { throwOnError: false, displayMode: false });
    } catch {
      return String(tex || '');
    }
  }, [tex]);
  return (
    <span
      className="inline-block overflow-x-auto max-w-full align-middle"
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
}

function TopicCircuitChart({ plot }) {
  if (!plot) return null;

  if (plot.kind === 'phasor_and_wave') {
    const maxMag = Math.max(1e-3, ...plot.phasors.map((p) => Math.hypot(p.re, p.im)));
    const pts = plot.points || [];
    const xMin = pts[0]?.x ?? 0;
    const xMax = pts[pts.length - 1]?.x ?? 1;
    const y1Max = Math.max(1e-3, ...pts.map((p) => Math.abs(p.y1)));
    const y2Max = Math.max(1e-6, ...pts.map((p) => Math.abs(p.y2)));

    return (
      <div className="grid grid-cols-1 min-[900px]:grid-cols-[48%_48%] min-[900px]:justify-between gap-6">
        <ChartBox
          title="Euler Complex Phasor Diagram"
          accentColor="#7C3AED"
          exportName="topic-circuit-phasors.png"
          minHeightClass="min-h-[195px] min-[900px]:h-[34vh]"
        >
          <svg viewBox="0 -24 380 244" className="w-full h-full block select-none bg-[#FFFFFF]">
            <circle cx="130" cy="110" r="76" fill="none" stroke="#E2E8F0" strokeDasharray="4 3" />
            <line x1="40" y1="110" x2="220" y2="110" stroke="#CBD5E1" />
            <line x1="130" y1="20" x2="130" y2="200" stroke="#CBD5E1" />
            {plot.phasors.map((ph, idx) => {
              const sc = 70 / maxMag;
              const x2 = 130 + ph.re * sc;
              const y2 = 110 - ph.im * sc;
              const mag = Math.hypot(ph.re, ph.im);
              const deg = (Math.atan2(ph.im, ph.re) * 180) / Math.PI;
              return (
                <g key={ph.label}>
                  <line x1="130" y1="110" x2={x2} y2={y2} stroke={ph.color} strokeWidth="2.3" strokeLinecap="round" />
                  <circle cx={x2} cy={y2} r="3.5" fill={ph.color} />
                  <text x="232" y={48 + idx * 28} fontSize="13" fontWeight="500" fill={ph.color} className="font-mono tabular-nums">
                    {`${ph.label}: ${mag.toFixed(1)}V ∠${deg.toFixed(0)}°`}
                  </text>
                </g>
              );
            })}
          </svg>
        </ChartBox>

        <ChartBox
          title="Time-Domain Voltage & Current"
          accentColor="#2563EB"
          exportName="topic-circuit-ac-wave.png"
          minHeightClass="min-h-[195px] min-[900px]:h-[34vh]"
        >
          <svg viewBox="0 0 420 220" className="w-full h-full block select-none bg-[#FFFFFF]">
            <rect x="44" y="20" width="360" height="168" fill="#FFFFFF" stroke="#E2E8F0" />
            <line x1="44" y1="104" x2="404" y2="104" stroke="#CBD5E1" />
            <path
              d={pts
                .map((p, i) => {
                  const x = 44 + ((p.x - xMin) / Math.max(1e-6, xMax - xMin)) * 360;
                  const y = 104 - (p.y1 / y1Max) * 72;
                  return `${i === 0 ? 'M' : 'L'} ${x.toFixed(1)} ${y.toFixed(1)}`;
                })
                .join(' ')}
              fill="none"
              stroke="#EA580C"
              strokeWidth="2.2"
            />
            <path
              d={pts
                .map((p, i) => {
                  const x = 44 + ((p.x - xMin) / Math.max(1e-6, xMax - xMin)) * 360;
                  const y = 104 - (p.y2 / y2Max) * 62;
                  return `${i === 0 ? 'M' : 'L'} ${x.toFixed(1)} ${y.toFixed(1)}`;
                })
                .join(' ')}
              fill="none"
              stroke="#2563EB"
              strokeWidth="2"
              strokeDasharray="5 3"
            />
            <text x="224" y="210" fontSize="13" fontWeight="500" textAnchor="middle" fill="#334155" className="font-sans">
              Solid: Vs(t) · Dashed: Current I(t)
            </text>
          </svg>
        </ChartBox>
      </div>
    );
  }

  const pts = plot.points || [];
  const xMin = pts[0]?.x ?? 0;
  const xMax = pts[pts.length - 1]?.x ?? 1;
  const allY = plot.singleCurve
    ? pts.map((p) => p.y1)
    : pts.flatMap((p) => [p.y1, p.y2]);
  const yMin = Math.min(0, ...allY);
  const yMax = Math.max(0.1, ...allY);
  const span = Math.max(1e-6, yMax - yMin) * 1.12;
  const padY = yMin - 0.05 * span;

  const mapX = (x) => 56 + ((x - xMin) / Math.max(1e-9, xMax - xMin)) * 446;
  const mapY = (y) => 22 + 172 - ((y - padY) / span) * 172;

  const path1 = pts.map((p, i) => `${i === 0 ? 'M' : 'L'} ${mapX(p.x).toFixed(1)} ${mapY(p.y1).toFixed(1)}`).join(' ');
  const path2 = plot.singleCurve
    ? ''
    : pts.map((p, i) => `${i === 0 ? 'M' : 'L'} ${mapX(p.x).toFixed(1)} ${mapY(p.y2).toFixed(1)}`).join(' ');

  return (
    <div className="w-full">
      <ChartBox
        title={plot.title}
        minHeightClass="h-[245px] sm:h-[265px] lg:h-[285px]"
        legend={
          <div className="flex items-center gap-4 text-[12px]">
            <span className="inline-flex items-center gap-1.5 font-mono text-[#334155]">
              <span
                className="w-3.5 h-[2.5px] inline-block rounded-full"
                style={{ backgroundColor: plot.singleCurve ? '#0D9488' : '#7C3AED' }}
              />
              {plot.label1}
            </span>
            {!plot.singleCurve && plot.label2 && (
              <span className="inline-flex items-center gap-1.5 font-mono text-[#334155]">
                <span className="w-3.5 h-[2.5px] bg-[#0D9488] inline-block rounded-full" />
                {plot.label2}
              </span>
            )}
          </div>
        }
      >
        <svg viewBox="0 0 520 230" className="w-full h-full block select-none">
          <line x1="56" y1="22" x2="56" y2="194" stroke="#64748B" strokeWidth="1.5" />
          <line x1="56" y1="194" x2="502" y2="194" stroke="#64748B" strokeWidth="1.5" />
          {[0.25, 0.5, 0.75].map((f) => (
            <line key={f} x1="56" y1={22 + 172 * f} x2="502" y2={22 + 172 * f} stroke="#E2E8F0" strokeWidth="1" />
          ))}
          {mapY(0) >= 22 && mapY(0) <= 194 && (
            <line x1="56" y1={mapY(0)} x2="502" y2={mapY(0)} stroke="#CBD5E1" strokeDasharray="4 3" />
          )}
          <path
            d={path1}
            fill="none"
            stroke={plot.singleCurve ? '#0D9488' : '#7C3AED'}
            strokeWidth={plot.singleCurve ? '2.5' : '2.1'}
            strokeDasharray={plot.singleCurve ? undefined : '5 3'}
            strokeLinecap="round"
          />
          {!plot.singleCurve && path2 && (
            <path d={path2} fill="none" stroke="#0D9488" strokeWidth="2.5" strokeLinecap="round" />
          )}
          <text x="50" y="34" fontSize="12" fontWeight="500" textAnchor="end" fill="#475569" className="font-mono tabular-nums">
            {yMax.toFixed(2)}
          </text>
          <text x="50" y="194" fontSize="12" fontWeight="500" textAnchor="end" fill="#475569" className="font-mono tabular-nums">
            {yMin.toFixed(2)}
          </text>
          <text x="279" y="218" fontSize="12" fontWeight="500" textAnchor="middle" fill="#475569" className="font-sans">
            {plot.xLabel}
          </text>
        </svg>
      </ChartBox>
    </div>
  );
}

/**
 * Per-Topic Circuit Analysis View rendered as the 4th tab inside TopicShell
 * for every module/topic (1.1 through 2.3).
 */
export default function CircuitAnalysisTab({ topicId = '1.1' }) {
  const config = TOPIC_CIRCUIT_CONFIGS[topicId] || TOPIC_CIRCUIT_CONFIGS['1.1'];
  const [subView, setSubView] = useState('topic_lab'); // 'topic_lab' | 'custom_builder'
  const [params, setParams] = useState(() => ({ ...config.defaultParams }));
  const [baselineMetrics, setBaselineMetrics] = useState(null);

  const computed = useMemo(() => computeTopicCircuit(topicId, params), [topicId, params]);

  const handleUpdate = (key, val) => {
    setParams((prev) => ({ ...prev, [key]: val }));
  };

  const handleReset = () => {
    setParams({ ...config.defaultParams });
    setBaselineMetrics(null);
  };

  const formatControlVal = (ctrl, val) => {
    if (ctrl.formatSi) return formatSI(val, ctrl.unit);
    if (ctrl.unit === 'Ω' && val >= 1000) return formatSI(val, 'Ω');
    if (ctrl.unit === 'Hz' && val >= 1000) return formatSI(val, 'Hz');
    return `${val}${ctrl.unit ? ` ${ctrl.unit}` : ''}`;
  };

  return (
    <div className="space-y-4">
      {/* Top Switcher: Topic Circuit Lab | Custom Circuit Builder */}
      <div className="bg-[#FFFFFF] border border-[#E2E8F0] rounded-2xl shadow-[0_4px_16px_rgba(15,23,42,0.05)] px-5 py-3.5 flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <h3 className="font-title text-[17px] font-semibold leading-[1.25] text-[#0F172A]">{config.title}</h3>
          <p className="font-sans text-[14px] text-[#475569] leading-[1.5] mt-0.5 max-w-3xl">{config.subtitle}</p>
        </div>

        <div className="inline-flex bg-[#F8FAFC] border border-[#E2E8F0] rounded-full p-1 shrink-0">
          <button
            type="button"
            onClick={() => setSubView('topic_lab')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full font-sans text-[14px] font-medium cursor-pointer transition-colors ${
              subView === 'topic_lab'
                ? 'bg-[#7C3AED] text-[#FFFFFF]'
                : 'text-[#334155] hover:text-[#0F172A]'
            }`}
          >
            <Cpu className="w-3.5 h-3.5" />
            <span>{config.circuitTag}</span>
          </button>
          <button
            type="button"
            onClick={() => setSubView('custom_builder')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full font-sans text-[14px] font-medium cursor-pointer transition-colors ${
              subView === 'custom_builder'
                ? 'bg-[#7C3AED] text-[#FFFFFF]'
                : 'text-[#334155] hover:text-[#0F172A]'
            }`}
          >
            <Wrench className="w-3.5 h-3.5" />
            <span>Custom Schematic Builder</span>
          </button>
        </div>
      </div>

      {subView === 'custom_builder' ? (
        <CircuitAnalysisWorkspace initialStarterId={config.starterId} embedded />
      ) : (
        <div className="space-y-4">
          {/* Top Workspace: Schematic + Adjustable Parameters */}
          <div className="flex flex-col lg:flex-row items-start gap-4">
            {/* Left/Center: Schematic + Metrics + Chart */}
            <div className="flex-1 min-w-0 w-full space-y-4 sim-scroll-pane max-h-[70vh] lg:max-h-[calc(100vh-152px)] overflow-y-auto pr-1.5">
              <div className="glass-panel rounded-2xl p-4 space-y-3 text-[#0F172A]">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-title text-[17px] font-semibold leading-[1.25] text-[#334155]">
                    Live Circuit Schematic ({config.circuitTag})
                  </span>
                  <span className="text-[14px] font-sans text-[#64748B]">
                    Adjust values on the right to update circuit &amp; equations
                  </span>
                </div>
                <div className="plot-stage-light overflow-hidden">
                  <TopicCircuitSchematic topicId={topicId} params={params} />
                </div>

                {/* 4 Live Calculated Metrics */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                  {computed.metrics.map((m, idx) => {
                    const prev = baselineMetrics?.[idx];
                    return (
                      <div key={m.label} className="glass-row rounded-2xl px-3 py-2">
                        <div className="font-sans text-[14px] font-medium text-[#475569]">{m.label}</div>
                        <div className="text-[14px] font-mono font-medium text-[#7C3AED] tabular-nums mt-0.5">
                          {m.value}
                        </div>
                        {prev && prev.value !== m.value && (
                          <div className="text-[13px] font-mono font-medium text-[#475569]">
                            Before: {prev.value}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>

              <TopicCircuitChart plot={computed.plot} />
            </div>

            {/* Right: Adjustable Circuit Parameters */}
            <aside className="w-full lg:w-76 xl:w-80 shrink-0 glass-panel rounded-2xl p-4 space-y-3 text-[#0F172A] sim-scroll-pane max-h-[70vh] lg:max-h-[calc(100vh-152px)] overflow-y-auto">
              <div className="flex items-center justify-between border-b border-[#E2E8F0] pb-2.5">
                <h4 className="font-title text-[17px] font-semibold leading-[1.25] text-[#334155]">
                  Adjust Circuit Values
                </h4>
                <button
                  type="button"
                  onClick={handleReset}
                  className="inline-flex items-center gap-1 font-sans text-[14px] font-medium text-[#7C3AED] hover:text-[#6D28D9] cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Reset</span>
                </button>
              </div>

              <div className="space-y-3">
                {config.controls.map((ctrl) => {
                  const val = params[ctrl.key];
                  if (ctrl.type === 'select') {
                    return (
                      <div key={ctrl.key} className="space-y-1">
                        <label className="font-sans text-[14px] font-medium text-[#475569] block">{ctrl.label}</label>
                        <select
                          value={val}
                          onChange={(e) => handleUpdate(ctrl.key, e.target.value)}
                          className="w-full px-3 py-1.5 rounded-xl bg-[#FFFFFF] border border-[#CBD5E1] font-sans text-[14px] font-normal text-[#0F172A] cursor-pointer focus:outline-none focus:border-[#7C3AED]"
                        >
                          {ctrl.options.map((opt) => (
                            <option key={opt.value} value={opt.value}>
                              {opt.label}
                            </option>
                          ))}
                        </select>
                      </div>
                    );
                  }
                  return (
                    <div key={ctrl.key} className="space-y-1">
                      <div className="flex justify-between items-center gap-2">
                        <span className="font-sans text-[14px] font-medium text-[#475569]">{ctrl.label}</span>
                        <span className="font-mono text-[14px] font-medium text-[#7C3AED] tabular-nums shrink-0">
                          {formatControlVal(ctrl, val)}
                        </span>
                      </div>
                      <div className="flex items-center gap-2">
                        <input
                          type="range"
                          min={ctrl.min}
                          max={ctrl.max}
                          step={ctrl.step}
                          value={val}
                          onChange={(e) => handleUpdate(ctrl.key, parseFloat(e.target.value))}
                          className="flex-1"
                        />
                        <input
                          type="number"
                          min={ctrl.min}
                          max={ctrl.max}
                          step={ctrl.step}
                          value={Number(val.toPrecision(4))}
                          onChange={(e) => {
                            const num = parseFloat(e.target.value);
                            if (!Number.isNaN(num)) {
                              handleUpdate(ctrl.key, Math.max(ctrl.min, Math.min(ctrl.max, num)));
                            }
                          }}
                          aria-label={ctrl.label}
                          className="w-20 px-2 py-1 rounded-xl bg-[#FFFFFF] border border-[#CBD5E1] text-[14px] font-mono font-medium text-[#0F172A] text-right focus:outline-none focus:border-[#7C3AED]"
                        />
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="pt-2 border-t border-[#E2E8F0] flex gap-2">
                <button
                  type="button"
                  onClick={() => setBaselineMetrics(computed.metrics)}
                  className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-full bg-[#FFFFFF] hover:bg-[#F1F5F9] border border-[#CBD5E1] font-sans text-[14px] font-medium text-[#0F172A] cursor-pointer transition-colors"
                >
                  <GitCompareArrows className="w-3.5 h-3.5 text-[#7C3AED]" />
                  <span>{baselineMetrics ? 'Update Before Baseline' : 'Lock Before Baseline'}</span>
                </button>
              </div>
            </aside>
          </div>

          {/* Step-by-Step Mathematical Derivation & Equations */}
          <div className="glass-panel rounded-2xl p-4 sm:p-5 space-y-3 text-[#0F172A]">
            <h4 className="font-title text-[17px] font-semibold leading-[1.25] text-[#334155]">
              Circuit Equations &amp; Step-by-Step Derivation
            </h4>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
              {(computed.equations || []).map((eq, i) => (
                <div key={i} className="glass-row rounded-2xl px-3.5 py-2.5 space-y-1">
                  {eq.label && (
                    <div className="font-sans text-[14px] font-medium text-[#475569]">
                      {eq.label}
                    </div>
                  )}
                  <div className="text-[14px] text-[#0F172A]">
                    <KatexFormula tex={eq.tex} />
                  </div>
                </div>
              ))}
            </div>

            <div className="space-y-1.5 font-sans text-[14px] text-[#334155]">
              {(computed.steps || []).map((st, idx) => (
                <p key={idx} className="leading-[1.5]">
                  {st}
                </p>
              ))}
            </div>

            {Array.isArray(computed.harmonicsTable) && computed.harmonicsTable.length > 0 && (
              <div className="overflow-x-auto pt-1 rounded-2xl border border-[#CBD5E1] bg-[#FFFFFF]">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-[#F1F5F9] border-b border-[#E2E8F0] font-sans text-[14px] font-medium text-[#475569]">
                      <th className="py-2 px-3">Harmonic (n)</th>
                      <th className="py-2 px-3">Freq (n·f₀)</th>
                      <th className="py-2 px-3">Input c_n</th>
                      <th className="py-2 px-3">Circuit |H(nf₀)|</th>
                      <th className="py-2 px-3">Phase Shift</th>
                      <th className="py-2 px-3">Output c_n^out</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E2E8F0] font-mono text-[14px] font-medium tabular-nums text-[#334155]">
                    {computed.harmonicsTable.map((h) => (
                      <tr key={h.n}>
                        <td className="py-2 px-3 text-[#0F172A]">n = {h.n}</td>
                        <td className="py-2 px-3">{formatSI(h.freq, 'Hz')}</td>
                        <td className="py-2 px-3">{h.cin.toFixed(3)} V</td>
                        <td className="py-2 px-3 text-[#7C3AED]">{(h.magH * 100).toFixed(1)}%</td>
                        <td className="py-2 px-3">{h.phaseDeg.toFixed(1)}°</td>
                        <td className="py-2 px-3 text-[#0F172A]">{h.cout.toFixed(3)} V</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
