/**
 * GDSFinalCapstoneChallenge.jsx
 * ==============================
 * Level 5 (gds-5): Final Tape-Out Capstone (`CHIP_TAPEOUT_TOP`).
 * Embeds the real interactive `GDSStudioPage` loaded with all 7 mutually
 * independent seeded bugs, renders a live per-bug diagnostic checklist driven by
 * `runUnifiedVerificationSuite`, verifies genuine binary `.gds` stream round-trip,
 * clearly marks external checks (STA / Extraction / IR-EM) UNAVAILABLE, and awards
 * Educational Tape-Out Readiness via `validateGDSFinalCapstone`.
 */

import React, { useCallback, useMemo, useState } from 'react';
import { useLocation } from 'react-router-dom';
import {
  inspectCapstone,
  withCapstoneSpecification,
  validateGDSFinalCapstone,
  CORRECT_FLOW_SUMMARY_ID,
} from './validators/validateGDSFinalCapstone.js';
import { createTapeoutCapstonePreset } from '../../engine/gds/gdsPresets.js';
import { exportLayoutToGdsBinary, importGdsBinaryToLayout } from '../../engine/gds/gdsStreamBinary.js';
import GDSStudioPage from '../../pages/GDSStudioPage/GDSStudioPage.jsx';
import '../rtl/RTLCombSeqChallenge.css';
import '../rtl/RTLDFFChallenge.css';
import '../rtl/RTLMuxChallenge.css';
import './GDSFinalCapstoneChallenge.css';

