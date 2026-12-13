import React from 'react';
import {
  Sliders,
  PanelRightClose,
  PanelRightOpen,
  RotateCcw,
} from 'lucide-react';

/**
 * Unified collapsible Signal Parameters Panel styled as a true frosted-glass card
 * matching the home page glassmorphism (bg white 16%, border white 38%, backdrop blur 16px).
 */
export default function ParameterPanel({
  title = 'Signal Parameters',
  isCollapsed = false,
  onToggleCollapse,
  onReset,
  headerActions = null,
  presets = null,
  selectedPresetId = '',
  onSelectPreset = null,
  children,
}) {
  if (isCollapsed) {
    return (
      <div className="w-full lg:w-auto shrink-0">
        <button
          type="button"
          onClick={() => onToggleCollapse && onToggleCollapse(false)}
          aria-expanded="false"
          title={`Expand ${title}`}
          className="w-full lg:w-9 lg:py-4 px-3 py-1.5 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] hover:bg-[#F1F5F9] text-[#334155] hover:text-[#0F172A] flex lg:flex-col items-center justify-center gap-1.5 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7C3AED]"
        >
          <PanelRightOpen className="w-3.5 h-3.5 shrink-0" />
          <span className="font-sans text-[14px] font-medium lg:[writing-mode:vertical-rl] lg:rotate-180 whitespace-nowrap">
            {title}
          </span>
        </button>
      </div>
    );
  }

  return (
    <aside
      aria-label={title}
      className="w-full lg:w-64 xl:w-68 shrink-0 glass-panel rounded-2xl p-3 sm:p-3.5 space-y-2.5 text-[#0F172A] sim-scroll-pane max-h-[70vh] lg:max-h-[calc(100vh-152px)] overflow-y-auto"
    >
      {/* Compact Quiet Header Row */}
      <div className="flex items-center justify-between gap-1.5 pb-1.5 border-b border-[#E2E8F0]">
        <div className="flex items-center gap-1.5 min-w-0">
          <Sliders className="w-3.5 h-3.5 text-[#334155] shrink-0" />
          <h3 className="font-title text-[17px] font-semibold leading-[1.25] tracking-[-0.01em] text-[#334155] truncate">
            {title}
          </h3>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          {headerActions}
          {onReset && (
            <button
              type="button"
              onClick={onReset}
              className="p-1 rounded-md bg-transparent hover:bg-[#E2E8F0]/70 text-[#334155] hover:text-[#0F172A] transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7C3AED]"
              title="Reset parameters"
              aria-label="Reset parameters"
            >
              <RotateCcw className="w-3 h-3" />
            </button>
          )}
          {onToggleCollapse && (
            <button
              type="button"
              onClick={() => onToggleCollapse(true)}
              aria-expanded="true"
              className="p-1 rounded-md bg-transparent hover:bg-[#E2E8F0]/70 text-[#334155] hover:text-[#0F172A] transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7C3AED]"
              title="Collapse parameter panel"
              aria-label="Collapse parameter panel"
            >
              <PanelRightClose className="w-3 h-3" />
            </button>
          )}
        </div>
      </div>

      {/* Presets inside the compact parameter panel */}
      {Array.isArray(presets) && presets.length > 0 && onSelectPreset && (
        <div className="space-y-1">
          <label
            htmlFor="panel-preset-select"
            className="font-sans text-[14px] font-medium text-[#475569] block"
          >
            Presets
          </label>
          <select
            id="panel-preset-select"
            value={selectedPresetId}
            onChange={(e) => e.target.value && onSelectPreset(e.target.value)}
            className="w-full px-2.5 py-1.5 rounded-lg bg-[#FFFFFF] border border-[#CBD5E1] font-sans text-[14px] font-normal text-[#0F172A] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#7C3AED] cursor-pointer"
          >
            <option value="">Select a preset...</option>
            {presets.map((p) => (
              <option key={p.id} value={p.id}>
                {p.label}
              </option>
            ))}
          </select>
        </div>
      )}

      {children}
    </aside>
  );
}
