/**
 * RTMetalLayersChallenge.jsx
 * ==========================
 * Interactive challenge for Level 2 (rt-2): Metal Layers.
 */

import React, { useState } from 'react';
import {
  validateRTMetalLayers,
  CORRECT_M2_DIR_ID,
  CORRECT_ALTERNATE_ID,
  CORRECT_GLOBAL_LAYER_ID,
} from './validators/validateRTMetalLayers.js';
import {
  METAL_LAYERS,
  computeWireResistance,
  computeWireCapacitance,
  computeElmoreDelayFromFf,
} from '../../engine/routingEngine.js';
import RoutingLessonGuide from './RoutingLessonGuide.jsx';
import './RTMetalLayersChallenge.css';
import './RoutingShared.css';

export default function RTMetalLayersChallenge({ level, kingdom, onVerify, alreadyCompleted }) {
  const [m2Direction, setM2Direction] = useState('');
  const [alternateConcept, setAlternateConcept] = useState('');
  const [globalLayerChoice, setGlobalLayerChoice] = useState('');
  const [selectedLayer, setSelectedLayer] = useState('M1');
  const [expLengthUm, setExpLengthUm] = useState(140);
  const [validationResult, setValidationResult] = useState(null);

  const lyrMeta = METAL_LAYERS[selectedLayer] || METAL_LAYERS.M1;
  const rSelected = computeWireResistance(selectedLayer, expLengthUm);
  const cSelected = computeWireCapacitance(selectedLayer, expLengthUm);
  const dSelected = computeElmoreDelayFromFf(rSelected, cSelected, 5.0);

  const rM1 = computeWireResistance('M1', expLengthUm);
  const cM1 = computeWireCapacitance('M1', expLengthUm);
  const dM1 = computeElmoreDelayFromFf(rM1, cM1, 5.0);

  const rM5 = computeWireResistance('M5', expLengthUm);
  const cM5 = computeWireCapacitance('M5', expLengthUm);
  const dM5 = computeElmoreDelayFromFf(rM5, cM5, 5.0);

  const handleSubmit = (e) => {
    e.preventDefault();
    const result = validateRTMetalLayers({
      m2Direction,
      alternateConcept,
      globalLayerChoice,
    });
    setValidationResult(result);
    if (result.passed && onVerify) {
      onVerify(result);
    }
  };

  return (
    <div className="rt-layers-challenge">
      <div className="combseq-concept-box">
        <h3 className="combseq-heading">
          🥞 Metal Layer Stack: Pitch, Preferred Direction &amp; Sheet Resistance
        </h3>
        <p className="combseq-desc">
          Modern ASICs use 6 to 15 stacked copper layers separated by low-k oxide dielectrics.
          Bottom layers (<strong>M1, M2</strong>) have fine minimum pitch for dense cell-pin access but high sheet resistance.
          Top layers (<strong>M5, M6</strong>) are wide and thick with ultra-low resistance — reserved for VDD/VSS power grids and long global clock/signal trunks.
        </p>
      </div>

      <RoutingLessonGuide
        title="Metal Stack Hierarchy — Pipeline, Formulas & Design Guidelines"
        conceptMeaning="A BEOL (Back-End-Of-Line) metal stack trades wiring density at the bottom (narrow pitch) for low RC delay and high current capacity at the top (wide, thick copper)."
        whyItMatters="Routing long timing-critical nets or clock trunks on thin M1 creates severe RC delay and electromigration failures, whereas wasting thick M5/M6 tracks on short 2 µm standard-cell hops starves global power/clock resources."
        inputsFromPrevStages="Receives LEF technology rules (preferred directions H/V, pitch, width, R_sheet) from the foundry PDK, placed standard cell M1 pin geometries from Placement, and top-metal clock spines from CTS."
        physicalChanges="Assigns horizontal wire segments to odd layers (M1/M3/M5) and vertical wire segments to even layers (M2/M4/M6), promoting long or timing-critical nets up the metal stack."
        exitChecks="Preferred direction compliance (minimized wrong-way jogs), Non-Default Rules (NDR double-width/spacing) applied on clock/critical nets, and zero layer-stack resource starvation."
        formulas={[
          {
            label: 'Interconnect Wire Resistance',
            equation: 'R_wire = R_sheet × (L / W)',
            units: 'R_sheet [Ω/□], L [µm], W [µm] → R_wire [Ω]',
          },
          {
            label: 'Distributed Wire Elmore Delay',
            equation: 'T_wire = R_wire × (0.5 × C_wire + C_load) / 1000',
            units: 'R_wire [Ω], C [fF] → T_wire [ps]  (with C_wire = c_unit × L)',
          },
        ]}
        workedExample="Compare a 140 µm wire driving C_load = 5 fF: On M1 (W=0.07 µm, R_sheet=0.18 Ω/□): R = 0.18×(140/0.07) = 360 Ω, C = 0.20×140 = 28 fF → Delay = 360×(14 + 5)/1000 = 6.84 ps. On M5 (W=0.28 µm, R_sheet=0.02 Ω/□): R = 0.02×(140/0.28) = 10 Ω, C = 11.2 fF → Delay = 10×(5.6 + 5)/1000 = 0.106 ps (64× faster!)."
        commonMistakes={[
          {
            mistake: 'Routing adjacent layers parallel to each other (M1 and M2 both horizontal).',
            fix: 'Strictly alternate H (odd layers) and V (even layers) so overlapping traces only cross orthogonally, avoiding massive broadside plate capacitance.',
          },
          {
            mistake: 'Keeping long chip-wide buses on thin lower metals.',
            fix: 'Promote long global signals (> 100 µm) to M4–M6 via NDR/layer promotion constraints.',
          },
        ]}
        disclosure="Sheet resistance and per-unit capacitance assume nominal widths and isolated wires; actual 3D resistance includes temperature coeff & via-pillar resistance."
      />

      {/* Layer Stack Table + Interactive RC Experiment */}
      <div className="card combseq-card">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.75rem', flexWrap: 'wrap', gap: '0.5rem' }}>
          <span className="badge badge--available">Interactive 6-Metal Layer RC &amp; Delay Explorer</span>
          <span style={{ fontSize: '0.85rem', color: '#475569' }}>Click any metal layer below to inspect resistance &amp; Elmore delay</span>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.45rem' }}>
          {Object.values(METAL_LAYERS).map((lyr) => {
            const isSel = lyr.name === selectedLayer;
            return (
              <button
                key={lyr.name}
                type="button"
                onClick={() => setSelectedLayer(lyr.name)}
                className="rt-layer-item"
                style={{
                  cursor: 'pointer',
                  textAlign: 'left',
                  outline: isSel ? '2px solid #38bdf8' : 'none',
                  background: isSel ? '#0f172a' : '#1e293b',
                }}
              >
                <span style={{ fontWeight: 800, color: lyr.direction === 'H' ? '#38bdf8' : '#f472b6', minWidth: '80px' }}>
                  {lyr.name} ({lyr.direction})
                </span>
                <span style={{ color: '#e2e8f0', fontSize: '0.82rem' }}>
                  Pitch: {lyr.pitchUm} µm (W={lyr.widthUm} µm)
                </span>
                <span style={{ color: '#e2e8f0', fontSize: '0.82rem' }}>
                  R_sheet: {lyr.rSheetOhm} &Omega;/□ | C: {lyr.cUnitFf} fF/µm
                </span>
                <span style={{ color: '#94a3b8', fontSize: '0.78rem' }}>
                  {lyr.name === 'M1' || lyr.name === 'M2' ? 'Local std-cell pins' : lyr.name === 'M5' || lyr.name === 'M6' ? 'Global clock & power' : 'Intermediate signal routing'}
                </span>
              </button>
            );
          })}
        </div>

        <div className="rt-workbench-bar" style={{ marginTop: '0.9rem' }}>
          <div style={{ flex: '1 1 240px' }}>
            <label className="accum-port-label" style={{ display: 'block', marginBottom: '0.25rem' }}>
              Test Wire Length L: <strong>{expLengthUm} µm</strong> (C_load = 5.0 fF)
            </label>
            <input
              type="range"
              min="20"
              max="300"
              step="10"
              value={expLengthUm}
              onChange={(e) => setExpLengthUm(Number(e.target.value))}
              style={{ width: '100%' }}
            />
          </div>
          <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
            <span className="rt-stat-pill rt-stat-pill--pass">
              Selected {lyrMeta.name}: R = {rSelected} Ω | C = {cSelected} fF | Delay = {dSelected} ps
            </span>
            <span className="rt-stat-pill">
              vs M1: {rM1} Ω ({dM1} ps) | vs M5: {rM5} Ω ({dM5} ps)
            </span>
          </div>
        </div>
      </div>

      {/* Step 1: M2 Preferred Direction Question */}
      <div className="dff-challenge__concept-section">
        <h4 className="dff-challenge__section-title">
          🧭 Step 1: Preferred Routing Direction for Metal 2 (M2)
        </h4>
        <div className="mux-quiz-prompt">
          If Metal 1 (M1) has a horizontal (H) preferred routing direction, what is the preferred routing direction of Metal 2 (M2)?
        </div>

        <div className="mux-quiz-options-group" role="radiogroup" aria-label="M2 direction question">
          <label className={`mux-quiz-option ${m2Direction === CORRECT_M2_DIR_ID ? 'selected' : ''}`}>
            <input
              type="radio"
              name="m2DirQuiz"
              value={CORRECT_M2_DIR_ID}
              checked={m2Direction === CORRECT_M2_DIR_ID}
              onChange={(e) => setM2Direction(e.target.value)}
            />
            <span className="mux-quiz-letter">A</span>
            <span className="mux-quiz-text">
              <strong>Vertical (V):</strong> Successive metal layers alternate between horizontal and vertical preferred directions.
            </span>
          </label>

          <label className={`mux-quiz-option ${m2Direction === 'opt-m2-horizontal' ? 'selected' : ''}`}>
            <input
              type="radio"
              name="m2DirQuiz"
              value="opt-m2-horizontal"
              checked={m2Direction === 'opt-m2-horizontal'}
              onChange={(e) => setM2Direction(e.target.value)}
            />
            <span className="mux-quiz-letter">B</span>
            <span className="mux-quiz-text">
              <strong>Horizontal (H):</strong> All metal layers in an ASIC run in the exact same horizontal direction.
            </span>
          </label>
        </div>
      </div>

      {/* Step 2: Why Alternate Directions */}
      <div className="dff-challenge__concept-section">
        <h4 className="dff-challenge__section-title">
          🛡️ Step 2: Why Do Successive Layers Alternate Preferred Directions?
        </h4>
        <div className="mux-quiz-prompt">
          Why is it vital that adjacent metal layers run in orthogonal directions (H vs V)?
        </div>

        <div className="mux-quiz-options-group" role="radiogroup" aria-label="Alternating directions question">
          <label className={`mux-quiz-option ${alternateConcept === CORRECT_ALTERNATE_ID ? 'selected' : ''}`}>
            <input
              type="radio"
              name="altQuiz"
              value={CORRECT_ALTERNATE_ID}
              checked={alternateConcept === CORRECT_ALTERNATE_ID}
              onChange={(e) => setAlternateConcept(e.target.value)}
            />
            <span className="mux-quiz-letter">A</span>
            <span className="mux-quiz-text">
              <strong>Prevents huge vertical overlap capacitance and enables 2D Manhattan grid routing:</strong> If M1 and M2 both ran horizontally, parallel wires sitting directly on top of each other would form massive parallel-plate capacitors, causing immense delay and crosstalk. Orthogonal routing ensures wires cross at minimal single points.
            </span>
          </label>

          <label className={`mux-quiz-option ${alternateConcept === 'opt-aesthetic' ? 'selected' : ''}`}>
            <input
              type="radio"
              name="altQuiz"
              value="opt-aesthetic"
              checked={alternateConcept === 'opt-aesthetic'}
              onChange={(e) => setAlternateConcept(e.target.value)}
            />
            <span className="mux-quiz-letter">B</span>
            <span className="mux-quiz-text">
              <strong>Aesthetic preference:</strong> Routers alternate directions solely to make chip layout diagrams look symmetrical.
            </span>
          </label>
        </div>
      </div>

      {/* Step 3: Global Layer Selection */}
      <div className="dff-challenge__concept-section">
        <h4 className="dff-challenge__section-title">
          ⚡ Step 3: Layer Allocation for Power Grids &amp; Long Clock Spines
        </h4>
        <div className="mux-quiz-prompt">
          Which metal layers in the stack should be chosen for long global clock spines and power distribution (VDD/VSS rings)?
        </div>

        <div className="mux-quiz-options-group" role="radiogroup" aria-label="Global layer question">
          <label className={`mux-quiz-option ${globalLayerChoice === CORRECT_GLOBAL_LAYER_ID ? 'selected' : ''}`}>
            <input
              type="radio"
              name="globalLyrQuiz"
              value={CORRECT_GLOBAL_LAYER_ID}
              checked={globalLayerChoice === CORRECT_GLOBAL_LAYER_ID}
              onChange={(e) => setGlobalLayerChoice(e.target.value)}
            />
            <span className="mux-quiz-letter">A</span>
            <span className="mux-quiz-text">
              <strong>Top Thick Metals (M5 / M6):</strong> Thick copper layers provide 10&times; to 20&times; lower sheet resistance (0.01 &Omega;/sq vs 0.18 &Omega;/sq), minimizing power supply IR drop and RC delay on critical clock trunks.
            </span>
          </label>

          <label className={`mux-quiz-option ${globalLayerChoice === 'opt-bottom-m1' ? 'selected' : ''}`}>
            <input
              type="radio"
              name="globalLyrQuiz"
              value="opt-bottom-m1"
              checked={globalLayerChoice === 'opt-bottom-m1'}
              onChange={(e) => setGlobalLayerChoice(e.target.value)}
            />
            <span className="mux-quiz-letter">B</span>
            <span className="mux-quiz-text">
              <strong>Thin Bottom Metals (M1 / M2):</strong> Power for the whole chip should always route through thin 0.14 µm wires.
            </span>
          </label>
        </div>
      </div>

      {validationResult && (
        <div className={`level-page__feedback ${validationResult.passed ? 'level-page__feedback--success' : 'level-page__feedback--error'}`} style={{ marginTop: '1.25rem' }}>
          <strong>{validationResult.passed ? '✓ Metal Stack Certified!' : '⚠️ Incomplete Submission:'}</strong> {validationResult.feedback}
        </div>
      )}

      <div style={{ marginTop: '1.75rem', textAlign: 'center' }}>
        <button type="button" className="btn btn--primary btn--lg" onClick={handleSubmit}>
          🥞 Verify Metal Layers
        </button>
      </div>
    </div>
  );
}
