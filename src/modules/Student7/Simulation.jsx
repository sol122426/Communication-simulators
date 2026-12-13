import React from 'react';
import RandomNoiseSimulation from './RandomNoiseSimulation.jsx';
import SsbSimulation from './SsbSimulation.jsx';
import VsbSimulation from './VsbSimulation.jsx';

/**
 * Module 1 · 1.7 Random Signal & Noise OR Module 2 · 2.3 SSB / 2.4 VSB Simulation Hub
 */
export default function Simulation({ section = 'ssb', isExpanded = false, onToggleExpand }) {
  if (section === 'random') {
    return (
      <RandomNoiseSimulation
        isExpanded={isExpanded}
        onToggleExpand={onToggleExpand}
      />
    );
  }

  if (section === 'vsb') {
    return (
      <VsbSimulation
        isExpanded={isExpanded}
        onToggleExpand={onToggleExpand}
      />
    );
  }

  return (
    <SsbSimulation
      isExpanded={isExpanded}
      onToggleExpand={onToggleExpand}
    />
  );
}
