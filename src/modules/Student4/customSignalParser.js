/**
 * Safe Mathematical Expression Parser & Validator for Module 1.4 Custom Input Signals.
 */

export const DEFAULT_CUSTOM_EXPR = 'exp(-0.6*t)*u(t)';

export const CUSTOM_SIGNAL_EXAMPLES = [
  { id: 'damped_exp', label: 'Damped Exponential: exp(-0.6*t)*u(t)', expr: 'exp(-0.6*t)*u(t)' },
  { id: 'tri_pulse', label: 'Triangle Pulse: tri((t-2)/2)', expr: 'tri((t-2)/2)' },
  { id: 'rect_burst', label: 'Sine Burst: sin(2*pi*f*t)*rect((t-2)/4)', expr: 'sin(2*pi*f*t)*rect((t-2)/4)' },
  { id: 'sinc_pulse', label: 'Sinc Pulse: sinc(t-2)', expr: 'sinc(t-2)' },
  { id: 'double_pulse', label: 'Double Pulse: rect((t-1)/1) + 0.6*rect((t-4)/1)', expr: 'rect((t-1)/1) + 0.6*rect((t-4)/1)' },
];

const FUNCTIONS = {
  sin: Math.sin,
  cos: Math.cos,
  tan: Math.tan,
  asin: Math.asin,
  acos: Math.acos,
  atan: Math.atan,
  atan2: Math.atan2,
  sinh: Math.sinh,
  cosh: Math.cosh,
  tanh: Math.tanh,
  abs: Math.abs,
  sqrt: (x) => (x >= 0 ? Math.sqrt(x) : NaN),
  exp: Math.exp,
  ln: (x) => (x > 0 ? Math.log(x) : NaN),
  log: (x) => (x > 0 ? Math.log10(x) : NaN),
  log10: (x) => (x > 0 ? Math.log10(x) : NaN),
  log2: (x) => (x > 0 ? Math.log2(x) : NaN),
  floor: Math.floor,
  ceil: Math.ceil,
  round: Math.round,
  min: Math.min,
  max: Math.max,
  pow: Math.pow,
  mod: (a, b) => (b === 0 ? 0 : ((a % b) + b) % b),
  clamp: (x, lo, hi) => Math.min(hi, Math.max(lo, x)),
  sgn: (x) => (x > 0 ? 1 : x < 0 ? -1 : 0),
  sign: (x) => (x > 0 ? 1 : x < 0 ? -1 : 0),
  step: (x) => (x >= 0 ? 1 : 0),
  u: (x) => (x >= 0 ? 1 : 0),
  rect: (x) => (Math.abs(x) <= 0.5 ? 1 : 0),
  tri: (x) => (Math.abs(x) <= 1 ? 1 - Math.abs(x) : 0),
  sinc: (x) => {
    if (Math.abs(x) < 1e-9) return 1;
    const px = Math.PI * x;
    return Math.sin(px) / px;
  },
  square: (x) => (Math.cos(x) >= 0 ? 1 : -1),
  sq: (x) => (Math.cos(x) >= 0 ? 1 : -1),
  saw: (x) => {
    const phase = (((x / (2 * Math.PI)) % 1) + 1) % 1;
    return 2 * phase - 1;
  },
  sawtooth: (x) => {
    const phase = (((x / (2 * Math.PI)) % 1) + 1) % 1;
    return 2 * phase - 1;
  },
  triangle: (x) => {
    const normPhase = (((x / (2 * Math.PI) + 0.5) % 1) + 1) % 1;
    return 1 - 4 * Math.abs(normPhase - 0.5);
  },
  frac: (x) => ((x % 1) + 1) % 1,
};

const CONSTANTS = {
  pi: Math.PI,
  π: Math.PI,
  e: Math.E,
  tau: 2 * Math.PI,
};

function isFunctionCallLookahead(identName, nextToken) {
  return (
    nextToken &&
    nextToken.type === '(' &&
    Object.prototype.hasOwnProperty.call(FUNCTIONS, identName.toLowerCase())
  );
}

