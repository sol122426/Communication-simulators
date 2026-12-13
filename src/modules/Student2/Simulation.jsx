import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { Box, Compass, Radio } from 'lucide-react';
import Euler3DScene from './Euler3DScene.jsx';
import EulerComplexPlaneCanvas from './EulerComplexPlaneCanvas.jsx';
import PhasorLaboratory from './PhasorLaboratory.jsx';
import { normalizeDeg, degToRad, computeEuler, formatComplex, TWO_PI } from './eulerMath.js';
import TopicShell from '../../components/platform/TopicShell.jsx';
import { useMoreParametersDrawer } from '../../components/platform/GraphFirstControls.jsx';
import {
  SimMainRow,
  SimGraphsColumn,
  SimAsidePanel,
  AsideSection,
  ParamSlider,
  PlaybackControlRow,
  MoreParamsSection,
  MetricTile,
  ExplanationBox,
} from '../../components/platform/SimulationLayout.jsx';
import ReferenceNotesView from '../../components/platform/ReferenceNotesView.jsx';
import ApplicationsView from '../../components/platform/ApplicationsView.jsx';
import { APPLICATIONS_BY_TOPIC } from '../../data/applicationsData.js';

const EULER_PRESETS = [
  {
    id: 'isometric_45',
    label: '3D Isometric Helix (θ = 45°)',
    params: { activeTab: '3d', angleDeg: 45, cameraView: 'isometric', isPlaying: true },
  },
  {
    id: 'quadrature_90',
    label: 'Quadrature Phase (θ = 90°)',
    params: { activeTab: 'plane', angleDeg: 90, isPlaying: false },
  },
  {
    id: 'phasor_3phase',
    label: 'AC Grid Phasor (1.5 V, 1 Hz)',
    params: { activeTab: 'phasor', amplitude: 1.5, frequency: 1.0, phaseDeg: 120, isPlaying: true },
  },
  {
    id: 'iq_45',
    label: 'I/Q Carrier Constellation (45°)',
    params: { activeTab: 'phasor', amplitude: 1.0, frequency: 1.0, phaseDeg: 45, angleDeg: 45, isPlaying: false },
  },
];

/**
 * Section 1.2 — Euler's Formula & Complex Phasors
 */
