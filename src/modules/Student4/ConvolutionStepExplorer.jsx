import React, { useState, useMemo } from 'react';
import {
  T_MIN,
  T_MAX,
  DT,
  evalImpulseResponseAt,
} from './convolutionMath.js';
import { TimeSignalPlot, IntegrandOverlapPlot } from './ConvolutionChart.jsx';
import {
  CHART_COLORS,
  SimMainRow,
  SimGraphsColumn,
  SimGraphsPair,
  SimAsidePanel,
  AsideSection,
  ParamChoiceGrid,
  ParamSlider,
  PlaybackControlRow,
  MetricTile,
  ExplanationBox,
} from '../../components/platform/SimulationLayout.jsx';

const STAGE_FILTERS = [
  { id: 'all', label: 'All 4 Stages' },
  { id: 'fold', label: '1. Fold' },
  { id: 'shift', label: '2. Shift' },
  { id: 'multiply', label: '3. Multiply' },
  { id: 'integrate', label: '4. Integrate' },
];

export default function ConvolutionStepExplorer({
  systemType,
  systemParams,
  evalTime,
  onChangeEvalTime,
  isPlaying,
  onTogglePlay,
  integrandSnapshot,
  yResult,
  stepByStep,
}) {
  const [stageFilter, setStageFilter] = useState('all');

  const { hTauWide, hFolded, hShifted } = useMemo(() => {
    const tauMin = -8;
    const tauMax = 16;
    const count = Math.round((tauMax - tauMin) / DT);
    const K = systemParams.gain ?? 1.0;
    const D = systemType === 'delay' ? (systemParams.delay ?? 3.0) : 0.0;
    const hIsImpulse = systemType === 'gain' || systemType === 'delay';

    const origPts = new Array(count + 1);
    const foldPts = new Array(count + 1);
    const shiftPts = new Array(count + 1);

    for (let i = 0; i <= count; i++) {
      const tau = Number((tauMin + i * DT).toFixed(4));
      origPts[i] = { t: tau, n: tau, val: evalImpulseResponseAt(systemType, systemParams, tau) };
      foldPts[i] = { t: tau, n: tau, val: evalImpulseResponseAt(systemType, systemParams, -tau) };
      shiftPts[i] = {
        t: tau,
        n: tau,
        val: evalImpulseResponseAt(systemType, systemParams, evalTime - tau),
      };
    }

    return {
      hTauWide: {
        points: origPts,
        impulses: hIsImpulse ? [{ t: D, weight: K }] : [],
      },
      hFolded: {
        points: foldPts,
        impulses: hIsImpulse ? [{ t: -D, weight: K }] : [],
      },
      hShifted: {
        points: shiftPts,
        impulses: hIsImpulse ? [{ t: Number((evalTime - D).toFixed(4)), weight: K }] : [],
      },
    };
  }, [systemType, systemParams, evalTime]);

  const showStage = (id) => stageFilter === 'all' || stageFilter === id;
  const isAll = stageFilter === 'all';
  const plotHeightClass = isAll
    ? 'h-[280px] sm:h-[305px] lg:h-[330px]'
    : 'h-[330px] sm:h-[370px] lg:h-[410px]';

  const foldCard = (
    <TimeSignalPlot
      title="1. Fold h(τ) → h(−τ)"
      primaryLabel="h(−τ)"
      points={hFolded.points}
      impulses={hFolded.impulses}
      color={CHART_COLORS.primary}
      extraSeries={[
        {
          label: 'h(τ)',
          points: hTauWide.points,
          impulses: hTauWide.impulses,
          color: '#64748B',
          dashed: true,
        },
      ]}
      highlightTime={0}
      xLabel="Dummy Time τ (s)"
      yLabel="Amplitude"
      minHeightClass={plotHeightClass}
      compact={isAll}
    />
  );

  const shiftCard = (
    <TimeSignalPlot
      title={`2. Shift h(${evalTime.toFixed(1)} − τ)`}
      primaryLabel="h(t−τ)"
      points={hShifted.points}
      impulses={hShifted.impulses}
      color={CHART_COLORS.tertiary}
      extraSeries={[
        {
          label: 'h(−τ)',
          points: hFolded.points,
          impulses: hFolded.impulses,
          color: '#64748B',
          dashed: true,
        },
      ]}
      highlightTime={evalTime}
      xLabel="Dummy Time τ (s)"
      yLabel="Amplitude"
      minHeightClass={plotHeightClass}
      compact={isAll}
    />
  );

  const multiplyCard = (
    <IntegrandOverlapPlot
      tauData={integrandSnapshot.tauData}
      xImpulses={integrandSnapshot.xImpulses}
      hFlippedImpulses={integrandSnapshot.hFlippedImpulses}
      evalTime={evalTime}
      onSelectTime={onChangeEvalTime}
      minHeightClass={plotHeightClass}
      compact={isAll}
    />
  );

  const integrateCard = (
    <TimeSignalPlot
      title="4. Integrate y(t) = ∫ g(τ) dτ"
      points={yResult.points}
      impulses={yResult.impulses}
      color={CHART_COLORS.secondary}
      xLabel="Time t (s)"
      yLabel="Output y(t)"
      highlightTime={evalTime}
      highlightValue={integrandSnapshot.instantY}
      currentIndicator={`y(${evalTime.toFixed(1)}) = ${stepByStep.finalValue.toFixed(2)}`}
      minHeightClass={plotHeightClass}
      compact={isAll}
    />
  );

  return (
    <div className="space-y-4">
      <SimMainRow>
        <SimGraphsColumn>
          {isAll ? (
            <>
              <SimGraphsPair>
                {foldCard}
                {shiftCard}
              </SimGraphsPair>
              <SimGraphsPair>
                {multiplyCard}
                {integrateCard}
              </SimGraphsPair>
            </>
          ) : (
            <>
              {showStage('fold') && foldCard}
              {showStage('shift') && shiftCard}
              {showStage('multiply') && multiplyCard}
              {showStage('integrate') && integrateCard}
            </>
          )}
        </SimGraphsColumn>

        <SimAsidePanel ariaLabel="Step Explorer Controls">
          <AsideSection title="Stage Controls">
            <ParamChoiceGrid
              options={STAGE_FILTERS}
              value={stageFilter}
              onChange={setStageFilter}
              cols={1}
              ariaLabel="Convolution stages filter"
            />
          </AsideSection>

          <AsideSection divider>
            <ParamSlider
              id="step-eval-t"
              label="Time"
              symbol="t"
              min={T_MIN}
              max={T_MAX}
              step={0.1}
              value={evalTime}
              onChange={onChangeEvalTime}
              displayValue={`${evalTime.toFixed(1)} s`}
            />

            <PlaybackControlRow
              isPlaying={isPlaying}
              onTogglePlay={onTogglePlay}
              playLabel="Sweep t"
              pauseLabel="Pause"
            />
          </AsideSection>

          <AsideSection divider>
            <div className="grid grid-cols-2 gap-1.5">
              <MetricTile label="t" value={`${evalTime.toFixed(1)} s`} />
              <MetricTile
                label="y(t)"
                value={stepByStep.finalValue.toFixed(3)}
                valueColor={CHART_COLORS.secondary}
              />
            </div>
            <div className="rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] p-2.5 text-[12px] font-sans text-[#475569] leading-[1.45]">
              <span className="font-semibold text-[#0F172A]">Regime: </span>
              {stepByStep.statusText} ({stepByStep.overlapSpanText})
            </div>
          </AsideSection>
        </SimAsidePanel>
      </SimMainRow>

      <ExplanationBox
        summary={`Continuous convolution evaluates y(${evalTime.toFixed(1)}) = ${stepByStep.finalValue.toFixed(2)} through four sequential stages in τ-space.`}
        formulaTex="y(t) = \int_{-\infty}^{\infty} x(\tau)\,h(t-\tau)\,d\tau"
        cards={[
          {
            title: '1–2. Fold & Shift',
            dotColor: CHART_COLORS.primary,
            text: stepByStep.steps.shift.desc,
          },
          {
            title: '3. Multiply g(τ)',
            dotColor: CHART_COLORS.tertiary,
            text: stepByStep.steps.multiply.desc,
          },
          {
            title: '4. Integrate Area',
            dotColor: CHART_COLORS.secondary,
            text: stepByStep.steps.integrate.desc,
          },
        ]}
      />
    </div>
  );
}
