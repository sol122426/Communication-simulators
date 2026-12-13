import React from 'react';
import {
  formatComponentSummary,
  formatSI,
  getComponentPinsWorld,
  rotateOffset,
} from './circuitTypes.js';

/**
 * Standard Electrical Engineering SVG Schematic Symbols
 * rendered in crisp slate ink (#0F172A) with primary purple selection (#7C3AED).
 */
export function SchematicSymbolGlyph({ comp, isSelected, isHovered }) {
  const strokeColor = isSelected ? '#7C3AED' : isHovered ? '#6D28D9' : '#0F172A';
  const accentFill = isSelected ? '#EDE9FE' : '#FFFFFF';
  const strokeW = isSelected ? 2.4 : 2;
  const rot = ((comp.rotation || 0) % 360 + 360) % 360;

  const renderShape = () => {
    switch (comp.type) {
      case 'resistor':
        return (
          <g>
            <line x1="-48" y1="0" x2="-22" y2="0" stroke={strokeColor} strokeWidth={strokeW} strokeLinecap="round" />
            <polyline
              points="-22,0 -18,-9 -11,9 -4,-9 3,9 10,-9 17,9 22,0"
              fill="none"
              stroke={strokeColor}
              strokeWidth={strokeW}
              strokeLinejoin="round"
              strokeLinecap="round"
            />
            <line x1="22" y1="0" x2="48" y2="0" stroke={strokeColor} strokeWidth={strokeW} strokeLinecap="round" />
          </g>
        );

      case 'capacitor':
        return (
          <g>
            <line x1="-48" y1="0" x2="-5" y2="0" stroke={strokeColor} strokeWidth={strokeW} strokeLinecap="round" />
            <line x1="-5" y1="-15" x2="-5" y2="15" stroke={strokeColor} strokeWidth={strokeW + 0.5} strokeLinecap="round" />
            <line x1="5" y1="-15" x2="5" y2="15" stroke={strokeColor} strokeWidth={strokeW + 0.5} strokeLinecap="round" />
            <line x1="5" y1="0" x2="48" y2="0" stroke={strokeColor} strokeWidth={strokeW} strokeLinecap="round" />
            <text x="-15" y="-9" fontSize="10" fontWeight="700" fill="#7C3AED" textAnchor="middle">
              +
            </text>
          </g>
        );

      case 'inductor':
        return (
          <g>
            <line x1="-48" y1="0" x2="-24" y2="0" stroke={strokeColor} strokeWidth={strokeW} strokeLinecap="round" />
            <path
              d="M -24 0 A 6 7 0 0 1 -12 0 A 6 7 0 0 1 0 0 A 6 7 0 0 1 12 0 A 6 7 0 0 1 24 0"
              fill="none"
              stroke={strokeColor}
              strokeWidth={strokeW}
              strokeLinecap="round"
            />
            <line x1="24" y1="0" x2="48" y2="0" stroke={strokeColor} strokeWidth={strokeW} strokeLinecap="round" />
          </g>
        );

      case 'dc_source':
        return (
          <g>
            <line x1="0" y1="-48" x2="0" y2="-18" stroke={strokeColor} strokeWidth={strokeW} strokeLinecap="round" />
            <circle cx="0" cy="0" r="18" fill={accentFill} stroke={strokeColor} strokeWidth={strokeW} />
            <line x1="0" y1="18" x2="0" y2="48" stroke={strokeColor} strokeWidth={strokeW} strokeLinecap="round" />
            <line x1="-4.5" y1="-8" x2="4.5" y2="-8" stroke="#7C3AED" strokeWidth="2" strokeLinecap="round" />
            <line x1="0" y1="-12.5" x2="0" y2="-3.5" stroke="#7C3AED" strokeWidth="2" strokeLinecap="round" />
            <line x1="-4.5" y1="8" x2="4.5" y2="8" stroke={strokeColor} strokeWidth="2" strokeLinecap="round" />
          </g>
        );

      case 'current_source':
        return (
          <g>
            <line x1="0" y1="-48" x2="0" y2="-18" stroke={strokeColor} strokeWidth={strokeW} strokeLinecap="round" />
            <circle cx="0" cy="0" r="18" fill={accentFill} stroke={strokeColor} strokeWidth={strokeW} />
            <line x1="0" y1="18" x2="0" y2="48" stroke={strokeColor} strokeWidth={strokeW} strokeLinecap="round" />
            <line x1="0" y1="11" x2="0" y2="-9" stroke="#7C3AED" strokeWidth="2" strokeLinecap="round" />
            <polyline points="-5,-4 0,-11 5,-4" fill="none" stroke="#7C3AED" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          </g>
        );

      case 'ac_source':
        return (
          <g>
            <line x1="0" y1="-48" x2="0" y2="-18" stroke={strokeColor} strokeWidth={strokeW} strokeLinecap="round" />
            <circle cx="0" cy="0" r="18" fill={accentFill} stroke={strokeColor} strokeWidth={strokeW} />
            <line x1="0" y1="18" x2="0" y2="48" stroke={strokeColor} strokeWidth={strokeW} strokeLinecap="round" />
            <path
              d="M -10 0 Q -5 -10, 0 0 T 10 0"
              fill="none"
              stroke="#7C3AED"
              strokeWidth="2.1"
              strokeLinecap="round"
            />
          </g>
        );

      case 'ground':
        return (
          <g>
            <line x1="0" y1="-24" x2="0" y2="0" stroke={strokeColor} strokeWidth={strokeW} strokeLinecap="round" />
            <line x1="-13" y1="0" x2="13" y2="0" stroke={strokeColor} strokeWidth={strokeW + 0.3} strokeLinecap="round" />
            <line x1="-8" y1="6" x2="8" y2="6" stroke={strokeColor} strokeWidth={strokeW} strokeLinecap="round" />
            <line x1="-3.5" y1="12" x2="3.5" y2="12" stroke={strokeColor} strokeWidth={strokeW} strokeLinecap="round" />
          </g>
        );

      case 'switch': {
        const closed = comp.params?.closed !== false;
        return (
          <g>
            <line x1="-48" y1="0" x2="-16" y2="0" stroke={strokeColor} strokeWidth={strokeW} strokeLinecap="round" />
            <line x1="16" y1="0" x2="48" y2="0" stroke={strokeColor} strokeWidth={strokeW} strokeLinecap="round" />
            <line
              x1="-15"
              y1="0"
              x2={closed ? '15' : '12'}
              y2={closed ? '0' : '-13'}
              stroke={closed ? '#16A34A' : '#7C3AED'}
              strokeWidth={2.6}
              strokeLinecap="round"
            />
            <circle cx="-16" cy="0" r="3.2" fill={accentFill} stroke={strokeColor} strokeWidth="1.8" />
            <circle cx="16" cy="0" r="3.2" fill={accentFill} stroke={strokeColor} strokeWidth="1.8" />
          </g>
        );
      }

      case 'diode':
        return (
          <g>
            <line x1="-48" y1="0" x2="-11" y2="0" stroke={strokeColor} strokeWidth={strokeW} strokeLinecap="round" />
            <polygon
              points="-11,-11 -11,11 11,0"
              fill={accentFill}
              stroke={strokeColor}
              strokeWidth={strokeW}
              strokeLinejoin="round"
            />
            <line x1="11" y1="-12" x2="11" y2="12" stroke={strokeColor} strokeWidth={strokeW + 0.6} strokeLinecap="round" />
            <line x1="11" y1="0" x2="48" y2="0" stroke={strokeColor} strokeWidth={strokeW} strokeLinecap="round" />
          </g>
        );

      case 'npn_bjt':
        return (
          <g>
            <circle cx="0" cy="0" r="24" fill={accentFill} fillOpacity="0.65" stroke={strokeColor} strokeWidth="1.5" />
            {/* Base */}
            <line x1="-48" y1="0" x2="-9" y2="0" stroke={strokeColor} strokeWidth={strokeW} strokeLinecap="round" />
            <line x1="-9" y1="-14" x2="-9" y2="14" stroke={strokeColor} strokeWidth={strokeW + 1} strokeLinecap="round" />
            {/* Collector */}
            <polyline points="-9,-6 24,-30 24,-48" fill="none" stroke={strokeColor} strokeWidth={strokeW} strokeLinecap="round" strokeLinejoin="round" />
            {/* Emitter */}
            <polyline points="-9,6 24,30 24,48" fill="none" stroke={strokeColor} strokeWidth={strokeW} strokeLinecap="round" strokeLinejoin="round" />
            {/* Emitter arrow */}
            <polygon points="15,23 9,14 19,16" fill="#7C3AED" />
          </g>
        );

      case 'opamp':
        return (
          <g>
            <line x1="-48" y1="-24" x2="-28" y2="-24" stroke={strokeColor} strokeWidth={strokeW} strokeLinecap="round" />
            <line x1="-48" y1="24" x2="-28" y2="24" stroke={strokeColor} strokeWidth={strokeW} strokeLinecap="round" />
            <line x1="34" y1="0" x2="48" y2="0" stroke={strokeColor} strokeWidth={strokeW} strokeLinecap="round" />
            <polygon
              points="-28,-34 -28,34 34,0"
              fill={accentFill}
              stroke={strokeColor}
              strokeWidth={strokeW}
              strokeLinejoin="round"
            />
            <text x="-18" y="-17" fontSize="13" fontWeight="700" fill="#16A34A" textAnchor="middle">
              +
            </text>
            <text x="-18" y="24" fontSize="14" fontWeight="700" fill="#7C3AED" textAnchor="middle">
              −
            </text>
          </g>
        );

      default:
        return null;
    }
  };

  // Label position offset outside component body (kept upright regardless of rotation)
  const isVerticalBody =
    comp.type === 'dc_source' ||
    comp.type === 'current_source' ||
    comp.type === 'ac_source' ||
    (rot === 90 || rot === 270);

  const labelOffset =
    comp.type === 'ground'
      ? { x: 0, y: 26, anchor: 'middle' }
      : comp.type === 'opamp'
      ? { x: 0, y: -42, anchor: 'middle' }
      : comp.type === 'npn_bjt'
      ? { x: -30, y: -26, anchor: 'end' }
      : isVerticalBody && rot === 0
      ? { x: 24, y: -4, anchor: 'start' }
      : isVerticalBody
      ? { x: 24, y: -4, anchor: 'start' }
      : { x: 0, y: -20, anchor: 'middle' };

  return (
    <g>
      <g transform={`rotate(${rot})`}>{renderShape()}</g>

      {comp.type !== 'ground' && (
        <g transform={`translate(${labelOffset.x}, ${labelOffset.y})`}>
          <text
            textAnchor={labelOffset.anchor}
            fontSize="11.5"
            fontWeight="700"
            fill={isSelected ? '#7C3AED' : '#0F172A'}
            className="select-none pointer-events-none"
          >
            {comp.label || comp.id}
          </text>
          <text
            y="13"
            textAnchor={labelOffset.anchor}
            fontSize="10"
            fontFamily='"JetBrains Mono", ui-monospace, monospace'
            fill="#475569"
            className="select-none pointer-events-none"
          >
            {formatComponentSummary(comp)}
          </text>
        </g>
      )}
    </g>
  );
}