function tokenize(input) {
  const rawTokens = [];
  let i = 0;
  const len = input.length;

  while (i < len) {
    const ch = input[i];

    if (/\s/.test(ch)) {
      i++;
      continue;
    }

    if (/[0-9.]/.test(ch)) {
      let numStr = '';
      let hasDot = false;
      while (i < len && /[0-9.]/.test(input[i])) {
        if (input[i] === '.') {
          if (hasDot) throw new Error(`Invalid number near "${input.slice(i)}"`);
          hasDot = true;
        }
        numStr += input[i++];
      }
      if (numStr === '.') throw new Error('Unexpected "." in expression');
      if (i < len && (input[i] === 'e' || input[i] === 'E')) {
        const next = input[i + 1];
        if (/[0-9+-]/.test(next || '')) {
          numStr += input[i++];
          if (input[i] === '+' || input[i] === '-') {
            numStr += input[i++];
          }
          let expDigits = '';
          while (i < len && /[0-9]/.test(input[i])) {
            expDigits += input[i++];
          }
          if (!expDigits) throw new Error('Invalid scientific notation exponent');
          numStr += expDigits;
        }
      }
      const value = Number(numStr);
      if (!Number.isFinite(value)) throw new Error(`Invalid number "${numStr}"`);
      rawTokens.push({ type: 'number', value });
      continue;
    }

    if (/[a-zA-Z_π]/.test(ch)) {
      let ident = '';
      while (i < len && /[a-zA-Z0-9_π]/.test(input[i])) {
        ident += input[i++];
      }
      rawTokens.push({ type: 'ident', value: ident });
      continue;
    }

    if (ch === '+' || ch === '-' || ch === '*' || ch === '/' || ch === '^' || ch === '%') {
      rawTokens.push({ type: 'op', value: ch });
      i++;
      continue;
    }

    if (ch === '(' || ch === ')' || ch === ',') {
      rawTokens.push({ type: ch, value: ch });
      i++;
      continue;
    }

    throw new Error(`Unsupported character "${ch}"`);
  }

  const tokens = [];
  for (let idx = 0; idx < rawTokens.length; idx++) {
    const prev = tokens[tokens.length - 1];
    const curr = rawTokens[idx];

    if (prev) {
      const prevIsValue =
        prev.type === 'number' ||
        prev.type === ')' ||
        (prev.type === 'ident' && !isFunctionCallLookahead(prev.value, rawTokens[idx]));
      const currStartsValue =
        curr.type === 'number' || curr.type === '(' || curr.type === 'ident';

      const prevIsFuncBeforeParen =
        prev.type === 'ident' &&
        curr.type === '(' &&
        Object.prototype.hasOwnProperty.call(FUNCTIONS, prev.value.toLowerCase());

      if (prevIsValue && currStartsValue && !prevIsFuncBeforeParen) {
        tokens.push({ type: 'op', value: '*' });
      }
    }
    tokens.push(curr);
  }

  return tokens;
}

/**
 * Compile and validate a continuous-time mathematical expression x(t).
 */
