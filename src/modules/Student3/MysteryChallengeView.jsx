import React, { useState, useMemo } from 'react';
import {
  CheckCircle2,
  XCircle,
  RefreshCw,
  Lightbulb,
} from 'lucide-react';
import SignalPlot from './SignalPlot.jsx';
import {
  CHART_COLORS,
  SimMainRow,
  SimGraphsColumn,
  SimGraphsPair,
  SimAsidePanel,
  AsideSection,
  ParamChoiceGrid,
  ToggleChipButton,
  MetricTile,
  ExplanationBox,
} from '../../components/platform/SimulationLayout.jsx';
import { generateInputSignal, evaluateDiscreteSystem } from './signalMath.js';

const MYSTERY_POOL = [
  {
    id: 'm_gain_amp',
    systemCategory: 'gain',
    revealName: 'Gain Amplifier: y[n] = 2.0 · x[n]',
    systemKey: 'gain',
    params: { gain: 2.0 },
    properties: { linear: true, ti: true, causal: true, bibo: true },
    clue: 'The output occurs at the exact same sample indices as the input, scaled vertically by 2×.',
  },
  {
    id: 'm_gain_inv',
    systemCategory: 'gain',
    revealName: 'Inverting Gain: y[n] = −1.5 · x[n]',
    systemKey: 'gain',
    params: { gain: -1.5 },
    properties: { linear: true, ti: true, causal: true, bibo: true },
    clue: 'The output mirrors the input upside down (K = −1.5) with zero time shift.',
  },
  {
    id: 'm_delay_pos',
    systemCategory: 'delay_pos',
    revealName: 'Causal Delay: y[n] = x[n − 4]',
    systemKey: 'delay',
    params: { delay: 4 },
    properties: { linear: true, ti: true, causal: true, bibo: true },
    clue: 'Every feature of x[n] appears 4 samples later (shifted right), keeping exact amplitude.',
  },
  {
    id: 'm_delay_neg',
    systemCategory: 'delay_neg',
    revealName: 'Non-Causal Advance: y[n] = x[n + 3]',
    systemKey: 'delay',
    params: { delay: -3 },
    properties: { linear: true, ti: true, causal: false, bibo: true },
    clue: 'The output responds 3 samples before the input arrives; probing with δ[n] shows h[−3] = 1 (< 0).',
  },
  {
    id: 'm_ma',
    systemCategory: 'moving_average',
    revealName: '4-Point Moving Average FIR Filter',
    systemKey: 'moving_average',
    params: { windowSize: 4 },
    properties: { linear: true, ti: true, causal: true, bibo: true },
    clue: 'Sharp edges smooth into ramps, and feeding δ[n] produces a flat 4-sample box of height 0.25.',
  },
  {
    id: 'm_squarer',
    systemCategory: 'squarer',
    revealName: 'Nonlinear Squarer: y[n] = (x[n])²',
    systemKey: 'squarer',
    params: {},
    properties: { linear: false, ti: true, causal: true, bibo: true },
    clue: 'Probing with a Sine Wave flips negative half-cycles positive and squares amplitude, breaking Linearity.',
  },
];

const CATEGORY_CHOICES = [
  { id: 'gain', label: 'Gain (y = K·x)' },
  { id: 'delay_pos', label: 'Causal Delay (D > 0)' },
  { id: 'delay_neg', label: 'Time Advance (D < 0)' },
  { id: 'moving_average', label: 'Moving Average' },
  { id: 'squarer', label: 'Nonlinear (y = x²)' },
];

const PROBE_INPUTS = [
  { id: 'rect', label: 'Rect Pulse' },
  { id: 'impulse', label: 'Impulse δ[n]' },
  { id: 'step', label: 'Step u[n]' },
  { id: 'sine', label: 'Sine Wave' },
];

const PROPERTY_QUESTIONS = [
  { key: 'linear', label: 'Linear?' },
  { key: 'ti', label: 'Time-Invariant?' },
  { key: 'causal', label: 'Causal?' },
  { key: 'bibo', label: 'BIBO Stable?' },
];

