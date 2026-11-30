/**
 * RTSignalIntegrityChallenge.jsx
 * ==============================
 * Interactive challenge for Level 4 (rt-4): Signal Integrity & Crosstalk.
 */

import React, { useState } from 'react';
import {
  validateRTSignalIntegrity,
  CORRECT_CROSSTALK_MITIGATION_ID,
} from './validators/validateRTSignalIntegrity.js';
import {
  computeMitigatedCrosstalk,
  SHIELD_COUPLING_FACTOR,
} from '../../engine/routingEngine.js';
import RoutingLessonGuide from './RoutingLessonGuide.jsx';
import './RTSignalIntegrityChallenge.css';
import './RoutingShared.css';

export default function RTSignalIntegrityChallenge({ level, kingdom, onVerify, alreadyCompleted }) {
  const [parallelLength, setParallelLength] = useState('100');
  const [wireSpacing, setWireSpacing] = useState('0.20');
  const [shieldEnabled, setShieldEnabled] = useState(false);
  const [couplingCapAns, setCouplingCapAns] = useState('');
  const [glitchVoltageAns, setGlitchVoltageAns] = useState('');
  const [mitigationConcept, setMitigationConcept] = useState('');
  const [validationResult, setValidationResult] = useState(null);

  const L = Number(parallelLength) || 100;
  const S = Number(wireSpacing) || 0.20;
  const liveSI = computeMitigatedCrosstalk({
    parallelLengthUm: L,
    spacingUm: S,
    shieldEnabled,
    cGroundFf: 60.0,
    vSupply: 1.0,
    kCoeff: 0.04,
    budgetMv: 50.0,
  });
  const isBudgetMet = !liveSI.isGlitchCritical; // <= 50 mV

  const handleSubmit = (e) => {
    e.preventDefault();
    const result = validateRTSignalIntegrity({
      couplingCapAns,
      glitchVoltageAns,
      mitigationConcept,
      parallelLengthUm: L,
      wireSpacingUm: S,
      shieldEnabled,
    });
    setValidationResult(result);
    if (result.passed && onVerify) {
      onVerify(result);
    }
  };

  // Visual wire geometry scaled cleanly for SVG
  const overlapPx = Math.min(440, Math.max(90, Math.round(L * 2.2)));
  const gapPx = Math.min(82, Math.max(20, Math.round(S * 110)));
  const aggressorY = 42;
  const victimY = aggressorY + 15 + gapPx;

  return (
    <div className="rt-si-challenge">
      <div className="combseq-concept-box">
        <h3 className="combseq-heading">
          ⚡ Signal Integrity &amp; Capacitive Crosstalk Noise
        </h3>
        <p className="combseq-desc">
          In nanoscale copper interconnects, wires are taller than they are wide, creating strong sidewall coupling capacitance (<code>Cc</code>) between adjacent parallel nets.
          When an &ldquo;Aggressor&rdquo; wire switches <code>0 &rarr; Vdd</code>, capacitive charge injection induces a voltage glitch (<code>&Delta;V</code>) onto its neighboring &ldquo;Victim&rdquo; net — risking false logic switching or setup/hold timing pushout.
        </p>
      </div>

      <RoutingLessonGuide
        title="Signal Integrity & Crosstalk — Pipeline, Formulas & Debug Guide"
        conceptMeaning="Crosstalk occurs when rapid voltage transitions on one wire (Aggressor) couple electromagnetically through inter-wire oxide capacitance Cc onto an adjacent trace (Victim)."
        whyItMatters="Sidewall coupling often accounts for 60–80% of total wire capacitance in advanced nodes. Unmitigated crosstalk causes functional glitches (hold/logic corruption) and effective Miller delay slowdown."
        inputsFromPrevStages="Receives clock/data net criticality from CTS & STA, Non-Default Rule (NDR) shielding directives, and routed parallel adjacency pairs."
        physicalChanges="Increases wire spacing (2x/3x NDR), breaks long parallel runs by jogging tracks across layers, upsizes victim drivers, or inserts constant grounded VSS shield traces."
        exitChecks="Crosstalk glitch peak remains below noise budget (<= 50 mV in this lab's signoff rule) and SI-aware post-route STA confirms timing closure across opposing switching windows."
        formulas={[
          {
            label: 'Sidewall Parallel-Wire Coupling Capacitance',
            equation: 'Cc = k × (L_parallel / S_edge)',
            units: 'k = 0.04 fF, L_parallel [µm], S_edge [µm] (edge-to-edge gap) → Cc [fF]',
          },
          {
            label: 'Static Capacitive Divider Victim Noise Glitch',
            equation: 'ΔV = Vdd × [ Cc / (Cc + C_ground) ]',
            units: 'Vdd [V], Cc & C_ground [fF] → ΔV [V] (multiply by 1000 for mV)',
          },
        ]}
        workedExample="At L = 100 µm, S = 0.20 µm, k = 0.04 fF: Cc = 0.04 × (100 / 0.20) = 20.0 fF. With C_ground = 60.0 fF and Vdd = 1.0 V: ΔV = 1.0 × [20 / (20 + 60)] = 0.25 V = 250 mV (violates the 50 mV target!). Doubling spacing halves Cc; adding a VSS shield shunts ~88% of electric field lines to ground (leaving 12% residual fringing)."
        commonMistakes={[
          {
            mistake: 'Treating center-to-center pitch as dielectric gap spacing S.',
            fix: 'Coupling capacitance depends inversely on the oxide gap between wire edges; moving wires closer makes Cc climb steeply.',
          },
          {
            mistake: 'Running high-frequency clock or data buses side-by-side for > 100 µm at 1x minimum spacing.',
            fix: 'Apply NDR double spacing, shorten parallel runs, or shield victim/clock nets with grounded VSS guard traces.',
          },
        ]}
        disclosure={`Static divider upper bound; real SI checks timing windows & Miller factor. VSS shield reduces Cc by educational factor ${Math.round((1 - SHIELD_COUPLING_FACTOR) * 100)}% (residual = ${(SHIELD_COUPLING_FACTOR * 100).toFixed(0)}%).`}
      />

      {/* Interactive Crosstalk Workbench */}
      <div className="card combseq-card">
        <div className="rt-workbench-bar" style={{ marginBottom: '0.85rem' }}>
          <span className="badge badge--available">Interactive Crosstalk Mitigation Workbench</span>
          <div style={{ display: 'flex', gap: '0.45rem', flexWrap: 'wrap' }}>
            <span className="rt-stat-pill">
              Effective Cc: {liveSI.mitigatedCcFf.toFixed(2)} fF
            </span>
            <span className={`rt-stat-pill ${isBudgetMet ? 'rt-stat-pill--pass' : 'rt-stat-pill--fail'}`}>
              Victim Noise &Delta;V: {liveSI.noiseGlitchMv.toFixed(1)} mV {isBudgetMet ? '(SAFE <= 50 mV)' : '(EXCEEDS 50 mV BUDGET)'}
            </span>
          </div>
        </div>

        <div className="dff-schematic-wrapper">
          <svg viewBox="0 0 600 205" style={{ width: '100%', maxWidth: '600px' }}>
            <rect x="10" y="10" width="580" height="185" fill="#0f172a" rx="6" />

            {/* Aggressor Wire */}
            <rect x="80" y={aggressorY} width={overlapPx} height="15" fill="#ef4444" rx="3" />
            <text x="72" y={aggressorY + 11} fill="#fca5a5" fontSize="10" fontWeight="700" textAnchor="end">Aggressor</text>
            <text x={80 + overlapPx + 8} y={aggressorY + 11} fill="#fca5a5" fontSize="8.5">L = {L} µm (0&rarr;1V)</text>

            {/* Optional Grounded VSS Guard Shield */}
            {shieldEnabled ? (
              <g>
                <rect
                  x="80"
                  y={aggressorY + 15 + gapPx / 2 - 5}
                  width={overlapPx}
                  height="10"
                  fill="#10b981"
                  rx="2"
                />
                <text x={80 + overlapPx / 2} y={aggressorY + 15 + gapPx / 2 + 3} fill="#0f172a" fontSize="7.5" fontWeight="800" textAnchor="middle">
                  GND SHIELD (VSS) — SHUNTS 88% COUPLING FIELD
                </text>
              </g>
            ) : (
              Array.from({ length: Math.max(3, Math.floor(overlapPx / 55)) }).map((_, i) => {
                const xPos = 105 + i * 52;
                if (xPos > 75 + overlapPx) return null;
                const midY = aggressorY + 15 + gapPx / 2;
                return (
                  <g key={i}>
                    <line x1={xPos} y1={aggressorY + 15} x2={xPos} y2={midY - 3} stroke="#f59e0b" strokeWidth="1" strokeDasharray="2 2" />
                    <line x1={xPos - 5} y1={midY - 3} x2={xPos + 5} y2={midY - 3} stroke="#f59e0b" strokeWidth="2" />
                    <line x1={xPos - 5} y1={midY + 3} x2={xPos + 5} y2={midY + 3} stroke="#f59e0b" strokeWidth="2" />
                    <line x1={xPos} y1={midY + 3} x2={xPos} y2={victimY} stroke="#f59e0b" strokeWidth="1" strokeDasharray="2 2" />
                  </g>
                );
              })
            )}

            {/* Spacing Label */}
            <text x="72" y={aggressorY + 15 + gapPx / 2 + 3} fill="#fbbf24" fontSize="8.5" fontWeight="700" textAnchor="end">
              S={S.toFixed(2)}µm
            </text>

            {/* Victim Wire */}
            <rect x="80" y={victimY} width={overlapPx} height="15" fill="#0ea5e9" rx="3" />
            <text x="72" y={victimY + 11} fill="#7dd3fc" fontSize="10" fontWeight="700" textAnchor="end">Victim</text>
            <text
              x={80 + overlapPx + 8}
              y={victimY + 11}
              fill={isBudgetMet ? '#34d399' : '#fca5a5'}
              fontSize="9"
              fontWeight="700"
            >
              &Delta;V = {liveSI.noiseGlitchMv.toFixed(1)} mV
            </text>
          </svg>
        </div>

        {/* Interactive Mitigation Controls */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))', gap: '1.1rem', marginTop: '1rem' }}>
          <div>
            <label className="accum-port-label">Parallel Run Length L (µm):</label>
            <input
              type="range"
              min="20"
              max="200"
              step="10"
              value={parallelLength}
              onChange={(e) => setParallelLength(e.target.value)}
              style={{ width: '100%' }}
              aria-label="Parallel run length in micrometers"
            />
            <span className="rt-hint-text">Current: <strong>{L} µm</strong></span>
          </div>

          <div>
            <label className="accum-port-label">Edge-to-Edge Spacing S (µm):</label>
            <input
              type="range"
              min="0.10"
              max="0.80"
              step="0.05"
              value={wireSpacing}
              onChange={(e) => setWireSpacing(e.target.value)}
              style={{ width: '100%' }}
              aria-label="Wire edge spacing in micrometers"
            />
            <span className="rt-hint-text">Current: <strong>{S.toFixed(2)} µm</strong></span>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', justifyContent: 'center' }}>
            <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', cursor: 'pointer', fontWeight: 700, fontSize: '0.88rem', color: '#0f172a' }}>
              <input
                type="checkbox"
                checked={shieldEnabled}
                onChange={(e) => setShieldEnabled(e.target.checked)}
                aria-label="Insert grounded VSS shield wire"
              />
              Insert Grounded VSS Guard Shield
            </label>
            <span className="rt-hint-text" style={{ marginTop: '0.25rem' }}>
              Tune controls above so Victim Noise &Delta;V &le; 50 mV!
            </span>
          </div>
        </div>
      </div>

      {/* Step 1: Coupling Capacitance & Glitch Calculations */}
      <div className="card combseq-card">
        <h4 className="dff-challenge__section-title">
          📋 Step 1: Analytical Verification (Baseline Route)
        </h4>
        <p className="rt-hint-text">
          For the unmitigated baseline route: Parallel length <code>L = 100 µm</code>, Spacing <code>S = 0.20 µm</code>, Coupling coeff <code>k = 0.04 fF</code>,
          Victim Ground Capacitance <code>Cground = 60.0 fF</code>, Supply Voltage <code>Vdd = 1.0 V</code>.<br />
          Calculate the baseline Coupling Capacitance (<code>Cc</code>) and Induced Noise Glitch (<code>&Delta;V</code>).
        </p>

        <div style={{ display: 'flex', gap: '1.5rem', flexWrap: 'wrap', marginTop: '1rem' }}>
          <div>
            <label className="accum-port-label">Coupling Capacitance Cc (fF):</label>
            <input
              type="number"
              placeholder="e.g. 20.0"
              className="syn-opt-input"
              value={couplingCapAns}
              onChange={(e) => setCouplingCapAns(e.target.value)}
            />
          </div>

          <div>
            <label className="accum-port-label">Induced Glitch Voltage &Delta;V (V):</label>
            <input
              type="number"
              step="0.01"
              placeholder="e.g. 0.25"
              className="syn-opt-input"
              value={glitchVoltageAns}
              onChange={(e) => setGlitchVoltageAns(e.target.value)}
            />
          </div>
        </div>
      </div>

      {/* Step 2: Mitigation Concept */}
      <div className="dff-challenge__concept-section">
        <h4 className="dff-challenge__section-title">
          🛡️ Step 2: Physical Design Crosstalk Mitigation
        </h4>
        <div className="mux-quiz-prompt">
          How do physical design engineers fix severe crosstalk noise violations on critical nets during routing optimization?
        </div>

        <div className="mux-quiz-options-group" role="radiogroup" aria-label="Crosstalk mitigation question">
          <label className={`mux-quiz-option ${mitigationConcept === CORRECT_CROSSTALK_MITIGATION_ID ? 'selected' : ''}`}>
            <input
              type="radio"
              name="siMitQuiz"
              value={CORRECT_CROSSTALK_MITIGATION_ID}
              checked={mitigationConcept === CORRECT_CROSSTALK_MITIGATION_ID}
              onChange={(e) => setMitigationConcept(e.target.value)}
            />
            <span className="mux-quiz-letter">A</span>
            <span className="mux-quiz-text">
              <strong>Shielding with VSS Guard Traces &amp; Applying Double Spacing:</strong> Inserting grounded VSS shield wires between the aggressor and victim shunts coupling capacitance to ground, while increasing spacing from 1x to 2x or 3x pitch cuts sidewall capacitance inversely with gap distance.
            </span>
          </label>

          <label className={`mux-quiz-option ${mitigationConcept === 'opt-squeeze-closer' ? 'selected' : ''}`}>
            <input
              type="radio"
              name="siMitQuiz"
              value="opt-squeeze-closer"
              checked={mitigationConcept === 'opt-squeeze-closer'}
              onChange={(e) => setMitigationConcept(e.target.value)}
            />
            <span className="mux-quiz-letter">B</span>
            <span className="mux-quiz-text">
              <strong>Squeeze wires even closer together:</strong> Reducing spacing down to minimum DRC limits cancels all capacitive crosstalk.
            </span>
          </label>
        </div>
      </div>

      {validationResult && (
        <div className={`level-page__feedback ${validationResult.passed ? 'level-page__feedback--success' : 'level-page__feedback--error'}`} style={{ marginTop: '1.25rem' }}>
          <strong>{validationResult.passed ? '✓ Signal Integrity Certified!' : '⚠️ Incomplete Submission:'}</strong> {validationResult.feedback}
        </div>
      )}

      <div style={{ marginTop: '1.75rem', textAlign: 'center' }}>
        <button type="button" className="btn btn--primary btn--lg" onClick={handleSubmit}>
          ⚡ Verify Signal Integrity Solutions
        </button>
      </div>
    </div>
  );
}
