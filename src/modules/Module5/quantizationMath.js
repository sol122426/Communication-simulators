// Pure mathematical helpers for Section 5.3 Quantization

export const QUANTIZATION_DEFAULTS = {
  nBits: 3,
  xMin: 0,
  xMax: 8,
  amplitude: 4.0,
  frequency: 2.0,
  sampleX: 3.2,
};

export function fmtNum(val, decimals = 2) {
  if (!Number.isFinite(val)) return '—';
  const rounded = Number(val.toFixed(decimals));
  return Object.is(rounded, -0) ? '0' : rounded.toFixed(decimals);
}

export function fmtTrim(val, maxDecimals = 4) {
  if (!Number.isFinite(val)) return '—';
  const rounded = Number(val.toFixed(maxDecimals));
  const clean = Object.is(rounded, -0) ? 0 : rounded;
  return String(clean);
}

export function computeNiceStep(span, targetTicks = 6) {
  if (!(span > 0)) return 1;
  const raw = span / targetTicks;
  const pow = Math.pow(10, Math.floor(Math.log10(raw)));
  const norm = raw / pow;
  if (norm < 1.5) return 1 * pow;
  if (norm < 3) return 2 * pow;
  if (norm < 7) return 5 * pow;
  return 10 * pow;
}

export function generateTicks(minVal, maxVal, targetTicks = 6) {
  const step = computeNiceStep(maxVal - minVal, targetTicks);
  const start = Math.ceil(minVal / step - 1e-9) * step;
  const ticks = [];
  for (let v = start; v <= maxVal + step * 1e-9; v += step) {
    const clean = Math.abs(v) < step * 1e-6 ? 0 : Number(v.toFixed(6));
    ticks.push(clean);
  }
  return ticks;
}

/**
 * Uniform mid-riser quantizer over [xMin, xMax] with L = 2^nBits levels at interval midpoints.
 */
export function quantizeUniform(x, xMin, xMax, nBits) {
  const bits = Math.max(1, Math.min(8, Math.round(nBits)));
  const N = 2 ** bits;
  const L = N;
  const span = Math.max(1e-6, xMax - xMin);
  const delta = span / L;

  const isOverloaded = x < xMin - 1e-12 || x > xMax + 1e-12;
  const rawIdx = Math.floor((x - xMin) / delta + 1e-12);
  const index = Math.max(0, Math.min(L - 1, rawIdx));
  const quantized = xMin + (index + 0.5) * delta;
  const error = x - quantized;
  const code = index.toString(2).padStart(bits, '0');
  const halfDelta = delta / 2;

  return {
    nBits: bits,
    N,
    L,
    delta,
    halfDelta,
    index,
    quantized,
    error,
    code,
    isOverloaded,
    withinBounds: Math.abs(error) <= halfDelta + 1e-9,
    intervalLower: xMin + index * delta,
    intervalUpper: xMin + (index + 1) * delta,
  };
}

/**
 * Build all L quantization intervals, midpoint levels, and binary codewords.
 */
export function buildQuantizationTable(xMin, xMax, nBits) {
  const bits = Math.max(1, Math.min(8, Math.round(nBits)));
  const L = 2 ** bits;
  const delta = Math.max(1e-6, xMax - xMin) / L;
  const rows = [];
  for (let k = 0; k < L; k += 1) {
    const lower = xMin + k * delta;
    const upper = xMin + (k + 1) * delta;
    const level = xMin + (k + 0.5) * delta;
    const code = k.toString(2).padStart(bits, '0');
    rows.push({
      index: k,
      lower,
      upper,
      level,
      code,
    });
  }
  return rows;
}

/**
 * High-resolution uniform-error distribution metrics.
 */
export function computeErrorDistribution(delta) {
  const safeDelta = Math.max(1e-9, delta);
  return {
    delta: safeDelta,
    halfDelta: safeDelta / 2,
    pdfHeight: 1 / safeDelta,
    mean: 0,
    variance: (safeDelta * safeDelta) / 12,
  };
}

/**
 * Full-scale sinusoidal SQNR calculations over [-A, A].
 */
export function computeFullScaleSqnr(amplitude, nBits) {
  const A = Math.max(1e-6, amplitude);
  const bits = Math.max(1, Math.min(8, Math.round(nBits)));
  const L = 2 ** bits;
  const delta = (2 * A) / L;
  const Ps = (A * A) / 2;
  const Pq = (delta * delta) / 12;
  const sqnrLinear = (3 / 2) * Math.pow(2, 2 * bits);
  const sqnrDb = 10 * Math.log10(3 / 2) + 20 * bits * Math.log10(2);
  const sqnrDbApprox = 1.76 + 6.02 * bits;

  return {
    A,
    nBits: bits,
    L,
    delta,
    Ps,
    Pq,
    sqnrLinear,
    sqnrDb,
    sqnrDbApprox,
  };
}

/**
 * Build illustrative nonuniform quantization intervals over [xMin, xMax]
 * with smaller intervals near the center (low amplitude) and wider intervals near peaks.
 */
export function buildNonuniformIntervals(xMin, xMax, nBits) {
  const bits = Math.max(1, Math.min(8, Math.round(nBits)));
  const L = 2 ** bits;
  const center = (xMin + xMax) / 2;
  const halfSpan = Math.max(1e-6, (xMax - xMin) / 2);

  const boundaries = [];
  for (let k = 0; k <= L; k += 1) {
    const u = -1 + (2 * k) / L; // uniform in [-1, 1]
    // Compress step spacing near u = 0 when L >= 4
    const warped = L >= 4 ? Math.sign(u) * Math.pow(Math.abs(u), 2.1) : u;
    boundaries.push(center + warped * halfSpan);
  }

  const intervals = [];
  for (let k = 0; k < L; k += 1) {
    const lower = boundaries[k];
    const upper = boundaries[k + 1];
    intervals.push({
      index: k,
      lower,
      upper,
      level: (lower + upper) / 2,
      code: k.toString(2).padStart(bits, '0'),
    });
  }
  return intervals;
}

export function quantizeNonuniform(x, intervals) {
  if (!intervals || intervals.length === 0) return { quantized: x, index: 0 };
  if (x <= intervals[0].lower) return { quantized: intervals[0].level, index: 0 };
  for (let i = 0; i < intervals.length; i += 1) {
    const iv = intervals[i];
    if (x < iv.upper || i === intervals.length - 1) {
      return { quantized: iv.level, index: i };
    }
  }
  const last = intervals[intervals.length - 1];
  return { quantized: last.level, index: last.index };
}
