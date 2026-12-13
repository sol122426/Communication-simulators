// Student 5 simulation: 5.5 Line Coding & Pulse Shaping
import React, { useState, useMemo, useCallback } from 'react';
import {
  ChevronRight,
  ChevronDown,
  Shuffle,
  AlertTriangle,
  CheckCircle2,
  Layers,
  Zap,
  RotateCcw,
} from 'lucide-react';
import TopicShell from '../../components/platform/TopicShell.jsx';
import ReferenceNotesView from '../../components/platform/ReferenceNotesView.jsx';
import ChartBox, { usePlotSize } from '../../components/platform/ChartBox.jsx';
import {
  FormulaMath,
  MetricTile,
  SimMainRow,
  SimGraphsColumn,
  SimAsidePanel,
} from '../../components/platform/SimulationLayout.jsx';

/* ============================================================================
 * Consistent Code Colors & Lecture Metadata
 * ============================================================================ */
const LINE_CODES = [
  {
    id: 'unipolar_nrz',
    label: 'Unipolar NRZ',
    shortLabel: 'Uni NRZ',
    color: '#7C3AED',
    family: 'Unipolar (0, +A)',
    description: 'Non-Return to Zero (NRZ): the assigned level (+A for 1, 0 for 0) lasts for the entire bit interval.',
    lectureDc: 'Positive mean (nonzero DC)',
    lectureBw: 'Reference',
    lectureTiming: 'Poor on long constant runs (0s or 1s)',
    qualitativeGroup: 'reference',
  },
  {
    id: 'unipolar_rz',
    label: 'Unipolar RZ',
    shortLabel: 'Uni RZ',
    color: '#0D9488',
    family: 'Unipolar (0, +A)',
    description: 'Return to Zero (RZ): a nonzero pulse (+A for 1) returns to zero halfway through the bit interval.',
    lectureDc: 'Positive mean (smaller than Uni NRZ)',
    lectureBw: 'Broader (~2× reference)',
    lectureTiming: 'Transitions only on 1s; loses sync on long 0 runs',
    qualitativeGroup: 'broader',
  },
  {
    id: 'polar_nrz',
    label: 'Polar NRZ',
    shortLabel: 'Polar NRZ',
    color: '#0284C7',
    family: 'Polar (-A, +A)',
    description: 'Polar NRZ: symmetric levels (+A for 1, −A for 0) last for the entire bit interval.',
    lectureDc: 'Zero if 0s and 1s are balanced',
    lectureBw: 'Reference',
    lectureTiming: 'Poor on long constant runs (0s or 1s)',
    qualitativeGroup: 'reference',
  },
  {
    id: 'polar_rz',
    label: 'Polar RZ',
    shortLabel: 'Polar RZ',
    color: '#4F46E5',
    family: 'Polar (-A, +A)',
    description: 'Polar RZ: symmetric nonzero pulses (+A or −A) return to zero halfway through the bit interval.',
    lectureDc: 'Zero if 0s and 1s are balanced',
    lectureBw: 'Broader (~2× reference)',
    lectureTiming: 'Transition in every bit (returns to zero mid-bit)',
    qualitativeGroup: 'broader',
  },
  {
    id: 'ami',
    label: 'Bipolar AMI',
    shortLabel: 'Bipolar AMI',
    color: '#EA580C',
    family: 'Bipolar (0, +A, -A)',
    description: 'Bipolar AMI: bit 0 is 0 V, and successive 1s alternate in polarity between +A and −A.',
    lectureDc: 'Low / zero DC (alternating 1s cancel)',
    lectureBw: 'Similar to reference (peaks near fb/2)',
    lectureTiming: 'Weak on long zero runs; good on 1s',
    qualitativeGroup: 'similar',
  },
  {
    id: 'manchester',
    label: 'Manchester',
    shortLabel: 'Manchester',
    color: '#16A34A',
    family: 'Polar (-A, +A)',
    description: 'Manchester: polar levels (+A and −A) with a guaranteed mid-bit transition in every bit interval.',
    lectureDc: 'Zero within each bit interval',
    lectureBw: 'Broader (~2× reference)',
    lectureTiming: 'Strong: guaranteed transition in every bit',
    qualitativeGroup: 'broader',
  },
];

const CODE_BY_ID = Object.fromEntries(LINE_CODES.map((c) => [c.id, c]));

const LINE_CODING_REFERENCE_SECTIONS = [
  {
    id: 'amplitude-families',
    number: '01',
    title: 'Line Coding & Amplitude-Level Families',
    summary: 'Mapping binary bits onto unipolar, polar, and bipolar baseband voltage levels.',
    paragraphs: [
      'Line coding converts a binary bitstream into a baseband electrical waveform for transmission over a channel.',
      'Unipolar codes use levels $0$ and $+A$. Polar codes use symmetric levels $-A$ and $+A$. Bipolar (Alternate Mark Inversion, AMI) encodes bit $0$ as $0\\text{ V}$ while successive $1$s alternate between $+A$ and $-A$.',
    ],
  },
  {
    id: 'nrz-rz-manchester-ami',
    number: '02',
    title: 'NRZ vs. RZ, Manchester & Bipolar AMI',
    summary: 'Pulse duration within a bit interval, mid-bit synchronization, and alternating mark inversion.',
    paragraphs: [
      'In Non-Return to Zero (NRZ), the assigned voltage level lasts for the entire bit interval $T_b$. In Return to Zero (RZ), a nonzero pulse returns to $0\\text{ V}$ halfway through the bit interval at $T_b/2$.',
      'Manchester coding uses polar levels $+A$ and $-A$ with a guaranteed transition at the middle of every bit interval (default: $1$ = high-to-low, $0$ = low-to-high; the reverse convention is also valid). This ensures zero DC within every bit and reliable timing recovery.',
      'Bipolar AMI eliminates DC drift by alternating the polarity of consecutive $1$s and enables single-error detection when an expected alternation is violated.',
    ],
  },
  {
    id: 'pulse-shaping',
    number: '03',
    title: 'Practical Pulse Shapes & Bandwidth',
    summary: 'Rectangular sinc spectrum vs. bandlimited raised-cosine pulses.',
    paragraphs: [
      'A rectangular pulse $g_{\\text{rect}}(t)$ of width $T$ has frequency magnitude $|G_{\\text{rect}}(f)| = T|\\operatorname{sinc}(fT)|$, where $\\operatorname{sinc}(z) = \\frac{\\sin(\\pi z)}{\\pi z}$ and the first spectral null occurs at $f = 1/T$.',
      'Raised-cosine pulse shaping eliminates spectral tails beyond a strict cutoff frequency $f_c = \\frac{1 + \\alpha}{2T}$, where $\\alpha \\in [0, 1]$ is the roll-off factor (for example, $\\alpha = 0.35$).',
      'The shaped baseband signal is $x_{\\text{BB}}(t) = \\sum_k a_k\\,g(t - k T_{\\text{sym}})$, where $a_k$ are the polar symbol levels and $g(t)$ is the chosen pulse shape.',
    ],
    equations: [
      {
        label: 'Pulse Spectra & Shaped Baseband Signal',
        tex: '|G_{\\text{rect}}(f)| = T|\\operatorname{sinc}(fT)|, \\qquad G_{\\text{RC}}(f) = 0 \\text{ for } |f| > \\frac{1+\\alpha}{2T}, \\qquad x_{\\text{BB}}(t) = \\sum_{k} a_k\\,g(t - k T_{\\text{sym}})',
      },
    ],
  },
];

/* ============================================================================
 * Formatting & PRNG & FFT Helpers
 * ============================================================================ */
function fmtNum(val, decimals = 3) {
  if (!Number.isFinite(val)) return '—';
  const rounded = Number(val.toFixed(decimals));
  return Object.is(rounded, -0) ? (0).toFixed(decimals) : rounded.toFixed(decimals);
}

function fmtTrim(val, maxDecimals = 3) {
  if (!Number.isFinite(val)) return '—';
  const rounded = Number(val.toFixed(maxDecimals));
  return String(Object.is(rounded, -0) ? 0 : rounded);
}

function sinc(z) {
  if (Math.abs(z) < 1e-8) return 1;
  const pz = Math.PI * z;
  return Math.sin(pz) / pz;
}

function computeNiceStep(span, targetTicks = 5) {
  if (!(span > 0)) return 1;
  const raw = span / targetTicks;
  const pow = Math.pow(10, Math.floor(Math.log10(raw)));
  const norm = raw / pow;
  if (norm < 1.5) return 1 * pow;
  if (norm < 3) return 2 * pow;
  if (norm < 7) return 5 * pow;
  return 10 * pow;
}

function generateTicks(minVal, maxVal, targetTicks = 5) {
  const step = computeNiceStep(maxVal - minVal, targetTicks);
  const start = Math.ceil(minVal / step - 1e-9) * step;
  const ticks = [];
  for (let v = start; v <= maxVal + step * 1e-9; v += step) {
    const clean = Math.abs(v) < step * 1e-6 ? 0 : Number(v.toFixed(6));
    ticks.push(clean);
  }
  return ticks;
}

