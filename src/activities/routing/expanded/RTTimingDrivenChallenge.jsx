/**
 * RTTimingDrivenChallenge.jsx
 * ===========================
 * RT-9: RC Delay, Timing-Driven Routing & Optimization Challenge.
 */

import React, { useState } from 'react';
import {
  validateRTTimingDriven,
  evaluateRT9Route,
  CORRECT_TIMING_ROUTING_ID,
  RT9_DELAY_BUDGET_PS,
} from '../validators/validateRTTimingDriven.js';
import RoutingLessonGuide from '../RoutingLessonGuide.jsx';
import '../RoutingShared.css';

export default function RTTimingDrivenChallenge({ onVerify }) {
  const [layerPair, setLayerPair] = useState('M1-M2');
  const [routeTopology, setRouteTopology] = useState('detour');
  const [doubleVia, setDoubleVia] = useState(false);
  const [elmoreCalcAns, setElmoreCalcAns] = useState('');
  const [timingConcept, setTimingConcept] = useState('');
  const [validationResult, setValidationResult] = useState(null);

  const liveEval = evaluateRT9Route({ layerPair, routeTopology, doubleVia });
  const { metrics, slackPs, timingMet } = liveEval;

  const handleSubmit = (e) => {
    e.preventDefault();
    const res = validateRTTimingDriven({
      layerPair,
      routeTopology,
      doubleVia,
      elmoreCalcAns,
      timingConcept,
    });
    setValidationResult(res);
    if (res.passed && onVerify) {
      onVerify(res);
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
      <div className="combseq-concept-box">
        <h3 className="combseq-heading">
          ⏱️ RT-9: RC Delay, Timing-Driven Routing &amp; Path Optimization
        </h3>
        <p className="combseq-desc">
          Close setup timing on a critical 240 µm launch-to-capture path (<code>C_load = 8.0 fF</code>, <code>R_driver = 120 &Omega;</code>, remaining interconnect delay budget: <strong>&le; {RT9_DELAY_BUDGET_PS.toFixed(1)} ps</strong>).
          Experiment with <strong>layer promotion</strong>, <strong>wire detour elimination</strong>, and <strong>double-via resistance reduction</strong> to maximize setup slack!
        </p>
      </div>

      <RoutingLessonGuide
        title="Timing-Driven Routing & Elmore RC — Pipeline, Formulas & Debug"
        conceptMeaning="Timing-driven routers sort nets by STA timing criticality (slack). Critical nets route first along direct shortest paths on thicker upper metals to slash R_wire and Elmore RC delay."
        whyItMatters="Notice Elmore wire delay grows quadratically with wire length (R ∝ L and C ∝ L => R×C ∝ L²)! Promoting a 240 µm critical path from M1/M2 to M5/M6 cuts sheet resistance by 9–15×."
        inputsFromPrevStages="Receives critical path timing slacks from STA/CTS, cell driver resistance models (.lib), and RC parasitic tables per metal layer."
        physicalChanges="Routes negative-slack nets first along shortest Steiner trunks, promotes segments to M4–M6, and minimizes series vias or applies double vias."
        exitChecks="Post-route extracted SPEF + STA Worst Negative Slack (WNS >= 0 ps), Total Negative Slack (TNS = 0), max slew <= spec."
        formulas={[
          {
            label: 'Distributed Wire & Driver Elmore Delay',
            equation: 'T_total = [ R_driver × (C_wire + C_load) + (R_wire + R_via) × (0.5 × C_wire + C_load) ] / 1000',
            units: 'R [Ω], C [fF] → T_total [ps]  (Notice 1 Ω × 1 fF = 0.001 ps)',
          },
        ]}
        workedExample="Check a bare wire with R_wire = 100 Ω, C_wire = 20 fF, driving C_load = 5 fF (R_driver = 0, no vias): T_elmore = 100 × (0.5 × 20 + 5) / 1000 = 100 × 15 / 1000 = 1.50 ps."
        commonMistakes={[
          {
            mistake: 'Routing critical setup-sensitive paths last, forcing long detours around already congested lower layers.',
            fix: 'Always prioritize critical nets early with direct topology and promote to upper low-R metals.',
          },
          {
            mistake: 'Confusing pF vs fF units inside Elmore RC formulas (off by 1000×!).',
            fix: 'Verify unit conversion cleanly: Ω × pF = ps, whereas (Ω × fF) / 1000 = ps.',
          },
        ]}
        disclosure="Slack = Delay_Budget - T_elmore uses first-order distributed RC calculation with midpoint via approximation; production signoff STA uses CCS waveform moment matching."
      />

      {/* Interactive Timing-Driven Routing Optimizer */}
      <div className="card combseq-card">
        <div className="rt-workbench-bar" style={{ marginBottom: '0.85rem' }}>
          <span className="badge badge--available">Critical Interconnect RC &amp; Timing Workbench</span>
          <div style={{ display: 'flex', gap: '0.45rem', flexWrap: 'wrap' }}>
            <span className="rt-stat-pill">Wirelength: {metrics.totalWirelengthUm} µm</span>
            <span className="rt-stat-pill">Total R: {metrics.totalResistanceOhm} &Omega; (Via: {metrics.viaResistanceOhm} &Omega;)</span>
            <span className="rt-stat-pill">C_wire: {metrics.wireCapFf} fF</span>
            <span className={`rt-stat-pill ${timingMet ? 'rt-stat-pill--pass' : 'rt-stat-pill--fail'}`}>
              Delay: {metrics.elmoreDelayPs.toFixed(2)} ps | Slack: {slackPs >= 0 ? '+' : ''}{slackPs.toFixed(2)} ps {timingMet ? '(MET)' : '(VIOLATION!)'}
            </span>
          </div>
        </div>

        {/* SVG Path Visualization */}
        <div className="dff-schematic-wrapper">
          <svg viewBox="0 0 560 205" style={{ width: '100%', maxWidth: '560px' }}>
            <rect x="0" y="0" width="560" height="205" fill="#0f172a" rx="6" />
            {/* Driver FF & Capture FF */}
            <rect x="36" y="34" width="66" height="40" fill="#1e293b" stroke="#38bdf8" strokeWidth="2" rx="4" />
            <text x="69" y="58" fill="#bae6fd" fontSize="10" fontWeight="700" textAnchor="middle">FF_Launch</text>

            <rect x="430" y="130" width="76" height="40" fill="#1e293b" stroke={timingMet ? '#34d399' : '#ef4444'} strokeWidth="2" rx="4" />
            <text x="468" y="154" fill="#e2e8f0" fontSize="10" fontWeight="700" textAnchor="middle">FF_Capture</text>

            {/* Non-critical obstacle */}
            <rect x="210" y="84" width="110" height="46" fill="#334155" stroke="#64748b" rx="3" opacity="0.65" />
            <text x="265" y="111" fill="#cbd5e1" fontSize="9" fontWeight="700" textAnchor="middle">Low-Crit Logic Block</text>

            {routeTopology === 'detour' ? (
              <g>
                <path
                  d="M 102,54 L 180,54 L 180,175 L 468,175 L 468,170"
                  fill="none"
                  stroke={layerPair === 'M5-M6' ? '#34d399' : layerPair === 'M3-M4' ? '#fbbf24' : '#ef4444'}
                  strokeWidth={layerPair === 'M5-M6' ? 7 : layerPair === 'M3-M4' ? 5 : 3}
                />
                <text x="290" y="191" fill="#fca5a5" fontSize="9.5" fontWeight="700" textAnchor="middle">
                  Long Detour Route: 320 µm (Extra +80 µm RC penalty)
                </text>
              </g>
            ) : (
              <g>
                <path
                  d="M 102,54 L 468,54 L 468,130"
                  fill="none"
                  stroke={layerPair === 'M5-M6' ? '#34d399' : layerPair === 'M3-M4' ? '#fbbf24' : '#38bdf8'}
                  strokeWidth={layerPair === 'M5-M6' ? 7 : layerPair === 'M3-M4' ? 5 : 3}
                />
                <text x="285" y="42" fill="#e2e8f0" fontSize="9.5" fontWeight="700" textAnchor="middle">
                  Direct Shortest Manhattan Path: 240 µm [{layerPair}] {doubleVia ? '+ Double Vias' : ''}
                </text>
              </g>
            )}

            <text x="112" y="150" fill={timingMet ? '#34d399' : '#fca5a5'} fontSize="11" fontWeight="800">
              {timingMet
                ? `✓ TIMING CLOSED: ${metrics.elmoreDelayPs.toFixed(2)} ps <= ${RT9_DELAY_BUDGET_PS.toFixed(1)} ps`
                : `✗ SETUP VIOLATION: ${metrics.elmoreDelayPs.toFixed(2)} ps > ${RT9_DELAY_BUDGET_PS.toFixed(1)} ps`}
            </text>
          </svg>
        </div>

        {/* Interactive Controls */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '1rem', marginTop: '0.9rem' }}>
          <div>
            <label className="accum-port-label">Metal Layer Pair Allocation:</label>
            <select className="syn-opt-select" value={layerPair} onChange={(e) => setLayerPair(e.target.value)}>
              <option value="M1-M2">M1 / M2 (Thin Local — R_sheet 0.18 Ω/□)</option>
              <option value="M3-M4">M3 / M4 (Intermediate — R_sheet 0.08 Ω/□)</option>
              <option value="M5-M6">M5 / M6 (Thick Global — R_sheet 0.02 Ω/□)</option>
            </select>
          </div>
          <div>
            <label className="accum-port-label">Routing Topology:</label>
            <select className="syn-opt-select" value={routeTopology} onChange={(e) => setRouteTopology(e.target.value)}>
              <option value="detour">Avoid Block via Detour (320 µm)</option>
              <option value="direct">Direct Prioritized Shortest Path (240 µm)</option>
            </select>
          </div>
          <div style={{ display: 'flex', alignItems: 'center' }}>
            <label style={{ display: 'flex', gap: '0.5rem', alignItems: 'center', fontWeight: 700, cursor: 'pointer', color: '#0f172a' }}>
              <input
                type="checkbox"
                checked={doubleVia}
                onChange={(e) => setDoubleVia(e.target.checked)}
              />
              Insert Double-Cut Vias (halves R_via)
            </label>
          </div>
        </div>
      </div>

      {/* Step 1: Elmore Delay Numerical Drill */}
      <div className="card combseq-card">
        <h4 className="dff-challenge__section-title">
          📋 Step 1: Analytical Elmore Delay Calculation
        </h4>
        <p className="rt-hint-text">
          Compute distributed Elmore delay for an interconnect segment with wire resistance <code>R_wire = 100 &Omega;</code>,
          distributed wire capacitance <code>C_wire = 20 fF</code>, and receiver gate capacitance <code>C_load = 5 fF</code> (assume driver resistance = 0).<br />
          <code>T_elmore [ps] = R_wire &times; (0.5 &times; C_wire + C_load) / 1000</code>
        </p>
        <div style={{ maxWidth: '240px', marginTop: '0.75rem' }}>
          <label className="accum-port-label">Elmore Wire Delay (ps):</label>
          <input
            type="number"
            step="0.01"
            placeholder="e.g. 1.5"
            className="syn-opt-input"
            value={elmoreCalcAns}
            onChange={(e) => setElmoreCalcAns(e.target.value)}
          />
        </div>
      </div>

      {/* Step 2: Timing-Driven Principle */}
      <div className="dff-challenge__concept-section">
        <h4 className="dff-challenge__section-title">
          🔬 Step 2: Timing-Driven Router Prioritization
        </h4>
        <div className="mux-quiz-options-group" role="radiogroup" aria-label="Timing-driven routing strategy">
          <label className={`mux-quiz-option ${timingConcept === CORRECT_TIMING_ROUTING_ID ? 'selected' : ''}`}>
            <input
              type="radio"
              name="rt9Concept"
              value={CORRECT_TIMING_ROUTING_ID}
              checked={timingConcept === CORRECT_TIMING_ROUTING_ID}
              onChange={(e) => setTimingConcept(e.target.value)}
            />
            <span className="mux-quiz-letter">A</span>
            <span className="mux-quiz-text">
              <strong>Slack-Weighted Priority + Layer Promotion:</strong> Route negative/tight-slack critical nets first along direct Manhattan shortest paths and promote them onto thick low-resistance upper metals (M4–M6) while keeping non-critical nets on dense lower layers.
            </span>
          </label>
          <label className={`mux-quiz-option ${timingConcept === 'opt-critical-last' ? 'selected' : ''}`}>
            <input
              type="radio"
              name="rt9Concept"
              value="opt-critical-last"
              checked={timingConcept === 'opt-critical-last'}
              onChange={(e) => setTimingConcept(e.target.value)}
            />
            <span className="mux-quiz-letter">B</span>
            <span className="mux-quiz-text">
              <strong>Route critical nets last on thin M1:</strong> Extra serpentine detours on high-resistance M1 improve setup timing slack.
            </span>
          </label>
        </div>
      </div>

      {validationResult && (
        <div className={`level-page__feedback ${validationResult.passed ? 'level-page__feedback--success' : 'level-page__feedback--error'}`}>
          <strong>{validationResult.passed ? '✓ Timing-Driven Routing Closed!' : '⚠️ Optimization Incomplete:'}</strong> {validationResult.feedback}
        </div>
      )}

      <div style={{ textAlign: 'center' }}>
        <button type="button" className="btn btn--primary btn--lg" onClick={handleSubmit}>
          ⏱️ Verify Timing-Driven Routing Solution
        </button>
      </div>
    </div>
  );
}
