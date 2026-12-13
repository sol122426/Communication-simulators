import React, { useMemo } from 'react';
import katex from 'katex';
import {
  ChevronDown,
  ChevronRight,
  Lightbulb,
  Play,
  Pause,
} from 'lucide-react';
import { useWorkspaceNav } from './WorkspaceNavContext.jsx';

export const CHART_COLORS = {
  primary: '#7C3AED',
  secondary: '#0D9488',
  tertiary: '#0284C7',
  accentOrange: '#EA580C',
  success: '#16A34A',
  danger: '#DC2626',
  grid: '#E2E8F0',
  axis: '#64748B',
  plotBg: '#F8F9FC',
};

export function FormulaMath({ math, display = false, className = '' }) {
  const html = useMemo(() => {
    if (!math) return '';
    try {
      return katex.renderToString(math, {
        throwOnError: false,
        displayMode: display,
      });
    } catch {
      return math;
    }
  }, [math, display]);

  return (
    <span
      className={`text-[#0F172A] ${display ? 'block overflow-x-auto py-0.5' : 'inline-block'} ${className}`}
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
}

/**
 * Two-Zone Sandbox Grid:
 * Left/Top (order-1 on all screen sizes): Graph Stage
 * Right/Bottom (order-2): Compact Parameter Control Panel (240px-255px on lg+)
 */
export function SimMainRow({ children, className = '' }) {
  const { showParameters = true } = useWorkspaceNav();
  return (
    <div
      className={
        showParameters
          ? `w-full grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_230px] xl:grid-cols-[minmax(0,1fr)_242px] gap-3.5 items-start ${className}`
          : 'w-full grid grid-cols-1 gap-3.5 items-start'
      }
    >
      {children}
    </div>
  );
}

export function SimGraphsColumn({ children, className = '' }) {
  const { isExpanded = false } = useWorkspaceNav();
  return (
    <div
      className={`min-w-0 w-full order-1 flex flex-col gap-3.5 [&>*]:shrink-0 ${
        isExpanded
          ? 'overflow-visible pr-0'
          : 'sim-scroll-pane max-h-[70vh] lg:max-h-[calc(100vh-152px)] overflow-y-auto pr-1.5'
      } ${className}`}
    >
      {children}
    </div>
  );
}

export function SimGraphsPair({ children, className = '' }) {
  return (
    <div className={`min-w-0 w-full grid grid-cols-1 md:grid-cols-2 gap-3.5 items-stretch ${className}`}>
      {children}
    </div>
  );
}

export function SimAsidePanel({ ariaLabel = 'Simulation Parameters', children, className = '' }) {
  const { showParameters = true, isExpanded = false } = useWorkspaceNav();
  if (!showParameters) return null;
  return (
    <aside
      aria-label={ariaLabel}
      className={`min-w-0 w-full order-2 bg-[#FFFFFF] border border-[#E5E7EB] rounded-2xl p-3.5 space-y-3.5 text-[#0F172A] shadow-[0_1px_2px_rgba(15,23,42,0.03)] sim-scroll-pane ${
        isExpanded
          ? 'lg:sticky lg:top-14 max-h-[calc(100vh-76px)] overflow-y-auto'
          : 'max-h-[70vh] lg:max-h-[calc(100vh-152px)] overflow-y-auto'
      } ${className}`}
    >
      {children}
    </aside>
  );
}

export function AsideSection({ title = null, divider = false, children, className = '' }) {
  return (
    <div className={`${divider ? 'border-t border-[#F1F5F9] pt-3.5' : ''} space-y-2.5 ${className}`}>
      {title && (
        <h2 className="font-title text-[15px] font-bold text-[#0F172A] leading-tight">
          {title}
        </h2>
      )}
      {children}
    </div>
  );
}

export function ParamChoiceGrid({
  options = [],
  value,
  onChange,
  cols = 2,
  ariaLabel = 'Select option',
}) {
  const gridCls =
    cols === 3
      ? 'grid-cols-3'
      : cols === 1
      ? 'grid-cols-1'
      : 'grid-cols-2';

  return (
    <div className={`grid ${gridCls} gap-1.5`} role="group" aria-label={ariaLabel}>
      {options.map((opt) => {
        const isActive = opt.id === value;
        return (
          <button
            key={opt.id}
            type="button"
            onClick={() => onChange(opt.id)}
            title={opt.title || opt.label}
            className={`px-2.5 py-1.5 rounded-xl border font-sans text-[12.5px] font-semibold text-left truncate transition-all duration-150 cursor-pointer active:scale-[0.98] ${
              isActive
                ? 'border-[#7C3AED] bg-[#F5F3FF] text-[#6D28D9]'
                : 'border-[#E2E8F0] bg-[#FFFFFF] text-[#334155] hover:border-[#C4B5FD] hover:bg-[#F5F3FF] hover:text-[#6D28D9] active:bg-[#EDE9FE]'
            }`}
          >
            {opt.shortLabel || opt.label}
          </button>
        );
      })}
    </div>
  );
}

export function ParamSlider({
  id,
  label,
  symbol = null,
  min,
  max,
  step = 'any',
  value,
  onChange,
  displayValue,
}) {
  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between gap-2">
        <label
          htmlFor={id}
          className="font-sans text-[13px] font-medium text-[#1E293B] truncate"
        >
          {label}
          {symbol && <span className="text-[#7C3AED] font-semibold ml-1">{symbol}</span>}
        </label>
        <span className="px-2 py-0.5 rounded-md bg-[#F5F3FF] border border-[#DDD6FE] font-mono text-[12px] font-bold text-[#6D28D9] tabular-nums shrink-0">
          {displayValue ?? value}
        </span>
      </div>
      <input
        id={id}
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="w-full cursor-pointer"
      />
    </div>
  );
}