function mulberry32(seed) {
  let a = seed >>> 0;
  return function nextRand() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// In-place Radix-2 Cooley-Tukey FFT (N must be power of 2)
function fftRealMagnitudeSq(samples) {
  const n = samples.length;
  const re = new Float64Array(n);
  const im = new Float64Array(n);
  for (let i = 0; i < n; i += 1) re[i] = samples[i];

  // Bit-reversal permutation
  let j = 0;
  for (let i = 1; i < n; i += 1) {
    let bit = n >> 1;
    while (j & bit) {
      j ^= bit;
      bit >>= 1;
    }
    j ^= bit;
    if (i < j) {
      const tmp = re[i];
      re[i] = re[j];
      re[j] = tmp;
    }
  }

  for (let len = 2; len <= n; len <<= 1) {
    const half = len >> 1;
    const angle = (-2 * Math.PI) / len;
    const wLenRe = Math.cos(angle);
    const wLenIm = Math.sin(angle);
    for (let i = 0; i < n; i += len) {
      let wRe = 1;
      let wIm = 0;
      for (let k = 0; k < half; k += 1) {
        const uRe = re[i + k];
        const uIm = im[i + k];
        const vRe = re[i + k + half] * wRe - im[i + k + half] * wIm;
        const vIm = re[i + k + half] * wIm + im[i + k + half] * wRe;
        re[i + k] = uRe + vRe;
        im[i + k] = uIm + vIm;
        re[i + k + half] = uRe - vRe;
        im[i + k + half] = uIm - vIm;
        const nextWRe = wRe * wLenRe - wIm * wLenIm;
        wIm = wRe * wLenIm + wIm * wLenRe;
        wRe = nextWRe;
      }
    }
  }

  const magSq = new Float64Array(n / 2 + 1);
  for (let k = 0; k <= n / 2; k += 1) {
    magSq[k] = re[k] * re[k] + im[k] * im[k];
  }
  return magSq;
}

/* ============================================================================
 * Line Coding Waveform Engine (Per-Bit Half-Interval Exact Representation)
 * ============================================================================ */
function encodeBitstream(bits, codeId, amp, options = {}) {
  const { manchesterReverse = false, amiCorruptIndex = null } = options;
  let amiSign = 1;
  const segments = []; // one entry per bit: { idx, bit, firstHalf, secondHalf, amiTag, manchesterDir, amiCorrupted }

  for (let i = 0; i < bits.length; i += 1) {
    const b = bits[i];
    let firstHalf = 0;
    let secondHalf = 0;
    let amiTag = null;
    let manchesterDir = null;
    let amiCorrupted = false;

    if (codeId === 'unipolar_nrz') {
      firstHalf = b === 1 ? amp : 0;
      secondHalf = b === 1 ? amp : 0;
    } else if (codeId === 'unipolar_rz') {
      firstHalf = b === 1 ? amp : 0;
      secondHalf = 0;
    } else if (codeId === 'polar_nrz') {
      firstHalf = b === 1 ? amp : -amp;
      secondHalf = b === 1 ? amp : -amp;
    } else if (codeId === 'polar_rz') {
      firstHalf = b === 1 ? amp : -amp;
      secondHalf = 0;
    } else if (codeId === 'ami') {
      if (b === 1) {
        let sign = amiSign;
        amiSign = -amiSign; // natural next expected sign
        if (amiCorruptIndex === i) {
          sign = -sign;
          amiCorrupted = true;
        }
        firstHalf = sign * amp;
        secondHalf = sign * amp;
        amiTag = sign > 0 ? '+' : '−';
      } else {
        firstHalf = 0;
        secondHalf = 0;
        amiTag = '0';
      }
    } else if (codeId === 'manchester') {
      const highToLow = manchesterReverse ? b === 0 : b === 1;
      firstHalf = highToLow ? amp : -amp;
      secondHalf = highToLow ? -amp : amp;
      manchesterDir = highToLow ? '↓' : '↑';
    }

    segments.push({
      idx: i,
      bit: b,
      firstHalf,
      secondHalf,
      amiTag,
      manchesterDir,
      amiCorrupted,
    });
  }

  return segments;
}

function getLevelRuleText(codeId, seg, prevSeg, manchesterReverse) {
  if (!seg) return '';
  if (codeId === 'unipolar_nrz') {
    return seg.bit === 1
      ? 'Unipolar NRZ: bit 1 stays at +A for full bit'
      : 'Unipolar NRZ: bit 0 stays at 0 V for full bit';
  }
  if (codeId === 'unipolar_rz') {
    return seg.bit === 1
      ? 'Unipolar RZ: bit 1 is +A in first half, returns to 0 V at Tb/2'
      : 'Unipolar RZ: bit 0 remains at 0 V';
  }
  if (codeId === 'polar_nrz') {
    return seg.bit === 1
      ? 'Polar NRZ: bit 1 stays at +A for full bit'
      : 'Polar NRZ: bit 0 stays at −A for full bit';
  }
  if (codeId === 'polar_rz') {
    return seg.bit === 1
      ? 'Polar RZ: bit 1 is +A in first half, returns to 0 V at Tb/2'
      : 'Polar RZ: bit 0 is −A in first half, returns to 0 V at Tb/2';
  }
  if (codeId === 'ami') {
    if (seg.bit === 0) return 'AMI: bit 0 is encoded as 0 V';
    const prevOnePolarity = seg.firstHalf > 0 ? '−A' : '+A';
    const currPolarity = seg.firstHalf > 0 ? '+A' : '−A';
    if (seg.amiCorrupted) {
      return `AMI VIOLATION: pulse corrupted to ${currPolarity} (breaks alternation)`;
    }
    return prevSeg
      ? `AMI: this 1 is ${currPolarity} because the previous 1 was ${prevOnePolarity}`
      : `AMI: first 1 starts at ${currPolarity}`;
  }
  if (codeId === 'manchester') {
    if (!manchesterReverse) {
      return seg.bit === 1
        ? 'Manchester: bit 1 transitions +A → −A (high-to-low) at Tb/2'
        : 'Manchester: bit 0 transitions −A → +A (low-to-high) at Tb/2';
    }
    return seg.bit === 1
      ? 'Manchester (reverse): bit 1 transitions −A → +A (low-to-high) at Tb/2'
      : 'Manchester (reverse): bit 0 transitions +A → −A (high-to-low) at Tb/2';
  }
  return '';
}

function evalPulseTime(t, shape, T, alpha) {
  if (shape === 'rect') {
    return Math.abs(t) <= T / 2 + 1e-9 ? 1 : 0;
  }
  // Standard raised-cosine impulse response g_RC(t)
  if (Math.abs(t) < 1e-9) return 1;
  const u = (2 * alpha * t) / T;
  const denom = 1 - u * u;
  if (Math.abs(denom) < 1e-6) {
    return (Math.PI / 4) * sinc(1 / (2 * Math.max(1e-6, alpha)));
  }
  return sinc(t / T) * (Math.cos((Math.PI * alpha * t) / T) / denom);
}

function evalPulseSpectrumMag(f, shape, T, alpha) {
  const af = Math.abs(f);
  if (shape === 'rect') {
    return T * Math.abs(sinc(f * T));
  }
  // Standard raised-cosine spectrum G_RC(f)
  const f1 = (1 - alpha) / (2 * T);
  const f2 = (1 + alpha) / (2 * T);
  if (af <= f1 + 1e-12) return T;
  if (af >= f2 - 1e-12) return 0;
  if (alpha < 1e-9) return 0;
  return (T / 2) * (1 + Math.cos(((Math.PI * T) / alpha) * (af - f1)));
}

/* ============================================================================
 * Slider + Numeric Input Row (>= 12px)
 * ============================================================================ */
function SliderNumericControl({
  id,
  label,
  symbol,
  unit = '',
  min,
  max,
  step,
  value,
  onChange,
  decimals = 2,
}) {
  const [text, setText] = useState(fmtTrim(value, decimals));
  const [focused, setFocused] = useState(false);

  React.useEffect(() => {
    if (!focused) setText(fmtTrim(value, decimals));
  }, [value, decimals, focused]);

  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between gap-2">
        <label htmlFor={id} className="font-sans text-[12.5px] font-medium text-[#1E293B]">
          {label}
          {symbol && <span className="text-[#6D28D9] font-semibold ml-1">{symbol}</span>}
        </label>
        <div className="inline-flex items-center gap-1 shrink-0">
          <input
            id={`${id}-num`}
            type="number"
            min={min}
            max={max}
            step={step}
            value={text}
            onFocus={() => setFocused(true)}
            onChange={(e) => {
              setText(e.target.value);
              const parsed = parseFloat(e.target.value);
              if (Number.isFinite(parsed)) {
                onChange(Math.max(min, Math.min(max, parsed)));
              }
            }}
            onBlur={() => {
              setFocused(false);
              const parsed = parseFloat(text);
              if (!Number.isFinite(parsed)) {
                setText(fmtTrim(value, decimals));
              } else {
                const clamped = Math.max(min, Math.min(max, parsed));
                onChange(clamped);
                setText(fmtTrim(clamped, decimals));
              }
            }}
            className="w-20 px-2 py-0.5 rounded-md border border-[#CBD5E1] bg-[#FFFFFF] font-mono text-[12px] font-bold text-[#6D28D9] text-right tabular-nums focus:outline-none focus:border-[#7C3AED]"
          />
          {unit && <span className="font-mono text-[12px] text-[#475569]">{unit}</span>}
        </div>
      </div>
      <input
        id={id}
        type="range"
        min={min}
        max={max}
        step={step}
        value={Math.min(max, Math.max(min, value))}
        onChange={(e) => onChange(Number(e.target.value))}
        className="w-full cursor-pointer"
      />
    </div>
  );
}

/* ============================================================================
 * Main Component
 * ============================================================================ */
