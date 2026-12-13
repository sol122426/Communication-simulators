import React, { useState, useMemo, useEffect, useRef, useCallback } from 'react';
import { createPortal } from 'react-dom';
import katex from 'katex';
import {
  Play,
  Pause,
  GitCompareArrows,
  ChevronRight,
  ChevronDown,
  Lightbulb,
  Plus,
  Minus,
  Maximize2,
  Minimize2,
} from 'lucide-react';
import { useMoreParametersDrawer } from '../../components/platform/GraphFirstControls.jsx';
import { useWorkspaceNav } from '../../components/platform/WorkspaceNavContext.jsx';

const MAX_ADDED_EPICYCLES = 5;
const CURVE_SAMPLES = 720;
const TWO_PI = Math.PI * 2;

const EPICYCLE_COLORS = [
  '#2563EB', // Base circle vector (INPUT blue)
  '#EA580C', // Epicycle 1 (OUTPUT orange)
  '#16A34A', // Epicycle 2 (green)
  '#0369A1', // Epicycle 3 (sky-blue)
  '#0D9488', // Epicycle 4 (teal)
  '#D97706', // Epicycle 5 (amber)
];

function createDefaultEpicycles() {
  return [
    { id: 1, amp: 0.42, freq: 3, phaseDeg: 0 },
    { id: 2, amp: 0.14, freq: -4, phaseDeg: 0 },
    { id: 3, amp: 0.1, freq: 13, phaseDeg: 0 },
    { id: 4, amp: 0.08, freq: -3, phaseDeg: 0 },
    { id: 5, amp: 0.06, freq: 11, phaseDeg: 0 },
  ];
}

const GROWTH_STAGES = [
  {
    id: 'stage_circle',
    step: 1,
    shortLabel: '1 · Circle',
    label: 'Stage 1: Full Circle (1 Vector)',
    r0: 1.1,
    count: 0,
    epicycles: [
      { id: 1, amp: 0, freq: 3, phaseDeg: 0 },
      { id: 2, amp: 0, freq: -4, phaseDeg: 0 },
      { id: 3, amp: 0, freq: 13, phaseDeg: 0 },
      { id: 4, amp: 0, freq: -3, phaseDeg: 0 },
      { id: 5, amp: 0, freq: 11, phaseDeg: 0 },
    ],
    summary:
      'Only the base rotating vector (k₀ = +1) is active, so its tip sweeps a perfect full circle of constant radius R₀ = 1.10.',
  },
  {
    id: 'stage_2_petals',
    step: 2,
    shortLabel: '2 · 2 Petals',
    label: 'Stage 2: 2-Petal Loop (Circle + 1 Epicycle)',
    r0: 1.0,
    count: 1,
    epicycles: [
      { id: 1, amp: 0.42, freq: 3, phaseDeg: 0 },
      { id: 2, amp: 0, freq: -4, phaseDeg: 0 },
      { id: 3, amp: 0, freq: 13, phaseDeg: 0 },
      { id: 4, amp: 0, freq: -3, phaseDeg: 0 },
      { id: 5, amp: 0, freq: 11, phaseDeg: 0 },
    ],
    summary:
      'Attaching one epicycle at k₁ = +3 (relative speed |3 − 1| = 2) stretches the circle into 2 symmetric petals as amplitude A₁ grows.',
  },
  {
    id: 'stage_3_petals',
    step: 3,
    shortLabel: '3 · 3 Petals',
    label: 'Stage 3: 3-Petal Trefoil (Frequency Shift k₁ = 4)',
    r0: 1.0,
    count: 1,
    epicycles: [
      { id: 1, amp: 0.38, freq: 4, phaseDeg: 0 },
      { id: 2, amp: 0, freq: -4, phaseDeg: 0 },
      { id: 3, amp: 0, freq: 13, phaseDeg: 0 },
      { id: 4, amp: 0, freq: -3, phaseDeg: 0 },
      { id: 5, amp: 0, freq: 11, phaseDeg: 0 },
    ],
    summary:
      'Shifting epicycle frequency from k₁ = +3 to k₁ = +4 changes the relative rotation rate to |4 − 1| = 3, transforming 2 petals into 3 petals.',
  },
  {
    id: 'stage_5_petals',
    step: 4,
    shortLabel: '4 · 5 Petals',
    label: 'Stage 4: 5-Petal Bloom (Counter-Rotating Pair)',
    r0: 1.05,
    count: 2,
    epicycles: [
      { id: 1, amp: 0.34, freq: 6, phaseDeg: 0 },
      { id: 2, amp: 0.14, freq: -4, phaseDeg: 0 },
      { id: 3, amp: 0, freq: 13, phaseDeg: 0 },
      { id: 4, amp: 0, freq: -3, phaseDeg: 0 },
      { id: 5, amp: 0, freq: 11, phaseDeg: 0 },
    ],
    summary:
      'Combining forward epicycle k₁ = +6 with counter-rotating k₂ = −4 (both satisfy |k − 1| = 5) sculpts a smooth 5-petal blossom.',
  },
  {
    id: 'stage_6_crown',
    step: 5,
    shortLabel: '5 · 6-Fold',
    label: 'Stage 5: 6-Fold Crown (3 Epicycles)',
    r0: 1.05,
    count: 3,
    epicycles: [
      { id: 1, amp: 0.3, freq: 7, phaseDeg: 0 },
      { id: 2, amp: 0.18, freq: -5, phaseDeg: 0 },
      { id: 3, amp: 0.1, freq: 13, phaseDeg: 0 },
      { id: 4, amp: 0, freq: -3, phaseDeg: 0 },
      { id: 5, amp: 0, freq: 11, phaseDeg: 0 },
    ],
    summary:
      'Adding a 3rd high-frequency epicycle at k₃ = +13 (|13 − 1| = 12) sharpens and crowns the 6 primary lotus petals.',
  },
  {
    id: 'stage_8_mandala',
    step: 6,
    shortLabel: '6 · 8-Petal',
    label: 'Stage 6: 8-Petal Mandala (4 Epicycles)',
    r0: 1.05,
    count: 4,
    epicycles: [
      { id: 1, amp: 0.28, freq: 9, phaseDeg: 0 },
      { id: 2, amp: 0.2, freq: -7, phaseDeg: 0 },
      { id: 3, amp: 0.11, freq: 17, phaseDeg: 0 },
      { id: 4, amp: 0.08, freq: -3, phaseDeg: 0 },
      { id: 5, amp: 0, freq: 11, phaseDeg: 0 },
    ],
    summary:
      'Four tip-to-tail epicycles layer 8-fold symmetry (k₁ = +9, k₂ = −7), fine 16-fold tips (k₃ = +17), and 4-fold depth alternation (k₄ = −3).',
  },
];

function clamp(val, min, max) {
  return Math.min(max, Math.max(min, val));
}

function roundTo(val, step) {
  return Number((Math.round(val / step) * step).toFixed(3));
}

/**
 * Compute tip-to-tail epicycle chain and final point at angle thetaRad.
 */
function evaluateEpicycleChain(thetaRad, r0, epicycles, activeCount) {
  const vectors = [];
  let x = 0;
  let y = 0;

  // Base vector m = 0 (k0 = +1)
  const dx0 = r0 * Math.cos(thetaRad);
  const dy0 = r0 * Math.sin(thetaRad);
  vectors.push({
    index: 0,
    cx: 0,
    cy: 0,
    tx: dx0,
    ty: dy0,
    radius: r0,
    freq: 1,
    color: EPICYCLE_COLORS[0],
  });
  x += dx0;
  y += dy0;

  const limit = Math.min(activeCount, epicycles.length);
  for (let i = 0; i < limit; i++) {
    const ep = epicycles[i];
    const amp = ep.amp;
    const phaseRad = (ep.phaseDeg * Math.PI) / 180;
    const ang = ep.freq * thetaRad + phaseRad;
    const dx = amp * Math.cos(ang);
    const dy = amp * Math.sin(ang);
    vectors.push({
      index: i + 1,
      cx: x,
      cy: y,
      tx: x + dx,
      ty: y + dy,
      radius: amp,
      freq: ep.freq,
      color: EPICYCLE_COLORS[(i + 1) % EPICYCLE_COLORS.length],
    });
    x += dx;
    y += dy;
  }

  return { x, y, r: Math.hypot(x, y), vectors };
}

function sampleContour(r0, epicycles, activeCount) {
  const pts = new Array(CURVE_SAMPLES + 1);
  let minR = Infinity;
  let maxR = 0;

  for (let i = 0; i <= CURVE_SAMPLES; i++) {
    const theta = (i / CURVE_SAMPLES) * TWO_PI;
    const res = evaluateEpicycleChain(theta, r0, epicycles, activeCount);
    pts[i] = { theta, deg: (i / CURVE_SAMPLES) * 360, x: res.x, y: res.y, r: res.r };
    if (res.r < minR) minR = res.r;
    if (res.r > maxR) maxR = res.r;
  }

  return { points: pts, minR, maxR };
}

/**
 * Smoothly transition parameters between two Growth Stages.
 * For clean vector continuity, departing frequencies shrink to 0 during [0, 0.5]
 * and arriving frequencies grow from 0 during [0.5, 1.0].
 */
function interpolateStages(stageA, stageB, t) {
  const eased = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
  const r0 = stageA.r0 + (stageB.r0 - stageA.r0) * eased;
  const maxCount = Math.max(stageA.count, stageB.count);
  const epicycles = [];

  for (let i = 0; i < MAX_ADDED_EPICYCLES; i++) {
    const aEp = stageA.epicycles[i];
    const bEp = stageB.epicycles[i];
    const aActive = i < stageA.count ? aEp.amp : 0;
    const bActive = i < stageB.count ? bEp.amp : 0;

    if (aEp.freq === bEp.freq) {
      const pDiff = bEp.phaseDeg - aEp.phaseDeg;
      epicycles.push({
        id: i + 1,
        amp: aActive + (bActive - aActive) * eased,
        freq: bEp.freq,
        phaseDeg: aEp.phaseDeg + pDiff * eased,
      });
    } else if (eased < 0.5) {
      const shrink = 1 - eased * 2;
      epicycles.push({
        id: i + 1,
        amp: aActive * shrink,
        freq: aEp.freq,
        phaseDeg: aEp.phaseDeg,
      });
    } else {
      const grow = (eased - 0.5) * 2;
      epicycles.push({
        id: i + 1,
        amp: bActive * grow,
        freq: bEp.freq,
        phaseDeg: bEp.phaseDeg,
      });
    }
  }

  return { r0, count: maxCount, epicycles };
}

