import React from 'react';
import { ArrowLeft, ChevronLeft, ChevronRight, SlidersHorizontal } from 'lucide-react';
import SimulationExpandButton from '../../components/SimulationExpandButton.jsx';
import { useWorkspaceNav } from '../../components/platform/WorkspaceNavContext.jsx';

/**
 * Academic Graph-First Top Bar + Banner Workspace Shell for Module 1.4 Convolution & Time-Frequency.
 * Matches TopicShell across all modules cleanly.
 */
export default function ConvolutionShell({
  title,
  mainSections,
  activeMainSection,
  onSelectMainSection,
  secondaryItems,
  activeSecondaryId,
  onSelectSecondary,
  isExpanded = false,
  onToggleExpand,
  canToggleParameters = true,
  topicInlineMeta = null,
  onReset = null,
  children,
}) {
  const {
    onNavigateHome,
    onNavigateModules,
    onBackToModule,
    moduleId,
    moduleLabel,
    onPrevSection,
    onNextSection,
    canPrev,
    canNext,
    showParameters = true,
    onToggleParameters = null,
  } = useWorkspaceNav();

  const resolvedModuleName = moduleLabel || (moduleId ? `Module ${moduleId}` : 'Modules');
  const handleBackAction = onBackToModule || onNavigateModules;

  const handlePrimaryKeyDown = (e) => {
    if (!Array.isArray(mainSections) || mainSections.length < 2) return;
    const idx = mainSections.findIndex((s) => s.id === activeMainSection);
    if (e.key === 'ArrowRight') {
      e.preventDefault();
      onSelectMainSection(mainSections[(idx + 1) % mainSections.length].id);
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      onSelectMainSection(mainSections[(idx - 1 + mainSections.length) % mainSections.length].id);
    }
  };

  const handleSecondaryKeyDown = (e) => {
    if (!Array.isArray(secondaryItems) || secondaryItems.length < 2) return;
    const idx = secondaryItems.findIndex((item) => item.id === activeSecondaryId);
    if (e.key === 'ArrowRight') {
      e.preventDefault();
      onSelectSecondary(secondaryItems[(idx + 1) % secondaryItems.length].id);
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      onSelectSecondary(secondaryItems[(idx - 1 + secondaryItems.length) % secondaryItems.length].id);
    }
  };

  const activeSectionMeta = mainSections.find((s) => s.id === activeMainSection);

  const academicTabClass = (isActive) =>
    `inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl border font-sans text-[13.5px] transition-all duration-150 whitespace-nowrap cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7C3AED] active:scale-[0.98] ${
      isActive
        ? 'border-[#7C3AED] bg-[#F5F3FF] text-[#6D28D9] font-semibold shadow-[0_1px_2px_rgba(124,58,237,0.10)]'
        : 'border-[#E2E8F0] bg-[#FFFFFF] text-[#334155] font-medium hover:border-[#C4B5FD] hover:bg-[#F5F3FF] hover:text-[#6D28D9] active:bg-[#EDE9FE] active:border-[#7C3AED]'
    }`;

  return (
    <div className="w-full flex-1 min-h-0 flex flex-col bg-[#F8F9FC] text-[#0F172A]">
      {/* Sticky Minimal Top Bar */}
      <header className="sticky top-0 z-30 w-full min-h-12 shrink-0 bg-[#FFFFFF] border-b border-[#E2E8F0] px-4 sm:px-6 flex items-center">
        <div className="w-full flex flex-wrap items-center justify-between gap-3">
          {/* Left: Home + Back */}
          <div className="flex flex-wrap items-center gap-2 min-w-0 py-1.5">
            {onNavigateHome && (
              <button
                type="button"
                onClick={onNavigateHome}
                title="Signal & System Simulator — Home"
                aria-label="Home"
                className="w-7 h-7 rounded-lg flex items-center justify-center shrink-0 shadow-[0_2px_6px_rgba(124,58,237,0.2)] cursor-pointer transition-transform hover:scale-105 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7C3AED]"
                style={{
                  background:
                    'linear-gradient(135deg, #7C3AED 0%, #9333EA 60%, #EC4899 100%)',
                }}
              >
                <span className="font-display font-semibold text-xs text-[#FFFFFF] leading-none select-none">
                  S
                </span>
              </button>
            )}

            {handleBackAction && (
              <button
                type="button"
                onClick={handleBackAction}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#FFFFFF] hover:bg-[#F5F3FF] border border-[#E2E8F0] hover:border-[#C4B5FD] font-sans text-[13px] font-semibold text-[#0F172A] hover:text-[#6D28D9] active:bg-[#EDE9FE] active:border-[#7C3AED] active:scale-[0.98] transition-all duration-150 cursor-pointer whitespace-nowrap shrink-0"
              >
                <ArrowLeft className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span className="hidden sm:inline">
                  {onBackToModule ? `Back to ${resolvedModuleName}` : 'Back to modules'}
                </span>
                <span className="inline sm:hidden">{resolvedModuleName}</span>
              </button>
            )}
          </div>

          {/* Right: Prev/Next + Expand + Reset */}
          <div className="flex flex-wrap items-center gap-2 shrink-0 py-1.5">
            {(onPrevSection || onNextSection) && (
              <div className="inline-flex items-center gap-0.5">
                <button
                  type="button"
                  disabled={!canPrev}
                  onClick={onPrevSection}
                  title="Previous module"
                  aria-label="Previous simulation"
                  className="inline-flex items-center justify-center w-7 h-7 rounded-lg text-[#64748B] hover:text-[#6D28D9] hover:bg-[#F5F3FF] active:bg-[#EDE9FE] active:scale-[0.96] disabled:opacity-30 disabled:cursor-not-allowed transition-all duration-150 cursor-pointer"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  disabled={!canNext}
                  onClick={onNextSection}
                  title="Next module"
                  aria-label="Next simulation"
                  className="inline-flex items-center justify-center w-7 h-7 rounded-lg text-[#64748B] hover:text-[#6D28D9] hover:bg-[#F5F3FF] active:bg-[#EDE9FE] active:scale-[0.96] disabled:opacity-30 disabled:cursor-not-allowed transition-all duration-150 cursor-pointer"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            )}

            {canToggleParameters && onToggleParameters && (
              <button
                type="button"
                onClick={onToggleParameters}
                aria-pressed={!showParameters}
                title={showParameters ? 'Hide parameter panel' : 'Show parameter panel'}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border font-sans text-[13px] font-semibold transition-all duration-150 cursor-pointer whitespace-nowrap active:scale-[0.98] ${
                  showParameters
                    ? 'bg-[#FFFFFF] hover:bg-[#F5F3FF] border-[#E2E8F0] hover:border-[#C4B5FD] text-[#0F172A] hover:text-[#6D28D9]'
                    : 'bg-[#F5F3FF] border-[#7C3AED] text-[#6D28D9] hover:bg-[#EDE9FE]'
                }`}
              >
                <SlidersHorizontal className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span className="hidden sm:inline">
                  {showParameters ? 'Hide Parameters' : 'Show Parameters'}
                </span>
                <span className="inline sm:hidden">
                  {showParameters ? 'Hide' : 'Params'}
                </span>
              </button>
            )}

            {onToggleExpand && (
              <SimulationExpandButton isExpanded={isExpanded} onToggle={onToggleExpand} />
            )}

            {onReset && (
              <button
                type="button"
                onClick={onReset}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#7C3AED] hover:bg-[#6D28D9] active:bg-[#5B21B6] active:scale-[0.98] text-[#FFFFFF] font-sans text-[13px] font-semibold shadow-[0_2px_8px_rgba(124,58,237,0.22)] transition-all duration-150 cursor-pointer whitespace-nowrap"
              >
                <span>Reset</span>
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Full-Width Academic Topic Banner Bar */}
      {!isExpanded ? (
        <div className="w-full px-4 sm:px-6 py-2.5 border-b border-[#E5E7EB] bg-[#FFFFFF] shrink-0">
          <div className="w-full flex flex-col xl:flex-row xl:items-center xl:justify-between gap-2.5">
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-baseline gap-2.5">
                <h1 className="font-title text-[24px] sm:text-[26px] font-bold text-[#0F172A] tracking-[-0.025em] leading-[1.15]">
                  {title}
                </h1>
              </div>
            </div>

            {/* Primary Sections on Right */}
            <div
              role="tablist"
              aria-label="Module 1.4 Main Sections"
              onKeyDown={handlePrimaryKeyDown}
              className="flex flex-wrap items-center justify-start xl:justify-end gap-2 shrink-0"
            >
              {mainSections.map((sec) => {
                const isSelected = sec.id === activeMainSection;
                const Icon = sec.Icon;
                return (
                  <button
                    key={sec.id}
                    type="button"
                    role="tab"
                    aria-selected={isSelected}
                    onClick={() => onSelectMainSection(sec.id)}
                    className={academicTabClass(isSelected)}
                  >
                    {Icon && <Icon className="w-3.5 h-3.5 shrink-0 opacity-80" />}
                    <span>{sec.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Clean Sub-Tabs Row inside Banner */}
          {Array.isArray(secondaryItems) && secondaryItems.length > 0 && (
            <div
              role="tablist"
              aria-label={`${activeSectionMeta?.label || 'Section'} Features`}
              onKeyDown={handleSecondaryKeyDown}
              className="mt-2.5 pt-2 border-t border-[#F1F5F9] flex flex-wrap items-center gap-1.5"
            >
              {secondaryItems.map((item) => {
                const isActive = item.id === activeSecondaryId;
                const Icon = item.Icon;
                return (
                  <button
                    key={item.id}
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    onClick={() => onSelectSecondary(item.id)}
                    className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-lg border font-sans text-[12.5px] transition-all duration-150 whitespace-nowrap cursor-pointer active:scale-[0.98] ${
                      isActive
                        ? 'border-[#7C3AED] bg-[#F5F3FF] text-[#6D28D9] font-semibold'
                        : 'border-[#E2E8F0] bg-[#FFFFFF] text-[#475569] font-medium hover:border-[#C4B5FD] hover:bg-[#F5F3FF] hover:text-[#6D28D9]'
                    }`}
                  >
                    {Icon && <Icon className="w-3.5 h-3.5 shrink-0 opacity-85" />}
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      ) : (
        <div className="w-full px-4 sm:px-6 py-1.5 border-b border-[#E5E7EB] bg-[#FFFFFF] shrink-0 flex flex-wrap items-center justify-between gap-2">
          <span className="font-title text-[15px] font-bold text-[#0F172A] truncate">{title}</span>
          <div className="flex flex-wrap items-center gap-1.5">
            {mainSections.map((sec) => {
              const isSelected = sec.id === activeMainSection;
              return (
                <button
                  key={sec.id}
                  type="button"
                  onClick={() => onSelectMainSection(sec.id)}
                  className={`px-2.5 py-1 rounded-lg border font-sans text-[12px] cursor-pointer ${
                    isSelected
                      ? 'border-[#7C3AED] bg-[#F5F3FF] text-[#6D28D9] font-semibold'
                      : 'border-[#E2E8F0] bg-[#FFFFFF] text-[#475569] font-medium'
                  }`}
                >
                  {sec.label}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Active Workspace Content */}
      <div
        data-sim-workspace="true"
        data-sim-expanded={isExpanded ? 'true' : undefined}
        className="w-full flex-1 flex flex-col px-4 sm:px-6 py-3.5 sm:py-4 gap-4 simulation-lab-surface bg-[#F8F9FC]"
      >
        {children}
      </div>
    </div>
  );
}
