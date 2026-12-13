import React, { useState, useMemo, useEffect } from 'react';
import katex from 'katex';
import { ChevronDown, ChevronsUpDown } from 'lucide-react';
import { REFERENCE_NOTES_BY_TOPIC } from '../../data/referenceNotesData.js';

function KatexSpan({ tex, display = false }) {
  const html = useMemo(() => {
    try {
      return katex.renderToString(String(tex || ''), {
        throwOnError: false,
        displayMode: display,
      });
    } catch {
      return String(tex || '');
    }
  }, [tex, display]);
  return (
    <span
      className={display ? 'block py-1.5 overflow-x-auto text-[#0F172A]' : 'inline-block align-middle'}
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
}

/**
 * Renders structured paragraph segments containing plain text and inline $...$ KaTeX math.
 */
function RichMathParagraph({ text }) {
  const safeText = typeof text === 'string' ? text : String(text ?? '');
  const parts = useMemo(() => {
    const tokens = [];
    const regex = /\$([^$]+)\$/g;
    let last = 0;
    let match;
    while ((match = regex.exec(safeText)) !== null) {
      if (match.index > last) {
        tokens.push({ type: 'text', value: safeText.slice(last, match.index) });
      }
      tokens.push({ type: 'math', value: match[1] });
      last = regex.lastIndex;
    }
    if (last < safeText.length) {
      tokens.push({ type: 'text', value: safeText.slice(last) });
    }
    return tokens;
  }, [safeText]);

  return (
    <p className="font-sans text-[14px] text-[#334155] leading-[1.5]">
      {parts.map((tok, i) =>
        tok.type === 'math' ? <KatexSpan key={i} tex={tok.value} /> : <span key={i}>{tok.value}</span>
      )}
    </p>
  );
}

/**
 * Unified frosted-glass Reference Notes accordion shared across all 10 topics.
 */
export default function ReferenceNotesView({
  topicId = null,
  title: titleProp,
  subtitle: subtitleProp,
  sections: sectionsProp,
}) {
  const topicEntry = topicId ? REFERENCE_NOTES_BY_TOPIC[topicId] : null;
  const sectionsFromProp = Array.isArray(sectionsProp)
    ? sectionsProp
    : Array.isArray(sectionsProp?.sections)
    ? sectionsProp.sections
    : [];

  const title =
    titleProp ||
    topicEntry?.title ||
    (!Array.isArray(sectionsProp) && sectionsProp?.title) ||
    'Reference Notes';
  const subtitle =
    subtitleProp ||
    topicEntry?.subtitle ||
    (!Array.isArray(sectionsProp) && sectionsProp?.subtitle) ||
    'Expand any section to review definitions, equations, and properties.';
  const sections =
    sectionsFromProp.length > 0
      ? sectionsFromProp
      : Array.isArray(topicEntry?.sections)
      ? topicEntry.sections
      : [];

  const [openIds, setOpenIds] = useState(() => {
    const init = {};
    sections.forEach((s, idx) => {
      init[s.id] = idx < 2;
    });
    return init;
  });

  useEffect(() => {
    const init = {};
    sections.forEach((s, idx) => {
      init[s.id] = idx < 2;
    });
    setOpenIds(init);
  }, [topicId, sections.length]);

  const allExpanded = sections.length > 0 && sections.every((s) => openIds[s.id]);

  const toggleSection = (id) => {
    setOpenIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const toggleAll = () => {
    const nextState = !allExpanded;
    setOpenIds(Object.fromEntries(sections.map((s) => [s.id, nextState])));
  };

  return (
    <div className="space-y-4">
      <div className="bg-[#FFFFFF] border border-[#E2E8F0] rounded-2xl shadow-[0_4px_16px_rgba(15,23,42,0.05)] px-5 py-3.5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="font-title text-[17px] font-semibold leading-[1.25] text-[#0F172A] tracking-[-0.01em]">{title}</h3>
          <p className="font-sans text-[14px] text-[#475569] leading-[1.5] mt-0.5">{subtitle}</p>
        </div>
        <button
          type="button"
          onClick={toggleAll}
          className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full bg-[#EDE9FE] hover:bg-[#DDD6FE] font-sans text-[13px] font-medium text-[#6D28D9] transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7C3AED]"
        >
          <ChevronsUpDown className="w-3.5 h-3.5" />
          <span>{allExpanded ? 'Collapse All' : 'Expand All'}</span>
        </button>
      </div>

      <div className="space-y-3">
        {sections.map((sec, idx) => {
          const isOpen = Boolean(openIds[sec.id]);
          const num = sec.number || String(idx + 1).padStart(2, '0');
          return (
            <section
              key={sec.id}
              className="glass-panel rounded-3xl overflow-hidden text-[#0F172A]"
            >
              <button
                type="button"
                onClick={() => toggleSection(sec.id)}
                aria-expanded={isOpen}
                className="w-full px-5 py-3.5 flex items-center justify-between gap-4 text-left hover:bg-[#F1F5F9] transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#7C3AED]"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2.5">
                    <span className="text-[14px] font-mono font-medium text-[#7C3AED] tabular-nums">
                      {num}.
                    </span>
                    <h4 className="font-title text-[17px] font-semibold leading-[1.25] text-[#334155] truncate">{sec.title}</h4>
                  </div>
                  {sec.summary && (
                    <p className="font-sans text-[14px] text-[#64748B] leading-[1.5] mt-0.5 truncate">{sec.summary}</p>
                  )}
                </div>
                <ChevronDown
                  className={`w-4 h-4 text-[#334155] shrink-0 transition-transform duration-200 ${
                    isOpen ? 'rotate-180 text-[#7C3AED]' : 'rotate-0'
                  }`}
                />
              </button>

              {isOpen && (
                <div className="px-5 pb-5 pt-3.5 border-t border-[#E2E8F0] space-y-3">
                  {Array.isArray(sec.paragraphs) &&
                    sec.paragraphs.map((p, pIdx) => <RichMathParagraph key={pIdx} text={p} />)}

                  {Array.isArray(sec.equations) &&
                    sec.equations.map((eq, eIdx) => (
                      <div
                        key={eIdx}
                        className="glass-row rounded-2xl px-4 py-3"
                      >
                        {eq.label && (
                          <div className="font-sans text-[14px] font-medium text-[#475569] mb-1">
                            {eq.label}
                          </div>
                        )}
                        <KatexSpan display tex={eq.tex} />
                      </div>
                    ))}

                  {Array.isArray(sec.cards) && sec.cards.length > 0 && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 pt-1">
                      {sec.cards.map((card, cIdx) => (
                        <div
                          key={cIdx}
                          className="glass-row rounded-2xl p-3.5 space-y-1"
                        >
                          <div className="font-title text-[17px] font-semibold leading-[1.25] text-[#334155]">{card.title}</div>
                          <RichMathParagraph text={card.text} />
                        </div>
                      ))}
                    </div>
                  )}

                  {Array.isArray(sec.bullets) && sec.bullets.length > 0 && (
                    <ul className="list-disc pl-5 space-y-1 font-sans text-[14px] text-[#334155] leading-[1.5]">
                      {sec.bullets.map((b, bIdx) => (
                        <li key={bIdx}>
                          <RichMathParagraph text={b} />
                        </li>
                      ))}
                    </ul>
                  )}

                  {sec.table && (
                    <div className="overflow-x-auto rounded-2xl border border-[#E2E8F0] bg-[#FFFFFF]">
                      <table className="w-full text-left border-collapse font-sans text-[14px]">
                        <thead>
                          <tr className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-[#0F172A]">
                            {sec.table.headers.map((h, hIdx) => (
                              <th key={hIdx} className="py-2 px-3 font-semibold whitespace-nowrap">
                                {h}
                              </th>
                            ))}
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#E2E8F0] text-[#334155]">
                          {sec.table.rows.map((row, rIdx) => (
                            <tr key={rIdx}>
                              {row.map((cell, cIdx) => (
                                <td key={cIdx} className="py-2 px-3 align-middle">
                                  {cell.startsWith('$') && cell.endsWith('$') ? (
                                    <KatexSpan tex={cell.slice(1, -1)} />
                                  ) : (
                                    <span className={cIdx === 0 ? 'font-semibold text-[#0F172A]' : ''}>
                                      {cell}
                                    </span>
                                  )}
                                </td>
                              ))}
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                  {sec.customContent}
                </div>
              )}
            </section>
          );
        })}
      </div>
    </div>
  );
}
