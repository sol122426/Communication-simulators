import React, { useRef, useState, useCallback } from 'react';
import { TIME_MIN, TIME_MAX } from './stationarityMath.js';
import ChartBox, { usePlotSize } from '../../components/platform/ChartBox.jsx';
import { SvgPlayhead } from '../../components/platform/PlayheadContext.jsx';

const SUBSCRIPTS = ['₁', '₂', '₃', '₄'];

export default function RealizationsChart({
  traces,
  sampleTimes,
  timeColors,
  onChangeSampleTime,
  playheadNorm = 0,
}) {
  const svgRef = useRef(null);
  const [draggingIdx, setDraggingIdx] = useState(null);
  const [plotRef, { width, height }] = usePlotSize(560, 310);

  const padding = { top: 24, right: 14, bottom: 42, left: 46 };

  const plotW = Math.max(120, width - padding.left - padding.right);
  const plotH = Math.max(80, height - padding.top - padding.bottom);
  const trackGap = 10;
  const trackH = (plotH - trackGap * 3) / 4;
  const yBound = 2.9;

  const getX = useCallback(
    (t) => padding.left + ((t - TIME_MIN) / (TIME_MAX - TIME_MIN)) * plotW,
    [plotW, padding.left]
  );

  const getTrackY = useCallback(
    (trackIndex, val) => {
      const top = padding.top + trackIndex * (trackH + trackGap);
      const clamped = Math.max(-yBound, Math.min(yBound, val));
      return top + (0.5 - clamped / (2 * yBound)) * trackH;
    },
    [padding.top, trackH, trackGap]
  );

  const clientXToTime = useCallback(
    (clientX) => {
      if (!svgRef.current) return 0;
      const rect = svgRef.current.getBoundingClientRect();
      const scaleX = width / rect.width;
      const svgX = (clientX - rect.left) * scaleX;
      const ratio = Math.max(0.02, Math.min(0.98, (svgX - padding.left) / plotW));
      return Math.round(TIME_MIN + ratio * (TIME_MAX - TIME_MIN));
    },
    [width, plotW, padding.left]
  );

  const handlePointerMove = (e) => {
    if (draggingIdx === null) return;
    onChangeSampleTime(draggingIdx, clientXToTime(e.clientX));
  };

  const handlePointerUp = (e) => {
    if (draggingIdx !== null) {
      if (e.currentTarget.hasPointerCapture?.(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
      setDraggingIdx(null);
    }
  };

  const xPositions = sampleTimes.map((tk) => getX(tk));
  const labelOffsets = xPositions.map((xPos, idx) => {
    for (let j = 0; j < idx; j++) {
      if (Math.abs(xPos - xPositions[j]) < 22) return 11;
    }
    return 0;
  });

  const waveColors = ['#7C3AED', '#0D9488', '#0284C7', '#EA580C'];
  const tTicks = [0, 250, 500, 750, 1000];
  const playT = TIME_MIN + playheadNorm * (TIME_MAX - TIME_MIN);
  const playX = getX(playT);

  return (
    <ChartBox
      title="Stochastic Realizations x₁(t)–x₄(t)"
      minHeightClass="h-[295px] sm:h-[320px] lg:h-[345px]"
      headerMeta={
        <span className="text-[12px] text-[#64748B] font-sans font-medium">
          Drag vertical t₁–t₄ lines
        </span>
      }
      legend={
        <div className="flex items-center gap-3 text-[12px] text-[#334155]">
          {timeColors.map((c, idx) => (
            <span key={`rl-${idx}`} className="inline-flex items-center gap-1 font-mono">
              <span className="w-2.5 h-2.5 rounded-full inline-block" style={{ backgroundColor: c }} />
              <span>t{SUBSCRIPTS[idx]}={sampleTimes[idx]}</span>
            </span>
          ))}
        </div>
      }
    >
      <div ref={plotRef} className="w-full h-full flex-1 min-h-0 overflow-hidden">
        <svg
          ref={svgRef}
          viewBox={`0 0 ${width} ${height}`}
          className="w-full h-full select-none touch-none block"
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
        >
        {tTicks.map((tk) => {
          const xPos = getX(tk);
          return (
            <g key={`tg-${tk}`}>
              <line
                x1={xPos}
                y1={padding.top}
                x2={xPos}
                y2={height - padding.bottom}
                stroke="#E2E8F0"
                strokeDasharray="3 3"
                strokeWidth={1}
              />
              <text
                x={xPos}
                y={height - padding.bottom + 17}
                textAnchor="middle"
                className="text-[12px] font-mono font-medium fill-[#475569] tabular-nums"
              >
                {tk}
              </text>
            </g>
          );
        })}

        <line
          x1={padding.left}
          y1={padding.top}
          x2={padding.left}
          y2={height - padding.bottom}
          stroke="#64748B"
          strokeWidth={1.5}
        />
        <line
          x1={padding.left}
          y1={height - padding.bottom}
          x2={width - padding.right}
          y2={height - padding.bottom}
          stroke="#64748B"
          strokeWidth={1.5}
        />

        {traces.map((trace, idx) => {
          const midY = getTrackY(idx, 0);
          const pathD = trace.points
            .map(
              (pt, i) =>
                `${i === 0 ? 'M' : 'L'} ${getX(pt.t).toFixed(1)} ${getTrackY(idx, pt.val).toFixed(1)}`
            )
            .join(' ');

          return (
            <g key={trace.id}>
              <line
                x1={padding.left}
                y1={midY}
                x2={width - padding.right}
                y2={midY}
                stroke="#CBD5E1"
                strokeDasharray="4 3"
                strokeWidth={1}
              />
              <text
                x={padding.left - 8}
                y={midY + 4}
                textAnchor="end"
                fill={waveColors[idx]}
                className="text-[12px] font-mono font-semibold tabular-nums"
              >
                x{SUBSCRIPTS[idx]}
              </text>
              <path
                d={pathD}
                fill="none"
                stroke={waveColors[idx]}
                strokeWidth={2.3}
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              {trace.sampledMarkers.map((mk, mIdx) => (
                <circle
                  key={`mk-${idx}-${mIdx}`}
                  cx={getX(mk.t)}
                  cy={getTrackY(idx, mk.val)}
                  r={4}
                  fill={timeColors[mIdx]}
                  stroke="#FFFFFF"
                  strokeWidth={1.8}
                />
              ))}
            </g>
          );
        })}

        <SvgPlayhead x={playX} yTop={padding.top} yBottom={height - padding.bottom} />

        {sampleTimes.map((_, mIdx) => {
          const xPos = xPositions[mIdx];
          const isActive = draggingIdx === mIdx;

          return (
            <g
              key={`line-${mIdx}`}
              className="cursor-ew-resize"
              onMouseDown={(e) => e.stopPropagation()}
              onPointerDown={(e) => {
                e.stopPropagation();
                svgRef.current?.setPointerCapture?.(e.pointerId);
                setDraggingIdx(mIdx);
              }}
            >
              <line
                x1={xPos}
                y1={padding.top - 4}
                x2={xPos}
                y2={height - padding.bottom}
                stroke={timeColors[mIdx]}
                strokeWidth={isActive ? 2.6 : 1.8}
                strokeDasharray="3 2.5"
                strokeOpacity={0.95}
              />
              <text
                x={xPos}
                y={padding.top - 7 - labelOffsets[mIdx]}
                textAnchor="middle"
                fill={timeColors[mIdx]}
                className="text-[12px] font-mono font-semibold tabular-nums"
              >
                t{SUBSCRIPTS[mIdx]}
              </text>
              <rect
                x={xPos - 10}
                y={0}
                width={20}
                height={height - padding.bottom}
                fill="transparent"
              />
            </g>
          );
        })}

        <text
          x={padding.left + plotW / 2}
          y={height - 7}
          textAnchor="middle"
          className="text-[12.5px] font-sans font-medium fill-[#475569]"
        >
          Time t (ms)
        </text>
        </svg>
      </div>
    </ChartBox>
  );
}
