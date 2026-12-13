import React, { useState, useMemo } from 'react';
import katex from 'katex';
import { Scale, Clock, ArrowLeft, ArrowRight } from 'lucide-react';
import SystemPropertiesTesting from './SystemPropertiesTesting.jsx';

function Formula({ math, className = '' }) {
  const html = useMemo(() => {
    if (!math) return '';
    try {
      return katex.renderToString(math, {
        throwOnError: false,
        displayMode: false,
      });
    } catch {
      return math;
    }
  }, [math]);

  return <span className={className} dangerouslySetInnerHTML={{ __html: html }} />;
}

const SYSTEM_LABELS = {
  moving_average: 'Moving Average',
  exponential: 'Exponential Decay',
  gain: 'Gain',
  delay: 'Time Delay',
};

export function LiveEvaluationNotesSection({ evalTime, stepByStep, interpretation }) {
  const stepsList = [
    {
      key: 'fold',
      title: stepByStep.steps.fold.title,
      latex: stepByStep.steps.fold.latex,
      desc: stepByStep.steps.fold.desc,
    },
    {
      key: 'shift',
      title: stepByStep.steps.shift.title,
      latex: stepByStep.steps.shift.latex,
      desc: stepByStep.steps.shift.desc,
    },
    {
      key: 'multiply',
      title: stepByStep.steps.multiply.title,
      latex: stepByStep.steps.multiply.latex,
      desc: stepByStep.steps.multiply.desc,
    },
    {
      key: 'integrate',
      title: stepByStep.steps.integrate.title,
      latex: stepByStep.steps.integrate.formulaLatex,
      desc: stepByStep.steps.integrate.desc,
    },
  ];

  return (
    <div className="space-y-3 text-[#0F172A]">
      <div className="bg-[#F8FAFC] border border-[#E2E8F0] rounded-2xl px-3.5 py-2.5 font-mono text-[13px] text-[#475569] tabular-nums flex flex-wrap items-center gap-x-3 gap-y-1">
        <span>
          t = <strong className="text-[#7C3AED] font-medium">{evalTime.toFixed(1)} s</strong>
        </span>
        <span>·</span>
        <span>Regime: {stepByStep.statusText}</span>
        <span>·</span>
        <span>Bounds: {stepByStep.overlapSpanText}</span>
        <span>·</span>
        <span>
          Calc: <strong className="text-[#0F172A] font-medium">{stepByStep.finalValue.toFixed(3)}</strong>
        </span>
        <span>·</span>
        <span>
          Theory: {stepByStep.theoreticalValue.toFixed(3)} (Δ = {stepByStep.diffFromTheory.toFixed(4)})
        </span>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-2.5">
        <div className="bg-[#FFFFFF] border border-[#E5E7EB] rounded-2xl px-3.5 py-2.5 overflow-x-auto">
          <div className="font-sans text-[13px] font-semibold text-[#6D28D9] mb-1">
            Step Evaluation at t = {evalTime.toFixed(1)} s
          </div>
          <div className="text-[14px] text-[#0F172A]">
            <Formula math={stepByStep.steps.integrate.calculationLatex} />
          </div>
        </div>

        <div className="bg-[#FFFFFF] border border-[#E5E7EB] rounded-2xl px-3.5 py-2.5 overflow-x-auto">
          <div className="font-sans text-[13px] font-semibold text-[#6D28D9] mb-1">
            Closed-Form Output Formula
          </div>
          <div className="text-[14px] text-[#0F172A]">
            <Formula math={interpretation.closedFormFormulaLatex} />
          </div>
        </div>
      </div>

      <div className="bg-[#FFFFFF] border border-[#E5E7EB] rounded-2xl px-3.5 py-2.5 space-y-1">
        <div className="font-title text-[16px] font-bold text-[#0F172A]">
          Step-by-Step Interpretation
        </div>
        <p className="font-sans text-[14px] text-[#475569] leading-[1.5]">
          <span className="font-semibold text-[#0F172A]">{stepByStep.statusText}:</span>{' '}
          {interpretation.waveformExplanation}
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
        {stepsList.map((step) => (
          <div
            key={step.key}
            className="bg-[#FFFFFF] border border-[#E5E7EB] rounded-2xl p-3 space-y-1.5"
          >
            <div className="font-title text-[16px] font-bold text-[#0F172A]">
              {step.title}
            </div>
            <div className="bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl px-2.5 py-1.5 text-[14px] text-[#0F172A] overflow-x-auto">
              <Formula math={step.latex} />
            </div>
            <p className="font-sans text-[13.5px] text-[#475569] leading-[1.5]">{step.desc}</p>
          </div>
        ))}
      </div>
    </div>
  );
}

