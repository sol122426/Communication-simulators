import React, { useMemo } from 'react';
import MathView from './MathView.jsx';
import { getDiscreteConvolutionStep } from './signalMath.js';
import { ChevronLeft, ChevronRight } from 'lucide-react';

/**
 * Light-theme Convolution Step Inspector
 */
export default function ConvolutionInspector({
  isContinuous,
  selectedSample,
  onSelectSample,
  xSignal,
  hSignal,
}) {
  const varSym = isContinuous ? 't' : 'n';

  const stepData = useMemo(() => {
    if (isContinuous) return null;
    return getDiscreteConvolutionStep(selectedSample, xSignal, hSignal);
  }, [isContinuous, selectedSample, xSignal, hSignal]);

  const activeTerms = useMemo(() => {
    if (!stepData) return [];
    return stepData.terms.filter((t) => t.product !== 0);
  }, [stepData]);

  const currentOutputVal = stepData ? stepData.totalSum : 0;

  return (
    <div className="glass-panel rounded-3xl p-5 space-y-4 text-[#0F172A]">
      <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[#E2E8F0]">
        <div className="flex flex-wrap items-center gap-3 text-[#334155]">
          <span className="font-title text-[17px] font-semibold leading-[1.25] tracking-[-0.01em] text-[#334155]">
            {isContinuous ? 'Continuous Convolution Integral' : `Discrete Evaluation at n = ${selectedSample}`}
          </span>
          {!isContinuous && (
            <span className="font-mono text-[14px] text-[#7C3AED] font-medium tabular-nums">
              y[{selectedSample}] = {currentOutputVal.toFixed(3)}
            </span>
          )}
        </div>

        <div className="flex items-center bg-[#FFFFFF] border border-[#CBD5E1] rounded-xl px-1.5 py-1 text-[14px] font-mono text-[#0F172A]">
          <button
            type="button"
            onClick={() => selectedSample > -3 && onSelectSample(selectedSample - 1)}
            className="p-1 text-[#475569] hover:text-[#0F172A] cursor-pointer"
            aria-label="Previous sample"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <span className="px-2.5 font-medium tabular-nums">
            {varSym} = {selectedSample}
          </span>
          <button
            type="button"
            onClick={() => selectedSample < 20 && onSelectSample(selectedSample + 1)}
            className="p-1 text-[#475569] hover:text-[#0F172A] cursor-pointer"
            aria-label="Next sample"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </div>

      {!isContinuous ? (
        activeTerms.length > 0 ? (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-[14px]">
              <thead>
                <tr className="border-b border-[#CBD5E1] text-[#475569] font-sans font-medium">
                  <th className="py-2 px-3">Index k</th>
                  <th className="py-2 px-3">x[k]</th>
                  <th className="py-2 px-3">h[{selectedSample} − k]</th>
                  <th className="py-2 px-3">h Value</th>
                  <th className="py-2 px-3 text-right">Product x[k]·h[n−k]</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0] font-mono text-[14px] text-[#0F172A] tabular-nums">
                {activeTerms.map((term) => (
                  <tr key={`term-${term.k}`} className="hover:bg-[#F1F5F9]">
                    <td className="py-2 px-3 text-[#7C3AED] font-medium">k = {term.k}</td>
                    <td className="py-2 px-3">{term.xVal.toFixed(3)}</td>
                    <td className="py-2 px-3 text-[#475569]">h[{selectedSample - term.k}]</td>
                    <td className="py-2 px-3">{term.hVal.toFixed(3)}</td>
                    <td className="py-2 px-3 text-right font-medium text-[#047857]">
                      {term.product >= 0 ? '+' : ''}
                      {term.product.toFixed(3)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="py-6 text-center font-sans text-[14px] text-[#64748B]">
            No overlapping non-zero support at n = {selectedSample} (y[{selectedSample}] = 0.000).
          </div>
        )
      ) : (
        <div className="py-4 text-center space-y-2 text-[14px] text-[#0F172A]">
          <MathView math="y(t) = (x * h)(t) = \int_{-\infty}^{\infty} x(\tau)\,h(t - \tau)\,d\tau" display />
          <p className="font-sans text-[14px] text-[#475569] leading-[1.5] max-w-lg mx-auto">
            In continuous-time mode, h(t − τ) slides continuously across x(τ) and integrates numerically with step Δτ = 0.2. Switch to Discrete [n] to inspect exact term-by-term summation.
          </p>
        </div>
      )}
    </div>
  );
}
