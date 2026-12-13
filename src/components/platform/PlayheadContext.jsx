import React, { createContext, useContext, useEffect, useRef, useState } from 'react';

const PlayheadContext = createContext({
  playheadNorm: 0,
  isPlaying: true,
  speed: 1,
});

/**
 * Shared synchronized playhead animation hook.
 * Advances playheadNorm smoothly in [0, 1) at ~0.16 cycles/sec * speed while playing.
 */
export function usePlayheadAnimation(isPlaying = true, speed = 1, cycleSeconds = 6.5) {
  const [playheadNorm, setPlayheadNorm] = useState(0);
  const rafRef = useRef(null);
  const lastTsRef = useRef(null);

  useEffect(() => {
    if (!isPlaying) {
      lastTsRef.current = null;
      return undefined;
    }

    const tick = (ts) => {
      if (lastTsRef.current === null) {
        lastTsRef.current = ts;
      }
      const dt = Math.min(0.1, (ts - lastTsRef.current) / 1000);
      lastTsRef.current = ts;
      const rate = (Number(speed) || 1) / Math.max(1, cycleSeconds);
      setPlayheadNorm((prev) => (prev + dt * rate) % 1);
      rafRef.current = window.requestAnimationFrame(tick);
    };

    rafRef.current = window.requestAnimationFrame(tick);
    return () => {
      if (rafRef.current !== null) {
        window.cancelAnimationFrame(rafRef.current);
      }
      lastTsRef.current = null;
    };
  }, [isPlaying, speed, cycleSeconds]);

  return playheadNorm;
}

export function PlayheadProvider({ isPlaying = true, speed = 1, cycleSeconds = 6.5, children }) {
  const playheadNorm = usePlayheadAnimation(isPlaying, speed, cycleSeconds);
  return (
    <PlayheadContext.Provider value={{ playheadNorm, isPlaying, speed }}>
      {children}
    </PlayheadContext.Provider>
  );
}

export function usePlayhead() {
  return useContext(PlayheadContext);
}

/**
 * SVG red dashed vertical playhead (#DC2626, 1.5px) + softly glowing dot.
 * Omit cy if no vertical tracking point is needed.
 */
export function SvgPlayhead({ x, yTop, yBottom, cy = null, visible = true }) {
  if (!visible || !Number.isFinite(x)) return null;
  return (
    <g className="pointer-events-none" aria-hidden="true">
      <line
        x1={x}
        y1={yTop}
        x2={x}
        y2={yBottom}
        stroke="#DC2626"
        strokeWidth="1.5"
        strokeDasharray="4 3"
        opacity="0.9"
      />
      {Number.isFinite(cy) && (
        <>
          <circle cx={x} cy={cy} r="9" fill="rgba(220, 38, 38, 0.22)" />
          <circle
            cx={x}
            cy={cy}
            r="5"
            fill="#DC2626"
            stroke="#FFFFFF"
            strokeWidth="2"
          />
        </>
      )}
    </g>
  );
}
