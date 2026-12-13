import React, { useState } from 'react';
import { ChevronDown, ChevronRight } from 'lucide-react';

/**
 * Compact bottom section combining Mathematical Representation & Concise Explanation
 * in the frosted-glass aesthetic with white Unbounded/Inter type and lime details trigger.
 */
export default function ExplanationSection({
  formulaTitle = 'Mathematical Representation',
  formulaContent,
  metricsText = null,
  summaryTitle = 'Quick Understanding',
  summaryText,
  detailsContent = null,
  detailsLabel = 'Detailed Explanation',
}) {
  const [showDetails, setShowDetails] = useState(false);

  return (
    <section
      aria-label={`${formulaTitle} and ${summaryTitle}`}
      className="glass-panel rounded-2xl p-5 sm:p-6 grid grid-cols-1 lg:grid-cols-12 gap-5 text-[#0F172A]"
    >
      {/* Left: Dynamic Formulas & Key Live Values */}
      <div className="lg:col-span-7 space-y-2.5 min-w-0">
        <div className="flex items-center gap-2">
          <span
            aria-hidden="true"
            className="w-2 h-2 rounded-full shrink-0 bg-[#7C3AED]"
          />
          <h3 className="font-title text-[17px] font-semibold leading-[1.25] text-[#334155]">
            {formulaTitle}
          </h3>
        </div>
        <div className="glass-row rounded-xl px-4 py-3 font-sans text-[14px] sm:text-[15px] text-[#0F172A] font-medium overflow-x-auto leading-[1.5]">
          {formulaContent}
        </div>
        {metricsText && (
          <div className="font-mono text-[14px] font-medium text-[#7C3AED] pt-0.5 tabular-nums">
            {metricsText}
          </div>
        )}
      </div>

      {/* Right: Short Explanation + Expandable Deep Dive */}
      <div className="lg:col-span-5 lg:pl-5 lg:border-l border-[#E2E8F0] space-y-2.5 min-w-0">
        <div className="flex items-center justify-between gap-2">
          <h3 className="font-title text-[17px] font-semibold leading-[1.25] text-[#334155]">
            {summaryTitle}
          </h3>
          {detailsContent && (
            <button
              type="button"
              onClick={() => setShowDetails((p) => !p)}
              aria-expanded={showDetails}
              className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-[#7C3AED] hover:bg-[#6D28D9] font-sans text-[14px] font-medium text-[#FFFFFF] transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7C3AED]"
            >
              {showDetails ? (
                <ChevronDown className="w-3.5 h-3.5" />
              ) : (
                <ChevronRight className="w-3.5 h-3.5" />
              )}
              <span>{showDetails ? 'Hide Details' : detailsLabel}</span>
            </button>
          )}
        </div>

        <p className="font-sans text-[14px] text-[#334155] font-normal leading-[1.5]">{summaryText}</p>

        {showDetails && detailsContent && (
          <div className="pt-2.5 border-t border-[#E2E8F0] font-sans text-[14px] text-[#334155] font-normal leading-[1.5] space-y-1.5">
            {detailsContent}
          </div>
        )}
      </div>
    </section>
  );
}
