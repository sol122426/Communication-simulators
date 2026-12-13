import React, { useState } from 'react';
import {
  Play,
  Pause,
  RotateCcw,
  Sliders,
  Eye,
} from 'lucide-react';
import { degToRad, computeEuler } from './eulerMath.js';

function SafeNumberInput({ value, min, max, step = 1, onChange, className = '', suffix = '' }) {
  const [draftStr, setDraftStr] = useState(null);

  const commitValue = (rawStr) => {
    let parsed = parseFloat(rawStr);
    if (isNaN(parsed)) {
      parsed = value;
    }
    const clamped = Math.max(min, Math.min(max, parsed));
    const precision = step < 0.1 ? 2 : step < 1 ? 1 : 0;
    const rounded = parseFloat(clamped.toFixed(precision));
    setDraftStr(null);
    onChange(rounded);
  };

  const displayValue = draftStr !== null ? draftStr : String(value);

  return (
    <div className="relative inline-flex items-center">
      <input
        type="number"
        min={min}
        max={max}
        step={step}
        value={displayValue}
        onFocus={() => setDraftStr(String(value))}
        onChange={(e) => {
          setDraftStr(e.target.value);
          const parsed = parseFloat(e.target.value);
          if (!isNaN(parsed) && parsed >= min && parsed <= max) {
            onChange(parsed);
          }
        }}
        onBlur={(e) => commitValue(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter') {
            commitValue(e.currentTarget.value);
          }
        }}
        className={`w-20 sm:w-24 px-2 py-1 bg-[#FFFFFF] border border-[#CBD5E1] rounded-xl text-[14px] font-mono font-medium text-[#7C3AED] tabular-nums text-right focus:outline-none focus:border-[#7C3AED] ${className}`}
      />
      {suffix && (
        <span className="ml-1.5 text-[14px] font-mono font-medium text-[#7C3AED] select-none">
          {suffix}
        </span>
      )}
    </div>
  );
}

