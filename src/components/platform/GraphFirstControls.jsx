import React, { useState, useEffect, useCallback } from 'react';
import { Play, Pause, RotateCcw, SlidersHorizontal, X } from 'lucide-react';

const STORAGE_KEY = 'sss_more_params_open';

/**
 * Persistent state hook for the right-hand "More parameters" drawer.
 * Closed by default; remembers open/closed state in localStorage.
 */
export function useMoreParametersDrawer() {
  const [isDrawerOpen, setIsDrawerOpen] = useState(() => {
    try {
      return window.localStorage.getItem(STORAGE_KEY) === 'true';
    } catch {
      return false;
    }
  });

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, String(isDrawerOpen));
    } catch {
      // Ignore storage failures
    }
  }, [isDrawerOpen]);

  const toggleDrawer = useCallback(() => {
    setIsDrawerOpen((prev) => !prev);
  }, []);

  return { isDrawerOpen, setIsDrawerOpen, toggleDrawer };
}

/**
 * Single slim bottom control bar (52px tall, bg #F1F5F9, border-radius 12px)
 * holding Play/Pause, preset dropdown, 1-2 main sliders, speed selector, and More parameters button.
 */
export function BottomControlBar({
  isPlaying,
  onTogglePlay,
  playLabel,
  pauseLabel,
  presets = null,
  selectedPreset = '',
  onSelectPreset = null,
  presetLabel = 'Preset',
  sliders = [],
  speed = 1,
  onSpeedChange = null,
  speedOptions = [0.5, 1, 1.5, 2],
  extraControls = null,
  isDrawerOpen = false,
  onToggleDrawer = null,
  drawerButtonLabel = 'More parameters',
}) {
  return (
    <div
      data-bottom-control-bar="true"
      className="w-full min-h-[48px] bg-[#F1F5F9] border border-[#CBD5E1] rounded-[12px] px-3 py-1.5 shadow-xs flex flex-wrap items-center justify-between gap-x-4 gap-y-2 shrink-0 mt-auto"
    >
      {/* Left: Play/Pause + Preset */}
      <div className="flex items-center gap-2 shrink-0 max-w-full">
        {onTogglePlay && (
          <button
            type="button"
            onClick={onTogglePlay}
            className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg bg-[#7C3AED] hover:bg-[#6D28D9] text-[#FFFFFF] font-sans text-[13px] font-medium transition-colors cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7C3AED] focus-visible:ring-offset-1 shrink-0"
          >
            {isPlaying ? (
              <>
                <Pause className="w-3.5 h-3.5 shrink-0" />
                <span>{pauseLabel || 'Pause'}</span>
              </>
            ) : (
              <>
                <Play className="w-3.5 h-3.5 shrink-0" />
                <span>{playLabel || 'Play'}</span>
              </>
            )}
          </button>
        )}

        {Array.isArray(presets) && presets.length > 0 && onSelectPreset && (
          <label className="inline-flex items-center gap-1.5 text-[13px] font-sans font-medium text-[#475569] min-w-0">
            <span className="hidden xl:inline shrink-0">{presetLabel}</span>
            <select
              aria-label={presetLabel}
              value={selectedPreset}
              onChange={(e) => onSelectPreset(e.target.value)}
              className="h-8 px-2.5 rounded-lg bg-[#FFFFFF] border border-[#CBD5E1] font-sans text-[13px] font-medium text-[#0F172A] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7C3AED]"
            >
              {presets.map((p) => (
                <option key={p.value ?? p.id} value={p.value ?? p.id}>
                  {p.label}
                </option>
              ))}
            </select>
          </label>
        )}
      </div>

      {/* Center: 1 or 2 Main Sliders with #7C3AED tabular-nums readouts (never overlaps neighbors) */}
      {Array.isArray(sliders) && sliders.length > 0 && (
        <div
          className={`flex flex-wrap items-center gap-x-4 gap-y-1.5 min-w-0 w-full sm:w-auto max-w-full justify-center ${
            sliders.length > 1 ? 'flex-[1_1_450px]' : 'flex-[1_1_230px]'
          }`}
        >
          {sliders.slice(0, 2).map((s) => (
            <div
              key={s.id || s.label}
              className="flex items-center gap-2 min-w-[215px] flex-[1_1_225px] max-w-full sm:max-w-[360px] w-full sm:w-auto"
            >
              <label
                htmlFor={s.id}
                className="font-sans text-[13px] font-medium text-[#475569] whitespace-nowrap shrink-0"
              >
                {s.label}
              </label>
              <input
                id={s.id}
                type="range"
                min={s.min}
                max={s.max}
                step={s.step ?? 'any'}
                value={s.value}
                onChange={(e) => s.onChange(Number(e.target.value))}
                className="flex-1 min-w-[56px] w-0 cursor-pointer"
              />
              <span className="font-mono text-[13px] font-medium text-[#7C3AED] tabular-nums whitespace-nowrap shrink-0 min-w-[44px] text-right">
                {s.displayValue ?? s.value}
              </span>
            </div>
          ))}
        </div>
      )}

      {/* Right: Extra compact actions + Speed + More parameters */}
      <div className="flex flex-wrap items-center gap-2 shrink-0 ml-auto">
        {extraControls}

        {onSpeedChange && (
          <div className="inline-flex items-center gap-1 bg-[#FFFFFF] border border-[#CBD5E1] rounded-lg px-2 h-8">
            <span className="font-sans text-[12px] font-medium text-[#64748B] hidden sm:inline">
              Speed
            </span>
            <select
              aria-label="Playback speed"
              value={speed}
              onChange={(e) => onSpeedChange(Number(e.target.value))}
              className="bg-transparent font-mono text-[13px] font-medium text-[#7C3AED] tabular-nums cursor-pointer focus:outline-none"
            >
              {speedOptions.map((opt) => (
                <option key={opt} value={opt}>
                  {opt}×
                </option>
              ))}
            </select>
          </div>
        )}

        {onToggleDrawer && (
          <button
            type="button"
            onClick={onToggleDrawer}
            aria-expanded={isDrawerOpen}
            className={`inline-flex items-center gap-1.5 h-8 px-3 rounded-lg border font-sans text-[13px] font-medium transition-colors cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7C3AED] ${
              isDrawerOpen
                ? 'bg-[#EDE9FE] border-[#C4B5FD] text-[#6D28D9]'
                : 'bg-[#FFFFFF] hover:bg-[#E2E8F0]/50 border-[#CBD5E1] text-[#0F172A]'
            }`}
          >
            <SlidersHorizontal className="w-3.5 h-3.5 shrink-0" />
            <span>{drawerButtonLabel}</span>
          </button>
        )}
      </div>
    </div>
  );
}

/**
 * Right-hand 320px parameter drawer, closed by default, holding all secondary sliders,
 * toggles, custom expressions, audio tools, and live metrics.
 */
export function ParameterDrawer({
  isOpen,
  onClose,
  title = 'Parameters',
  onReset = null,
  children,
}) {
  useEffect(() => {
    if (!isOpen) return undefined;
    const handleKey = (e) => {
      if (e.key === 'Escape') {
        onClose?.();
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <aside
      aria-label={title}
      className="fixed top-12 right-0 bottom-0 z-40 w-[320px] max-w-[92vw] bg-[#FFFFFF] border-l border-[#E2E8F0] shadow-[-8px_0_28px_rgba(15,23,42,0.1)] flex flex-col text-[#0F172A]"
    >
      <div className="h-11 px-4 border-b border-[#E2E8F0] flex items-center justify-between gap-2 shrink-0 bg-[#F8FAFC]">
        <h3 className="font-title text-[15px] font-semibold text-[#0F172A]">
          {title}
        </h3>
        <div className="flex items-center gap-1 shrink-0">
          {onReset && (
            <button
              type="button"
              onClick={onReset}
              title="Reset parameters"
              className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-[12px] font-sans font-medium text-[#475569] hover:text-[#0F172A] hover:bg-[#E2E8F0]/60 transition-colors cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reset</span>
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            aria-label="Close parameters drawer"
            className="inline-flex items-center justify-center w-7 h-7 rounded-md text-[#475569] hover:text-[#0F172A] hover:bg-[#E2E8F0]/60 transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        {children}
      </div>
    </aside>
  );
}
