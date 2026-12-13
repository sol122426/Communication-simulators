import React, { useState } from 'react';
import { ArrowUpRight } from 'lucide-react';

/**
 * Clean inline SVG block + waveform diagram showing x(t) -> [h(t)] -> y(t).
 */
function ConvolutionFlowDiagram({ diagramType }) {
  const renderInputWave = () => {
    switch (diagramType) {
      case 'rc':
      case 'ma':
      case 'matched':
        return (
          <path
            d="M 12 46 L 24 46 L 24 22 L 54 22 L 54 46 L 68 46"
            fill="none"
            stroke="#2563EB"
            strokeWidth="2.2"
            strokeLinejoin="round"
          />
        );
      case 'delay':
      case 'amp':
        return (
          <path
            d="M 12 34 Q 24 14, 36 34 T 60 34 L 68 34"
            fill="none"
            stroke="#2563EB"
            strokeWidth="2.2"
            strokeLinecap="round"
          />
        );
      case 'impulse_reverb':
        return (
          <g>
            <line x1="12" y1="46" x2="68" y2="46" stroke="#2563EB" strokeWidth="1.2" opacity="0.4" />
            <line x1="30" y1="46" x2="30" y2="18" stroke="#2563EB" strokeWidth="2.4" />
            <polygon points="30,15 26,22 34,22" fill="#2563EB" />
          </g>
        );
      default:
        return null;
    }
  };

  const renderKernelWave = () => {
    switch (diagramType) {
      case 'rc':
      case 'impulse_reverb':
        return (
          <path
            d="M 120 46 L 128 46 L 128 20 Q 140 38, 166 45"
            fill="none"
            stroke="#EA580C"
            strokeWidth="2.2"
            strokeLinejoin="round"
          />
        );
      case 'ma':
      case 'matched':
        return (
          <path
            d="M 118 46 L 128 46 L 128 24 L 156 24 L 156 46 L 168 46"
            fill="none"
            stroke="#EA580C"
            strokeWidth="2.2"
            strokeLinejoin="round"
          />
        );
      case 'delay':
        return (
          <g>
            <line x1="118" y1="46" x2="168" y2="46" stroke="#EA580C" strokeWidth="1.2" opacity="0.4" />
            <line x1="150" y1="46" x2="150" y2="18" stroke="#EA580C" strokeWidth="2.4" />
            <polygon points="150,15 146,22 154,22" fill="#EA580C" />
          </g>
        );
      case 'amp':
        return (
          <g>
            <line x1="118" y1="46" x2="168" y2="46" stroke="#EA580C" strokeWidth="1.2" opacity="0.4" />
            <line x1="143" y1="46" x2="143" y2="18" stroke="#EA580C" strokeWidth="2.4" />
            <polygon points="143,15 139,22 147,22" fill="#EA580C" />
          </g>
        );
      default:
        return null;
    }
  };

  const renderOutputWave = () => {
    switch (diagramType) {
      case 'rc':
        return (
          <path
            d="M 216 46 L 226 46 Q 236 22, 254 22 Q 264 38, 276 45"
            fill="none"
            stroke="#16A34A"
            strokeWidth="2.2"
            strokeLinecap="round"
          />
        );
      case 'ma':
        return (
          <path
            d="M 216 46 L 224 46 L 236 24 L 254 24 L 266 46 L 276 46"
            fill="none"
            stroke="#16A34A"
            strokeWidth="2.2"
            strokeLinejoin="round"
          />
        );
      case 'matched':
        return (
          <path
            d="M 216 46 L 226 46 L 246 18 L 266 46 L 276 46"
            fill="none"
            stroke="#16A34A"
            strokeWidth="2.2"
            strokeLinejoin="round"
          />
        );
      case 'delay':
        return (
          <path
            d="M 216 34 L 228 34 Q 240 14, 252 34 T 276 34"
            fill="none"
            stroke="#16A34A"
            strokeWidth="2.2"
            strokeLinecap="round"
          />
        );
      case 'impulse_reverb':
        return (
          <path
            d="M 216 46 L 230 46 L 230 19 Q 244 37, 276 45"
            fill="none"
            stroke="#16A34A"
            strokeWidth="2.2"
            strokeLinejoin="round"
          />
        );
      case 'amp':
        return (
          <path
            d="M 216 34 Q 228 8, 240 34 T 264 34 L 276 34"
            fill="none"
            stroke="#16A34A"
            strokeWidth="2.2"
            strokeLinecap="round"
          />
        );
      default:
        return null;
    }
  };

  return (
    <div className="plot-stage-light px-2.5 py-2">
      <svg viewBox="0 0 288 66" className="w-full h-auto" aria-hidden="true">
        {/* Input Box */}
        <rect x="6" y="10" width="68" height="42" rx="6" fill="#FFFFFF" stroke="#CBD5E1" />
        {renderInputWave()}
        <text x="40" y="63" textAnchor="middle" fill="#2563EB" className="text-[11px] font-mono font-semibold">
          x(t)
        </text>

        {/* Arrow 1 (Convolution *) */}
        <line x1="77" y1="31" x2="105" y2="31" stroke="#475569" strokeWidth="1.4" />
        <polygon points="109,31 103,27.5 103,34.5" fill="#475569" />
        <text x="92" y="25" textAnchor="middle" fill="#7C3AED" className="text-[12px] font-mono font-bold">
          *
        </text>

        {/* System Kernel Box */}
        <rect x="111" y="10" width="64" height="42" rx="6" fill="#FFFFFF" stroke="#CBD5E1" />
        {renderKernelWave()}
        <text x="143" y="63" textAnchor="middle" fill="#EA580C" className="text-[11px] font-mono font-semibold">
          h(t)
        </text>

        {/* Arrow 2 (=) */}
        <line x1="178" y1="31" x2="204" y2="31" stroke="#475569" strokeWidth="1.4" />
        <polygon points="208,31 202,27.5 202,34.5" fill="#475569" />
        <text x="192" y="25" textAnchor="middle" fill="#475569" className="text-[12px] font-mono font-bold">
          =
        </text>

        {/* Output Box */}
        <rect x="210" y="10" width="72" height="42" rx="6" fill="#FFFFFF" stroke="#CBD5E1" />
        {renderOutputWave()}
        <text x="246" y="63" textAnchor="middle" fill="#16A34A" className="text-[11px] font-mono font-semibold">
          y(t)
        </text>
      </svg>
    </div>
  );
}

