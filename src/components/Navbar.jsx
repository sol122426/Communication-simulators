import React from 'react';

export default function Navbar({
  onNavigateHome,
  onNavigateModules,
  activeTarget = 'home',
  isSimulation = false,
  isLightBackground = false,
  moduleLabel = '',
  onBackToModule = null,
}) {
  if (isSimulation) {
    return (
      <header className="sticky top-0 z-40 w-full bg-[#FFFFFF] border-b border-[#E2E8F0]">
        <nav
          aria-label="Primary Navigation"
          className="max-w-[1600px] mx-auto h-12 px-4 sm:px-6 flex items-center justify-between gap-4"
        >
          {/* Left: Brand ("S" circle + Signal & System Simulator) */}
          <a
            href="#home"
            onClick={(e) => {
              if (onNavigateHome) {
                e.preventDefault();
                onNavigateHome();
              }
            }}
            className="flex items-center gap-2 min-w-0 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7C3AED] focus-visible:ring-offset-2 group"
          >
            <span
              aria-hidden="true"
              className="w-7 h-7 rounded-full flex items-center justify-center shrink-0 shadow-[0_2px_8px_rgba(124,58,237,0.2)] transition-transform duration-200 group-hover:scale-105"
              style={{
                background:
                  'conic-gradient(from 140deg, #FF6A00 0deg, #FFB347 120deg, #8DC63F 240deg, #FF6A00 360deg)',
              }}
            >
              <span className="font-display font-semibold text-xs text-[#1D2B05] leading-none select-none">
                S
              </span>
            </span>
            <span className="font-display font-bold text-sm tracking-tight text-[#0F172A] whitespace-nowrap truncate">
              Signal &amp; System Simulator
            </span>
          </a>

          {/* Center: Minimalist links */}
          <div className="hidden md:flex items-center gap-5 shrink-0">
            <a
              href="#home"
              onClick={(e) => {
                if (onNavigateHome) {
                  e.preventDefault();
                  onNavigateHome();
                }
              }}
              aria-current={activeTarget === 'home' ? 'page' : undefined}
              className={`font-sans text-[14px] font-medium transition-colors rounded px-1.5 py-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7C3AED] ${
                activeTarget === 'home'
                  ? 'text-[#7C3AED] underline decoration-2 underline-offset-4'
                  : 'text-[#0F172A] hover:text-[#7C3AED]'
              }`}
            >
              Home
            </a>
            <a
              href="#modules"
              onClick={(e) => {
                if (onNavigateModules) {
                  e.preventDefault();
                  onNavigateModules();
                }
              }}
              aria-current={activeTarget === 'modules' ? 'page' : undefined}
              className={`font-sans text-[14px] font-medium transition-colors rounded px-1.5 py-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7C3AED] ${
                activeTarget === 'modules'
                  ? 'text-[#7C3AED] underline decoration-2 underline-offset-4'
                  : 'text-[#0F172A] hover:text-[#7C3AED]'
              }`}
            >
              Modules
            </a>
          </div>

          {/* Right: Compact pill controls */}
          <div className="flex items-center gap-1.5 shrink-0">
            {onBackToModule && moduleLabel && (
              <button
                type="button"
                onClick={onBackToModule}
                className="px-3 py-1 rounded-full bg-[#FFFFFF] hover:bg-[#F1F5F9] border border-[#CBD5E1] text-[#0F172A] font-sans text-[14px] font-medium transition-colors cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7C3AED] focus-visible:ring-offset-2"
              >
                {moduleLabel}
              </button>
            )}
            <button
              type="button"
              onClick={onNavigateModules}
              className="landing-gradient-btn px-3.5 py-1 rounded-full font-sans text-[14px] font-medium cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7C3AED] focus-visible:ring-offset-2"
            >
              All Modules
            </button>
          </div>
        </nav>
      </header>
    );
  }

  return (
    <header className="fixed top-4 inset-x-0 z-40 px-4 sm:px-6 pointer-events-none">
      <nav
        aria-label="Primary Navigation"
        style={{
          backgroundColor: isLightBackground ? 'rgba(76, 29, 149, 0.90)' : 'rgba(60, 20, 110, 0.35)',
          backdropFilter: 'blur(12px)',
          WebkitBackdropFilter: 'blur(12px)',
          border: '1px solid rgba(255, 255, 255, 0.4)',
        }}
        className="pointer-events-auto max-w-6xl mx-auto h-14 px-4 sm:px-6 rounded-full shadow-[0_14px_40px_rgba(60,20,110,0.28)] flex items-center justify-between gap-4 sm:gap-6"
      >
        <a
          href="#home"
          onClick={(e) => {
            if (onNavigateHome) {
              e.preventDefault();
              onNavigateHome();
            }
          }}
          className="flex items-center gap-2.5 sm:gap-3 min-w-0 rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FDE68A] focus-visible:ring-offset-2 focus-visible:ring-offset-transparent group"
        >
          <span
            aria-hidden="true"
            className="w-8 h-8 rounded-full flex items-center justify-center shrink-0 shadow-[0_4px_14px_rgba(255,106,0,0.35)] transition-transform duration-200 group-hover:scale-105"
            style={{
              background:
                'conic-gradient(from 140deg, #FF6A00 0deg, #FFB347 120deg, #8DC63F 240deg, #FF6A00 360deg)',
            }}
          >
            <span className="font-display font-semibold text-sm text-[#1D2B05] leading-none select-none">
              S
            </span>
          </span>
          <span className="font-display font-semibold text-xs sm:text-sm md:text-base tracking-tight text-[#FFFFFF] whitespace-nowrap truncate">
            Signal &amp; System Simulator
          </span>
        </a>

        <div className="flex items-center gap-2 sm:gap-4 shrink-0">
          <a
            href="#home"
            onClick={(e) => {
              if (onNavigateHome) {
                e.preventDefault();
                onNavigateHome();
              }
            }}
            aria-current={activeTarget === 'home' ? 'page' : undefined}
            className={`px-3.5 py-1.5 rounded-full font-sans text-[14px] font-semibold text-[#FFFFFF] transition-all duration-200 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FDE68A] ${
              activeTarget === 'home'
                ? 'bg-white/25 shadow-[inset_0_0_0_1px_rgba(255,255,255,0.35)]'
                : 'hover:bg-white/15'
            }`}
          >
            Home
          </a>
          <a
            href="#modules"
            onClick={(e) => {
              if (onNavigateModules) {
                e.preventDefault();
                onNavigateModules();
              }
            }}
            aria-current={activeTarget === 'modules' ? 'page' : undefined}
            className={`px-3.5 py-1.5 rounded-full font-sans text-[14px] font-semibold text-[#FFFFFF] transition-all duration-200 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FDE68A] ${
              activeTarget === 'modules'
                ? 'bg-white/25 shadow-[inset_0_0_0_1px_rgba(255,255,255,0.35)]'
                : 'hover:bg-white/15'
            }`}
          >
            Modules
          </a>
        </div>
      </nav>
    </header>
  );
}
