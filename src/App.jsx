import React, { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import Navbar from './components/Navbar.jsx';
import LandingOverview from './components/LandingOverview.jsx';
import ModuleOverview from './components/ModuleOverview.jsx';
import { MODULES, ALL_SECTIONS } from './data/modulesData.js';
import { WorkspaceNavProvider } from './components/platform/WorkspaceNavContext.jsx';

import Student1Simulation from './modules/Student1/Simulation.jsx';
import Student2Simulation from './modules/Student2/Simulation.jsx';
import Student3Simulation from './modules/Student3/Simulation.jsx';
import Student4Simulation from './modules/Student4/Simulation.jsx';
import Student5Simulation from './modules/Student5/Simulation.jsx';
import Student6Simulation from './modules/Student6/Simulation.jsx';
import Student7Simulation from './modules/Student7/Simulation.jsx';
import Student8Simulation from './modules/Student8/Simulation.jsx';
import Module3Simulation from './modules/Module3/Simulation.jsx';
import VoiceNoiseSimulation from './modules/Module4/VoiceNoiseSimulation.jsx';
import { MODULE_5_ROUTES } from './modules/Module5/module5Simulations.js';

function renderSimulationForSection(sectionId, { isExpanded, onToggleExpand }) {
  const sharedProps = { isExpanded, onToggleExpand };
  switch (sectionId) {
    case 'fourier':
      return <Student1Simulation key="fourier" {...sharedProps} />;
    case 'euler':
      return <Student2Simulation key="euler" {...sharedProps} />;
    case 'systems':
      return <Student3Simulation key="systems" {...sharedProps} />;
    case 'convolution':
      return <Student4Simulation key="convolution" {...sharedProps} />;
    case 'stationary':
      return <Student5Simulation key="stationary" section="stationary" {...sharedProps} />;
    case 'autocorr':
      return <Student6Simulation key="autocorr" {...sharedProps} />;
    case 'random':
      return <Student7Simulation key="random" section="random" {...sharedProps} />;
    case 'am':
      return <Student8Simulation key="am" {...sharedProps} />;
    case 'dsb':
      return <Student5Simulation key="dsb" section="dsb" {...sharedProps} />;
    case 'ssb':
      return <Student7Simulation key="ssb" section="ssb" {...sharedProps} />;
    case 'vsb':
      return <Student7Simulation key="vsb" section="vsb" {...sharedProps} />;
    case 'fm':
      return <Module3Simulation key="fm" section="fm" {...sharedProps} />;
    case 'pm':
      return <Module3Simulation key="pm" section="pm" {...sharedProps} />;
    case 'voice-noise':
      return <VoiceNoiseSimulation key="voice-noise" {...sharedProps} />;
    default: {
      const Module5Simulation = MODULE_5_ROUTES[sectionId];
      if (Module5Simulation) {
        return <Module5Simulation key={sectionId} {...sharedProps} />;
      }
      return null;
    }
  }
}

export default function App() {
  const [selectedModuleId, setSelectedModuleId] = useState(null);
  const [selectedSectionId, setSelectedSectionId] = useState(null);
  const [isSimulationExpanded, setIsSimulationExpanded] = useState(false);
  const [showParameters, setShowParameters] = useState(true);
  const [graphZoom, setGraphZoom] = useState(1);
  const [scrollSection, setScrollSection] = useState('home');
  const [pendingScrollTarget, setPendingScrollTarget] = useState(null);
  const wasNativeFullscreenRef = useRef(false);

  const isLandingView = selectedModuleId === null && selectedSectionId === null;

  const activeModule = useMemo(
    () => MODULES.find((mod) => mod.id === selectedModuleId) || null,
    [selectedModuleId]
  );

  const currentSectionIndex = useMemo(
    () => ALL_SECTIONS.findIndex((sec) => sec.id === selectedSectionId),
    [selectedSectionId]
  );

  const currentSection =
    currentSectionIndex >= 0 ? ALL_SECTIONS[currentSectionIndex] : null;

  const canPrev = currentSectionIndex > 0;
  const canNext =
    currentSectionIndex >= 0 && currentSectionIndex < ALL_SECTIONS.length - 1;

  // Apply the pink-purple gradient background only on the landing page; all other pages are white
  useEffect(() => {
    if (typeof document === 'undefined') return undefined;
    document.body.classList.toggle('landing-gradient-bg', isLandingView);
    return () => {
      document.body.classList.remove('landing-gradient-bg');
    };
  }, [isLandingView]);

  // Highlight active navbar link as user scrolls between #home and #modules
  useEffect(() => {
    if (!isLandingView) return undefined;

    let rafId = null;
    const updateActiveOnScroll = () => {
      rafId = null;
      const modulesEl = document.getElementById('modules');
      if (!modulesEl) return;
      const rect = modulesEl.getBoundingClientRect();
      const nearBottom =
        window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 40;
      if (rect.top <= window.innerHeight * 0.42 || nearBottom) {
        setScrollSection('modules');
      } else {
        setScrollSection('home');
      }
    };

    const onScroll = () => {
      if (rafId === null) {
        rafId = window.requestAnimationFrame(updateActiveOnScroll);
      }
    };

    updateActiveOnScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll, { passive: true });
    return () => {
      if (rafId !== null) window.cancelAnimationFrame(rafId);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
    };
  }, [isLandingView]);

  // Smooth-scroll after returning to landing view
  useEffect(() => {
    if (isLandingView && pendingScrollTarget) {
      const targetId = pendingScrollTarget;
      setPendingScrollTarget(null);
      window.requestAnimationFrame(() => {
        if (targetId === 'home') {
          window.scrollTo({ top: 0, behavior: 'smooth' });
        } else {
          const el = document.getElementById(targetId);
          if (el) {
            el.scrollIntoView({ behavior: 'smooth' });
          }
        }
      });
    }
  }, [isLandingView, pendingScrollTarget]);

  // Escape key and native fullscreenchange exit simulation expansion
  useEffect(() => {
    if (!isSimulationExpanded) return undefined;
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        wasNativeFullscreenRef.current = false;
        setIsSimulationExpanded(false);
        if (typeof document !== 'undefined' && document.fullscreenElement) {
          document.exitFullscreen?.().catch(() => {});
        }
      }
    };
    const handleFullscreenChange = () => {
      if (
        wasNativeFullscreenRef.current &&
        typeof document !== 'undefined' &&
        !document.fullscreenElement
      ) {
        wasNativeFullscreenRef.current = false;
        setIsSimulationExpanded(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    document.addEventListener('fullscreenchange', handleFullscreenChange);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      document.removeEventListener('fullscreenchange', handleFullscreenChange);
    };
  }, [isSimulationExpanded]);

  const exitNativeFullscreen = useCallback(() => {
    wasNativeFullscreenRef.current = false;
    if (typeof document !== 'undefined' && document.fullscreenElement) {
      document.exitFullscreen?.().catch(() => {});
    }
  }, []);

  const handleNavigateHome = useCallback(() => {
    exitNativeFullscreen();
    setIsSimulationExpanded(false);
    setGraphZoom(1);
    if (!isLandingView) {
      setSelectedModuleId(null);
      setSelectedSectionId(null);
      setPendingScrollTarget('home');
    } else {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }, [isLandingView, exitNativeFullscreen]);

  const handleNavigateModules = useCallback(() => {
    exitNativeFullscreen();
    setIsSimulationExpanded(false);
    setGraphZoom(1);
    if (!isLandingView) {
      setSelectedModuleId(null);
      setSelectedSectionId(null);
      setPendingScrollTarget('modules');
    } else {
      const el = document.getElementById('modules');
      if (el) {
        el.scrollIntoView({ behavior: 'smooth' });
      }
    }
  }, [isLandingView, exitNativeFullscreen]);

  const handleSelectModule = useCallback((moduleId) => {
    exitNativeFullscreen();
    setIsSimulationExpanded(false);
    setGraphZoom(1);
    setSelectedModuleId(moduleId);
    setSelectedSectionId(null);
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, behavior: 'auto' });
    }
  }, [exitNativeFullscreen]);

  const handleSelectSection = useCallback((sectionId) => {
    const matched = ALL_SECTIONS.find((sec) => sec.id === sectionId);
    exitNativeFullscreen();
    setIsSimulationExpanded(false);
    setGraphZoom(1);
    setSelectedModuleId(matched ? matched.moduleId : null);
    setSelectedSectionId(sectionId);
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, behavior: 'auto' });
    }
  }, [exitNativeFullscreen]);

  const handlePrevSection = useCallback(() => {
    if (canPrev) {
      handleSelectSection(ALL_SECTIONS[currentSectionIndex - 1].id);
    }
  }, [canPrev, currentSectionIndex, handleSelectSection]);

  const handleNextSection = useCallback(() => {
    if (canNext) {
      handleSelectSection(ALL_SECTIONS[currentSectionIndex + 1].id);
    }
  }, [canNext, currentSectionIndex, handleSelectSection]);

  const handleToggleExpand = useCallback(() => {
    setIsSimulationExpanded((prev) => {
      const next = !prev;
      if (typeof document !== 'undefined') {
        if (next) {
          const req = document.documentElement?.requestFullscreen?.();
          if (req && typeof req.then === 'function') {
            req
              .then(() => {
                wasNativeFullscreenRef.current = true;
              })
              .catch(() => {
                wasNativeFullscreenRef.current = false;
              });
          }
        } else {
          wasNativeFullscreenRef.current = false;
          if (document.fullscreenElement) {
            document.exitFullscreen?.().catch(() => {});
          }
        }
      }
      return next;
    });
  }, []);

  const handleToggleParameters = useCallback(() => {
    setShowParameters((prev) => !prev);
  }, []);

  const handleGraphZoomIn = useCallback(() => {
    setGraphZoom((z) => Math.min(2.5, Number((z + 0.25).toFixed(2))));
  }, []);

  const handleGraphZoomOut = useCallback(() => {
    setGraphZoom((z) => Math.max(0.5, Number((z - 0.25).toFixed(2))));
  }, []);

  const handleGraphZoomReset = useCallback(() => {
    setGraphZoom(1);
  }, []);

  return (
    <div
      className={`min-h-screen flex flex-col antialiased ${
        currentSection
          ? 'sim-workspace min-h-screen bg-[#F8F9FC] text-[#0F172A]'
          : isLandingView
          ? ''
          : 'bg-[#FFFFFF] text-[#0F172A]'
      }`}
    >
      {/* Floating glass pill navbar on Home / Modules; inside Module View the unified 48px bar is rendered by TopicShell/ConvolutionShell */}
      {!currentSection && !isSimulationExpanded && (
        <Navbar
          onNavigateHome={handleNavigateHome}
          onNavigateModules={handleNavigateModules}
          activeTarget={!isLandingView ? 'modules' : scrollSection}
          isLightBackground={!isLandingView}
        />
      )}

      <main className={`flex-1 w-full flex flex-col ${currentSection ? 'min-h-0' : ''}`}>
        {isLandingView ? (
          <LandingOverview
            onSelectModule={handleSelectModule}
            onSelectSection={handleSelectSection}
            onScrollToModules={handleNavigateModules}
          />
        ) : currentSection ? (
          <section
            aria-label={`${currentSection.code} ${currentSection.title}`}
            style={
              isSimulationExpanded
                ? {
                    background: '#F8F9FC',
                  }
                : undefined
            }
            className={
              isSimulationExpanded
                ? 'fixed inset-0 z-[9000] w-screen h-screen overflow-y-auto flex flex-col bg-[#F8F9FC]'
                : 'flex-1 min-h-0 w-full flex flex-col'
            }
          >
            <WorkspaceNavProvider
              value={{
                onNavigateHome: handleNavigateHome,
                onNavigateModules: handleNavigateModules,
                onBackToModule: () => handleSelectModule(currentSection.moduleId),
                moduleId: currentSection.moduleId,
                moduleLabel: currentSection.moduleLabel,
                onPrevSection: handlePrevSection,
                onNextSection: handleNextSection,
                canPrev,
                canNext,
                sectionCode: currentSection.code,
                isExpanded: isSimulationExpanded,
                graphZoom,
                onGraphZoomIn: handleGraphZoomIn,
                onGraphZoomOut: handleGraphZoomOut,
                onGraphZoomReset: handleGraphZoomReset,
                showParameters,
                onToggleParameters: handleToggleParameters,
              }}
            >
              <div className="flex-1 min-h-0 flex flex-col task-viewport">
                {renderSimulationForSection(currentSection.id, {
                  isExpanded: isSimulationExpanded,
                  onToggleExpand: handleToggleExpand,
                })}
              </div>
            </WorkspaceNavProvider>
          </section>
        ) : (
          <section
            aria-label={activeModule ? activeModule.label : 'Module Overview'}
            className="flex-1 w-full pt-24 pb-12"
          >
            <ModuleOverview
              moduleData={activeModule}
              onBackToOverview={handleNavigateModules}
              onSelectSection={handleSelectSection}
            />
          </section>
        )}
      </main>
    </div>
  );
}
