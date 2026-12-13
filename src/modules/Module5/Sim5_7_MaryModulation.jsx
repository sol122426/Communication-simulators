// Student 7 simulation: 5.7 M-ary Modulation & Constellations
import React from 'react';
import { ArrowLeft } from 'lucide-react';
import { useWorkspaceNav } from '../../components/platform/WorkspaceNavContext.jsx';

export default function Sim5_7_MaryModulation({ onBackToModule: onBackProp }) {
  const { onBackToModule: onBackCtx } = useWorkspaceNav();
  const handleBack = onBackProp || onBackCtx;

  return (
    <div className="w-full flex-1 bg-[#F8F9FC] text-[#0F172A] py-10">
      <div className="w-full max-w-4xl mx-auto px-4 sm:px-6 space-y-6">
        {handleBack && (
          <button
            type="button"
            onClick={handleBack}
            className="landing-gradient-btn inline-flex items-center gap-2 px-5 py-2.5 rounded-full font-sans text-[14px] font-semibold cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7C3AED] focus-visible:ring-offset-2 focus-visible:ring-offset-white"
          >
            <ArrowLeft className="w-4 h-4" aria-hidden="true" />
            <span>Back to Module 5</span>
          </button>
        )}

        <section className="relative overflow-hidden bg-[#FFFFFF] border border-[#E2E8F0] rounded-2xl shadow-[0_6px_24px_rgba(15,23,42,0.05)]">
          <div className="h-[3px] w-full bg-[#4F46E5]" />
          <div className="p-8 sm:p-10 space-y-3">
            <h1 className="font-title font-bold text-[26px] sm:text-[32px] tracking-[-0.02em] text-[#0F172A] leading-[1.15]">
              M-ary Modulation &amp; Constellations
            </h1>
            <p className="font-sans text-[15px] text-[#64748B] leading-[1.6]">
              Simulation coming soon
            </p>
          </div>
        </section>
      </div>
    </div>
  );
}
