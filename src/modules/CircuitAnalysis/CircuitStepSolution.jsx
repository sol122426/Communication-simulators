import React, { useState, useMemo } from 'react';
import katex from 'katex';
import { ChevronDown, ChevronUp, GitCompareArrows, CheckCircle2, AlertTriangle } from 'lucide-react';
import { formatSI } from './circuitTypes.js';
import CircuitPlots from './CircuitPlots.jsx';

function KatexFormula({ tex }) {
  const html = useMemo(() => {
    try {
      return katex.renderToString(String(tex || ''), { throwOnError: false, displayMode: false });
    } catch {
      return String(tex || '');
    }
  }, [tex]);
  return <span className="inline-block overflow-x-auto max-w-full align-middle" dangerouslySetInnerHTML={{ __html: html }} />;
}

/**
 * Collapsible Lower Results Panel:
 *  - Summary Metric Cards
 *  - Before vs After Parameter Diff Comparison
 *  - Component Voltage/Current/Power Table
 *  - 8-Part Pedagogical Step-by-Step Solution with KaTeX
 *  - Graphical Plots (V(t), I(t), Bode, Phasor, Transfer Curve)
 */
export default function CircuitStepSolution({
  analysisResult,
  comparisonDiffs,
  hasBaseline,
  onClearBaseline,
}) {
  const [isPanelCollapsed, setIsPanelCollapsed] = useState(false);
  const [activeResultsTab, setActiveResultsTab] = useState('steps'); // 'steps' | 'table' | 'plots'
  const [expandedSteps, setExpandedSteps] = useState(() =>
    Object.fromEntries([1, 2, 3, 4, 5, 6, 7, 8].map((n) => [n, n >= 4]))
  );

  if (!analysisResult) return null;

  if (!analysisResult.ok) {
    return (
      <div className="glass-panel bg-[#FEE2E2] border-[#FCA5A5] rounded-2xl p-4 flex items-start gap-3 text-[#991B1B]">
        <AlertTriangle className="w-5 h-5 text-[#991B1B] shrink-0 mt-0.5" />
        <div className="space-y-1">
          <h3 className="font-title text-[17px] font-semibold leading-[1.25] text-[#0F172A]">Unable to Solve Circuit</h3>
          <p className="font-sans text-[14px] text-[#991B1B] leading-[1.5]">{analysisResult.error}</p>
        </div>
      </div>
    );
  }

  const toggleStep = (num) => {
    setExpandedSteps((prev) => ({ ...prev, [num]: !prev[num] }));
  };

  return (
    <section className="glass-panel rounded-2xl overflow-hidden text-[#0F172A]">
      {/* Collapsible Header Bar */}
      <div className="px-5 py-3.5 bg-[#F1F5F9] border-b border-[#CBD5E1] flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <CheckCircle2 className="w-4 h-4 text-[#16A34A] shrink-0" />
          <div className="min-w-0">
            <h3 className="font-title text-[17px] font-semibold leading-[1.25] text-[#334155]">
              Circuit Solution &amp; Engineering Derivation
            </h3>
            <p className="font-sans text-[14px] leading-[1.5] text-[#64748B]">
              Step-by-step equations, calculated values, conservation check, and waveform plots
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex bg-[#FFFFFF] border border-[#CBD5E1] rounded-full p-0.5">
            {[
              { id: 'steps', label: 'Step-by-Step (8)' },
              { id: 'table', label: 'Component Table' },
              { id: 'plots', label: 'Plots & Curves' },
            ].map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => {
                  setIsPanelCollapsed(false);
                  setActiveResultsTab(t.id);
                }}
                className={`px-3 py-1 rounded-full font-sans text-[14px] font-medium cursor-pointer transition-colors ${
                  activeResultsTab === t.id
                    ? 'bg-[#7C3AED] text-[#FFFFFF]'
                    : 'text-[#475569] hover:text-[#0F172A]'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => setIsPanelCollapsed((p) => !p)}
            aria-expanded={!isPanelCollapsed}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-[#FFFFFF] hover:bg-[#F1F5F9] border border-[#CBD5E1] font-sans text-[14px] font-medium text-[#0F172A] cursor-pointer"
          >
            {isPanelCollapsed ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronUp className="w-3.5 h-3.5" />}
            <span>{isPanelCollapsed ? 'Expand Results' : 'Collapse'}</span>
          </button>
        </div>
      </div>

      {!isPanelCollapsed && (
        <div className="p-4 sm:p-5 space-y-4">
          {/* Summary Metrics Strip */}
          {Array.isArray(analysisResult.summaryMetrics) && analysisResult.summaryMetrics.length > 0 && (
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
              {analysisResult.summaryMetrics.map((m) => (
                <div
                  key={m.label}
                  className="glass-row rounded-2xl px-3.5 py-2.5"
                >
                  <div className="font-sans text-[14px] font-medium text-[#475569]">{m.label}</div>
                  <div className="text-[14px] sm:text-base font-mono font-medium text-[#7C3AED] tabular-nums mt-0.5">
                    {m.value}
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Before vs After Comparison Table (when baseline snapshot is locked) */}
          {hasBaseline && Array.isArray(comparisonDiffs) && comparisonDiffs.length > 0 && (
            <div className="glass-row border-[#CBD5E1] rounded-2xl p-3.5 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 font-title text-[17px] font-semibold leading-[1.25] text-[#334155]">
                  <GitCompareArrows className="w-4 h-4 text-[#7C3AED]" />
                  <span>Before vs. After Parameter Comparison</span>
                </div>
                <button
                  type="button"
                  onClick={onClearBaseline}
                  className="font-sans text-[14px] font-medium text-[#475569] hover:text-[#0F172A] underline cursor-pointer"
                >
                  Clear Baseline
                </button>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-[14px]">
                  <thead>
                    <tr className="border-b border-[#CBD5E1] font-sans font-medium text-[#475569]">
                      <th className="py-1.5 px-2">Component</th>
                      <th className="py-1.5 px-2">Before V</th>
                      <th className="py-1.5 px-2">After V (ΔV)</th>
                      <th className="py-1.5 px-2">Before I</th>
                      <th className="py-1.5 px-2">After I (ΔI)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E2E8F0] font-mono tabular-nums">
                    {comparisonDiffs.map((d) => (
                      <tr key={d.id}>
                        <td className="py-1.5 px-2 font-sans font-semibold text-[#0F172A]">{d.label}</td>
                        <td className="py-1.5 px-2 text-[#475569]">{d.prevV.toFixed(3)} V</td>
                        <td className="py-1.5 px-2 text-[#0F172A]">
                          {d.curV.toFixed(3)} V{' '}
                          <span className={Math.abs(d.deltaV) < 1e-4 ? 'text-[#64748B]' : d.deltaV > 0 ? 'text-[#16A34A]' : 'text-[#B91C1C]'}>
                            ({d.deltaV >= 0 ? '+' : ''}{d.deltaV.toFixed(3)} V)
                          </span>
                        </td>
                        <td className="py-1.5 px-2 text-[#475569]">{formatSI(d.prevI, 'A')}</td>
                        <td className="py-1.5 px-2 text-[#0F172A]">
                          {formatSI(d.curI, 'A')}{' '}
                          <span className={Math.abs(d.deltaI) < 1e-7 ? 'text-[#64748B]' : d.deltaI > 0 ? 'text-[#16A34A]' : 'text-[#B91C1C]'}>
                            ({d.deltaI >= 0 ? '+' : ''}{formatSI(d.deltaI, 'A')})
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* Tab 1: 8-Step Solution */}
          {activeResultsTab === 'steps' && (
            <div className="space-y-2.5">
              {(analysisResult.steps || []).map((st) => {
                const isOpen = Boolean(expandedSteps[st.number]);
                return (
                  <div key={st.number} className="glass-row rounded-2xl overflow-hidden">
                    <button
                      type="button"
                      onClick={() => toggleStep(st.number)}
                      aria-expanded={isOpen}
                      className="w-full px-4 py-3 flex items-center justify-between gap-3 text-left hover:bg-[#F1F5F9] transition-colors cursor-pointer"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span className="text-[14px] font-mono font-medium text-[#7C3AED] tabular-nums shrink-0">
                          {String(st.number).padStart(2, '0')}.
                        </span>
                        <span className="font-title text-[17px] font-semibold leading-[1.25] text-[#334155]">
                          {st.title}
                        </span>
                      </div>
                      <ChevronDown
                        className={`w-4 h-4 text-[#475569] shrink-0 transition-transform ${
                          isOpen ? 'rotate-180 text-[#7C3AED]' : ''
                        }`}
                      />
                    </button>

                    {isOpen && (
                      <div className="px-4 pb-3.5 pt-2.5 border-t border-[#E2E8F0] space-y-2.5 font-sans text-[14px] leading-[1.5] text-[#0F172A]">
                        {st.summary && <p className="leading-[1.5]">{st.summary}</p>}

                        {Array.isArray(st.equations) &&
                          st.equations.map((eq, i) => (
                            <div
                              key={i}
                              className="bg-[#F8FAFC] border border-[#CBD5E1] rounded-xl px-3 py-2 space-y-0.5"
                            >
                              {eq.label && (
                                <div className="font-sans text-[14px] font-medium text-[#475569]">
                                  {eq.label}
                                </div>
                              )}
                              <div className="text-[#0F172A]">
                                <KatexFormula tex={eq.tex} />
                              </div>
                            </div>
                          ))}

                        {Array.isArray(st.bullets) && st.bullets.length > 0 && (
                          <ul className="list-disc pl-5 space-y-1 font-sans text-[14px] leading-[1.5] text-[#334155]">
                            {st.bullets.map((b, i) => (
                              <li key={i}>{b}</li>
                            ))}
                          </ul>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}

              {/* Also show plots cleanly right beneath Step 8 when in AC or Transient or OpAmp */}
              {analysisResult.method !== 'dc' && (
                <div className="pt-2">
                  <CircuitPlots analysisResult={analysisResult} />
                </div>
              )}
            </div>
          )}

          {/* Tab 2: Calculated Component Table */}
          {activeResultsTab === 'table' && (
            <div className="space-y-4">
              {Array.isArray(analysisResult.nodeList) && analysisResult.nodeList.length > 0 && (
                <div className="flex flex-wrap gap-2">
                  <span className="px-3 py-1 rounded-full bg-[#FFFFFF] border border-[#CBD5E1] text-[14px] font-mono font-medium text-[#0F172A] tabular-nums">
                    Node 0 (GND) = 0.000 V
                  </span>
                  {analysisResult.nodeList.map((n) => (
                    <span
                      key={n.nodeId}
                      className="px-3 py-1 rounded-full bg-[#FFFFFF] border border-[#CBD5E1] text-[14px] font-mono font-medium text-[#7C3AED] tabular-nums"
                    >
                      {`Node ${n.nodeId} = ${n.voltage.toFixed(3)} V${
                        typeof n.deg === 'number' ? ` ∠ ${n.deg.toFixed(1)}°` : ''
                      }`}
                    </span>
                  ))}
                </div>
              )}

              <div className="overflow-x-auto border border-[#CBD5E1] rounded-2xl bg-[#FFFFFF]">
                <table className="w-full text-left border-collapse text-[14px]">
                  <thead>
                    <tr className="bg-[#F1F5F9] border-b border-[#CBD5E1] font-sans font-medium text-[#334155]">
                      <th className="py-2.5 px-3 font-medium">Component</th>
                      <th className="py-2.5 px-3 font-medium">Type</th>
                      <th className="py-2.5 px-3 font-medium">Value</th>
                      <th className="py-2.5 px-3 font-medium">Voltage (V)</th>
                      <th className="py-2.5 px-3 font-medium">Current (I)</th>
                      <th className="py-2.5 px-3 font-medium">Power (P)</th>
                      <th className="py-2.5 px-3 font-medium">State / Notes</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E2E8F0] font-mono tabular-nums text-[#334155]">
                    {(analysisResult.componentResults || []).map((row) => (
                      <tr key={row.id} className="hover:bg-[#F8FAFC] transition-colors">
                        <td className="py-2 px-3 font-sans font-semibold text-[#0F172A]">{row.label}</td>
                        <td className="py-2 px-3 font-sans">{row.type}</td>
                        <td className="py-2 px-3">{row.valueText}</td>
                        <td className="py-2 px-3 text-[#0F172A]">
                          {`${row.voltage.toFixed(3)} V${
                            typeof row.voltageDeg === 'number' ? ` ∠${row.voltageDeg.toFixed(1)}°` : ''
                          }`}
                        </td>
                        <td className="py-2 px-3 text-[#7C3AED] font-medium">
                          {`${formatSI(row.current, 'A')}${
                            typeof row.currentDeg === 'number' ? ` ∠${row.currentDeg.toFixed(1)}°` : ''
                          }`}
                        </td>
                        <td className="py-2 px-3">{formatSI(row.power ?? 0, 'W')}</td>
                        <td className="py-2 px-3 font-sans">{row.state}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* Tab 3: Graphical Plots */}
          {activeResultsTab === 'plots' && <CircuitPlots analysisResult={analysisResult} />}
        </div>
      )}
    </section>
  );
}
