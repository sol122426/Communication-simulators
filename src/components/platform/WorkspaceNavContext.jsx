import React, { createContext, useContext } from 'react';

const WorkspaceNavContext = createContext({
  onNavigateHome: null,
  onNavigateModules: null,
  onBackToModule: null,
  moduleId: null,
  moduleLabel: '',
  onPrevSection: null,
  onNextSection: null,
  canPrev: false,
  canNext: false,
  sectionCode: '',
  isExpanded: false,
  graphZoom: 1,
  onGraphZoomIn: null,
  onGraphZoomOut: null,
  onGraphZoomReset: null,
  showParameters: true,
  onToggleParameters: null,
});

export function WorkspaceNavProvider({ value, children }) {
  return (
    <WorkspaceNavContext.Provider value={value}>
      {children}
    </WorkspaceNavContext.Provider>
  );
}

export function useWorkspaceNav() {
  return useContext(WorkspaceNavContext);
}
