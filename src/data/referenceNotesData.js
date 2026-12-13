/**
 * Structured Reference Notes for all 10 Signals & Systems Topics.
 * Uses $...$ inline KaTeX syntax parsed cleanly by ReferenceNotesView.
 */
export const REFERENCE_NOTES_BY_TOPIC = {
  '1.1': {
    title: 'Fourier Series Theoretical Reference',
    subtitle: 'Definitions, trigonometric/polar/exponential forms, symmetry rules, and Parseval theorem.',
    sections: [
      {
        id: 'fs-def',
        title: 'Fourier Series Definition & Periodicity',
        summary: 'Representing any periodic signal as a weighted sum of harmonically related sinusoids.',
        paragraphs: [
          'A continuous-time signal $x(t)$ is periodic with fundamental period $T_0 > 0$ and fundamental frequency $f_0 = 1/T_0$ ($\\omega_0 = 2\\pi f_0$) if $x(t + T_0) = x(t)$ for all $t \\in \\mathbb{R}$.',
          'Under the Dirichlet conditions (absolutely integrable over one period with finite extrema and jump discontinuities), the series converges everywhere except at jumps, where it converges to the midpoint.',
        ],
        equations: [
          {
            label: 'Trigonometric Fourier Series',
            tex: 'x(t) = a_0 + \\sum_{n=1}^{\\infty} \\big[a_n \\cos(2\\pi n f_0 t) + b_n \\sin(2\\pi n f_0 t)\\big]',
          },
        ],
      },
      {
        id: 'fs-forms',
        title: 'Mathematical Representations (Trigonometric, Polar, Complex)',
        summary: 'Converting between quadrature coefficients (aₙ, bₙ), discrete spectrum cₙ, and Xₙ.',
        paragraphs: [
          'Combining cosine and sine terms at each harmonic $n f_0$ yields a compact magnitude-phase form whose amplitude $c_n$ forms the discrete magnitude spectrum.',
        ],
        equations: [
          {
            label: 'Polar (Magnitude–Phase) Form',
            tex: 'x(t) = c_0 + \\sum_{n=1}^{\\infty} c_n \\cos(2\\pi n f_0 t + \\theta_n), \\quad c_n = \\sqrt{a_n^2 + b_n^2}, \\quad \\theta_n = -\\operatorname{atan2}(b_n, a_n)',
          },
          {
            label: 'Complex Exponential Form',
            tex: 'x(t) = \\sum_{n=-\\infty}^{\\infty} X_n e^{j 2\\pi n f_0 t}, \\qquad X_n = \\frac{1}{T_0}\\int_{0}^{T_0} x(t) e^{-j 2\\pi n f_0 t}\\,dt',
          },
        ],
      },
      {
        id: 'fs-coeffs',
        title: 'Analysis Integrals & Waveform Symmetry Rules',
        summary: 'Euler integrals for a₀, aₙ, bₙ and how even, odd, and half-wave symmetry simplify spectra.',
        equations: [
          {
            tex: 'a_0 = \\frac{1}{T_0}\\int_{0}^{T_0} x(t)\\,dt, \\quad a_n = \\frac{2}{T_0}\\int_{0}^{T_0} x(t)\\cos(2\\pi n f_0 t)\\,dt, \\quad b_n = \\frac{2}{T_0}\\int_{0}^{T_0} x(t)\\sin(2\\pi n f_0 t)\\,dt',
          },
        ],
        cards: [
          {
            title: 'Even Symmetry',
            text: '$x(-t) = x(t)$ sets $b_n = 0$, leaving only DC $a_0$ and cosine harmonics.',
          },
          {
            title: 'Odd Symmetry',
            text: '$x(-t) = -x(t)$ sets $a_0 = 0$ and $a_n = 0$, leaving only sine harmonics.',
          },
          {
            title: 'Half-Wave Symmetry',
            text: '$x(t - T_0/2) = -x(t)$ eliminates all even harmonics ($n = 2, 4, 6, \\dots$).',
          },
        ],
      },
      {
        id: 'fs-props',
        title: 'Parseval Power Theorem, Roll-Off & Gibbs Phenomenon',
        summary: 'Energy conservation in the spectrum, decay rates, and ringing at discontinuities.',
        equations: [
          {
            label: "Parseval's Power Identity",
            tex: 'P = \\frac{1}{T_0}\\int_0^{T_0} |x(t)|^2 dt = a_0^2 + \\frac{1}{2}\\sum_{n=1}^{\\infty} (a_n^2 + b_n^2)',
          },
        ],
        bullets: [
          'Gibbs Phenomenon: Truncating a discontinuous waveform (Square, Sawtooth) to $N$ terms leaves a persistent ~8.95% step overshoot whose width narrows as $N$ increases.',
          'Spectral Roll-off: Jump discontinuities decay as $1/n$ (-20 dB/dec), while continuous triangle waves decay as $1/n^2$ (-40 dB/dec).',
          'Time Shifting: Delaying $x(t - t_0)$ preserves spectral magnitudes $|X_n|$ and shifts phase linearly by $-2\\pi n f_0 t_0$.',
        ],
      },
      {
        id: 'fs-table',
        title: 'Standard Waveform Coefficients Quick Reference',
        summary: 'Harmonic formulas for Square, Triangle, Sawtooth, Rectifiers, and 25% Duty Pulse.',
        table: {
          headers: ['Waveform', 'DC a₀', 'Active Harmonics', 'Decay', 'Coefficient Formula'],
          rows: [
            ['Square', '0', 'Odd n only', '1 / n', '$b_n = \\frac{4A}{\\pi n}$'],
            ['Triangle', '0', 'Odd n only', '1 / n²', '$b_n = \\frac{8A}{\\pi^2 n^2}(-1)^{(n-1)/2}$'],
            ['Sawtooth', '0', 'All n ≥ 1', '1 / n', '$b_n = -\\frac{2A}{\\pi n}$'],
            ['Half-Wave Rectified', 'A / π', 'n = 1 + Even n', '1 / (n²−1)', '$a_n = -\\frac{2A}{\\pi(n^2-1)}$'],
            ['Full-Wave Rectified', '2A / π', 'Even n only', '1 / (n²−1)', '$a_n = -\\frac{4A}{\\pi(n^2-1)}$'],
            ['25% Duty Pulse', '0.25 A', 'n ≠ 4k', 'sinc(n/4)', '$c_n = \\frac{2A}{n\\pi}|\\sin(n\\pi/4)|$'],
          ],
        },
      },
    ],
  },

  '1.2': {
    title: "Euler's Formula & Rotating Phasors Reference",
    subtitle: 'Complex exponentials, unit circle geometry, phasor projections, and AC steady-state representation.',
    sections: [
      {
        id: 'euler-id',
        title: "Euler's Identity & Polar Coordinates",
        summary: 'Connecting complex exponentials directly to cosine and sine projections.',
        paragraphs: [
          "Euler's formula bridges exponential growth/rotation in the complex plane with real trigonometric oscillations. A point $z = e^{j\\theta}$ always lies on the unit circle $|z| = 1$ at angle $\\theta$ radians.",
        ],
        equations: [
          {
            label: "Euler's Formula",
            tex: 'e^{j\\theta} = \\cos(\\theta) + j\\sin(\\theta), \\qquad |e^{j\\theta}| = \\sqrt{\\cos^2\\theta + \\sin^2\\theta} = 1',
          },
          {
            label: 'Inverse Trigonometric Relations',
            tex: '\\cos(\\theta) = \\frac{e^{j\\theta} + e^{-j\\theta}}{2}, \\qquad \\sin(\\theta) = \\frac{e^{j\\theta} - e^{-j\\theta}}{2j}',
          },
        ],
      },
      {
        id: 'euler-phasor',
        title: 'Time-Varying Rotating Phasors',
        summary: 'Representing sinusoids with amplitude A, frequency ω, and initial phase ϕ.',
        paragraphs: [
          'When angle increases linearly with time as $\\theta(t) = \\omega t + \\phi$ ($\\omega = 2\\pi f$), the vector $X(t) = A e^{j(\\omega t + \\phi)}$ rotates counter-clockwise for $+\\omega$ and clockwise for $-\\omega$.',
        ],
        equations: [
          {
            label: 'Rotating Complex Phasor',
            tex: 'X(t) = A e^{j(\\omega t + \\phi)} = A\\cos(\\omega t + \\phi) + j A\\sin(\\omega t + \\phi)',
          },
          {
            label: 'Real Signal Extraction',
            tex: 'x(t) = \\operatorname{Re}\\!\\big\\{A e^{j\\phi} e^{j\\omega t}\\big\\} = A\\cos(\\omega t + \\phi)',
          },
        ],
      },
      {
        id: 'euler-helix',
        title: '3D Helical Geometry & Quadrature Orthogonality',
        summary: 'Why cos(θ) and sin(θ) are perpendicular projections of one 3D helix.',
        cards: [
          {
            title: 'Real Axis (X–Z Plane)',
            text: 'Viewing the helix from above projects the rotating tip onto $\\cos(\\theta)$.',
          },
          {
            title: 'Imaginary Axis (Y–Z Plane)',
            text: 'Viewing from the side projects the exact same motion onto $\\sin(\\theta)$, delayed by $90^\\circ$.',
          },
          {
            title: 'End-On View (X–Y Plane)',
            text: 'Looking down the $\\theta$-axis collapses the helix into a circle of radius $A$.',
          },
        ],
      },
    ],
  },

  '1.3': {
    title: 'LTI System Analysis & Properties Reference',
    subtitle: 'Impulse response characterization, discrete/continuous convolution sums, and system properties.',
    sections: [
      {
        id: 'sys-lti',
        title: 'Linear Time-Invariant (LTI) Systems & Impulse Response',
        summary: 'Why knowing h[n] or h(t) completely determines output for any input.',
        paragraphs: [
          'An LTI system obeys both superposition (linearity) and shift invariance (time invariance). Because any signal decomposes into scaled, shifted impulses, the output equals the convolution of the input with the system impulse response $h$.',
        ],
        equations: [
          {
            label: 'Discrete-Time & Continuous-Time Convolution',
            tex: 'y[n] = \\sum_{k=-\\infty}^{\\infty} x[k]\\,h[n - k], \\qquad y(t) = \\int_{-\\infty}^{\\infty} x(\\tau)\\,h(t - \\tau)\\,d\\tau',
          },
        ],
      },
      {
        id: 'sys-props',
        title: 'Fundamental System Properties',
        summary: 'Testing Linearity, Time-Invariance, Causality, Memorylessness, and BIBO Stability.',
        cards: [
          {
            title: 'Causality',
            text: 'Output depends only on present and past inputs: $h[n] = 0$ for $n < 0$ (or $h(t) = 0$ for $t < 0$).',
          },
          {
            title: 'BIBO Stability',
            text: 'Bounded inputs always produce bounded outputs iff $\\sum |h[n]| < \\infty$ (or $\\int |h(t)|\\,dt < \\infty$).',
          },
          {
            title: 'Memoryless vs Dynamic',
            text: 'A system is memoryless iff $h[n] = K\\delta[n]$ (no dependence on past or future samples).',
          },
        ],
      },
      {
        id: 'sys-kernels',
        title: 'Canonical LTI Building Blocks',
        summary: 'Gain, Delay, and Moving-Average impulse responses.',
        table: {
          headers: ['System', 'Equation', 'Impulse Response', 'Causal & Stable?'],
          rows: [
            ['Ideal Gain', '$y[n] = K x[n]$', '$K\\delta[n]$', 'Memoryless, Causal, BIBO Stable'],
            ['Time Delay / Shift', '$y[n] = x[n - D]$', '$\\delta[n - D]$', 'Causal iff D ≥ 0, BIBO Stable'],
            ['M-Point Moving Avg', '$y[n] = \\frac{1}{M}\\sum_{k=0}^{M-1}x[n-k]$', '$\\frac{1}{M}(u[n]-u[n-M])$', 'Causal, FIR, BIBO Stable'],
          ],
        },
      },
    ],
  },

  '1.4': {
    title: 'Continuous-Time Convolution Reference',
    subtitle: 'Graphical fold-shift-multiply-integrate interpretation, algebraic laws, and kernel effects.',
    sections: [
      {
        id: 'ct-conv-def',
        title: 'The Four-Step Graphical Convolution Integral',
        summary: 'Folding, shifting by t, multiplying x(τ)h(t−τ), and integrating the overlap area.',
        paragraphs: [
          'Evaluating $(x * h)(t)$ at a fixed observation instant $t$ transforms the dummy integration variable $\\tau$ through four geometric operations:',
        ],
        equations: [
          {
            label: 'Convolution Integral',
            tex: 'y(t) = \\int_{-\\infty}^{\\infty} x(\\tau)\\,h(t - \\tau)\\,d\\tau = \\int_{-\\infty}^{\\infty} g_t(\\tau)\\,d\\tau',
          },
        ],
        bullets: [
          '1. Fold (Time-Reverse): Reflect $h(\\tau)$ across $\\tau = 0$ to obtain $h(-\\tau)$.',
          '2. Shift: Translate the folded kernel by $t$ to form $h(t - \\tau) = h(-(\\tau - t))$.',
          '3. Multiply: Compute the instantaneous overlap product $g_t(\\tau) = x(\\tau)\\,h(t - \\tau)$.',
          '4. Integrate: Measure the net signed area under $g_t(\\tau)$ to record $y(t)$.',
        ],
      },
      {
        id: 'ct-conv-laws',
        title: 'Algebraic Properties & Impulse Sifting',
        summary: 'Commutativity, associativity, distributivity, and identity/shift behavior with δ(t).',
        equations: [
          {
            label: 'Algebraic Laws & Sifting',
            tex: 'x * h = h * x, \\quad x * (h_1 * h_2) = (x * h_1) * h_2, \\quad x(t) * \\delta(t - D) = x(t - D)',
          },
        ],
        cards: [
          {
            title: 'Duration Property',
            text: 'Convolving finite signals of lengths $W_x$ and $W_h$ yields support length $W_x + W_h$.',
          },
          {
            title: 'Smoothing Property',
            text: 'Integrating two rectangular pulses produces a continuous piecewise-linear trapezoid or triangle.',
          },
          {
            title: 'RC Exponential Kernel',
            text: 'Convolving with $K e^{-\\alpha t}u(t)$ charges exponentially on entry and decays naturally after exit.',
          },
        ],
      },
    ],
  },

  '1.5': {
    title: 'SSS vs WSS Stationarity Reference',
    subtitle: 'Ensemble realizations, first/second-order moments, and strict vs wide-sense invariance.',
    sections: [
      {
        id: 'stat-sss',
        title: 'Strict-Sense Stationarity (SSS)',
        summary: 'Complete invariance of every finite-dimensional joint probability distribution under time shifts.',
        paragraphs: [
          'A stochastic process $X(t)$ is Strict-Sense Stationary (SSS) if for any $n \\ge 1$, any sample times $t_1, \\dots, t_n$, and any time shift $\\Delta t$, the joint PDF is unchanged:',
        ],
        equations: [
          {
            label: 'SSS Condition',
            tex: 'f_{X(t_1),\\dots,X(t_n)}(x_1,\\dots,x_n) = f_{X(t_1+\\Delta t),\\dots,X(t_n+\\Delta t)}(x_1,\\dots,x_n)',
          },
        ],
      },
      {
        id: 'stat-wss',
        title: 'Wide-Sense Stationarity (WSS)',
        summary: 'Time-invariant mean and lag-only autocorrelation function.',
        paragraphs: [
          'Because verifying full joint distributions is often impractical, engineering relies on Wide-Sense Stationarity (WSS), which constrains only the first two moments:',
        ],
        equations: [
          {
            label: 'WSS Conditions',
            tex: '\\mathbb{E}[X(t)] = \\mu_X \\;(\\text{constant}), \\qquad R_X(t, t+\\tau) = \\mathbb{E}[X(t)X(t+\\tau)] = R_X(\\tau)',
          },
        ],
        bullets: [
          'Every SSS process with finite second moment is automatically WSS ($\\text{SSS} \\implies \\text{WSS}$).',
          'The converse is generally false unless $X(t)$ is jointly Gaussian, in which case WSS and SSS are equivalent.',
          'Time-varying drift in mean $\\mu(t)$ or variance $\\sigma^2(t)$ immediately makes a process Non-Stationary.',
        ],
      },
    ],
  },

  '1.6': {
    title: 'Autocorrelation & Power Spectral Density Reference',
    subtitle: 'Time-lag correlation R_X(τ), AR(1) memory, and the Wiener–Khinchin Fourier pair.',
    sections: [
      {
        id: 'ac-def',
        title: 'Autocorrelation Function R_X(τ)',
        summary: 'Measuring self-similarity between a signal and its time-shifted version.',
        equations: [
          {
            label: 'Time-Average Autocorrelation',
            tex: 'R_X(\\tau) = \\lim_{T \\to \\infty} \\frac{1}{2T} \\int_{-T}^{T} x(t)\\,x(t - \\tau)\\,dt',
          },
        ],
        bullets: [
          'Maximum at Zero Lag: $|R_X(\\tau)| \\le R_X(0)$, where $R_X(0) = \\mathbb{E}[X^2(t)]$ equals total average signal power.',
          'Even Symmetry: For real WSS processes, $R_X(-\\tau) = R_X(\\tau)$.',
          'AR(1) Persistence: For $x[n] = \\varphi x[n-1] + \\varepsilon[n]$, $R_X[k] \\propto \\varphi^{|k|}$, widening the correlation lobe as $\\varphi \\to 1$.',
        ],
      },
      {
        id: 'psd-wk',
        title: 'Power Spectral Density & Wiener–Khinchin Theorem',
        summary: 'Linking time-domain correlation to frequency-domain power distribution.',
        paragraphs: [
          'Random power signals do not possess standard energy Fourier transforms, so their frequency content is described by the Power Spectral Density $S_X(f)$ (units: $\\text{V}^2/\\text{Hz}$).',
        ],
        equations: [
          {
            label: 'Wiener–Khinchin Fourier Transform Pair',
            tex: 'S_X(f) = \\int_{-\\infty}^{\\infty} R_X(\\tau)\\,e^{-j2\\pi f\\tau}\\,d\\tau, \\qquad R_X(\\tau) = \\int_{-\\infty}^{\\infty} S_X(f)\\,e^{j2\\pi f\\tau}\\,df',
          },
          {
            label: 'Total Power Integral',
            tex: 'P_X = R_X(0) = \\int_{-\\infty}^{\\infty} S_X(f)\\,df',
          },
        ],
      },
    ],
  },

  '1.7': {
    title: 'Random Signals & Additive Gaussian Noise Reference',
    subtitle: 'Discrete PMF, continuous Gaussian-mixture PDF, CDF integration, and sample moments.',
    sections: [
      {
        id: 'rn-model',
        title: 'Additive White Gaussian Noise (AWGN) Channel',
        summary: 'Discrete transmitted levels S[n] corrupted by continuous Gaussian noise W[n].',
        equations: [
          {
            label: 'Channel Model & Moments',
            tex: 'X[n] = S[n] + W[n], \\qquad W[n] \\sim \\mathcal{N}(0, \\sigma_w^2), \\qquad \\sigma_X^2 = \\sigma_S^2 + \\sigma_w^2',
          },
        ],
      },
      {
        id: 'rn-dists',
        title: 'PMF, PDF & Cumulative Distribution Function (CDF)',
        summary: 'Connecting discrete symbol probabilities to continuous density and cumulative probability.',
        equations: [
          {
            label: 'Gaussian Mixture PDF & CDF',
            tex: 'f_X(x) = \\sum_k P_S(s_k)\\,\\frac{1}{\\sqrt{2\\pi\\sigma_w^2}}\\exp\\!\\left(-\\frac{(x - s_k)^2}{2\\sigma_w^2}\\right), \\qquad F_X(x) = \\int_{-\\infty}^{x} f_X(u)\\,du',
          },
        ],
        bullets: [
          'PMF $P_S(s_k)$ assigns exact probabilities to discrete constellation levels.',
          'Increasing noise $\\sigma_w$ widens each Gaussian lobe until neighboring symbol peaks overlap, raising symbol error probability.',
          'The CDF $F_X(x)$ rises monotonically from $0$ to $1$ with slope equal to the PDF $f_X(x)$.',
        ],
      },
    ],
  },

  '2.1': {
    title: 'Conventional AM & Envelope Detection Reference',
    subtitle: 'Carrier-included modulation, modulation index μ, overmodulation distortion, and diode-RC recovery.',
    sections: [
      {
        id: 'am-eq',
        title: 'Conventional AM Signal & Modulation Index',
        summary: 'Embedding a DC carrier component so simple envelope detection can track the message.',
        equations: [
          {
            label: 'Conventional AM Waveform',
            tex: 's(t) = A_c\\,[1 + \\mu\\,m_n(t)]\\cos(2\\pi f_c t), \\qquad \\mu = \\frac{\\max |\\Delta A|}{A_c}',
          },
        ],
        cards: [
          {
            title: 'Undermodulated (μ < 1)',
            text: 'The envelope $1 + \\mu m(t) > 0$ everywhere, enabling distortion-free diode recovery.',
          },
          {
            title: 'Critical (μ = 1)',
            text: 'Maximum carrier efficiency (33.3% for single tone) before envelope touches zero.',
          },
          {
            title: 'Overmodulated (μ > 1)',
            text: 'Envelope crosses zero and reverses carrier phase by $180^\\circ$, causing severe diode clipping distortion.',
          },
        ],
      },
      {
        id: 'am-env',
        title: 'Diode–RC Envelope Detector Design',
        summary: 'Charging on RF carrier peaks and discharging smoothly via time constant τ = RC.',
        equations: [
          {
            label: 'RC Time-Constant Constraint',
            tex: '\\frac{1}{f_c} \\ll R C \\ll \\frac{1}{f_m}',
          },
        ],
        bullets: [
          'If $RC$ is too small, carrier ripple leaks into the recovered audio.',
          'If $RC$ is too large, diagonal clipping occurs when the capacitor cannot discharge as fast as the falling message envelope.',
        ],
      },
    ],
  },

  '2.2': {
    title: 'DSB-SC Modulation & Coherent Detection Reference',
    subtitle: 'Suppressed-carrier power efficiency, quadrature null effect, and synchronous local oscillator recovery.',
    sections: [
      {
        id: 'dsb-mod',
        title: 'Double-Sideband Suppressed Carrier (DSB-SC)',
        summary: 'Multiplying m(t) and carrier directly for 100% sideband power efficiency.',
        paragraphs: [
          'Unlike conventional AM, DSB-SC omits the wasted discrete carrier tone, placing 100% of transmitted energy into the information-bearing upper ($f_c + f_m$) and lower ($f_c - f_m$) sidebands.',
        ],
        equations: [
          {
            label: 'DSB-SC Time & Frequency Representation',
            tex: 's(t) = A_c\\,m(t)\\cos(2\\pi f_c t) \\iff S(f) = \\frac{A_c}{2}\\big[M(f - f_c) + M(f + f_c)\\big], \\quad \\mathrm{BW} = 2B_m',
          },
        ],
      },
      {
        id: 'dsb-demod',
        title: 'Coherent Demodulation & Quadrature Null Effect',
        summary: 'Why receiver carrier phase offset φ scales output amplitude by cos(φ).',
        equations: [
          {
            label: 'Synchronous Mixer + Low-Pass Filter Output',
            tex: "s(t)\\,A'_c\\cos(2\\pi f_c t + \\phi) = \\frac{1}{2}A_c A'_c m(t)\\cos(\\phi) + \\frac{1}{2}A_c A'_c m(t)\\cos(4\\pi f_c t + \\phi) \\;\\xrightarrow{\\text{LPF}}\\; y(t) = \\frac{1}{2}\\big[A_c A'_c\\cos(\\phi)\\,m(t)\\big]",
          },
        ],
        bullets: [
          'Phase Synchronization: When $\\phi = 0^\\circ$, $\\cos(0^\\circ) = 1$ gives maximum undistorted voice recovery.',
          'Quadrature Null: At $\\phi = 90^\\circ$, $\\cos(90^\\circ) = 0$ completely cancels the demodulated signal.',
          'Polarity Inversion: For $\\phi > 90^\\circ$, $\\cos(\\phi) < 0$ inverts the recovered waveform.',
        ],
      },
    ],
  },

  '2.3': {
    title: 'Single-Sideband (SSB) Modulation Reference',
    subtitle: 'Spectral symmetry, USB/LSB bandpass selection, 50% bandwidth savings, and coherent recovery.',
    sections: [
      {
        id: 'ssb-gen',
        title: 'SSB Generation & 50% Bandwidth Compression',
        summary: 'Transmitting only USB or LSB without losing any message information.',
        paragraphs: [
          'Because real baseband messages have conjugate-symmetric spectra ($|M(-f)| = |M(f)|$), the upper and lower sidebands of DSB-SC carry identical information. Filtering out one sideband halves required RF bandwidth from $2B_m$ to $B_m$.',
        ],
        equations: [
          {
            label: 'USB & LSB Analytic Expressions (Tone Message)',
            tex: 's_{\\text{USB}}(t) = \\frac{A_m A_c}{2}\\cos\\big(2\\pi(f_c + f_m)t\\big), \\qquad s_{\\text{LSB}}(t) = \\frac{A_m A_c}{2}\\cos\\big(2\\pi(f_c - f_m)t\\big)',
          },
        ],
      },
      {
        id: 'ssb-demod',
        title: 'Coherent SSB Demodulation',
        summary: 'Frequency down-conversion by mixing with local carrier and removing 2f_c images.',
        equations: [
          {
            label: 'Mixer & Low-Pass Filter Recovery',
            tex: 'p(t) = s_{\\text{SSB}}(t)\\,A_c\\cos(2\\pi f_c t) \\;\\xrightarrow{\\text{LPF}}\\; y(t) = \\frac{A_m A_c^2}{4}\\cos(2\\pi f_m t)',
          },
        ],
        bullets: [
          'Frequency Discrimination: Uses a sharp bandpass filter centered on $f_c + f_m$ (USB) or $f_c - f_m$ (LSB).',
          'Phase/Hilbert Method: Combines in-phase and Hilbert-transformed quadrature branches to cancel the unwanted sideband.',
          'Bandwidth Efficiency: Ideal for voice HF/VHF radio, marine telemetry, and frequency-division multiplexing.',
        ],
      },
    ],
  },

  '2.4': {
    title: 'Vestigial Sideband (VSB) Reference Notes',
    subtitle: 'Core definition, basic principle, and important equations.',
    sections: [
      {
        id: 'vsb-def',
        title: 'Definition',
        paragraphs: [
          'Vestigial Sideband Modulation (VSB) is an amplitude modulation technique in which one sideband is transmitted almost completely while a small portion of the other sideband, called the vestige, is also transmitted.',
        ],
      },
      {
        id: 'vsb-principle',
        title: 'Basic Principle',
        paragraphs: [
          'VSB is a compromise between DSB-SC and SSB modulation.',
        ],
      },
      {
        id: 'vsb-equations',
        title: 'Important Equations',
        equations: [
          {
            label: 'DSB-SC',
            tex: 'x(t) = A_c\\,m(t)\\cos(2\\pi f_c t)',
          },
          {
            label: 'VSB',
            tex: 's(t) = \\mathrm{BandpassFilter}\\{x(t)\\}',
          },
          {
            label: 'Filter condition',
            tex: 'H(f + f_c) + H(f - f_c) = 1',
          },
        ],
      },
    ],
  },

  '3.1': {
    title: 'FM Basics & Angle Modulation Reference',
    subtitle: 'FM definition, constant-amplitude principle, instantaneous frequency, and PM comparison.',
    sections: [
      {
        id: 'fm-def',
        title: 'Frequency Modulation (FM) Definition & Main Principle',
        summary: 'Instantaneous carrier frequency changes with m(t) while carrier amplitude stays constant.',
        paragraphs: [
          'Frequency Modulation (FM) is an angle modulation technique in which the instantaneous frequency of a carrier wave varies linearly with the message signal $m(t)$, while the carrier amplitude $A_c$ remains strictly constant.',
        ],
        equations: [
          {
            label: 'Instantaneous Frequency & FM Signal Equation',
            tex: 'f_i(t) = f_c + k_f\\,m(t), \\qquad s(t) = A_c \\cos\\!\\left[2\\pi f_c t + 2\\pi k_f \\int m(\\tau)\\,d\\tau\\right]',
          },
        ],
      },
      {
        id: 'fm-vs-pm',
        title: 'Angle Modulation: FM vs Phase Modulation (PM)',
        summary: 'Comparing how FM and PM encode m(t) inside the carrier phase angle.',
        equations: [
          {
            label: 'Phase Modulation (PM)',
            tex: 's_{\\text{PM}}(t) = A_c \\cos\\!\\big[2\\pi f_c t + k_p\\,m(t)\\big], \\qquad f_i(t) = f_c + \\frac{k_p}{2\\pi}\\frac{dm(t)}{dt}',
          },
        ],
        bullets: [
          'In FM, $f_i(t)$ is proportional to $m(t)$: positive $m(t)$ compresses cycles, negative $m(t)$ stretches cycles.',
          'In PM, the phase shift is proportional to $m(t)$, so $f_i(t)$ depends on the slope $dm(t)/dt$.',
          'Both FM and PM maintain a constant envelope amplitude $A_c$.',
        ],
      },
    ],
  },

  '3.2': {
    title: 'Instantaneous Frequency Reference',
    subtitle: 'Derivative of total phase angle and frequency swing between f_min and f_max.',
    sections: [
      {
        id: 'inst-freq-def',
        title: 'From Total Phase to Instantaneous Frequency',
        summary: 'How phase rate-of-change defines instantaneous frequency.',
        paragraphs: [
          'For any angle-modulated carrier $s(t) = A_c \\cos[\\theta_i(t)]$, the instantaneous frequency in Hertz is proportional to the time derivative of the total phase $\\theta_i(t)$.',
        ],
        equations: [
          {
            label: 'General Instantaneous Frequency',
            tex: 'f_i(t) = \\frac{1}{2\\pi}\\frac{d\\theta_i(t)}{dt} = f_c + k_f\\,m(t)',
          },
        ],
        bullets: [
          'When $m(t) > 0$, $f_i(t) > f_c$ up to $f_{\\max} = f_c + \\Delta f$.',
          'When $m(t) = 0$, $f_i(t) = f_c$ (the resting carrier frequency).',
          'When $m(t) < 0$, $f_i(t) < f_c$ down to $f_{\\min} = f_c - \\Delta f$.',
        ],
      },
    ],
  },

  '3.3': {
    title: 'Angle Modulation: FM Reference',
    subtitle: 'Core FM/PM integral definitions, FFT vs Bessel series spectrum, NBFM/Armstrong/VCO modulators, and Discriminator/PLL demodulation.',
    sections: [
      {
        id: 'fm-core-33',
        title: 'Core FM & PM Equations',
        summary: 'Cumulative integral of m(t) drives instantaneous phase and frequency deviation.',
        equations: [
          {
            label: 'FM Signal & Instantaneous Frequency',
            tex: 's(t) = A_c \\cos\\!\\left[2\\pi f_c t + 2\\pi k_f \\int_0^t m(\\tau)\\,d\\tau\\right], \\qquad f_i(t) = f_c + k_f m(t)',
          },
          {
            label: 'PM Signal & Instantaneous Frequency',
            tex: 's_{\\text{PM}}(t) = A_c \\cos\\!\\big[2\\pi f_c t + k_p m(t)\\big], \\qquad f_i(t) = f_c + \\frac{k_p}{2\\pi}\\frac{dm(t)}{dt}',
          },
        ],
      },
      {
        id: 'fm-spec-33',
        title: 'Spectrum, Bessel Series & Carson Bandwidth',
        summary: 'Series evaluation of Jn(β), Parseval power sum, and generalized bandwidth.',
        equations: [
          {
            label: 'Bessel Sideband Expansion & Identity',
            tex: 'S(f) = \\frac{A_c}{2}\\sum_{n=-\\infty}^{\\infty} J_n(\\beta)\\,\\delta(f \\pm f_c \\pm n f_m), \\qquad \\sum_{n=-\\infty}^{\\infty} J_n^2(\\beta) = 1',
          },
          {
            label: "Carson's Rule & Generalized Bandwidth",
            tex: 'B_T = 2\\Delta f + 2f_m, \\qquad B_{\\text{gen}} = 2(\\Delta f + W), \\qquad \\beta = \\frac{\\Delta f}{f_m}',
          },
        ],
      },
      {
        id: 'fm-mod-33',
        title: 'Modulators: NBFM, Armstrong & Direct LC VCO',
        summary: 'Comparing narrowband small-angle approximation, indirect multiplication, and varactor tuning.',
        equations: [
          {
            label: 'NBFM Approximation & Direct LC Varactor VCO',
            tex: 's_{\\text{NB}}(t) \\approx A_c\\cos(2\\pi f_c t) - \\beta A_c\\sin(2\\pi f_c t)\\sin(2\\pi f_m t), \\qquad f_i = \\frac{1}{2\\pi\\sqrt{L C_v}}',
          },
        ],
        bullets: [
          'Armstrong Indirect FM uses an integrator + narrowband phase modulator followed by a $\\times n$ frequency multiplier so $f_c\' = n f_c$ and $\\beta\' = n\\beta$.',
          'Frequency Discriminator differentiates $s(t)$, detects the envelope, and blocks DC to recover $\\hat{m}(t)$.',
          'PLL uses a multiplier phase detector, loop filter, and VCO producing $v(t) = (k_f/k_v)m(t)$.',
        ],
      },
    ],
  },

  '3.4': {
    title: 'Narrowband FM vs Wideband FM Reference',
    subtitle: 'Comparing β < 1 (NBFM) and β ≥ 1 (WBFM) waveforms and bandwidth.',
    sections: [
      {
        id: 'nb-wb-comp',
        title: 'Narrowband vs Wideband Regimes',
        summary: 'Bandwidth conservation versus noise immunity trade-off.',
        table: {
          headers: ['Property', 'Narrowband FM (NBFM)', 'Wideband FM (WBFM)'],
          rows: [
            ['Modulation Index β', '$\\beta < 1$', '$\\beta \\ge 1$'],
            ['Bandwidth', '$B_T \\approx 2 f_m$', '$B_T \\approx 2(\\Delta f + f_m)$'],
            ['Primary Advantage', 'Spectrum efficiency', 'High noise immunity & fidelity'],
            ['Typical Use', 'Two-way mobile radio', 'Commercial FM broadcast'],
          ],
        },
      },
    ],
  },

  '3.5': {
    title: 'FM Spectrum & Carson’s Rule Reference',
    subtitle: 'Carrier, sideband spacing fm, and Carson’s bandwidth rule.',
    sections: [
      {
        id: 'carson-rule',
        title: 'Carson’s Bandwidth Rule',
        summary: 'Practical transmission bandwidth containing ~98% of FM signal power.',
        paragraphs: [
          'An FM signal creates sidebands at $f_c \\pm n f_m$ ($n = 1, 2, 3, \\dots$). Carson’s rule gives a simple, reliable estimate for the required channel bandwidth $B_T$.',
        ],
        equations: [
          {
            label: "Carson's Rule",
            tex: 'B_T \\approx 2(\\Delta f + f_m) = 2 f_m (\\beta + 1)',
          },
        ],
      },
    ],
  },

  '3.6': {
    title: 'FM Demodulation Reference',
    subtitle: 'Recovering m(t) using a Frequency Discriminator or Phase-Locked Loop (PLL).',
    sections: [
      {
        id: 'fm-disc',
        title: 'Frequency Discriminator (Differentiator + Envelope Detector)',
        summary: 'Converts frequency variations into amplitude variations, then detects the envelope.',
        equations: [
          {
            label: 'Differentiator Output',
            tex: '\\frac{d}{dt}s(t) = -A_c\\big(2\\pi f_c + 2\\pi k_f m(t)\\big)\\sin\\!\\big[\\theta_i(t)\\big]',
          },
        ],
      },
      {
        id: 'fm-pll',
        title: 'Phase-Locked Loop (PLL)',
        summary: 'Feedback loop locks a VCO to the incoming instantaneous frequency.',
        bullets: [
          'The phase detector measures phase error between incoming FM and the VCO.',
          'The loop filter smooths the error into a control voltage $v_c(t) \\propto m(t)$.',
          'Because the VCO tracks $f_i(t) = f_c + k_f m(t)$, its control voltage directly recovers $m(t)$.',
        ],
      },
    ],
  },

  '4.1': {
    title: 'Voice and Noise Effect Reference',
    subtitle: 'Additive White Gaussian Noise (AWGN), Signal-to-Noise Ratio (SNR), and human speech intelligibility.',
    sections: [
      {
        id: 'awgn-voice-model',
        title: 'AWGN Speech Channel Model',
        summary: 'Zero-mean Gaussian noise adds directly to the clean speech samples without altering the source recording.',
        equations: [
          {
            label: 'Noisy Speech Model',
            tex: 'y(t) = x(t) + w(t),\\quad w(t) \\sim \\mathcal{N}(0, \\sigma_n^2)',
          },
          {
            label: 'Signal & Noise Power',
            tex: 'P_s = \\frac{1}{N}\\sum_{n=0}^{N-1} x[n]^2,\\quad P_n = \\sigma_n^2 = \\frac{P_s}{10^{\\mathrm{SNR}_{\\mathrm{dB}}/10}}',
          },
        ],
        bullets: [
          'Zero-mean Gaussian noise has $E[w(t)] = 0$ and flat power spectral density across the speech band.',
          'Lowering SNR increases $\\sigma_n = \\sqrt{P_n}$, causing noise to fill silent pauses first and eventually mask consonants and vowels.',
        ],
      },
      {
        id: 'snr-perceptual-scale',
        title: 'Perceptual Effect of SNR on Human Voice',
        summary: 'Decibel SNR spans clean studio speech down to noise-dominated channels.',
        bullets: [
          '30 dB: Almost clear — noise power is 1/1000 of voice power; barely audible faint hiss.',
          '20 dB: Slight background noise — voice remains crisp and easy to understand.',
          '10 dB: Clearly noticeable noise — background static is prominent during pauses and soft syllables.',
          '5 dB: Strong noise — listener effort increases noticeably as noise competes with unvoiced consonants.',
          '0 dB: Very noisy — noise power equals average voice power ($P_n = P_s$).',
          '-5 dB: Extremely noisy — noise power exceeds voice power by more than 3× ($P_n \\approx 3.16\\,P_s$).',
        ],
      },
    ],
  },
};