export default function ControlsOverlay({
  angleDeg,
  onAngleChange,
  speed,
  onSpeedChange,
  startAngle,
  onStartAngleChange,
  endAngle,
  onEndAngleChange,
  isAutoMode,
  onToggleAutoMode,
  isPlaying,
  onTogglePlay,
  onReset,
  cameraView,
  onCameraViewChange,
}) {
  const thetaRad = degToRad(angleDeg);
  const mathValues = computeEuler(thetaRad);

  const cosStr = mathValues.real >= 0 ? `+${mathValues.real.toFixed(4)}` : mathValues.real.toFixed(4);
  const sinStr = mathValues.imag >= 0 ? `+${mathValues.imag.toFixed(4)}` : mathValues.imag.toFixed(4);
  const sign = mathValues.imag >= 0 ? '+' : '-';
  const absSin = Math.abs(mathValues.imag).toFixed(4);

  return (
    <div className="w-full space-y-5 text-[#0F172A]">
      {/* Live Mathematical Readout Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <div className="p-4 rounded-2xl glass-row flex flex-col justify-between">
          <div className="font-sans text-[14px] font-medium text-[#475569]">
            Angle (θ)
          </div>
          <div className="mt-1.5 flex items-baseline justify-between">
            <span className="text-xl font-medium font-mono text-[#7C3AED] tabular-nums">
              {angleDeg.toFixed(1)}°
            </span>
            <span className="text-[13px] font-mono text-[#475569] tabular-nums">
              {thetaRad.toFixed(2)} rad
            </span>
          </div>
          <div className="mt-1 text-[13px] font-mono text-[#475569] tabular-nums">
            {(angleDeg / 180).toFixed(2)}π rad
          </div>
        </div>

        <div className="p-4 rounded-2xl glass-row flex flex-col justify-between">
          <div className="font-sans text-[14px] font-medium text-[#0369A1]">
            x = cos(θ)
          </div>
          <div className="mt-1.5 text-xl font-medium font-mono text-[#0F172A] tabular-nums">
            {cosStr}
          </div>
          <div className="mt-1 font-sans text-[13px] text-[#475569]">
            Real Axis (Horizontal)
          </div>
        </div>

        <div className="p-4 rounded-2xl glass-row flex flex-col justify-between">
          <div className="font-sans text-[14px] font-medium text-[#B45309]">
            y = sin(θ)
          </div>
          <div className="mt-1.5 text-xl font-medium font-mono text-[#0F172A] tabular-nums">
            {sinStr}
          </div>
          <div className="mt-1 font-sans text-[13px] text-[#475569]">
            Imaginary Axis (Vertical)
          </div>
        </div>

        <div className="p-4 rounded-2xl glass-row flex flex-col justify-between">
          <div className="font-sans text-[14px] font-medium text-[#475569]">
            Euler Value
          </div>
          <div className="mt-1.5 text-base font-medium font-mono text-[#7C3AED] truncate tabular-nums">
            {cosStr} {sign} j{absSin}
          </div>
          <div className="mt-1 text-[13px] font-mono text-[#475569]">
            e^(jθ) = cos(θ) + j·sin(θ)
          </div>
        </div>
      </div>

      {/* Primary Playback & Camera Controls */}
      <div className="p-4 rounded-3xl glass-panel flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onTogglePlay}
            className="flex items-center gap-1.5 px-4 py-2 rounded-full text-xs sm:text-sm font-semibold bg-[#8DC63F] hover:bg-[#99D348] text-[#1D2B05] transition-colors cursor-pointer"
          >
            {isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
            <span>{isPlaying ? 'Pause' : 'Play'}</span>
          </button>

          <button
            type="button"
            onClick={onReset}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-full font-sans text-[14px] font-medium bg-[#FFFFFF] hover:bg-[#F8FAFC] text-[#0F172A] border border-[#CBD5E1] transition-colors cursor-pointer"
          >
            <RotateCcw className="w-4 h-4 text-[#475569]" />
            <span>Reset</span>
          </button>

          <div className="inline-flex p-1 rounded-full bg-[#F1F5F9] border border-[#CBD5E1]">
            <button
              type="button"
              onClick={() => onToggleAutoMode(true)}
              className={`px-3 py-1 rounded-full font-sans text-[14px] font-medium transition-colors cursor-pointer ${
                isAutoMode ? 'bg-[#8DC63F] text-[#1D2B05] font-semibold' : 'text-[#475569] hover:text-[#0F172A]'
              }`}
            >
              Auto
            </button>
            <button
              type="button"
              onClick={() => onToggleAutoMode(false)}
              className={`px-3 py-1 rounded-full font-sans text-[14px] font-medium transition-colors cursor-pointer ${
                !isAutoMode ? 'bg-[#8DC63F] text-[#1D2B05] font-semibold' : 'text-[#475569] hover:text-[#0F172A]'
              }`}
            >
              Manual
            </button>
          </div>
        </div>

        <div className="flex items-center gap-1.5 flex-wrap">
          <span className="font-sans text-[14px] font-medium text-[#475569] mr-1 hidden sm:inline">
            <Eye className="w-3.5 h-3.5 inline mr-1" />
            View:
          </span>
          {[
            { id: 'isometric', label: '3D Isometric' },
            { id: 'circle', label: 'Circle (X-Y)' },
            { id: 'cosine', label: 'Top (X-Z Cos)' },
            { id: 'sine', label: 'Side (Y-Z Sin)' },
            { id: 'bottom', label: 'Bottom' },
            { id: 'back', label: 'Back' },
          ].map(({ id, label }) => (
            <button
              key={id}
              type="button"
              onClick={() => onCameraViewChange(id)}
              className={`px-3 py-1.5 rounded-full font-sans text-[14px] font-medium border transition-colors cursor-pointer ${
                cameraView === id
                  ? 'bg-[#8DC63F] border-[#8DC63F] text-[#1D2B05] font-semibold'
                  : 'bg-[#FFFFFF] border-[#CBD5E1] text-[#475569] hover:text-[#0F172A] hover:bg-[#F8FAFC]'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* Parameter Sliders */}
      <div className="p-5 rounded-3xl glass-panel space-y-5">
        <div className="flex items-center justify-between pb-2 border-b border-[#CBD5E1]">
          <div className="flex items-center gap-2">
            <Sliders className="w-4 h-4 text-[#7C3AED]" />
            <h3 className="font-title text-[17px] font-semibold leading-[1.25] text-[#334155]">
              Parameters
            </h3>
          </div>
          <span className="font-sans text-[14px] text-[#64748B]">
            Sliders + Numerical Inputs
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <label htmlFor="angle-slider" className="font-sans text-[14px] font-medium text-[#475569]">
                Angle θ
              </label>
              <SafeNumberInput value={angleDeg} min={0} max={360} step={0.5} onChange={onAngleChange} suffix="°" />
            </div>
            <input
              id="angle-slider"
              type="range"
              min={0}
              max={360}
              step={0.5}
              value={angleDeg}
              onChange={(e) => onAngleChange(parseFloat(e.target.value))}
              className="w-full"
            />
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <label htmlFor="speed-slider" className="font-sans text-[14px] font-medium text-[#475569]">
                Speed
              </label>
              <SafeNumberInput value={speed} min={0.1} max={5.0} step={0.1} onChange={onSpeedChange} suffix="×" />
            </div>
            <input
              id="speed-slider"
              type="range"
              min={0.1}
              max={3.0}
              step={0.1}
              value={speed}
              onChange={(e) => onSpeedChange(parseFloat(e.target.value))}
              className="w-full"
            />
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <label htmlFor="start-angle-slider" className="font-sans text-[14px] font-medium text-[#475569]">
                Start Angle
              </label>
              <SafeNumberInput value={startAngle} min={0} max={360} step={1} onChange={onStartAngleChange} suffix="°" />
            </div>
            <input
              id="start-angle-slider"
              type="range"
              min={0}
              max={360}
              step={1}
              value={startAngle}
              onChange={(e) => onStartAngleChange(parseFloat(e.target.value))}
              className="w-full"
            />
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <label htmlFor="end-angle-slider" className="font-sans text-[14px] font-medium text-[#475569]">
                End Angle
              </label>
              <SafeNumberInput value={endAngle} min={0} max={360} step={1} onChange={onEndAngleChange} suffix="°" />
            </div>
            <input
              id="end-angle-slider"
              type="range"
              min={0}
              max={360}
              step={1}
              value={endAngle}
              onChange={(e) => onEndAngleChange(parseFloat(e.target.value))}
              className="w-full"
            />
          </div>
        </div>

        <div className="pt-2 flex flex-wrap items-center gap-2">
          <span className="font-sans text-[14px] font-medium text-[#475569] mr-1">Quick Snap:</span>
          {[0, 45, 90, 180, 270, 360].map((deg) => (
            <button
              key={deg}
              type="button"
              onClick={() => onAngleChange(deg)}
              className={`px-3 py-1 rounded-full text-[14px] font-mono font-medium border transition-colors cursor-pointer tabular-nums ${
                Math.abs(angleDeg - deg) < 0.5
                  ? 'bg-[#8DC63F] border-[#8DC63F] text-[#1D2B05] font-semibold'
                  : 'bg-[#FFFFFF] border-[#CBD5E1] text-[#475569] hover:text-[#0F172A] hover:bg-[#F8FAFC]'
              }`}
            >
              {deg}°
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