const EE_APPLICATIONS = [
  {
    id: 'ee-rc-filter',
    category: 'Analog Circuits',
    title: 'RC Low-Pass Filter Smoothing',
    diagramType: 'rc',
    summary:
      'Turns sharp digital voltage pulses into smooth charging and discharging curves in power supplies and analog circuits.',
    inputDesc: 'Voltage pulse x(t) switching ON then OFF.',
    kernelDesc: 'RC circuit decay h(t) = K·e^(−αt)u(t).',
    outputDesc: 'Capacitor voltage rises exponentially while ON and discharges smoothly once OFF.',
    preset: { inputType: 'rect', pulseWidth: 3.5, systemType: 'exponential', decayRate: 0.7, evalTime: 3.0 },
    presetLabel: 'Load RC Filter Example',
  },
  {
    id: 'ee-sensor-ma',
    category: 'Signal Filtering',
    title: 'Sensor Moving-Average Denoising',
    diagramType: 'ma',
    summary:
      'Averages recent sensor readings over a sliding window to remove sudden glitches and high-frequency measurement jitter.',
    inputDesc: 'Pulse or noisy step signal x(t) from a sensor.',
    kernelDesc: 'Flat averaging window h(t) of width W_h.',
    outputDesc: 'Sharp edges become smooth linear ramps (trapezoid), filtering out fast spikes.',
    preset: { inputType: 'rect', pulseWidth: 3.0, systemType: 'moving_average', windowSize: 4.0, evalTime: 2.5 },
    presetLabel: 'Load Moving Average Example',
  },
  {
    id: 'ee-radar-matched',
    category: 'Comms & Radar',
    title: 'Radar Pulse Detection (Matched Filter)',
    diagramType: 'matched',
    summary:
      'Detects weak returning radar or sonar echoes buried in noise by producing a sharp peak at the exact echo arrival time.',
    inputDesc: 'Reflected rectangular radar pulse x(t).',
    kernelDesc: 'Matched window h(t) of equal width (W_h = W_x).',
    outputDesc: 'Convolution peaks sharply in a triangle exactly when the echo and template align.',
    preset: { inputType: 'rect', pulseWidth: 3.0, systemType: 'moving_average', windowSize: 3.0, evalTime: 3.0 },
    presetLabel: 'Load Matched Filter Peak',
  },
  {
    id: 'ee-transmission-delay',
    category: 'Comms & Interconnects',
    title: 'Cable & PCB Trace Delay',
    diagramType: 'delay',
    summary:
      'Models how long coaxial cables, optical fibers, and PCB traces delay a signal by propagation time D without distorting its shape.',
    inputDesc: 'Transmitted sinusoidal or data waveform x(t).',
    kernelDesc: 'Shifted impulse h(t) = K·δ(t − D).',
    outputDesc: 'Sifting property shifts the entire input forward to y(t) = K·x(t − D).',
    preset: { inputType: 'sine', systemType: 'delay', delay: 3.0, evalTime: 4.0 },
    presetLabel: 'Load Cable Delay Example',
  },
  {
    id: 'ee-impulse-probe',
    category: 'Analog Circuits',
    title: 'Measuring Unknown System Response',
    diagramType: 'impulse_reverb',
    summary:
      'Injecting a very short test spike into an amplifier, filter, or acoustic room reveals its complete impulse response h(t).',
    inputDesc: 'Short calibration impulse x(t) = A·δ(t − t₀).',
    kernelDesc: 'Unknown LTI circuit or room h(t).',
    outputDesc: 'Convolution outputs y(t) = A·h(t − t₀), directly exposing the system behavior.',
    preset: { inputType: 'impulse', systemType: 'exponential', decayRate: 0.6, evalTime: 2.0 },
    presetLabel: 'Load Impulse Probe Example',
  },
  {
    id: 'ee-amp-gain',
    category: 'Analog Circuits',
    title: 'Precision Op-Amp Scaling Stage',
    diagramType: 'amp',
    summary:
      'Boosts weak millivolt transducer signals cleanly to ADC-friendly levels with no time lag or waveform distortion.',
    inputDesc: 'Weak analog sensor waveform x(t).',
    kernelDesc: 'Memoryless gain impulse h(t) = K·δ(t).',
    outputDesc: 'Instantaneous scaled replica y(t) = K·x(t) with zero phase shift.',
    preset: { inputType: 'sine', systemType: 'gain', evalTime: 3.0 },
    presetLabel: 'Load Amplifier Stage',
  },
];

