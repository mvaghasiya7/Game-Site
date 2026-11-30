/**
 * RTViasContactsChallenge.jsx
 * ===========================
 * Interactive challenge for Level 3 (rt-3): Vias and Contacts.
 */

import React, { useState } from 'react';
import {
  validateRTViasContacts,
  CORRECT_VIA_ENCLOSURE_ID,
  CORRECT_REDUNDANT_VIA_ID,
} from './validators/validateRTViasContacts.js';
import { METAL_LAYERS, VIA_RESISTANCE_OHM } from '../../engine/routingEngine.js';
import RoutingLessonGuide from './RoutingLessonGuide.jsx';
import './RTViasContactsChallenge.css';
import './RoutingShared.css';

export default function RTViasContactsChallenge({ level, kingdom, onVerify, alreadyCompleted }) {
  const [singleViaResistanceAns, setSingleViaResistanceAns] = useState('');
  const [doubleViaResistanceAns, setDoubleViaResistanceAns] = useState('');
  const [viaEnclosureNm, setViaEnclosureNm] = useState(5); // Starts violating 10 nm DRC rule
  const [maskShiftNm, setMaskShiftNm] = useState(10);      // Simulated lithography overlay shift
  const [showDoubleVia, setShowDoubleVia] = useState(true);
  const [enclosureConcept, setEnclosureConcept] = useState('');
  const [redundantViaConcept, setRedundantViaConcept] = useState('');
  const [validationResult, setValidationResult] = useState(null);

  const minEnclosureNm = METAL_LAYERS.M1.minEnclosureUm * 1000; // 10 nm
  const isDrcClean = viaEnclosureNm >= minEnclosureNm;
  const isShiftCovered = viaEnclosureNm >= maskShiftNm;

  const handleSubmit = (e) => {
    e.preventDefault();
    const result = validateRTViasContacts({
      singleViaResistanceAns,
      doubleViaResistanceAns,
      viaEnclosureNm: Number(viaEnclosureNm),
      enclosureConcept,
      redundantViaConcept,
    });
    setValidationResult(result);
    if (result.passed && onVerify) {
      onVerify(result);
    }
  };

  // Visual mapping: 1 nm -> 1.6 px for enclosure overhang in SVG
  const viaWidthPx = 44;
  const overhangPx = viaEnclosureNm * 1.6;
  const padWidthPx = viaWidthPx + 2 * overhangPx;
  const shiftPx = maskShiftNm * 1.6;

  return (
    <div className="rt-vias-challenge">
      <div className="combseq-concept-box">
        <h3 className="combseq-heading">
          🕳️ Vias &amp; Contacts: Inter-Layer Transitions, Enclosure &amp; Yield
        </h3>
        <p className="combseq-desc">
          Because adjacent routing layers alternate between horizontal and vertical tracks, every wire turn requires a vertical copper plug called a <strong>Via</strong> (or <em>Contact</em> down to silicon diffusion/gate).
          While copper wires have low resistance per square, narrow via plugs introduce concentrated resistance ({VIA_RESISTANCE_OHM.VIA1} &Omega; per Via1) and pose lithographic misalignment hazards.
        </p>
      </div>

      <RoutingLessonGuide
        title="Via Physics & DFM Yield — Pipeline, Formulas & Debug Guide"
        conceptMeaning="Vias vertically connect overlapping metal layers across insulating oxide. Via enclosure is the extra metal overhang around the via cut needed to guarantee full contact under mask alignment shifts."
        whyItMatters="Excessive via chains slow critical timing paths due to stacked series resistance. Worse, insufficient metal enclosure creates open-circuit voids when lithography masks shift by ±8–12 nm during fabrication, killing chip yield."
        inputsFromPrevStages="Receives Placed standard-cell M1 access pins, Via technology resistance & enclosure tables (LEF/DRC deck), and critical-path net weights from CTS/STA."
        physicalChanges="Detailed router inserts Via1–Via5 cuts at track intersections, pads wire ends with metal enclosures, and runs post-route multi-cut redundant via replacement scripts."
        exitChecks="Zero minimum via-enclosure DRC errors (>= 10 nm rule in our educational stack), zero uncontacted vias, high double-via conversion rate (> 90%) for yield & electromigration safety."
        formulas={[
          {
            label: 'Series Single-Via vs Parallel Double-Via Resistance',
            equation: 'R_single_chain = N × R_via   |   R_double_chain = N × (R_via / 2)',
            units: 'R_via = 5 Ω (Via1), N = number of layer transitions → Ω',
          },
          {
            label: 'Symmetric Metal-Over-Via Enclosure Margin',
            equation: 'Enclosure = (Width_metal_pad - Width_via_cut) / 2',
            units: 'nm or µm (Foundry rule here: Enclosure >= 10 nm = 0.010 µm)',
          },
        ]}
        workedExample="A path crossing 4 Via1 transitions in series adds 4 × 5 Ω = 20 Ω (nearly equal to 8 µm of thin M1 wire!). Doubling each cut puts two 5 Ω vias in parallel per transition (2.5 Ω each), reducing total via chain resistance to 4 × 2.5 Ω = 10 Ω while providing defect redundancy."
        commonMistakes={[
          {
            mistake: 'Adding wire segments in two adjacent layers (M1 and M2) without placing a via at the intersection.',
            fix: 'Insulated oxide separates metal layers! Without a Via cut, crossing wires do not electrically connect — creating an open circuit.',
          },
          {
            mistake: 'Leaving minimum 0–5 nm metal extension around a via edge.',
            fix: 'Ensure metal enclosure extends beyond the via by at least the foundry minimum (>= 10 nm / 0.010 µm) to absorb photolithographic overlay tolerances.',
          },
        ]}
        disclosure="Uses simplified lumped via resistance (5 Ω for Via1) and 1D misalignment geometry check; real foundries check 2D asymmetric end-of-line vs side enclosure and EM rules."
      />

      {/* Interactive Via Architecture & Enclosure Misalignment Simulator */}
      <div className="card combseq-card">
        <div className="rt-workbench-bar" style={{ marginBottom: '0.85rem' }}>
          <div>
            <span className="badge badge--available">Interactive Via Enclosure &amp; Lithography Experiment</span>
          </div>
          <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
            <span className={`rt-stat-pill ${isDrcClean ? 'rt-stat-pill--pass' : 'rt-stat-pill--fail'}`}>
              Enclosure: {viaEnclosureNm} nm ({(viaEnclosureNm / 1000).toFixed(3)} µm) — {isDrcClean ? 'DRC PASS (>= 10 nm)' : 'DRC VIOLATION (< 10 nm)'}
            </span>
            <button
              type="button"
              className={`rt-guide__tab ${showDoubleVia ? 'active' : ''}`}
              onClick={() => setShowDoubleVia((prev) => !prev)}
            >
              View: {showDoubleVia ? 'Double Via (2.5 Ω)' : 'Single Via (5.0 Ω)'}
            </button>
          </div>
        </div>

        <div className="dff-schematic-wrapper">
          <svg viewBox="0 0 600 215" style={{ width: '100%', maxWidth: '600px' }}>
            <rect x="10" y="10" width="580" height="195" fill="#0f172a" rx="6" />

            {/* Left Half: Cross Section */}
            <text x="160" y="28" fill="#94a3b8" fontSize="10" fontWeight="700" textAnchor="middle">
              Vertical Cross-Section (M1 &rarr; Via1 &rarr; M2)
            </text>
            <rect x="65" y="42" width="190" height="24" fill="#ec4899" rx="2" />
            <text x="160" y="58" fill="#ffffff" fontSize="9.5" fontWeight="700" textAnchor="middle">Metal 2 (Vertical)</text>

            {showDoubleVia ? (
              <g>
                <rect x="120" y="66" width="24" height="38" fill="#f59e0b" stroke="#ffffff" strokeWidth="1" />
                <text x="132" y="88" fill="#0f172a" fontSize="8" fontWeight="800" textAnchor="middle">V1</text>
                <rect x="176" y="66" width="24" height="38" fill="#f59e0b" stroke="#ffffff" strokeWidth="1" />
                <text x="188" y="88" fill="#0f172a" fontSize="8" fontWeight="800" textAnchor="middle">V1</text>
              </g>
            ) : (
              <g>
                <rect x="145" y="66" width="30" height="38" fill="#f59e0b" stroke="#ffffff" strokeWidth="1" />
                <text x="160" y="88" fill="#0f172a" fontSize="8" fontWeight="800" textAnchor="middle">VIA1</text>
              </g>
            )}

            <rect x="85" y="104" width="150" height="24" fill="#38bdf8" rx="2" />
            <text x="160" y="120" fill="#0f172a" fontSize="9.5" fontWeight="700" textAnchor="middle">Metal 1 (Horizontal)</text>

            <text x="160" y="155" fill={showDoubleVia ? '#34d399' : '#fbbf24'} fontSize="9.5" fontWeight="700" textAnchor="middle">
              {showDoubleVia
                ? 'Parallel Double Via: 2.5 Ω/transition (yield safe)'
                : 'Single Via: 5.0 Ω/transition (higher defect risk)'}
            </text>

            {/* Divider */}
            <line x1="315" y1="20" x2="315" y2="190" stroke="#334155" strokeDasharray="3 3" />

            {/* Right Half: Top-Down Mask Shift & Enclosure Simulation */}
            <text x="455" y="28" fill="#94a3b8" fontSize="10" fontWeight="700" textAnchor="middle">
              Top-Down Mask Alignment Simulation
            </text>

            {/* Metal 1 landing pad centered at x=455, y=95 */}
            <rect
              x={455 - padWidthPx / 2}
              y={70}
              width={padWidthPx}
              height={50}
              fill="#38bdf8"
              opacity="0.85"
              stroke={isDrcClean ? '#34d399' : '#ef4444'}
              strokeWidth="2.5"
              rx="2"
            />
            <text x="455" y="62" fill="#bae6fd" fontSize="8.5" textAnchor="middle">
              M1 Landing Pad (Enclosure = {viaEnclosureNm} nm)
            </text>

            {/* Via cut shifted right by maskShiftNm */}
            <rect
              x={455 - viaWidthPx / 2 + shiftPx}
              y={78}
              width={viaWidthPx}
              height={34}
              fill={isShiftCovered ? '#f59e0b' : '#ef4444'}
              stroke="#ffffff"
              strokeWidth="1.5"
            />
            <text x={455 + shiftPx} y={99} fill="#0f172a" fontSize="8.5" fontWeight="800" textAnchor="middle">
              VIA (+{maskShiftNm}nm)
            </text>

            <text
              x="455"
              y="150"
              fill={isDrcClean && isShiftCovered ? '#34d399' : '#fca5a5'}
              fontSize="9.5"
              fontWeight="700"
              textAnchor="middle"
            >
              {isDrcClean
                ? (isShiftCovered
                    ? `✓ Full contact preserved under ${maskShiftNm} nm shift`
                    : `DRC >= 10nm met, marginal under ${maskShiftNm}nm shift`)
                : `✗ ENCLOSURE TOO SMALL (${viaEnclosureNm}nm < 10nm): Void risk!`}
            </text>
            <text x="455" y="170" fill="#94a3b8" fontSize="8.5" textAnchor="middle">
              Adjust Metal Enclosure slider below &gt;= 10 nm to clear DRC
            </text>
          </svg>
        </div>

        {/* Interactive Geometry Controls */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(230px, 1fr))', gap: '1.25rem', marginTop: '1rem' }}>
          <div>
            <label className="accum-port-label">
              Metal Enclosure Overhang Margin: <strong>{viaEnclosureNm} nm</strong> ({(viaEnclosureNm / 1000).toFixed(3)} µm)
            </label>
            <input
              type="range"
              min="0"
              max="30"
              step="1"
              value={viaEnclosureNm}
              onChange={(e) => setViaEnclosureNm(Number(e.target.value))}
              style={{ width: '100%' }}
              aria-label="Metal enclosure margin in nanometers"
            />
            <span className="rt-hint-text">Foundry minimum rule: &ge; 10 nm (recommended &ge; 15 nm)</span>
          </div>

          <div>
            <label className="accum-port-label">
              Test Photolithography Mask Shift: <strong>{maskShiftNm} nm</strong>
            </label>
            <input
              type="range"
              min="0"
              max="18"
              step="2"
              value={maskShiftNm}
              onChange={(e) => setMaskShiftNm(Number(e.target.value))}
              style={{ width: '100%' }}
              aria-label="Simulated lithography alignment shift"
            />
            <span className="rt-hint-text">Simulates scanner overlay drift between M1 &amp; Via1 masks</span>
          </div>
        </div>
      </div>

      {/* Step 1: Resistance Calculations */}
      <div className="card combseq-card">
        <h4 className="dff-challenge__section-title">
          📋 Step 1: Calculate Via Chain Parasitic Resistance
        </h4>
        <p className="rt-hint-text">
          A critical interconnect path traverses <strong>4 Via1 layer transitions</strong> in series.
          Each single via cut has a parasitic resistance of <strong>{VIA_RESISTANCE_OHM.VIA1} &Omega;</strong>.
        </p>

        <div style={{ display: 'flex', gap: '1.5rem', flexWrap: 'wrap', marginTop: '1rem' }}>
          <div>
            <label className="accum-port-label">Total Resistance with 4 Single Vias (&Omega;):</label>
            <input
              type="number"
              placeholder="e.g. 20"
              className="syn-opt-input"
              value={singleViaResistanceAns}
              onChange={(e) => setSingleViaResistanceAns(e.target.value)}
            />
          </div>

          <div>
            <label className="accum-port-label">Total Resistance with 4 Double Vias (&Omega;):</label>
            <input
              type="number"
              placeholder="e.g. 10"
              className="syn-opt-input"
              value={doubleViaResistanceAns}
              onChange={(e) => setDoubleViaResistanceAns(e.target.value)}
            />
          </div>
        </div>
      </div>

      {/* Step 2: DRC Via Enclosure */}
      <div className="dff-challenge__concept-section">
        <h4 className="dff-challenge__section-title">
          📐 Step 2: DRC Via Enclosure Rules
        </h4>
        <div className="mux-quiz-prompt">
          Based on your interactive enclosure experiment above, why do foundry design rules mandate that metal wires extend beyond the via boundary by a minimum enclosure margin (&ge; 10 nm)?
        </div>

        <div className="mux-quiz-options-group" role="radiogroup" aria-label="Via enclosure question">
          <label className={`mux-quiz-option ${enclosureConcept === CORRECT_VIA_ENCLOSURE_ID ? 'selected' : ''}`}>
            <input
              type="radio"
              name="encQuiz"
              value={CORRECT_VIA_ENCLOSURE_ID}
              checked={enclosureConcept === CORRECT_VIA_ENCLOSURE_ID}
              onChange={(e) => setEnclosureConcept(e.target.value)}
            />
            <span className="mux-quiz-letter">A</span>
            <span className="mux-quiz-text">
              <strong>Prevent open-circuit failures due to photolithographic mask misalignment:</strong> Small alignment variations between lithography exposures can shift the via cut relative to the metal wire. Adequate enclosure ensures the via remains fully covered by metal, preventing open circuits and high-resistance voids.
            </span>
          </label>

          <label className={`mux-quiz-option ${enclosureConcept === 'opt-enc-irrelevant' ? 'selected' : ''}`}>
            <input
              type="radio"
              name="encQuiz"
              value="opt-enc-irrelevant"
              checked={enclosureConcept === 'opt-enc-irrelevant'}
              onChange={(e) => setEnclosureConcept(e.target.value)}
            />
            <span className="mux-quiz-letter">B</span>
            <span className="mux-quiz-text">
              <strong>Enclosure has no purpose:</strong> Vias do not need to touch the metal wire above them to conduct electricity.
            </span>
          </label>
        </div>
      </div>

      {/* Step 3: Redundant Vias */}
      <div className="dff-challenge__concept-section">
        <h4 className="dff-challenge__section-title">
          🛡️ Step 3: Redundant (Multi-Cut) Via Insertion
        </h4>
        <div className="mux-quiz-prompt">
          Why do physical design signoff flows run automated redundant via insertion scripts after detailed routing?
        </div>

        <div className="mux-quiz-options-group" role="radiogroup" aria-label="Redundant via question">
          <label className={`mux-quiz-option ${redundantViaConcept === CORRECT_REDUNDANT_VIA_ID ? 'selected' : ''}`}>
            <input
              type="radio"
              name="redViaQuiz"
              value={CORRECT_REDUNDANT_VIA_ID}
              checked={redundantViaConcept === CORRECT_REDUNDANT_VIA_ID}
              onChange={(e) => setRedundantViaConcept(e.target.value)}
            />
            <span className="mux-quiz-letter">A</span>
            <span className="mux-quiz-text">
              <strong>Dramatically improves silicon manufacturing yield &amp; reduces electromigration:</strong> Single vias are the leading cause of random particle defect opens. A parallel secondary via ensures electrical connectivity even if one via fails, while cutting current density in half.
            </span>
          </label>

          <label className={`mux-quiz-option ${redundantViaConcept === 'opt-make-slower' ? 'selected' : ''}`}>
            <input
              type="radio"
              name="redViaQuiz"
              value="opt-make-slower"
              checked={redundantViaConcept === 'opt-make-slower'}
              onChange={(e) => setRedundantViaConcept(e.target.value)}
            />
            <span className="mux-quiz-letter">B</span>
            <span className="mux-quiz-text">
              <strong>To intentionally slow down the chip:</strong> Adding extra vias slows signals down to prevent them from arriving too fast.
            </span>
          </label>
        </div>
      </div>

      {validationResult && (
        <div className={`level-page__feedback ${validationResult.passed ? 'level-page__feedback--success' : 'level-page__feedback--error'}`} style={{ marginTop: '1.25rem' }}>
          <strong>{validationResult.passed ? '✓ Vias & Contacts Certified!' : '⚠️ Incomplete Submission:'}</strong> {validationResult.feedback}
        </div>
      )}

      <div style={{ marginTop: '1.75rem', textAlign: 'center' }}>
        <button type="button" className="btn btn--primary btn--lg" onClick={handleSubmit}>
          🕳️ Verify Vias &amp; Enclosures
        </button>
      </div>
    </div>
  );
}