export function PlaybackControlRow({
  isPlaying,
  onTogglePlay,
  playLabel = 'Play',
  pauseLabel = 'Pause',
  speed = null,
  onSpeedChange = null,
  speedOptions = [0.5, 1, 1.5, 2],
  extraButton = null,
}) {
  return (
    <div className="flex items-center gap-1.5">
      <div className="flex-1 inline-flex items-center rounded-xl border border-[#E2E8F0] bg-[#FFFFFF] overflow-hidden min-w-0">
        <button
          type="button"
          onClick={onTogglePlay}
          className={`flex-1 inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 font-sans text-[12.5px] font-semibold transition-all duration-150 cursor-pointer active:scale-[0.98] ${
            isPlaying
              ? 'bg-[#F5F3FF] text-[#6D28D9]'
              : 'text-[#334155] hover:bg-[#F5F3FF] hover:text-[#6D28D9]'
          }`}
        >
          {isPlaying ? <Pause className="w-3.5 h-3.5 shrink-0" /> : <Play className="w-3.5 h-3.5 shrink-0" />}
          <span>{isPlaying ? pauseLabel : playLabel}</span>
        </button>
        {onSpeedChange && speed !== null && (
          <select
            aria-label="Playback speed"
            value={speed}
            onChange={(e) => onSpeedChange(Number(e.target.value))}
            className="border-l border-[#E2E8F0] px-2 py-1.5 font-mono text-[12px] font-semibold text-[#334155] bg-[#FFFFFF] hover:bg-[#F5F3FF] hover:text-[#6D28D9] cursor-pointer focus:outline-none shrink-0"
          >
            {speedOptions.map((opt) => (
              <option key={opt} value={opt}>
                {opt}×
              </option>
            ))}
          </select>
        )}
      </div>
      {extraButton}
    </div>
  );
}

