import React, { useMemo } from 'react';
import { ArrowLeft, ArrowRight } from 'lucide-react';

function ModuleOneIllustration({ accent = '#2563EB' }) {
  const { strokePath, areaPath } = useMemo(() => {
    const pts = [];
    for (let i = 0; i <= 160; i++) {
      const u = i / 160;
      const x = 12 + u * 316;
      const env = Math.exp(-Math.pow((u - 0.5) * 2.9, 2));
      const y = 56 - 36 * env * Math.cos(2 * Math.PI * 4.5 * (u - 0.5));
      pts.push({ x, y });
    }
    const line = pts
      .map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
      .join(' ');
    const area = `${line} L 328.0 56.0 L 12.0 56.0 Z`;
    return { strokePath: line, areaPath: area };
  }, []);

  return (
    <div
      className="rounded-2xl p-5 flex items-center justify-center"
      style={{
        background: `linear-gradient(135deg, ${accent}0D 0%, ${accent}04 100%)`,
      }}
    >
      <svg
        viewBox="0 0 340 112"
        className="w-full h-28 block"
        role="img"
        aria-label="Signal packet and impulse response waveform illustration"
      >
        <defs>
          <linearGradient id="mod1-fill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={accent} stopOpacity="0.22" />
            <stop offset="100%" stopColor={accent} stopOpacity="0.02" />
          </linearGradient>
        </defs>
        <line x1="12" y1="56" x2="328" y2="56" stroke="#CBD5E1" strokeWidth="1" />
        <line
          x1="170"
          y1="14"
          x2="170"
          y2="98"
          stroke="#CBD5E1"
          strokeWidth="1"
          strokeDasharray="3 3"
        />
        <path d={areaPath} fill="url(#mod1-fill)" />
        <path
          d={strokePath}
          fill="none"
          stroke={accent}
          strokeWidth="2.6"
          strokeLinecap="round"
        />
      </svg>
    </div>
  );
}

