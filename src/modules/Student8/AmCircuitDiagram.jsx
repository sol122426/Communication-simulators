import React from 'react';
import ChartBox from '../../components/platform/ChartBox.jsx';

/**
 * Graph-First visual schematic of the Diode-RC Envelope Detector.
 */
export default function AmCircuitDiagram({
  minHeightClass = 'h-[285px] sm:h-[310px] lg:h-[335px]',
}) {
  const width = 440;

  return (
    <ChartBox
      title="Envelope Detector Circuit"
      minHeightClass={minHeightClass}
      disablePanZoom
      legend={
        <span className="font-mono text-[12px] text-[#475569]">
          Diode-RC Stage · Half-wave rectification &amp; low-pass hold
        </span>
      }
    >
      <div className="w-full h-full flex-1 min-h-0 overflow-hidden flex items-center justify-center">
        <svg
          viewBox={`0 -28 ${width} 196`}
          preserveAspectRatio="xMidYMid meet"
          className="w-full h-full select-none font-sans block"
        >
          {/* Input Terminal: s(t) */}
          <circle cx="52" cy="58" r="5" fill="#7C3AED" />
          <text x="52" y="34" textAnchor="middle" fill="#7C3AED" className="text-[13px] font-sans font-semibold">
            s(t) Input
          </text>
          <text x="52" y="80" textAnchor="middle" className="text-[12px] font-mono font-medium fill-[#475569]">
            AM Signal
          </text>

          {/* Wire to Diode */}
          <line x1="57" y1="58" x2="126" y2="58" stroke="#0F172A" strokeWidth="2.0" />

          {/* Diode Symbol */}
          <g transform="translate(126, 42)">
            <polygon
              points="0,4 0,28 26,16"
              fill="#FFFFFF"
              stroke="#0F172A"
              strokeWidth="2.2"
            />
            <line
              x1="26"
              y1="4"
              x2="26"
              y2="28"
              stroke="#0F172A"
              strokeWidth="2.8"
            />
            <text x="13" y="-7" textAnchor="middle" className="text-[13px] font-sans font-medium fill-[#0F172A]">
              Diode (D)
            </text>
          </g>

          {/* Wire from Diode to RC Node */}
          <line x1="152" y1="58" x2="242" y2="58" stroke="#0F172A" strokeWidth="2.0" />

          {/* Node V_C */}
          <circle cx="242" cy="58" r="4.5" fill="#0284C7" />
          <text x="242" y="34" textAnchor="middle" className="text-[13px] font-mono font-medium fill-[#0284C7]">
            Node V_C
          </text>

          {/* Capacitor Branch */}
          <line x1="242" y1="58" x2="242" y2="78" stroke="#0F172A" strokeWidth="2.0" />
          <g transform="translate(226, 78)">
            <line x1="0" y1="3" x2="32" y2="3" stroke="#0F172A" strokeWidth="2.6" strokeLinecap="round" />
            <line x1="0" y1="10" x2="32" y2="10" stroke="#0F172A" strokeWidth="2.6" strokeLinecap="round" />
            <text x="38" y="11" className="text-[13px] font-mono font-medium fill-[#0F172A]">
              C
            </text>
          </g>
          <line x1="242" y1="88" x2="242" y2="122" stroke="#0F172A" strokeWidth="2.0" />

          {/* Resistor Branch */}
          <line x1="242" y1="58" x2="322" y2="58" stroke="#0F172A" strokeWidth="2.0" />
          <line x1="322" y1="58" x2="322" y2="72" stroke="#0F172A" strokeWidth="2.0" />
          <g transform="translate(316, 72)">
            <path
              d="M 6 0 L 6 5 L 0 9 L 12 14 L 0 19 L 12 24 L 0 29 L 6 33 L 6 38"
              fill="none"
              stroke="#0F172A"
              strokeWidth="2.0"
              strokeLinejoin="round"
            />
            <text x="18" y="23" className="text-[13px] font-mono font-medium fill-[#0F172A]">
              R
            </text>
          </g>
          <line x1="322" y1="110" x2="322" y2="122" stroke="#0F172A" strokeWidth="2.0" />

          {/* Ground Bus */}
          <line x1="212" y1="122" x2="350" y2="122" stroke="#0F172A" strokeWidth="2.0" />
          <g transform="translate(281, 122)">
            <line x1="0" y1="0" x2="0" y2="6" stroke="#0F172A" strokeWidth="2.0" />
            <line x1="-11" y1="6" x2="11" y2="6" stroke="#0F172A" strokeWidth="2.0" />
            <line x1="-7" y1="10" x2="7" y2="10" stroke="#0F172A" strokeWidth="1.8" />
            <line x1="-3.5" y1="14" x2="3.5" y2="14" stroke="#0F172A" strokeWidth="1.6" />
            <text x="16" y="14" className="text-[12px] fill-[#475569] font-mono font-medium">
              GND
            </text>
          </g>

          {/* Wire to Output Terminal */}
          <line x1="322" y1="58" x2="384" y2="58" stroke="#0D9488" strokeWidth="2.3" />
          <circle cx="388" cy="58" r="5" fill="#0D9488" />
          <text x="388" y="34" textAnchor="middle" fill="#0D9488" className="text-[13px] font-sans font-semibold">
            m(t) Output
          </text>
          <text x="388" y="80" textAnchor="middle" className="text-[12px] font-mono font-medium fill-[#475569]">
            Recovered
          </text>
        </svg>
      </div>
    </ChartBox>
  );
}
