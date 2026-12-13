import React, { useRef, useCallback } from 'react';
import ChartBox, { usePlotSize } from '../../components/platform/ChartBox.jsx';

/**
 * Light-canvas Unit Circle on Complex Plane with dark brown axes and high-contrast projection vectors.
 */
export default function EulerComplexPlane({
  angleDeg,
  onAngleChange,
  amplitude = 1,
  showProjections = true,
  title = 'Unit Circle e^(jθ) in Complex Plane',
}) {
  const svgRef = useRef(null);
  const [plotRef, { width, height }] = usePlotSize(440, 270);

  const cx = width / 2;
  const cy = height / 2;
  const radius = Math.max(56, Math.min(width - 130, height - 64) * 0.44);

  const angleRad = (angleDeg * Math.PI) / 180;
  const cosVal = Math.cos(angleRad);
  const sinVal = Math.sin(angleRad);
  const cleanCos = Math.abs(cosVal) < 1e-12 ? 0 : cosVal;
  const cleanSin = Math.abs(sinVal) < 1e-12 ? 0 : sinVal;

  const tipX = cx + cleanCos * radius;
  const tipY = cy - cleanSin * radius;

  const arcRadius = 26;
  const arcEndX = cx + arcRadius * Math.cos(angleRad);
  const arcEndY = cy - arcRadius * Math.sin(angleRad);
  const largeArcFlag = angleDeg > 180 ? 1 : 0;
  const arcPath =
    angleDeg > 0.5
      ? `M ${cx + arcRadius} ${cy} A ${arcRadius} ${arcRadius} 0 ${largeArcFlag} 0 ${arcEndX.toFixed(1)} ${arcEndY.toFixed(1)}`
      : '';

  const handlePlanePointer = useCallback(
    (e) => {
      if (!svgRef.current || !onAngleChange) return;
      const rect = svgRef.current.getBoundingClientRect();
      const clientX = e.clientX ?? e.touches?.[0]?.clientX;
      const clientY = e.clientY ?? e.touches?.[0]?.clientY;
      if (clientX === undefined || clientY === undefined) return;

      const scaleX = width / rect.width;
      const scaleY = height / rect.height;
      const clickX = (clientX - rect.left) * scaleX - cx;
      const clickY = -((clientY - rect.top) * scaleY - cy);

      let deg = (Math.atan2(clickY, clickX) * 180) / Math.PI;
      if (deg < 0) deg += 360;
      onAngleChange(Math.round(deg * 10) / 10);
    },
    [onAngleChange, cx, cy, width, height]
  );

  return (
    <ChartBox
      title={title}
      accentColor="#9A4324"
      exportName="euler-complex-plane.png"
      headerMeta={
        <span className="font-mono text-[13px] font-medium text-[#334155] tabular-nums">
          Click unit circle to set angle · ({(amplitude * cleanCos).toFixed(2)},{' '}
          {(amplitude * cleanSin).toFixed(2)})
        </span>
      }
    >
      <div ref={plotRef} className="w-full h-full flex-1 min-h-0 overflow-hidden">
        <svg
          ref={svgRef}
          viewBox={`0 0 ${width} ${height}`}
          className="w-full h-full select-none cursor-crosshair block"
          onPointerDown={handlePlanePointer}
        >
          {/* Coordinate Crosshairs */}
          <line
            x1={cx - radius - 42}
            y1={cy}
            x2={cx + radius + 42}
            y2={cy}
            stroke="rgba(59, 41, 35, 0.45)"
            strokeWidth={1.1}
          />
          <line
            x1={cx}
            y1={cy + radius + 24}
            x2={cx}
            y2={cy - radius - 24}
            stroke="rgba(59, 41, 35, 0.45)"
            strokeWidth={1.1}
          />

          {/* Unit Circle */}
          <circle
            cx={cx}
            cy={cy}
            r={radius}
            fill="rgba(3, 105, 161, 0.05)"
            stroke="rgba(59, 41, 35, 0.3)"
            strokeWidth={1.3}
          />

          {/* Axis Ticks */}
          <text
            x={cx + radius + 8}
            y={cy + 4.5}
            textAnchor="start"
            fill="#334155"
            fontSize={13}
            fontWeight={500}
            className="font-mono tabular-nums"
          >
            +{amplitude === 1 ? '1' : amplitude.toFixed(1)}
          </text>
          <text
            x={cx - radius - 8}
            y={cy + 4.5}
            textAnchor="end"
            fill="#334155"
            fontSize={13}
            fontWeight={500}
            className="font-mono tabular-nums"
          >
            -{amplitude === 1 ? '1' : amplitude.toFixed(1)}
          </text>
          <text
            x={cx + 8}
            y={cy - radius - 6}
            textAnchor="start"
            fill="#334155"
            fontSize={13}
            fontWeight={500}
            className="font-mono tabular-nums"
          >
            +j
          </text>
          <text
            x={cx + 8}
            y={cy + radius + 15}
            textAnchor="start"
            fill="#334155"
            fontSize={13}
            fontWeight={500}
            className="font-mono tabular-nums"
          >
            -j
          </text>

          {/* Axis Labels */}
          <text
            x={cx + radius + 44}
            y={cy - 7}
            textAnchor="end"
            fill="#334155"
            fontSize={13}
            fontWeight={500}
            className="font-sans"
          >
            Re
          </text>
          <text
            x={cx - 10}
            y={cy - radius - 10}
            textAnchor="end"
            fill="#334155"
            fontSize={13}
            fontWeight={500}
            className="font-sans"
          >
            Im
          </text>

          {/* Angle Arc */}
          {arcPath && (
            <path
              d={arcPath}
              fill="rgba(154, 67, 36, 0.14)"
              stroke="#9A4324"
              strokeWidth={1.4}
            />
          )}

          {/* Projections */}
          {showProjections && (
            <>
              <line
                x1={tipX}
                y1={tipY}
                x2={tipX}
                y2={cy}
                stroke="#0369A1"
                strokeWidth={1.3}
                strokeDasharray="3 2"
              />
              <line
                x1={cx}
                y1={cy}
                x2={tipX}
                y2={cy}
                stroke="#0369A1"
                strokeWidth={2.5}
              />
              <line
                x1={tipX}
                y1={tipY}
                x2={cx}
                y2={tipY}
                stroke="#C2410C"
                strokeWidth={1.3}
                strokeDasharray="3 2"
              />
              <line
                x1={cx}
                y1={cy}
                x2={cx}
                y2={tipY}
                stroke="#C2410C"
                strokeWidth={2.5}
              />
            </>
          )}

          {/* Rotating Vector */}
          <line
            x1={cx}
            y1={cy}
            x2={tipX}
            y2={tipY}
            stroke="#9A4324"
            strokeWidth={2.4}
          />
          <circle cx={cx} cy={cy} r={3} fill="#3B2923" />
          <circle cx={tipX} cy={tipY} r={5} fill="#9A4324" stroke="#FFFFFF" strokeWidth={1.6} />
        </svg>
      </div>
    </ChartBox>
  );
}