function ModuleTwoIllustration({ accent = '#EA580C' }) {
  const { modPath, envTopPath, envBottomPath, areaPath } = useMemo(() => {
    const modPts = [];
    const topPts = [];
    const botPts = [];
    for (let i = 0; i <= 180; i++) {
      const u = i / 180;
      const x = 12 + u * 316;
      const env = 20 + 14 * Math.cos(2 * Math.PI * 2 * u);
      const carrier = Math.cos(2 * Math.PI * 20 * u);
      modPts.push({ x, y: 56 - env * carrier });
      topPts.push({ x, y: 56 - env });
      botPts.push({ x, y: 56 + env });
    }
    const topLine = topPts
      .map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
      .join(' ');
    const botReversed = [...botPts]
      .reverse()
      .map((p) => `L ${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
      .join(' ');
    return {
      modPath: modPts
        .map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
        .join(' '),
      envTopPath: topLine,
      envBottomPath: botPts
        .map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
        .join(' '),
      areaPath: `${topLine} ${botReversed} Z`,
    };
  }, []);

  return (
    <div
      className="rounded-2xl p-5 flex items-center justify-center"
      style={{
        background: `linear-gradient(135deg, ${accent}0E 0%, #2563EB06 100%)`,
      }}
    >
      <svg
        viewBox="0 0 340 112"
        className="w-full h-28 block"
        role="img"
        aria-label="Amplitude modulated carrier and envelope waveform illustration"
      >
        <defs>
          <linearGradient id="mod2-env" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={accent} stopOpacity="0.14" />
            <stop offset="50%" stopColor={accent} stopOpacity="0.03" />
            <stop offset="100%" stopColor={accent} stopOpacity="0.14" />
          </linearGradient>
        </defs>
        <line x1="12" y1="56" x2="328" y2="56" stroke="#CBD5E1" strokeWidth="1" />
        <path d={areaPath} fill="url(#mod2-env)" />
        <path
          d={envTopPath}
          fill="none"
          stroke={accent}
          strokeWidth="1.6"
          strokeDasharray="4 3"
        />
        <path
          d={envBottomPath}
          fill="none"
          stroke={accent}
          strokeWidth="1.6"
          strokeDasharray="4 3"
        />
        <path
          d={modPath}
          fill="none"
          stroke="#2563EB"
          strokeWidth="2.1"
          strokeLinecap="round"
        />
      </svg>
    </div>
  );
}

function ModuleThreeIllustration({ accent = '#16A34A' }) {
  const { strokePath, areaPath } = useMemo(() => {
    const pts = [];
    for (let i = 0; i <= 240; i++) {
      const u = i / 240;
      const x = 12 + u * 316;
      const phase = 2 * Math.PI * 12 * u + 3.6 * Math.sin(2 * Math.PI * 1.5 * u);
      const y = 56 - 30 * Math.cos(phase);
      pts.push({ x, y });
    }
    const line = pts
      .map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
      .join(' ');
    const area = `${line} L 328.0 56.0 L 12.0 56.0 Z`;
    return { strokePath: line, areaPath: area };
  }, []);

  return (
    <div
      className="rounded-2xl p-5 flex items-center justify-center"
      style={{
        background: `linear-gradient(135deg, ${accent}0E 0%, ${accent}04 100%)`,
      }}
    >
      <svg
        viewBox="0 0 340 112"
        className="w-full h-28 block"
        role="img"
        aria-label="Frequency modulated carrier with constant amplitude illustration"
      >
        <defs>
          <linearGradient id="mod3-fill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={accent} stopOpacity="0.18" />
            <stop offset="100%" stopColor={accent} stopOpacity="0.02" />
          </linearGradient>
        </defs>
        <line x1="12" y1="56" x2="328" y2="56" stroke="#CBD5E1" strokeWidth="1" />
        <line
          x1="12"
          y1="26"
          x2="328"
          y2="26"
          stroke="#EA580C"
          strokeWidth="1.4"
          strokeDasharray="4 3"
          strokeOpacity="0.7"
        />
        <line
          x1="12"
          y1="86"
          x2="328"
          y2="86"
          stroke="#EA580C"
          strokeWidth="1.4"
          strokeDasharray="4 3"
          strokeOpacity="0.7"
        />
        <path d={areaPath} fill="url(#mod3-fill)" />
        <path
          d={strokePath}
          fill="none"
          stroke={accent}
          strokeWidth="2.2"
          strokeLinecap="round"
        />
      </svg>
    </div>
  );
}

function ModuleFourIllustration({ accent = '#0D9488' }) {
  const { cleanPath, noisyPath } = useMemo(() => {
    const cleanPts = [];
    const noisyPts = [];
    for (let i = 0; i <= 180; i++) {
      const u = i / 180;
      const x = 12 + u * 316;
      const s = 26 * Math.sin(2 * Math.PI * 2.5 * u);
      const pseudoNoise = 9 * Math.sin(2 * Math.PI * 31 * u + 0.4) + 6 * Math.cos(2 * Math.PI * 53 * u);
      cleanPts.push({ x, y: 56 - s });
      noisyPts.push({ x, y: 56 - (s + pseudoNoise) });
    }
    return {
      cleanPath: cleanPts
        .map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
        .join(' '),
      noisyPath: noisyPts
        .map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
        .join(' '),
    };
  }, []);

  return (
    <div
      className="rounded-2xl p-5 flex items-center justify-center"
      style={{
        background: `linear-gradient(135deg, ${accent}0F 0%, #7C3AED08 100%)`,
      }}
    >
      <svg
        viewBox="0 0 340 112"
        className="w-full h-28 block"
        role="img"
        aria-label="Signal with additive white Gaussian noise compared against clean reference waveform"
      >
        <line x1="12" y1="56" x2="328" y2="56" stroke="#CBD5E1" strokeWidth="1" />
        <path
          d={noisyPath}
          fill="none"
          stroke="#EA580C"
          strokeWidth="1.5"
          strokeOpacity="0.82"
          strokeLinejoin="round"
        />
        <path
          d={cleanPath}
          fill="none"
          stroke={accent}
          strokeWidth="2.5"
          strokeLinecap="round"
        />
      </svg>
    </div>
  );
}

function ModuleFiveIllustration({ accent = '#4F46E5' }) {
  const { analogPath, samplePoints, digitalPath } = useMemo(() => {
    const analogPts = [];
    for (let i = 0; i <= 140; i++) {
      const u = i / 140;
      const x = 14 + u * 164;
      const y = 56 - 28 * Math.sin(2 * Math.PI * 1.35 * u);
      analogPts.push({ x, y });
    }
    const samples = [];
    const sampleCount = 11;
    for (let k = 0; k < sampleCount; k++) {
      const u = k / (sampleCount - 1);
      const x = 22 + u * 148;
      const y = 56 - 28 * Math.sin(2 * Math.PI * 1.35 * ((x - 14) / 164));
      samples.push({ x, y });
    }
    const bits = [1, 0, 1, 1, 0, 1, 0, 0];
    const startX = 194;
    const stepW = 16.5;
    const highY = 28;
    const lowY = 84;
    let dPath = `M ${startX.toFixed(1)} ${(bits[0] ? highY : lowY).toFixed(1)}`;
    bits.forEach((bit, idx) => {
      const x0 = startX + idx * stepW;
      const x1 = x0 + stepW;
      const y = bit ? highY : lowY;
      if (idx > 0) {
        dPath += ` L ${x0.toFixed(1)} ${y.toFixed(1)}`;
      }
      dPath += ` L ${x1.toFixed(1)} ${y.toFixed(1)}`;
    });

    return {
      analogPath: analogPts
        .map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
        .join(' '),
      samplePoints: samples,
      digitalPath: dPath,
    };
  }, []);

  return (
    <div
      className="rounded-2xl p-5 flex items-center justify-center"
      style={{
        background: `linear-gradient(135deg, ${accent}0E 0%, ${accent}04 100%)`,
      }}
    >
      <svg
        viewBox="0 0 340 112"
        className="w-full h-28 block"
        role="img"
        aria-label="Sampling and analog-to-digital signal conversion illustration"
      >
        <line x1="12" y1="56" x2="328" y2="56" stroke="#CBD5E1" strokeWidth="1" />
        <line
          x1="184"
          y1="14"
          x2="184"
          y2="98"
          stroke="#CBD5E1"
          strokeWidth="1"
          strokeDasharray="3 3"
        />
        <path
          d={analogPath}
          fill="none"
          stroke="#94A3B8"
          strokeWidth="1.7"
          strokeDasharray="4 3"
          strokeLinecap="round"
        />
        {samplePoints.map((pt, idx) => (
          <g key={idx}>
            <line
              x1={pt.x}
              y1="56"
              x2={pt.x}
              y2={pt.y}
              stroke={accent}
              strokeWidth="1.8"
              strokeOpacity="0.7"
            />
            <circle cx={pt.x} cy={pt.y} r="3" fill={accent} />
          </g>
        ))}
        <path
          d={digitalPath}
          fill="none"
          stroke={accent}
          strokeWidth="2.4"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    </div>
  );
}

/**
 * Clean, streamlined Module Entry View without section numbers (1.1, 2.1, etc.),
 * nested boxes, or redundant chrome.
 */
export default function ModuleOverview({
  moduleData,
  onBackToOverview,
  onSelectSection,
}) {
  if (!moduleData) return null;

  const isModuleOne = moduleData.id === 1;
  const isModuleThree = moduleData.id === 3;
  const isModuleFour = moduleData.id === 4;
  const isModuleFive = moduleData.id === 5;
  const accent = moduleData.accentColor || '#2563EB';
  const gridColsClass =
    moduleData.sections.length === 2
      ? 'grid-cols-1 md:grid-cols-2'
      : 'grid-cols-1 md:grid-cols-2 lg:grid-cols-3';

  return (
    <div className="w-full max-w-6xl mx-auto px-4 sm:px-6 space-y-7">
      {/* Quiet Top Navigation Strip */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <button
          type="button"
          onClick={onBackToOverview}
          className="landing-gradient-btn inline-flex items-center gap-2 px-5 py-2.5 rounded-full font-sans text-[14px] font-semibold cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7C3AED] focus-visible:ring-offset-2 focus-visible:ring-offset-white"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to all modules</span>
        </button>

        <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-[#F8FAFC] border border-[#E2E8F0] shadow-sm text-[13px] font-sans font-medium text-[#334155] tabular-nums">
          <span className="font-semibold text-[#7C3AED]">{moduleData.label}</span>
          <span aria-hidden="true" className="text-[#94A3B8]">·</span>
          <span>
            {moduleData.sections.length}{' '}
            {moduleData.sections.length === 1 ? 'Simulation' : 'Simulations'}
          </span>
        </div>
      </div>

      {/* Simple, Appealing Module Header */}
      <section className="relative overflow-hidden bg-[#FFFFFF] border border-[#E2E8F0] rounded-2xl shadow-[0_6px_24px_rgba(15,23,42,0.05)]">
        <div className="h-[3px] w-full" style={{ backgroundColor: accent }} />
        <div className="p-6 sm:p-8 lg:p-10 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          <div className="lg:col-span-7 space-y-3">
            <p
              className="font-sans text-[13px] font-semibold tracking-wide"
              style={{ color: accent }}
            >
              {moduleData.label}
            </p>

            <h1 className="font-title font-bold text-[28px] sm:text-[34px] tracking-[-0.02em] text-[#0F172A] leading-[1.15] text-balance">
              {moduleData.subtitle}
            </h1>

            <p className="font-sans text-[15px] text-[#475569] leading-[1.6] max-w-xl">
              {moduleData.description}
            </p>
          </div>

          <div className="lg:col-span-5">
            {isModuleOne ? (
              <ModuleOneIllustration accent={accent} />
            ) : isModuleThree ? (
              <ModuleThreeIllustration accent={accent} />
            ) : isModuleFour ? (
              <ModuleFourIllustration accent={accent} />
            ) : isModuleFive ? (
              <ModuleFiveIllustration accent={accent} />
            ) : (
              <ModuleTwoIllustration accent={accent} />
            )}
          </div>
        </div>
      </section>

      {/* Clean Simulation Cards Grid or Empty Module State */}
      {moduleData.sections.length > 0 ? (
        <section className="space-y-4">
          <div className="flex items-baseline justify-between gap-4">
            <h2 className="font-title font-semibold text-[20px] leading-[1.25] tracking-[-0.01em] text-[#0F172A]">
              Interactive Simulations
            </h2>
            <span className="font-sans text-[13px] font-medium text-[#64748B]">
              Click any card to launch
            </span>
          </div>

          <div className={`grid ${gridColsClass} gap-5`}>
            {moduleData.sections.map((section) => {
              const Icon = section.icon;
              const cardAccent = section.accentColor || accent;
              return (
                <article
                  key={section.id}
                  onClick={() => onSelectSection(section.id)}
                  className="group cursor-pointer bg-[#FFFFFF] rounded-2xl border border-[#E2E8F0] hover:border-[#C4B5FD] shadow-[0_4px_16px_rgba(15,23,42,0.05)] hover:shadow-[0_12px_28px_rgba(124,58,237,0.10)] overflow-hidden transition-all duration-200 hover:-translate-y-0.5 flex flex-col justify-between"
                >
                  <div className="h-[3px] w-full shrink-0" style={{ backgroundColor: cardAccent }} />

                  <div className="p-6 flex-1 flex flex-col justify-between gap-6">
                    <div className="space-y-4">
                      <div
                        className="w-11 h-11 rounded-xl flex items-center justify-center shrink-0"
                        style={{
                          backgroundColor: `${cardAccent}14`,
                          color: cardAccent,
                        }}
                      >
                        <Icon className="w-5 h-5" aria-hidden="true" />
                      </div>

                      <div className="space-y-1.5">
                        <h3 className="font-title font-semibold text-[18px] leading-[1.3] text-[#0F172A] group-hover:text-[#7C3AED] transition-colors">
                          {section.title}
                        </h3>
                        <p className="font-sans text-[14px] text-[#64748B] leading-[1.55]">
                          {section.summary}
                        </p>
                      </div>
                    </div>

                    <div className="pt-3 border-t border-[#F1F5F9] flex items-center justify-end">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onSelectSection(section.id);
                        }}
                        className="landing-gradient-btn inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full font-sans text-[13px] font-semibold cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7C3AED] focus-visible:ring-offset-2"
                      >
                        <span>Open simulation</span>
                        <ArrowRight className="w-4 h-4 transition-transform duration-200 group-hover:translate-x-0.5" />
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        </section>
      ) : (
        <section className="bg-[#FFFFFF] border border-[#E2E8F0] rounded-2xl p-8 text-center space-y-2 shadow-[0_4px_16px_rgba(15,23,42,0.04)]">
          <h2 className="font-title font-semibold text-[19px] text-[#0F172A]">
            {moduleData.label}: {moduleData.subtitle}
          </h2>
          <p className="font-sans text-[14px] text-[#64748B] max-w-xl mx-auto">
            This module has been created and currently has no simulations added.
          </p>
        </section>
      )}
    </div>
  );
}