export default function GDSFinalCapstoneChallenge({ onVerify }) {
  const location = useLocation();
  const isExplore = location.pathname.startsWith('/explore');
  const [capstoneDb, setCapstoneDb] = useState(() => createTapeoutCapstonePreset());
  const [exportedGdsVerified, setExportedGdsVerified] = useState(false);
  const [exportStatusMsg, setExportStatusMsg] = useState('');
  const [flowSummaryConcept, setFlowSummaryConcept] = useState('');
  const [validationResult, setValidationResult] = useState(null);

  const handleDbChange = useCallback((nextDb) => {
    setValidationResult(null);
    setCapstoneDb(withCapstoneSpecification(nextDb));
    // Invalidate prior binary verification if geometry changes afterward
    setExportedGdsVerified(false);
    setExportStatusMsg('');
  }, []);

  const { suite, correctLayout, missingPins, buses, gateLoadDriven } = useMemo(() => inspectCapstone(capstoneDb), [capstoneDb]);

  // Compute real live repair status for each of the 8 seeded capstone failures (7 geometry/LVS/antenna + CMP density)
  const bugChecklist = useMemo(() => {
    const drcViols = (suite.drcResult?.violations || []).filter((v) => !String(v.ruleId || '').startsWith('DRC-DEN-'));
    const cmpViols = (suite.drcResult?.violations || []).filter((v) => String(v.ruleId || '').startsWith('DRC-DEN-'));
    const shorts = suite.lvsResult?.shorts || [];
    const opens = suite.lvsResult?.opens || [];
    const antViols = suite.antennaResult?.violations || [];

    const connected = name => !missingPins.some(p => p.text === name) && !opens.some(o => o.netName === name);
    // Binary import regenerates shape IDs. Follow the actual extracted conductors.
    const badIds = new Set(drcViols.flatMap(v => v.geometryIds || []));
    const cleanComponent = component => component.nodeIds.every(id => !badIds.has(id));
    const cleanNet = name => connected(name) && suite.lvsResult?.extractedComponents.some(
      component => component.pinLabels.includes(name) && cleanComponent(component)
    );
    const hasFillDrc = drcViols.some((v) => (v.geometryIds || []).some((gid) => String(gid).startsWith('FILL_')));

    return [
      {
        id: 'W_CLK_M1',
        label: '1. DRC-W-M1 (W_CLK_M1 min width >= 0.12 µm)',
        hint: 'Select W_CLK_M1 and increase y2 (e.g. y2 = 4.000 µm).',
        fixed: cleanNet('CLK'),
      },
      {
        id: 'W_BUS_B',
        label: '2. DRC-S-M1 (W_BUS_A vs W_BUS_B spacing >= 0.14 µm)',
        hint: 'Move W_BUS_B up so y1 >= 3.120 µm, y2 = 3.280 µm (stay below VSS rail).',
        fixed: buses.filter(cleanComponent).length >= 2,
      },
      {
        id: 'SHORT_BRIDGE_M1',
        label: '3. LVS Short (SHORT_BRIDGE_M1 joining DATA & RST)',
        hint: 'Select and delete SHORT_BRIDGE_M1.',
        fixed: connected('DATA') && connected('RST') && shorts.length === 0,
      },
      {
        id: 'OUT_VIA1',
        label: '4. LVS Open (W_OUT_M1 <-> W_OUT_M2 missing VIA1)',
        hint: 'Add a 0.10x0.10 µm VIA1 where OUT_M1 overlaps OUT_M2 (e.g. 1.50, 1.80 µm).',
        fixed: connected('OUT'),
      },
      {
        id: 'V1_CTRL',
        label: '5. DRC-ENC-VIA1 (V1_CTRL upper M2 enclosure >= 0.05 µm)',
        hint: 'Extend W_CTRL_M2 left edge x1 from 3.380 µm to 3.340 µm.',
        fixed: cleanNet('CTRL'),
      },
      {
        id: 'W_ANT_M2',
        label: '6. Antenna Ratio (W_ANT_M2 AR <= 300 at M2 etch; M1 and M3 etch also checked)',
        hint: 'Shorten W_ANT_M2 right edge x2 from 5.400 µm down to <= 3.200 µm (e.g. 2.400 µm).',
        fixed: connected('GATE_SIG') && gateLoadDriven && antViols.length === 0 && suite.checks?.ANTENNA?.status === 'PASS',
      },
      {
        id: 'W_BIAS_DATATYPE',
        label: '7. Layer Purpose (W_BIAS_DATATYPE Datatype 20 Pin -> 0 Drawing)',
        hint: 'Select W_BIAS_DATATYPE and switch Datatype to 0 (Drawing).',
        fixed: connected('BIAS_EN'),
      },
      {
        id: 'CMP_FILL',
        label: '8. CMP Windowed Metal Density (M1 20–75%, M2 15–75% across 2×2 µm)',
        hint: 'In Studio Signoff tab, inspect Windowed Density and click "+ DRC-Clean Dummy Fill" (or draw non-overlapping D0 tiles) after fixing circuit bugs.',
        fixed: suite.checks?.DENSITY?.status === 'PASS' && cmpViols.length === 0 && !hasFillDrc && shorts.length === 0,
      },
    ].map(item => ({ ...item, fixed: correctLayout && suite.schemaValid && item.fixed }));
  }, [suite, correctLayout, missingPins, buses, gateLoadDriven]);

  const fixedCount = bugChecklist.filter((b) => b.fixed).length;

  const handleResetCapstone = () => {
    setCapstoneDb(createTapeoutCapstonePreset());
    setExportedGdsVerified(false);
    setExportStatusMsg('');
    setValidationResult(null);
  };

  const handleVerifyBinaryExport = () => {
    setValidationResult(null);
    try {
      const bin = exportLayoutToGdsBinary(capstoneDb);
      const roundTrip = importGdsBinaryToLayout(bin);
      setExportedGdsVerified(true);
      setExportStatusMsg(
        `✓ Binary GDSII stream generated & round-trip verified (${bin.length} bytes, ${Object.keys(roundTrip.db.cells).length} cell structures).`
      );
    } catch (err) {
      setExportedGdsVerified(false);
      setExportStatusMsg(`Export error: ${err.message}`);
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    const result = validateGDSFinalCapstone({
      layoutDb: capstoneDb,
      exportedGdsVerified,
      flowSummaryConcept,
    });
    setValidationResult(result);
    if (result.passed && onVerify) {
      onVerify(result);
    }
  };

  return (
    <div className="gds-capstone-challenge">
      <div className="combseq-concept-box gds-trophy-banner">
        <div className="gds5-banner-top">
          <h3 className="combseq-heading gds5-banner-title">
            🏆 Final Tape-Out Capstone (<code>CHIP_TAPEOUT_TOP</code>)
          </h3>
          <span className="gds5-edu-badge" data-testid="gds5-readiness-label">
            Educational Tape-Out Readiness ({fixedCount}/8 Bugs Fixed)
          </span>
        </div>
        <p className="combseq-desc gds5-banner-desc">
          Bring the complete RTL &rarr; Synthesis &rarr; Floorplanning &rarr; Placement &rarr; CTS &rarr; Routing &rarr; GDSII pipeline
          across the finish line. Inspect and repair all <strong>8 seeded physical, electrical, antenna, datatype, and CMP density violations</strong> inside
          the interactive GDS Layout Studio below, verify binary <code>.gds</code> stream generation, and review why external{' '}
          <code>STA / PEX / IR-EM</code> tools remain outside 2D GDS geometry alone.
        </p>
      </div>

      {/* Live 8-Bug Diagnostic Checklist + External Tool Scope Disclosure */}
      <div className="card combseq-card">
        <div className="gds5-checklist-hdr">
          <span className="badge badge--available">Live Repair Tracker (<code>CHIP_TAPEOUT_TOP</code>)</span>
          <div className="gds5-hdr-actions">
            <span className="gds5-progress-pill" data-testid="gds5-fixed-count">
              {fixedCount} / 8 Seeded Issues Resolved
            </span>
            <button type="button" className="gds5-reset-btn" onClick={handleResetCapstone}>
              ↺ Reset 8 Seeded Bugs
            </button>
          </div>
        </div>

        <div className="gds5-bug-grid" data-testid="gds5-bug-checklist">
          {bugChecklist.map((bug) => (
            <div key={bug.id} className={`gds5-bug-item ${bug.fixed ? 'fixed' : 'open'}`}>
              <div className="gds5-bug-title">
                <span>{bug.fixed ? '✓' : '✗'}</span> {bug.label}
              </div>
              {!bug.fixed && <div className="gds5-bug-hint">{bug.hint}</div>}
            </div>
          ))}
        </div>

        <div className="gds5-unavailable-bar">
          <strong>Honest Tool Boundary:</strong>{' '}
          STA (<code>{suite.checks?.STA?.status}</code>), Parasitic Extraction (<code>{suite.checks?.EXTRACTION?.status}</code>),
          and IR-Drop / EM (<code>{suite.checks?.IR_EM?.status}</code>) require external Liberty/SDC/SPEF/current models and are NEVER faked from GDS shapes alone.
        </div>
      </div>

      {/* Embedded Full Interactive GDS Studio */}
      <div className="gds5-studio-shell" data-testid="gds5-embedded-studio">
        <GDSStudioPage
          isExploreMode={isExplore}
          embedded={true}
          initialPresetId="preset-capstone-soc"
          controlledDb={capstoneDb}
          onDbChange={handleDbChange}
        />
      </div>

      {/* Step 1: Verify Binary GDSII Stream Export */}
      <div className="dff-challenge__concept-section">
        <h4 className="dff-challenge__section-title">💾 Step 1: Generate &amp; Verify Binary <code>.gds</code> Stream Export</h4>
        <div className="gds5-export-box">
          <button
            type="button"
            className={`gds5-verify-export-btn ${exportedGdsVerified ? 'verified' : ''}`}
            data-testid="gds5-verify-export-btn"
            onClick={handleVerifyBinaryExport}
          >
            {exportedGdsVerified ? '✓ Binary .gds Export & Round-Trip Passed' : '⚙️ Generate & Check Binary .gds Stream'}
          </button>
          <span className="gds5-export-msg" data-testid="gds5-export-status">
            {exportStatusMsg || 'Run this check after finishing all 8 layout & CMP fill repairs above.'}
          </span>
        </div>
      </div>

      {/* Step 2: End-to-End ASIC Flow Summary */}
      <div className="dff-challenge__concept-section">
        <h4 className="dff-challenge__section-title">🧭 Step 2: End-to-End ASIC Physical Design Synthesis &amp; Verification Responsibility</h4>
        <div className="mux-quiz-options-group" role="radiogroup" aria-label="Full ASIC flow summary">
          <label className={`mux-quiz-option ${flowSummaryConcept === CORRECT_FLOW_SUMMARY_ID ? 'selected' : ''}`}>
            <input
              type="radio"
              name="flowSummaryQuiz"
              value={CORRECT_FLOW_SUMMARY_ID}
              checked={flowSummaryConcept === CORRECT_FLOW_SUMMARY_ID}
              onChange={(e) => { setValidationResult(null); setFlowSummaryConcept(e.target.value); }}
            />
            <span className="mux-quiz-letter">A</span>
            <span className="mux-quiz-text">
              <strong>RTL &rarr; Synthesis &rarr; Floorplanning &rarr; Placement &rarr; CTS &rarr; Routing &rarr; GDSII Physical Verification:</strong> Every stage refines function into 2D mask geometry, and final signoff closes DRC, LVS, Antenna, ERC, and external SPEF/Liberty STA before releasing verified mask streams (not from GDS alone).
            </span>
          </label>
          <label className={`mux-quiz-option ${flowSummaryConcept === 'opt-wrong-flow' ? 'selected' : ''}`}>
            <input
              type="radio"
              name="flowSummaryQuiz"
              value="opt-wrong-flow"
              checked={flowSummaryConcept === 'opt-wrong-flow'}
              onChange={(e) => { setValidationResult(null); setFlowSummaryConcept(e.target.value); }}
            />
            <span className="mux-quiz-letter">B</span>
            <span className="mux-quiz-text">
              <strong>GDSII replaces RTL and STA:</strong> Once GDSII polygons exist, foundries derive timing slack and RTL logic directly from layer rectangles without Liberty or LVS.
            </span>
          </label>
        </div>
      </div>

      {validationResult && (
        <div
          className={`level-page__feedback ${validationResult.passed ? 'level-page__feedback--success' : 'level-page__feedback--error'}`}
          data-testid="gds5-feedback"
        >
          <strong>
            {validationResult.passed ? '🏆 Educational Tape-Out Readiness Certified!' : '⚠️ Tape-Out Readiness Blocked:'}
          </strong>{' '}
          {validationResult.feedback}
        </div>
      )}

      <div style={{ marginTop: '1.5rem', textAlign: 'center' }}>
        <button type="button" className="btn btn--primary btn--lg" data-testid="gds5-verify-btn" onClick={handleSubmit}>
          🏁 Verify &amp; Submit Capstone Tape-Out
        </button>
      </div>
    </div>
  );
}