export default function MysteryChallengeView() {
  const [mysteryIdx, setMysteryIdx] = useState(0);
  const [probeInput, setProbeInput] = useState('rect');
  const [selectedSample, setSelectedSample] = useState(4);

  const [guessCategory, setGuessCategory] = useState('gain');
  const [guessProps, setGuessProps] = useState({
    linear: true,
    ti: true,
    causal: true,
    bibo: true,
  });

  const [showHint, setShowHint] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [stats, setStats] = useState({ solved: 0, attempts: 0, streak: 0 });

  const mystery = MYSTERY_POOL[mysteryIdx];

  const xProbe = useMemo(
    () =>
      generateInputSignal(
        probeInput,
        { amplitude: 1.5, shift: 3, pulseWidth: 5, frequency: 0.1 },
        false
      ),
    [probeInput]
  );

  const yMystery = useMemo(
    () => evaluateDiscreteSystem(xProbe, mystery.systemKey, mystery.params),
    [xProbe, mystery]
  );

  const evaluation = useMemo(() => {
    if (!submitted) return null;
    const catOk = guessCategory === mystery.systemCategory;
    const propsOk = PROPERTY_QUESTIONS.every(
      (q) => guessProps[q.key] === mystery.properties[q.key]
    );
    return { catOk, propsOk, allCorrect: catOk && propsOk };
  }, [submitted, guessCategory, guessProps, mystery]);

  const handleCheckAnswer = () => {
    if (submitted) return;
    const catOk = guessCategory === mystery.systemCategory;
    const propsOk = PROPERTY_QUESTIONS.every(
      (q) => guessProps[q.key] === mystery.properties[q.key]
    );
    const allCorrect = catOk && propsOk;
    setSubmitted(true);
    setStats((prev) => ({
      solved: prev.solved + (allCorrect ? 1 : 0),
      attempts: prev.attempts + 1,
      streak: allCorrect ? prev.streak + 1 : 0,
    }));
  };

  const handleNextMystery = () => {
    setMysteryIdx((prev) => (prev + 1) % MYSTERY_POOL.length);
    setSubmitted(false);
    setShowHint(false);
  };

  return (
    <div className="space-y-4">
      <SimMainRow>
        <SimGraphsColumn>
          <SimGraphsPair>
            <SignalPlot
              title="Probe Input x[n]"
              data={xProbe}
              color={CHART_COLORS.primary}
              yLabel="x[n]"
              mode="discrete"
              selectedSample={selectedSample}
              onSelectSample={setSelectedSample}
              xRange={[-5, 35]}
              minHeightClass="h-[320px] sm:h-[350px] lg:h-[380px]"
            />
            <SignalPlot
              title={submitted ? `Revealed: ${mystery.revealName}` : 'Mystery Output y[n] = T{x[n]}'}
              data={yMystery}
              color={CHART_COLORS.secondary}
              yLabel="y[n]"
              mode="discrete"
              selectedSample={selectedSample}
              onSelectSample={setSelectedSample}
              xRange={[-5, 35]}
              minHeightClass="h-[320px] sm:h-[350px] lg:h-[380px]"
            />
          </SimGraphsPair>
        </SimGraphsColumn>

        <SimAsidePanel ariaLabel="Identify Mystery System">
          <AsideSection title="Probe & Score">
            <div className="grid grid-cols-2 gap-1.5">
              <MetricTile label="Solved" value={`${stats.solved}/${stats.attempts}`} valueColor={CHART_COLORS.primary} />
              <MetricTile label={`Puzzle #${mysteryIdx + 1}/${MYSTERY_POOL.length}`} value={`Streak ${stats.streak}`} />
            </div>

            <div className="font-sans text-[12.5px] font-semibold text-[#334155]">Probe Input</div>
            <ParamChoiceGrid
              options={PROBE_INPUTS}
              value={probeInput}
              onChange={setProbeInput}
              cols={2}
              ariaLabel="Select probe input signal"
            />

            <div className="grid grid-cols-2 gap-1.5">
              <ToggleChipButton active={showHint} onClick={() => setShowHint((p) => !p)}>
                <Lightbulb className="w-3.5 h-3.5" />
                <span>{showHint ? 'Hide Hint' : 'Hint'}</span>
              </ToggleChipButton>
              <ToggleChipButton active={false} onClick={handleNextMystery}>
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Next Puzzle</span>
              </ToggleChipButton>
            </div>

            {showHint && (
              <div className="bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl p-2.5 font-sans text-[12px] text-[#475569] leading-[1.45]">
                Probe with <strong className="text-[#0F172A]">Impulse δ[n]</strong> to see h[n] directly, and <strong className="text-[#0F172A]">Sine Wave</strong> to spot non-linear distortion.
              </div>
            )}
          </AsideSection>

          <AsideSection divider>
            <div className="font-sans text-[12.5px] font-semibold text-[#334155]">
              1. Identify System
            </div>
            <div className="grid grid-cols-1 gap-1.5">
              {CATEGORY_CHOICES.map((choice) => {
                const isSelected = guessCategory === choice.id;
                const isCorrectChoice = submitted && choice.id === mystery.systemCategory;
                return (
                  <button
                    key={choice.id}
                    type="button"
                    disabled={submitted}
                    onClick={() => setGuessCategory(choice.id)}
                    className={`px-2.5 py-1.5 rounded-xl text-left font-sans text-[12.5px] font-semibold border transition-colors cursor-pointer flex items-center justify-between ${
                      isCorrectChoice
                        ? 'bg-[#DCFCE7] border-[#16A34A] text-[#15803D]'
                        : isSelected
                        ? 'border-[#7C3AED] bg-[#F5F3FF] text-[#6D28D9]'
                        : 'bg-[#FFFFFF] border-[#E2E8F0] text-[#334155] hover:border-[#C4B5FD] hover:bg-[#F5F3FF]'
                    }`}
                  >
                    <span className="truncate">{choice.label}</span>
                    {submitted && isCorrectChoice && <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />}
                    {submitted && isSelected && !isCorrectChoice && <XCircle className="w-3.5 h-3.5 shrink-0 text-[#DC2626]" />}
                  </button>
                );
              })}
            </div>
          </AsideSection>

          <AsideSection divider>
            <div className="font-sans text-[12.5px] font-semibold text-[#334155]">
              2. Predict Properties
            </div>
            <div className="space-y-1.5">
              {PROPERTY_QUESTIONS.map((q) => {
                const userVal = guessProps[q.key];
                const actualVal = mystery.properties[q.key];
                const wrong = submitted && userVal !== actualVal;
                return (
                  <div
                    key={q.key}
                    className="flex items-center justify-between bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl px-2.5 py-1"
                  >
                    <span className="font-sans text-[12px] font-medium text-[#334155]">{q.label}</span>
                    <div className="flex items-center gap-1">
                      {[true, false].map((boolVal) => (
                        <button
                          key={String(boolVal)}
                          type="button"
                          disabled={submitted}
                          onClick={() =>
                            setGuessProps((prev) => ({ ...prev, [q.key]: boolVal }))
                          }
                          className={`px-2 py-0.5 rounded-lg font-sans text-[11.5px] font-semibold cursor-pointer transition-colors ${
                            userVal === boolVal
                              ? wrong
                                ? 'bg-[#DC2626] text-[#FFFFFF]'
                                : 'bg-[#7C3AED] text-[#FFFFFF]'
                              : submitted && actualVal === boolVal
                              ? 'bg-[#DCFCE7] text-[#15803D] border border-[#16A34A]'
                              : 'bg-[#FFFFFF] text-[#334155] border border-[#E2E8F0] hover:bg-[#F5F3FF]'
                          }`}
                        >
                          {boolVal ? 'Yes' : 'No'}
                        </button>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>

            {!submitted ? (
              <button
                type="button"
                onClick={handleCheckAnswer}
                className="w-full py-2 rounded-xl bg-[#7C3AED] hover:bg-[#6D28D9] text-[#FFFFFF] font-sans text-[13px] font-semibold transition-colors cursor-pointer"
              >
                Check Answer
              </button>
            ) : (
              <div className="space-y-2">
                <div
                  className={`rounded-xl p-2.5 border font-sans text-[12px] leading-[1.45] space-y-1 ${
                    evaluation?.allCorrect
                      ? 'bg-[#DCFCE7] border-[#16A34A]/40 text-[#15803D]'
                      : 'bg-[#F8FAFC] border-[#CBD5E1] text-[#0F172A]'
                  }`}
                >
                  <div className="font-semibold flex items-center gap-1.5">
                    {evaluation?.allCorrect ? (
                      <>
                        <CheckCircle2 className="w-4 h-4 shrink-0 text-[#16A34A]" />
                        <span>Spot on! {mystery.revealName}</span>
                      </>
                    ) : (
                      <>
                        <XCircle className="w-4 h-4 text-[#DC2626] shrink-0" />
                        <span>{mystery.revealName}</span>
                      </>
                    )}
                  </div>
                  <p className="text-[#475569]">{mystery.clue}</p>
                </div>

                <button
                  type="button"
                  onClick={handleNextMystery}
                  className="w-full py-2 rounded-xl bg-[#7C3AED] hover:bg-[#6D28D9] text-[#FFFFFF] font-sans text-[13px] font-semibold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>Next Mystery System</span>
                </button>
              </div>
            )}
          </AsideSection>
        </SimAsidePanel>
      </SimMainRow>

      <ExplanationBox
        summary="Probe the hidden system on the left by switching between Impulse δ[n], Rect Pulse, Step u[n], and Sine Wave inputs, then inspect the output y[n] to deduce its architecture and properties."
        cards={[
          {
            title: 'Impulse Response Reveal',
            dotColor: CHART_COLORS.primary,
            text: 'Feeding δ[n] reveals h[n] directly: energy at n < 0 flags a non-causal system, while a flat box points to Moving Average.',
          },
          {
            title: 'Linearity Check',
            dotColor: CHART_COLORS.secondary,
            text: 'Feed a Sine Wave—any harmonic distortion or flipped negative half-cycles exposes a non-linear block like y = x².',
          },
          {
            title: 'Shift vs. Scaling',
            dotColor: CHART_COLORS.tertiary,
            text: 'Compare Rect Pulse edges between x[n] and y[n] to measure delay D or vertical gain factor K.',
          },
        ]}
      />
    </div>
  );
}
