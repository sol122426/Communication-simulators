import React, { useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  Waves,
  Cpu,
  Radio,
  Activity,
  Zap,
  Compass,
  Volume2,
  HeartPulse,
  Sun,
  ShieldCheck,
  Satellite,
  Sliders,
  Play,
} from 'lucide-react';
import { APPLICATIONS_BY_TOPIC } from '../../data/applicationsData.js';
import InteractiveApplicationDemo from './InteractiveApplicationDemo.jsx';

const ICON_MAP = {
  waves: Waves,
  cpu: Cpu,
  radio: Radio,
  activity: Activity,
  zap: Zap,
  compass: Compass,
  audio: Volume2,
  heart: HeartPulse,
  sun: Sun,
  shield: ShieldCheck,
  satellite: Satellite,
  sliders: Sliders,
};

function ApplicationExampleCard({ item, onLoadPreset, onOpenDemo }) {
  const [imgFailed, setImgFailed] = useState(false);
  const IconComp = ICON_MAP[item.icon] || Waves;
  const hasInteractiveDemo = Boolean(item.demoId && onOpenDemo);
  const hasPresetAction = Boolean(item.preset && onLoadPreset);
  const isCardClickable = hasInteractiveDemo || hasPresetAction;

  const handleCardClick = () => {
    if (hasInteractiveDemo) {
      onOpenDemo(item.demoId);
    } else if (hasPresetAction) {
      onLoadPreset(item.preset);
    }
  };

  return (
    <article
      onClick={isCardClickable ? handleCardClick : undefined}
      className={`bg-[#FFFFFF] border border-[#E2E8F0] rounded-2xl shadow-[0_4px_16px_rgba(15,23,42,0.05)] overflow-hidden flex flex-col justify-between text-[#0F172A] transition-all duration-200 ${
        isCardClickable ? 'cursor-pointer hover:-translate-y-0.5 hover:border-[#C4B5FD] hover:shadow-[0_12px_28px_rgba(124,58,237,0.10)]' : ''
      }`}
    >
      <div>
        {item.image && !imgFailed ? (
          <div className="aspect-[16/10] w-full bg-[#F1F5F9] border-b border-[#E2E8F0] overflow-hidden">
            <img
              src={item.image}
              alt={item.alt || item.title}
              loading="lazy"
              onError={() => setImgFailed(true)}
              className="w-full h-full object-cover"
            />
          </div>
        ) : (
          <div className="px-4 pt-4 pb-2 flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-[#F1F5F9] border border-[#CBD5E1] flex items-center justify-center shrink-0">
              <IconComp className="w-4.5 h-4.5 text-[#7C3AED]" />
            </div>
            <div className="min-w-0">
              <p className="text-[13px] font-mono text-[#7C3AED] font-medium truncate">
                {item.subtitle}
              </p>
              <h4 className="font-title text-[17px] font-semibold text-[#334155] leading-[1.25] truncate">
                {item.title}
              </h4>
            </div>
          </div>
        )}

        <div className="p-4 pt-2.5 space-y-2.5">
          {item.image && !imgFailed && (
            <div>
              <p className="text-[13px] font-mono text-[#7C3AED] font-medium">{item.subtitle}</p>
              <h4 className="font-title text-[17px] font-semibold text-[#334155] mt-0.5 leading-[1.25]">{item.title}</h4>
            </div>
          )}

          <p className="font-sans text-[14px] text-[#334155] leading-[1.5]">{item.explanation}</p>

          <div className="pt-2 border-t border-[#E2E8F0]">
            <p className="font-sans text-[14px] font-medium text-[#7C3AED]">Signal Insight</p>
            <p className="font-sans text-[14px] text-[#475569] leading-[1.5] mt-0.5">{item.connection}</p>
          </div>
        </div>
      </div>

      <div className="px-4 pb-4 pt-1 space-y-2">
        {hasInteractiveDemo && onOpenDemo && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onOpenDemo(item.demoId);
            }}
            className="w-full inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-full bg-[#7C3AED] hover:bg-[#6D28D9] font-sans text-[14px] font-medium text-[#FFFFFF] transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7C3AED]"
          >
            <Play className="w-3.5 h-3.5" />
            <span>Open Interactive Demo</span>
          </button>
        )}

        {item.preset && onLoadPreset && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onLoadPreset(item.preset);
            }}
            className="w-full inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-full bg-[#FFFFFF] hover:bg-[#F1F5F9] border border-[#CBD5E1] font-sans text-[14px] font-medium text-[#0F172A] transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7C3AED]"
          >
            <span>{item.presetLabel || 'Load in Simulator'}</span>
            <ArrowUpRight className="w-3.5 h-3.5" />
          </button>
        )}
      </div>
    </article>
  );
}