function buildEpicycleFormulaTex(r0, epicycles, activeCount) {
  let tex = `z(\\theta) = ${r0.toFixed(2)}e^{j\\theta}`;
  const active = epicycles.slice(0, activeCount).filter((e) => e.amp >= 0.005);
  for (const ep of active) {
    const phasePart =
      Math.abs(ep.phaseDeg) >= 1
        ? ` ${ep.phaseDeg >= 0 ? '+' : '-'} ${Math.abs(ep.phaseDeg).toFixed(0)}^\\circ`
        : '';
    const freqStr = ep.freq === 1 ? '' : ep.freq === -1 ? '-' : `${ep.freq}`;
    tex += ` + ${ep.amp.toFixed(2)}e^{j(${freqStr}\\theta${phasePart})}`;
  }
  return tex;
}

function drawArrowHead(ctx, x1, y1, x2, y2, color, size = 7) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const len = Math.hypot(dx, dy);
  if (len < 6) return;
  const ang = Math.atan2(dy, dx);
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(x2, y2);
  ctx.lineTo(x2 - size * Math.cos(ang - 0.38), y2 - size * Math.sin(ang - 0.38));
  ctx.lineTo(x2 - size * Math.cos(ang + 0.38), y2 - size * Math.sin(ang + 0.38));
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.fill();
  ctx.restore();
}

function computeEpicycleGeometry(width, height, contour, pinnedContour, exportHeader, canvasZoom = 1) {
  const topPad = exportHeader ? 44 : 12;
  const bottomPad = exportHeader ? 32 : 12;
  const cx = width * 0.5;
  const cy = topPad + (height - topPad - bottomPad) * 0.5;
  const maxPxRadius = Math.min(width - 28, height - topPad - bottomPad) * 0.47 * canvasZoom;

  let extent = Math.max(1.3, contour.maxR);
  if (pinnedContour) extent = Math.max(extent, pinnedContour.maxR);
  const gridStep = extent <= 1.8 ? 0.5 : 1.0;
  const outerGridR = Math.ceil((extent * 1.08) / gridStep) * gridStep;
  const scale = maxPxRadius / (outerGridR || 1);

  return { topPad, bottomPad, cx, cy, maxPxRadius, extent, gridStep, outerGridR, scale };
}

