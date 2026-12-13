import React, { useMemo } from 'react';
import ChartBox, { usePlotSize } from '../../components/platform/ChartBox.jsx';
import { SvgPlayhead, usePlayhead } from '../../components/platform/PlayheadContext.jsx';
import { computeMorphSignal } from './signalMath.js';

/**
 * Interactive Signal Morphing Visualizer
 * Smoothly animates and compares how Gain, Delay, or Moving Average transforms input x into output y.
 */
export default function SignalMorphPanel({
  xSignal,
  ySignal,
  systemType,
  systemParams,
  isContinuous,
  selectedSample,
  xRange = [-5, 35],
  morphAlpha = 1.0,
  showGhostInput = true,
  minHeightClass = 'h-[285px] sm:h-[310px] lg:h-[335px]',
}) {
  const { playheadNorm, isPlaying } = usePlayhead();

  const varSymbol = isContinuous ? 't' : 'n';
  const { gain = 1.5, delay = 3, windowSize = 4 } = systemParams;

  const morphedSignal = useMemo(
    () =>
      computeMorphSignal(
        xSignal,
        ySignal,
        systemType,
        systemParams,
        morphAlpha,
        isContinuous
      ),
    [xSignal, ySignal, systemType, systemParams, morphAlpha, isContinuous]
  );

  const [plotRef, { width, height }] = usePlotSize(460, 260);
  const padding = { top: 12, right: 14, bottom: 42, left: 50 };
  const plotWidth = Math.max(120, width - padding.left - padding.right);
  const plotHeight = Math.max(80, height - padding.top - padding.bottom);

  const activeXMin = xRange[0];
  const activeXMax = xRange[1];

  const { yMin, yMax, yTicks } = useMemo(() => {
    let actualMin = 0;
    let actualMax = 0;
    [xSignal, ySignal, morphedSignal].forEach((arr) => {
      arr.forEach((d) => {
        if (d.n >= activeXMin - 0.5 && d.n <= activeXMax + 0.5) {
          if (d.val < actualMin) actualMin = d.val;
          if (d.val > actualMax) actualMax = d.val;
        }
      });
    });

    let computedMin = Math.floor(Math.min(actualMin, -0.2) * 1.18 * 2) / 2;
    let computedMax = Math.ceil(Math.max(actualMax, 1.1) * 1.18 * 2) / 2;
    if (computedMin > 0) computedMin = 0;
    if (computedMax < 0) computedMax = 0;

    const span = Math.max(0.5, computedMax - computedMin);
    const step = span <= 2 ? 0.5 : span <= 5 ? 1 : 2;
    const ticks = [];
    for (let v = computedMin; v <= computedMax + 0.001; v += step) {
      ticks.push(Number(v.toFixed(1)));
    }
    return { yMin: computedMin, yMax: computedMax, yTicks: ticks };
  }, [xSignal, ySignal, morphedSignal, activeXMin, activeXMax]);

  const getX = (n) =>
    padding.left + ((n - activeXMin) / Math.max(0.1, activeXMax - activeXMin)) * plotWidth;
  const getY = (val) =>
    padding.top + (1 - (val - yMin) / Math.max(0.1, yMax - yMin)) * plotHeight;
  const zeroY = getY(0);

  const xTicks = useMemo(() => {
    const ticks = [];
    for (let n = -5; n <= 35; n += 5) ticks.push(n);
    return ticks;
  }, []);

  const peakInputPoint = useMemo(() => {
    let best = { n: 0, val: 0 };
    xSignal.forEach((pt) => {
      if (pt.n >= activeXMin && pt.n <= activeXMax && Math.abs(pt.val) > Math.abs(best.val)) {
        best = pt;
      }
    });
    return best;
  }, [xSignal, activeXMin, activeXMax]);

  const xPath = useMemo(() => {
    const pts = xSignal.filter((d) => d.n >= activeXMin && d.n <= activeXMax);
    const xSpan = Math.max(0.1, activeXMax - activeXMin);
    const ySpan = Math.max(0.1, yMax - yMin);
    return pts
      .map(
        (d, i) =>
          `${i === 0 ? 'M' : 'L'} ${(padding.left + ((d.n - activeXMin) / xSpan) * plotWidth).toFixed(1)} ${(
            padding.top +
            (1 - (d.val - yMin) / ySpan) * plotHeight
          ).toFixed(1)}`
      )
      .join(' ');
  }, [xSignal, activeXMin, activeXMax, yMin, yMax, padding.left, padding.top, plotWidth, plotHeight]);

  const morphPath = useMemo(() => {
    const pts = morphedSignal.filter((d) => d.n >= activeXMin && d.n <= activeXMax);
    const xSpan = Math.max(0.1, activeXMax - activeXMin);
    const ySpan = Math.max(0.1, yMax - yMin);
    return pts
      .map(
        (d, i) =>
          `${i === 0 ? 'M' : 'L'} ${(padding.left + ((d.n - activeXMin) / xSpan) * plotWidth).toFixed(1)} ${(
            padding.top +
            (1 - (d.val - yMin) / ySpan) * plotHeight
          ).toFixed(1)}`
      )
      .join(' ');
  }, [morphedSignal, activeXMin, activeXMax, yMin, yMax, padding.left, padding.top, plotWidth, plotHeight]);

  const legend = (
    <div className="flex flex-wrap items-center gap-3 text-[12px]">
      {showGhostInput && (
        <span className="inline-flex items-center gap-1.5 text-[#7C3AED] font-medium">
          <span className="inline-block w-3 border-t-2 border-dashed border-[#7C3AED]" />
          <span>Input x</span>
        </span>
      )}
      <span className="inline-flex items-center gap-1.5 text-[#0D9488] font-medium">
        <span className="inline-block w-3 h-[2.5px] bg-[#0D9488] rounded-full" />
        <span>Morph ({Math.round(morphAlpha * 100)}%)</span>
      </span>
    </div>
  );

  const clipId = 'morph-plot-clip';
  const playheadN = activeXMin + playheadNorm * (activeXMax - activeXMin);
  const playheadX = getX(playheadN);

  const maWindowStart = selectedSample - (isContinuous ? windowSize : windowSize - 1);
  const maWindowEnd = selectedSample;

  return (
    <ChartBox
      title={`Signal Morphing: x${isContinuous ? '(t)' : '[n]'} → y${isContinuous ? '(t)' : '[n]'}`}
      legend={legend}
      minHeightClass={minHeightClass}
    >
      <div ref={plotRef} className="w-full h-full flex-1 min-h-0 overflow-hidden">
        <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-full select-none block">
        <defs>
          <clipPath id={clipId}>
            <rect x={padding.left} y={padding.top} width={plotWidth} height={plotHeight} />
          </clipPath>
          <marker
            id="morph-arrow"
            viewBox="0 0 10 10"
            refX="7"
            refY="5"
            markerWidth="5"
            markerHeight="5"
            orient="auto-start-reverse"
          >
            <path d="M 0 1.5 L 8 5 L 0 8.5 z" fill="#EA580C" />
          </marker>
        </defs>

        {yTicks.map((tickVal) => {
          const yPos = getY(tickVal);
          return (
            <g key={`my-${tickVal}`}>
              <line
                x1={padding.left}
                y1={yPos}
                x2={width - padding.right}
                y2={yPos}
                stroke="#E2E8F0"
                strokeDasharray="3 3"
                strokeWidth={1}
              />
              <text
                x={padding.left - 8}
                y={yPos + 4}
                textAnchor="end"
                fill="#475569"
                className="text-[12px] font-mono font-medium tabular-nums"
              >
                {tickVal.toFixed(1)}
              </text>
            </g>
          );
        })}

        {xTicks.map((tickVal) => {
          const xPos = getX(tickVal);
          return (
            <g key={`mx-${tickVal}`}>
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
                fill="#475569"
                className="text-[12px] font-mono font-medium tabular-nums"
              >
                {tickVal}
              </text>
            </g>
          );
        })}

        {systemType === 'moving_average' && (
          <g clipPath={`url(#${clipId})`}>
            <rect
              x={getX(Math.max(activeXMin, maWindowStart))}
              y={padding.top}
              width={Math.max(4, getX(maWindowEnd) - getX(Math.max(activeXMin, maWindowStart)))}
              height={plotHeight}
              fill="rgba(234, 88, 12, 0.1)"
              stroke="#EA580C"
              strokeOpacity={0.6}
              strokeDasharray="3 2"
            />
            <text
              x={(getX(Math.max(activeXMin, maWindowStart)) + getX(maWindowEnd)) / 2}
              y={padding.top + 13}
              textAnchor="middle"
              fill="#EA580C"
              className="text-[11.5px] font-mono font-bold"
            >
              Avg (M={windowSize})
            </text>
          </g>
        )}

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
        <line
          x1={padding.left}
          y1={zeroY}
          x2={width - padding.right}
          y2={zeroY}
          stroke="#94A3B8"
          strokeWidth={1}
        />

        <g clipPath={`url(#${clipId})`}>
          {showGhostInput && (
            <path
              d={xPath}
              fill="none"
              stroke="#7C3AED"
              strokeOpacity={0.65}
              strokeWidth={2.1}
              strokeDasharray="5 3"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          )}

          <path
            d={morphPath}
            fill="none"
            stroke="#0D9488"
            strokeWidth={2.9}
            strokeLinecap="round"
            strokeLinejoin="round"
          />

          {systemType === 'gain' && Math.abs(peakInputPoint.val) > 0.05 && morphAlpha > 0.05 && (
            <g>
              {(() => {
                const px = getX(peakInputPoint.n);
                const yStart = getY(peakInputPoint.val);
                const curK = (1 - morphAlpha) * 1.0 + morphAlpha * gain;
                const yEnd = getY(peakInputPoint.val * curK);
                if (Math.abs(yEnd - yStart) < 6) return null;
                return (
                  <line
                    x1={px + 8}
                    y1={yStart}
                    x2={px + 8}
                    y2={yEnd}
                    stroke="#EA580C"
                    strokeWidth={1.8}
                    markerEnd="url(#morph-arrow)"
                  />
                );
              })()}
            </g>
          )}

          {systemType === 'delay' && Math.abs(delay) > 0 && morphAlpha > 0.05 && (
            <g>
              {(() => {
                const xStart = getX(peakInputPoint.n);
                const xEnd = getX(peakInputPoint.n + morphAlpha * delay);
                const yLine = Math.max(padding.top + 14, getY(peakInputPoint.val) - 10);
                if (Math.abs(xEnd - xStart) < 8) return null;
                return (
                  <g>
                    <line
                      x1={xStart}
                      y1={yLine}
                      x2={xEnd}
                      y2={yLine}
                      stroke="#EA580C"
                      strokeWidth={1.8}
                      markerEnd="url(#morph-arrow)"
                    />
                    <text
                      x={(xStart + xEnd) / 2}
                      y={yLine - 4}
                      textAnchor="middle"
                      fill="#EA580C"
                      stroke="#F8F9FC"
                      strokeWidth={2.5}
                      paintOrder="stroke"
                      className="text-[11.5px] font-mono font-bold"
                    >
                      Δ{varSymbol}={(morphAlpha * delay) >= 0 ? '+' : ''}
                      {(morphAlpha * delay).toFixed(1)}
                    </text>
                  </g>
                );
              })()}
            </g>
          )}
        </g>

        <SvgPlayhead
          x={playheadX}
          yTop={padding.top}
          yBottom={height - padding.bottom}
          visible={isPlaying || playheadNorm > 0}
        />

        <text
          x={(padding.left + width - padding.right) / 2}
          y={height - 7}
          textAnchor="middle"
          fill="#475569"
          className="text-[12.5px] font-sans font-medium"
        >
          {isContinuous ? 'Time t' : 'Sample n'}
        </text>
        <text
          x={13}
          y={padding.top + plotHeight / 2}
          textAnchor="middle"
          transform={`rotate(-90 13 ${padding.top + plotHeight / 2})`}
          fill="#475569"
          className="text-[12.5px] font-sans font-medium"
        >
          Amplitude
        </text>
        </svg>
      </div>
    </ChartBox>
  );
}