export function MoreParamsSection({ isOpen, onToggle, label = 'More parameters', children }) {
  return (
    <div className="pt-3 border-t border-[#F1F5F9]">
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={isOpen}
        className="w-full flex items-center justify-between px-2 py-1.5 rounded-lg font-sans text-[13.5px] font-semibold text-[#334155] hover:bg-[#F5F3FF] hover:text-[#6D28D9] active:bg-[#EDE9FE] transition-all duration-150 cursor-pointer text-left"
      >
        <span>{label}</span>
        {isOpen ? (
          <ChevronDown className="w-4 h-4 shrink-0 text-[#64748B]" />
        ) : (
          <ChevronRight className="w-4 h-4 shrink-0 text-[#64748B]" />
        )}
      </button>

      {isOpen && <div className="pt-3.5 space-y-3.5">{children}</div>}
    </div>
  );
}

export function ToggleChipButton({ active, onClick, children, className = '' }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={`inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-xl border font-sans text-[12px] font-semibold transition-all duration-150 cursor-pointer active:scale-[0.98] ${
        active
          ? 'border-[#7C3AED] bg-[#F5F3FF] text-[#6D28D9]'
          : 'border-[#E2E8F0] bg-[#FFFFFF] text-[#334155] hover:border-[#C4B5FD] hover:bg-[#F5F3FF] hover:text-[#6D28D9] active:bg-[#EDE9FE]'
      } ${className}`}
    >
      {children}
    </button>
  );
}

export function MetricTile({ label, value, valueColor = '#0F172A' }) {
  return (
    <div className="rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] px-2.5 py-2 min-w-0">
      <div className="font-sans text-[11.5px] text-[#64748B] truncate">{label}</div>
      <div
        className="font-mono text-[12.5px] font-semibold tabular-nums truncate"
        style={{ color: valueColor }}
      >
        {value}
      </div>
    </div>
  );
}

/**
 * Compact Boxed "What is happening?" card placed below the two-zone sandbox row.
 */
export function ExplanationBox({
  summary,
  formulaTex = null,
  formulaHtml = null,
  cards = [], // [{ title, text, dotColor }]
}) {
  return (
    <section
      aria-label="What is happening?"
      className="w-full bg-[#FFFFFF] border border-[#E5E7EB] rounded-2xl p-4 sm:p-5 shadow-[0_1px_2px_rgba(15,23,42,0.03)] space-y-3.5"
    >
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3 pb-3.5 border-b border-[#F1F5F9]">
        <div className="flex items-start gap-3 min-w-0 flex-1">
          <div className="w-8 h-8 rounded-lg bg-[#F5F3FF] border border-[#DDD6FE] text-[#6D28D9] flex items-center justify-center shrink-0 mt-0.5">
            <Lightbulb className="w-4 h-4" aria-hidden="true" />
          </div>
          <div className="min-w-0 space-y-1">
            <h3 className="font-title text-[17px] font-bold text-[#0F172A]">
              What is happening?
            </h3>
            <p className="font-sans text-[13.5px] sm:text-[14px] font-normal text-[#1E293B] leading-[1.55] max-w-4xl">
              {summary}
            </p>
          </div>
        </div>

        {(formulaTex || formulaHtml) && (
          <div className="rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] px-3.5 py-2 text-[13px] font-medium overflow-x-auto text-[#0F172A] shrink-0 max-w-full">
            {formulaHtml ? (
              <div dangerouslySetInnerHTML={{ __html: formulaHtml }} />
            ) : (
              <FormulaMath math={formulaTex} />
            )}
          </div>
        )}
      </div>

      {cards.length > 0 && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          {cards.map((c, idx) => (
            <div
              key={c.title || idx}
              className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC]/70 p-3 space-y-1"
            >
              <div className="inline-flex items-center gap-2">
                <span
                  className="w-2 h-2 rounded-full shrink-0"
                  style={{
                    backgroundColor:
                      c.dotColor ||
                      (idx === 0 ? '#7C3AED' : idx === 1 ? '#0D9488' : '#0284C7'),
                  }}
                />
                <h4 className="font-title text-[13.5px] font-bold text-[#0F172A]">
                  {c.title}
                </h4>
              </div>
              <p className="font-sans text-[13px] text-[#334155] leading-[1.5]">
                {c.text}
              </p>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
