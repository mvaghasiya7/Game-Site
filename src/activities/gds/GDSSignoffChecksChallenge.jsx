/**
 * GDSSignoffChecksChallenge.jsx
 * ==============================
 * Interactive Level 2 (gds-2): Physical Verification (DRC & Connectivity/LVS).
 * Evaluates a real 3-bug layout (`CHIP_VERIFY_LAB`) live through `runEducationalDrc`
 * and `runEducationalLvs` — no fake toggle certifications!
 */

import React, { useMemo, useState } from 'react';
import {
  validateGDSSignoffChecks,
  CORRECT_SIGNOFF_GATE_ID,
  CORRECT_LVS_ERROR_ID,
} from './validators/validateGDSSignoffChecks.js';
import { EDU_LAYER_STACK, dbuToUm } from '../../engine/gds/gdsTechnology.js';
import { createLayoutDatabase, makeRect, makeText } from '../../engine/gds/gdsLayoutDb.js';
import { flattenLayout } from '../../engine/gds/gdsHierarchy.js';
import { runEducationalDrc } from '../../engine/gds/gdsDrcEngine.js';
import { runEducationalLvs } from '../../engine/gds/gdsConnectivityEngine.js';
import GDSCanvas from '../../pages/GDSStudioPage/components/GDSCanvas.jsx';
import '../../pages/GDSStudioPage/GDSStudioPage.css';
import '../rtl/RTLCombSeqChallenge.css';
import '../rtl/RTLDFFChallenge.css';
import '../rtl/RTLMuxChallenge.css';
import './GDSSignoffChecksChallenge.css';

function buildVerifyLabDb({ narrowWidthNm, spBY1Nm, viaAdded }) {
  const shapes = [
    // NET_A crossing M1 -> (missing VIA1) -> M2
    makeRect('M1_A_SRC', 'M1', 200, 400, 1200, 620),
    makeRect('M2_A_DST', 'M2', 950, 380, 2200, 640),
    // NET_B narrow M1 trace (initially 80 nm < 120 nm min width)
    makeRect('W_NARROW', 'M1', 200, 1000, 1400, 1000 + narrowWidthNm),
    // NET_C parallel M1 trace (initially y1=1170 -> spacing 90 nm < 140 nm min spacing)
    makeRect('W_SP_B', 'M1', 200, spBY1Nm, 1400, spBY1Nm + 160),
  ];

  if (viaAdded) {
    shapes.push(makeRect('V1_NET_A', 'VIA1', 1020, 460, 1120, 560));
  }

  return createLayoutDatabase({
    id: 'verify-lab-gds2',
    title: 'DRC & LVS Repair Lab',
    libraryName: 'PD_VERIFY_LAB',
    topCell: 'CHIP_VERIFY_LAB',
    cells: {
      CHIP_VERIFY_LAB: {
        name: 'CHIP_VERIFY_LAB',
        shapes,
        instances: [],
        texts: [
          makeText('T_A_1', 'M1', 350, 510, 'NET_A'),
          makeText('T_A_2', 'M2', 1900, 510, 'NET_A'),
          makeText('T_B', 'M1', 350, 1040, 'NET_B'),
          makeText('T_C', 'M1', 350, spBY1Nm + 80, 'NET_C'),
        ],
      },
    },
    referenceNetlist: {
      expectedNets: [
        { netName: 'NET_A', pins: ['NET_A'] },
        { netName: 'NET_B', pins: ['NET_B'] },
        { netName: 'NET_C', pins: ['NET_C'] },
      ],
    },
  });
}

