import React, { useEffect, useRef, useCallback } from 'react';
import ChartBox from '../../components/platform/ChartBox.jsx';
import { TWO_PI, degToRad, computeEuler } from './eulerMath.js';

const COLORS = {
  bgTop: '#F8F9FC',
  bgBottom: '#F8F9FC',
  grid: '#E2E8F0',
  gridStrong: '#E2E8F0',
  axis: '#64748B',
  axisText: '#0F172A',
  mutedText: '#334155',
  circle: '#CBD5E1',
  circleFill: 'rgba(124, 58, 237, 0.04)',
  angleArc: '#0284C7',
  angleFill: 'rgba(2, 132, 199, 0.14)',
  vector: '#0284C7',
  cosine: '#7C3AED',
  cosineGhost: 'rgba(124, 58, 237, 0.18)',
  cosineDash: 'rgba(124, 58, 237, 0.72)',
  sine: '#0D9488',
  sineGhost: 'rgba(13, 148, 136, 0.18)',
  sineDash: 'rgba(13, 148, 136, 0.72)',
  panelBg: '#FFFFFF',
  panelBorder: '#E5E7EB',
};

function formatSigned(val, decimals = 4) {
  const clean = Math.abs(val) < 1e-12 ? 0 : val;
  const sign = clean >= 0 ? '+' : '−';
  return `${sign}${Math.abs(clean).toFixed(decimals)}`;
}

function drawSuperscriptLabel(ctx, baseText, supText, x, y, fontSize = 13, color = '#0284C7') {
  ctx.save();
  ctx.textBaseline = 'alphabetic';
  ctx.textAlign = 'left';
  ctx.font = `500 ${fontSize}px "JetBrains Mono", ui-monospace, monospace`;
  const baseW = ctx.measureText(baseText).width;
  const supSize = Math.round(fontSize * 0.72);

  // Light parchment halo for crisp legibility over curves/axes
  ctx.lineWidth = 4;
  ctx.strokeStyle = COLORS.bgTop;
  ctx.lineJoin = 'round';
  ctx.strokeText(baseText, x, y);
  ctx.fillStyle = color;
  ctx.fillText(baseText, x, y);

  ctx.font = `500 ${supSize}px "JetBrains Mono", ui-monospace, monospace`;
  ctx.strokeText(supText, x + baseW + 1, y - fontSize * 0.42);
  ctx.fillText(supText, x + baseW + 1, y - fontSize * 0.42);
  ctx.restore();
}

