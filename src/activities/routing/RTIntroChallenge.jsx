/**
 * RTIntroChallenge.jsx
 * ====================
 * Interactive challenge for Level 1 (rt-1): Introduction to Routing.
 */

import React, { useState } from 'react';
import {
  validateRTIntro,
  CORRECT_ROUTING_PHASES_ID,
} from './validators/validateRTIntro.js';
import RoutingLessonGuide from './RoutingLessonGuide.jsx';
import './RTIntroChallenge.css';
import './RoutingShared.css';

export default function RTIntroChallenge({ level, kingdom, onVerify, alreadyCompleted }) {
  const [routingPhasesConcept, setRoutingPhasesConcept] = useState('');
  const [manhattanDistanceAns, setManhattanDistanceAns] = useState('');
  const [routeMode, setRouteMode] = useState('l-route'); // 'l-route' | 'detour' | 'diagonal'
  const [validationResult, setValidationResult] = useState(null);

  const euclideanLen = Math.hypot(140 - 20, 90 - 30).toFixed(1);
  const modeStats = {
    'l-route': {
      label: 'L-Shape Orthogonal (M1 + Via1 + M2)',
      wirelength: 180,
      vias: 1,
      legal: true,
      note: 'Optimal monotonic Manhattan route: ΔX = 120 µm on M1 (H), Via1 turn, ΔY = 60 µm on M2 (V).',
    },
    detour: {
      label: 'Macro Detour Z-Route (Extra M1+M2 Turn)',
      wirelength: 220,
      vias: 3,
      legal: true,
      note: 'Routing around an SRAM macro forces a backtrack: total length increases to 220 µm (+22%) and adds 2 extra vias.',
    },
    diagonal: {
      label: 'Illegal 45°/Direct Euclidean Line',
      wirelength: Number(euclideanLen),
      vias: 0,
      legal: false,
      note: `Euclidean √(120²+60²) = ${euclideanLen} µm violates Manhattan gridded track & photomask rules — triggers DRC off-grid errors!`,
    },
  }[routeMode];

  const handleSubmit = (e) => {
    e.preventDefault();
    const result = validateRTIntro({
      routingPhasesConcept,
      manhattanDistanceAns,
    });
    setValidationResult(result);
    if (result.passed && onVerify) {
      onVerify(result);
    }
  };

  return (
    <div className="rt-intro-challenge">
      <div className="combseq-concept-box">
        <h3 className="combseq-heading">
          🛣️ Introduction to Physical Routing: Global Corridors &amp; Detailed Tracks
        </h3>
        <p className="combseq-desc">
          Routing converts logical connections into physical copper traces and vertical vias across 6–15 stacked metal layers.
          Because gridded optical lithography requires orthogonal horizontal and vertical tracks, signal paths follow <strong>Manhattan geometry</strong> rather than straight diagonal lines.
        </p>
      </div>

      <RoutingLessonGuide
        title="Routing Foundations — Pipeline, Formulas & Debug Guide"
        conceptMeaning="Routing physically wires every net in the netlist using rectangular metal segments and vias while obeying foundry design rules (width, spacing, enclosure) and timing budgets."
        whyItMatters="In modern nanometer SoCs, interconnect RC delay often exceeds logic gate delay. Poor global planning creates unroutable congestion hotspots, open circuits, electrical shorts, or setup timing failures."
        inputsFromPrevStages="Receives legalized cell positions & power rails (from Placement), routed & buffered clock trunks/trees (from CTS), logical DEF/Verilog netlist, SDC timing constraints, and LEF foundry track/DRC rules."
        physicalChanges="Commits real metal polygons onto M1–M6 tracks, inserts Via1–Via5 layer cuts, allocates extra spacing or shield traces around critical nets, and outputs a routed DEF + extracted SPEF parasitics."
        exitChecks="Before Filler Cells & Tape-out: 100% route completion (0 unrouted opens), 0 DRC shorts/spacing errors, LVS connectivity match, post-route STA setup/hold slack >= 0, and antenna rules clean."
        formulas={[
          {
            label: 'Manhattan Wirelength Lower Bound (HPWL / 2-Pin L1)',
            equation: 'L_manhattan = |X2 - X1| + |Y2 - Y1|',
            units: 'µm (micrometers)',
          },
        ]}
        workedExample="Given Pin A = (20 µm, 30 µm) and Pin B = (140 µm, 90 µm): ΔX = |140 - 20| = 120 µm, ΔY = |90 - 30| = 60 µm. Even with zero obstacles, the shortest legal path is 120 + 60 = 180 µm (never √(120² + 60²) = 134.2 µm)."
        commonMistakes={[
          {
            mistake: 'Using Euclidean √(ΔX² + ΔY²) for wirelength or RC estimation.',
            fix: 'Always sum orthogonal projections |ΔX| + |ΔY|; standard EDA tracks cannot route arbitrary diagonals.',
          },
          {
            mistake: 'Trying to route millions of nets simultaneously on detailed 10 nm tracks.',
            fix: 'Separate Global Routing (coarse GCell corridors & congestion balancing) from Detailed Routing (exact track & DRC assignment inside GCells).',
          },
        ]}
        disclosure="Uses simplified 2-pin Manhattan grid paths to illustrate GCell guides and track assignment; industrial routers solve Steiner trees for multi-fanout nets."
      />

      {/* Interactive Global vs Detailed Routing Explorer */}
      <div className="card combseq-card">
        <div className="rt-workbench-bar" style={{ marginBottom: '0.85rem' }}>
          <div>
            <span className="badge badge--available">Interactive Route Mode Experiment</span>
            <span style={{ fontSize: '0.84rem', color: '#475569', marginLeft: '0.6rem' }}>
              Pin A: (20, 30) &rarr; Pin B: (140, 90)
            </span>
          </div>
          <div style={{ display: 'flex', gap: '0.4rem', flexWrap: 'wrap' }}>
            <button
              type="button"
              className={`rt-guide__tab ${routeMode === 'l-route' ? 'active' : ''}`}
              onClick={() => setRouteMode('l-route')}
            >
              Optimal L-Route
            </button>
            <button
              type="button"
              className={`rt-guide__tab ${routeMode === 'detour' ? 'active' : ''}`}
              onClick={() => setRouteMode('detour')}
            >
              Obstacle Detour
            </button>
            <button
              type="button"
              className={`rt-guide__tab ${routeMode === 'diagonal' ? 'active' : ''}`}
              onClick={() => setRouteMode('diagonal')}
            >
              Illegal Diagonal
            </button>
          </div>
        </div>

        <div className="dff-schematic-wrapper">
          <svg viewBox="0 0 600 215" style={{ width: '100%', maxWidth: '600px' }}>
            <defs>
              <pattern id="gcellGrid" width="60" height="60" patternUnits="userSpaceOnUse">
                <rect width="60" height="60" fill="none" stroke="#334155" strokeWidth="1" strokeDasharray="2 2" />
              </pattern>
            </defs>
            <rect x="20" y="15" width="560" height="180" fill="#0f172a" stroke="#1e293b" rx="4" />
            <rect x="20" y="15" width="560" height="180" fill="url(#gcellGrid)" />

            {/* GCell coordinate hint */}
            <text x="28" y="30" fill="#64748b" fontSize="9">Global Routing Tile Grid (GCells)</text>

            {/* Macro Blockage visible in Detour mode */}
            {routeMode === 'detour' && (
              <g>
                <rect x="260" y="38" width="120" height="90" fill="#7f1d1d" stroke="#ef4444" strokeWidth="1.5" rx="3" opacity="0.85" />
                <text x="320" y="86" fill="#fecaca" fontSize="10" fontWeight="700" textAnchor="middle">SRAM MACRO</text>
                <text x="320" y="100" fill="#fca5a5" fontSize="8" textAnchor="middle">(Routing Blockage)</text>
              </g>
            )}

            {/* Route Modes */}
            {routeMode === 'l-route' && (
              <g>
                <path d="M 80,55 L 440,55 L 440,155" fill="none" stroke="#f59e0b" strokeWidth="12" opacity="0.22" />
                <line x1="80" y1="55" x2="440" y2="55" stroke="#38bdf8" strokeWidth="4" />
                <text x="260" y="47" fill="#38bdf8" fontSize="10" fontWeight="700" textAnchor="middle">M1 Horizontal (ΔX = 120 µm)</text>
                <rect x="435" y="50" width="10" height="10" fill="#fbbf24" stroke="#0f172a" strokeWidth="1.5" />
                <text x="454" y="54" fill="#fbbf24" fontSize="8" fontWeight="700">Via1</text>
                <line x1="440" y1="55" x2="440" y2="155" stroke="#ec4899" strokeWidth="4" />
                <text x="450" y="110" fill="#ec4899" fontSize="10" fontWeight="700">M2 Vertical (ΔY = 60 µm)</text>
              </g>
            )}

            {routeMode === 'detour' && (
              <g>
                <path d="M 80,55 L 230,55 L 230,155 L 440,155" fill="none" stroke="#38bdf8" strokeWidth="4" />
                <line x1="230" y1="55" x2="230" y2="155" stroke="#ec4899" strokeWidth="4" />
                <rect x="225" y="50" width="10" height="10" fill="#fbbf24" stroke="#0f172a" />
                <rect x="225" y="150" width="10" height="10" fill="#fbbf24" stroke="#0f172a" />
                <text x="155" y="47" fill="#38bdf8" fontSize="9" fontWeight="700" textAnchor="middle">M1 (50 µm)</text>
                <text x="220" y="110" fill="#ec4899" fontSize="9" fontWeight="700" textAnchor="end">M2 (60 µm)</text>
                <text x="335" y="172" fill="#38bdf8" fontSize="9" fontWeight="700" textAnchor="middle">M1 Detour (+Extra Length)</text>
              </g>
            )}

            {routeMode === 'diagonal' && (
              <g>
                <line x1="80" y1="55" x2="440" y2="155" stroke="#ef4444" strokeWidth="4" strokeDasharray="6 4" />
                <text x="260" y="95" fill="#fca5a5" fontSize="11" fontWeight="800" textAnchor="middle">
                  ✗ ILLEGAL OFF-GRID DIAGONAL ({euclideanLen} µm)
                </text>
              </g>
            )}

            {/* Pins */}
            <circle cx="80" cy="55" r="8" fill="#38bdf8" stroke="#ffffff" strokeWidth="1.5" />
            <text x="80" y="38" fill="#bae6fd" fontSize="10" fontWeight="700" textAnchor="middle">Pin A (20, 30)</text>

            <circle cx="440" cy="155" r="8" fill="#f43f5e" stroke="#ffffff" strokeWidth="1.5" />
            <text x="440" y="182" fill="#fecdd3" fontSize="10" fontWeight="700" textAnchor="middle">Pin B (140, 90)</text>
          </svg>
        </div>

        <div className="rt-workbench-bar" style={{ marginTop: '0.75rem' }}>
          <span className={`rt-stat-pill ${modeStats.legal ? 'rt-stat-pill--pass' : 'rt-stat-pill--fail'}`}>
            {modeStats.legal ? '✓ DRC Legal Manhattan Track' : '✗ DRC Diagonal Track Error'}
          </span>
          <span className="rt-stat-pill">Wirelength: {modeStats.wirelength} µm</span>
          <span className="rt-stat-pill">Vias: {modeStats.vias}</span>
          <span style={{ fontSize: '0.82rem', color: '#334155', flex: '1 1 100%' }}>{modeStats.note}</span>
        </div>
      </div>

      {/* Step 1: Routing Hierarchy Question */}
      <div className="dff-challenge__concept-section">
        <h4 className="dff-challenge__section-title">
          🔬 Step 1: Global Routing vs Detailed Routing
        </h4>
        <div className="mux-quiz-prompt">
          Why do modern EDA routing engines divide interconnect synthesis into Global Routing followed by Detailed Routing?
        </div>

        <div className="mux-quiz-options-group" role="radiogroup" aria-label="Routing phases question">
          <label className={`mux-quiz-option ${routingPhasesConcept === CORRECT_ROUTING_PHASES_ID ? 'selected' : ''}`}>
            <input
              type="radio"
              name="rtPhaseQuiz"
              value={CORRECT_ROUTING_PHASES_ID}
              checked={routingPhasesConcept === CORRECT_ROUTING_PHASES_ID}
              onChange={(e) => setRoutingPhasesConcept(e.target.value)}
            />
            <span className="mux-quiz-letter">A</span>
            <span className="mux-quiz-text">
              <strong>Divide-and-Conquer Complexity:</strong> Global routing plans coarse corridor routes through coarse tiles (GCells) to balance congestion across the die without placing individual tracks. Detailed routing then operates inside each tile to assign exact metal tracks, vias, and satisfy all foundry DRC rules.
            </span>
          </label>

          <label className={`mux-quiz-option ${routingPhasesConcept === 'opt-single-phase' ? 'selected' : ''}`}>
            <input
              type="radio"
              name="rtPhaseQuiz"
              value="opt-single-phase"
              checked={routingPhasesConcept === 'opt-single-phase'}
              onChange={(e) => setRoutingPhasesConcept(e.target.value)}
            />
            <span className="mux-quiz-letter">B</span>
            <span className="mux-quiz-text">
              <strong>Single-phase routing is always used:</strong> Routers draw all billions of wires on the chip in a single instant with zero planning.
            </span>
          </label>
        </div>
      </div>

      {/* Step 2: Manhattan Distance Calculation */}
      <div className="card combseq-card">
        <h4 className="dff-challenge__section-title">
          📋 Step 2: Calculate Minimum Manhattan Wirelength
        </h4>
        <p className="rt-hint-text">
          Pin A is at <code>(X=20 µm, Y=30 µm)</code> and Pin B is at <code>(X=140 µm, Y=90 µm)</code>.<br />
          Compute the minimum legal orthogonal routing wirelength:
          <code> L = |X2 - X1| + |Y2 - Y1|</code>.
        </p>

        <div style={{ maxWidth: '240px', marginTop: '0.75rem' }}>
          <label className="accum-port-label">Manhattan Wirelength (µm):</label>
          <input
            type="number"
            placeholder="e.g. 180"
            className="syn-opt-input"
            value={manhattanDistanceAns}
            onChange={(e) => setManhattanDistanceAns(e.target.value)}
          />
        </div>
      </div>

      {validationResult && (
        <div className={`level-page__feedback ${validationResult.passed ? 'level-page__feedback--success' : 'level-page__feedback--error'}`} style={{ marginTop: '1.25rem' }}>
          <strong>{validationResult.passed ? '✓ Routing Foundation Certified!' : '⚠️ Incomplete Submission:'}</strong> {validationResult.feedback}
        </div>
      )}

      <div style={{ marginTop: '1.75rem', textAlign: 'center' }}>
        <button type="button" className="btn btn--primary btn--lg" onClick={handleSubmit}>
          🛣️ Verify Routing Principles
        </button>
      </div>
    </div>
  );
}
