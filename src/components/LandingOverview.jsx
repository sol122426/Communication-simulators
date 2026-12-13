import React, { useEffect, useRef, useState } from 'react';
import { ArrowRight } from 'lucide-react';
import HeroRippleCanvas from './HeroRippleCanvas.jsx';
import { MODULES } from '../data/modulesData.js';

function usePrefersReducedMotion() {
  const [reduced, setReduced] = useState(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return false;
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  });

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return undefined;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const onChange = (e) => setReduced(e.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  return reduced;
}

export default function LandingOverview({
  onSelectModule,
  onSelectSection,
  onScrollToModules,
}) {
  const heroPointerRef = useRef({ x: 0, y: 0 });
  const reducedMotion = usePrefersReducedMotion();

  const handleHeroMouseMove = (e) => {
    const rect = e.currentTarget.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const nx = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    const ny = ((e.clientY - rect.top) / rect.height) * 2 - 1;
    heroPointerRef.current = {
      x: Math.max(-1, Math.min(1, nx)),
      y: Math.max(-1, Math.min(1, ny)),
    };
  };

  const handleHeroMouseLeave = () => {
    heroPointerRef.current = { x: 0, y: 0 };
  };

  const scrollToModules = () => {
    if (onScrollToModules) {
      onScrollToModules();
      return;
    }
    const target = document.getElementById('modules');
    if (target) {
      target.scrollIntoView({ behavior: reducedMotion ? 'auto' : 'smooth' });
    }
  };

  return (
    <div className="w-full">
      {/* HERO SECTION (original soft purple-to-pink-to-peach look, solid #FFFFFF text, 3D wireframe mesh) */}
      <section
        id="home"
        onMouseMove={handleHeroMouseMove}
        onMouseLeave={handleHeroMouseLeave}
        className="relative w-full overflow-hidden pt-28 pb-24 sm:pt-32 sm:pb-28 min-[900px]:pt-32 min-[900px]:pb-28"
      >
        {/* Soft overlay behind text fading smoothly to fully transparent with no visible edge */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 left-0 w-full min-[900px]:w-[68%] z-10"
          style={{
            background:
              'linear-gradient(90deg, rgba(76, 29, 149, 0.35) 0%, rgba(76, 29, 149, 0.16) 58%, rgba(76, 29, 149, 0) 100%)',
          }}
        />

        <div className="relative max-w-6xl mx-auto px-4 sm:px-6 min-h-[420px] sm:min-h-[460px] min-[900px]:min-h-[540px] flex items-center">
          {/* 3D Wireframe Surface: behind content at 0.25 opacity below 900px; right half, centered at 0.7 opacity >=900px */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 z-0 opacity-25 min-[900px]:inset-auto min-[900px]:right-0 min-[900px]:top-1/2 min-[900px]:-translate-y-1/2 min-[900px]:w-[48%] min-[900px]:h-[540px] min-[900px]:opacity-[0.7]"
          >
            <HeroRippleCanvas pointerRef={heroPointerRef} />
          </div>

          {/* Left Headline */}
          <div className="relative z-20 w-full min-[900px]:w-[52%] max-w-xl space-y-6 py-4">
            <h1 className="font-display font-bold tracking-[-0.03em] text-[#FFFFFF] text-[clamp(2.4rem,5.2vw,4.35rem)] leading-[1.04] text-balance [text-shadow:0_2px_12px_rgba(60,20,110,0.35)]">
              Signal &amp; System
              <br />
              Simulator
            </h1>

            <p className="text-[1.3rem] font-medium leading-[1.6] text-[#FFFFFF] [text-shadow:0_1px_8px_rgba(60,20,110,0.3)] max-w-xl">
              Explore signals and systems, amplitude modulation, angle modulation, and noise performance through real-time interactive simulations.
            </p>

            <div className="pt-2">
              <button
                type="button"
                onClick={scrollToModules}
                className="hero-cta-btn inline-flex items-center gap-2.5 cursor-pointer whitespace-nowrap"
              >
                <span>Explore Modules</span>
                <span aria-hidden="true">→</span>
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* MODULES SECTION — Original 3 Frosted-Glass Module Cards matching the landing gradient */}
      <section
        id="modules"
        className="w-full py-14 sm:py-20 scroll-mt-20"
      >
        <div className="max-w-6xl mx-auto px-4 sm:px-6 space-y-8">
          <div className="max-w-2xl space-y-2">
            <h2 className="font-title font-semibold tracking-[-0.01em] text-[#FFFFFF] text-[28px] leading-[1.25] text-balance [text-shadow:0_1px_8px_rgba(60,20,110,0.3)]">
              Modules
            </h2>
            <p className="font-sans text-[15px] font-medium text-[#FFFFFF]/90 leading-[1.5]">
              Choose one of the core modules below to explore its interactive simulations.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-5">
            {MODULES.map((mod) => {
              const Icon = mod.icon;
              const moduleNumber = String(mod.id).padStart(2, '0');
              return (
                <article
                  key={mod.id}
                  onClick={() => onSelectModule?.(mod.id)}
                  className="group cursor-pointer glass-panel hover:bg-white/22 rounded-3xl p-6 sm:p-7 flex flex-col justify-between gap-6 transition-all duration-200 hover:-translate-y-1 text-[#FFFFFF]"
                >
                  <div className="space-y-4">
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex items-center gap-2 text-[#FFE082]">
                        <span className="font-mono text-[13px] font-semibold tabular-nums">
                          {moduleNumber}
                        </span>
                        <span aria-hidden="true" className="text-white/50">·</span>
                        <span className="font-sans text-[13px] font-semibold">
                          {mod.label}
                        </span>
                      </div>

                      <span className="w-10 h-10 rounded-2xl bg-white/15 border border-white/30 flex items-center justify-center text-[#FFFFFF] group-hover:bg-[#FFFFFF] group-hover:text-[#5B21B6] transition-colors shrink-0">
                        <Icon className="w-5 h-5" aria-hidden="true" />
                      </span>
                    </div>

                    <div className="space-y-2">
                      <h3 className="font-title font-semibold text-[22px] leading-[1.25] text-[#FFFFFF]">
                        {mod.subtitle}
                      </h3>
                      <p className="font-sans text-[14px] text-[#FFFFFF]/90 leading-[1.6]">
                        {mod.description}
                      </p>
                    </div>
                  </div>

                  <div className="pt-4 border-t border-white/25 flex items-center justify-between gap-3">
                    <span className="font-sans text-[13px] font-medium text-[#FFFFFF]/85 tabular-nums">
                      {mod.sections.length}{' '}
                      {mod.sections.length === 1 ? 'Simulation' : 'Simulations'}
                    </span>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onSelectModule?.(mod.id);
                      }}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#FFFFFF] group-hover:bg-[#F3E8FF] text-[#5B21B6] font-sans text-[14px] font-semibold shadow-[0_6px_18px_rgba(60,20,110,0.28)] transition-all cursor-pointer whitespace-nowrap"
                    >
                      <span>Open {mod.label}</span>
                      <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-0.5" />
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      </section>

      {/* SIMPLE FOOTER */}
      <footer className="w-full border-t border-white/20 px-4 sm:px-6 py-6 text-center">
        <p className="font-sans text-[14px] font-normal text-[#FFFFFF]/85 leading-[1.5]">
          © 2026 Signal &amp; System Simulator
        </p>
      </footer>
    </div>
  );
}