export default function Sim5_5_LineCoding({
  isExpanded = false,
  onToggleExpand,
}) {
  const [activeTab, setActiveTab] = useState('simulation');

  // Input Bitstream & Controls
  const [bitString, setBitString] = useState('10110010');
  const [randomLength, setRandomLength] = useState(8);
  const [tb, setTb] = useState(1.0);
  const [amp, setAmp] = useState(1.0);
  const [selectedCode, setSelectedCode] = useState('polar_nrz');
  const [manchesterReverse, setManchesterReverse] = useState(false);

  // Stacked view & comparison
  const [showAllCodes, setShowAllCodes] = useState(false);
  const [stackedVisible, setStackedVisible] = useState({
    unipolar_nrz: true,
    unipolar_rz: true,
    polar_nrz: true,
    polar_rz: true,
    ami: true,
    manchester: true,
  });
  const [spectrumOverlayCode, setSpectrumOverlayCode] = useState('');
  const [spectrumSeed, setSpectrumSeed] = useState(1337);

  // AMI Violation Test
  const [amiCorruptIdx, setAmiCorruptIdx] = useState(null);

  // Pulse Shaping Controls
  const [pulseShape, setPulseShape] = useState('rc');
  const [pulseT, setPulseT] = useState(1.0);
  const [pulseAlpha, setPulseAlpha] = useState(0.35);
  const [applyToBits, setApplyToBits] = useState(false);

  // Linked Bit Hover
  const [hoveredBitIdx, setHoveredBitIdx] = useState(null);

  // Collapsible Verification Section (hidden by default like 5.1)
  const [showVerification, setShowVerification] = useState(false);

  const bits = useMemo(() => {
    const cleaned = bitString.replace(/[^01]/g, '');
    return (cleaned.length > 0 ? cleaned : '1').split('').map((c) => Number(c));
  }, [bitString]);

  const handleReset = useCallback(() => {
    setBitString('10110010');
    setRandomLength(8);
    setTb(1.0);
    setAmp(1.0);
    setSelectedCode('polar_nrz');
    setManchesterReverse(false);
    setShowAllCodes(false);
    setStackedVisible({
      unipolar_nrz: true,
      unipolar_rz: true,
      polar_nrz: true,
      polar_rz: true,
      ami: true,
      manchester: true,
    });
    setSpectrumOverlayCode('');
    setSpectrumSeed(1337);
    setAmiCorruptIdx(null);
    setPulseShape('rc');
    setPulseT(1.0);
    setPulseAlpha(0.35);
    setApplyToBits(false);
    setHoveredBitIdx(null);
    setShowVerification(false);
  }, []);

  const handleBitTextChange = useCallback((e) => {
    const filtered = e.target.value.replace(/[^01]/g, '').slice(0, 32);
    setBitString(filtered);
    setAmiCorruptIdx(null);
  }, []);

  const flipBitAt = useCallback(
    (idx) => {
      setBitString((prev) => {
        const cleaned = prev.replace(/[^01]/g, '') || '1';
        const arr = cleaned.split('');
        if (idx >= 0 && idx < arr.length) {
          arr[idx] = arr[idx] === '1' ? '0' : '1';
        }
        return arr.join('');
      });
      setAmiCorruptIdx((prev) => (prev === idx ? null : prev));
    },
    []
  );

  const generateRandomBits = useCallback((len) => {
    const arr = [];
    for (let i = 0; i < len; i += 1) {
      arr.push(Math.random() < 0.5 ? '0' : '1');
    }
    setBitString(arr.join(''));
    setAmiCorruptIdx(null);
  }, []);

  const applyPreset = useCallback(
    (kind) => {
      const len = Math.max(4, Math.min(24, randomLength));
      if (kind === 'zeros') {
        setBitString('0'.repeat(len));
      } else if (kind === 'ones') {
        setBitString('1'.repeat(len));
      } else if (kind === 'alt') {
        setBitString(
          Array.from({ length: len }, (_, i) => (i % 2 === 0 ? '0' : '1')).join('')
        );
      } else if (kind === 'long-zeros') {
        setBitString('1000000001');
      } else if (kind === 'long-ones') {
        setBitString('0111111110');
      } else if (kind === 'random') {
        generateRandomBits(len);
        return;
      }
      setAmiCorruptIdx(null);
    },
    [randomLength, generateRandomBits]
  );

  const triggerAmiViolation = useCallback(() => {
    const oneIndices = [];
    bits.forEach((b, i) => {
      if (b === 1) oneIndices.push(i);
    });
    if (oneIndices.length === 0) return;
    // Pick the 2nd '1' if available so alternation violation is immediately obvious, else the 1st
    const target = oneIndices.length >= 2 ? oneIndices[1] : oneIndices[0];
    setAmiCorruptIdx((prev) => (prev === target ? null : target));
    setSelectedCode('ami');
  }, [bits]);

  // Encoded segments for all 6 codes on current bits
  const allEncoded = useMemo(() => {
    const out = {};
    LINE_CODES.forEach((c) => {
      out[c.id] = encodeBitstream(bits, c.id, amp, {
        manchesterReverse,
        amiCorruptIndex: c.id === 'ami' ? amiCorruptIdx : null,
      });
    });
    return out;
  }, [bits, amp, manchesterReverse, amiCorruptIdx]);

  // Simulated random-bit PSD (64 bits × 24 realizations = 1536 bits, 16 samples/bit -> N=1024 FFT)
  const PSD_BITS = 64;
  const PSD_AVERAGES = 24;
  const SAMPLES_PER_BIT = 16;

  const estimatedSpectra = useMemo(() => {
    const fftLen = PSD_BITS * SAMPLES_PER_BIT; // 1024
    const dt = tb / SAMPLES_PER_BIT;
    const fsSim = 1 / dt; // 16 / tb
    const df = fsSim / fftLen; // 1 / (64 * tb)
    const numBins = fftLen / 2 + 1;

    const psdByCode = {};
    LINE_CODES.forEach((c) => {
      psdByCode[c.id] = new Float64Array(numBins);
    });

    const rng = mulberry32(spectrumSeed);
    const buf = new Float64Array(fftLen);

    for (let trial = 0; trial < PSD_AVERAGES; trial += 1) {
      const trialBits = new Array(PSD_BITS);
      for (let i = 0; i < PSD_BITS; i += 1) {
        trialBits[i] = rng() < 0.5 ? 0 : 1;
      }

      for (let cIdx = 0; cIdx < LINE_CODES.length; cIdx += 1) {
        const codeId = LINE_CODES[cIdx].id;
        const segs = encodeBitstream(trialBits, codeId, amp, { manchesterReverse });
        for (let b = 0; b < PSD_BITS; b += 1) {
          const base = b * SAMPLES_PER_BIT;
          const half = SAMPLES_PER_BIT / 2;
          for (let s = 0; s < half; s += 1) {
            buf[base + s] = segs[b].firstHalf;
          }
          for (let s = half; s < SAMPLES_PER_BIT; s += 1) {
            buf[base + s] = segs[b].secondHalf;
          }
        }
        const magSq = fftRealMagnitudeSq(buf);
        const acc = psdByCode[codeId];
        const scale = dt / fftLen;
        for (let k = 0; k < numBins; k += 1) {
          acc[k] += magSq[k] * scale;
        }
      }
    }

    const freqs = new Array(numBins);
    for (let k = 0; k < numBins; k += 1) {
      freqs[k] = k * df;
    }

    // Normalize by number of trials and extract 90% containment bandwidth
    const bw90ByCode = {};
    LINE_CODES.forEach((c) => {
      const arr = psdByCode[c.id];
      let totalPower = 0;
      for (let k = 0; k < numBins; k += 1) {
        arr[k] /= PSD_AVERAGES;
        totalPower += arr[k];
      }
      let cum = 0;
      let bw90 = freqs[numBins - 1];
      if (totalPower > 0) {
        for (let k = 0; k < numBins; k += 1) {
          cum += arr[k];
          if (cum >= 0.9 * totalPower) {
            bw90 = freqs[k];
            break;
          }
        }
      }
      bw90ByCode[c.id] = bw90;
    });

    return {
      freqs,
      df,
      fb: 1 / tb,
      psdByCode,
      bw90ByCode,
      numBins,
    };
  }, [tb, amp, manchesterReverse, spectrumSeed]);

  // Verification Computations (Items 1 through 8)
  const verification = useMemo(() => {
    const N = bits.length;
    const perCode = {};

    LINE_CODES.forEach((c) => {
      const segs = allEncoded[c.id];
      // 1. DC content (exact piecewise average over bit intervals)
      let sumVal = 0;
      let worstBitMeanAbs = 0;
      // 3. NRZ vs RZ check on 1-bits
      let onesCount = 0;
      let rzSecondHalfZeroPass = true;
      let nrzFullBitHoldPass = true;
      // 5. Energy per bit: integral of x^2(t) over [0, N*Tb], averaged over N bits
      let totalEnergy = 0;
      // 2. Timing transitions & longest run with no transition
      let transitions = 0;
      let currentRunBits = 0;
      let maxRunBits = 0;

      // Track half-bit levels sequentially to measure exact transitions & constant-level runs
      const halfLevels = [];
      for (let i = 0; i < N; i += 1) {
        const seg = segs[i];
        const bitMean = 0.5 * (seg.firstHalf + seg.secondHalf);
        sumVal += bitMean;
        if (Math.abs(bitMean) > worstBitMeanAbs) {
          worstBitMeanAbs = Math.abs(bitMean);
        }

        const bitEnergy = 0.5 * tb * (seg.firstHalf * seg.firstHalf + seg.secondHalf * seg.secondHalf);
        totalEnergy += bitEnergy;

        if (seg.bit === 1) {
          onesCount += 1;
          if (Math.abs(seg.secondHalf) > 1e-9) rzSecondHalfZeroPass = false;
          if (Math.abs(seg.firstHalf - seg.secondHalf) > 1e-9) nrzFullBitHoldPass = false;
        }

        halfLevels.push(seg.firstHalf, seg.secondHalf);
      }

      let curHalfRun = 1;
      let maxHalfRun = 1;
      for (let h = 1; h < halfLevels.length; h += 1) {
        if (Math.abs(halfLevels[h] - halfLevels[h - 1]) > 1e-9) {
          transitions += 1;
          curHalfRun = 1;
        } else {
          curHalfRun += 1;
          if (curHalfRun > maxHalfRun) maxHalfRun = curHalfRun;
        }
      }
      currentRunBits = maxHalfRun * 0.5;
      maxRunBits = currentRunBits;

      perCode[c.id] = {
        dcMean: sumVal / Math.max(1, N),
        worstBitMeanAbs,
        transitions,
        transitionsPerBit: transitions / Math.max(1, N),
        longestNoTransitionBits: maxRunBits,
        onesCount,
        rzSecondHalfZeroPass,
        nrzFullBitHoldPass,
        energyPerBit: totalEnergy / Math.max(1, N),
        bw90: estimatedSpectra.bw90ByCode[c.id],
      };
    });

    // 4. AMI alternation verification
    const amiSegs = allEncoded.ami;
    let lastOneSign = null;
    const amiViolations = [];
    for (let i = 0; i < amiSegs.length; i += 1) {
      const s = amiSegs[i];
      if (s.bit === 1) {
        const sign = s.firstHalf > 0 ? 1 : -1;
        if (lastOneSign !== null && sign === lastOneSign) {
          amiViolations.push(i);
        }
        lastOneSign = sign;
      }
    }

    // 6. Bandwidth order check: reference/similar codes vs broader codes
    const refMaxBw = Math.max(
      perCode.unipolar_nrz.bw90,
      perCode.polar_nrz.bw90,
      perCode.ami.bw90
    );
    const broaderMinBw = Math.min(
      perCode.unipolar_rz.bw90,
      perCode.polar_rz.bw90,
      perCode.manchester.bw90
    );
    const bwOrderAgrees = refMaxBw <= broaderMinBw + 1e-6;

    // 7. Pulse shaping numerical verification
    const rectFirstNull = 1 / pulseT;
    const rectNullMag = evalPulseSpectrumMag(rectFirstNull, 'rect', pulseT, pulseAlpha);
    const rcCutoff = (1 + pulseAlpha) / (2 * pulseT);
    let rcMaxBeyondCutoff = 0;
    for (let k = 1; k <= 40; k += 1) {
      const fTest = rcCutoff + (k * 0.05) / pulseT;
      const val = Math.abs(evalPulseSpectrumMag(fTest, 'rc', pulseT, pulseAlpha));
      if (val > rcMaxBeyondCutoff) rcMaxBeyondCutoff = val;
    }

    return {
      perCode,
      amiViolations,
      bwOrderAgrees,
      rectFirstNull,
      rectNullMag,
      rcCutoff,
      rcMaxBeyondCutoff,
    };
  }, [bits, allEncoded, tb, estimatedSpectra, pulseT, pulseAlpha]);

  const activeCodeMeta = CODE_BY_ID[selectedCode];
  const inlineMetaText = `${activeCodeMeta.label} · ${bits.length} bits · Tb = ${fmtTrim(tb, 2)} s · A = ${fmtTrim(amp, 2)} V`;

  const simulationContent = (
    <div className="w-full flex flex-col gap-3.5">
      <SimMainRow className="lg:grid-cols-[minmax(0,1fr)_285px] xl:grid-cols-[minmax(0,1fr)_305px]">
        {/* LEFT MAIN STAGE */}
        <SimGraphsColumn>
          {/* Interactive Clickable Bitstream Bar */}
          <section
            aria-label="Interactive Bitstream"
            className="w-full bg-[#FFFFFF] border border-[#E5E7EB] rounded-2xl p-3.5 shadow-[0_1px_2px_rgba(15,23,42,0.03)] space-y-2"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-title text-[14.5px] font-bold text-[#0F172A]">
                Input Bitstream ({bits.length} bits)
              </span>
              <span className="font-sans text-[12px] text-[#475569]">
                Click any bit to flip it · Hover a bit to highlight its interval across all plots
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              {bits.map((b, idx) => {
                const isHovered = hoveredBitIdx === idx;
                const amiSeg = allEncoded.ami[idx];
                return (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => flipBitAt(idx)}
                    onMouseEnter={() => setHoveredBitIdx(idx)}
                    onMouseLeave={() => setHoveredBitIdx(null)}
                    className={`min-w-[36px] px-2 py-1 rounded-xl border font-mono text-[13px] font-bold transition-all cursor-pointer flex flex-col items-center leading-tight ${
                      amiCorruptIdx === idx
                        ? 'border-[#DC2626] bg-[#FEF2F2] text-[#B91C1C]'
                        : isHovered
                        ? 'border-[#D97706] bg-[#FEF3C7] text-[#92400E]'
                        : b === 1
                        ? 'border-[#7C3AED] bg-[#F5F3FF] text-[#6D28D9]'
                        : 'border-[#CBD5E1] bg-[#F8FAFC] text-[#334155]'
                    }`}
                  >
                    <span>{b}</span>
                    <span className="text-[12px] font-normal text-[#64748B]">
                      {selectedCode === 'ami' ? amiSeg?.amiTag : `b${idx}`}
                    </span>
                  </button>
                );
              })}
            </div>
          </section>

          {/* LEFT (Selected Code Waveform) & RIGHT (Estimated Power Spectrum) */}
          <div className="w-full grid grid-cols-1 xl:grid-cols-2 gap-3.5 items-start">
            {/* Selected Code Waveform */}
            <div className="min-w-0 flex flex-col gap-2">
              <LineCodeWaveformChart
                codeMeta={activeCodeMeta}
                segments={allEncoded[selectedCode]}
                bits={bits}
                tb={tb}
                amp={amp}
                manchesterReverse={manchesterReverse}
                hoveredBitIdx={hoveredBitIdx}
                onHoverBit={setHoveredBitIdx}
                onFlipBit={flipBitAt}
              />
              <div className="rounded-xl bg-[#FFFFFF] border border-[#E2E8F0] px-3.5 py-2 font-sans text-[12.5px] text-[#334155]">
                {activeCodeMeta.description}
              </div>
            </div>

            {/* Estimated Power Spectrum */}
            <div className="min-w-0 flex flex-col gap-2">
              <EstimatedSpectrumChart
                selectedCode={selectedCode}
                overlayCode={spectrumOverlayCode}
                estimatedSpectra={estimatedSpectra}
                psdBits={PSD_BITS}
                psdAverages={PSD_AVERAGES}
                bw90={verification.perCode[selectedCode]?.bw90}
                overlayBw90={
                  spectrumOverlayCode ? verification.perCode[spectrumOverlayCode]?.bw90 : null
                }
              />
              <div className="rounded-xl bg-[#FFFFFF] border border-[#E2E8F0] px-3.5 py-2 font-sans text-[12.5px] text-[#334155]">
                Qualitative comparison at equal bit rate; exact bandwidth depends on pulse shape and the bandwidth definition.
              </div>
            </div>
          </div>

          {/* Optional Stacked View: Show All Codes */}
          {showAllCodes && (
            <section
              aria-label="Show All Line Codes Stacked"
              className="w-full bg-[#FFFFFF] border border-[#E5E7EB] rounded-2xl p-3.5 sm:p-4 shadow-[0_1px_2px_rgba(15,23,42,0.03)] space-y-3"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="font-title text-[15.5px] font-bold text-[#0F172A]">
                  All Line Codes Stacked on Current Bitstream
                </h2>
                <div className="flex flex-wrap items-center gap-2">
                  {LINE_CODES.map((c) => (
                    <label
                      key={c.id}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] font-sans text-[12px] font-semibold text-[#1E293B] cursor-pointer"
                    >
                      <input
                        type="checkbox"
                        checked={Boolean(stackedVisible[c.id])}
                        onChange={() =>
                          setStackedVisible((prev) => ({ ...prev, [c.id]: !prev[c.id] }))
                        }
                        className="cursor-pointer"
                      />
                      <span
                        className="w-2.5 h-2.5 rounded-full inline-block"
                        style={{ backgroundColor: c.color }}
                      />
                      <span>{c.label}</span>
                    </label>
                  ))}
                </div>
              </div>

              <div className="space-y-2.5">
                {LINE_CODES.filter((c) => stackedVisible[c.id]).map((c) => (
                  <StackedCodeMiniPlot
                    key={c.id}
                    codeMeta={c}
                    segments={allEncoded[c.id]}
                    bits={bits}
                    tb={tb}
                    amp={amp}
                    manchesterReverse={manchesterReverse}
                    hoveredBitIdx={hoveredBitIdx}
                    onHoverBit={setHoveredBitIdx}
                    onFlipBit={flipBitAt}
                  />
                ))}
              </div>
            </section>
          )}

          {/* PULSE SHAPING PANEL BELOW */}
          <section
            aria-label="Practical Pulse Shapes and Bandwidth"
            className="w-full bg-[#FFFFFF] border border-[#E5E7EB] rounded-2xl p-3.5 sm:p-4 shadow-[0_1px_2px_rgba(15,23,42,0.03)] space-y-3"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="space-y-0.5">
                <h2 className="font-title text-[15.5px] font-bold text-[#0F172A]">
                  Practical Pulse Shapes &amp; Bandwidth
                </h2>
                <p className="font-sans text-[12px] text-[#475569]">
                  {pulseShape === 'rc'
                    ? 'Standard raised-cosine definition, used to draw the curve; the lecture states the cutoff (1+α)/(2T).'
                    : 'Rectangular pulse of width T with |G_rect(f)| = T|sinc(fT)| and first spectral null at f = 1/T.'}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setPulseShape('rect')}
                  aria-pressed={pulseShape === 'rect'}
                  className={`px-3 py-1.5 rounded-xl border font-sans text-[12.5px] font-semibold cursor-pointer ${
                    pulseShape === 'rect'
                      ? 'border-[#7C3AED] bg-[#F5F3FF] text-[#6D28D9]'
                      : 'border-[#E2E8F0] bg-[#F8FAFC] text-[#334155]'
                  }`}
                >
                  Rectangular
                </button>
                <button
                  type="button"
                  onClick={() => setPulseShape('rc')}
                  aria-pressed={pulseShape === 'rc'}
                  className={`px-3 py-1.5 rounded-xl border font-sans text-[12.5px] font-semibold cursor-pointer ${
                    pulseShape === 'rc'
                      ? 'border-[#7C3AED] bg-[#F5F3FF] text-[#6D28D9]'
                      : 'border-[#E2E8F0] bg-[#F8FAFC] text-[#334155]'
                  }`}
                >
                  Raised Cosine
                </button>
                <button
                  type="button"
                  onClick={() => setApplyToBits((prev) => !prev)}
                  aria-pressed={applyToBits}
                  className={`px-3 py-1.5 rounded-xl border font-sans text-[12.5px] font-semibold cursor-pointer ${
                    applyToBits
                      ? 'border-[#0284C7] bg-[#E0F2FE] text-[#0369A1]'
                      : 'border-[#E2E8F0] bg-[#F8FAFC] text-[#334155]'
                  }`}
                >
                  {applyToBits ? 'Apply to current bits: ON' : 'Apply to current bits'}
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5 items-stretch">
              <PulseTimePlot shape={pulseShape} T={pulseT} alpha={pulseAlpha} />
              <PulseFreqPlot shape={pulseShape} T={pulseT} alpha={pulseAlpha} />
            </div>

            {applyToBits && (
              <ShapedBasebandPlot
                bits={bits}
                amp={amp}
                shape={pulseShape}
                T={pulseT}
                alpha={pulseAlpha}
                hoveredBitIdx={hoveredBitIdx}
              />
            )}
          </section>

          {/* VERIFICATION SECTION AT THE BOTTOM (Hide/Show button like 5.1) */}
          <section
            aria-label="Live Mathematical Verification"
            className="w-full bg-[#FFFFFF] border border-[#E5E7EB] rounded-2xl p-4 sm:p-5 shadow-[0_1px_2px_rgba(15,23,42,0.03)] space-y-4"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => setShowVerification((prev) => !prev)}
                aria-expanded={showVerification}
                className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] hover:border-[#C4B5FD] hover:bg-[#F5F3FF] text-[#0F172A] hover:text-[#6D28D9] transition-all duration-150 cursor-pointer active:scale-[0.99]"
              >
                {showVerification ? (
                  <ChevronDown className="w-4 h-4 shrink-0 text-[#6D28D9]" aria-hidden="true" />
                ) : (
                  <ChevronRight className="w-4 h-4 shrink-0 text-[#6D28D9]" aria-hidden="true" />
                )}
                <span className="font-title text-[15.5px] font-bold">
                  {showVerification ? 'Hide Verification Result' : 'Show Verification Result'}
                </span>
              </button>
              <FormulaMath math="E_b = \frac{1}{N} \int_{0}^{N T_b} x^2(t)\,dt" />
            </div>

            {showVerification && (
              <div className="space-y-4 pt-3 border-t border-[#F1F5F9]">
                {/* Quick Verification Cards: Items 1 (Manchester per-bit DC), 3 (NRZ vs RZ), 4 (AMI), 7 (Pulse Shaping) */}
                <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-3">
                  {/* 1. Manchester Single-Bit DC Check */}
                  <div className="rounded-xl border border-[#BBF7D0] bg-[#F0FDF4] p-3.5 space-y-1">
                    <span className="font-sans text-[12px] font-semibold uppercase tracking-wide text-[#166534] block">
                      1. Manchester Bit-Interval DC
                    </span>
                    <div className="font-mono text-[17px] font-bold text-[#15803D] tabular-nums">
                      max |mean| = {fmtNum(verification.perCode.manchester.worstBitMeanAbs, 6)} V
                    </div>
                    <div className="font-sans text-[12px] text-[#14532D]">
                      Every single bit interval averages to zero (worst bit deviation shown).
                    </div>
                  </div>

                  {/* 3. NRZ vs RZ Half-Bit Verification */}
                  <div className="rounded-xl border border-[#BAE6FD] bg-[#F0F9FF] p-3.5 space-y-1">
                    <span className="font-sans text-[12px] font-semibold uppercase tracking-wide text-[#0369A1] block">
                      3. NRZ vs. RZ (on {verification.perCode.polar_nrz.onesCount} one-bits)
                    </span>
                    <div className="font-mono text-[13px] font-bold text-[#0C4A6E]">
                      RZ 2nd half = 0: {verification.perCode.unipolar_rz.rzSecondHalfZeroPass && verification.perCode.polar_rz.rzSecondHalfZeroPass ? 'PASS' : 'FAIL'}
                    </div>
                    <div className="font-sans text-[12px] text-[#0C4A6E]">
                      NRZ full-bit hold: {verification.perCode.unipolar_nrz.nrzFullBitHoldPass && verification.perCode.polar_nrz.nrzFullBitHoldPass ? 'PASS' : 'FAIL'}
                    </div>
                  </div>

                  {/* 4. AMI Alternation & Violations */}
                  <div
                    className={`rounded-xl border p-3.5 space-y-1 ${
                      verification.amiViolations.length === 0
                        ? 'border-[#FED7AA] bg-[#FFF7ED]'
                        : 'border-[#FECACA] bg-[#FEF2F2]'
                    }`}
                  >
                    <span className="font-sans text-[12px] font-semibold uppercase tracking-wide text-[#9A3412] block">
                      4. AMI Alternation Check
                    </span>
                    <div
                      className={`font-mono text-[17px] font-bold tabular-nums ${
                        verification.amiViolations.length === 0 ? 'text-[#C2410C]' : 'text-[#B91C1C]'
                      }`}
                    >
                      Violations: {verification.amiViolations.length}
                    </div>
                    <div className="font-sans text-[12px] text-[#7C2D12]">
                      {verification.amiViolations.length === 0
                        ? 'Successive 1s alternate cleanly.'
                        : `Violation at bit index: ${verification.amiViolations.map((v) => `b${v}`).join(', ')}`}
                    </div>
                  </div>

                  {/* 7. Pulse Shaping Check */}
                  <div className="rounded-xl border border-[#DDD6FE] bg-[#F5F3FF] p-3.5 space-y-1">
                    <span className="font-sans text-[12px] font-semibold uppercase tracking-wide text-[#6D28D9] block">
                      7. Pulse Shaping Check
                    </span>
                    <div className="font-mono text-[12.5px] font-bold text-[#3B0764] tabular-nums">
                      Rect null 1/T = {fmtNum(verification.rectFirstNull, 3)} Hz (|G|={fmtNum(verification.rectNullMag, 5)})
                    </div>
                    <div className="font-mono text-[12px] text-[#4C1D95] tabular-nums">
                      RC cutoff = {fmtNum(verification.rcCutoff, 3)} Hz · max |G_RC| beyond = {fmtNum(verification.rcMaxBeyondCutoff, 6)}
                    </div>
                  </div>
                </div>

                {/* 5 & 6: Numerical Energy per Bit + 90% Power Bandwidth Order Check */}
                <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3.5 space-y-1.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-sans text-[13px] font-bold text-[#0F172A]">
                      6. Bandwidth Definition &amp; Order Check (90% Power Containment over [0, {fmtTrim(8 / tb, 2)} Hz])
                    </span>
                    <span
                      className={`px-2.5 py-0.5 rounded-md font-mono text-[12px] font-bold ${
                        verification.bwOrderAgrees
                          ? 'bg-[#DCFCE7] text-[#15803D]'
                          : 'bg-[#FEF3C7] text-[#92400E]'
                      }`}
                    >
                      {verification.bwOrderAgrees
                        ? 'Measured order agrees with lecture'
                        : 'Measured order differs slightly under 90% power metric'}
                    </span>
                  </div>
                  <p className="font-sans text-[12px] text-[#334155]">
                    Estimated from {PSD_BITS} random bits × {PSD_AVERAGES} realizations. Bandwidth is reported as the lowest frequency containing 90% of one-sided estimated power (unadjusted raw simulation numbers below).
                  </p>
                </div>

                {/* 8. Live Performance Summary Table (All 6 Codes: DC, Bandwidth, Timing, Energy) */}
                <div className="rounded-2xl border border-[#E2E8F0] bg-[#FFFFFF] overflow-hidden">
                  <div className="px-4 py-2.5 bg-[#F8FAFC] border-b border-[#E2E8F0] flex flex-wrap items-center justify-between gap-2">
                    <h3 className="font-title text-[14.5px] font-bold text-[#0F172A]">
                      1, 2, 5, 6 &amp; 8. Line Codes Performance Summary &amp; Measured Verification
                    </h3>
                    <span className="font-mono text-[12px] text-[#475569]">
                      Energy formula: E_b = (1/N) ∫ x²(t) dt
                    </span>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse font-sans text-[12px]">
                      <thead>
                        <tr className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-[#0F172A]">
                          <th className="py-2 px-3 font-semibold whitespace-nowrap">Line code</th>
                          <th className="py-2 px-3 font-semibold">DC tendency (Lecture · Measured mean)</th>
                          <th className="py-2 px-3 font-semibold">Bandwidth (Lecture · Measured B₉₀%)</th>
                          <th className="py-2 px-3 font-semibold">Timing recovery (Lecture · Transitions/bit &amp; max run)</th>
                          <th className="py-2 px-3 font-semibold whitespace-nowrap">Measured E<sub>b</sub></th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#E2E8F0] text-[#334155]">
                        {/* Ordered as Lecture Qualitative Table: Reference -> Similar -> Broader */}
                        {['polar_nrz', 'unipolar_nrz', 'ami', 'unipolar_rz', 'polar_rz', 'manchester'].map(
                          (cid) => {
                            const c = CODE_BY_ID[cid];
                            const m = verification.perCode[cid];
                            return (
                              <tr key={cid} className={selectedCode === cid ? 'bg-[#F5F3FF]/60' : ''}>
                                <td className="py-2.5 px-3 font-semibold text-[#0F172A] whitespace-nowrap">
                                  <span className="inline-flex items-center gap-2">
                                    <span
                                      className="w-2.5 h-2.5 rounded-full shrink-0"
                                      style={{ backgroundColor: c.color }}
                                    />
                                    <span>{c.label}</span>
                                  </span>
                                </td>
                                <td className="py-2.5 px-3">
                                  <div>{c.lectureDc}</div>
                                  <div className="font-mono font-semibold text-[#0F172A]">
                                    Mean = {fmtNum(m.dcMean, 4)} V
                                  </div>
                                </td>
                                <td className="py-2.5 px-3">
                                  <div>{c.lectureBw}</div>
                                  <div className="font-mono font-semibold text-[#0F172A]">
                                    B₉₀% = {fmtNum(m.bw90, 3)} Hz ({fmtNum(m.bw90 * tb, 2)}·fb)
                                  </div>
                                </td>
                                <td className="py-2.5 px-3">
                                  <div>{c.lectureTiming}</div>
                                  <div className="font-mono font-semibold text-[#0F172A]">
                                    {fmtNum(m.transitionsPerBit, 2)} trans/bit · max flat run {fmtTrim(m.longestNoTransitionBits, 1)} bits
                                  </div>
                                </td>
                                <td className="py-2.5 px-3 font-mono font-semibold text-[#0F172A] whitespace-nowrap">
                                  {fmtNum(m.energyPerBit, 3)} V²·s
                                </td>
                              </tr>
                            );
                          }
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            )}
          </section>
        </SimGraphsColumn>

        {/* RIGHT PARAMETER RAIL */}
        <SimAsidePanel ariaLabel="Line Coding Controls">
          {/* Bit Sequence Input & Presets */}
          <div className="space-y-2.5">
            <h2 className="font-title text-[15px] font-bold text-[#0F172A]">
              Bit Sequence
            </h2>
            <div className="flex items-center gap-1.5">
              <input
                type="text"
                value={bitString}
                onChange={handleBitTextChange}
                placeholder="e.g. 10110010"
                aria-label="Bit sequence input"
                className="flex-1 min-w-0 px-2.5 py-1.5 rounded-xl border border-[#CBD5E1] bg-[#FFFFFF] font-mono text-[13px] font-semibold text-[#0F172A] focus:outline-none focus:border-[#7C3AED]"
              />
              <button
                type="button"
                onClick={() => generateRandomBits(randomLength)}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl border border-[#7C3AED] bg-[#F5F3FF] hover:bg-[#EDE9FE] font-sans text-[12px] font-semibold text-[#6D28D9] cursor-pointer shrink-0"
              >
                <Shuffle className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Random</span>
              </button>
            </div>

            <SliderNumericControl
              id="param-random-len"
              label="Random length"
              symbol="N"
              unit="bits"
              min={4}
              max={24}
              step={1}
              value={randomLength}
              onChange={setRandomLength}
              decimals={0}
            />

            <div className="grid grid-cols-2 gap-1.5">
              <button
                type="button"
                onClick={() => applyPreset('zeros')}
                className="px-2 py-1 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] hover:border-[#7C3AED] hover:text-[#6D28D9] font-sans text-[12px] font-semibold text-[#334155] cursor-pointer"
              >
                All zeros
              </button>
              <button
                type="button"
                onClick={() => applyPreset('ones')}
                className="px-2 py-1 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] hover:border-[#7C3AED] hover:text-[#6D28D9] font-sans text-[12px] font-semibold text-[#334155] cursor-pointer"
              >
                All ones
              </button>
              <button
                type="button"
                onClick={() => applyPreset('alt')}
                className="px-2 py-1 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] hover:border-[#7C3AED] hover:text-[#6D28D9] font-sans text-[12px] font-semibold text-[#334155] cursor-pointer"
              >
                Alt 0101
              </button>
              <button
                type="button"
                onClick={() => applyPreset('random')}
                className="px-2 py-1 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] hover:border-[#7C3AED] hover:text-[#6D28D9] font-sans text-[12px] font-semibold text-[#334155] cursor-pointer"
              >
                Random
              </button>
              <button
                type="button"
                onClick={() => applyPreset('long-zeros')}
                className="px-2 py-1 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] hover:border-[#EA580C] hover:text-[#C2410C] font-sans text-[12px] font-semibold text-[#334155] cursor-pointer"
              >
                Long zeros
              </button>
              <button
                type="button"
                onClick={() => applyPreset('long-ones')}
                className="px-2 py-1 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] hover:border-[#EA580C] hover:text-[#C2410C] font-sans text-[12px] font-semibold text-[#334155] cursor-pointer"
              >
                Long ones
              </button>
            </div>
          </div>

          {/* Code Selector & Options */}
          <div className="border-t border-[#F1F5F9] pt-3 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-title text-[15px] font-bold text-[#0F172A]">
                Line Code
              </h2>
              <button
                type="button"
                onClick={() => setShowAllCodes((prev) => !prev)}
                aria-pressed={showAllCodes}
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border font-sans text-[12px] font-semibold cursor-pointer ${
                  showAllCodes
                    ? 'border-[#7C3AED] bg-[#F5F3FF] text-[#6D28D9]'
                    : 'border-[#E2E8F0] bg-[#F8FAFC] text-[#334155]'
                }`}
              >
                <Layers className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{showAllCodes ? 'Stacked: On' : 'Show all codes'}</span>
              </button>
            </div>

            <div className="grid grid-cols-2 gap-1.5">
              {LINE_CODES.map((c) => {
                const isSelected = selectedCode === c.id;
                return (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => setSelectedCode(c.id)}
                    aria-pressed={isSelected}
                    className={`px-2.5 py-1.5 rounded-xl border font-sans text-[12px] font-semibold text-left flex items-center gap-1.5 cursor-pointer transition-colors ${
                      isSelected
                        ? 'border-[#7C3AED] bg-[#F5F3FF] text-[#0F172A]'
                        : 'border-[#E2E8F0] bg-[#FFFFFF] text-[#334155] hover:border-[#C4B5FD]'
                    }`}
                  >
                    <span
                      className="w-2.5 h-2.5 rounded-full shrink-0"
                      style={{ backgroundColor: c.color }}
                    />
                    <span className="truncate">{c.shortLabel}</span>
                  </button>
                );
              })}
            </div>

            {/* Manchester Reverse Convention Toggle */}
            <label className="flex items-start gap-2 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-2.5 py-2 cursor-pointer">
              <input
                type="checkbox"
                checked={manchesterReverse}
                onChange={(e) => setManchesterReverse(e.target.checked)}
                className="mt-0.5 cursor-pointer"
              />
              <span className="font-sans text-[12px] text-[#334155] leading-[1.35]">
                <strong className="text-[#0F172A]">Reverse Manchester:</strong> 1 = low-to-high, 0 = high-to-low (the reverse convention is also valid).
              </span>
            </label>

            {/* AMI Violation Test Button */}
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={triggerAmiViolation}
                className={`flex-1 inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-xl border font-sans text-[12px] font-semibold cursor-pointer transition-colors ${
                  amiCorruptIdx !== null
                    ? 'border-[#DC2626] bg-[#FEF2F2] text-[#B91C1C]'
                    : 'border-[#FED7AA] bg-[#FFF7ED] text-[#C2410C] hover:border-[#EA580C]'
                }`}
              >
                <Zap className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>
                  {amiCorruptIdx !== null
                    ? `AMI Corrupted (b${amiCorruptIdx}) — Click to Clear`
                    : "Flip one pulse's polarity"}
                </span>
              </button>
            </div>
          </div>

          {/* Timing & Amplitude Parameters */}
          <div className="border-t border-[#F1F5F9] pt-3 space-y-2.5">
            <h2 className="font-title text-[15px] font-bold text-[#0F172A]">
              Signal Parameters
            </h2>
            <SliderNumericControl
              id="param-tb"
              label="Bit duration"
              symbol="Tb"
              unit="s"
              min={0.2}
              max={2.0}
              step={0.1}
              value={tb}
              onChange={setTb}
              decimals={2}
            />
            <SliderNumericControl
              id="param-amp"
              label="Amplitude"
              symbol="A"
              unit="V"
              min={0.5}
              max={5.0}
              step={0.1}
              value={amp}
              onChange={setAmp}
              decimals={1}
            />
          </div>

          {/* Spectrum Comparison Overlay */}
          <div className="border-t border-[#F1F5F9] pt-3 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <label htmlFor="spec-overlay" className="font-title text-[14.5px] font-bold text-[#0F172A]">
                Spectrum Overlay
              </label>
              <button
                type="button"
                onClick={() => setSpectrumSeed((s) => s + 1)}
                title="Re-simulate random bits for spectrum"
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md border border-[#E2E8F0] bg-[#F8FAFC] hover:border-[#7C3AED] font-sans text-[12px] font-semibold text-[#334155] cursor-pointer"
              >
                <RotateCcw className="w-3 h-3" aria-hidden="true" />
                <span>Re-seed</span>
              </button>
            </div>
            <select
              id="spec-overlay"
              value={spectrumOverlayCode}
              onChange={(e) => setSpectrumOverlayCode(e.target.value)}
              className="w-full px-2.5 py-1.5 rounded-xl border border-[#CBD5E1] bg-[#FFFFFF] font-sans text-[12.5px] font-medium text-[#0F172A]"
            >
              <option value="">None (selected code only)</option>
              {LINE_CODES.filter((c) => c.id !== selectedCode).map((c) => (
                <option key={c.id} value={c.id}>
                  Compare with {c.label}
                </option>
              ))}
            </select>
          </div>

          {/* Pulse Shaping Sliders */}
          <div className="border-t border-[#F1F5F9] pt-3 space-y-2.5">
            <h2 className="font-title text-[14.5px] font-bold text-[#0F172A]">
              Pulse Shaping
            </h2>
            <SliderNumericControl
              id="param-pulse-t"
              label="Symbol duration"
              symbol="T"
              unit="s"
              min={0.2}
              max={2.0}
              step={0.1}
              value={pulseT}
              onChange={setPulseT}
              decimals={2}
            />
            <SliderNumericControl
              id="param-pulse-alpha"
              label="Roll-off"
              symbol="α"
              min={0}
              max={1}
              step={0.05}
              value={pulseAlpha}
              onChange={setPulseAlpha}
              decimals={2}
            />
          </div>

          {/* Quick Readouts */}
          <div className="border-t border-[#F1F5F9] pt-3 grid grid-cols-2 gap-2">
            <MetricTile
              label="Bit rate fb = 1/Tb"
              value={`${fmtNum(1 / tb, 2)} bps`}
              valueColor="#6D28D9"
            />
            <MetricTile
              label="Mean (selected)"
              value={`${fmtNum(verification.perCode[selectedCode].dcMean, 3)} V`}
            />
            <MetricTile
              label="Trans / bit"
              value={fmtNum(verification.perCode[selectedCode].transitionsPerBit, 2)}
            />
            <MetricTile
              label="B₉₀% (selected)"
              value={`${fmtNum(verification.perCode[selectedCode].bw90, 2)} Hz`}
            />
          </div>
        </SimAsidePanel>
      </SimMainRow>
    </div>
  );

  return (
    <TopicShell
      moduleLabel="Module 5 · Section 5.5"
      title="Line Coding & Pulse Shaping"
      description="Explore unipolar, polar, bipolar AMI, and Manchester line codes, estimated spectra, and rectangular/raised-cosine pulse shaping."
      topicInlineMeta={inlineMetaText}
      activeTab={activeTab}
      onTabChange={setActiveTab}
      isExpanded={isExpanded}
      onToggleExpand={onToggleExpand}
      onAcademicReset={handleReset}
      disableCircuitTab={true}
      simulationContent={simulationContent}
      notesContent={
        <ReferenceNotesView
          title="Line Coding & Pulse Shaping — Reference Notes"
          subtitle="Amplitude-Level Families, NRZ vs. RZ, Manchester, Bipolar AMI, and Pulse Shaping."
          sections={LINE_CODING_REFERENCE_SECTIONS}
        />
      }
      applicationsContent={null}
    />
  );
}

/* ============================================================================
 * Selected Line Code Waveform Chart
 * ============================================================================ */
function LineCodeWaveformChart({
  codeMeta,
  segments,
  bits,
  tb,
  amp,
  manchesterReverse,
  hoveredBitIdx,
  onHoverBit,
  onFlipBit,
}) {
  const [containerRef, size] = usePlotSize(540, 270);
  const [hoverInfo, setHoverInfo] = useState(null);

  const plotW = Math.max(320, size.width);
  const plotH = Math.max(230, size.height);
  const pad = { top: 34, right: 20, bottom: 42, left: 56 };
  const innerW = plotW - pad.left - pad.right;
  const innerH = plotH - pad.top - pad.bottom;

  const N = bits.length;
  const totalT = N * tb;
  const yMax = amp * 1.28;
  const yMin = -amp * 1.28;

  const mapX = useCallback(
    (t) => pad.left + (t / Math.max(1e-6, totalT)) * innerW,
    [pad.left, totalT, innerW]
  );
  const mapY = useCallback(
    (v) => pad.top + ((yMax - v) / (yMax - yMin)) * innerH,
    [pad.top, yMax, yMin, innerH]
  );

  const yZero = mapY(0);
  const yTicks = [-amp, 0, amp];

  // Build crisp step waveform path
  const wavePath = useMemo(() => {
    if (segments.length === 0) return '';
    let d = `M ${mapX(0).toFixed(2)} ${mapY(segments[0].firstHalf).toFixed(2)}`;
    for (let i = 0; i < segments.length; i += 1) {
      const s = segments[i];
      const t0 = i * tb;
      const tMid = (i + 0.5) * tb;
      const t1 = (i + 1) * tb;
      d += ` L ${mapX(t0).toFixed(2)} ${mapY(s.firstHalf).toFixed(2)}`;
      d += ` L ${mapX(tMid).toFixed(2)} ${mapY(s.firstHalf).toFixed(2)}`;
      d += ` L ${mapX(tMid).toFixed(2)} ${mapY(s.secondHalf).toFixed(2)}`;
      d += ` L ${mapX(t1).toFixed(2)} ${mapY(s.secondHalf).toFixed(2)}`;
    }
    return d;
  }, [segments, tb, mapX, mapY]);

  const handleMouseMove = (e) => {
    const rect = e.currentTarget.getBoundingClientRect();
    if (rect.width <= 0) return;
    const svgX = ((e.clientX - rect.left) / rect.width) * plotW;
    const clampedX = Math.max(pad.left, Math.min(pad.left + innerW, svgX));
    const t = ((clampedX - pad.left) / innerW) * totalT;
    const idx = Math.min(N - 1, Math.max(0, Math.floor(t / tb)));
    const seg = segments[idx];
    const inFirstHalf = t - idx * tb < tb * 0.5;
    const level = seg ? (inFirstHalf ? seg.firstHalf : seg.secondHalf) : 0;

    // Find previous 1-bit for AMI contextual rule
    let prevOneSeg = null;
    if (codeMeta.id === 'ami' && seg?.bit === 1) {
      for (let j = idx - 1; j >= 0; j -= 1) {
        if (segments[j].bit === 1) {
          prevOneSeg = segments[j];
          break;
        }
      }
    }

    onHoverBit(idx);
    setHoverInfo({
      t,
      idx,
      level,
      rule: getLevelRuleText(codeMeta.id, seg, prevOneSeg, manchesterReverse),
    });
  };

  const labelStride = Math.max(1, Math.ceil((N * 28) / Math.max(200, innerW)));

  return (
    <ChartBox
      title={`${codeMeta.label} Waveform`}
      minHeightClass="h-[260px] sm:h-[280px]"
      headerMeta={
        hoverInfo ? (
          <span className="font-mono text-[12px] text-[#0F172A]">
            t = {fmtNum(hoverInfo.t, 3)} s · bit #{hoverInfo.idx} ({bits[hoverInfo.idx]}) · level ={' '}
            <strong style={{ color: codeMeta.color }}>{fmtNum(hoverInfo.level, 2)} V</strong>
          </span>
        ) : (
          <span className="font-sans text-[12px] text-[#475569]">
            Hover waveform for time, bit index, level &amp; rule
          </span>
        )
      }
      legend={
        hoverInfo ? (
          <span className="font-sans text-[12px] font-medium text-[#334155]">{hoverInfo.rule}</span>
        ) : (
          <div className="flex flex-wrap items-center gap-3 text-[12px]">
            <span className="inline-flex items-center gap-1.5 font-semibold text-[#0F172A]">
              <span className="w-4 h-[3px] rounded-full inline-block" style={{ backgroundColor: codeMeta.color }} />
              <span>{codeMeta.label}</span>
            </span>
            <span className="text-[#475569]">{codeMeta.family}</span>
          </div>
        )
      }
    >
      <div ref={containerRef} className="w-full h-full min-h-[210px]">
        <svg
          viewBox={`0 0 ${plotW} ${plotH}`}
          className="w-full h-full select-none cursor-crosshair"
          onMouseMove={handleMouseMove}
          onMouseLeave={() => {
            setHoverInfo(null);
            onHoverBit(null);
          }}
          onClick={() => hoverInfo && onFlipBit(hoverInfo.idx)}
        >
          {/* Y ticks (+A, 0, -A) */}
          {yTicks.map((yv) => {
            const y = mapY(yv);
            return (
              <g key={`yt-${yv}`}>
                <line x1={pad.left} y1={y} x2={pad.left + innerW} y2={y} stroke="#E2E8F0" strokeWidth={1} />
                <text x={pad.left - 8} y={y + 4} textAnchor="end" fontSize={12} fill="#475569" className="font-mono">
                  {yv === 0 ? '0' : `${yv > 0 ? '+' : '−'}${fmtTrim(Math.abs(yv), 1)}`}
                </text>
              </g>
            );
          })}

          {/* Bit boundaries + hovered highlight + bit values & AMI/Manchester annotations */}
          {segments.map((seg, i) => {
            const x1 = mapX(i * tb);
            const x2 = mapX((i + 1) * tb);
            const xMid = (x1 + x2) / 2;
            const isHi = hoveredBitIdx === i;
            return (
              <g key={`bit-${i}`}>
                {isHi && (
                  <rect
                    x={x1}
                    y={pad.top}
                    width={x2 - x1}
                    height={innerH}
                    fill="rgba(245, 158, 11, 0.16)"
                  />
                )}
                {seg.amiCorrupted && (
                  <rect
                    x={x1}
                    y={pad.top}
                    width={x2 - x1}
                    height={innerH}
                    fill="rgba(220, 38, 38, 0.12)"
                  />
                )}
                <line
                  x1={x1}
                  y1={pad.top}
                  x2={x1}
                  y2={pad.top + innerH}
                  stroke="#CBD5E1"
                  strokeWidth={1}
                  strokeDasharray="3 3"
                />
                {i % labelStride === 0 && (
                  <text
                    x={xMid}
                    y={pad.top - 10}
                    textAnchor="middle"
                    fontSize={12}
                    fontWeight={700}
                    fill={seg.amiCorrupted ? '#DC2626' : '#0F172A'}
                    className="font-mono"
                  >
                    {seg.bit}
                    {codeMeta.id === 'ami' && seg.bit === 1 ? `(${seg.amiTag}${seg.amiCorrupted ? '!' : ''})` : ''}
                    {codeMeta.id === 'manchester' ? ` ${seg.manchesterDir}` : ''}
                  </text>
                )}
                {i % labelStride === 0 && (
                  <text
                    x={x1}
                    y={pad.top + innerH + 16}
                    textAnchor="middle"
                    fontSize={12}
                    fill="#475569"
                    className="font-mono"
                  >
                    {fmtTrim(i * tb, 2)}
                  </text>
                )}
              </g>
            );
          })}
          {/* Final right boundary */}
          <line
            x1={mapX(totalT)}
            y1={pad.top}
            x2={mapX(totalT)}
            y2={pad.top + innerH}
            stroke="#CBD5E1"
            strokeWidth={1}
          />
          <text
            x={mapX(totalT)}
            y={pad.top + innerH + 16}
            textAnchor="middle"
            fontSize={12}
            fill="#475569"
            className="font-mono"
          >
            {fmtTrim(totalT, 2)}
          </text>

          {/* Zero axis */}
          <line x1={pad.left} y1={yZero} x2={pad.left + innerW} y2={yZero} stroke="#64748B" strokeWidth={1.25} />
          <line x1={pad.left} y1={pad.top} x2={pad.left} y2={pad.top + innerH} stroke="#94A3B8" strokeWidth={1} />

          {/* Signal Curve */}
          <path d={wavePath} fill="none" stroke={codeMeta.color} strokeWidth={2.6} strokeLinejoin="miter" />

          {hoverInfo && (
            <line
              x1={mapX(hoverInfo.t)}
              y1={pad.top}
              x2={mapX(hoverInfo.t)}
              y2={pad.top + innerH}
              stroke="#0F172A"
              strokeOpacity={0.45}
              strokeWidth={1.2}
              strokeDasharray="4 3"
            />
          )}

          {/* Axis Labels (>= 12px) */}
          <text
            x={pad.left + innerW}
            y={plotH - 4}
            textAnchor="end"
            fontSize={12}
            fontWeight={600}
            fill="#334155"
            className="font-sans"
          >
            Time t (s)
          </text>
          <text
            x={14}
            y={pad.top + innerH / 2}
            textAnchor="middle"
            fontSize={12}
            fontWeight={600}
            fill="#334155"
            transform={`rotate(-90, 14, ${pad.top + innerH / 2})`}
            className="font-sans"
          >
            Amplitude (V)
          </text>
        </svg>
      </div>
    </ChartBox>
  );
}

/* ============================================================================
 * Compact Stacked Row Plot for "Show All Codes"
 * ============================================================================ */
function StackedCodeMiniPlot({
  codeMeta,
  segments,
  bits,
  tb,
  amp,
  hoveredBitIdx,
  onHoverBit,
  onFlipBit,
}) {
  const [containerRef, size] = usePlotSize(680, 118);
  const plotW = Math.max(360, size.width);
  const plotH = Math.max(106, size.height);
  const pad = { top: 20, right: 16, bottom: 18, left: 52 };
  const innerW = plotW - pad.left - pad.right;
  const innerH = plotH - pad.top - pad.bottom;

  const N = bits.length;
  const totalT = N * tb;
  const yMax = amp * 1.2;
  const yMin = -amp * 1.2;

  const mapX = (t) => pad.left + (t / Math.max(1e-6, totalT)) * innerW;
  const mapY = (v) => pad.top + ((yMax - v) / (yMax - yMin)) * innerH;
  const yZero = mapY(0);

  let wavePath = '';
  if (segments.length > 0) {
    wavePath = `M ${mapX(0).toFixed(2)} ${mapY(segments[0].firstHalf).toFixed(2)}`;
    for (let i = 0; i < segments.length; i += 1) {
      const s = segments[i];
      wavePath += ` L ${mapX((i + 0.5) * tb).toFixed(2)} ${mapY(s.firstHalf).toFixed(2)}`;
      wavePath += ` L ${mapX((i + 0.5) * tb).toFixed(2)} ${mapY(s.secondHalf).toFixed(2)}`;
      wavePath += ` L ${mapX((i + 1) * tb).toFixed(2)} ${mapY(s.secondHalf).toFixed(2)}`;
    }
  }

  return (
    <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-2.5 space-y-1">
      <div className="flex items-center justify-between gap-2 px-1">
        <span className="inline-flex items-center gap-2 font-title text-[13px] font-bold text-[#0F172A]">
          <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: codeMeta.color }} />
          <span>{codeMeta.label}</span>
        </span>
        <span className="font-sans text-[12px] text-[#475569]">{codeMeta.family}</span>
      </div>
      <div ref={containerRef} className="w-full h-[110px]">
        <svg
          viewBox={`0 0 ${plotW} ${plotH}`}
          className="w-full h-full select-none cursor-pointer"
          onMouseMove={(e) => {
            const rect = e.currentTarget.getBoundingClientRect();
            const svgX = ((e.clientX - rect.left) / rect.width) * plotW;
            const t = ((Math.max(pad.left, Math.min(pad.left + innerW, svgX)) - pad.left) / innerW) * totalT;
            onHoverBit(Math.min(N - 1, Math.max(0, Math.floor(t / tb))));
          }}
          onMouseLeave={() => onHoverBit(null)}
          onClick={() => hoveredBitIdx !== null && onFlipBit(hoveredBitIdx)}
        >
          <line x1={pad.left} y1={yZero} x2={pad.left + innerW} y2={yZero} stroke="#94A3B8" strokeWidth={1} />
          <text x={pad.left - 6} y={mapY(amp) + 4} textAnchor="end" fontSize={12} fill="#475569" className="font-mono">
            +{fmtTrim(amp, 1)}
          </text>
          <text x={pad.left - 6} y={mapY(-amp) + 4} textAnchor="end" fontSize={12} fill="#475569" className="font-mono">
            −{fmtTrim(amp, 1)}
          </text>
          {segments.map((seg, i) => {
            const x1 = mapX(i * tb);
            const x2 = mapX((i + 1) * tb);
            return (
              <g key={i}>
                {hoveredBitIdx === i && (
                  <rect x={x1} y={pad.top} width={x2 - x1} height={innerH} fill="rgba(245, 158, 11, 0.18)" />
                )}
                <line x1={x1} y1={pad.top} x2={x1} y2={pad.top + innerH} stroke="#CBD5E1" strokeWidth={1} strokeDasharray="2 2" />
                <text x={(x1 + x2) / 2} y={14} textAnchor="middle" fontSize={12} fontWeight={700} fill="#334155" className="font-mono">
                  {seg.bit}
                  {codeMeta.id === 'ami' && seg.bit === 1 ? seg.amiTag : ''}
                </text>
              </g>
            );
          })}
          <path d={wavePath} fill="none" stroke={codeMeta.color} strokeWidth={2.2} />
        </svg>
      </div>
    </div>
  );
}

/* ============================================================================
 * Estimated Power Spectrum Chart (Computed from Simulated Random Bits)
 * ============================================================================ */
function EstimatedSpectrumChart({
  selectedCode,
  overlayCode,
  estimatedSpectra,
  psdBits,
  psdAverages,
  bw90,
  overlayBw90,
}) {
  const [containerRef, size] = usePlotSize(540, 270);
  const [hoverF, setHoverF] = useState(null);

  const plotW = Math.max(320, size.width);
  const plotH = Math.max(230, size.height);
  const pad = { top: 26, right: 20, bottom: 42, left: 56 };
  const innerW = plotW - pad.left - pad.right;
  const innerH = plotH - pad.top - pad.bottom;

  const fb = estimatedSpectra.fb;
  const fMaxPlot = 3.0 * fb; // plot [0, 3 * fb]

  const selMeta = CODE_BY_ID[selectedCode];
  const ovMeta = overlayCode ? CODE_BY_ID[overlayCode] : null;
  const selArr = estimatedSpectra.psdByCode[selectedCode];
  const ovArr = overlayCode ? estimatedSpectra.psdByCode[overlayCode] : null;

  const { yMax, selPath, ovPath } = useMemo(() => {
    const freqs = estimatedSpectra.freqs;
    let peak = 1e-6;
    const ptsSel = [];
    const ptsOv = [];
    for (let k = 0; k < freqs.length; k += 1) {
      if (freqs[k] > fMaxPlot + 1e-9) break;
      const v1 = selArr[k];
      if (v1 > peak) peak = v1;
      ptsSel.push({ f: freqs[k], v: v1 });
      if (ovArr) {
        const v2 = ovArr[k];
        if (v2 > peak) peak = v2;
        ptsOv.push({ f: freqs[k], v: v2 });
      }
    }
    const topY = peak * 1.15;
    const mx = (f) => pad.left + (f / fMaxPlot) * innerW;
    const my = (v) => pad.top + ((topY - v) / topY) * innerH;

    const p1 = ptsSel
      .map((pt, i) => `${i === 0 ? 'M' : 'L'} ${mx(pt.f).toFixed(2)} ${my(pt.v).toFixed(2)}`)
      .join(' ');
    const p2 = ptsOv
      .map((pt, i) => `${i === 0 ? 'M' : 'L'} ${mx(pt.f).toFixed(2)} ${my(pt.v).toFixed(2)}`)
      .join(' ');
    return { yMax: topY, selPath: p1, ovPath: p2 };
  }, [estimatedSpectra.freqs, fMaxPlot, selArr, ovArr, pad.left, pad.top, innerW, innerH]);

  const mapX = useCallback((f) => pad.left + (f / fMaxPlot) * innerW, [pad.left, fMaxPlot, innerW]);
  const mapY = useCallback((v) => pad.top + ((yMax - v) / yMax) * innerH, [pad.top, yMax, innerH]);
  const yTicks = useMemo(() => generateTicks(0, yMax, 4), [yMax]);

  const hoverBinIdx = hoverF !== null ? Math.min(estimatedSpectra.numBins - 1, Math.round(hoverF / estimatedSpectra.df)) : null;

  return (
    <ChartBox
      title="Estimated Power Spectrum (Simulated Random Bits)"
      minHeightClass="h-[260px] sm:h-[280px]"
      headerMeta={
        hoverBinIdx !== null ? (
          <span className="font-mono text-[12px] text-[#0F172A]">
            f = {fmtNum(estimatedSpectra.freqs[hoverBinIdx], 2)} Hz · PSD ={' '}
            <strong style={{ color: selMeta.color }}>{fmtNum(selArr[hoverBinIdx], 3)}</strong>
          </span>
        ) : (
          <span className="font-sans text-[12px] text-[#475569]">
            {psdBits} bits × {psdAverages} avg
          </span>
        )
      }
      legend={
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[12px]">
          <span className="inline-flex items-center gap-1.5 font-semibold text-[#0F172A]">
            <span className="w-4 h-[3px] rounded-full inline-block" style={{ backgroundColor: selMeta.color }} />
            <span>
              {selMeta.label} (B₉₀%={fmtNum(bw90, 2)} Hz)
            </span>
          </span>
          {ovMeta && (
            <span className="inline-flex items-center gap-1.5 font-semibold text-[#0F172A]">
              <span
                className="w-4 h-0 border-t-2 border-dashed inline-block"
                style={{ borderColor: ovMeta.color }}
              />
              <span>
                {ovMeta.label} (B₉₀%={fmtNum(overlayBw90, 2)} Hz)
              </span>
            </span>
          )}
        </div>
      }
    >
      <div ref={containerRef} className="w-full h-full min-h-[210px]">
        <svg
          viewBox={`0 0 ${plotW} ${plotH}`}
          className="w-full h-full select-none cursor-crosshair"
          onMouseMove={(e) => {
            const rect = e.currentTarget.getBoundingClientRect();
            const svgX = ((e.clientX - rect.left) / rect.width) * plotW;
            const f = ((Math.max(pad.left, Math.min(pad.left + innerW, svgX)) - pad.left) / innerW) * fMaxPlot;
            setHoverF(f);
          }}
          onMouseLeave={() => setHoverF(null)}
        >
          {yTicks.map((yv) => (
            <g key={`yt-${yv}`}>
              <line x1={pad.left} y1={mapY(yv)} x2={pad.left + innerW} y2={mapY(yv)} stroke="#E2E8F0" strokeWidth={1} />
              <text x={pad.left - 8} y={mapY(yv) + 4} textAnchor="end" fontSize={12} fill="#475569" className="font-mono">
                {fmtTrim(yv, 2)}
              </text>
            </g>
          ))}

          {/* Bit-rate markers fb, 2fb, 3fb */}
          {[0, fb, 2 * fb, 3 * fb].map((fv, idx) => (
            <g key={`fmark-${idx}`}>
              <line x1={mapX(fv)} y1={pad.top} x2={mapX(fv)} y2={pad.top + innerH} stroke="#CBD5E1" strokeWidth={1} strokeDasharray="3 3" />
              <text x={mapX(fv)} y={pad.top + innerH + 16} textAnchor="middle" fontSize={12} fill="#334155" className="font-mono">
                {idx === 0 ? '0' : `${fmtTrim(fv, 2)} (${idx}fb)`}
              </text>
            </g>
          ))}

          <line x1={pad.left} y1={pad.top + innerH} x2={pad.left + innerW} y2={pad.top + innerH} stroke="#64748B" strokeWidth={1.25} />
          <line x1={pad.left} y1={pad.top} x2={pad.left} y2={pad.top + innerH} stroke="#94A3B8" strokeWidth={1} />

          {ovPath && (
            <path d={ovPath} fill="none" stroke={ovMeta.color} strokeWidth={2.2} strokeDasharray="5 3" />
          )}
          <path d={selPath} fill="none" stroke={selMeta.color} strokeWidth={2.6} />

          {hoverBinIdx !== null && (
            <line
              x1={mapX(estimatedSpectra.freqs[hoverBinIdx])}
              y1={pad.top}
              x2={mapX(estimatedSpectra.freqs[hoverBinIdx])}
              y2={pad.top + innerH}
              stroke="#0F172A"
              strokeOpacity={0.45}
              strokeWidth={1.2}
              strokeDasharray="4 3"
            />
          )}

          <text x={pad.left + innerW} y={plotH - 4} textAnchor="end" fontSize={12} fontWeight={600} fill="#334155" className="font-sans">
            Frequency f (Hz)
          </text>
          <text
            x={14}
            y={pad.top + innerH / 2}
            textAnchor="middle"
            fontSize={12}
            fontWeight={600}
            fill="#334155"
            transform={`rotate(-90, 14, ${pad.top + innerH / 2})`}
            className="font-sans"
          >
            Estimated PSD
          </text>
        </svg>
      </div>
    </ChartBox>
  );
}

/* ============================================================================
 * Pulse Shaping Time Plot g(t)
 * ============================================================================ */
function PulseTimePlot({ shape, T, alpha }) {
  const [containerRef, size] = usePlotSize(480, 225);
  const plotW = Math.max(300, size.width);
  const plotH = Math.max(200, size.height);
  const pad = { top: 22, right: 18, bottom: 38, left: 54 };
  const innerW = plotW - pad.left - pad.right;
  const innerH = plotH - pad.top - pad.bottom;

  const tSpan = 3 * T;
  const yMin = -0.35;
  const yMax = 1.15;
  const mapX = (t) => pad.left + ((t + tSpan) / (2 * tSpan)) * innerW;
  const mapY = (v) => pad.top + ((yMax - v) / (yMax - yMin)) * innerH;
  const yZero = mapY(0);

  const pathD = useMemo(() => {
    const steps = 260;
    let d = '';
    for (let i = 0; i <= steps; i += 1) {
      const t = -tSpan + (2 * tSpan * i) / steps;
      const g = evalPulseTime(t, shape, T, alpha);
      d += `${i === 0 ? 'M' : 'L'} ${mapX(t).toFixed(2)} ${mapY(g).toFixed(2)} `;
    }
    return d;
  }, [shape, T, alpha, tSpan, innerW, innerH]);

  return (
    <ChartBox
      title={shape === 'rect' ? 'Pulse g_rect(t) in Time' : `Raised-Cosine Pulse g_RC(t) (α = ${fmtTrim(alpha, 2)})`}
      minHeightClass="h-[225px]"
      legend={
        <span className="font-mono text-[12px] text-[#334155]">
          Zero crossings at ±T, ±2T ({fmtTrim(T, 2)} s)
        </span>
      }
    >
      <div ref={containerRef} className="w-full h-full min-h-[180px]">
        <svg viewBox={`0 0 ${plotW} ${plotH}`} className="w-full h-full select-none">
          {[-0.2, 0, 0.5, 1.0].map((yv) => (
            <g key={yv}>
              <line x1={pad.left} y1={mapY(yv)} x2={pad.left + innerW} y2={mapY(yv)} stroke="#E2E8F0" strokeWidth={1} />
              <text x={pad.left - 6} y={mapY(yv) + 4} textAnchor="end" fontSize={12} fill="#475569" className="font-mono">
                {fmtTrim(yv, 1)}
              </text>
            </g>
          ))}
          {[-2 * T, -T, 0, T, 2 * T].map((tv, idx) => (
            <g key={idx}>
              <line x1={mapX(tv)} y1={pad.top} x2={mapX(tv)} y2={pad.top + innerH} stroke="#CBD5E1" strokeWidth={1} strokeDasharray="3 3" />
              <text x={mapX(tv)} y={pad.top + innerH + 15} textAnchor="middle" fontSize={12} fill="#334155" className="font-mono">
                {fmtTrim(tv, 2)}
              </text>
            </g>
          ))}
          <line x1={pad.left} y1={yZero} x2={pad.left + innerW} y2={yZero} stroke="#64748B" strokeWidth={1.2} />
          <path d={pathD} fill="none" stroke="#7C3AED" strokeWidth={2.5} />
          <text x={pad.left + innerW} y={plotH - 3} textAnchor="end" fontSize={12} fontWeight={600} fill="#334155" className="font-sans">
            Time t (s)
          </text>
          <text
            x={14}
            y={pad.top + innerH / 2}
            textAnchor="middle"
            fontSize={12}
            fontWeight={600}
            fill="#334155"
            transform={`rotate(-90, 14, ${pad.top + innerH / 2})`}
            className="font-sans"
          >
            Amplitude
          </text>
        </svg>
      </div>
    </ChartBox>
  );
}

/* ============================================================================
 * Pulse Shaping Spectrum Plot |G(f)|
 * ============================================================================ */
function PulseFreqPlot({ shape, T, alpha }) {
  const [containerRef, size] = usePlotSize(480, 225);
  const plotW = Math.max(300, size.width);
  const plotH = Math.max(200, size.height);
  const pad = { top: 22, right: 18, bottom: 38, left: 54 };
  const innerW = plotW - pad.left - pad.right;
  const innerH = plotH - pad.top - pad.bottom;

  const fMax = 2.5 / T;
  const yMax = T * 1.15;
  const mapX = (f) => pad.left + ((f + fMax) / (2 * fMax)) * innerW;
  const mapY = (v) => pad.top + ((yMax - v) / yMax) * innerH;
  const baseLineY = mapY(0);

  const pathD = useMemo(() => {
    const steps = 280;
    let d = '';
    for (let i = 0; i <= steps; i += 1) {
      const f = -fMax + (2 * fMax * i) / steps;
      const g = evalPulseSpectrumMag(f, shape, T, alpha);
      d += `${i === 0 ? 'M' : 'L'} ${mapX(f).toFixed(2)} ${mapY(g).toFixed(2)} `;
    }
    return d;
  }, [shape, T, alpha, fMax, innerW, innerH]);

  const rcCutoff = (1 + alpha) / (2 * T);
  const rectNull = 1 / T;

  return (
    <ChartBox
      title={shape === 'rect' ? 'Spectrum |G_rect(f)| = T|sinc(fT)|' : 'Spectrum |G_RC(f)|'}
      minHeightClass="h-[225px]"
      legend={
        <span className="font-mono text-[12px] font-semibold text-[#0284C7]">
          {shape === 'rect'
            ? `First null at ±1/T = ±${fmtNum(rectNull, 3)} Hz`
            : `Cutoff (1+α)/(2T) = ±${fmtNum(rcCutoff, 3)} Hz`}
        </span>
      }
    >
      <div ref={containerRef} className="w-full h-full min-h-[180px]">
        <svg viewBox={`0 0 ${plotW} ${plotH}`} className="w-full h-full select-none">
          {[0, T / 2, T].map((yv, idx) => (
            <g key={idx}>
              <line x1={pad.left} y1={mapY(yv)} x2={pad.left + innerW} y2={mapY(yv)} stroke="#E2E8F0" strokeWidth={1} />
              <text x={pad.left - 6} y={mapY(yv) + 4} textAnchor="end" fontSize={12} fill="#475569" className="font-mono">
                {fmtTrim(yv, 2)}
              </text>
            </g>
          ))}

          {/* Cutoff or First Null dashed lines */}
          {(shape === 'rect' ? [-rectNull, rectNull] : [-rcCutoff, rcCutoff]).map((fv, idx) => (
            <g key={`mark-${idx}`}>
              <line
                x1={mapX(fv)}
                y1={pad.top}
                x2={mapX(fv)}
                y2={baseLineY}
                stroke="#EA580C"
                strokeWidth={1.6}
                strokeDasharray="5 3"
              />
              <text
                x={mapX(fv)}
                y={pad.top + 12}
                textAnchor="middle"
                fontSize={12}
                fontWeight={700}
                fill="#C2410C"
                className="font-mono"
              >
                {shape === 'rect' ? (fv < 0 ? '-1/T' : '1/T') : fv < 0 ? '-fc' : 'fc'}
              </text>
            </g>
          ))}

          <line x1={pad.left} y1={baseLineY} x2={pad.left + innerW} y2={baseLineY} stroke="#64748B" strokeWidth={1.2} />
          <line x1={mapX(0)} y1={pad.top} x2={mapX(0)} y2={baseLineY} stroke="#CBD5E1" strokeWidth={1} />

          <path d={pathD} fill="none" stroke="#0284C7" strokeWidth={2.5} />

          <text x={pad.left + innerW} y={plotH - 3} textAnchor="end" fontSize={12} fontWeight={600} fill="#334155" className="font-sans">
            Frequency f (Hz)
          </text>
          <text
            x={14}
            y={pad.top + innerH / 2}
            textAnchor="middle"
            fontSize={12}
            fontWeight={600}
            fill="#334155"
            transform={`rotate(-90, 14, ${pad.top + innerH / 2})`}
            className="font-sans"
          >
            Relative Magnitude
          </text>
        </svg>
      </div>
    </ChartBox>
  );
}

/* ============================================================================
 * Shaped Baseband Signal Plot x_BB(t) = Σ a_k g(t - kT)
 * ============================================================================ */
function ShapedBasebandPlot({ bits, amp, shape, T, alpha, hoveredBitIdx }) {
  const [containerRef, size] = usePlotSize(760, 225);
  const plotW = Math.max(340, size.width);
  const plotH = Math.max(200, size.height);
  const pad = { top: 26, right: 20, bottom: 40, left: 56 };
  const innerW = plotW - pad.left - pad.right;
  const innerH = plotH - pad.top - pad.bottom;

  const N = bits.length;
  const tMin = -T;
  const tMax = N * T;
  const ak = useMemo(() => bits.map((b) => (b === 1 ? amp : -amp)), [bits, amp]);

  const { samples, yMin, yMax } = useMemo(() => {
    const steps = 320;
    const pts = [];
    let lo = -amp * 1.2;
    let hi = amp * 1.2;
    for (let i = 0; i <= steps; i += 1) {
      const t = tMin + ((tMax - tMin) * i) / steps;
      let val = 0;
      for (let k = 0; k < N; k += 1) {
        val += ak[k] * evalPulseTime(t - k * T, shape, T, alpha);
      }
      if (val < lo) lo = val;
      if (val > hi) hi = val;
      pts.push({ t, val });
    }
    return { samples: pts, yMin: lo * 1.08, yMax: hi * 1.08 };
  }, [tMin, tMax, N, ak, T, shape, alpha, amp]);

  const mapX = (t) => pad.left + ((t - tMin) / (tMax - tMin)) * innerW;
  const mapY = (v) => pad.top + ((yMax - v) / (yMax - yMin)) * innerH;
  const yZero = mapY(0);
  const pathD = samples
    .map((p, i) => `${i === 0 ? 'M' : 'L'} ${mapX(p.t).toFixed(2)} ${mapY(p.val).toFixed(2)}`)
    .join(' ');

  return (
    <ChartBox
      title="Shaped Baseband Signal: x_BB(t) = Σ a_k · g(t − kT)"
      minHeightClass="h-[225px]"
      legend={
        <span className="font-sans text-[12px] text-[#334155]">
          Dots mark polar symbol levels a<sub>k</sub> ∈ {'{'}−A, +A{'}'} at sample instants kT
        </span>
      }
    >
      <div ref={containerRef} className="w-full h-full min-h-[180px]">
        <svg viewBox={`0 0 ${plotW} ${plotH}`} className="w-full h-full select-none">
          <line x1={pad.left} y1={yZero} x2={pad.left + innerW} y2={yZero} stroke="#64748B" strokeWidth={1.2} />
          {[-amp, 0, amp].map((yv, idx) => (
            <g key={idx}>
              <line x1={pad.left} y1={mapY(yv)} x2={pad.left + innerW} y2={mapY(yv)} stroke="#E2E8F0" strokeWidth={1} />
              <text x={pad.left - 6} y={mapY(yv) + 4} textAnchor="end" fontSize={12} fill="#475569" className="font-mono">
                {fmtTrim(yv, 1)}
              </text>
            </g>
          ))}

          {ak.map((a, k) => {
            const x = mapX(k * T);
            const y = mapY(a);
            const isHi = hoveredBitIdx === k;
            return (
              <g key={k}>
                <line x1={x} y1={pad.top} x2={x} y2={pad.top + innerH} stroke={isHi ? '#D97706' : '#CBD5E1'} strokeWidth={isHi ? 1.5 : 1} strokeDasharray="3 3" />
                <circle cx={x} cy={y} r={isHi ? 5 : 3.8} fill="#7C3AED" stroke="#FFFFFF" strokeWidth={1.2} />
                <text x={x} y={pad.top + innerH + 15} textAnchor="middle" fontSize={12} fill="#334155" className="font-mono">
                  {k === 0 ? '0' : `${k}T`}
                </text>
              </g>
            );
          })}

          <path d={pathD} fill="none" stroke="#0284C7" strokeWidth={2.4} />

          <text x={pad.left + innerW} y={plotH - 3} textAnchor="end" fontSize={12} fontWeight={600} fill="#334155" className="font-sans">
            Time t (s)
          </text>
          <text
            x={14}
            y={pad.top + innerH / 2}
            textAnchor="middle"
            fontSize={12}
            fontWeight={600}
            fill="#334155"
            transform={`rotate(-90, 14, ${pad.top + innerH / 2})`}
            className="font-sans"
          >
            Amplitude (V)
          </text>
        </svg>
      </div>
    </ChartBox>
  );
}