export function compileConvolutionExpression(exprString) {
  const trimmed = (exprString || '').trim();
  if (!trimmed) {
    return {
      ok: false,
      error: 'Enter an expression in terms of t (e.g. exp(-0.6*t)*u(t)).',
      usesAmplitude: false,
      usesFrequency: false,
      evaluate: null,
    };
  }

  try {
    const tokens = tokenize(trimmed);
    let pos = 0;
    let usesAmplitude = false;
    let usesFrequency = false;

    const peek = () => tokens[pos];
    const consume = () => tokens[pos++];

    function parseExpression() {
      let left = parseTerm();
      while (peek() && peek().type === 'op' && (peek().value === '+' || peek().value === '-')) {
        const op = consume().value;
        const right = parseTerm();
        const l = left;
        const r = right;
        left = op === '+' ? (s) => l(s) + r(s) : (s) => l(s) - r(s);
      }
      return left;
    }

    function parseTerm() {
      let left = parseUnary();
      while (
        peek() &&
        peek().type === 'op' &&
        (peek().value === '*' || peek().value === '/' || peek().value === '%')
      ) {
        const op = consume().value;
        const right = parseUnary();
        const l = left;
        const r = right;
        if (op === '*') {
          left = (s) => l(s) * r(s);
        } else if (op === '/') {
          left = (s) => {
            const denom = r(s);
            return Math.abs(denom) < 1e-12 ? 0 : l(s) / denom;
          };
        } else {
          left = (s) => {
            const denom = r(s);
            return Math.abs(denom) < 1e-12 ? 0 : ((l(s) % denom) + denom) % denom;
          };
        }
      }
      return left;
    }

    function parseUnary() {
      if (peek() && peek().type === 'op' && (peek().value === '+' || peek().value === '-')) {
        const op = consume().value;
        const operand = parseUnary();
        return op === '-' ? (s) => -operand(s) : operand;
      }
      return parsePower();
    }

    function parsePower() {
      const base = parsePrimary();
      if (peek() && peek().type === 'op' && peek().value === '^') {
        consume();
        const exponent = parseUnary();
        return (s) => Math.pow(base(s), exponent(s));
      }
      return base;
    }

    function parsePrimary() {
      const tok = peek();
      if (!tok) {
        throw new Error('Unexpected end of expression.');
      }

      if (tok.type === 'number') {
        consume();
        const v = tok.value;
        return () => v;
      }

      if (tok.type === '(') {
        consume();
        const inner = parseExpression();
        if (!peek() || peek().type !== ')') {
          throw new Error('Missing closing parenthesis ")".');
        }
        consume();
        return inner;
      }

      if (tok.type === 'ident') {
        consume();
        const rawName = tok.value;
        const lowerName = rawName.toLowerCase();

        if (peek() && peek().type === '(') {
          if (lowerName === 'delta' || lowerName === 'dirac' || lowerName === 'imp') {
            throw new Error('Use the "Impulse" preset for Dirac δ(t), or use u(t), rect(t), tri(t).');
          }
          const fn = FUNCTIONS[lowerName];
          if (!fn) {
            throw new Error(`Unsupported function "${rawName}". Try sin, cos, exp, u, rect, tri, sinc.`);
          }
          consume();
          const args = [];
          if (!peek() || peek().type !== ')') {
            args.push(parseExpression());
            while (peek() && peek().type === ',') {
              consume();
              args.push(parseExpression());
            }
          }
          if (!peek() || peek().type !== ')') {
            throw new Error(`Missing ")" after ${rawName}(...).`);
          }
          consume();
          if (args.length === 0) {
            throw new Error(`Function "${rawName}" requires at least 1 argument.`);
          }
          if (args.length === 1) {
            const a0 = args[0];
            return (s) => fn(a0(s));
          }
          if (args.length === 2) {
            const a0 = args[0];
            const a1 = args[1];
            return (s) => fn(a0(s), a1(s));
          }
          return (s) => fn(...args.map((a) => a(s)));
        }

        if (Object.prototype.hasOwnProperty.call(CONSTANTS, lowerName)) {
          const c = CONSTANTS[lowerName];
          return () => c;
        }

        if (lowerName === 't') return (s) => s.t;
        if (lowerName === 'f' || lowerName === 'fm' || lowerName === 'f0') {
          usesFrequency = true;
          return (s) => (s.f !== undefined ? s.f : 0.25);
        }
        if (lowerName === 'w' || lowerName === 'omega') {
          usesFrequency = true;
          return (s) => 2 * Math.PI * (s.f !== undefined ? s.f : 0.25);
        }
        if (rawName === 'A' || lowerName === 'am' || lowerName === 'a') {
          usesAmplitude = true;
          return (s) => (s.A !== undefined ? s.A : 1);
        }
        if (rawName === 'W') {
          return (s) => (s.W !== undefined ? s.W : 3);
        }

        throw new Error(`Unsupported variable "${rawName}". Allowed variables: t, f, A, W, pi, e.`);
      }

      throw new Error(`Unexpected token "${tok.value}".`);
    }

    const astFn = parseExpression();
    if (pos < tokens.length) {
      throw new Error(`Unexpected token "${tokens[pos].value}".`);
    }

    const safeEvaluate = (scope) => {
      const val = astFn(scope);
      if (!Number.isFinite(val)) return 0;
      return Math.max(-50, Math.min(50, val));
    };

    // Smoke test across negative, zero, and positive times
    for (const testT of [-1, 0, 1.5, 4]) {
      const v = astFn({ t: testT, f: 0.25, A: 1.5, W: 3.0 });
      if (typeof v !== 'number') {
        throw new Error('Expression must evaluate to a real number.');
      }
    }

    return {
      ok: true,
      error: null,
      usesAmplitude,
      usesFrequency,
      evaluate: safeEvaluate,
    };
  } catch (err) {
    return {
      ok: false,
      error: err?.message || 'Invalid mathematical expression.',
      usesAmplitude: false,
      usesFrequency: false,
      evaluate: null,
    };
  }
}
