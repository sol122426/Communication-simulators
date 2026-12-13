import React, { useEffect, useRef } from 'react';

const GRID_SIZE = 30;
const DOMAIN_HALF_SPAN = 1.25;
const HEIGHT_SCALE = 0.46;

function clamp(val, min, max) {
  return Math.max(min, Math.min(max, val));
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

/**
 * Maps normalized wave height t in [0, 1] from violet -> pink -> orange.
 */
function heightToRgb(t) {
  const u = clamp(t, 0, 1);
  if (u < 0.48) {
    const k = u / 0.48;
    // Deep Violet (#6D28D9) -> Luminous Pink (#F45CA4)
    return [
      Math.round(lerp(109, 244, k)),
      Math.round(lerp(40, 92, k)),
      Math.round(lerp(217, 164, k)),
    ];
  }
  if (u < 0.82) {
    const k = (u - 0.48) / 0.34;
    // Luminous Pink (#F45CA4) -> Vivid Orange (#FF6A00)
    return [
      Math.round(lerp(244, 255, k)),
      Math.round(lerp(92, 106, k)),
      Math.round(lerp(164, 0, k)),
    ];
  }
  const k = (u - 0.82) / 0.18;
  // Vivid Orange (#FF6A00) -> Warm Amber Glow (#FFB347)
  return [
    255,
    Math.round(lerp(106, 179, k)),
    Math.round(lerp(0, 71, k)),
  ];
}

export default function HeroRippleCanvas({ pointerRef }) {
  const canvasRef = useRef(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return undefined;
    const ctx = canvas.getContext('2d');
    if (!ctx) return undefined;

    const mediaQuery =
      typeof window !== 'undefined' && window.matchMedia
        ? window.matchMedia('(prefers-reduced-motion: reduce)')
        : null;

    let reducedMotion = Boolean(mediaQuery && mediaQuery.matches);
    let width = 0;
    let height = 0;
    let dpr = 1;

    let resizeRafId = null;
    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      const nextDpr = Math.min(window.devicePixelRatio || 1, 2);
      if (rect.width === width && rect.height === height && nextDpr === dpr) return;
      dpr = nextDpr;
      width = rect.width;
      height = rect.height;
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
    };

    const scheduleResize = () => {
      if (resizeRafId !== null) window.cancelAnimationFrame(resizeRafId);
      resizeRafId = window.requestAnimationFrame(() => {
        resizeRafId = null;
        resize();
      });
    };

    resize();
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(scheduleResize) : null;
    if (ro) ro.observe(canvas);

    // Pre-allocate vertex arrays for 30x30 grid
    const count = GRID_SIZE * GRID_SIZE;
    const projX = new Float32Array(count);
    const projY = new Float32Array(count);
    const camZ = new Float32Array(count);
    const normH = new Float32Array(count);

    // Pre-allocate wireframe segments: horizontal + vertical
    const segCount = (GRID_SIZE - 1) * GRID_SIZE * 2;
    const segments = new Array(segCount);
    let sIdx = 0;
    for (let j = 0; j < GRID_SIZE; j++) {
      for (let i = 0; i < GRID_SIZE; i++) {
        const idx = j * GRID_SIZE + i;
        if (i < GRID_SIZE - 1) {
          segments[sIdx++] = { a: idx, b: idx + 1, z: 0 };
        }
        if (j < GRID_SIZE - 1) {
          segments[sIdx++] = { a: idx, b: idx + GRID_SIZE, z: 0 };
        }
      }
    }

    const smoothPointer = { x: 0, y: 0 };

    const drawScene = (timeSec, yawAngle, pitchAngle) => {
      if (!width || !height) return;
      ctx.save();
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, width, height);

      const cosY = Math.cos(yawAngle);
      const sinY = Math.sin(yawAngle);
      const cosP = Math.cos(pitchAngle);
      const sinP = Math.sin(pitchAngle);

      const camDist = 3.55;
      const focal = Math.min(width * 0.88, height * 1.1);
      const cx = width * 0.51;
      const cy = height * 0.5;

      for (let j = 0; j < GRID_SIZE; j++) {
        const vz = ((j / (GRID_SIZE - 1)) * 2 - 1) * DOMAIN_HALF_SPAN;
        for (let i = 0; i < GRID_SIZE; i++) {
          const vx = ((i / (GRID_SIZE - 1)) * 2 - 1) * DOMAIN_HALF_SPAN;
          const r = Math.hypot(vx, vz);
          const wave = Math.sin(r * 7 - timeSec) * Math.exp(-r * 1.15);
          const vy = wave * HEIGHT_SCALE;

          // Rotate around Y (yaw)
          const rx = vx * cosY - vz * sinY;
          const rz = vx * sinY + vz * cosY;

          // Rotate around X (pitch)
          const ry2 = vy * cosP - rz * sinP;
          const rz2 = vy * sinP + rz * cosP;

          const zDepth = camDist + rz2;
          const scale = focal / Math.max(0.5, zDepth);

          const idx = j * GRID_SIZE + i;
          projX[idx] = cx + rx * scale;
          projY[idx] = cy - ry2 * scale;
          camZ[idx] = zDepth;
          // Normalize wave height in [-0.75, 0.9] -> [0, 1]
          normH[idx] = clamp((wave + 0.65) / 1.4, 0, 1);
        }
      }

      for (let k = 0; k < segCount; k++) {
        const seg = segments[k];
        seg.z = (camZ[seg.a] + camZ[seg.b]) * 0.5;
      }

      // Painter's sort back-to-front
      segments.sort((a, b) => b.z - a.z);

      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';

      // Pass 1: Soft outer glow
      for (let k = 0; k < segCount; k++) {
        const seg = segments[k];
        const hAvg = (normH[seg.a] + normH[seg.b]) * 0.5;
        const [r, g, b] = heightToRgb(hAvg);
        const depthFade = clamp(1.28 - (seg.z - 2.2) * 0.22, 0.25, 1);
        const alpha = (0.14 + hAvg * 0.14) * depthFade;

        ctx.strokeStyle = `rgba(${r}, ${g}, ${b}, ${alpha.toFixed(3)})`;
        ctx.lineWidth = 4.0;
        ctx.beginPath();
        ctx.moveTo(projX[seg.a], projY[seg.a]);
        ctx.lineTo(projX[seg.b], projY[seg.b]);
        ctx.stroke();
      }

      // Pass 2: Crisp glowing wireframe core
      for (let k = 0; k < segCount; k++) {
        const seg = segments[k];
        const hAvg = (normH[seg.a] + normH[seg.b]) * 0.5;
        const [r, g, b] = heightToRgb(hAvg);
        const depthFade = clamp(1.3 - (seg.z - 2.2) * 0.22, 0.32, 1);
        const alpha = (0.58 + hAvg * 0.4) * depthFade;

        ctx.strokeStyle = `rgba(${r}, ${g}, ${b}, ${alpha.toFixed(3)})`;
        ctx.lineWidth = 1.35;
        ctx.beginPath();
        ctx.moveTo(projX[seg.a], projY[seg.a]);
        ctx.lineTo(projX[seg.b], projY[seg.b]);
        ctx.stroke();
      }

      ctx.restore();
    };

    let rafId = null;
    let startTime = null;

    const renderStatic = () => {
      drawScene(1.5, 0.52, 0.58);
    };

    const tick = (now) => {
      if (startTime === null) startTime = now;
      const elapsed = (now - startTime) / 1000;

      const target = pointerRef?.current || { x: 0, y: 0 };
      smoothPointer.x += (target.x - smoothPointer.x) * 0.06;
      smoothPointer.y += (target.y - smoothPointer.y) * 0.06;

      const timeParam = elapsed * 2.1;
      const yaw = 0.45 + elapsed * 0.18 + smoothPointer.x * 0.34;
      const pitch = 0.56 + smoothPointer.y * 0.22;

      drawScene(timeParam, yaw, pitch);
      rafId = window.requestAnimationFrame(tick);
    };

    const startOrStop = () => {
      if (rafId !== null) {
        window.cancelAnimationFrame(rafId);
        rafId = null;
      }
      if (reducedMotion) {
        renderStatic();
      } else {
        rafId = window.requestAnimationFrame(tick);
      }
    };

    const handleMediaChange = (e) => {
      reducedMotion = e.matches;
      startOrStop();
    };

    if (mediaQuery && mediaQuery.addEventListener) {
      mediaQuery.addEventListener('change', handleMediaChange);
    }

    startOrStop();

    return () => {
      if (rafId !== null) window.cancelAnimationFrame(rafId);
      if (resizeRafId !== null) window.cancelAnimationFrame(resizeRafId);
      if (ro) ro.disconnect();
      if (mediaQuery && mediaQuery.removeEventListener) {
        mediaQuery.removeEventListener('change', handleMediaChange);
      }
    };
  }, [pointerRef]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="w-full h-full block select-none"
    />
  );
}
