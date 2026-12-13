import React, { useState, useCallback } from 'react';
import { Activity, BarChart2 } from 'lucide-react';
import AutocorrSimulation from './AutocorrSimulation.jsx';
import PsdSimulation from './PsdSimulation.jsx';
import TopicShell from '../../components/platform/TopicShell.jsx';
import ReferenceNotesView from '../../components/platform/ReferenceNotesView.jsx';
import ApplicationsView from '../../components/platform/ApplicationsView.jsx';

const SUB_TABS = [
  { id: 'autocorr', label: 'Autocorrelation', Icon: Activity },
  { id: 'psd', label: 'Power Spectral Density (PSD)', shortLabel: 'PSD', Icon: BarChart2 },
];

/**
 * Correlation & Spectral Analysis Simulation Hub (Section 1.6)
 */
export default function Simulation({ isExpanded = false, onToggleExpand }) {
  const [activeTab, setActiveTab] = useState('simulation');
  const [activeSubTab, setActiveSubTab] = useState('autocorr');
  const [autocorrPreset, setAutocorrPreset] = useState(null);
  const [psdPreset, setPsdPreset] = useState(null);
  const [autocorrResetSignal, setAutocorrResetSignal] = useState(0);
  const [psdResetSignal, setPsdResetSignal] = useState(0);
  const [autocorrMeta, setAutocorrMeta] = useState(null);
  const [psdMeta, setPsdMeta] = useState(null);

  const handleApplyAppPreset = useCallback((preset) => {
    if (!preset) return;
    const stamp = Date.now();
    if (preset.tab === 'psd') {
      setActiveSubTab('psd');
      setPsdPreset({ ...preset, _ts: stamp });
    } else {
      setActiveSubTab('autocorr');
      setAutocorrPreset({ ...preset, _ts: stamp });
    }
    setActiveTab('simulation');
  }, []);

  const handleAcademicReset = useCallback(() => {
    if (activeSubTab === 'autocorr') {
      setAutocorrResetSignal((n) => n + 1);
    } else {
      setPsdResetSignal((n) => n + 1);
    }
  }, [activeSubTab]);

  const title =
    activeSubTab === 'autocorr'
      ? 'Autocorrelation Function R_X(τ)'
      : 'Power Spectral Density (PSD)';

  const description =
    activeSubTab === 'autocorr'
      ? 'Explore how autocorrelation R_X(τ) measures the similarity of an AR(1) random process X(t) with its shifted replica X(t − τ), peaking at τ = 0.'
      : 'Analyze how signal power distributes across frequency S_X(f) via the Wiener–Khinchin Fourier transform of autocorrelation R_X(τ).';

  const simulationContent = (
    <>
      <div className={activeSubTab === 'autocorr' ? 'w-full flex flex-col' : 'hidden'}>
        <AutocorrSimulation
          presetRequest={autocorrPreset}
          resetSignal={autocorrResetSignal}
          onMetaChange={setAutocorrMeta}
        />
      </div>
      <div className={activeSubTab === 'psd' ? 'w-full flex flex-col' : 'hidden'}>
        <PsdSimulation
          presetRequest={psdPreset}
          resetSignal={psdResetSignal}
          onMetaChange={setPsdMeta}
        />
      </div>
    </>
  );

  return (
    <TopicShell
      moduleLabel="Module 1 · Section 1.6"
      title={title}
      description={description}
      topicInlineMeta={activeSubTab === 'autocorr' ? autocorrMeta : psdMeta}
      onAcademicReset={handleAcademicReset}
      activeTab={activeTab}
      onTabChange={setActiveTab}
      isExpanded={isExpanded}
      onToggleExpand={onToggleExpand}
      subTabs={SUB_TABS}
      activeSubTab={activeSubTab}
      onSubTabChange={setActiveSubTab}
      simulationContent={simulationContent}
      notesContent={<ReferenceNotesView topicId="1.6" />}
      applicationsContent={
        <ApplicationsView topicId="1.6" onApplyPreset={handleApplyAppPreset} />
      }
    />
  );
}