export default function Simulation({ isExpanded = false, onToggleExpand }) {
  const [platformTab, setPlatformTab] = useState('simulation');
  const [activeTab, setActiveTab] = useState('3d'); // '3d' | 'plane' | 'phasor'
  const [selectedPresetId, setSelectedPresetId] = useState('isometric_45');

  const [angleDeg, setAngleDeg] = useState(45);
  const [isPlaying, setIsPlaying] = useState(true);
  const [isAutoMode, setIsAutoMode] = useState(true);
  const [speed, setSpeed] = useState(1.0);
  const [startAngle, setStartAngle] = useState(0);
  const [endAngle, setEndAngle] = useState(360);
  const [cameraView, setCameraView] = useState('isometric');
  const [revolutions, setRevolutions] = useState(1);
  const [projectionMode, setProjectionMode] = useState('perspective');

  const [amplitude, setAmplitude] = useState(1.0);
  const [frequency, setFrequency] = useState(1.0);
  const [phaseDeg, setPhaseDeg] = useState(0);
  const [direction, setDirection] = useState(1);

  const { isDrawerOpen, toggleDrawer } = useMoreParametersDrawer();

  const prevTimeRef = useRef(null);
  const animFrameRef = useRef(null);
  const angleRef = useRef(45);

  useEffect(() => {
    angleRef.current = angleDeg;
  }, [angleDeg]);

  useEffect(() => {
    if (!isPlaying || !isAutoMode) {
      prevTimeRef.current = null;
      if (animFrameRef.current) cancelAnimationFrame(animFrameRef.current);
      return undefined;
    }

    const animate = (timestamp) => {
      if (prevTimeRef.current === null) prevTimeRef.current = timestamp;
      const deltaSec = (timestamp - prevTimeRef.current) / 1000;
      prevTimeRef.current = timestamp;

      const stepDir = activeTab === 'plane' ? 1 : direction;
      const deltaDeg = stepDir * 36 * speed * (activeTab === 'phasor' ? frequency * 3 : 1) * deltaSec;
      const cycleMax = activeTab === '3d' ? revolutions * 360 : 360;
      const clampedStart = Math.min(startAngle, cycleMax);
      const clampedEnd = Math.min(endAngle, cycleMax);
      const rawSpan = clampedEnd - clampedStart;
      const span = rawSpan > 0 ? rawSpan : (rawSpan + cycleMax) % cycleMax || cycleMax;

      let currentOffset = (angleRef.current - clampedStart) % cycleMax;
      if (currentOffset < 0) currentOffset += cycleMax;
      let nextOffset = (currentOffset + deltaDeg) % span;
      if (nextOffset < 0) nextOffset += span;

      let nextAngle = clampedStart + nextOffset;
      if (nextAngle >= cycleMax) nextAngle %= cycleMax;
      if (nextAngle < 0) nextAngle += cycleMax;

      angleRef.current = nextAngle;
      setAngleDeg(nextAngle);
      animFrameRef.current = requestAnimationFrame(animate);
    };

    animFrameRef.current = requestAnimationFrame(animate);
    return () => {
      if (animFrameRef.current) cancelAnimationFrame(animFrameRef.current);
    };
  }, [isPlaying, isAutoMode, speed, startAngle, endAngle, direction, activeTab, frequency, revolutions]);

  const handleTogglePlay = useCallback(() => {
    if (!isPlaying && !isAutoMode) setIsAutoMode(true);
    setIsPlaying((p) => !p);
  }, [isPlaying, isAutoMode]);

  const handleRevolutionsChange = useCallback((nextRev) => {
    setRevolutions(nextRev);
    const nextMax = nextRev * 360;
    setEndAngle(nextMax);
    setStartAngle((prev) => Math.min(prev, nextMax - 15));
    setAngleDeg((prev) => {
      const clamped = Math.min(prev, nextMax);
      angleRef.current = clamped;
      return clamped;
    });
  }, []);

  const handleSubTabChange = useCallback(
    (nextTab) => {
      if (nextTab !== '3d' && angleRef.current > 360) {
        const norm = normalizeDeg(angleRef.current);
        angleRef.current = norm;
        setAngleDeg(norm);
      }
      if (nextTab !== '3d' && endAngle > 360) {
        setEndAngle(360);
      }
      setActiveTab(nextTab);
    },
    [endAngle]
  );

  const handleReset = useCallback(() => {
    const target = activeTab === '3d' ? 45 : normalizeDeg(startAngle);
    angleRef.current = target;
    setAngleDeg(target);
    setSpeed(1.0);
    setAmplitude(1.0);
    setFrequency(1.0);
    setPhaseDeg(0);
    setDirection(1);
    setCameraView('isometric');
    if (activeTab === '3d') {
      setProjectionMode('perspective');
      setStartAngle(0);
      setEndAngle(revolutions * 360);
      setIsAutoMode(true);
      setIsPlaying(true);
      setSelectedPresetId('isometric_45');
    } else if (activeTab === 'plane') {
      setIsAutoMode(true);
      setIsPlaying(true);
      setSelectedPresetId('');
    } else {
      setIsAutoMode(true);
      setIsPlaying(true);
      setSelectedPresetId('isometric_45');
    }
    prevTimeRef.current = null;
  }, [startAngle, activeTab, revolutions]);

  const handleAngleChange = useCallback(
    (newDeg) => {
      const maxAllowed = activeTab === '3d' ? revolutions * 360 : 360;
      const clamped = Math.max(0, Math.min(maxAllowed, newDeg));
      angleRef.current = clamped;
      setAngleDeg(clamped);
      setSelectedPresetId('');
    },
    [activeTab, revolutions]
  );

  const applyPresetPayload = useCallback((payload) => {
    if (!payload) return;
    if (payload.activeTab) setActiveTab(payload.activeTab);
    if (payload.cameraView) setCameraView(payload.cameraView);
    if (typeof payload.amplitude === 'number') setAmplitude(payload.amplitude);
    if (typeof payload.frequency === 'number') setFrequency(payload.frequency);
    if (typeof payload.phaseDeg === 'number') setPhaseDeg(payload.phaseDeg);
    if (typeof payload.angleDeg === 'number') {
      angleRef.current = payload.angleDeg;
      setAngleDeg(payload.angleDeg);
    }
    if (typeof payload.isPlaying === 'boolean') {
      setIsAutoMode(payload.isPlaying);
      setIsPlaying(payload.isPlaying);
    }
  }, []);

  const handleSelectPreset = useCallback(
    (id) => {
      const found = EULER_PRESETS.find((p) => p.id === id);
      if (!found) return;
      setSelectedPresetId(id);
      applyPresetPayload(found.params);
    },
    [applyPresetPayload]
  );

  const handleLoadFromApplication = useCallback(
    (preset) => {
      setSelectedPresetId('');
      applyPresetPayload(preset);
      setPlatformTab('simulation');
    },
    [applyPresetPayload]
  );

  const thetaRad = degToRad(angleDeg);
  const euler = computeEuler(thetaRad);
  const cosScaled = amplitude * euler.real;
  const sinScaled = amplitude * euler.imag;

  const formulaTex =
    activeTab === 'phasor'
      ? 'X(t) = A e^{j(\\omega t + \\phi)} = A\\cos(\\omega t + \\phi) + j A\\sin(\\omega t + \\phi)'
      : activeTab === 'plane'
      ? 'e^{i\\theta} = \\cos\\theta + i\\sin\\theta'
      : 'e^{j\\theta} = \\cos(\\theta) + j\\sin(\\theta)';

  const subTabs = [
    { id: '3d', label: 'Euler 3D', Icon: Box },
    { id: 'plane', label: 'Complex Plane', Icon: Compass },
    { id: 'phasor', label: 'Phasor Lab', Icon: Radio },
  ];

  const presetOptions = useMemo(
    () => [
      ...(selectedPresetId === '' ? [{ value: '', label: 'Custom' }] : []),
      ...EULER_PRESETS.map((p) => ({ value: p.id, label: p.label })),
    ],
    [selectedPresetId]
  );

  const quickSnapAngles = useMemo(() => {
    if (activeTab === 'plane') return [0, 30, 45, 60, 90, 180, 270, 360];
    if (activeTab === '3d' && revolutions > 1) {
      return revolutions === 2 ? [0, 180, 360, 540, 720] : [0, 270, 540, 810, 1080];
    }
    return [0, 90, 180, 270, 360];
  }, [activeTab, revolutions]);

  const summaryText =
    activeTab === '3d'
      ? `Tracing θ = ${angleDeg.toFixed(0)}° along the 3D helix projects cos(θ) = ${euler.real.toFixed(2)} onto the horizontal X–Z real plane and sin(θ) = ${euler.imag.toFixed(2)} onto the vertical Y–Z imaginary plane.`
      : activeTab === 'plane'
      ? `At angle θ = ${angleDeg.toFixed(0)}° (${thetaRad.toFixed(2)} rad), the unit vector e^(iθ) points to ${formatComplex(euler.real, euler.imag, 2)} on the unit circle while its orthogonal coordinates trace cos(θ) and sin(θ) 90° apart.`
      : `A phasor of magnitude A = ${amplitude.toFixed(1)} spinning at f = ${frequency.toFixed(1)} Hz (ω = ${(TWO_PI * frequency).toFixed(1)} rad/s) maps circular rotation directly into a cosine real component and quadrature sine imaginary component.`;

  const simulationContent = (
    <div className="w-full flex flex-col gap-5">
      <SimMainRow>
        {/* 1. Graphs Stage (Always First) */}
        <SimGraphsColumn>
          {activeTab === '3d' && (
            <Euler3DScene
              angleDeg={angleDeg}
              revolutions={revolutions}
              cameraView={cameraView}
              onCameraViewChange={setCameraView}
              projectionMode={projectionMode}
              onProjectionModeChange={setProjectionMode}
            />
          )}

          {activeTab === 'plane' && (
            <EulerComplexPlaneCanvas
              angleDeg={angleDeg}
              onAngleChange={(d) => {
                setIsAutoMode(false);
                setIsPlaying(false);
                handleAngleChange(d);
              }}
            />
          )}

          {activeTab === 'phasor' && (
            <PhasorLaboratory
              amplitude={amplitude}
              frequency={frequency}
              phaseDeg={phaseDeg}
              currentAngleDeg={angleDeg}
            />
          )}
        </SimGraphsColumn>

        {/* 2. Compact Parameter Panel (Always Right on Desktop, Below on Mobile) */}
        <SimAsidePanel ariaLabel="Euler and Phasor Controls">
          {activeTab === '3d' && (
            <AsideSection title="Camera & Projection">
              <div className="grid grid-cols-2 gap-1.5">
                {[
                  { id: 'perspective', label: 'Perspective' },
                  { id: 'orthographic', label: 'Ortho' },
                ].map(({ id, label }) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setProjectionMode(id)}
                    className={`px-2.5 py-1.5 rounded-xl border font-sans text-[12.5px] font-semibold transition-all cursor-pointer active:scale-[0.98] ${
                      projectionMode === id
                        ? 'border-[#7C3AED] bg-[#F5F3FF] text-[#6D28D9]'
                        : 'border-[#E2E8F0] bg-[#FFFFFF] text-[#334155] hover:border-[#C4B5FD] hover:bg-[#F5F3FF] hover:text-[#6D28D9]'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </AsideSection>
          )}

          <AsideSection title="Signal Parameters" divider={activeTab === '3d'}>
            <ParamSlider
              id="euler-angle"
              label="Angle"
              symbol="θ"
              min={0}
              max={activeTab === '3d' ? revolutions * 360 : 360}
              step={0.5}
              value={angleDeg}
              onChange={(val) => {
                setIsAutoMode(false);
                setIsPlaying(false);
                handleAngleChange(val);
              }}
              displayValue={`${angleDeg.toFixed(0)}°`}
            />

            {activeTab === '3d' && (
              <ParamSlider
                id="euler-sweep-end"
                label="Sweep End"
                min={0}
                max={revolutions * 360}
                step={15}
                value={endAngle}
                onChange={setEndAngle}
                displayValue={`${endAngle}°`}
              />
            )}

            {activeTab === 'phasor' && (
              <>
                <ParamSlider
                  id="euler-freq"
                  label="Frequency"
                  symbol="f"
                  min={0.5}
                  max={3.0}
                  step={0.5}
                  value={frequency}
                  onChange={setFrequency}
                  displayValue={`${frequency.toFixed(1)} Hz`}
                />
                <ParamSlider
                  id="euler-amp"
                  label="Amplitude"
                  symbol="A"
                  min={0.5}
                  max={2.5}
                  step={0.1}
                  value={amplitude}
                  onChange={setAmplitude}
                  displayValue={`${amplitude.toFixed(1)} V`}
                />
              </>
            )}
          </AsideSection>

          <AsideSection title="Playback & Snap" divider>
            <PlaybackControlRow
              isPlaying={isPlaying}
              onTogglePlay={handleTogglePlay}
              speed={speed}
              onSpeedChange={setSpeed}
            />

            <div className={`grid ${activeTab === 'plane' ? 'grid-cols-4' : 'grid-cols-5'} gap-1`}>
              {quickSnapAngles.map((d) => (
                <button
                  key={d}
                  type="button"
                  onClick={() => {
                    setIsAutoMode(false);
                    setIsPlaying(false);
                    handleAngleChange(d);
                  }}
                  className={`py-1 rounded-lg font-mono text-[11.5px] font-semibold tabular-nums cursor-pointer border transition-colors ${
                    Math.abs(angleDeg - d) < 1
                      ? 'bg-[#F5F3FF] border-[#7C3AED] text-[#6D28D9]'
                      : 'bg-[#FFFFFF] border-[#E2E8F0] text-[#334155] hover:border-[#C4B5FD] hover:bg-[#F5F3FF] hover:text-[#6D28D9]'
                  }`}
                >
                  {d}°
                </button>
              ))}
            </div>
          </AsideSection>

          <MoreParamsSection isOpen={isDrawerOpen} onToggle={toggleDrawer}>
            <div className="space-y-1.5">
              <label
                htmlFor="euler-preset-select"
                className="font-sans text-[12.5px] font-semibold text-[#475569] block"
              >
                Classroom Presets
              </label>
              <select
                id="euler-preset-select"
                value={selectedPresetId}
                onChange={(e) => handleSelectPreset(e.target.value)}
                className="w-full px-3 py-1.5 rounded-xl bg-[#FFFFFF] border border-[#E2E8F0] font-sans text-[13px] font-medium text-[#0F172A] cursor-pointer"
              >
                {presetOptions.map((p) => (
                  <option key={p.value} value={p.value}>
                    {p.label}
                  </option>
                ))}
              </select>
            </div>

            {activeTab === '3d' && (
              <>
                <div className="space-y-1.5">
                  <span className="font-sans text-[12.5px] font-semibold text-[#475569] block">
                    Revolutions
                  </span>
                  <div className="grid grid-cols-3 gap-1.5">
                    {[1, 2, 3].map((rev) => (
                      <button
                        key={rev}
                        type="button"
                        onClick={() => handleRevolutionsChange(rev)}
                        className={`py-1.5 px-2 rounded-xl font-sans text-[12px] font-semibold cursor-pointer border transition-colors ${
                          revolutions === rev
                            ? 'bg-[#F5F3FF] border-[#7C3AED] text-[#6D28D9]'
                            : 'bg-[#FFFFFF] border-[#E2E8F0] text-[#334155] hover:border-[#C4B5FD] hover:bg-[#F5F3FF]'
                        }`}
                      >
                        {rev} Rev
                      </button>
                    ))}
                  </div>
                </div>

                <label className="block space-y-1.5">
                  <span className="font-sans text-[12.5px] font-semibold text-[#475569] block">
                    Camera Preset
                  </span>
                  <select
                    value={cameraView}
                    onChange={(e) => setCameraView(e.target.value)}
                    className="w-full px-3 py-1.5 rounded-xl bg-[#FFFFFF] border border-[#E2E8F0] font-sans text-[13px] text-[#0F172A] cursor-pointer"
                  >
                    <option value="isometric">3D Isometric</option>
                    <option value="circle">Circle (X–Y Plane)</option>
                    <option value="cosine">Top Cos (X–Z Plane)</option>
                    <option value="sine">Side Sin (Y–Z Plane)</option>
                    <option value="bottom">Bottom View</option>
                    <option value="back">Back View</option>
                  </select>
                </label>

                <ParamSlider
                  id="euler-sweep-start"
                  label="Sweep Start"
                  symbol="θ₀"
                  min={0}
                  max={revolutions * 360}
                  step={15}
                  value={startAngle}
                  onChange={(v) => setStartAngle(Math.round(v))}
                  displayValue={`${startAngle}°`}
                />
              </>
            )}

            {activeTab === 'phasor' && (
              <>
                <ParamSlider
                  id="euler-phase"
                  label="Initial Phase"
                  symbol="ϕ"
                  min={-180}
                  max={180}
                  step={15}
                  value={phaseDeg}
                  onChange={(v) => setPhaseDeg(Math.round(v))}
                  displayValue={`${phaseDeg}°`}
                />

                <button
                  type="button"
                  onClick={() => setDirection((d) => (d === 1 ? -1 : 1))}
                  className="w-full px-3 py-1.5 rounded-xl bg-[#FFFFFF] hover:bg-[#F5F3FF] hover:border-[#C4B5FD] hover:text-[#6D28D9] border border-[#E2E8F0] font-sans text-[12.5px] font-semibold text-[#0F172A] transition-colors cursor-pointer"
                >
                  Rotation: {direction > 0 ? 'CCW (+ω)' : 'CW (−ω)'}
                </button>
              </>
            )}

            <div className="pt-2 border-t border-[#F1F5F9] space-y-2">
              <div className="font-sans text-[12px] font-semibold text-[#64748B]">Live Readout</div>
              <div className="grid grid-cols-2 gap-1.5">
                <MetricTile label="Angle θ" value={`${thetaRad.toFixed(3)} rad`} valueColor="#6D28D9" />
                <MetricTile label="Complex z" value={formatComplex(cosScaled, sinScaled, 2)} valueColor="#0284C7" />
                <MetricTile label="Real (cos)" value={cosScaled.toFixed(3)} valueColor="#7C3AED" />
                <MetricTile label="Imag (sin)" value={sinScaled.toFixed(3)} valueColor="#0D9488" />
              </div>
            </div>
          </MoreParamsSection>
        </SimAsidePanel>
      </SimMainRow>

      <ExplanationBox
        summary={summaryText}
        formulaTex={formulaTex}
        cards={[
          {
            title: '1. Real Cosine Projection',
            dotColor: '#7C3AED',
            text: `The horizontal axis projects Re(z) = ${(amplitude * euler.real).toFixed(2)}, generating an even cosine wave starting at +${amplitude.toFixed(1)} when θ = 0°.`,
          },
          {
            title: '2. Imaginary Sine Projection',
            dotColor: '#0D9488',
            text: `The vertical quadrature axis projects Im(z) = ${(amplitude * euler.imag).toFixed(2)}, trailing cos(θ) by exactly 90° (π/2 radians).`,
          },
          {
            title: '3. Constant Modulus Rotation',
            dotColor: '#0284C7',
            text: `Because cos²(θ) + sin²(θ) = 1 at every angle, the complex exponential maintains fixed radius |z| = ${amplitude.toFixed(1)} across all revolutions.`,
          },
        ]}
      />
    </div>
  );

  const inlineMeta =
    activeTab === 'phasor'
      ? `A = ${amplitude.toFixed(1)} V · f = ${frequency.toFixed(1)} Hz · θ = ${angleDeg.toFixed(0)}°`
      : `θ = ${angleDeg.toFixed(0)}° (${thetaRad.toFixed(2)} rad) · z = ${formatComplex(cosScaled, sinScaled, 2)}`;

  return (
    <TopicShell
      moduleLabel="Module 1 · Section 1.2"
      title="Complex Exponentials & Rotating Phasors"
      description="Visualize Euler's formula e^(jθ) = cos(θ) + j·sin(θ) across 3D helix geometry, the complex plane, and rotating phasors."
      topicInlineMeta={inlineMeta}
      onAcademicReset={handleReset}
      activeTab={platformTab}
      onTabChange={setPlatformTab}
      isExpanded={isExpanded}
      onToggleExpand={onToggleExpand}
      subTabs={subTabs}
      activeSubTab={activeTab}
      onSubTabChange={handleSubTabChange}
      simulationContent={simulationContent}
      notesContent={<ReferenceNotesView topicId="1.2" />}
      applicationsContent={
        <ApplicationsView
          {...APPLICATIONS_BY_TOPIC['1.2']}
          onLoadPreset={handleLoadFromApplication}
        />
      }
    />
  );
}