const CATEGORIES = ['All', 'Analog Circuits', 'Signal Filtering', 'Comms & Radar', 'Comms & Interconnects'];

/**
 * Clear, practical electrical engineering applications view exclusively for Module 1.4.
 */
export default function ConvolutionApplicationsView({ onLoadPreset }) {
  const [selectedCategory, setSelectedCategory] = useState('All');

  const visibleApps =
    selectedCategory === 'All'
      ? EE_APPLICATIONS
      : EE_APPLICATIONS.filter((app) => app.category === selectedCategory);

  return (
    <div className="space-y-4">
      <div className="bg-[#FFFFFF] border border-[#E2E8F0] rounded-2xl shadow-[0_4px_16px_rgba(15,23,42,0.05)] px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h3 className="font-title text-[17px] font-semibold leading-[1.25] tracking-[-0.01em] text-[#0F172A]">
            Electrical Engineering Applications of Convolution
          </h3>
          <p className="font-sans text-[14px] text-[#475569] leading-[1.5] mt-0.5">
            Every linear time-invariant circuit or filter produces its output <span className="font-mono text-[#0F172A]">y(t) = x(t) * h(t)</span> by convolving the input with its impulse response.
          </p>
        </div>

        <div className="inline-flex flex-wrap items-center gap-1 bg-[#F8FAFC] p-1 rounded-xl border border-[#CBD5E1] self-start sm:self-auto">
          {CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setSelectedCategory(cat)}
              className={`px-2.5 py-1 rounded-lg font-sans text-[14px] font-medium transition-colors cursor-pointer whitespace-nowrap ${
                selectedCategory === cat
                  ? 'bg-[#EDE9FE] text-[#6D28D9]'
                  : 'text-[#475569] hover:text-[#0F172A] hover:bg-[#F1F5F9]'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        {visibleApps.map((app) => (
          <article
            key={app.id}
            className="glass-panel rounded-2xl p-5 flex flex-col justify-between gap-3.5 text-[#0F172A] transition-all"
          >
            <div className="space-y-3">
              <div>
                <span className="font-sans text-[13px] font-medium text-[#7C3AED]">
                  {app.category}
                </span>
                <h4 className="font-title text-[17px] font-semibold leading-[1.25] tracking-[-0.01em] text-[#334155] mt-0.5">
                  {app.title}
                </h4>
              </div>

              <ConvolutionFlowDiagram diagramType={app.diagramType} />

              <p className="font-sans text-[14px] text-[#475569] leading-[1.5]">{app.summary}</p>

              <div className="glass-row rounded-2xl p-3 space-y-1.5 font-sans text-[14px] leading-[1.5]">
                <div>
                  <span className="font-mono font-medium text-[#2563EB]">x(t): </span>
                  <span className="text-[#475569]">{app.inputDesc}</span>
                </div>
                <div>
                  <span className="font-mono font-medium text-[#EA580C]">h(t): </span>
                  <span className="text-[#475569]">{app.kernelDesc}</span>
                </div>
                <div>
                  <span className="font-mono font-medium text-[#16A34A]">y(t): </span>
                  <span className="text-[#475569]">{app.outputDesc}</span>
                </div>
              </div>
            </div>

            {onLoadPreset && (
              <button
                type="button"
                onClick={() => onLoadPreset(app.preset)}
                className="w-full inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-full bg-[#7C3AED] hover:bg-[#6D28D9] font-sans text-[14px] font-medium text-[#FFFFFF] transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7C3AED]"
              >
                <span>{app.presetLabel}</span>
                <ArrowUpRight className="w-4 h-4" />
              </button>
            )}
          </article>
        ))}
      </div>
    </div>
  );
}
