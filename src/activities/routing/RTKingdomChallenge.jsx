/**
 * RTKingdomChallenge.jsx
 * ======================
 * Capstone challenge for Level 5 (rt-5): Routing Kingdom Challenge.
 */

import React, { useState } from 'react';
import {
  validateRTKingdom,
  CORRECT_LVS_CONCEPT_ID,
} from './validators/validateRTKingdom.js';
import {
  checkRoutingShorts,
  verifyConnectivity,
  METAL_LAYERS,
} from '../../engine/routingEngine.js';
import RoutingLessonGuide from './RoutingLessonGuide.jsx';
import './RTKingdomChallenge.css';
import './RoutingShared.css';

export default function RTKingdomChallenge({ level, kingdom, onVerify, alreadyCompleted }) {
  const [net1Layer, setNet1Layer] = useState('M1');
  const [net2Layer, setNet2Layer] = useState('M1'); // Intentional short start
  const [net1BridgeConnected, setNet1BridgeConnected] = useState(false); // Intentional open start
  const [lvsConcept, setLvsConcept] = useState('');
  const [validationResult, setValidationResult] = useState(null);

  const segments = net1BridgeConnected
    ? [
        { netId: 'NET_1', layer: net1Layer, x1: 20, y1: 60, x2: 70, y2: 60 },
        { netId: 'NET_1', layer: net1Layer, x1: 70, y1: 60, x2: 110, y2: 60 },
        { netId: 'NET_1', layer: net1Layer, x1: 110, y1: 60, x2: 160, y2: 60 },
        { netId: 'NET_2', layer: net2Layer, x1: 90, y1: 20, x2: 90, y2: 140 },
      ]
    : [
        { netId: 'NET_1', layer: net1Layer, x1: 20, y1: 60, x2: 70, y2: 60 },
        { netId: 'NET_1', layer: net1Layer, x1: 110, y1: 60, x2: 160, y2: 60 },
        { netId: 'NET_2', layer: net2Layer, x1: 90, y1: 20, x2: 90, y2: 140 },
      ];

  const netlist = [
    { netId: 'NET_1', pins: [{ x: 20, y: 60, layer: net1Layer }, { x: 160, y: 60, layer: net1Layer }] },
    { netId: 'NET_2', pins: [{ x: 90, y: 20, layer: net2Layer }, { x: 90, y: 140, layer: net2Layer }] },
  ];

  const shortCheck = checkRoutingShorts(segments, 0);
  const connCheck = verifyConnectivity(netlist, segments, []);
  const hasShort = shortCheck.hasShort;
  const hasOpen = connCheck.openNets.length > 0;
  const dirOk = METAL_LAYERS[net1Layer].direction === 'H' && METAL_LAYERS[net2Layer].direction === 'V';
  const liveLvsClean = !hasShort && !hasOpen && connCheck.allConnected;

  const handleSubmit = (e) => {
    e.preventDefault();
    const result = validateRTKingdom({
      net1Layer,
      net2Layer,
      net1BridgeConnected,
      lvsConcept,
    });
    setValidationResult(result);
    if (result.passed && onVerify) {
      onVerify(result);
    }
  };

  return (
    <div className="rt-capstone-challenge">
      <div className="combseq-concept-box">
        <h3 className="combseq-heading">
          👑 Routing Kingdom Challenge: Shorts, Opens, Preferred Directions &amp; Connectivity Signoff
        </h3>
        <p className="combseq-desc">
          Resolve BOTH physical routing defects before advancing:<br />
          1. <strong>Short Circuit:</strong> <code>NET_1</code> (Horizontal) and <code>NET_2</code> (Vertical) collide on the same layer at <code>(90, 60)</code>.<br />
          2. <strong>Open Circuit:</strong> <code>NET_1</code> has an unrouted gap between <code>x=70</code> and <code>x=110</code>. Notice that fixing only the short gives 0 shorts, yet connectivity verification STILL fails until all pins are bridged!
        </p>
      </div>

      <RoutingLessonGuide
        title="DRC Shorts vs Connectivity & LVS Signoff — Engineering Brief"
        conceptMeaning="DRC checks local physical geometry (spacing, width, shorts, layer directions). Connectivity / LVS verifies that every net's pins are electrically joined and no unintended nets merge."
        whyItMatters="A chip with zero DRC shorts can still be completely broken if a missing wire segment leaves a net OPEN. Conversely, a broken-up net can pass spacing checks while failing silicon bringup."
        inputsFromPrevStages="Receives Golden Netlist (Verilog/SPICE connectivity), placed cell pin coordinates, PDK LEF layer rules (H/V preferred directions, min width & spacing)."
        physicalChanges="Routes all open segments cleanly between pins, assigns orthogonal H/V metal layers at crossings, inserts vias for inter-layer hops, and prepares layout masks for Filler Cell & GDS tape-out."
        exitChecks="Zero electrical shorts (DRC), zero opens / 100% netlist pin-to-pin connectivity match, preferred layer directions satisfied, clean post-route STA."
        formulas={[
          {
            label: 'Dual Signoff Equivalence Condition',
            equation: 'Routing Clean ⇔ (Shorts = 0) ∧ (Open Nets = 0) ∧ (Preferred Dir Violations = 0)',
            units: 'Must satisfy ALL THREE — zero shorts alone never guarantees LVS equivalence',
          },
        ]}
        workedExample="If Net 1 runs on M1 (H) and Net 2 runs on M2 (V), they pass safely across each other at (90,60) with 0 shorts. However, if Net 1 is missing its middle bridge segment (70,60)→(110,60), verifyConnectivity() traverses from Pin A1 (20,60), stops at (70,60), and detects Pin B1 (160,60) is unreachable (OPEN CIRCUIT)."
        commonMistakes={[
          {
            mistake: 'Assuming 0 shorts guarantees LVS passes.',
            fix: 'Always run graph connectivity extraction (LVS) in addition to DRC short checking to catch opens and floating pins.',
          },
          {
            mistake: 'Swapping directions blindly (putting Horizontal wire on M2 V and Vertical wire on M1 H).',
            fix: 'Keep Horizontal wires on odd layers (M1/M3) and Vertical wires on even layers (M2/M4) to stay aligned with routing tracks.',
          },
        ]}
        disclosure="This level performs topological wire/via graph connectivity verification across netlist pins as an educational model; full industrial LVS extracts MOSFET/FinFET SPICE netlists from GDS polygons."
      />

      {/* Multilayer Routing Canvas */}
      <div className="card combseq-card">
        <div className="rt-workbench-bar" style={{ marginBottom: '0.85rem' }}>
          <span className="badge badge--available">Interactive Multilayer &amp; Connectivity Grid</span>
          <div style={{ display: 'flex', gap: '0.45rem', flexWrap: 'wrap' }}>
            <span className={`rt-stat-pill ${!hasShort ? 'rt-stat-pill--pass' : 'rt-stat-pill--fail'}`}>
              {hasShort ? `✗ SHORT on ${net1Layer}` : '✓ 0 Shorts (DRC)'}
            </span>
            <span className={`rt-stat-pill ${!hasOpen ? 'rt-stat-pill--pass' : 'rt-stat-pill--fail'}`}>
              {hasOpen ? `✗ OPEN: ${connCheck.openNets.join(', ')}` : '✓ 0 Opens (Connected)'}
            </span>
            <span className={`rt-stat-pill ${dirOk ? 'rt-stat-pill--pass' : 'rt-stat-pill--warn'}`}>
              {dirOk ? '✓ H/V Tracks Valid' : '⚠ Wrong Preferred Dir'}
            </span>
          </div>
        </div>

        <div className="dff-schematic-wrapper">
          <svg viewBox="0 0 600 225" style={{ width: '100%', maxWidth: '600px' }}>
            <defs>
              <pattern id="rtGrid" width="40" height="40" patternUnits="userSpaceOnUse">
                <rect width="40" height="40" fill="none" stroke="#334155" strokeWidth="0.5" />
              </pattern>
            </defs>
            <rect x="20" y="15" width="560" height="190" fill="#0f172a" stroke="#1e293b" rx="4" />
            <rect x="20" y="15" width="560" height="190" fill="url(#rtGrid)" />

            {/* Net 1 Left & Right Segments */}
            <line x1="80" y1="110" x2="230" y2="110" stroke={net1Layer === 'M1' ? '#38bdf8' : '#fbbf24'} strokeWidth="6" />
            <line x1="350" y1="110" x2="500" y2="110" stroke={net1Layer === 'M1' ? '#38bdf8' : '#fbbf24'} strokeWidth="6" />

            {/* Net 1 Center Bridge (Connected vs Open Gap) */}
            {net1BridgeConnected ? (
              <line x1="230" y1="110" x2="350" y2="110" stroke={net1Layer === 'M1' ? '#38bdf8' : '#fbbf24'} strokeWidth="6" />
            ) : (
              <g>
                <line x1="230" y1="110" x2="350" y2="110" stroke="#ef4444" strokeWidth="2.5" strokeDasharray="6 5" />
                <text x="230" y="96" fill="#fca5a5" fontSize="9.5" fontWeight="800" textAnchor="end">OPEN GAP &rarr;</text>
              </g>
            )}

            {/* Pin A1 & Pin B1 */}
            <circle cx="80" cy="110" r="8" fill="#38bdf8" stroke="#ffffff" strokeWidth="1.5" />
            <text x="80" y="94" fill="#bae6fd" fontSize="9.5" fontWeight="700" textAnchor="middle">Pin A1</text>
            <circle cx="500" cy="110" r="8" fill="#38bdf8" stroke="#ffffff" strokeWidth="1.5" />
            <text x="500" y="94" fill="#bae6fd" fontSize="9.5" fontWeight="700" textAnchor="middle">Pin B1</text>
            <text x="155" y="130" fill="#7dd3fc" fontSize="9" fontWeight="700" textAnchor="middle">Net 1 [{net1Layer}]</text>

            {/* Net 2 (Vertical) */}
            <line x1="290" y1="35" x2="290" y2="185" stroke={net2Layer === 'M1' ? '#38bdf8' : '#ec4899'} strokeWidth="6" />
            <circle cx="290" cy="35" r="8" fill="#ec4899" stroke="#ffffff" strokeWidth="1.5" />
            <text x="315" y="40" fill="#fbcfe8" fontSize="9.5" fontWeight="700">Pin A2</text>
            <circle cx="290" cy="185" r="8" fill="#ec4899" stroke="#ffffff" strokeWidth="1.5" />
            <text x="315" y="190" fill="#fbcfe8" fontSize="9.5" fontWeight="700">Pin B2</text>
            <text x="305" y="160" fill="#f472b6" fontSize="9" fontWeight="700">Net 2 [{net2Layer}]</text>

            {/* Crossing Indicator */}
            {hasShort ? (
              <g>
                <circle cx="290" cy="110" r="14" fill="none" stroke="#ef4444" strokeWidth="3" />
                <text x="290" y="114" fill="#ef4444" fontSize="13" fontWeight="900" textAnchor="middle">&times;</text>
                <text x="290" y="139" fill="#fca5a5" fontSize="9.5" fontWeight="800" textAnchor="middle">SHORT COLLISION!</text>
              </g>
            ) : liveLvsClean ? (
              <g>
                <rect x="284" y="104" width="12" height="12" fill="#10b981" rx="2" />
                <text x="362" y="96" fill="#34d399" fontSize="9.5" fontWeight="700">Clean Overpass + Connected</text>
              </g>
            ) : (
              <g>
                <circle cx="290" cy="110" r="12" fill="none" stroke="#f59e0b" strokeWidth="2" strokeDasharray="3 2" />
                <text x="360" y="96" fill="#fbbf24" fontSize="9" fontWeight="700">No short, but NET_1 OPEN!</text>
              </g>
            )}
          </svg>
        </div>

        {/* Connectivity Diagnosis & Bridge Action */}
        <div className="rt-workbench-bar" style={{ marginTop: '0.85rem' }}>
          <div style={{ fontSize: '0.85rem', color: '#0f172a' }}>
            <strong>Educational Connectivity Diagnostic:</strong>{' '}
            {connCheck.details.map((d) => `${d.netId}: ${d.connected ? '✓' : '✗'} ${d.reason}`).join(' | ')}
          </div>
          <label
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.5rem',
              padding: '0.4rem 0.85rem',
              borderRadius: '8px',
              background: net1BridgeConnected ? '#ecfdf5' : '#fef2f2',
              border: `1px solid ${net1BridgeConnected ? '#10b981' : '#ef4444'}`,
              cursor: 'pointer',
              fontWeight: 700,
              fontSize: '0.85rem',
              color: '#0f172a',
            }}
          >
            <input
              type="checkbox"
              checked={net1BridgeConnected}
              onChange={(e) => setNet1BridgeConnected(e.target.checked)}
              aria-label="Route Net 1 bridge segment to repair open circuit"
            />
            {net1BridgeConnected ? '✓ Net 1 Bridge Routed (Connected)' : '🔧 Close Open Gap on Net 1 (x=70..110)'}
          </label>
        </div>
      </div>

      {/* Step 1: Assign Metal Layers */}
      <div className="card combseq-card">
        <h4 className="dff-challenge__section-title">
          📋 Step 1: Assign Orthogonal Metal Layers
        </h4>
        <p className="rt-hint-text">
          Respect preferred directions: <code>M1 (H)</code>, <code>M2 (V)</code>, <code>M3 (H)</code>, <code>M4 (V)</code>, AND ensure Net 1&apos;s bridge segment above is connected.
        </p>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '1.25rem', marginTop: '0.85rem' }}>
          <div>
            <label className="accum-port-label">Net 1 Metal Layer (Horizontal Wire):</label>
            <select
              className="syn-opt-select"
              value={net1Layer}
              onChange={(e) => setNet1Layer(e.target.value)}
            >
              <option value="M1">Metal 1 (Horizontal - Local)</option>
              <option value="M2">Metal 2 (Vertical)</option>
              <option value="M3">Metal 3 (Horizontal - Intermediate)</option>
            </select>
          </div>

          <div>
            <label className="accum-port-label">Net 2 Metal Layer (Vertical Wire):</label>
            <select
              className="syn-opt-select"
              value={net2Layer}
              onChange={(e) => setNet2Layer(e.target.value)}
            >
              <option value="M1">Metal 1 (Horizontal)</option>
              <option value="M2">Metal 2 (Vertical - Preferred)</option>
              <option value="M4">Metal 4 (Vertical - Intermediate)</option>
            </select>
          </div>
        </div>
      </div>

      {/* Step 2: LVS Verification Concept */}
      <div className="dff-challenge__concept-section">
        <h4 className="dff-challenge__section-title">
          🔍 Step 2: Layout Versus Schematic (LVS) Signoff
        </h4>
        <div className="mux-quiz-prompt">
          Which EDA physical verification check extracts electrical devices and connectivity from routed layout polygons to prove zero opens and zero shorts against the schematic?
        </div>

        <div className="mux-quiz-options-group" role="radiogroup" aria-label="LVS question">
          <label className={`mux-quiz-option ${lvsConcept === CORRECT_LVS_CONCEPT_ID ? 'selected' : ''}`}>
            <input
              type="radio"
              name="lvsQuiz"
              value={CORRECT_LVS_CONCEPT_ID}
              checked={lvsConcept === CORRECT_LVS_CONCEPT_ID}
              onChange={(e) => setLvsConcept(e.target.value)}
            />
            <span className="mux-quiz-letter">A</span>
            <span className="mux-quiz-text">
              <strong>Layout Versus Schematic (LVS):</strong> Extracts the transistor-level SPICE netlist from the physical masks and runs graph isomorphism comparison against the golden schematic netlist to certify 100% connectivity equivalence, flagging all unrouted opens, unintended shorts, or device mismatches.
            </span>
          </label>

          <label className={`mux-quiz-option ${lvsConcept === 'opt-drc-only' ? 'selected' : ''}`}>
            <input
              type="radio"
              name="lvsQuiz"
              value="opt-drc-only"
              checked={lvsConcept === 'opt-drc-only'}
              onChange={(e) => setLvsConcept(e.target.value)}
            />
            <span className="mux-quiz-letter">B</span>
            <span className="mux-quiz-text">
              <strong>Visual inspection by eye:</strong> An engineer zooms in on the chip layout and visually looks for broken wires on the screen.
            </span>
          </label>
        </div>
      </div>

      {validationResult && (
        <div className={`level-page__feedback ${validationResult.passed ? 'level-page__feedback--success' : 'level-page__feedback--error'}`} style={{ marginTop: '1.25rem' }}>
          <strong>{validationResult.passed ? '✓ Routing Kingdom Certified!' : '⚠️ Incomplete Submission:'}</strong> {validationResult.feedback}
        </div>
      )}

      <div style={{ marginTop: '1.75rem', textAlign: 'center' }}>
        <button type="button" className="btn btn--primary btn--lg" onClick={handleSubmit}>
          👑 Certify Routing Kingdom &amp; Unlock Advanced Labs
        </button>
      </div>
    </div>
  );
}
