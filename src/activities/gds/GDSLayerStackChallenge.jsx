/**
 * GDSLayerStackChallenge.jsx
 * ==========================
 * Interactive Level 3 (gds-3): FEOL, MOL, BEOL & Synthetic Tech Layer Stack.
 * Uses `createCmosInverterPreset()` rendered in GDSCanvas alongside `GDSCrossSectionView`,
 * a live Datatype 0 vs 20 mask/pin experiment running `runEducationalLvs`,
 * and checks validated by `validateGDSLayerStack`.
 */

import React, { useMemo, useState } from 'react';
import {
  validateGDSLayerStack,
  CORRECT_FEOL_ID,
  CORRECT_DATATYPE_ID,
  CORRECT_M1_LAYER_ID,
} from './validators/validateGDSLayerStack.js';
import { EDU_LAYER_STACK, TECH_PROFILE_ID } from '../../engine/gds/gdsTechnology.js';
import { cloneLayoutDatabase } from '../../engine/gds/gdsLayoutDb.js';
import { flattenLayout } from '../../engine/gds/gdsHierarchy.js';
import { runEducationalLvs } from '../../engine/gds/gdsConnectivityEngine.js';
import { createCmosInverterPreset } from '../../engine/gds/gdsPresets.js';
import GDSCanvas from '../../pages/GDSStudioPage/components/GDSCanvas.jsx';
import GDSCrossSectionView from '../../pages/GDSStudioPage/components/GDSCrossSectionView.jsx';
import '../../pages/GDSStudioPage/GDSStudioPage.css';
import '../rtl/RTLCombSeqChallenge.css';
import '../rtl/RTLDFFChallenge.css';
import '../rtl/RTLMuxChallenge.css';
import './GDSLayerStackChallenge.css';