/**
 * Live Voltage & Current annotations drawn next to solved components.
 */
export function ComponentTelemetryOverlay({ comp, resultRow }) {
  if (!resultRow || comp.type === 'ground' || comp.type === 'opamp' || comp.type === 'npn_bjt') {
    return null;
  }
  const pins = getComponentPinsWorld(comp);
  if (pins.length < 2) return null;

  const currentAbs = Math.abs(resultRow.current || 0);
  const currentSign = (resultRow.current || 0) >= 0 ? 1 : -1;
  const rot = ((comp.rotation || 0) % 360 + 360) % 360;
  const isHoriz =
    comp.type === 'dc_source' || comp.type === 'ac_source' || comp.type === 'current_source'
      ? rot === 90 || rot === 270
      : rot === 0 || rot === 180;

  const badgePos = isHoriz ? { x: 0, y: 24 } : { x: -24, y: 4 };
  const anchor = isHoriz ? 'middle' : 'end';

  // Polarity direction offset
  const p0 = rotateOffset(0, -14, rot);
  void p0;

  return (
    <g transform={`translate(${comp.x + badgePos.x}, ${comp.y + badgePos.y})`} className="pointer-events-none select-none">
      <text
        textAnchor={anchor}
        fontSize="10"
        fontFamily='"JetBrains Mono", ui-monospace, monospace'
        fontWeight="600"
        fill="#2563EB"
      >
        {`${currentSign >= 0 ? '→' : '←'} ${formatSI(currentAbs, 'A')}`}
      </text>
    </g>
  );
}