export default function GDSSignoffChecksChallenge({ onVerify }) {
  const [narrowWidthNm, setNarrowWidthNm] = useState(80);
  const [spBY1Nm, setSpBY1Nm] = useState(1170);
  const [viaAdded, setViaAdded] = useState(false);
  const [signoffGateConcept, setSignoffGateConcept] = useState('');
  const [lvsErrorConcept, setLvsErrorConcept] = useState('');
  const [selectedShapeId, setSelectedShapeId] = useState(null);
  const [fitTrigger, setFitTrigger] = useState(0);
  const [validationResult, setValidationResult] = useState(null);

  const visibleLayers = useMemo(() => {
    const m = {};
    Object.keys(EDU_LAYER_STACK).forEach((k) => { m[k] = true; });
    return m;
  }, []);

  const layoutDb = useMemo(
    () => buildVerifyLabDb({ narrowWidthNm, spBY1Nm, viaAdded }),
    [narrowWidthNm, spBY1Nm, viaAdded]
  );

  const flatLayout = useMemo(() => flattenLayout(layoutDb), [layoutDb]);
  const drcRes = useMemo(() => runEducationalDrc(layoutDb), [layoutDb]);
  const lvsRes = useMemo(() => runEducationalLvs(layoutDb), [layoutDb]);

  const actualGapNm = spBY1Nm - (1000 + narrowWidthNm);

  const handleSubmit = (e) => {
    e.preventDefault();
    const result = validateGDSSignoffChecks({
      layoutDb,
      signoffGateConcept,
      lvsErrorConcept,
    });
    setValidationResult(result);
    if (result.passed && onVerify) {
      onVerify(result);
    }
  };

  return (
    <div className="gds-signoff-challenge">
      <div className="combseq-concept-box">
        <h3 className="combseq-heading">
          🛡️ Physical Verification: Geometric DRC vs Electrical LVS
        </h3>
        <p className="combseq-desc">
          Manufacturing photolithography masks costs millions of dollars and cannot be patched after tape-out.
          Unlike software bugs, a single sub-minimum metal width (open crack), insufficient track spacing (bridge short),
          or missing inter-layer via (open net) breaks fabricated silicon. Notice the fundamental separation:
          <strong> DRC</strong> checks pure polygon geometry (width, spacing, enclosure), whereas
          <strong> LVS / Connectivity</strong> extracts electrical islands across contacts/vias and compares them against the reference schematic.
          Meanwhile, <strong>STA</strong> requires external Liberty/SDC/SPEF and cannot run on GDS polygons alone.
        </p>
      </div>

      {/* Interactive DRC + LVS Repair Workbench */}
      <div className="card combseq-card">
        <div className="gds-signoff-topbar">
          <div>
            <span className="badge badge--available">Interactive DRC &amp; LVS Repair Lab</span>
            <span className="gds-signoff-sub">Cell: <code>CHIP_VERIFY_LAB</code> (<code>PDPlayground-Edu130</code>)</span>
          </div>
          <div className="gds-signoff-badges">
            <span
              className={`gds2-status-pill ${drcRes.passed ? 'pass' : 'fail'}`}
              data-testid="gds2-drc-status"
            >
              DRC: {drcRes.passed ? 'PASS (0 errors)' : `FAIL (${drcRes.violationCount})`}
            </span>
            <span
              className={`gds2-status-pill ${lvsRes.passed ? 'pass' : 'fail'}`}
              data-testid="gds2-lvs-status"
            >
              LVS: {lvsRes.passed ? 'PASS (3/3 nets)' : `FAIL (${lvsRes.opens.length} open, ${lvsRes.shorts.length} short)`}
            </span>
          </div>
        </div>

        <div className="gds-signoff-grid">
          <div className="gds-signoff-canvas-box">
            <div className="gds-signoff-canvas-bar">
              <span>Live Geometry Viewport ({flatLayout.shapes.length} shapes)</span>
              <button
                type="button"
                className="gds-signoff-fit-btn"
                onClick={() => setFitTrigger((v) => v + 1)}
              >
                ⊡ Fit
              </button>
            </div>
            <div className="gds-signoff-svg">
              <GDSCanvas
                flatLayout={flatLayout}
                visibleLayers={visibleLayers}
                showGrid={true}
                showTexts={true}
                showHudFit={false}
                activeTool="select"
                selectedShapeId={selectedShapeId}
                violations={drcRes.violations}
                onSelectShape={(sh) => setSelectedShapeId(sh ? sh.id : null)}
                fitTrigger={fitTrigger}
              />
            </div>
          </div>

          <div className="gds-signoff-controls-box">
            <h4 className="gds-signoff-ctrl-title">Repair Parameters (Live Engine Recalculation)</h4>

            <label className="gds-ctrl-row">
              <div className="gds-ctrl-hdr">
                <span>1. <code>W_NARROW</code> Width (M1 min required: <strong>120 nm / 0.12 &micro;m</strong>)</span>
                <strong>{narrowWidthNm} nm ({dbuToUm(narrowWidthNm).toFixed(3)} &micro;m)</strong>
              </div>
              <input
                type="range"
                min={60}
                max={200}
                step={20}
                value={narrowWidthNm}
                data-testid="gds2-width-slider"
                onChange={(e) => setNarrowWidthNm(Number(e.target.value))}
              />
            </label>

            <label className="gds-ctrl-row">
              <div className="gds-ctrl-hdr">
                <span>2. <code>W_SP_B</code> Bottom Y (Spacing to <code>W_NARROW</code> min: <strong>140 nm</strong>)</span>
                <strong>{spBY1Nm} nm (Gap: {actualGapNm} nm)</strong>
              </div>
              <input
                type="range"
                min={1150}
                max={1420}
                step={10}
                value={spBY1Nm}
                data-testid="gds2-spacing-slider"
                onChange={(e) => setSpBY1Nm(Number(e.target.value))}
              />
            </label>

            <div className="gds-ctrl-row">
              <div className="gds-ctrl-hdr">
                <span>3. <code>NET_A</code> Inter-Layer Bridge (<code>M1_A_SRC</code> &harr; <code>M2_A_DST</code>)</span>
                <strong>{viaAdded ? 'VIA1 Inserted' : 'VIA1 Missing (Open Net)'}</strong>
              </div>
              <button
                type="button"
                className={`gds-via-toggle-btn ${viaAdded ? 'active' : ''}`}
                data-testid="gds2-toggle-via-btn"
                onClick={() => setViaAdded((prev) => !prev)}
              >
                {viaAdded ? '✓ V1_NET_A Inserted at (1.07, 0.51) µm — Click to Remove' : '+ Insert VIA1 Between M1 and M2'}
              </button>
            </div>

            <div className="gds-live-report" data-testid="gds2-live-diagnostics">
              <strong>Live Engine Findings:</strong>
              {drcRes.violations.length === 0 && lvsRes.passed ? (
                <div className="gds-live-clean">All DRC width/spacing rules clean and all 3 LVS nets connected!</div>
              ) : (
                <ul>
                  {drcRes.violations.map((v, idx) => (
                    <li key={`drc-${idx}`} className="gds-finding-err">
                      [{v.ruleId}] {v.description} (measured {v.measuredValue} {v.units}, need {v.requiredValue})
                    </li>
                  ))}
                  {lvsRes.opens.map((op, idx) => (
                    <li key={`op-${idx}`} className="gds-finding-err">
                      [LVS-OPEN] {op.description || op.reason}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Concept Questions */}
      <div className="dff-challenge__concept-section">
        <h4 className="dff-challenge__section-title">📋 Step 1: Why Zero-Tolerance Signoff?</h4>
        <div className="mux-quiz-prompt">
          Why do physical sign-off gates forbid tape-out even when only one fatal DRC or LVS error remains?
        </div>

        <div className="mux-quiz-options-group" role="radiogroup" aria-label="Signoff gate question">
          <label className={`mux-quiz-option ${signoffGateConcept === CORRECT_SIGNOFF_GATE_ID ? 'selected' : ''}`}>
            <input
              type="radio"
              name="gateQuiz"
              value={CORRECT_SIGNOFF_GATE_ID}
              checked={signoffGateConcept === CORRECT_SIGNOFF_GATE_ID}
              onChange={(e) => setSignoffGateConcept(e.target.value)}
            />
            <span className="mux-quiz-letter">A</span>
            <span className="mux-quiz-text">
              <strong>Irreversible multi-million-dollar mask sets:</strong> A single fatal short or open circuit etched into photomasks breaks every fabricated die on silicon, forcing costly respins and months of schedule slip.
            </span>
          </label>

          <label className={`mux-quiz-option ${signoffGateConcept === 'opt-foundry-fixes-it' ? 'selected' : ''}`}>
            <input
              type="radio"
              name="gateQuiz"
              value="opt-foundry-fixes-it"
              checked={signoffGateConcept === 'opt-foundry-fixes-it'}
              onChange={(e) => setSignoffGateConcept(e.target.value)}
            />
            <span className="mux-quiz-letter">B</span>
            <span className="mux-quiz-text">
              <strong>Foundry engineers automatically fix layout bugs:</strong> The fab silently reroutes your chip before manufacturing masks.
            </span>
          </label>
        </div>
      </div>

      <div className="dff-challenge__concept-section">
        <h4 className="dff-challenge__section-title">🔍 Step 2: Interpreting LVS Open-Net Diagnostics</h4>
        <div className="mux-quiz-prompt">
          In the lab above before inserting <code>VIA1</code>, <code>M1_A_SRC</code> and <code>M2_A_DST</code> overlapped in XY yet LVS flagged <code>NET_A</code> as split/open. What does an LVS open net mean?
        </div>

        <div className="mux-quiz-options-group" role="radiogroup" aria-label="LVS error question">
          <label className={`mux-quiz-option ${lvsErrorConcept === CORRECT_LVS_ERROR_ID ? 'selected' : ''}`}>
            <input
              type="radio"
              name="lvsErrQuiz"
              value={CORRECT_LVS_ERROR_ID}
              checked={lvsErrorConcept === CORRECT_LVS_ERROR_ID}
              onChange={(e) => setLvsErrorConcept(e.target.value)}
            />
            <span className="mux-quiz-letter">A</span>
            <span className="mux-quiz-text">
              <strong>Disconnected physical conductors:</strong> Shapes intended for the same schematic net never electrically bridge through a valid contact/via or continuous metal trace, leaving disconnected floating islands.
            </span>
          </label>

          <label className={`mux-quiz-option ${lvsErrorConcept === 'opt-overclock' ? 'selected' : ''}`}>
            <input
              type="radio"
              name="lvsErrQuiz"
              value="opt-overclock"
              checked={lvsErrorConcept === 'opt-overclock'}
              onChange={(e) => setLvsErrorConcept(e.target.value)}
            />
            <span className="mux-quiz-letter">B</span>
            <span className="mux-quiz-text">
              <strong>Clock frequency is too low:</strong> Open nets simply tell STA to boost clock MHz.
            </span>
          </label>
        </div>
      </div>

      {validationResult && (
        <div
          className={`level-page__feedback ${validationResult.passed ? 'level-page__feedback--success' : 'level-page__feedback--error'}`}
          data-testid="gds2-feedback"
        >
          <strong>{validationResult.passed ? '✓ Physical Verification Passed!' : '⚠️ Verification Incomplete:'}</strong>{' '}
          {validationResult.feedback}
        </div>
      )}

      <div style={{ marginTop: '1.5rem', textAlign: 'center' }}>
        <button type="button" className="btn btn--primary btn--lg" data-testid="gds2-verify-btn" onClick={handleSubmit}>
          🛡️ Verify DRC &amp; LVS Layout Repair
        </button>
      </div>
    </div>
  );
}