function drawArrowhead(ctx, fromX, fromY, toX, toY, size, color) {
  const angle = Math.atan2(toY - fromY, toX - fromX);
  ctx.save();
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(toX, toY);
  ctx.lineTo(toX - size * Math.cos(angle - Math.PI / 6), toY - size * Math.sin(angle - Math.PI / 6));
  ctx.lineTo(toX - size * Math.cos(angle + Math.PI / 6), toY - size * Math.sin(angle + Math.PI / 6));
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

/**
 * Responsive, high-DPI HTML5 Canvas visualization of Euler's Formula
 * blended with the warm espresso/parchment/terracotta platform design,
 * exclusive to Section 1.2 Complex Plane tab.
 */
export default function EulerComplexPlaneCanvas({
  angleDeg,
  onAngleChange,
}) {
  const containerRef = useRef(null);
  const canvasRef = useRef(null);
  const planeGeomRef = useRef({ cx: 0, cy: 0, radius: 1, topH: 0 });
  const isDraggingRef = useRef(false);
  const angleDegRef = useRef(angleDeg);

  useEffect(() => {
    angleDegRef.current = angleDeg;
  }, [angleDeg]);

  const drawFrame = useCallback((deg) => {
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container) return;

    const cssW = Math.max(300, Math.floor(container.clientWidth));
    const isNarrow = cssW < 640;
    const isFs = Boolean(container.closest('[data-chart-fullscreen="true"]'));
    const containerH = Math.floor(container.clientHeight || 0);
    const cssH = isFs
      ? Math.max(460, Math.floor(window.innerHeight - 100))
      : containerH > 120
      ? containerH
      : isNarrow
      ? 440
      : 460;

    const dpr = Math.min(window.devicePixelRatio || 1, 2.5);
    const targetW = Math.round(cssW * dpr);
    const targetH = Math.round(cssH * dpr);

    if (canvas.width !== targetW || canvas.height !== targetH) {
      canvas.width = targetW;
      canvas.height = targetH;
      canvas.style.width = '100%';
      canvas.style.height = '100%';
    }

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.save();
    ctx.scale(dpr, dpr);

    // Warm parchment background gradient
    const bgGrad = ctx.createLinearGradient(0, 0, 0, cssH);
    bgGrad.addColorStop(0, COLORS.bgTop);
    bgGrad.addColorStop(1, COLORS.bgBottom);
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, cssW, cssH);

    // Subtle background grid
    const gridStep = isNarrow ? 28 : 32;
    ctx.strokeStyle = COLORS.grid;
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let gx = gridStep; gx < cssW; gx += gridStep) {
      ctx.moveTo(gx, 0);
      ctx.lineTo(gx, cssH);
    }
    for (let gy = gridStep; gy < cssH; gy += gridStep) {
      ctx.moveTo(0, gy);
      ctx.lineTo(cssW, gy);
    }
    ctx.stroke();

    // Mathematical values for current angle
    const clampedDeg = Math.max(0, Math.min(360, deg));
    const thetaRad = degToRad(clampedDeg);
    const cosVal = Math.abs(Math.cos(thetaRad)) < 1e-12 ? 0 : Math.cos(thetaRad);
    const sinVal = Math.abs(Math.sin(thetaRad)) < 1e-12 ? 0 : Math.sin(thetaRad);

    // Layout zones
    const padX = isNarrow ? 14 : 20;
    const topH = isNarrow ? Math.round(cssH * 0.39) : Math.round(cssH * 0.53);
    const cx = cssW * 0.5;
    const cy = topH * 0.52;
    const R = isNarrow
      ? Math.min(cssW * 0.25, topH * 0.36)
      : Math.min(cssW * 0.19, topH * 0.38);

    planeGeomRef.current = { cx, cy, radius: R, topH };

    // Subtle warm ocean-blue halo behind unit circle
    const radialGlow = ctx.createRadialGradient(cx, cy, R * 0.15, cx, cy, R * 1.45);
    radialGlow.addColorStop(0, 'rgba(3, 105, 161, 0.06)');
    radialGlow.addColorStop(1, 'rgba(3, 105, 161, 0)');
    ctx.fillStyle = radialGlow;
    ctx.beginPath();
    ctx.arc(cx, cy, R * 1.45, 0, TWO_PI);
    ctx.fill();

    if (!isNarrow && cx - R > 155) {
      ctx.save();
      // Color-coded Euler Identity display top-left
      const fx = padX;
      const fy = 26;
      ctx.font = '500 14px "JetBrains Mono", ui-monospace, monospace';
      ctx.fillStyle = COLORS.vector;
      ctx.fillText('e', fx, fy);
      const ew = ctx.measureText('e').width;
      ctx.font = '500 10.5px "JetBrains Mono", ui-monospace, monospace';
      ctx.fillText('iθ', fx + ew, fy - 4);
      const supW = ctx.measureText('iθ').width;
      ctx.font = '500 14px "JetBrains Mono", ui-monospace, monospace';
      ctx.fillStyle = COLORS.axisText;
      ctx.fillText(' = ', fx + ew + supW, fy);
      const eqW = ctx.measureText(' = ').width;
      ctx.fillStyle = COLORS.cosine;
      ctx.fillText('cos θ', fx + ew + supW + eqW, fy);
      const cosW = ctx.measureText('cos θ').width;
      ctx.fillStyle = COLORS.axisText;
      ctx.fillText(' + i ', fx + ew + supW + eqW + cosW, fy);
      const plusW = ctx.measureText(' + i ').width;
      ctx.fillStyle = COLORS.sine;
      ctx.fillText('sin θ', fx + ew + supW + eqW + cosW + plusW, fy);

      // Subtle interaction hint
      ctx.font = '400 12px "Inter", system-ui, sans-serif';
      ctx.fillStyle = '#475569';
      ctx.textAlign = 'right';
      ctx.textBaseline = 'bottom';
      ctx.fillText('Drag unit circle to scrub θ', cssW - padX, topH - 8);
      ctx.restore();
    }

    // Complex Plane Axes
    const axisSpanX = R + (isNarrow ? 38 : 54);
    const axisSpanY = R + (isNarrow ? 28 : 34);

    ctx.save();
    ctx.strokeStyle = COLORS.axis;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    // Real axis
    ctx.moveTo(cx - axisSpanX, cy);
    ctx.lineTo(cx + axisSpanX, cy);
    // Imaginary axis
    ctx.moveTo(cx, cy + axisSpanY);
    ctx.lineTo(cx, cy - axisSpanY);
    ctx.stroke();

    drawArrowhead(ctx, cx, cy, cx + axisSpanX + 2, cy, 6.5, COLORS.axis);
    drawArrowhead(ctx, cx, cy, cx, cy - axisSpanY - 2, 6.5, COLORS.axis);

    // Axis labels (Re, Im)
    ctx.font = '500 13px "Inter", system-ui, sans-serif';
    ctx.fillStyle = '#334155';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText('Re', cx + axisSpanX + 8, cy);

    ctx.textAlign = 'center';
    ctx.textBaseline = 'bottom';
    ctx.fillText('Im', cx, cy - axisSpanY - 6);

    // Subtle tick marks and numerical labels (-1, -0.5, 0.5, 1)
    const ticks = [-1, -0.5, 0.5, 1];
    ctx.font = '500 13px "JetBrains Mono", ui-monospace, monospace';
    ticks.forEach((t) => {
      const tx = cx + t * R;
      const ty = cy - t * R;
      const isUnit = Math.abs(t) === 1;

      // Re ticks
      ctx.strokeStyle = isUnit ? '#0F0F0D' : 'rgba(15, 15, 13, 0.45)';
      ctx.lineWidth = 1.25;
      ctx.beginPath();
      ctx.moveTo(tx, cy - (isUnit ? 5 : 3));
      ctx.lineTo(tx, cy + (isUnit ? 5 : 3));
      ctx.stroke();

      ctx.fillStyle = COLORS.axisText;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';
      ctx.fillText(isUnit ? (t > 0 ? '+1' : '−1') : (t > 0 ? '0.5' : '−0.5'), tx + (isUnit ? (t > 0 ? 11 : -12) : 0), cy + 7);

      // Im ticks
      ctx.beginPath();
      ctx.moveTo(cx - (isUnit ? 5 : 3), ty);
      ctx.lineTo(cx + (isUnit ? 5 : 3), ty);
      ctx.stroke();

      ctx.textAlign = 'right';
      ctx.textBaseline = 'middle';
      const imLabel = isUnit ? (t > 0 ? '+i' : '−i') : t > 0 ? '0.5i' : '−0.5i';
      ctx.fillText(imLabel, cx - 8, ty + (isUnit ? (t > 0 ? -10 : 10) : 0));
    });
    ctx.restore();

    // Unit Circle (strictly circular with single radius R)
    ctx.save();
    ctx.fillStyle = COLORS.circleFill;
    ctx.strokeStyle = COLORS.circle;
    ctx.lineWidth = 2.0;
    ctx.beginPath();
    ctx.arc(cx, cy, R, 0, TWO_PI);
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    // Moving point coordinates
    const px = cx + cosVal * R;
    const py = cy - sinVal * R;

    // Angle arc θ
    if (thetaRad > 0.015) {
      const arcR = Math.max(18, R * 0.28);
      ctx.save();
      ctx.fillStyle = COLORS.angleFill;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      if (thetaRad >= TWO_PI - 0.002) {
        ctx.arc(cx, cy, arcR, 0, TWO_PI);
      } else {
        ctx.arc(cx, cy, arcR, 0, -thetaRad, true);
      }
      ctx.closePath();
      ctx.fill();

      ctx.strokeStyle = COLORS.angleArc;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      if (thetaRad >= TWO_PI - 0.002) {
        ctx.arc(cx, cy, arcR, 0, TWO_PI);
      } else {
        ctx.arc(cx, cy, arcR, 0, -thetaRad, true);
      }
      ctx.stroke();

      if (clampedDeg > 8) {
        const midAngle = thetaRad * 0.5;
        const lblR = arcR + 13;
        const lx = cx + Math.cos(midAngle) * lblR;
        const ly = cy - Math.sin(midAngle) * lblR;
        ctx.font = 'italic 600 13px "Plus Jakarta Sans", serif';
        ctx.fillStyle = COLORS.angleArc;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('θ', lx, ly);
      }
      ctx.restore();
    }

    // Internal orthogonal projections on Re & Im axes
    ctx.save();
    // Vertical drop to Re axis (x = cos θ)
    ctx.setLineDash([4, 4]);
    ctx.strokeStyle = COLORS.cosineDash;
    ctx.lineWidth = 1.25;
    ctx.beginPath();
    ctx.moveTo(px, py);
    ctx.lineTo(px, cy);
    ctx.stroke();

    // Horizontal drop to Im axis (y = sin θ)
    ctx.strokeStyle = COLORS.sineDash;
    ctx.beginPath();
    ctx.moveTo(px, py);
    ctx.lineTo(cx, py);
    ctx.stroke();

    // Highlighted Re component segment along Re axis
    ctx.setLineDash([]);
    ctx.strokeStyle = COLORS.cosine;
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(px, cy);
    ctx.stroke();

    // Highlighted Im component segment along Im axis
    ctx.strokeStyle = COLORS.sine;
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx, py);
    ctx.stroke();

    // Axis projection dots
    ctx.fillStyle = COLORS.cosine;
    ctx.beginPath();
    ctx.arc(px, cy, 3.6, 0, TWO_PI);
    ctx.fill();

    ctx.fillStyle = COLORS.sine;
    ctx.beginPath();
    ctx.arc(cx, py, 3.6, 0, TWO_PI);
    ctx.fill();
    ctx.restore();

    // Radius vector z = e^(iθ)
    ctx.save();
    ctx.strokeStyle = COLORS.vector;
    ctx.lineWidth = 2.6;
    ctx.shadowColor = 'rgba(22, 163, 74, 0.26)';
    ctx.shadowBlur = 6;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(px - cosVal * 6, py + sinVal * 6);
    ctx.stroke();
    ctx.restore();

    drawArrowhead(ctx, cx, cy, px - cosVal * 3, py + sinVal * 3, 7, COLORS.vector);

    // Label vector z = e^(iθ)
    const labelDist = R + 22;
    const labelAngle = thetaRad;
    let vx = cx + Math.cos(labelAngle) * labelDist;
    let vy = cy - Math.sin(labelAngle) * labelDist;
    if (cosVal < -0.15) vx -= 46;
    else if (Math.abs(cosVal) <= 0.15) vx -= 18;
    if (sinVal < -0.3) vy += 10;
    else if (sinVal > 0.3) vy -= 4;
    vx = Math.max(padX + 4, Math.min(cssW - 86, vx));
    vy = Math.max(24, Math.min(topH - 12, vy));
    drawSuperscriptLabel(ctx, 'z = e', 'iθ', vx, vy, 12.5, COLORS.vector);

    // Compute Waveform Panel Bounds
    let cosBox;
    let sinBox;
    if (isNarrow) {
      const remH = cssH - topH - 18;
      const boxH = Math.floor((remH - 14) / 2);
      cosBox = { x: padX, y: topH + 10, w: cssW - padX * 2, h: boxH };
      sinBox = { x: padX, y: topH + 10 + boxH + 14, w: cssW - padX * 2, h: boxH };
    } else {
      const gap = 24;
      const boxW = Math.floor((cssW - padX * 2 - gap) / 2);
      const boxH = cssH - topH - 22;
      cosBox = { x: padX, y: topH + 8, w: boxW, h: boxH };
      sinBox = { x: padX + boxW + gap, y: topH + 8, w: boxW, h: boxH };
    }

    // Helper to draw a synchronized waveform panel and return its current marker point
    const drawWaveformPanel = (box, {
      titleText,
      color,
      ghostColor,
      fn,
      currentValue,
    }) => {
      // Clean inset waveform sub-panel
      ctx.save();
      ctx.fillStyle = COLORS.panelBg;
      ctx.strokeStyle = COLORS.panelBorder;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.roundRect(box.x, box.y, box.w, box.h, 10);
      ctx.fill();
      ctx.stroke();

      const pLeft = box.x + 46;
      const pRight = box.x + box.w - 18;
      const pTop = box.y + 32;
      const pBottom = box.y + box.h - 38;
      const pW = Math.max(40, pRight - pLeft);
      const pH = Math.max(40, pBottom - pTop);

      const getX = (th) => pLeft + (th / TWO_PI) * pW;
      const getY = (val) => pTop + (1 - (val + 1) / 2) * pH;
      const zeroY = getY(0);

      // Panel title (e.g., Re(z) = cos θ)
      ctx.font = '600 14px "Plus Jakarta Sans", system-ui, sans-serif';
      ctx.fillStyle = color;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      ctx.fillText(titleText, box.x + 14, box.y + 8);

      // Current value tag on top right of panel
      ctx.font = '500 13px "JetBrains Mono", ui-monospace, monospace';
      ctx.fillStyle = '#334155';
      ctx.textAlign = 'right';
      ctx.fillText(formatSigned(currentValue, 3), box.x + box.w - 14, box.y + 9);

      // Horizontal amplitude grid lines (-1, -0.5, 0, +0.5, +1)
      const yTicks = [1, 0.5, 0, -0.5, -1];
      ctx.font = '500 13px "JetBrains Mono", ui-monospace, monospace';
      yTicks.forEach((yv) => {
        const yp = getY(yv);
        ctx.strokeStyle = yv === 0 ? COLORS.axis : COLORS.gridStrong;
        ctx.lineWidth = yv === 0 ? 1.4 : 0.95;
        ctx.setLineDash(yv === 0 ? [] : [3, 3]);
        ctx.beginPath();
        ctx.moveTo(pLeft, yp);
        ctx.lineTo(pRight, yp);
        ctx.stroke();

        if (yv === 1 || yv === 0 || yv === -1) {
          ctx.fillStyle = '#334155';
          ctx.textAlign = 'right';
          ctx.textBaseline = 'middle';
          ctx.fillText(yv > 0 ? '+1' : yv < 0 ? '−1' : '0', pLeft - 7, yp);
        }
      });

      // Vertical θ grid lines (0, π/2, π, 3π/2, 2π)
      const xTicks = [
        { rad: 0, label: '0' },
        { rad: Math.PI * 0.5, label: 'π/2' },
        { rad: Math.PI, label: 'π' },
        { rad: Math.PI * 1.5, label: '3π/2' },
        { rad: TWO_PI, label: '2π' },
      ];
      xTicks.forEach((xt) => {
        const xp = getX(xt.rad);
        ctx.strokeStyle = xt.rad === 0 ? COLORS.axis : COLORS.gridStrong;
        ctx.lineWidth = xt.rad === 0 ? 1.4 : 0.95;
        ctx.setLineDash(xt.rad === 0 ? [] : [3, 3]);
        ctx.beginPath();
        ctx.moveTo(xp, pTop);
        ctx.lineTo(xp, pBottom);
        ctx.stroke();

        ctx.fillStyle = '#334155';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'top';
        ctx.fillText(xt.label, xp, pBottom + 6);
      });
      ctx.setLineDash([]);

      // Faint full-period reference ghost curve
      const totalSteps = 180;
      ctx.strokeStyle = ghostColor;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      for (let i = 0; i <= totalSteps; i++) {
        const th = (i / totalSteps) * TWO_PI;
        const gx = getX(th);
        const gy = getY(fn(th));
        if (i === 0) ctx.moveTo(gx, gy);
        else ctx.lineTo(gx, gy);
      }
      ctx.stroke();

      // Progressively traced curve from 0 to thetaRad
      const markerX = getX(thetaRad);
      const markerY = getY(currentValue);

      if (thetaRad > 0.001) {
        const traceSteps = Math.max(2, Math.ceil((thetaRad / TWO_PI) * 180));
        ctx.save();
        ctx.strokeStyle = color;
        ctx.lineWidth = 3.0;
        ctx.lineJoin = 'round';
        ctx.lineCap = 'round';
        ctx.beginPath();
        for (let i = 0; i <= traceSteps; i++) {
          const th = (i / traceSteps) * thetaRad;
          const tx = getX(th);
          const ty = getY(fn(th));
          if (i === 0) ctx.moveTo(tx, ty);
          else ctx.lineTo(tx, ty);
        }
        ctx.stroke();
        ctx.restore();
      }

      // Vertical time/angle red dashed playhead cursor at current θ
      ctx.save();
      ctx.strokeStyle = '#DC2626';
      ctx.lineWidth = 1.5;
      ctx.setLineDash([4, 3]);
      ctx.beginPath();
      ctx.moveTo(markerX, pTop);
      ctx.lineTo(markerX, pBottom);
      ctx.stroke();
      ctx.setLineDash([]);

      // Amplitude stem from zero-axis to marker
      ctx.strokeStyle = color;
      ctx.globalAlpha = 0.65;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(markerX, zeroY);
      ctx.lineTo(markerX, markerY);
      ctx.stroke();
      ctx.globalAlpha = 1;

      // Glowing red playhead dot with white border
      ctx.fillStyle = 'rgba(220, 38, 38, 0.22)';
      ctx.beginPath();
      ctx.arc(markerX, markerY, 9, 0, TWO_PI);
      ctx.fill();

      ctx.fillStyle = '#DC2626';
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(markerX, markerY, 5, 0, TWO_PI);
      ctx.fill();
      ctx.stroke();

      // Axis title θ positioned below tick labels with clean separation
      ctx.font = '500 12px "Inter", system-ui, sans-serif';
      ctx.fillStyle = '#475569';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'bottom';
      ctx.fillText('Angle θ', (pLeft + pRight) * 0.5, box.y + box.h - 5);

      ctx.restore();
      ctx.restore();

      return { markerX, markerY };
    };

    const cosMarker = drawWaveformPanel(cosBox, {
      titleText: 'Re(z) = cos θ',
      color: COLORS.cosine,
      ghostColor: COLORS.cosineGhost,
      fn: Math.cos,
      currentValue: cosVal,
    });

    const sinMarker = drawWaveformPanel(sinBox, {
      titleText: 'Im(z) = sin θ',
      color: COLORS.sine,
      ghostColor: COLORS.sineGhost,
      fn: Math.sin,
      currentValue: sinVal,
    });

    // Synchronized dashed projection lines connecting rotating point z to BOTH waveform markers
    ctx.save();
    ctx.setLineDash([5, 5]);
    ctx.lineWidth = 1.35;

    // Projection to Cosine marker (coral/red)
    ctx.strokeStyle = COLORS.cosineDash;
    ctx.beginPath();
    ctx.moveTo(px, py);
    ctx.lineTo(cosMarker.markerX, cosMarker.markerY);
    ctx.stroke();

    // Projection to Sine marker (soft warm white)
    ctx.strokeStyle = COLORS.sineDash;
    ctx.beginPath();
    ctx.moveTo(px, py);
    ctx.lineTo(sinMarker.markerX, sinMarker.markerY);
    ctx.stroke();
    ctx.restore();

    // Glowing moving point z on top of projection origins
    ctx.save();
    const ptGlow = ctx.createRadialGradient(px, py, 2, px, py, 16);
    ptGlow.addColorStop(0, 'rgba(22, 163, 74, 0.38)');
    ptGlow.addColorStop(0.5, 'rgba(22, 163, 74, 0.14)');
    ptGlow.addColorStop(1, 'rgba(22, 163, 74, 0)');
    ctx.fillStyle = ptGlow;
    ctx.beginPath();
    ctx.arc(px, py, 16, 0, TWO_PI);
    ctx.fill();

    ctx.fillStyle = COLORS.vector;
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.arc(px, py, 5.5, 0, TWO_PI);
    ctx.fill();
    ctx.stroke();

    // Origin dot
    ctx.fillStyle = COLORS.axisText;
    ctx.beginPath();
    ctx.arc(cx, cy, 3, 0, TWO_PI);
    ctx.fill();
    ctx.restore();

    ctx.restore();
  }, []);

  // Redraw smoothly whenever angleDeg changes
  useEffect(() => {
    drawFrame(angleDeg);
  }, [angleDeg, drawFrame]);

  // Handle responsive resizing via ResizeObserver
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return undefined;
    let frameId = null;

    const ro = new ResizeObserver(() => {
      if (frameId !== null) window.cancelAnimationFrame(frameId);
      frameId = window.requestAnimationFrame(() => {
        frameId = null;
        drawFrame(angleDegRef.current);
      });
    });
    ro.observe(container);
    return () => {
      if (frameId !== null) window.cancelAnimationFrame(frameId);
      ro.disconnect();
    };
  }, [drawFrame]);

  const scrubAngleFromPointer = useCallback(
    (clientX, clientY) => {
      const canvas = canvasRef.current;
      if (!canvas || !onAngleChange) return;
      const rect = canvas.getBoundingClientRect();
      const { cx, cy, topH } = planeGeomRef.current;
      const x = clientX - rect.left;
      const y = clientY - rect.top;

      // Only scrub if pointer started/is in the complex plane zone
      if (y > topH + 16 && !isDraggingRef.current) return;

      const dx = x - cx;
      const dy = -(y - cy);
      let deg = (Math.atan2(dy, dx) * 180) / Math.PI;
      if (deg < 0) deg += 360;
      onAngleChange(Math.round(deg * 10) / 10);
    },
    [onAngleChange]
  );

  const handlePointerDown = (e) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const y = e.clientY - rect.top;
    if (y > planeGeomRef.current.topH + 16) return;
    isDraggingRef.current = true;
    canvas.setPointerCapture?.(e.pointerId);
    scrubAngleFromPointer(e.clientX, e.clientY);
  };

  const handlePointerMove = (e) => {
    if (!isDraggingRef.current) return;
    scrubAngleFromPointer(e.clientX, e.clientY);
  };

  const handlePointerUp = (e) => {
    if (!isDraggingRef.current) return;
    isDraggingRef.current = false;
    canvasRef.current?.releasePointerCapture?.(e.pointerId);
  };

  // Live mathematical readout values
  const thetaRad = degToRad(angleDeg);
  const { real: cosVal, imag: sinVal } = computeEuler(thetaRad, 1);
  const imAbs = Math.abs(sinVal).toFixed(2);
  const imSign = sinVal >= 0 ? '+' : '−';
  const zDisplay = `${cosVal.toFixed(2)} ${imSign} ${imAbs}i`;

  return (
    <ChartBox
      title="Complex Plane e^(iθ)"
      minHeightClass="h-[430px] sm:h-[470px] lg:h-[500px]"
      legend={
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 font-sans text-[12px] font-medium text-[#334155]">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-3.5 h-[2.5px] rounded-full bg-[#0284C7] inline-block" />
            <span>Vector e^(iθ)</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-3.5 h-[2.5px] rounded-full bg-[#7C3AED] inline-block" />
            <span>Re(z) = cos θ</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-3.5 h-[2.5px] rounded-full bg-[#0D9488] inline-block" />
            <span>Im(z) = sin θ</span>
          </span>
        </div>
      }
      headerMeta={
        <span className="font-mono text-[12px] font-semibold text-[#6D28D9] tabular-nums">
          z = {zDisplay}
        </span>
      }
    >
      <div ref={containerRef} className="w-full h-full min-h-[240px] overflow-hidden">
        <canvas
          ref={canvasRef}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          className="block w-full h-full cursor-crosshair touch-none select-none"
          aria-label="Interactive HTML5 Canvas animation of Euler's Formula e^(iθ) = cos θ + i sin θ"
        />
      </div>
    </ChartBox>
  );
}