function renderEpicyclePlane(ctx, width, height, state) {
  const {
    contour,
    pinnedContour,
    chain,
    thetaRad,
    showCircles,
    showFullPreview,
    exportHeader,
    stageLabel,
    canvasZoom = 1,
    hoverPoint = null,
  } = state;

  ctx.save();
  ctx.fillStyle = '#F8F9FC';
  ctx.fillRect(0, 0, width, height);

  const {
    topPad,
    bottomPad,
    cx,
    cy,
    gridStep,
    outerGridR,
    scale,
  } = computeEpicycleGeometry(width, height, contour, pinnedContour, exportHeader, canvasZoom);

  if (exportHeader) {
    ctx.fillStyle = '#0F172A';
    ctx.font = '600 17px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('Fourier Epicycles: Circle → Petals Progression', 20, 26);
    ctx.fillStyle = '#334155';
    ctx.font = '500 13px "JetBrains Mono", monospace';
    ctx.textAlign = 'right';
    ctx.fillText(stageLabel || '', width - 20, 26);
  }

  const ringCount = Math.max(2, Math.round(outerGridR / gridStep));
  const axisReach = outerGridR * scale + 14;
  const hAxisReach = Math.min(Math.max(axisReach + 24, width * 0.5 - 88), width * 0.5 - 68);
  const vAxisReach = Math.min(axisReach + 6, (height - topPad - bottomPad) * 0.5 - 14);

  // Subtle 1px #E2E8F0 Cartesian grid lines spanning the entire canvas edge-to-edge
  const stepPx = Math.max(8, gridStep * scale);
  const maxHGrid = Math.ceil((width * 0.5) / stepPx);
  const maxVGrid = Math.ceil((height * 0.5) / stepPx);
  ctx.strokeStyle = '#E2E8F0';
  ctx.lineWidth = 1;
  ctx.setLineDash([]);
  for (let i = -maxVGrid; i <= maxVGrid; i++) {
    if (i === 0) continue;
    const py = cy + i * stepPx;
    if (py < 0 || py > height) continue;
    ctx.beginPath();
    ctx.moveTo(0, py);
    ctx.lineTo(width, py);
    ctx.stroke();
  }
  for (let i = -maxHGrid; i <= maxHGrid; i++) {
    if (i === 0) continue;
    const px = cx + i * stepPx;
    if (px < 0 || px > width) continue;
    ctx.beginPath();
    ctx.moveTo(px, 0);
    ctx.lineTo(px, height);
    ctx.stroke();
  }

  // Concentric Polar Circle Guides: #E2E8F0, dashed
  let lastLabeledPxR = -100;
  for (let i = 1; i <= ringCount; i++) {
    const rVal = i * gridStep;
    const pxR = rVal * scale;
    ctx.beginPath();
    ctx.arc(cx, cy, pxR, 0, TWO_PI);
    ctx.strokeStyle = '#E2E8F0';
    ctx.setLineDash([4, 4]);
    ctx.lineWidth = 1.2;
    ctx.stroke();

    if (pxR - lastLabeledPxR >= 24) {
      lastLabeledPxR = pxR;
      const lblX = cx + pxR * Math.cos(-Math.PI / 4) + 4;
      const lblY = cy + pxR * Math.sin(-Math.PI / 4) - 2;
      ctx.save();
      ctx.setLineDash([]);
      ctx.font = '600 12.5px "JetBrains Mono", monospace';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.lineWidth = 3.5;
      ctx.strokeStyle = '#F8F9FC';
      ctx.strokeText(rVal.toFixed(1), lblX, lblY);
      ctx.fillStyle = '#475569';
      ctx.fillText(rVal.toFixed(1), lblX, lblY);
      ctx.restore();
    }
  }
  ctx.setLineDash([]);

  // Main Axes (Re / Im): #64748B
  ctx.strokeStyle = '#64748B';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(cx - hAxisReach, cy);
  ctx.lineTo(cx + hAxisReach, cy);
  ctx.moveTo(cx, cy - vAxisReach);
  ctx.lineTo(cx, cy + vAxisReach);
  ctx.stroke();

  // Cardinal Angle Labels: #0F172A, 14px, font-weight 600 for projector clarity
  ctx.fillStyle = '#0F172A';
  ctx.font = '600 14px "JetBrains Mono", monospace';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('0° (Re)', cx + hAxisReach + 8, cy);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'bottom';
  ctx.fillText('90° (Im)', cx, cy - vAxisReach - 6);
  ctx.textAlign = 'right';
  ctx.textBaseline = 'middle';
  ctx.fillText('180°', cx - hAxisReach - 8, cy);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  ctx.fillText('270°', cx, cy + vAxisReach + 6);

  // Active OUTPUT Closed Contour Fill rgba(124, 58, 237, 0.10)
  if (contour.points.length > 0) {
    ctx.beginPath();
    contour.points.forEach((pt, idx) => {
      const px = cx + pt.x * scale;
      const py = cy - pt.y * scale;
      if (idx === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    });
    ctx.closePath();

    ctx.fillStyle = 'rgba(124, 58, 237, 0.08)';
    ctx.fill();

    if (showFullPreview) {
      ctx.strokeStyle = 'rgba(124, 58, 237, 0.28)';
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }
  }

  // Pinned Reference Contour: #0D9488, dashed, 2px
  if (pinnedContour && pinnedContour.points.length > 0) {
    ctx.beginPath();
    pinnedContour.points.forEach((pt, idx) => {
      const px = cx + pt.x * scale;
      const py = cy - pt.y * scale;
      if (idx === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    });
    ctx.closePath();
    ctx.strokeStyle = '#0D9488';
    ctx.lineWidth = 2;
    ctx.setLineDash([6, 4]);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  // Active OUTPUT Traced Trail from 0 -> thetaRad (#7C3AED violet, 3px)
  const normTheta = ((thetaRad % TWO_PI) + TWO_PI) % TWO_PI;
  const maxSampleIdx = Math.max(1, Math.round((normTheta / TWO_PI) * CURVE_SAMPLES));
  ctx.beginPath();
  for (let i = 0; i <= maxSampleIdx; i++) {
    const pt = contour.points[i];
    const px = cx + pt.x * scale;
    const py = cy - pt.y * scale;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.strokeStyle = '#7C3AED';
  ctx.lineWidth = 3.2;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.stroke();

  // Tip-to-Tail Rotating Epicycles & Vectors
  for (const vec of chain.vectors) {
    if (vec.radius < 0.002) continue;
    const vcx = cx + vec.cx * scale;
    const vcy = cy - vec.cy * scale;
    const vtx = cx + vec.tx * scale;
    const vty = cy - vec.ty * scale;
    const vr = vec.radius * scale;

    if (showCircles && vec.index > 0) {
      ctx.beginPath();
      ctx.arc(vcx, vcy, vr, 0, TWO_PI);
      ctx.strokeStyle = '#CBD5E1';
      ctx.setLineDash([4, 4]);
      ctx.lineWidth = 1.4;
      ctx.stroke();
      ctx.setLineDash([]);
    }

    // Vector arrow
    const vecColor = vec.index === 0 ? '#EA580C' : vec.color;
    ctx.beginPath();
    ctx.moveTo(vcx, vcy);
    ctx.lineTo(vtx, vty);
    ctx.strokeStyle = vecColor;
    ctx.lineWidth = vec.index === 0 ? 2.8 : 2.2;
    ctx.stroke();
    drawArrowHead(ctx, vcx, vcy, vtx, vty, vecColor, vec.index === 0 ? 9 : 7.5);

    // Joint pivot dot
    ctx.beginPath();
    ctx.arc(vcx, vcy, 3, 0, TWO_PI);
    ctx.fillStyle = vecColor;
    ctx.fill();
  }

  // Tracing Pen Tip Marker (#EA580C, radius >= 6px, 2px white outline)
  const penX = cx + chain.x * scale;
  const penY = cy - chain.y * scale;
  ctx.beginPath();
  ctx.arc(penX, penY, 6.5, 0, TWO_PI);
  ctx.fillStyle = '#EA580C';
  ctx.fill();
  ctx.strokeStyle = '#FFFFFF';
  ctx.lineWidth = 2;
  ctx.stroke();

  // Interactive Hover Crosshair & Live Readout Pill (synced from either graph)
  if (!exportHeader && hoverPoint) {
    const hPxX = cx + hoverPoint.x * scale;
    const hPxY = cy - hoverPoint.y * scale;

    ctx.save();
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(hPxX, hPxY);
    ctx.strokeStyle = '#0D9488';
    ctx.lineWidth = 1.6;
    ctx.setLineDash([4, 4]);
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.beginPath();
    ctx.arc(hPxX, hPxY, 5.5, 0, TWO_PI);
    ctx.fillStyle = '#0D9488';
    ctx.fill();
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 2;
    ctx.stroke();

    const signIm = hoverPoint.y >= 0 ? '+' : '−';
    const readout = `θ=${Math.round(hoverPoint.deg)}°  z=${hoverPoint.x.toFixed(2)}${signIm}j${Math.abs(hoverPoint.y).toFixed(2)}  |z|=${hoverPoint.r.toFixed(2)}`;
    ctx.font = '600 12px "JetBrains Mono", monospace';
    const textW = ctx.measureText(readout).width;
    const boxW = textW + 18;
    const boxH = 26;
    const boxX = 12;
    const boxY = 10;

    ctx.fillStyle = 'rgba(255, 255, 255, 0.94)';
    ctx.strokeStyle = '#CBD5E1';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    if (ctx.roundRect) {
      ctx.roundRect(boxX, boxY, boxW, boxH, 7);
    } else {
      ctx.rect(boxX, boxY, boxW, boxH);
    }
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#0F172A';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(readout, boxX + 9, boxY + boxH / 2);
    ctx.restore();
  }

  if (exportHeader) {
    ctx.fillStyle = '#334155';
    ctx.font = '500 13px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.fillText(
      'z(θ) = R₀ e^(jθ) + Σ Aₘ e^(j(kₘθ + φₘ))',
      width * 0.5,
      height - 10
    );
  }

  ctx.restore();
}

export default function EpicyclePetalSection({
  topicTitle = 'Epicycles',
  onBannerMetaChange = null,
  onRegisterReset = null,
}) {
  const { showParameters = true } = useWorkspaceNav();
  const [r0, setR0] = useState(GROWTH_STAGES[1].r0);
  const [epicycleCount, setEpicycleCount] = useState(GROWTH_STAGES[1].count);
  const [epicycles, setEpicycles] = useState(createDefaultEpicycles);
  const [activeStageId, setActiveStageId] = useState(GROWTH_STAGES[1].id);

  // Playback & Progression Animation
  const [isPlaying, setIsPlaying] = useState(true);
  const [isAutoGrowing, setIsAutoGrowing] = useState(false);
  const [autoGrowProgress, setAutoGrowProgress] = useState(0); // 0 .. (GROWTH_STAGES.length - 1)
  const [thetaDeg, setThetaDeg] = useState(215);
  const [rotationSpeed, setRotationSpeed] = useState(1);

  // Visualization & Parameter Shift Comparison toggles
  const [showCircles, setShowCircles] = useState(true);
  const [showFullPreview, setShowFullPreview] = useState(true);
  const [pinnedSnapshot, setPinnedSnapshot] = useState(null);
  const [fullscreenCard, setFullscreenCard] = useState(null); // null | 'radial' | 'plane'
  const [canvasZoom, setCanvasZoom] = useState(1);
  const [radialZoom, setRadialZoom] = useState(1);
  const [radialCenterDeg, setRadialCenterDeg] = useState(180);
  const [hoverAngleDeg, setHoverAngleDeg] = useState(null);
  const [isDraggingCanvasTheta, setIsDraggingCanvasTheta] = useState(false);
  const [isDraggingRadialTheta, setIsDraggingRadialTheta] = useState(false);
  const { isDrawerOpen, toggleDrawer } = useMoreParametersDrawer();

  const canvasWrapRef = useRef(null);
  const canvasRef = useRef(null);
  const [canvasDim, setCanvasDim] = useState({ width: 460, height: 310 });
  const radialWrapRef = useRef(null);
  const radialSvgRef = useRef(null);
  const [radialDim, setRadialDim] = useState({ width: 580, height: 310 });

  const isBoxFullscreen = fullscreenCard !== null;

  useEffect(() => {
    if (!isBoxFullscreen) return undefined;
    const onKey = (e) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        setFullscreenCard(null);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isBoxFullscreen]);

  // Active effective parameters (either manual sliders or smooth Auto-Grow interpolation)
  const effectiveParams = useMemo(() => {
    if (!isAutoGrowing) {
      return { r0, count: epicycleCount, epicycles, stageLabel: null };
    }
    const maxStageIdx = GROWTH_STAGES.length - 1;
    const clamped = clamp(autoGrowProgress, 0, maxStageIdx);
    const idxA = Math.min(maxStageIdx - 1, Math.floor(clamped));
    const idxB = idxA + 1;
    const localT = clamped - idxA;
    // Dwell 55% on stageA, then smoothly morph over 45% toward stageB
    const morphT = localT <= 0.55 ? 0 : (localT - 0.55) / 0.45;
    const blended = interpolateStages(GROWTH_STAGES[idxA], GROWTH_STAGES[idxB], morphT);
    const displayStage = morphT > 0.5 ? GROWTH_STAGES[idxB] : GROWTH_STAGES[idxA];
    return {
      ...blended,
      stageLabel: displayStage.label,
      stageSummary: displayStage.summary,
      stageId: displayStage.id,
    };
  }, [isAutoGrowing, autoGrowProgress, r0, epicycleCount, epicycles]);

  const thetaRad = (thetaDeg * Math.PI) / 180;

  const contour = useMemo(
    () => sampleContour(effectiveParams.r0, effectiveParams.epicycles, effectiveParams.count),
    [effectiveParams]
  );

  const chain = useMemo(
    () =>
      evaluateEpicycleChain(
        thetaRad,
        effectiveParams.r0,
        effectiveParams.epicycles,
        effectiveParams.count
      ),
    [thetaRad, effectiveParams]
  );

  // Sync Auto-Grow final stage back into manual sliders when it finishes
  useEffect(() => {
    if (!isPlaying && !isAutoGrowing) return undefined;
    let rafId = null;
    let lastTs = performance.now();

    const step = (now) => {
      const dt = Math.min(0.05, (now - lastTs) / 1000);
      lastTs = now;

      if (isPlaying) {
        setThetaDeg((prev) => (prev + dt * 78 * rotationSpeed) % 360);
      }

      if (isAutoGrowing) {
        setAutoGrowProgress((prev) => {
          const maxIdx = GROWTH_STAGES.length - 1;
          const next = prev + dt * 0.34 * rotationSpeed;
          if (next >= maxIdx) {
            const finalStage = GROWTH_STAGES[maxIdx];
            setIsAutoGrowing(false);
            setR0(finalStage.r0);
            setEpicycleCount(finalStage.count);
            setEpicycles(finalStage.epicycles.map((e) => ({ ...e })));
            setActiveStageId(finalStage.id);
            return maxIdx;
          }
          return next;
        });
      }

      rafId = window.requestAnimationFrame(step);
    };

    rafId = window.requestAnimationFrame(step);
    return () => {
      if (rafId !== null) window.cancelAnimationFrame(rafId);
    };
  }, [isPlaying, isAutoGrowing, rotationSpeed]);

  // Responsive HiDPI Canvas Sizing
  useEffect(() => {
    const el = canvasWrapRef.current;
    if (!el) return undefined;
    let frameId = null;
    const update = () => {
      const rect = el.getBoundingClientRect();
      const w = Math.max(280, Math.floor(rect.width));
      const rawH = Math.floor(rect.height);
      const h = isBoxFullscreen
        ? Math.max(260, rawH || Math.floor(window.innerHeight * 0.56))
        : Math.max(240, rawH > 80 ? rawH : Math.min(325, Math.floor(w * 0.58)));
      setCanvasDim((prev) => (prev.width === w && prev.height === h ? prev : { width: w, height: h }));
    };
    const scheduleUpdate = () => {
      if (frameId !== null) window.cancelAnimationFrame(frameId);
      frameId = window.requestAnimationFrame(() => {
        frameId = null;
        update();
      });
    };
    update();
    if (typeof ResizeObserver !== 'undefined') {
      const obs = new ResizeObserver(scheduleUpdate);
      obs.observe(el);
      return () => {
        if (frameId !== null) window.cancelAnimationFrame(frameId);
        obs.disconnect();
      };
    }
    window.addEventListener('resize', scheduleUpdate);
    return () => {
      if (frameId !== null) window.cancelAnimationFrame(frameId);
      window.removeEventListener('resize', scheduleUpdate);
    };
  }, [isBoxFullscreen]);

  // Responsive Radial Envelope SVG Sizing (eliminates left/right whitespace)
  useEffect(() => {
    const el = radialWrapRef.current;
    if (!el) return undefined;
    let frameId = null;
    const update = () => {
      const rect = el.getBoundingClientRect();
      const w = Math.max(300, Math.floor(rect.width));
      const h = Math.max(165, Math.floor(rect.height));
      if (rect.width > 40 && rect.height > 40) {
        setRadialDim((prev) => (prev.width === w && prev.height === h ? prev : { width: w, height: h }));
      }
    };
    const scheduleUpdate = () => {
      if (frameId !== null) window.cancelAnimationFrame(frameId);
      frameId = window.requestAnimationFrame(() => {
        frameId = null;
        update();
      });
    };
    update();
    if (typeof ResizeObserver !== 'undefined') {
      const obs = new ResizeObserver(scheduleUpdate);
      obs.observe(el);
      return () => {
        if (frameId !== null) window.cancelAnimationFrame(frameId);
        obs.disconnect();
      };
    }
    window.addEventListener('resize', scheduleUpdate);
    return () => {
      if (frameId !== null) window.cancelAnimationFrame(frameId);
      window.removeEventListener('resize', scheduleUpdate);
    };
  }, [isBoxFullscreen]);

  const hoveredContourPoint = useMemo(() => {
    if (hoverAngleDeg === null || !contour.points.length) return null;
    const normDeg = ((hoverAngleDeg % 360) + 360) % 360;
    const idx = Math.min(
      contour.points.length - 1,
      Math.max(0, Math.round((normDeg / 360) * CURVE_SAMPLES))
    );
    return contour.points[idx];
  }, [hoverAngleDeg, contour.points]);

  // Draw Canvas
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const { width, height } = canvasDim;
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);

    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    renderEpicyclePlane(ctx, width, height, {
      contour,
      pinnedContour: pinnedSnapshot?.contour || null,
      chain,
      thetaRad,
      showCircles,
      showFullPreview,
      exportHeader: false,
      stageLabel: '',
      canvasZoom,
      hoverPoint: hoveredContourPoint,
    });
  }, [
    canvasDim,
    contour,
    pinnedSnapshot,
    chain,
    thetaRad,
    showCircles,
    showFullPreview,
    canvasZoom,
    hoveredContourPoint,
  ]);

  // Handlers
  const handleSelectStage = useCallback((stage) => {
    setIsAutoGrowing(false);
    setActiveStageId(stage.id);
    setR0(stage.r0);
    setEpicycleCount(stage.count);
    setEpicycles(stage.epicycles.map((e) => ({ ...e })));
  }, []);

  const handleStartAutoGrow = useCallback(() => {
    if (isAutoGrowing) {
      // Freeze current interpolated state into manual sliders
      setR0(roundTo(effectiveParams.r0, 0.05));
      setEpicycleCount(effectiveParams.count);
      setEpicycles(
        effectiveParams.epicycles.map((e) => ({
          ...e,
          amp: roundTo(e.amp, 0.02),
          phaseDeg: Math.round(e.phaseDeg),
        }))
      );
      setIsAutoGrowing(false);
      setActiveStageId('');
      return;
    }
    setAutoGrowProgress(0);
    setIsAutoGrowing(true);
    setIsPlaying(true);
    setActiveStageId('');
  }, [isAutoGrowing, effectiveParams]);

  const handleTogglePin = useCallback(() => {
    if (pinnedSnapshot) {
      setPinnedSnapshot(null);
    } else {
      const stage = GROWTH_STAGES.find((s) => s.id === activeStageId);
      setPinnedSnapshot({
        label: stage ? stage.shortLabel : `R₀=${effectiveParams.r0.toFixed(2)}, M=${effectiveParams.count}`,
        contour,
      });
    }
  }, [pinnedSnapshot, activeStageId, effectiveParams, contour]);

  const handleChangeR0 = useCallback((val) => {
    setIsAutoGrowing(false);
    setActiveStageId('');
    setR0(roundTo(clamp(val, 0.3, 1.8), 0.05));
  }, []);

  const handleChangeCount = useCallback((val) => {
    setIsAutoGrowing(false);
    setActiveStageId('');
    const nextCount = clamp(Math.round(val), 0, MAX_ADDED_EPICYCLES);
    setEpicycleCount(nextCount);
    // Ensure newly revealed epicycles start with a clean non-zero amplitude if 0
    if (nextCount > 0) {
      setEpicycles((prev) =>
        prev.map((ep, idx) =>
          idx === nextCount - 1 && ep.amp < 0.02 ? { ...ep, amp: 0.25 } : ep
        )
      );
    }
  }, []);

  const handleUpdateEpicycle = useCallback((idx, field, val) => {
    setIsAutoGrowing(false);
    setActiveStageId('');
    setEpicycles((prev) =>
      prev.map((ep, i) => {
        if (i !== idx) return ep;
        if (field === 'amp') return { ...ep, amp: roundTo(clamp(val, 0, 0.9), 0.02) };
        if (field === 'freq') return { ...ep, freq: clamp(Math.round(val), -18, 18) };
        if (field === 'phaseDeg') return { ...ep, phaseDeg: clamp(Math.round(val), -180, 180) };
        return ep;
      })
    );
  }, []);

  // KaTeX equation & insight summary
  const formulaHtml = useMemo(() => {
    const tex = buildEpicycleFormulaTex(
      effectiveParams.r0,
      effectiveParams.epicycles,
      effectiveParams.count
    );
    return katex.renderToString(tex, { throwOnError: false, displayMode: false });
  }, [effectiveParams]);

  const activeStageMeta = GROWTH_STAGES.find(
    (s) => s.id === (effectiveParams.stageId || activeStageId)
  );

  const dynamicUnderstanding = useMemo(() => {
    if (effectiveParams.stageSummary) {
      return `${effectiveParams.stageSummary} As the primary arm rotates through θ = 0°–360°, the radial envelope |z(θ)| spans from ${contour.minR.toFixed(
        2
      )} to ${contour.maxR.toFixed(2)}, illustrating how harmonic vector interference sculpts closed curves in the complex plane.`;
    }
    if (activeStageMeta) {
      return `${activeStageMeta.summary} Watching both graphs together reveals how each outward petal aligns directly with a peak in the unwrapped radial profile |z(θ)|.`;
    }

    const activeList = effectiveParams.epicycles
      .slice(0, effectiveParams.count)
      .filter((e) => e.amp >= 0.01);
    if (activeList.length === 0) {
      return `With 0 added epicycles (or zero amplitudes), only the base rotating vector (R₀ = ${effectiveParams.r0.toFixed(
        2
      )}, k₀ = +1) remains active. Because its length never changes with angle θ, the pen traces a pure circle in the complex plane and a flat horizontal line on the radial envelope plot.`;
    }
    const primary = activeList[0];
    const petals = Math.abs(primary.freq - 1);
    return `The base circle vector (R₀ = ${effectiveParams.r0.toFixed(2)}, k₀ = +1) carries ${
      activeList.length
    } rotating epicycle${activeList.length > 1 ? 's' : ''} tip-to-tail: epicycle 1 (k₁ = ${
      primary.freq
    }, A₁ = ${primary.amp.toFixed(2)}) spins ${
      primary.freq > 0 ? 'counter-clockwise' : 'clockwise'
    } and creates ${petals}-fold petal symmetry (${
      petals === 0 ? 'pure radial scaling' : `|k₁ − 1| = ${petals} lobes per full turn`
    }) with |z(θ)| ranging between ${contour.minR.toFixed(2)} and ${contour.maxR.toFixed(2)}.`;
  }, [effectiveParams, activeStageMeta, contour.minR, contour.maxR]);

  // Radial profile SVG paths |z(theta)| with independent horizontal zoom & pan
  const radialChart = useMemo(() => {
    const w = radialDim.width;
    const h = radialDim.height;
    const pad = { top: 10, right: 14, bottom: 44, left: 52 };
    const plotW = Math.max(140, w - pad.left - pad.right);
    const plotH = Math.max(110, h - pad.top - pad.bottom);

    const normThetaDeg = ((thetaDeg % 360) + 360) % 360;
    const xZoom = Math.max(1, radialZoom);
    const viewDegSpan = 360 / xZoom;
    const clampedCenterDeg = clamp(radialCenterDeg, viewDegSpan / 2, 360 - viewDegSpan / 2);
    const viewDegStart = xZoom <= 1.01 ? 0 : clampedCenterDeg - viewDegSpan / 2;
    const viewDegEnd = xZoom <= 1.01 ? 360 : clampedCenterDeg + viewDegSpan / 2;

    let baseYMax = Math.max(1.5, contour.maxR * 1.15);
    if (pinnedSnapshot) baseYMax = Math.max(baseYMax, pinnedSnapshot.contour.maxR * 1.15);
    baseYMax = Math.ceil(baseYMax * 2) / 2;
    const yMax = radialZoom < 1 ? baseYMax / Math.max(0.5, radialZoom) : baseYMax;

    const getX = (deg) =>
      pad.left + ((deg - viewDegStart) / (viewDegEnd - viewDegStart || 1)) * plotW;
    const getY = (val) => pad.top + (1 - val / (yMax || 1)) * plotH;

    const xTicks = [];
    for (let i = 0; i <= 4; i++) {
      xTicks.push(viewDegStart + (i / 4) * (viewDegEnd - viewDegStart));
    }

    const sampled = contour.points.filter((_, idx) => idx % 2 === 0);
    const mainPath = sampled
      .map((pt, idx) => `${idx === 0 ? 'M' : 'L'} ${getX(pt.deg).toFixed(1)} ${getY(pt.r).toFixed(1)}`)
      .join(' ');

    const bottomY = (pad.top + plotH).toFixed(1);
    const areaPath =
      sampled.length > 0
        ? `${mainPath} L ${getX(sampled[sampled.length - 1].deg).toFixed(1)} ${bottomY} L ${getX(
            sampled[0].deg
          ).toFixed(1)} ${bottomY} Z`
        : '';

    const pinnedPath = pinnedSnapshot
      ? pinnedSnapshot.contour.points
          .filter((_, idx) => idx % 2 === 0)
          .map(
            (pt, idx) =>
              `${idx === 0 ? 'M' : 'L'} ${getX(pt.deg).toFixed(1)} ${getY(pt.r).toFixed(1)}`
          )
          .join(' ')
      : '';

    const cursorX = getX(normThetaDeg);
    const cursorY = getY(chain.r);
    const baseCircleY = getY(effectiveParams.r0);

    return {
      w,
      h,
      pad,
      plotW,
      plotH,
      yMax,
      viewDegStart,
      viewDegEnd,
      xTicks,
      mainPath,
      areaPath,
      pinnedPath,
      cursorX,
      cursorY,
      baseCircleY,
      getX,
      getY,
    };
  }, [contour, pinnedSnapshot, thetaDeg, chain.r, effectiveParams.r0, radialDim, radialZoom, radialCenterDeg]);

  const currentHighlightedStageId = effectiveParams.stageId || activeStageId;

  const activeEpicyclesList = effectiveParams.epicycles
    .slice(0, effectiveParams.count)
    .filter((e) => e.amp >= 0.01);
  const primaryPetalCount =
    activeEpicyclesList.length === 0 ? 0 : Math.abs(activeEpicyclesList[0].freq - 1);
  const petalsStatDisplay = primaryPetalCount === 0 ? '0 (Circle)' : String(primaryPetalCount);

  const roundedTheta = Math.round(thetaDeg) % 360;
  const roundedRadius = chain.r.toFixed(3);
  const minRStr = contour.minR.toFixed(2);
  const maxRStr = contour.maxR.toFixed(2);
  const stageInlineText =
    effectiveParams.stageLabel ||
    activeStageMeta?.label ||
    `Epicycle Geometry (${effectiveParams.count + 1} Vectors)`;

  useEffect(() => {
    if (!onBannerMetaChange) return;
    onBannerMetaChange({
      inlineMeta: stageInlineText,
      metrics: [
        {
          label: 'Rotation',
          value: `θ = ${roundedTheta}°`,
          sub: `${rotationSpeed}× ${isPlaying ? 'live' : 'paused'}`,
          valueColor: '#0F172A',
        },
        {
          label: 'Radius |z|',
          value: roundedRadius,
          sub: `R₀ = ${effectiveParams.r0.toFixed(2)}`,
          valueColor: '#7C3AED',
        },
        {
          label: 'Symmetry',
          value: petalsStatDisplay === '0 (Circle)' ? 'Circle' : `${petalsStatDisplay} Petals`,
          sub: `M = ${effectiveParams.count} epicycle${effectiveParams.count === 1 ? '' : 's'}`,
          valueColor: '#0F172A',
        },
        {
          label: 'Envelope',
          value: `${minRStr} – ${maxRStr}`,
          sub: 'Min – Max |z|',
          valueColor: '#0D9488',
        },
      ],
    });
  }, [
    onBannerMetaChange,
    stageInlineText,
    roundedTheta,
    roundedRadius,
    rotationSpeed,
    isPlaying,
    effectiveParams.r0,
    effectiveParams.count,
    petalsStatDisplay,
    minRStr,
    maxRStr,
  ]);

  const handleResetAll = useCallback(() => {
    handleSelectStage(GROWTH_STAGES[1]);
    setThetaDeg(215);
    setRotationSpeed(1);
    setIsPlaying(true);
    setPinnedSnapshot(null);
    setCanvasZoom(1);
    setRadialZoom(1);
    setRadialCenterDeg(180);
    setHoverAngleDeg(null);
    setFullscreenCard(null);
  }, [handleSelectStage]);

  useEffect(() => {
    if (onRegisterReset) {
      onRegisterReset(() => handleResetAll);
    }
  }, [onRegisterReset, handleResetAll]);

  // Interactive Canvas pointer handlers (drag anywhere to scrub θ, hover to inspect, wheel to zoom)
  const computeCanvasAngleFromPointer = useCallback(
    (clientX, clientY) => {
      const canvas = canvasRef.current;
      if (!canvas) return null;
      const rect = canvas.getBoundingClientRect();
      if (!rect.width || !rect.height) return null;
      const px = ((clientX - rect.left) / rect.width) * canvasDim.width;
      const py = ((clientY - rect.top) / rect.height) * canvasDim.height;
      const geom = computeEpicycleGeometry(
        canvasDim.width,
        canvasDim.height,
        contour,
        pinnedSnapshot?.contour || null,
        false,
        canvasZoom
      );
      const dx = px - geom.cx;
      const dy = geom.cy - py;
      return ((Math.atan2(dy, dx) * 180) / Math.PI + 360) % 360;
    },
    [canvasDim, contour, pinnedSnapshot, canvasZoom]
  );

  const handleCanvasPointerDown = useCallback(
    (e) => {
      const deg = computeCanvasAngleFromPointer(e.clientX, e.clientY);
      if (deg === null) return;
      e.currentTarget.setPointerCapture?.(e.pointerId);
      setIsPlaying(false);
      setIsDraggingCanvasTheta(true);
      setThetaDeg(deg);
      setHoverAngleDeg(deg);
    },
    [computeCanvasAngleFromPointer]
  );

  const handleCanvasPointerMove = useCallback(
    (e) => {
      const deg = computeCanvasAngleFromPointer(e.clientX, e.clientY);
      if (deg === null) return;
      setHoverAngleDeg(deg);
      if (isDraggingCanvasTheta) {
        setThetaDeg(deg);
      }
    },
    [computeCanvasAngleFromPointer, isDraggingCanvasTheta]
  );

  const handleCanvasPointerUp = useCallback((e) => {
    e.currentTarget.releasePointerCapture?.(e.pointerId);
    setIsDraggingCanvasTheta(false);
  }, []);

  const handleInteractiveWheel = useCallback((e) => {
    if (Math.abs(e.deltaY) < 2) return;
    e.preventDefault();
    setCanvasZoom((z) =>
      e.deltaY < 0
        ? Math.min(2.5, Number((z * 1.15).toFixed(2)))
        : Math.max(0.5, Number((z / 1.15).toFixed(2)))
    );
  }, []);

  // Interactive Radial SVG pointer handlers (hover crosshair + drag to scrub θ synced with Epicycle plane)
  const computeRadialDegFromPointer = useCallback(
    (clientX) => {
      const svg = radialSvgRef.current;
      if (!svg) return null;
      const rect = svg.getBoundingClientRect();
      if (!rect.width) return null;
      const svgX = ((clientX - rect.left) / rect.width) * radialChart.w;
      const ratio = clamp((svgX - radialChart.pad.left) / radialChart.plotW, 0, 1);
      return (
        radialChart.viewDegStart +
        ratio * (radialChart.viewDegEnd - radialChart.viewDegStart)
      );
    },
    [radialChart]
  );

  const handleRadialPointerDown = useCallback(
    (e) => {
      const deg = computeRadialDegFromPointer(e.clientX);
      if (deg === null) return;
      e.currentTarget.setPointerCapture?.(e.pointerId);
      setIsPlaying(false);
      setIsDraggingRadialTheta(true);
      setThetaDeg(deg);
      setHoverAngleDeg(deg);
    },
    [computeRadialDegFromPointer]
  );

  const handleRadialPointerMove = useCallback(
    (e) => {
      const deg = computeRadialDegFromPointer(e.clientX);
      if (deg === null) return;
      setHoverAngleDeg(deg);
      if (isDraggingRadialTheta) {
        setThetaDeg(deg);
      }
    },
    [computeRadialDegFromPointer, isDraggingRadialTheta]
  );

  const handleRadialPointerUp = useCallback((e) => {
    e.currentTarget.releasePointerCapture?.(e.pointerId);
    setIsDraggingRadialTheta(false);
  }, []);

  const handleRadialWheel = useCallback((e) => {
    if (Math.abs(e.deltaY) < 2) return;
    e.preventDefault();
    setRadialZoom((z) =>
      e.deltaY < 0
        ? Math.min(4, Number((z * 1.25).toFixed(2)))
        : Math.max(1, Number((z / 1.25).toFixed(2)))
    );
  }, []);

  const iconBtnCls =
    'w-7 h-7 rounded-lg border border-[#E2E8F0] bg-[#FFFFFF] hover:border-[#C4B5FD] hover:bg-[#F5F3FF] hover:text-[#6D28D9] active:bg-[#EDE9FE] active:border-[#7C3AED] active:scale-[0.96] disabled:opacity-35 disabled:pointer-events-none text-[#334155] inline-flex items-center justify-center cursor-pointer transition-all duration-150';

  const radialCard = (
    <div
      className={`w-full bg-[#FFFFFF] border border-[#E5E7EB] rounded-2xl pt-3.5 px-3.5 pb-4 sm:pt-4 sm:px-4 sm:pb-5 flex flex-col gap-2 shadow-[0_1px_2px_rgba(15,23,42,0.03)] ${
        fullscreenCard === 'radial' ? 'flex-1 h-full' : 'h-full'
      }`}
    >
      {/* Compact Header Row: Topic Only on Left, Chart Viewport Controls Only on Right */}
      <div className="flex items-center justify-between gap-2 mb-1.5">
        <div className="min-w-0">
          <h2 className="font-title text-[16px] font-bold text-[#0F172A] leading-tight">
            Radial Envelope |z(θ)|
          </h2>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={() => setRadialZoom((z) => Math.min(4, Number((z * 1.25).toFixed(2))))}
            title="Zoom in radial chart"
            aria-label="Zoom in radial chart"
            className={iconBtnCls}
          >
            <Plus className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => setRadialZoom((z) => Math.max(1, Number((z / 1.25).toFixed(2))))}
            disabled={radialZoom <= 1}
            title="Zoom out radial chart"
            aria-label="Zoom out radial chart"
            className={iconBtnCls}
          >
            <Minus className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => {
              setRadialZoom(1);
              setRadialCenterDeg(180);
            }}
            title="Reset zoom to fit 0°–360°"
            className="px-2 h-7 rounded-lg border border-[#E2E8F0] bg-[#FFFFFF] hover:border-[#C4B5FD] hover:bg-[#F5F3FF] hover:text-[#6D28D9] active:bg-[#EDE9FE] active:border-[#7C3AED] active:scale-[0.96] font-sans text-[11.5px] font-semibold text-[#334155] transition-all duration-150 cursor-pointer"
          >
            Fit
          </button>
          <button
            type="button"
            onClick={() => setFullscreenCard((p) => (p === 'radial' ? null : 'radial'))}
            title={fullscreenCard === 'radial' ? 'Exit fullscreen' : 'Expand Radial Envelope'}
            aria-label={fullscreenCard === 'radial' ? 'Shrink Radial Envelope' : 'Expand Radial Envelope'}
            className={iconBtnCls}
          >
            {fullscreenCard === 'radial' ? (
              <Minimize2 className="w-3.5 h-3.5" />
            ) : (
              <Maximize2 className="w-3.5 h-3.5" />
            )}
          </button>
        </div>
      </div>

      {/* Inset Plot Frame */}
      <div
        className={`w-full border border-[#E5E7EB] rounded-xl bg-[#F8F9FC] p-1.5 sm:p-2 overflow-hidden flex flex-col shrink-0 ${
          fullscreenCard === 'radial'
            ? 'flex-1 min-h-[320px]'
            : 'h-[320px] sm:h-[355px] lg:h-[390px]'
        }`}
      >
        <div ref={radialWrapRef} className="w-full h-full flex-1 min-h-0">
        <svg
          ref={radialSvgRef}
          viewBox={`0 0 ${radialChart.w} ${radialChart.h}`}
          onPointerDown={handleRadialPointerDown}
          onPointerMove={handleRadialPointerMove}
          onPointerUp={handleRadialPointerUp}
          onPointerCancel={handleRadialPointerUp}
          onPointerLeave={() => {
            setIsDraggingRadialTheta(false);
            setHoverAngleDeg(null);
          }}
          onWheel={handleRadialWheel}
          onDoubleClick={() => {
            setRadialZoom(1);
            setRadialCenterDeg(180);
          }}
          style={{ touchAction: 'none' }}
          className={`w-full h-full select-none block ${
            isDraggingRadialTheta ? 'cursor-grabbing' : 'cursor-crosshair'
          }`}
          role="img"
          aria-label="Interactive radial distance versus angle chart"
        >
          <defs>
            <clipPath id="radial-plot-clip">
              <rect
                x={radialChart.pad.left}
                y={radialChart.pad.top}
                width={radialChart.plotW}
                height={radialChart.plotH}
              />
            </clipPath>
          </defs>

          {[0, 0.25, 0.5, 0.75, 1].map((frac, idx) => {
            const val = frac * radialChart.yMax;
            const y = radialChart.getY(val);
            return (
              <g key={`rad-y-${idx}`}>
                <line
                  x1={radialChart.pad.left}
                  y1={y}
                  x2={radialChart.w - radialChart.pad.right}
                  y2={y}
                  stroke="#E2E8F0"
                  strokeDasharray="3 3"
                  strokeWidth={1}
                />
                <text
                  x={radialChart.pad.left - 8}
                  y={y + 4}
                  textAnchor="end"
                  fill="#475569"
                  fontSize={12.5}
                  fontWeight={500}
                  className="font-mono tabular-nums"
                >
                  {val.toFixed(1)}
                </text>
              </g>
            );
          })}

          {radialChart.xTicks.map((deg, idx) => {
            const x = radialChart.getX(deg);
            return (
              <g key={`rad-x-${idx}`}>
                <line
                  x1={x}
                  y1={radialChart.pad.top}
                  x2={x}
                  y2={radialChart.h - radialChart.pad.bottom}
                  stroke="#E2E8F0"
                  strokeDasharray="3 3"
                  strokeWidth={1}
                />
                <text
                  x={x}
                  y={radialChart.h - radialChart.pad.bottom + 18}
                  textAnchor="middle"
                  fill="#475569"
                  fontSize={12.5}
                  fontWeight={500}
                  className="font-mono tabular-nums"
                >
                  {Math.round(deg)}°
                </text>
              </g>
            );
          })}

          {/* Crisp Light Axes */}
          <line
            x1={radialChart.pad.left}
            y1={radialChart.pad.top}
            x2={radialChart.pad.left}
            y2={radialChart.h - radialChart.pad.bottom}
            stroke="#94A3B8"
            strokeWidth={1.4}
          />
          <line
            x1={radialChart.pad.left}
            y1={radialChart.h - radialChart.pad.bottom}
            x2={radialChart.w - radialChart.pad.right}
            y2={radialChart.h - radialChart.pad.bottom}
            stroke="#94A3B8"
            strokeWidth={1.4}
          />

          <g clipPath="url(#radial-plot-clip)">
            {/* Base Circle R0 reference line */}
            <line
              x1={radialChart.pad.left}
              y1={radialChart.baseCircleY}
              x2={radialChart.w - radialChart.pad.right}
              y2={radialChart.baseCircleY}
              stroke="#64748B"
              strokeDasharray="4 4"
              strokeWidth={1.5}
            />

            {/* Radial Envelope: Fill + Teal Curve #0D9488 */}
            {radialChart.areaPath && (
              <path d={radialChart.areaPath} fill="rgba(13, 148, 136, 0.10)" />
            )}

            {/* Pinned Reference Envelope */}
            {radialChart.pinnedPath && (
              <path
                d={radialChart.pinnedPath}
                fill="none"
                stroke="#7C3AED"
                strokeWidth={1.9}
                strokeDasharray="6 4"
              />
            )}

            {/* Active Output Curve */}
            <path
              d={radialChart.mainPath}
              fill="none"
              stroke="#0D9488"
              strokeWidth={2.8}
              strokeLinejoin="round"
            />

            {/* Current-Angle Guide Line */}
            <line
              x1={radialChart.cursorX}
              y1={radialChart.pad.top}
              x2={radialChart.cursorX}
              y2={radialChart.h - radialChart.pad.bottom}
              stroke="#DC2626"
              strokeDasharray="4 3"
              strokeWidth={1.5}
            />

            {/* Active Moving Marker */}
            <circle
              cx={radialChart.cursorX}
              cy={radialChart.cursorY}
              r={6}
              fill="#EA580C"
              stroke="#FFFFFF"
              strokeWidth={2}
            />

            {/* Interactive Hover Crosshair & Live Readout Pill */}
            {hoveredContourPoint && (() => {
              const hx = radialChart.getX(hoveredContourPoint.deg);
              const hy = radialChart.getY(hoveredContourPoint.r);
              if (hx < radialChart.pad.left || hx > radialChart.w - radialChart.pad.right) {
                return null;
              }
              const label = `θ=${Math.round(hoveredContourPoint.deg)}°  |z|=${hoveredContourPoint.r.toFixed(3)}`;
              const boxW = 166;
              const boxH = 26;
              const boxX =
                hx + 10 + boxW > radialChart.w - radialChart.pad.right
                  ? Math.max(radialChart.pad.left + 4, hx - boxW - 10)
                  : hx + 10;
              const boxY = Math.max(
                radialChart.pad.top + 4,
                Math.min(radialChart.h - radialChart.pad.bottom - boxH - 4, hy - 13)
              );
              return (
                <g pointerEvents="none">
                  <line
                    x1={hx}
                    y1={radialChart.pad.top}
                    x2={hx}
                    y2={radialChart.h - radialChart.pad.bottom}
                    stroke="#0D9488"
                    strokeDasharray="3 3"
                    strokeWidth={1.4}
                  />
                  <circle
                    cx={hx}
                    cy={hy}
                    r={5}
                    fill="#0D9488"
                    stroke="#FFFFFF"
                    strokeWidth={2}
                  />
                  <rect
                    x={boxX}
                    y={boxY}
                    width={boxW}
                    height={boxH}
                    rx={6}
                    fill="rgba(255,255,255,0.96)"
                    stroke="#CBD5E1"
                    strokeWidth={1.2}
                  />
                  <text
                    x={boxX + 9}
                    y={boxY + 17}
                    fill="#0F172A"
                    fontSize={12}
                    fontWeight={600}
                    className="font-mono tabular-nums"
                  >
                    {label}
                  </text>
                </g>
              );
            })()}
          </g>

          {/* Axis Titles */}
          <text
            x={(radialChart.pad.left + radialChart.w - radialChart.pad.right) / 2}
            y={radialChart.h - 8}
            textAnchor="middle"
            fill="#475569"
            fontSize={13}
            fontWeight={600}
            className="font-sans"
          >
            Rotation Angle θ (deg)
          </text>
          <text
            x={18}
            y={radialChart.pad.top + radialChart.plotH / 2}
            textAnchor="middle"
            transform={`rotate(-90 18 ${radialChart.pad.top + radialChart.plotH / 2})`}
            fill="#475569"
            fontSize={13}
            fontWeight={600}
            className="font-sans"
          >
            Radius |z|
          </text>
        </svg>
        </div>
      </div>

      {/* Compact Bottom Legend Row */}
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 font-sans text-[12px] font-medium text-[#334155] mt-auto pt-2">
        <span className="inline-flex items-center gap-1.5">
          <span className="w-4 h-[2.5px] rounded-full bg-[#0D9488] inline-block" />
          <span>Envelope |z(θ)|</span>
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-4 border-t-2 border-dashed border-[#64748B] inline-block" />
          <span>Base circle R₀ = {effectiveParams.r0.toFixed(2)}</span>
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-4 border-t-2 border-dashed border-[#DC2626] inline-block" />
          <span>Active θ = {roundedTheta}°</span>
        </span>
        {pinnedSnapshot && (
          <span className="inline-flex items-center gap-1.5">
            <span className="w-4 border-t-2 border-dashed border-[#7C3AED] inline-block" />
            <span>Pinned ({pinnedSnapshot.label})</span>
          </span>
        )}
      </div>
    </div>
  );

  const epicyclePlaneCard = (
    <div
      className={`w-full bg-[#FFFFFF] border border-[#E5E7EB] rounded-2xl pt-3.5 px-3.5 pb-4 sm:pt-4 sm:px-4 sm:pb-5 flex flex-col gap-2 shadow-[0_1px_2px_rgba(15,23,42,0.03)] ${
        fullscreenCard === 'plane' ? 'flex-1 h-full' : 'h-full'
      }`}
    >
      {/* Compact Header Row */}
      <div className="flex items-center justify-between gap-2 mb-1.5">
        <div className="min-w-0">
          <h2 className="font-title text-[16px] font-bold text-[#0F172A] leading-tight">
            Epicycle Plane (Complex z)
          </h2>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={() => setCanvasZoom((z) => Math.min(2.5, Number((z * 1.2).toFixed(2))))}
            title="Zoom in plane"
            aria-label="Zoom in epicycle plane"
            className={iconBtnCls}
          >
            <Plus className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => setCanvasZoom((z) => Math.max(0.5, Number((z / 1.2).toFixed(2))))}
            title="Zoom out plane"
            aria-label="Zoom out epicycle plane"
            className={iconBtnCls}
          >
            <Minus className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => setFullscreenCard((p) => (p === 'plane' ? null : 'plane'))}
            title={fullscreenCard === 'plane' ? 'Exit fullscreen' : 'Expand Epicycle Plane'}
            aria-label={fullscreenCard === 'plane' ? 'Shrink Epicycle Plane' : 'Expand Epicycle Plane'}
            className={iconBtnCls}
          >
            {fullscreenCard === 'plane' ? (
              <Minimize2 className="w-3.5 h-3.5" />
            ) : (
              <Maximize2 className="w-3.5 h-3.5" />
            )}
          </button>
        </div>
      </div>

      {/* Inset Plot Frame */}
      <div
        className={`w-full border border-[#E5E7EB] rounded-xl bg-[#F8F9FC] p-1.5 sm:p-2 overflow-hidden flex flex-col shrink-0 ${
          fullscreenCard === 'plane'
            ? 'flex-1 min-h-[320px]'
            : 'h-[320px] sm:h-[355px] lg:h-[390px]'
        }`}
      >
        <div ref={canvasWrapRef} className="w-full h-full flex-1 min-h-0 flex items-center justify-center">
        <canvas
          ref={canvasRef}
          onPointerDown={handleCanvasPointerDown}
          onPointerMove={handleCanvasPointerMove}
          onPointerUp={handleCanvasPointerUp}
          onPointerCancel={handleCanvasPointerUp}
          onPointerLeave={() => {
            setIsDraggingCanvasTheta(false);
            setHoverAngleDeg(null);
          }}
          onWheel={handleInteractiveWheel}
          onDoubleClick={() => setCanvasZoom(1)}
          style={{ width: `${canvasDim.width}px`, height: `${canvasDim.height}px`, touchAction: 'none' }}
          aria-label="Interactive Fourier Epicycle Vector Rotation Canvas"
          className={`block w-full h-full ${
            isDraggingCanvasTheta ? 'cursor-grabbing' : 'cursor-grab'
          }`}
        />
        </div>
      </div>

      {/* Compact 3-Column Interpretive Footer */}
      <div className="grid grid-cols-3 gap-2.5 mt-auto pt-2">
        <div className="min-w-0">
          <div className="font-sans text-[12px] font-semibold text-[#0D9488]">
            Base k₀ = +1
          </div>
          <div className="font-sans text-[11.5px] text-[#64748B] leading-snug">
            Primary radius R₀ = {effectiveParams.r0.toFixed(2)}
          </div>
        </div>
        <div className="min-w-0">
          <div className="font-sans text-[12px] font-semibold text-[#7C3AED]">
            Relative |kₘ − 1|
          </div>
          <div className="font-sans text-[11.5px] text-[#64748B] leading-snug">
            {petalsStatDisplay === '0 (Circle)' ? 'Pure circle trace' : `${petalsStatDisplay}-petal symmetry`}
          </div>
        </div>
        <div className="min-w-0">
          <div className="font-sans text-[12px] font-semibold text-[#0284C7]">
            Tip |z(θ)|
          </div>
          <div className="font-sans text-[11.5px] text-[#64748B] leading-snug">
            Current r = {chain.r.toFixed(3)}
          </div>
        </div>
      </div>
    </div>
  );

  return (
    <div className="w-full flex flex-col gap-5">
      {isBoxFullscreen && typeof document !== 'undefined' &&
        createPortal(
          <div
            style={{ background: '#F8F9FC' }}
            className="fixed inset-0 z-[9999] w-screen h-screen p-4 flex flex-col text-[#0F172A]"
            data-chart-fullscreen="true"
            role="dialog"
            aria-modal="true"
            aria-label={`${topicTitle} Fullscreen`}
          >
            {fullscreenCard === 'radial' ? radialCard : epicyclePlaneCard}
          </div>,
          document.body
        )}

      {/* Main Row: Equal-Height Graphs Pair First on All Screen Sizes, Compact Parameters on Right on Desktop */}
      <div
        className={
          showParameters
            ? 'w-full grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_225px] xl:grid-cols-[minmax(0,1fr)_238px] gap-3.5 items-start'
            : 'w-full grid grid-cols-1 gap-3.5 items-start'
        }
      >
        {/* 1. Graphs Pair: Epicycle Plane on Left, Radial Envelope in Middle (Identical Box Height) */}
        <div className="min-w-0 w-full order-1 grid grid-cols-1 md:grid-cols-[minmax(0,1.05fr)_minmax(0,1.15fr)] gap-3.5 items-stretch content-start sim-scroll-pane max-h-[70vh] lg:max-h-[calc(100vh-152px)] overflow-y-auto pr-1.5">
          <div className="min-w-0 flex">
            {fullscreenCard === 'plane' ? (
              <div className="w-full h-full min-h-[420px] rounded-2xl border border-[#E5E7EB] bg-[#FFFFFF]" aria-hidden="true" />
            ) : (
              epicyclePlaneCard
            )}
          </div>

          <div className="min-w-0 flex">
            {fullscreenCard === 'radial' ? (
              <div className="w-full h-full min-h-[420px] rounded-2xl border border-[#E5E7EB] bg-[#FFFFFF]" aria-hidden="true" />
            ) : (
              radialCard
            )}
          </div>
        </div>

        {/* 2. Parameter Controls Card (Always After Graphs on Mobile/Tablet, Right Column on Desktop) */}
        {showParameters && (
        <aside
          aria-label="Epicycle Parameters"
          className="min-w-0 w-full order-2 bg-[#FFFFFF] border border-[#E5E7EB] rounded-2xl p-3.5 space-y-3.5 text-[#0F172A] shadow-[0_1px_2px_rgba(15,23,42,0.03)] sim-scroll-pane max-h-[70vh] lg:max-h-[calc(100vh-152px)] overflow-y-auto"
        >
          {/* Section 1: Stage Presets */}
          <div className="space-y-2">
            <h2 className="font-title text-[15px] font-bold text-[#0F172A]">
              Shape Stage
            </h2>
            <div className="grid grid-cols-2 gap-1.5">
              {GROWTH_STAGES.map((stage) => {
                const isActive = currentHighlightedStageId === stage.id;
                return (
                  <button
                    key={stage.id}
                    type="button"
                    onClick={() => handleSelectStage(stage)}
                    className={`px-2.5 py-1.5 rounded-xl border font-sans text-[12.5px] font-semibold text-left truncate transition-all duration-150 cursor-pointer active:scale-[0.98] ${
                      isActive
                        ? 'border-[#7C3AED] bg-[#F5F3FF] text-[#6D28D9]'
                        : 'border-[#E2E8F0] bg-[#FFFFFF] text-[#334155] hover:border-[#C4B5FD] hover:bg-[#F5F3FF] hover:text-[#6D28D9] active:bg-[#EDE9FE]'
                    }`}
                  >
                    {stage.shortLabel}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="border-t border-[#F1F5F9] pt-3 space-y-3">
            <h3 className="font-title text-[15px] font-bold text-[#0F172A]">
              Epicycle Parameters
            </h3>

            {/* Epicycles (M) */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <label
                  htmlFor="epicycle-count-slider"
                  className="font-sans text-[13px] font-medium text-[#1E293B]"
                >
                  Epicycles <span className="text-[#7C3AED] font-semibold">M</span>
                </label>
                <span className="px-2 py-0.5 rounded-md bg-[#F5F3FF] border border-[#DDD6FE] font-mono text-[12.5px] font-bold text-[#6D28D9] tabular-nums">
                  {effectiveParams.count}
                </span>
              </div>
              <input
                id="epicycle-count-slider"
                type="range"
                min={0}
                max={MAX_ADDED_EPICYCLES}
                step={1}
                value={effectiveParams.count}
                onChange={(e) => handleChangeCount(Number(e.target.value))}
                className="w-full cursor-pointer"
              />
            </div>

            {/* Base Radius R0 */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <label
                  htmlFor="epicycle-r0-slider"
                  className="font-sans text-[13px] font-medium text-[#1E293B]"
                >
                  Base Radius <span className="text-[#7C3AED] font-semibold">R₀</span>
                </label>
                <span className="px-2 py-0.5 rounded-md bg-[#F5F3FF] border border-[#DDD6FE] font-mono text-[12.5px] font-bold text-[#6D28D9] tabular-nums">
                  {effectiveParams.r0.toFixed(2)}
                </span>
              </div>
              <input
                id="epicycle-r0-slider"
                type="range"
                min={0.3}
                max={1.8}
                step={0.05}
                value={effectiveParams.r0}
                onChange={(e) => handleChangeR0(Number(e.target.value))}
                className="w-full cursor-pointer"
              />
            </div>

            {/* Angle θ */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <label
                  htmlFor="epicycle-theta-slider"
                  className="font-sans text-[13px] font-medium text-[#1E293B]"
                >
                  Angle <span className="text-[#7C3AED] font-semibold">θ</span>
                </label>
                <span className="px-2 py-0.5 rounded-md bg-[#F5F3FF] border border-[#DDD6FE] font-mono text-[12.5px] font-bold text-[#6D28D9] tabular-nums">
                  {roundedTheta}°
                </span>
              </div>
              <input
                id="epicycle-theta-slider"
                type="range"
                min={0}
                max={360}
                step={1}
                value={roundedTheta}
                onChange={(e) => {
                  setIsPlaying(false);
                  setThetaDeg(Number(e.target.value));
                }}
                className="w-full cursor-pointer"
              />
            </div>
          </div>

          {/* Playback & Trace Controls (moved from graph box) */}
          <div className="border-t border-[#F1F5F9] pt-3 space-y-2">
            <h3 className="font-title text-[15px] font-bold text-[#0F172A]">
              Playback &amp; Reference
            </h3>

            <div className="grid grid-cols-2 gap-1.5">
              <div className="inline-flex items-center rounded-xl border border-[#E2E8F0] bg-[#FFFFFF] overflow-hidden">
                <button
                  type="button"
                  onClick={() => setIsPlaying((p) => !p)}
                  className={`flex-1 inline-flex items-center justify-center gap-1 px-2 py-1.5 font-sans text-[12px] font-semibold transition-all duration-150 cursor-pointer active:scale-[0.98] ${
                    isPlaying
                      ? 'bg-[#F5F3FF] text-[#6D28D9]'
                      : 'text-[#334155] hover:bg-[#F5F3FF] hover:text-[#6D28D9]'
                  }`}
                >
                  {isPlaying ? <Pause className="w-3 h-3 shrink-0" /> : <Play className="w-3 h-3 shrink-0" />}
                  <span>{isPlaying ? 'Pause' : 'Play'}</span>
                </button>
                <select
                  aria-label="Rotation speed"
                  value={rotationSpeed}
                  onChange={(e) => setRotationSpeed(Number(e.target.value))}
                  className="border-l border-[#E2E8F0] px-1.5 py-1.5 font-mono text-[11.5px] font-semibold text-[#334155] bg-[#FFFFFF] hover:bg-[#F5F3FF] hover:text-[#6D28D9] cursor-pointer focus:outline-none"
                >
                  {[0.5, 1, 1.5, 2].map((opt) => (
                    <option key={opt} value={opt}>
                      {opt}×
                    </option>
                  ))}
                </select>
              </div>

              <button
                type="button"
                onClick={handleStartAutoGrow}
                aria-pressed={isAutoGrowing}
                className={`inline-flex items-center justify-center gap-1 px-2 py-1.5 rounded-xl border font-sans text-[12px] font-semibold transition-all duration-150 cursor-pointer active:scale-[0.98] ${
                  isAutoGrowing
                    ? 'border-[#7C3AED] bg-[#F5F3FF] text-[#6D28D9]'
                    : 'border-[#E2E8F0] bg-[#FFFFFF] text-[#334155] hover:border-[#C4B5FD] hover:bg-[#F5F3FF] hover:text-[#6D28D9] active:bg-[#EDE9FE]'
                }`}
              >
                <span>{isAutoGrowing ? 'Growing…' : 'Auto-Grow'}</span>
              </button>

              <button
                type="button"
                onClick={handleTogglePin}
                aria-pressed={Boolean(pinnedSnapshot)}
                className={`col-span-2 inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-xl border font-sans text-[12px] font-semibold transition-all duration-150 cursor-pointer active:scale-[0.98] ${
                  pinnedSnapshot
                    ? 'border-[#7C3AED] bg-[#F5F3FF] text-[#6D28D9]'
                    : 'border-[#E2E8F0] bg-[#FFFFFF] text-[#334155] hover:border-[#C4B5FD] hover:bg-[#F5F3FF] hover:text-[#6D28D9] active:bg-[#EDE9FE]'
                }`}
              >
                <GitCompareArrows className="w-3.5 h-3.5 shrink-0" />
                <span>{pinnedSnapshot ? 'Pinned Reference Active' : 'Pin Reference Contour'}</span>
              </button>
            </div>
          </div>

          {/* Collapsible More Parameters */}
          <div className="pt-3 border-t border-[#F1F5F9]">
            <button
              type="button"
              onClick={toggleDrawer}
              aria-expanded={isDrawerOpen}
              className="w-full flex items-center justify-between px-2 py-1.5 rounded-lg font-sans text-[13.5px] font-semibold text-[#334155] hover:bg-[#F5F3FF] hover:text-[#6D28D9] active:bg-[#EDE9FE] transition-all duration-150 cursor-pointer text-left"
            >
              <span>More parameters</span>
              {isDrawerOpen ? (
                <ChevronDown className="w-4 h-4 shrink-0 text-[#64748B]" />
              ) : (
                <ChevronRight className="w-4 h-4 shrink-0 text-[#64748B]" />
              )}
            </button>

            {isDrawerOpen && (
              <div className="pt-3.5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label className="inline-flex items-center gap-2 font-sans text-[13px] font-medium text-[#334155] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={showCircles}
                      onChange={(e) => setShowCircles(e.target.checked)}
                      className="accent-[#7C3AED] w-3.5 h-3.5 rounded cursor-pointer"
                    />
                    <span>Orbit Circles</span>
                  </label>

                  <label className="inline-flex items-center gap-2 font-sans text-[13px] font-medium text-[#334155] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={showFullPreview}
                      onChange={(e) => setShowFullPreview(e.target.checked)}
                      className="accent-[#7C3AED] w-3.5 h-3.5 rounded cursor-pointer"
                    />
                    <span>Full Contour</span>
                  </label>
                </div>

                <div className="space-y-3 pt-2 border-t border-[#F1F5F9]">
                  <div className="flex items-center justify-between">
                    <span className="font-sans text-[12.5px] font-semibold text-[#475569]">
                      Harmonic Vectors
                    </span>
                    <span className="font-mono text-[11.5px] text-[#64748B]">|kₘ − 1| petals</span>
                  </div>

                  {effectiveParams.count === 0 ? (
                    <div className="text-[12.5px] text-[#64748B] space-y-2">
                      <p>Only the base vector is active (circle).</p>
                      <button
                        type="button"
                        onClick={() => handleSelectStage(GROWTH_STAGES[1])}
                        className="px-3 py-1.5 rounded-lg bg-[#7C3AED] hover:bg-[#6D28D9] text-[#FFFFFF] font-sans text-[12.5px] font-semibold cursor-pointer"
                      >
                        Add Epicycle 1 → 2 Petals
                      </button>
                    </div>
                  ) : (
                    <div className="divide-y divide-[#F1F5F9]">
                      {effectiveParams.epicycles.slice(0, effectiveParams.count).map((ep, idx) => {
                        const color = EPICYCLE_COLORS[(idx + 1) % EPICYCLE_COLORS.length];
                        const petalSym = Math.abs(ep.freq - 1);
                        return (
                          <div
                            key={`epicycle-ctrl-${ep.id}`}
                            className="py-2.5 first:pt-0 last:pb-0 space-y-1.5"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <div className="flex items-center gap-1.5">
                                <span
                                  className="w-2.5 h-2.5 rounded-sm shrink-0"
                                  style={{ backgroundColor: color }}
                                />
                                <span className="font-sans text-[12.5px] font-semibold text-[#0F172A]">
                                  Epicycle {idx + 1}
                                </span>
                              </div>
                              <span className="text-[11.5px] font-mono font-medium text-[#64748B] tabular-nums">
                                {petalSym === 0 ? 'DC' : `${petalSym}-petal`}
                              </span>
                            </div>

                            <div className="space-y-0.5">
                              <div className="flex justify-between text-[12px]">
                                <span className="text-[#475569]">Amplitude A{idx + 1}</span>
                                <span className="font-mono text-[#7C3AED] tabular-nums">{ep.amp.toFixed(2)}</span>
                              </div>
                              <input
                                type="range"
                                aria-label={`Epicycle ${idx + 1} amplitude`}
                                min={0}
                                max={0.9}
                                step={0.02}
                                value={ep.amp}
                                onChange={(e) => handleUpdateEpicycle(idx, 'amp', Number(e.target.value))}
                                className="w-full"
                              />
                            </div>

                            <div className="space-y-0.5">
                              <div className="flex justify-between text-[12px]">
                                <span className="text-[#475569]">Freq k{idx + 1} ({ep.freq >= 0 ? 'CCW' : 'CW'})</span>
                                <span className="font-mono text-[#7C3AED] tabular-nums">
                                  {ep.freq >= 0 ? `+${ep.freq}` : ep.freq}
                                </span>
                              </div>
                              <input
                                type="range"
                                aria-label={`Epicycle ${idx + 1} frequency`}
                                min={-18}
                                max={18}
                                step={1}
                                value={ep.freq}
                                onChange={(e) => handleUpdateEpicycle(idx, 'freq', Number(e.target.value))}
                                className="w-full"
                              />
                            </div>

                            <div className="space-y-0.5">
                              <div className="flex justify-between text-[12px]">
                                <span className="text-[#475569]">Phase φ{idx + 1}</span>
                                <span className="font-mono text-[#7C3AED] tabular-nums">{ep.phaseDeg.toFixed(0)}°</span>
                              </div>
                              <input
                                type="range"
                                aria-label={`Epicycle ${idx + 1} phase`}
                                min={-180}
                                max={180}
                                step={5}
                                value={ep.phaseDeg}
                                onChange={(e) => handleUpdateEpicycle(idx, 'phaseDeg', Number(e.target.value))}
                                className="w-full"
                              />
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        </aside>
        )}
      </div>

      {/* Compact Boxed Explanation Section */}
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
                {dynamicUnderstanding}
              </p>
            </div>
          </div>

          <div
            className="rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] px-3.5 py-2 text-[13.5px] font-medium overflow-x-auto text-[#0F172A] shrink-0 max-w-full"
            dangerouslySetInnerHTML={{ __html: formulaHtml }}
          />
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC]/70 p-3 space-y-1">
            <div className="inline-flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-[#7C3AED]" />
              <h4 className="font-title text-[13.5px] font-bold text-[#0F172A]">
                1. Tip-to-Tail Vector Addition
              </h4>
            </div>
            <p className="font-sans text-[13px] text-[#334155] leading-[1.5]">
              Base arm (R₀ = {effectiveParams.r0.toFixed(2)}, k₀ = +1) is at θ = {Math.round(thetaDeg)}°, carrying rotating epicycles tip-to-tail to place the pen at |z| = {chain.r.toFixed(3)}.
            </p>
          </div>

          <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC]/70 p-3 space-y-1">
            <div className="inline-flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-[#0D9488]" />
              <h4 className="font-title text-[13.5px] font-bold text-[#0F172A]">
                2. Petal Symmetry (|kₘ − 1|)
              </h4>
            </div>
            <p className="font-sans text-[13px] text-[#334155] leading-[1.5]">
              Relative rotation |kₘ − 1| sets lobes per turn—currently {effectiveParams.count === 0 ? 'a pure circle (0 petals)' : `${petalsStatDisplay}-petal symmetry spanning ${contour.minR.toFixed(2)} to ${contour.maxR.toFixed(2)}`}.
            </p>
          </div>

          <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC]/70 p-3 space-y-1">
            <div className="inline-flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-[#0284C7]" />
              <h4 className="font-title text-[13.5px] font-bold text-[#0F172A]">
                3. Radial Envelope Unwrapping
              </h4>
            </div>
            <p className="font-sans text-[13px] text-[#334155] leading-[1.5]">
              The middle graph unwraps |z(θ)| across 0°–360° against dashed R₀ = {effectiveParams.r0.toFixed(2)}; crests mark outward petal tips and dragging either plot scrubs θ.
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}
