import React from 'react';
import {
  Activity,
  ArrowLeft,
  BookOpen,
  ChevronLeft,
  ChevronRight,
  Layers,
  SlidersHorizontal,
  Zap,
} from 'lucide-react';
import SimulationExpandButton from '../SimulationExpandButton.jsx';
import CircuitAnalysisTab from './CircuitAnalysisTab.jsx';
import { useWorkspaceNav } from './WorkspaceNavContext.jsx';

/**
 * Unified Academic Graph-First Top Bar + Banner Workspace Shell shared across all modules.
 */
export default function TopicShell({
  moduleLabel,
  title,
  description,
  activeTab = 'simulation',
  onTabChange,
  isExpanded = false,
  onToggleExpand,
  subTabs = null,
  activeSubTab = null,
  onSubTabChange = null,
  rightControls = null,
  extraSimTab = null,
  extraSimTabs = null,
  simulationContent,
  notesContent,
  applicationsContent,
  circuitContent = null,
  disableCircuitTab = false,
  afterNotesTab = null,
  topicInlineMeta = null,
  onAcademicReset = null,
  onReset = null,
}) {
  const {
    onNavigateHome,
    onNavigateModules,
    onBackToModule,
    moduleId,
    moduleLabel: workspaceModuleLabel,
    onPrevSection,
    onNextSection,
    canPrev,
    canNext,
    showParameters = true,
    onToggleParameters = null,
  } = useWorkspaceNav();

  const resolvedModuleName = workspaceModuleLabel || (moduleId ? `Module ${moduleId}` : 'Modules');
  const handleBackAction = onBackToModule || onNavigateModules;
  const resetHandler = onAcademicReset || onReset;

  const extraTabsList = Array.isArray(extraSimTabs)
    ? extraSimTabs
    : extraSimTab
    ? [extraSimTab]
    : [];
  const hasAnyExtraTabActive = extraTabsList.some((tab) => Boolean(tab?.isActive));
  const inferredTopicMatch = String(moduleLabel || '').match(/Section\s+(\d+\.\d+)/i);
  const inferredTopicId = inferredTopicMatch ? inferredTopicMatch[1] : null;
  const resolvedCircuitContent = disableCircuitTab
    ? null
    : circuitContent || (inferredTopicId ? <CircuitAnalysisTab key={inferredTopicId} topicId={inferredTopicId} /> : null);

  const handleTabKeyDown = (e) => {
    const tabs = [
      'simulation',
      'notes',
      ...(afterNotesTab ? [afterNotesTab.id] : []),
      ...(applicationsContent ? ['applications'] : []),
      ...(resolvedCircuitContent ? ['circuit'] : []),
    ];
    const idx = tabs.indexOf(activeTab);
    if (e.key === 'ArrowRight') {
      e.preventDefault();
      onTabChange(tabs[(idx + 1) % tabs.length]);
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      onTabChange(tabs[(idx - 1 + tabs.length) % tabs.length]);
    }
  };

  const academicTabClass = (isActive) =>
    `inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl border font-sans text-[13.5px] transition-all duration-150 whitespace-nowrap cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7C3AED] active:scale-[0.98] ${
      isActive
        ? 'border-[#7C3AED] bg-[#F5F3FF] text-[#6D28D9] font-semibold shadow-[0_1px_2px_rgba(124,58,237,0.10)]'
        : 'border-[#E2E8F0] bg-[#FFFFFF] text-[#334155] font-medium hover:border-[#C4B5FD] hover:bg-[#F5F3FF] hover:text-[#6D28D9] active:bg-[#EDE9FE] active:border-[#7C3AED]'
    }`;

  const renderSectionTabs = () => (
    <div
      role="tablist"
      aria-label={`${title} Sections`}
      onKeyDown={handleTabKeyDown}
      className="flex flex-wrap items-center justify-start xl:justify-end gap-2"
    >
      <button
        type="button"
        role="tab"
        aria-selected={activeTab === 'simulation' && !hasAnyExtraTabActive}
        onClick={() => onTabChange('simulation')}
        className={academicTabClass(activeTab === 'simulation' && !hasAnyExtraTabActive)}
      >
        <Activity className="w-3.5 h-3.5 opacity-80 shrink-0" />
        <span>Simulation</span>
      </button>

      {extraTabsList.map((tab) => (
        <button
          key={tab.id || tab.label}
          type="button"
          role="tab"
          aria-selected={activeTab === 'simulation' && Boolean(tab.isActive)}
          onClick={tab.onSelect}
          className={academicTabClass(activeTab === 'simulation' && Boolean(tab.isActive))}
        >
          {tab.Icon && <tab.Icon className="w-3.5 h-3.5 opacity-80 shrink-0" />}
          <span>{tab.label}</span>
        </button>
      ))}

      <button
        type="button"
        role="tab"
        aria-selected={activeTab === 'notes'}
        onClick={() => onTabChange('notes')}
        className={academicTabClass(activeTab === 'notes')}
      >
        <BookOpen className="w-3.5 h-3.5 opacity-80 shrink-0" />
        <span>Reference Notes</span>
      </button>

      {afterNotesTab && (
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === afterNotesTab.id}
          onClick={() => onTabChange(afterNotesTab.id)}
          className={academicTabClass(activeTab === afterNotesTab.id)}
        >
          {afterNotesTab.Icon && <afterNotesTab.Icon className="w-3.5 h-3.5 opacity-80 shrink-0" />}
          <span>{afterNotesTab.label}</span>
        </button>
      )}

      {applicationsContent && (
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'applications'}
          onClick={() => onTabChange('applications')}
          className={academicTabClass(activeTab === 'applications')}
        >
          <Layers className="w-3.5 h-3.5 opacity-80 shrink-0" />
          <span>Applications</span>
        </button>
      )}

      {resolvedCircuitContent && (
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'circuit'}
          onClick={() => onTabChange('circuit')}
          className={academicTabClass(activeTab === 'circuit')}
        >
          <Zap className="w-3.5 h-3.5 opacity-80 shrink-0" />
          <span>Circuit Analysis</span>
        </button>
      )}
    </div>
  );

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

          {/* Right: Optional Controls + Section Nav + Expand + Reset */}
          <div className="flex flex-wrap items-center gap-2 shrink-0 py-1.5">
            {activeTab === 'simulation' && rightControls && (
              <div className="hidden sm:flex items-center font-sans text-[13px] shrink-0">
                {rightControls}
              </div>
            )}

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

            {onToggleParameters && activeTab === 'simulation' && (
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

            {resetHandler && (
              <button
                type="button"
                onClick={resetHandler}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#7C3AED] hover:bg-[#6D28D9] active:bg-[#5B21B6] active:scale-[0.98] text-[#FFFFFF] font-sans text-[13px] font-semibold shadow-[0_2px_8px_rgba(124,58,237,0.22)] transition-all duration-150 cursor-pointer whitespace-nowrap"
              >
                <span>Reset</span>
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Full-Width Academic Topic Banner Bar (hidden in expanded fullscreen focus mode unless subTabs need compact strip) */}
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

            <div className="shrink-0">{renderSectionTabs()}</div>
          </div>

          {/* Clean Sub-Tabs Row when simulation exposes multiple interactive sub-modes */}
          {activeTab === 'simulation' && Array.isArray(subTabs) && subTabs.length > 0 && (
            <div className="mt-2.5 pt-2 border-t border-[#F1F5F9] flex flex-wrap items-center gap-1.5">
              {subTabs.map(({ id, label, Icon }) => {
                const isSelected = activeSubTab === id;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => onSubTabChange && onSubTabChange(id)}
                    className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-lg border font-sans text-[12.5px] transition-all duration-150 whitespace-nowrap cursor-pointer active:scale-[0.98] ${
                      isSelected
                        ? 'border-[#7C3AED] bg-[#F5F3FF] text-[#6D28D9] font-semibold'
                        : 'border-[#E2E8F0] bg-[#FFFFFF] text-[#475569] font-medium hover:border-[#C4B5FD] hover:bg-[#F5F3FF] hover:text-[#6D28D9]'
                    }`}
                  >
                    {Icon && <Icon className="w-3.5 h-3.5 shrink-0 opacity-85" />}
                    <span>{label}</span>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      ) : (
        activeTab === 'simulation' &&
        Array.isArray(subTabs) &&
        subTabs.length > 0 && (
          <div className="w-full px-4 sm:px-6 py-1.5 border-b border-[#E5E7EB] bg-[#FFFFFF] shrink-0 flex flex-wrap items-center justify-between gap-2">
            <span className="font-title text-[15px] font-bold text-[#0F172A] truncate">
              {title}
            </span>
            <div className="flex flex-wrap items-center gap-1.5">
              {subTabs.map(({ id, label, Icon }) => {
                const isSelected = activeSubTab === id;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => onSubTabChange && onSubTabChange(id)}
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border font-sans text-[12px] transition-all duration-150 whitespace-nowrap cursor-pointer ${
                      isSelected
                        ? 'border-[#7C3AED] bg-[#F5F3FF] text-[#6D28D9] font-semibold'
                        : 'border-[#E2E8F0] bg-[#FFFFFF] text-[#475569] font-medium hover:border-[#C4B5FD] hover:bg-[#F5F3FF] hover:text-[#6D28D9]'
                    }`}
                  >
                    {Icon && <Icon className="w-3 h-3 shrink-0 opacity-85" />}
                    <span>{label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        )
      )}

      {/* Main Content Area */}
      <div
        data-sim-workspace="true"
        data-sim-expanded={isExpanded ? 'true' : undefined}
        className={
          activeTab === 'simulation'
            ? 'w-full flex-1 flex flex-col px-3 sm:px-4 py-3 sm:py-3.5 gap-3.5 simulation-lab-surface bg-[#F8F9FC]'
            : 'hidden'
        }
      >
        {simulationContent}
      </div>

      {activeTab === 'notes' && (
        <div className="flex-1 min-h-0 sim-scroll-pane max-h-[calc(100vh-116px)] overflow-y-auto simulation-lab-surface w-full px-4 sm:px-6 py-4 sm:py-5 bg-[#F8F9FC] space-y-4">
          {notesContent}
        </div>
      )}

      {afterNotesTab && (
        <div
          className={
            activeTab === afterNotesTab.id
              ? 'flex-1 min-h-0 sim-scroll-pane max-h-[calc(100vh-116px)] overflow-y-auto flex flex-col gap-3 simulation-lab-surface w-full px-4 sm:px-6 py-4 sm:py-5 bg-[#F8F9FC]'
              : 'hidden'
          }
        >
          {afterNotesTab.content}
        </div>
      )}

      {activeTab === 'applications' && applicationsContent && (
        <div className="flex-1 min-h-0 sim-scroll-pane max-h-[calc(100vh-116px)] overflow-y-auto simulation-lab-surface w-full px-4 sm:px-6 py-4 sm:py-5 bg-[#F8F9FC]">
          {applicationsContent}
        </div>
      )}

      {activeTab === 'circuit' && resolvedCircuitContent && (
        <div className="flex-1 min-h-0 sim-scroll-pane max-h-[calc(100vh-116px)] overflow-y-auto simulation-lab-surface w-full px-4 sm:px-6 py-4 sm:py-5 bg-[#F8F9FC]">
          {resolvedCircuitContent}
        </div>
      )}
    </div>
  );
}
