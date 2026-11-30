/**
 * RoutingLessonGuide.jsx
 * ======================
 * Reusable structured engineering briefing for Routing lessons (RT-1 through RT-9).
 * Presents concept depth, ASIC physical design pipeline flow (Placement/CTS -> Routing -> Signoff),
 * exact formulas with units, worked examples, common mistakes/repairs, and honest educational
 * approximation disclosures in a compact, clean tabbed panel.
 */

import React, { useState } from 'react';
import './RoutingShared.css';

export default function RoutingLessonGuide({
  title = 'Engineering Reference Brief',
  conceptMeaning,
  whyItMatters,
  inputsFromPrevStages,
  physicalChanges,
  exitChecks,
  formulas = [],
  workedExample,
  commonMistakes = [],
  disclosure,
  defaultTab = 'overview',
}) {
  const [activeTab, setActiveTab] = useState(defaultTab);

  const tabs = [
    { id: 'overview', label: '1. Concept & Pipeline' },
    { id: 'math', label: '2. Formulas & Worked Example' },
    { id: 'debug', label: '3. Common Mistakes & Fixes' },
  ];

  return (
    <section className="rt-guide" aria-label={title}>
      <div className="rt-guide__header">
        <h4 className="rt-guide__title">
          📘 {title}
        </h4>
        <div className="rt-guide__tabs" role="tablist">
          {tabs.map((tab) => (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={activeTab === tab.id}
              className={`rt-guide__tab ${activeTab === tab.id ? 'active' : ''}`}
              onClick={() => setActiveTab(tab.id)}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      <div className="rt-guide__body" role="tabpanel">
        {activeTab === 'overview' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
            <div>
              <strong>What this means:</strong> {conceptMeaning}
            </div>
            <div>
              <strong>Why it matters in ASIC PD:</strong> {whyItMatters}
            </div>
            <div className="rt-guide__grid">
              <div className="rt-guide__box">
                <div className="rt-guide__box-label">Inputs (Placement &amp; CTS)</div>
                <div>{inputsFromPrevStages}</div>
              </div>
              <div className="rt-guide__box">
                <div className="rt-guide__box-label">Physical Routing Changes</div>
                <div>{physicalChanges}</div>
              </div>
              <div className="rt-guide__box">
                <div className="rt-guide__box-label">Gate Criteria Before Next Stage</div>
                <div>{exitChecks}</div>
              </div>
            </div>
          </div>
        )}

        {activeTab === 'math' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
            {formulas.map((f, idx) => (
              <div key={idx}>
                <div style={{ fontWeight: 700, fontSize: '0.84rem', marginBottom: '0.25rem', color: '#0f172a' }}>
                  {f.label}
                </div>
                <div className="rt-guide__formula">
                  {f.equation}
                  {f.units && (
                    <div style={{ color: '#38bdf8', fontSize: '0.76rem', marginTop: '0.2rem' }}>
                      Units: {f.units}
                    </div>
                  )}
                </div>
              </div>
            ))}
            {workedExample && (
              <div className="rt-guide__box">
                <div className="rt-guide__box-label">Worked Numerical Example</div>
                <div>{workedExample}</div>
              </div>
            )}
          </div>
        )}

        {activeTab === 'debug' && (
          <ul className="rt-mistake-list">
            {commonMistakes.map((item, idx) => (
              <li key={idx}>
                <strong style={{ color: '#b91c1c' }}>Mistake:</strong> {item.mistake}{' '}
                <strong style={{ color: '#047857' }}>Repair:</strong> {item.fix}
              </li>
            ))}
          </ul>
        )}
      </div>

      {disclosure && (
        <div className="rt-guide__disclosure">
          <strong>Educational Model Disclosure:</strong> {disclosure}
        </div>
      )}
    </section>
  );
}
