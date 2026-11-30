/**
 * RTDetailedRoutingChallenge.jsx
 * ==============================
 * RT-8: Detailed Routing, Multilayer Connections, Opens, Shorts & Spacing Violations.
 */

import React, { useState } from 'react';
import {
  verifyConnectivity,
  runDRCChecks,
} from '../../../engine/routingEngine.js';
import {
  validateRTDetailedRouting,
  buildRT8Geometry,
  CORRECT_VIA_OPEN_FIX_ID,
  RT8_MIN_SPACING,
} from '../validators/validateRTDetailedRouting.js';
import RoutingLessonGuide from '../RoutingLessonGuide.jsx';
import '../RoutingShared.css';

export default function RTDetailedRoutingChallenge({ onVerify }) {
  const [netALayer, setNetALayer] = useState('M1');
  const [netBLayer, setNetBLayer] = useState('M1');
  const [netCY, setNetCY] = useState(2.5);
  const [hasViaB1, setHasViaB1] = useState(false);
  const [detailedConcept, setDetailedConcept] = useState('');
  const [validationResult, setValidationResult] = useState(null);

  const { segments, vias, netlist } = buildRT8Geometry({ netALayer, netBLayer, netCY, hasViaB1 });
  const liveDrc = runDRCChecks(segments, { minSpacing: RT8_MIN_SPACING, checkPreferredDirection: true });
  const liveConn = verifyConnectivity(netlist, segments, vias);

  const handleSubmit = (e) => {
    e.preventDefault();
    const res = validateRTDetailedRouting({
      netALayer,
      netBLayer,
      netCY: Number(netCY),
      hasViaB1,
      detailedConcept,
    });
    setValidationResult(res);
    if (res.passed && onVerify) {
      onVerify(res);
    }
  };

  // Map track grid coords (x: 0..8, y: 0..6) to SVG viewBox (560 x 260)
  const sx = (x) => 40 + x * 60;
  const sy = (y) => 25 + y * 36;
  const layerColor = (lyr) => (lyr === 'M1' ? '#38bdf8' : lyr === 'M2' ? '#ec4899' : lyr === 'M3' ? '#fbbf24' : '#a78bfa');

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
      <div className="combseq-concept-box">
        <h3 className="combseq-heading">
          🔧 RT-8: Detailed Routing, Multilayer Vias, Opens, Shorts &amp; Spacing DRC
        </h3>
        <p className="combseq-desc">
          Inside each GCell tile, the detailed router assigns exact metal tracks and vertical vias.
          Repair ALL violations in this 3-net layout: resolve crossing shorts &amp; preferred-direction rules on <code>NET_B</code>, bridge the <code>M1 &harr; M2</code> open circuit at Pin B1 using a <strong>Via1</strong>, and separate <code>NET_C</code> from <code>NET_A</code> &amp; pin pads to pass minimum DRC spacing (&ge; 1.0 track)!
        </p>
      </div>

      <RoutingLessonGuide
        title="Detailed Routing & Multilayer DRC — Engineering Brief"
        conceptMeaning="Detailed routing maps abstract global paths onto discrete metal tracks and exact via coordinates while obeying foundry width, spacing, short, direction, and pin-access rules."
        whyItMatters="This is the stage where actual mask geometries are finalized; a single missed via creates an open net, while a mis-tracked trace causes a fatal short or spacing violation."
        inputsFromPrevStages="Receives GCell corridors from Global Routing, exact pin geometries (M1 cell terminals & upper pins), and foundry LEF DRC tables."
        physicalChanges="Snaps traces to preferred H/V tracks, moves congested parallel tracks apart to meet min spacing, and inserts Via1/Via2 plugs at layer hops."
        exitChecks="DRC clean (0 shorts, 0 spacing errors, 0 preferred-direction violations) AND 100% netlist pin connectivity (0 opens)."
        formulas={[
          {
            label: 'Track Spacing & Layer Transition Requirement',
            equation: 'Distance(Net_i, Net_j) >= Min_Spacing (same layer)   ∧   Via(x, y, L_a ↔ L_b) at layer change',
            units: 'Same-layer clearance in tracks or µm; adjacent layers connected strictly by explicit vias',
          },
        ]}
        workedExample="NET_B connects standard cell pin B1(4,1) on M1 to vertical trunk (4,1)→(4,5) on M2 and target pin B2(4,5) on M2. Without Via1 at (4,1), B1 and the M2 wire remain insulated by silicon oxide (OPEN!). Placing NET_C at y=1.0 hits B1's M1 landing pad; moving NET_C to y=4.0 gives 2.0 spacing away from NET_A (y=2.0) and avoids B1."
        commonMistakes={[
          {
            mistake: 'Promoting a trace from M1 to M3 without vias connecting down to the M1 standard-cell pin.',
            fix: 'Ensure explicit Via cuts drop down to the exact pin layer at every terminal.',
          },
          {
            mistake: 'Moving a parallel trace to another crowded row right over another net’s M1 pin access pad.',
            fix: 'Inspect pin landing pads on M1 carefully before choosing parallel tracks.',
          },
        ]}
        disclosure="Checks spacing in track units (>= 1.0 track); industrial detailed routers check non-uniform 2D end-of-line spacing, corner-to-corner rules, and via enclosure arrays."
      />

      {/* Interactive Detailed Routing DRC Canvas */}
      <div className="card combseq-card">
        <div className="rt-workbench-bar" style={{ marginBottom: '0.85rem' }}>
          <span className="badge badge--available">Interactive Multilayer Detailed Track Grid</span>
          <div style={{ display: 'flex', gap: '0.45rem', flexWrap: 'wrap' }}>
            <span className={`rt-stat-pill ${liveDrc.clean ? 'rt-stat-pill--pass' : 'rt-stat-pill--fail'}`}>
              DRC Errors: {liveDrc.errorCount} {liveDrc.clean ? '(CLEAN)' : '(VIOLATIONS!)'}
            </span>
            <span className={`rt-stat-pill ${liveConn.allConnected ? 'rt-stat-pill--pass' : 'rt-stat-pill--fail'}`}>
              Connectivity Opens: {liveConn.openNets.length} {liveConn.allConnected ? '(ALL CONNECTED)' : '(OPEN!)'}
            </span>
          </div>
        </div>

        <div className="dff-schematic-wrapper">
          <svg viewBox="0 0 560 255" style={{ width: '100%', maxWidth: '560px' }}>
            <rect x="0" y="0" width="560" height="255" fill="#0f172a" rx="6" />
            {/* Track grid lines */}
            {[1, 2, 3, 4, 5].map((y) => (
              <g key={`h-${y}`}>
                <line x1="40" y1={sy(y)} x2="520" y2={sy(y)} stroke="#1e293b" strokeDasharray="3 3" />
                <text x="16" y={sy(y) + 4} fill="#64748b" fontSize="9">y={y}</text>
              </g>
            ))}
            {[1, 2, 3, 4, 5, 6, 7].map((x) => (
              <g key={`v-${x}`}>
                <line x1={sx(x)} y1="25" x2={sx(x)} y2="230" stroke="#1e293b" strokeDasharray="3 3" />
                <text x={sx(x)} y="244" fill="#64748b" fontSize="9" textAnchor="middle">x={x}</text>
              </g>
            ))}

            {/* NET_A Horizontal */}
            <line x1={sx(1)} y1={sy(2)} x2={sx(7)} y2={sy(2)} stroke={layerColor(netALayer)} strokeWidth="6" />
            <circle cx={sx(1)} cy={sy(2)} r="6" fill="#38bdf8" stroke="#fff" strokeWidth="1.5" />
            <text x={sx(1)} y={sy(2) - 10} fill="#bae6fd" fontSize="8.5" fontWeight="700" textAnchor="middle">A1[M1]</text>
            <circle cx={sx(7)} cy={sy(2)} r="6" fill="#38bdf8" stroke="#fff" strokeWidth="1.5" />
            <text x={sx(7)} y={sy(2) - 10} fill="#bae6fd" fontSize="8.5" fontWeight="700" textAnchor="middle">A2[M1]</text>
            <text x={sx(2.2)} y={sy(2) - 8} fill={layerColor(netALayer)} fontSize="9" fontWeight="700">NET_A [{netALayer}]</text>

            {/* NET_C Horizontal on M1 */}
            <line x1={sx(1)} y1={sy(Number(netCY))} x2={sx(7)} y2={sy(Number(netCY))} stroke="#22d3ee" strokeWidth="5" strokeDasharray="none" />
            <circle cx={sx(1)} cy={sy(Number(netCY))} r="6" fill="#22d3ee" stroke="#fff" strokeWidth="1.5" />
            <text x={sx(1)} y={sy(Number(netCY)) + 15} fill="#67e8f9" fontSize="8.5" fontWeight="700" textAnchor="middle">C1[M1]</text>
            <circle cx={sx(7)} cy={sy(Number(netCY))} r="6" fill="#22d3ee" stroke="#fff" strokeWidth="1.5" />
            <text x={sx(7)} y={sy(Number(netCY)) + 15} fill="#67e8f9" fontSize="8.5" fontWeight="700" textAnchor="middle">C2[M1]</text>
            <text x={sx(6.1)} y={sy(Number(netCY)) - 8} fill="#67e8f9" fontSize="9" fontWeight="700">NET_C [M1, y={netCY}]</text>

            {/* B1 M1 pin landing pad */}
            <line x1={sx(3.8)} y1={sy(1)} x2={sx(4.2)} y2={sy(1)} stroke="#38bdf8" strokeWidth="7" />

            {/* NET_B Vertical */}
            <line x1={sx(4)} y1={sy(1)} x2={sx(4)} y2={sy(5)} stroke={layerColor(netBLayer)} strokeWidth="6" />
            <circle cx={sx(4)} cy={sy(1)} r="6" fill="#38bdf8" stroke="#fff" strokeWidth="1.5" />
            <text x={sx(4) + 14} y={sy(1) + 4} fill="#bae6fd" fontSize="8.5" fontWeight="700">B1[M1 Pin]</text>
            <circle cx={sx(4)} cy={sy(5)} r="6" fill="#ec4899" stroke="#fff" strokeWidth="1.5" />
            <text x={sx(4) + 14} y={sy(5) + 4} fill="#fbcfe8" fontSize="8.5" fontWeight="700">B2[M2 Pin]</text>
            <text x={sx(4) + 10} y={sy(3.1)} fill={layerColor(netBLayer)} fontSize="9" fontWeight="700">NET_B [{netBLayer}]</text>

            {/* Via1 at B1 (4,1) */}
            {hasViaB1 ? (
              <g>
                <rect x={sx(4) - 6} y={sy(1) - 6} width="12" height="12" fill="#f59e0b" stroke="#ffffff" strokeWidth="1.5" rx="2" />
                <text x={sx(4) - 12} y={sy(1) + 4} fill="#fbbf24" fontSize="8.5" fontWeight="800" textAnchor="end">Via1 ✓</text>
              </g>
            ) : (
              <g>
                <circle cx={sx(4)} cy={sy(1)} r="10" fill="none" stroke="#ef4444" strokeWidth="2" strokeDasharray="2 2" />
                <text x={sx(4) - 14} y={sy(1) + 4} fill="#fca5a5" fontSize="8.5" fontWeight="800" textAnchor="end">MISSING VIA (OPEN)</text>
              </g>
            )}
          </svg>
        </div>

        {/* Live DRC & Connectivity Error Inspector */}
        <div className="rt-guide__body" style={{ marginTop: '0.85rem' }}>
          <div style={{ fontWeight: 800, fontSize: '0.84rem', marginBottom: '0.35rem' }}>
            Live DRC &amp; Connectivity Diagnostics:
          </div>
          {liveDrc.clean && liveConn.allConnected ? (
            <div style={{ color: '#047857', fontWeight: 700 }}>
              ✓ ALL CHECKS PASSED: Zero shorts, zero spacing violations, valid layer directions, and 100% pin-to-pin connectivity!
            </div>
          ) : (
            <ul className="rt-mistake-list">
              {liveDrc.errors.map((err, i) => (
                <li key={`drc-${i}`} style={{ color: '#b91c1c' }}>
                  <strong>[DRC {err.type}]</strong> {err.message}
                </li>
              ))}
              {liveConn.details.filter((d) => !d.connected).map((d, i) => (
                <li key={`conn-${i}`} style={{ color: '#b45309' }}>
                  <strong>[OPEN]</strong> {d.netId}: {d.reason}
                </li>
              ))}
            </ul>
          )}
        </div>

        {/* Interactive Detailed Routing Controls */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))', gap: '1rem', marginTop: '0.9rem' }}>
          <div>
            <label className="accum-port-label">NET_A Layer (Horizontal):</label>
            <select className="syn-opt-select" value={netALayer} onChange={(e) => setNetALayer(e.target.value)}>
              <option value="M1">M1 (Horizontal - matches M1 pins)</option>
              <option value="M2">M2 (Vertical)</option>
            </select>
          </div>
          <div>
            <label className="accum-port-label">NET_B Trunk Layer (Vertical):</label>
            <select className="syn-opt-select" value={netBLayer} onChange={(e) => setNetBLayer(e.target.value)}>
              <option value="M1">M1 (Horizontal - collides w/ NET_A)</option>
              <option value="M2">M2 (Vertical - preferred)</option>
              <option value="M4">M4 (Vertical)</option>
            </select>
          </div>
          <div>
            <label className="accum-port-label">NET_C Track Y (M1 Parallel):</label>
            <select className="syn-opt-select" value={netCY} onChange={(e) => setNetCY(Number(e.target.value))}>
              <option value={2.5}>y = 2.5 (Too close to NET_A!)</option>
              <option value={1}>y = 1.0 (Shorts B1 M1 pin pad!)</option>
              <option value={4}>y = 4.0 (Clean Clearance &ge; 1.0)</option>
              <option value={5}>y = 5.0 (Clean Clearance &ge; 1.0)</option>
            </select>
          </div>
          <div style={{ display: 'flex', alignItems: 'center' }}>
            <label style={{ display: 'flex', gap: '0.5rem', alignItems: 'center', fontWeight: 700, cursor: 'pointer', color: '#0f172a' }}>
              <input
                type="checkbox"
                checked={hasViaB1}
                onChange={(e) => setHasViaB1(e.target.checked)}
              />
              Place Via1 at B1 (4,1) [M1 &harr; M2]
            </label>
          </div>
        </div>
      </div>

      {/* Concept Check */}
      <div className="dff-challenge__concept-section">
        <h4 className="dff-challenge__section-title">
          🔬 Step 2: Inter-Layer Open Circuit Repair
        </h4>
        <div className="mux-quiz-options-group" role="radiogroup" aria-label="Via open repair question">
          <label className={`mux-quiz-option ${detailedConcept === CORRECT_VIA_OPEN_FIX_ID ? 'selected' : ''}`}>
            <input
              type="radio"
              name="rt8Concept"
              value={CORRECT_VIA_OPEN_FIX_ID}
              checked={detailedConcept === CORRECT_VIA_OPEN_FIX_ID}
              onChange={(e) => setDetailedConcept(e.target.value)}
            />
            <span className="mux-quiz-letter">A</span>
            <span className="mux-quiz-text">
              <strong>Insert Via at Layer Transition:</strong> Signals leaving an M1 standard cell pin onto a vertical M2 trunk must drop an explicit Via1 cut at the shared coordinate; otherwise oxide insulation creates an open circuit.
            </span>
          </label>
          <label className={`mux-quiz-option ${detailedConcept === 'opt-auto-touch' ? 'selected' : ''}`}>
            <input
              type="radio"
              name="rt8Concept"
              value="opt-auto-touch"
              checked={detailedConcept === 'opt-auto-touch'}
              onChange={(e) => setDetailedConcept(e.target.value)}
            />
            <span className="mux-quiz-letter">B</span>
            <span className="mux-quiz-text">
              <strong>Adjacent layers fuse automatically:</strong> M1 pins always touch M2 traces without vias.
            </span>
          </label>
        </div>
      </div>

      {validationResult && (
        <div className={`level-page__feedback ${validationResult.passed ? 'level-page__feedback--success' : 'level-page__feedback--error'}`}>
          <strong>{validationResult.passed ? '✓ Detailed Route DRC & Connectivity Clean!' : '⚠️ Violations Remaining:'}</strong> {validationResult.feedback}
        </div>
      )}

      <div style={{ textAlign: 'center' }}>
        <button type="button" className="btn btn--primary btn--lg" onClick={handleSubmit}>
          🔧 Verify Detailed Route &amp; DRC
        </button>
      </div>
    </div>
  );
}
