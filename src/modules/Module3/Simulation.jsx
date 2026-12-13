import React from 'react';
import FmUnifiedView from './FmUnifiedView.jsx';
import PmSimulationView from './PmSimulationView.jsx';

/**
 * Module 3: Angle Modulation Hub (3.1 FM, 3.2 PM)
 */
export default function Simulation({
  section = 'fm',
  isExpanded = false,
  onToggleExpand,
}) {
  if (section === 'pm') {
    return <PmSimulationView isExpanded={isExpanded} onToggleExpand={onToggleExpand} />;
  }

  return <FmUnifiedView isExpanded={isExpanded} onToggleExpand={onToggleExpand} />;
}
