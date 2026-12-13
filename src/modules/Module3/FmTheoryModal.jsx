import React, { useMemo, useEffect } from 'react';
import katex from 'katex';
import { X, BookOpen } from 'lucide-react';

function MathTex({ tex, display = false }) {
  const html = useMemo(() => {
    try {
      return katex.renderToString(tex, { throwOnError: false, displayMode: display });
    } catch {
      return tex;
    }
  }, [tex, display]);

  return (
    <span
      className={display ? 'block overflow-x-auto py-1 text-[#0F172A]' : 'inline-block align-middle'}
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
}

/**
 * Clean Theory modal opened by the "Theory" button inside Module 3 simulations.
 */
export default function FmTheoryModal({ isOpen, onClose, mode = 'FM' }) {
  useEffect(() => {
    if (!isOpen) return undefined;
    const onKey = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-[#0F172A]/55 backdrop-blur-md flex items-center justify-center p-4 sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-label="Angle Modulation Theory"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-3xl max-h-[88vh] overflow-y-auto bg-[#FFFFFF] border border-[#E2E8F0] rounded-2xl p-5 sm:p-7 text-[#0F172A] space-y-5 shadow-[0_16px_48px_rgba(15,23,42,0.16)]"
      >
        <div className="flex items-start justify-between gap-4 border-b border-[#E2E8F0] pb-4">
          <div className="flex items-center gap-2.5">
            <span className="w-9 h-9 rounded-xl bg-[#7C3AED] flex items-center justify-center shrink-0">
              <BookOpen className="w-4.5 h-4.5 text-white" />
            </span>
            <div>
              <p className="text-[13px] font-mono font-medium text-[#7C3AED] tabular-nums">
                Module 3 · Angle Modulation Theory
              </p>
              <h3 className="font-title text-[20px] font-semibold leading-[1.25] tracking-[-0.01em] text-[#0F172A]">
                {mode === 'PM'
                  ? 'Phase Modulation (PM) & FM Relationship'
                  : 'Frequency Modulation (FM) Definition & Equations'}
              </h3>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close Theory"
            className="p-2 rounded-full bg-[#FFFFFF] hover:bg-[#F1F5F9] border border-[#CBD5E1] text-[#0F172A] cursor-pointer transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* FM or PM Definition & Main Principle */}
        <div className="bg-[#F8FAFC] border border-[#E2E8F0] rounded-2xl p-4 space-y-2">
          <h4 className="font-title text-[17px] font-semibold leading-[1.25] text-[#334155]">
            {mode === 'PM'
              ? '1. Phase Modulation (PM) Definition'
              : '1. Frequency Modulation (FM) Definition'}
          </h4>
          <p className="font-sans text-[14px] text-[#0F172A] leading-[1.5]">
            {mode === 'PM'
              ? 'Phase Modulation is an angle modulation technique in which the instantaneous phase deviation of the carrier varies directly in proportion to the message signal m(t), while amplitude remains constant.'
              : 'Frequency Modulation is a technique in which the instantaneous frequency of a carrier signal changes according to the message signal, while the carrier amplitude remains constant.'}
          </p>
          <div className="pt-1 flex items-center gap-2 font-sans text-[14px] font-semibold text-[#16A34A]">
            <span className="w-2 h-2 rounded-full bg-[#16A34A] shrink-0" />
            <span>
              {mode === 'PM'
                ? 'Main Principle: Phase shifts linearly with m(t); amplitude remains constant.'
                : 'Main Principle: Frequency varies with m(t); amplitude remains constant.'}
            </span>
          </div>
        </div>

        {/* Core Equations */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <div className="bg-[#F8FAFC] border border-[#E2E8F0] rounded-2xl p-4 space-y-1.5">
            <div className="font-title text-[17px] font-semibold leading-[1.25] text-[#334155]">
              Instantaneous Frequency
            </div>
            <MathTex
              display
              tex={
                mode === 'PM'
                  ? 'f_i(t) = f_c + \\frac{k_p}{2\\pi}\\frac{dm(t)}{dt}'
                  : 'f_i(t) = f_c + k_f\\,m(t)'
              }
            />
            <p className="font-sans text-[14px] text-[#475569] leading-[1.5]">
              {mode === 'PM' ? (
                <>
                  Instantaneous frequency follows the <strong className="text-[#0F172A]">slope</strong>{' '}
                  <MathTex tex="dm/dt" />: rising edges compress cycles and falling edges stretch cycles.
                </>
              ) : (
                <>
                  When <MathTex tex="m(t) > 0" />, <MathTex tex="f_i(t) > f_c" />. When{' '}
                  <MathTex tex="m(t) = 0" />, <MathTex tex="f_i(t) = f_c" />. When{' '}
                  <MathTex tex="m(t) < 0" />, <MathTex tex="f_i(t) < f_c" />.
                </>
              )}
            </p>
          </div>

          <div className="bg-[#F8FAFC] border border-[#E2E8F0] rounded-2xl p-4 space-y-1.5">
            <div className="font-title text-[17px] font-semibold leading-[1.25] text-[#334155]">
              {mode === 'PM' ? 'PM Signal Equation' : 'FM Signal Equation'}
            </div>
            <MathTex
              display
              tex={
                mode === 'PM'
                  ? 's_{\\text{PM}}(t) = A_c \\cos\\!\\left[2\\pi f_c t + k_p\\,m(t)\\right]'
                  : 's(t) = A_c \\cos\\!\\left[2\\pi f_c t + 2\\pi k_f \\int m(\\tau)\\,d\\tau\\right]'
              }
            />
            <p className="font-sans text-[14px] text-[#475569] leading-[1.5]">
              The message sits inside the cosine angle, so the outer amplitude stays fixed at{' '}
              <MathTex tex="A_c" />.
            </p>
          </div>
        </div>

        {/* Variable Explanations in Simple Language */}
        <div className="space-y-2.5">
          <h4 className="font-title text-[17px] font-semibold leading-[1.25] text-[#334155]">
            2. Variable Guide (Plain Language)
          </h4>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 font-sans text-[14px] leading-[1.5]">
            <div className="bg-[#F8FAFC] border border-[#E2E8F0] rounded-2xl px-3.5 py-2.5">
              <span className="font-mono font-medium text-[#7C3AED]">f_i(t)</span>
              <span className="text-[#475569]"> — Instantaneous frequency of the angle-modulated wave at time t (in Hz).</span>
            </div>
            <div className="bg-[#F8FAFC] border border-[#E2E8F0] rounded-2xl px-3.5 py-2.5">
              <span className="font-mono font-medium text-[#7C3AED]">f_c</span>
              <span className="text-[#475569]"> — Resting carrier frequency when the angle deviation is constant (in Hz).</span>
            </div>
            <div className="bg-[#F8FAFC] border border-[#E2E8F0] rounded-2xl px-3.5 py-2.5">
              <span className="font-mono font-medium text-[#7C3AED]">m(t)</span>
              <span className="text-[#475569]"> — Message (baseband) signal carrying the information to transmit.</span>
            </div>
            <div className="bg-[#F8FAFC] border border-[#E2E8F0] rounded-2xl px-3.5 py-2.5">
              <span className="font-mono font-medium text-[#7C3AED]">{mode === 'PM' ? 'k_p' : 'k_f'}</span>
              <span className="text-[#475569]">
                {mode === 'PM'
                  ? ' — Phase sensitivity (rad/V): how strongly voltage shifts carrier phase.'
                  : ' — Frequency sensitivity (Hz/V): how strongly voltage shifts frequency.'}
              </span>
            </div>
            <div className="bg-[#F8FAFC] border border-[#E2E8F0] rounded-2xl px-3.5 py-2.5">
              <span className="font-mono font-medium text-[#7C3AED]">A_c</span>
              <span className="text-[#475569]"> — Constant carrier peak amplitude (never altered by the message).</span>
            </div>
            <div className="bg-[#F8FAFC] border border-[#E2E8F0] rounded-2xl px-3.5 py-2.5">
              <span className="font-mono font-medium text-[#7C3AED]">
                {mode === 'PM' ? 'Δφ, Δf_eff' : 'Δf, β'}
              </span>
              <span className="text-[#475569]">
                {mode === 'PM'
                  ? ' — Peak phase deviation Δφ = k_p A_m (rad) and effective Δf = f_m · Δφ.'
                  : ' — Peak frequency deviation Δf = k_f A_m and modulation index β = Δf / f_m.'}
              </span>
            </div>
          </div>
        </div>

        {/* Angle Modulation: FM vs PM */}
        <div className="bg-[#F8FAFC] border border-[#E2E8F0] rounded-2xl p-4 space-y-2">
          <h4 className="font-title text-[17px] font-semibold leading-[1.25] text-[#334155]">
            3. Angle Modulation: FM vs Phase Modulation (PM)
          </h4>
          <p className="font-sans text-[14px] text-[#475569] leading-[1.5]">
            Both FM and PM belong to <strong className="text-[#0F172A]">Angle Modulation</strong> and keep amplitude <MathTex tex="A_c" /> constant. In <strong className="text-[#0F172A]">FM</strong>, instantaneous frequency changes directly with <MathTex tex="m(t)" />. In <strong className="text-[#0F172A]">PM</strong>, instantaneous phase changes directly with <MathTex tex="m(t)" />, giving <MathTex tex="s_{\text{PM}}(t) = A_c \cos[2\pi f_c t + k_p m(t)]" /> and <MathTex tex="f_i(t) = f_c + \frac{k_p}{2\pi}\frac{dm(t)}{dt}" />.
          </p>
        </div>

        <div className="flex justify-end pt-1">
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2 rounded-full bg-[#7C3AED] hover:bg-[#6D28D9] text-[#FFFFFF] font-sans text-[14px] font-medium cursor-pointer transition-colors"
          >
            Back to Simulation
          </button>
        </div>
      </div>
    </div>
  );
}