export default function GDSLayerStackChallenge({ onVerify }) {
  const [outDatatype, setOutDatatype] = useState(0); // Live experiment: 0 (drawing) vs 20 (pin)
  const [selectedLayerKey, setSelectedLayerKey] = useState('M1');
  const [selectedShapeId, setSelectedShapeId] = useState(null);
  const [fitTrigger, setFitTrigger] = useState(0);

  const [visibleLayers, setVisibleLayers] = useState(() => {
    const m = {};
    Object.keys(EDU_LAYER_STACK).forEach((k) => { m[k] = true; });
    return m;
  });

  const [molLayerAnswer, setMolLayerAnswer] = useState('');
  const [extractedDeviceCount, setExtractedDeviceCount] = useState('');
  const [feolConcept, setFeolConcept] = useState('');
  const [datatypeConcept, setDatatypeConcept] = useState('');
  const [m1LayerChoice, setM1LayerChoice] = useState('');
  const [validationResult, setValidationResult] = useState(null);

  const inverterDb = useMemo(() => {
    const base = cloneLayoutDatabase(createCmosInverterPreset());
    const invShapes = base.cells?.INV_X1?.shapes || [];
    const outBar = invShapes.find((s) => s.id === 'M1_OUT_Y');
    if (outBar) {
      outBar.datatype = outDatatype;
      outBar.purpose = outDatatype === 0 ? 'drawing' : 'pin';
    }
    return base;
  }, [outDatatype]);

  const flatLayout = useMemo(() => flattenLayout(inverterDb), [inverterDb]);
  const lvsRes = useMemo(() => runEducationalLvs(inverterDb), [inverterDb]);

  const presentLayers = useMemo(() => {
    const set = new Set(flatLayout.shapes.map((s) => s.layerKey));
    return Array.from(set);
  }, [flatLayout]);

  const toggleLayer = (key) => {
    setVisibleLayers((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    const result = validateGDSLayerStack({
      feolConcept,
      datatypeConcept,
      m1LayerChoice,
      molLayerAnswer,
      extractedDeviceCount,
    });
    setValidationResult(result);
    if (result.passed && onVerify) {
      onVerify(result);
    }
  };

  const stackRows = Object.values(EDU_LAYER_STACK).sort((a, b) => a.zOrder - b.zOrder);

  return (
    <div className="gds-stack-challenge">
      <div className="combseq-concept-box">
        <h3 className="combseq-heading">
          🥞 CMOS Fabrication Stack: FEOL, MOL, BEOL &amp; Synthetic GDS Layer Numbers
        </h3>
        <p className="combseq-desc">
          Semiconductor wafers are built bottom-up: <strong>FEOL</strong> (wells, active DIFF, POLY gates forming MOSFETs),
          <strong> MOL</strong> (<code>CONTACT</code> tungsten plugs bridging silicon devices up to M1),
          <strong> BEOL</strong> (<code>M1/VIA1/M2/VIA2/M3</code> routing interconnects), and top <strong>PASSIVATION</strong>.
          <strong> Synthetic Profile Notice:</strong> GDS integer pairs like <code>30:0</code> come from a specific foundry/PDK map —
          in PD Playground they belong strictly to the synthetic <code>{TECH_PROFILE_ID}</code> profile, never universal standards.
        </p>
      </div>

      {/* Live CMOS Inverter + Cross-Section Workbench */}
      <div className="card combseq-card">
        <div className="gds3-topbar">
          <div>
            <span className="badge badge--available">Interactive Standard-Cell Stack Explorer (<code>INV_X1</code>)</span>
            <span className="gds3-sub">Inspect NMOS &amp; PMOS poly channels alongside the illustrative 3D film sequence</span>
          </div>
          <div className="gds3-exp-toggle">
            <span><code>M1_OUT_Y</code> Datatype Experiment:</span>
            <button
              type="button"
              data-testid="gds3-dt0-btn"
              className={`gds3-pill-btn ${outDatatype === 0 ? 'active' : ''}`}
              onClick={() => setOutDatatype(0)}
            >
              Datatype 0 (Drawing)
            </button>
            <button
              type="button"
              data-testid="gds3-dt20-btn"
              className={`gds3-pill-btn ${outDatatype === 20 ? 'active warn' : ''}`}
              onClick={() => setOutDatatype(20)}
            >
              Datatype 20 (Pin Only)
            </button>
          </div>
        </div>

        <div className="gds3-split-grid">
          {/* Left: 2D Canvas + Layer Toggles */}
          <div className="gds3-canvas-pane">
            <div className="gds3-layer-bar">
              {stackRows.filter((l) => presentLayers.includes(l.key)).map((l) => (
                <button
                  key={l.key}
                  type="button"
                  className={`gds3-layer-chip ${visibleLayers[l.key] ? 'on' : 'off'}`}
                  style={{ borderColor: l.color }}
                  onClick={() => {
                    toggleLayer(l.key);
                    setSelectedLayerKey(l.key);
                  }}
                >
                  {l.shortName} (L{l.gdsLayer})
                </button>
              ))}
              <button type="button" className="gds3-fit-btn" onClick={() => setFitTrigger((v) => v + 1)}>
                ⊡ Fit
              </button>
            </div>
            <div className="gds3-svg-wrap">
              <GDSCanvas
                flatLayout={flatLayout}
                visibleLayers={visibleLayers}
                showGrid={true}
                showTexts={true}
                showHudFit={false}
                activeTool="select"
                selectedShapeId={selectedShapeId}
                onSelectShape={(sh) => setSelectedShapeId(sh ? sh.id : null)}
                fitTrigger={fitTrigger}
              />
            </div>
            <div className="gds3-lvs-live-box" data-testid="gds3-lvs-readout">
              <strong>Live LVS / Device Extraction (<code>INV_X1</code>):</strong>{' '}
              <span>Extracted MOSFETs: <strong>{lvsRes.extractedDevices.length}</strong> (</span>
              {lvsRes.extractedDevices.map((d) => `${d.type}`).join(' + ') || 'none'}
              <span>) &middot; Connectivity Status: </span>
              <strong className={lvsRes.passed ? 'gds3-lvs-status--pass' : 'gds3-lvs-status--fail'}>
                {lvsRes.passed
                  ? 'PASS (Y connected cleanly)'
                  : `FAIL (${lvsRes.danglingVias.length} dangling contact(s), Y broken — M1_OUT_Y has datatype 20 non-mask purpose!)`}
              </strong>
            </div>
          </div>

          {/* Right: Illustrative Vertical Cross Section */}
          <div className="gds3-xsec-host">
            <GDSCrossSectionView
              presentLayers={presentLayers}
              selectedLayerKey={selectedLayerKey}
              onSelectLayer={setSelectedLayerKey}
            />
          </div>
        </div>
      </div>

      {/* Synthetic Layer Table */}
      <div className="card combseq-card">
        <h4 className="gds3-table-title">📋 <code>{TECH_PROFILE_ID}</code> Synthetic Mask Mapping Reference</h4>
        <div className="gds3-table-scroll">
          <table className="gds3-layer-table">
            <thead>
              <tr>
                <th>Layer Name</th>
                <th>GDS Layer : Drawing DT</th>
                <th>Process Stage</th>
                <th>Role in Physical Chip</th>
              </tr>
            </thead>
            <tbody>
              {stackRows.map((l) => (
                <tr key={l.key} className={selectedLayerKey === l.key ? 'highlight' : ''}>
                  <td><strong>{l.key}</strong> ({l.name})</td>
                  <td><code>{l.gdsLayer} : {l.datatype}</code> (Pin DT: <code>{l.pinDatatype}</code>)</td>
                  <td>{l.subStage}</td>
                  <td>{l.role}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Interactive Lookups */}
      <div className="dff-challenge__concept-section">
        <h4 className="dff-challenge__section-title">🔎 Step 1: Layer Inspection &amp; Device Extraction Readout</h4>
        <div className="gds3-inputs-grid">
          <label className="gds3-input-card">
            <span>1a. Which Middle-of-Line (MOL) layer key bridges <code>DIFF</code>/<code>POLY</code> to <code>M1</code>?</span>
            <input
              type="text"
              className="gds3-text-input"
              data-testid="gds3-mol-input"
              placeholder="e.g. CONTACT"
              value={molLayerAnswer}
              onChange={(e) => setMolLayerAnswer(e.target.value)}
            />
          </label>
          <label className="gds3-input-card">
            <span>1b. How many MOSFET devices (PMOS + NMOS) did LVS extract from <code>INV_X1</code>?</span>
            <input
              type="number"
              min="0"
              step="1"
              className="gds3-text-input"
              data-testid="gds3-device-count-input"
              placeholder="e.g. 2"
              value={extractedDeviceCount}
              onChange={(e) => setExtractedDeviceCount(e.target.value)}
            />
          </label>
        </div>
      </div>

      {/* Concept Questions */}
      <div className="dff-challenge__concept-section">
        <h4 className="dff-challenge__section-title">🔬 Step 2: FEOL vs MOL vs BEOL</h4>
        <div className="mux-quiz-options-group" role="radiogroup" aria-label="FEOL concept">
          <label className={`mux-quiz-option ${feolConcept === CORRECT_FEOL_ID ? 'selected' : ''}`}>
            <input
              type="radio"
              name="feolQuiz"
              value={CORRECT_FEOL_ID}
              checked={feolConcept === CORRECT_FEOL_ID}
              onChange={(e) => setFeolConcept(e.target.value)}
            />
            <span className="mux-quiz-letter">A</span>
            <span className="mux-quiz-text">
              <strong>FEOL fabricates active silicon devices first:</strong> Wells (<code>NWELL</code>), active diffusion (<code>DIFF</code>), gate oxide, and <code>POLY</code> gates are formed before <code>CONTACT</code> (MOL) and metal routing layers (BEOL).
            </span>
          </label>
          <label className={`mux-quiz-option ${feolConcept === 'opt-feol-packaging' ? 'selected' : ''}`}>
            <input
              type="radio"
              name="feolQuiz"
              value="opt-feol-packaging"
              checked={feolConcept === 'opt-feol-packaging'}
              onChange={(e) => setFeolConcept(e.target.value)}
            />
            <span className="mux-quiz-letter">B</span>
            <span className="mux-quiz-text">
              <strong>FEOL is external solder bumping:</strong> FEOL only attaches plastic BGA packages after wafer dicing.
            </span>
          </label>
        </div>
      </div>

      <div className="dff-challenge__concept-section">
        <h4 className="dff-challenge__section-title">🏷️ Step 3: Why Datatype Matters (0 vs 20)</h4>
        <div className="mux-quiz-options-group" role="radiogroup" aria-label="Datatype concept">
          <label className={`mux-quiz-option ${datatypeConcept === CORRECT_DATATYPE_ID ? 'selected' : ''}`}>
            <input
              type="radio"
              name="dtQuiz"
              value={CORRECT_DATATYPE_ID}
              checked={datatypeConcept === CORRECT_DATATYPE_ID}
              onChange={(e) => setDatatypeConcept(e.target.value)}
            />
            <span className="mux-quiz-letter">A</span>
            <span className="mux-quiz-text">
              <strong>Same layer number carries distinct physical vs annotation roles:</strong> Under <code>PDPlayground-Edu130</code>, <code>datatype 0</code> defines etched physical mask material while <code>datatype 20</code> denotes non-mask pin/text metadata (so placing a wire bar on datatype 20 leaves an electrical open!).
            </span>
          </label>
          <label className={`mux-quiz-option ${datatypeConcept === 'opt-datatype-speed' ? 'selected' : ''}`}>
            <input
              type="radio"
              name="dtQuiz"
              value="opt-datatype-speed"
              checked={datatypeConcept === 'opt-datatype-speed'}
              onChange={(e) => setDatatypeConcept(e.target.value)}
            />
            <span className="mux-quiz-letter">B</span>
            <span className="mux-quiz-text">
              <strong>Datatype 20 runs wires 20&times; faster:</strong> Higher datatype numbers automatically double clock speed.
            </span>
          </label>
        </div>
      </div>

      <div className="dff-challenge__concept-section">
        <h4 className="dff-challenge__section-title">🔢 Step 4: Synthetic PDK Layer Map Check</h4>
        <div className="mux-quiz-prompt">
          According to the <code>{TECH_PROFILE_ID}</code> synthetic layer table above, which GDS layer number corresponds to <code>M1</code>?
        </div>
        <div className="mux-quiz-options-group" role="radiogroup" aria-label="M1 layer lookup">
          <label className={`mux-quiz-option ${m1LayerChoice === CORRECT_M1_LAYER_ID ? 'selected' : ''}`}>
            <input
              type="radio"
              name="m1LayerQuiz"
              value={CORRECT_M1_LAYER_ID}
              checked={m1LayerChoice === CORRECT_M1_LAYER_ID}
              onChange={(e) => setM1LayerChoice(e.target.value)}
            />
            <span className="mux-quiz-letter">A</span>
            <span className="mux-quiz-text">
              <strong>Layer 30 (M1)</strong> — a synthetic educational assignment specific to <code>PDPlayground-Edu130</code> (different foundries assign different integers in their `.layermap` files).
            </span>
          </label>
          <label className={`mux-quiz-option ${m1LayerChoice === 'opt-layer-1-m1' ? 'selected' : ''}`}>
            <input
              type="radio"
              name="m1LayerQuiz"
              value="opt-layer-1-m1"
              checked={m1LayerChoice === 'opt-layer-1-m1'}
              onChange={(e) => setM1LayerChoice(e.target.value)}
            />
            <span className="mux-quiz-letter">B</span>
            <span className="mux-quiz-text">
              <strong>Layer 1 (Universal Hardcoded Standard):</strong> Metal 1 is always Layer 1 in every foundry on Earth.
            </span>
          </label>
        </div>
      </div>

      {validationResult && (
        <div
          className={`level-page__feedback ${validationResult.passed ? 'level-page__feedback--success' : 'level-page__feedback--error'}`}
          data-testid="gds3-feedback"
        >
          <strong>{validationResult.passed ? '✓ Layer Stack Mastery Certified!' : '⚠️ Incomplete Submission:'}</strong>{' '}
          {validationResult.feedback}
        </div>
      )}

      <div style={{ marginTop: '1.5rem', textAlign: 'center' }}>
        <button type="button" className="btn btn--primary btn--lg" data-testid="gds3-verify-btn" onClick={handleSubmit}>
          🥞 Verify Layer Stack &amp; Extraction
        </button>
      </div>
    </div>
  );
}