export function SystemPropertiesTestsSection({
  inputType,
  inputParams,
  systemType,
  systemParams,
  xResult,
  yResult,
}) {
  const [selectedTest, setSelectedTest] = useState(null);
  const systemLabel = SYSTEM_LABELS[systemType] || 'Active System';

  if (!selectedTest) {
    return (
      <div className="space-y-4">
        <p className="font-sans text-[14px] text-[#475569] leading-[1.5]">
          Choose a test below to verify LTI behavior on the active{' '}
          <span className="font-semibold text-[#0F172A]">{systemLabel}</span> system.
        </p>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 max-w-4xl">
          <button
            type="button"
            onClick={() => setSelectedTest('linearity')}
            className="group text-left bg-[#FFFFFF] border border-[#E5E7EB] hover:border-[#C4B5FD] rounded-2xl shadow-[0_1px_2px_rgba(15,23,42,0.03)] p-5 text-[#0F172A] transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7C3AED] flex flex-col justify-between gap-4"
          >
            <div className="space-y-2">
              <div className="w-10 h-10 rounded-xl bg-[#F5F3FF] border border-[#DDD6FE] flex items-center justify-center">
                <Scale className="w-5 h-5 text-[#7C3AED]" />
              </div>
              <div>
                <h4 className="font-title text-[17px] font-bold text-[#0F172A]">
                  Linearity Test
                </h4>
                <p className="font-sans text-[13.5px] text-[#475569] mt-1 leading-[1.5]">
                  Verify additivity and homogeneity T&#123;a·x₁(t) + b·x₂(t)&#125; = a·y₁(t) + b·y₂(t) using two independently scaled input signals.
                </p>
              </div>
            </div>
            <div className="inline-flex items-center gap-1.5 font-sans text-[13.5px] font-semibold text-[#7C3AED] group-hover:text-[#6D28D9]">
              <span>Open Linearity Test</span>
              <ArrowRight className="w-4 h-4" />
            </div>
          </button>

          <button
            type="button"
            onClick={() => setSelectedTest('time_invariance')}
            className="group text-left bg-[#FFFFFF] border border-[#E5E7EB] hover:border-[#C4B5FD] rounded-2xl shadow-[0_1px_2px_rgba(15,23,42,0.03)] p-5 text-[#0F172A] transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7C3AED] flex flex-col justify-between gap-4"
          >
            <div className="space-y-2">
              <div className="w-10 h-10 rounded-xl bg-[#F5F3FF] border border-[#DDD6FE] flex items-center justify-center">
                <Clock className="w-5 h-5 text-[#7C3AED]" />
              </div>
              <div>
                <h4 className="font-title text-[17px] font-bold text-[#0F172A]">
                  Time Invariance Test
                </h4>
                <p className="font-sans text-[13.5px] text-[#475569] mt-1 leading-[1.5]">
                  Verify shift invariance T&#123;x(t − Δt)&#125; = y(t − Δt) by comparing the shifted-input response against the shifted output.
                </p>
              </div>
            </div>
            <div className="inline-flex items-center gap-1.5 font-sans text-[13.5px] font-semibold text-[#7C3AED] group-hover:text-[#6D28D9]">
              <span>Open Time Invariance Test</span>
              <ArrowRight className="w-4 h-4" />
            </div>
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-[#E5E7EB]">
        <button
          type="button"
          onClick={() => setSelectedTest(null)}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-[#E2E8F0] bg-[#FFFFFF] hover:border-[#C4B5FD] hover:bg-[#F5F3FF] hover:text-[#6D28D9] font-sans text-[13px] font-semibold text-[#0F172A] transition-colors cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4 text-[#7C3AED]" />
          <span>Back to Test Selection</span>
        </button>

        <div className="font-sans text-[13.5px] font-semibold text-[#0F172A]">
          {selectedTest === 'linearity' ? 'Linearity Test' : 'Time Invariance Test'}
          <span className="text-[#64748B] font-normal"> · {systemLabel}</span>
        </div>
      </div>

      <SystemPropertiesTesting
        mode={selectedTest}
        inputType={inputType}
        inputParams={inputParams}
        systemType={systemType}
        systemParams={systemParams}
        xResult={xResult}
        yResult={yResult}
      />
    </div>
  );
}