/**
 * Applications View supporting both topicId lookup and explicit topic props:
 * Step 1: Two category cards (Natural Examples | Man-Made Applications)
 * Step 2: Interactive application cards inside the chosen category
 * Step 3: Full interactive demonstration workspace for the selected application
 */
export default function ApplicationsView({
  topicId = null,
  topicTitle: topicTitleProp,
  naturalExamples: naturalExamplesProp,
  manmadeExamples: manmadeExamplesProp,
  naturalSummary: naturalSummaryProp,
  manmadeSummary: manmadeSummaryProp,
  onLoadPreset = null,
  onApplyPreset = null,
}) {
  const [selectedCategory, setSelectedCategory] = useState(null); // null | 'natural' | 'manmade'
  const [activeDemoId, setActiveDemoId] = useState(null);

  const topicData = topicId ? APPLICATIONS_BY_TOPIC[topicId] : null;
  const topicTitle = topicTitleProp || topicData?.topicTitle || 'this topic';
  const naturalExamples = naturalExamplesProp || topicData?.naturalExamples || [];
  const manmadeExamples = manmadeExamplesProp || topicData?.manmadeExamples || [];
  const naturalSummary =
    naturalSummaryProp ||
    topicData?.naturalSummary ||
    'Physical, biological, and environmental signals found in nature.';
  const manmadeSummary =
    manmadeSummaryProp ||
    topicData?.manmadeSummary ||
    'Engineered electronic, communication, and signal processing systems.';
  const resolvedPresetHandler = onLoadPreset || onApplyPreset;

  if (activeDemoId) {
    const categoryItems = selectedCategory === 'natural' ? naturalExamples : manmadeExamples;
    return (
      <InteractiveApplicationDemo
        demoId={activeDemoId}
        categoryItems={categoryItems}
        onSelectDemo={(nextId) => setActiveDemoId(nextId)}
        onBack={() => setActiveDemoId(null)}
        onLoadInSimulator={resolvedPresetHandler}
      />
    );
  }

  if (!selectedCategory) {
    return (
      <div className="space-y-5">
        <div className="bg-[#FFFFFF] border border-[#E2E8F0] rounded-2xl shadow-[0_4px_16px_rgba(15,23,42,0.05)] px-5 py-3.5">
          <h3 className="font-title text-[17px] font-semibold leading-[1.25] text-[#0F172A] tracking-[-0.01em]">
            Real-World Applications
          </h3>
          <p className="font-sans text-[14px] text-[#475569] leading-[1.5] mt-0.5">
            Choose a category to explore how {topicTitle} applies to natural systems and engineering.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-5 max-w-4xl">
          <button
            type="button"
            onClick={() => setSelectedCategory('natural')}
            className="group text-left bg-[#FFFFFF] border border-[#E2E8F0] hover:border-[#C4B5FD] shadow-[0_4px_16px_rgba(15,23,42,0.05)] hover:shadow-[0_12px_28px_rgba(124,58,237,0.10)] rounded-2xl p-6 sm:p-7 transition-all duration-200 hover:-translate-y-0.5 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7C3AED] flex flex-col justify-between gap-5 text-[#0F172A]"
          >
            <div className="space-y-3">
              <div
                className="w-12 h-12 rounded-2xl flex items-center justify-center text-white shadow-[0_6px_16px_rgba(124,58,237,0.22)]"
                style={{ background: 'linear-gradient(135deg, #7C3AED 0%, #9333EA 100%)' }}
              >
                <Waves className="w-6 h-6" />
              </div>
              <div>
                <span className="text-[13px] font-mono text-[#7C3AED] font-medium">
                  Category A · {naturalExamples.length} Examples
                </span>
                <h4 className="font-title text-[17px] font-semibold leading-[1.25] text-[#0F172A] mt-1">
                  Natural Examples
                </h4>
                <p className="font-sans text-[14px] text-[#475569] mt-1.5 leading-[1.5]">{naturalSummary}</p>
              </div>
            </div>

            <div className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#7C3AED] group-hover:bg-[#6D28D9] font-sans text-[14px] font-medium text-[#FFFFFF] self-start transition-colors">
              <span>Explore Natural Examples</span>
              <ArrowRight className="w-3.5 h-3.5 transition-transform group-hover:translate-x-0.5" />
            </div>
          </button>

          <button
            type="button"
            onClick={() => setSelectedCategory('manmade')}
            className="group text-left bg-[#FFFFFF] border border-[#E2E8F0] hover:border-[#C4B5FD] shadow-[0_4px_16px_rgba(15,23,42,0.05)] hover:shadow-[0_12px_28px_rgba(124,58,237,0.10)] rounded-2xl p-6 sm:p-7 transition-all duration-200 hover:-translate-y-0.5 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7C3AED] flex flex-col justify-between gap-5 text-[#0F172A]"
          >
            <div className="space-y-3">
              <div
                className="w-12 h-12 rounded-2xl flex items-center justify-center text-white shadow-[0_6px_16px_rgba(124,58,237,0.22)]"
                style={{ background: 'linear-gradient(135deg, #7C3AED 0%, #9333EA 100%)' }}
              >
                <Cpu className="w-6 h-6" />
              </div>
              <div>
                <span className="text-[13px] font-mono text-[#7C3AED] font-medium">
                  Category B · {manmadeExamples.length} Applications
                </span>
                <h4 className="font-title text-[17px] font-semibold leading-[1.25] text-[#0F172A] mt-1">
                  Man-Made Applications
                </h4>
                <p className="font-sans text-[14px] text-[#475569] mt-1.5 leading-[1.5]">{manmadeSummary}</p>
              </div>
            </div>

            <div className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#7C3AED] group-hover:bg-[#6D28D9] font-sans text-[14px] font-medium text-[#FFFFFF] self-start transition-colors">
              <span>Explore Man-Made Applications</span>
              <ArrowRight className="w-3.5 h-3.5 transition-transform group-hover:translate-x-0.5" />
            </div>
          </button>
        </div>
      </div>
    );
  }

  const isNatural = selectedCategory === 'natural';
  const items = isNatural ? naturalExamples : manmadeExamples;

  return (
    <div className="space-y-4">
      <div className="bg-[#FFFFFF] border border-[#E2E8F0] rounded-2xl shadow-[0_4px_16px_rgba(15,23,42,0.05)] px-5 py-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => {
              setActiveDemoId(null);
              setSelectedCategory(null);
            }}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[#F8FAFC] hover:bg-[#F1F5F9] border border-[#CBD5E1] font-sans text-[14px] font-medium text-[#0F172A] transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7C3AED]"
          >
            <ArrowLeft className="w-3.5 h-3.5 text-[#7C3AED]" />
            <span>Back to Categories</span>
          </button>
          <div>
            <h3 className="font-title text-[17px] font-semibold leading-[1.25] text-[#0F172A]">
              {isNatural ? 'Natural Examples' : 'Man-Made Applications'}
            </h3>
          </div>
        </div>

        <span className="text-[14px] font-mono font-medium text-[#475569] tabular-nums">
          {items.length} {items.length === 1 ? 'example' : 'examples'}
        </span>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
        {items.map((item) => (
          <ApplicationExampleCard
            key={item.id}
            item={item}
            onLoadPreset={resolvedPresetHandler}
            onOpenDemo={(id) => setActiveDemoId(id)}
          />
        ))}
      </div>
    </div>
  );
}
