import React, { useState } from 'react';
import { WaveformCanvas, SpectrumCanvas } from './ModulationCanvas.jsx';
import ChartBox from '../../components/platform/ChartBox.jsx';
import {
  CHART_COLORS,
  SimGraphsColumn,
  SimGraphsPair,
} from '../../components/platform/SimulationLayout.jsx';

export default function ModulationColumn({
  tValues,
  mValues,
  cValues,
  sValues,
  envPosValues,
  yValues,
  showOverlay = true,
  fm,
  Ac,
  fc,
  phiDeg,
  isVoice = false,
  voiceLoading = false,
  voiceTime = 0,
  fMin,
  fMax,
  fFrequencies,
  fMagnitudes,
  peakHeightDsb,
  basebandMaxF = 3800,
  basebandFrequencies,
  basebandMagRecovered,
  peakHeightBaseband = 1.0,
  audioError = null,
  playheadNorm = null,
  className = '',
}) {
  const [spectrumMode, setSpectrumMode] = useState('passband');

  const computePeak = (arr, fallback) => {
    if (!arr || arr.length === 0) return fallback;
    let maxVal = 0;
    for (let i = 0; i < arr.length; i++) {
      const a = Math.abs(arr[i]);
      if (a > maxVal) maxVal = a;
    }
    return maxVal > 1e-4 ? maxVal : fallback;
  };

  const mRange = Math.max(1.25, computePeak(mValues, 1.0) * 1.24);
  const cRange = Math.max(1.25, Math.abs(Ac || 1.0) * 1.24);
  const sRange = Math.max(1.3, computePeak(sValues, Math.max(1.0, Ac || 1.0)) * 1.22);
  const yRange = Math.max(1.3, computePeak(yValues, Math.max(1.0, Ac || 1.0)) * 1.24);
  const specMax = Math.max(
    1.25,
    (spectrumMode === 'passband' ? peakHeightDsb : peakHeightBaseband) * 1.32
  );

  const scaledOverlay = mValues ? Array.from(mValues, (v) => v * Ac) : null;
  const gridCardHeight = 'h-[265px] sm:h-[285px] lg:h-[310px]';

  return (
    <SimGraphsColumn className={className}>
      <SimGraphsPair>
        <ChartBox
          title="Message m(t)"
          minHeightClass={gridCardHeight}
          headerMeta={
            isVoice ? (
              <span className="font-mono text-[11.5px] text-[#7C3AED] font-semibold tabular-nums">
                {voiceLoading ? 'Loading voice…' : `Voice · ${voiceTime.toFixed(1)}s`}
              </span>
            ) : null
          }
          legend={
            <span className="inline-flex items-center gap-1.5">
              <span className="w-4 h-[2.5px] rounded-full bg-[#7C3AED] inline-block" />
              <span>{isVoice ? 'Voice m(t)' : 'Baseband m(t)'}</span>
            </span>
          }
        >
          <WaveformCanvas
            tValues={tValues}
            yValues={mValues}
            yMin={-mRange}
            yMax={mRange}
            color={CHART_COLORS.primary}
            yAxisLabel="m(t) (V)"
            xAxisLabel="Time t (ms)"
            playheadNorm={playheadNorm}
          />
        </ChartBox>

        <ChartBox
          title="Carrier c(t)"
          minHeightClass={gridCardHeight}
          legend={
            <span className="inline-flex items-center gap-1.5">
              <span className="w-4 h-[2.5px] rounded-full bg-[#0284C7] inline-block" />
              <span>Carrier cos(2πfct)</span>
            </span>
          }
          headerMeta={
            <span className="font-mono text-[11.5px] text-[#475569] tabular-nums">
              {(fc / 1000).toFixed(1)} kHz · φ = {phiDeg}°
            </span>
          }
        >
          <WaveformCanvas
            tValues={tValues}
            yValues={cValues}
            yMin={-cRange}
            yMax={cRange}
            color={CHART_COLORS.tertiary}
            strokeWidth={1.85}
            yAxisLabel="c(t) (V)"
            xAxisLabel="Time t (ms)"
            playheadNorm={playheadNorm}
          />
        </ChartBox>
      </SimGraphsPair>

      <SimGraphsPair>
        <ChartBox
          title="Modulation s(t) = m(t)·c(t)"
          minHeightClass={gridCardHeight}
          legend={
            <span className="inline-flex flex-wrap items-center gap-x-3 gap-y-1">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-4 h-[2.5px] rounded-full bg-[#0D9488] inline-block" />
                <span>s(t)</span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-4 border-t-2 border-dashed border-[#16A34A] inline-block" />
                <span>+|m(t)|·Ac</span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-4 border-t-2 border-dashed border-[#DC2626] inline-block" />
                <span>−|m(t)|·Ac</span>
              </span>
            </span>
          }
        >
          <WaveformCanvas
            tValues={tValues}
            yValues={sValues}
            envelopeValues={envPosValues}
            fillEnvelope
            yMin={-sRange}
            yMax={sRange}
            color={CHART_COLORS.secondary}
            strokeWidth={1.85}
            yAxisLabel="s(t) (V)"
            xAxisLabel="Time t (ms)"
            playheadNorm={playheadNorm}
          />
        </ChartBox>

        <ChartBox
          title="Recovered y(t)"
          minHeightClass={gridCardHeight}
          legend={
            <span className="inline-flex flex-wrap items-center gap-x-3 gap-y-1">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-4 h-[2.5px] rounded-full bg-[#0D9488] inline-block" />
                <span>Demodulated y(t)</span>
              </span>
              {showOverlay && (
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-4 border-t-2 border-dashed border-[#7C3AED] inline-block" />
                  <span>Ideal Ac·m(t)</span>
                </span>
              )}
            </span>
          }
        >
          <WaveformCanvas
            tValues={tValues}
            yValues={yValues}
            overlayValues={scaledOverlay}
            showOverlay={showOverlay}
            yMin={-yRange}
            yMax={yRange}
            color={CHART_COLORS.secondary}
            yAxisLabel="y(t) (V)"
            xAxisLabel="Time t (ms)"
            playheadNorm={playheadNorm}
          />
        </ChartBox>
      </SimGraphsPair>

      <ChartBox
        title={
          spectrumMode === 'passband'
            ? 'Frequency Spectrum |S(f)|'
            : 'Recovered Spectrum |Y(f)|'
        }
        minHeightClass="h-[265px] sm:h-[285px] lg:h-[310px]"
        headerActions={
          <div className="inline-flex items-center rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-0.5 text-[11px] font-semibold">
            <button
              type="button"
              onClick={() => setSpectrumMode('passband')}
              className={`px-2 py-0.5 rounded-md cursor-pointer transition-colors ${
                spectrumMode === 'passband'
                  ? 'bg-[#FFFFFF] text-[#0D9488] shadow-xs'
                  : 'text-[#64748B] hover:text-[#0F172A]'
              }`}
            >
              |S(f)|
            </button>
            <button
              type="button"
              onClick={() => setSpectrumMode('baseband')}
              className={`px-2 py-0.5 rounded-md cursor-pointer transition-colors ${
                spectrumMode === 'baseband'
                  ? 'bg-[#FFFFFF] text-[#7C3AED] shadow-xs'
                  : 'text-[#64748B] hover:text-[#0F172A]'
              }`}
            >
              |Y(f)|
            </button>
          </div>
        }
        legend={
          spectrumMode === 'passband' ? (
            <span className="inline-flex items-center gap-1.5">
              <span className="w-4 h-[2.5px] rounded-full bg-[#0D9488] inline-block" />
              <span>Passband USB / LSB (fc = {(fc / 1000).toFixed(1)} kHz suppressed)</span>
            </span>
          ) : (
            <span className="inline-flex items-center gap-1.5">
              <span className="w-4 h-[2.5px] rounded-full bg-[#7C3AED] inline-block" />
              <span>Low-pass filtered baseband |Y(f)|</span>
            </span>
          )
        }
      >
        {spectrumMode === 'passband' ? (
          <SpectrumCanvas
            mode="passband"
            isVoice={isVoice}
            fMin={fMin}
            fMax={fMax}
            fc={fc}
            fm={fm}
            fFrequencies={fFrequencies}
            fMagnitudes={fMagnitudes}
            peakHeight={peakHeightDsb}
            yMax={specMax}
            yAxisLabel="|S(f)| (V)"
            xAxisLabel="Frequency f (Hz)"
            color={CHART_COLORS.secondary}
          />
        ) : (
          <SpectrumCanvas
            mode="baseband"
            isVoice={isVoice}
            fMin={0}
            fMax={basebandMaxF}
            fc={fc}
            fm={fm}
            fFrequencies={basebandFrequencies}
            fMagnitudes={basebandMagRecovered}
            peakHeight={peakHeightBaseband}
            yMax={specMax}
            yAxisLabel="|Y(f)| (V)"
            xAxisLabel="Baseband Frequency f (Hz)"
            color={CHART_COLORS.primary}
          />
        )}
      </ChartBox>

      {audioError && (
        <div className="border border-[#FCA5A5] bg-[#FEE2E2] text-[#991B1B] rounded-xl px-3.5 py-2 text-[12.5px] font-medium shrink-0">
          {audioError}
        </div>
      )}
    </SimGraphsColumn>
  );
}
