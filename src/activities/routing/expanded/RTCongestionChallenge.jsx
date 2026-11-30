/**
 * RTCongestionChallenge.jsx
 * =========================
 * RT-6: Global Routing Congestion, Demand, Capacity & Overflow.
 */

import React, { useState } from 'react';
import {
  validateRTCongestion,
  evaluateRT6CongestionGrid,
  CORRECT_OVERFLOW_CAUSE_ID,
} from '../validators/validateRTCongestion.js';
import RoutingLessonGuide from '../RoutingLessonGuide.jsx';
import '../RoutingShared.css';

export default function RTCongestionChallenge({ onVerify }) {
  const [netBRoute, setNetBRoute] = useState('center');
  const [netCRoute, setNetCRoute] = useState('center');
  const [utilizationAns, setUtilizationAns] = useState('');
  const [overflowConcept, setOverflowConcept] = useState('');
  const [validationResult, setValidationResult] = useState(null);

  const { congestionGrid, summary } = evaluateRT6CongestionGrid(netBRoute, netCRoute);
  const isOverflowFree = summary.totalOverflow === 0;

  const handleSubmit = (e) => {
    e.preventDefault();
    const res = validateRTCongestion({
      netBRoute,
      netCRoute,
      utilizationAns,
      overflowConcept,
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
          🚦 RT-6: Global Routing Congestion, Demand, Capacity &amp; Overflow
        </h3>
        <p className="combseq-desc">
          Before drawing single tracks, the global router partitions the chip into coarse <strong>GCells (Global Routing Tiles)</strong>.
          Each GCell has a fixed track <strong>Capacity</strong> (minus space blocked by macros/power rails). If too many nets traverse one region (<strong>Demand &gt; Capacity</strong>), the tile enters <strong>Overflow</strong>.
        </p>
      </div>

      <RoutingLessonGuide
        title="Global Routing Congestion — Pipeline, Formulas & Repair"
        conceptMeaning="Global routing assigns coarse tile-by-tile corridors for every net to avoid local traffic jams where demand exceeds metal track capacity."
        whyItMatters="Detailed routers fail or create hundreds of short violations if handed a congested global map (> 100% GCell utilization or sustained overflow)."
        inputsFromPrevStages="Receives cell & macro placements (from Placement/Floorplanning), blockage keepouts, and metal layer track counts per unit tile."
        physicalChanges="Computes coarse Steiner/pattern corridors across GCells and spreads non-critical detours around congested macro channels."
        exitChecks="Total GCell overflow = 0 (or < 0.5% isolated hotspot in industrial runs) before launching Detailed Routing."
        formulas={[
          {
            label: 'GCell Utilization & Overflow',
            equation: 'Utilization = (Demand / Capacity) × 100%   |   Overflow = max(0, Demand - Capacity)',
            units: 'Demand & Capacity in routing tracks → Overflow [tracks]',
          },
        ]}
        workedExample="If 5 signal nets cross a GCell edge whose metal track capacity is only 4 tracks, Utilization = (5 / 4) × 100% = 125% and Overflow = 5 - 4 = 1 track (unroutable without detouring or layer promotion!)."
        commonMistakes={[
          {
            mistake: 'Routing every net along its shortest L-path straight through the middle of the core.',
            fix: 'Use congestion-aware rip-up & reroute: allow slightly longer detours on non-critical nets (like Net B / Net C) around saturated channels.',
          },
        ]}
        disclosure="Grid represents a simplified 5×4 GCell model summing 1 unit of demand per net passing through each tile."
      />

      {/* Interactive 5x4 GCell Congestion Grid */}
      <div className="card combseq-card">
        <div className="rt-workbench-bar" style={{ marginBottom: '0.85rem' }}>
          <span className="badge badge--available">Interactive 5&times;4 Global Routing GCell Heatmap</span>
          <div style={{ display: 'flex', gap: '0.45rem', flexWrap: 'wrap' }}>
            <span className={`rt-stat-pill ${isOverflowFree ? 'rt-stat-pill--pass' : 'rt-stat-pill--fail'}`}>
              Total Overflow: {summary.totalOverflow} tracks {isOverflowFree ? '(CLEAN)' : '(OVERFLOW!)'}
            </span>
            <span className="rt-stat-pill">
              Peak Util: {(summary.maxUtilization * 100).toFixed(0)}%
            </span>
          </div>
        </div>

        <div className="dff-schematic-wrapper">
          <svg viewBox="0 0 560 270" style={{ width: '100%', maxWidth: '560px' }}>
            <rect x="0" y="0" width="560" height="270" fill="#0f172a" rx="6" />
            {congestionGrid.grid.map((row, y) =>
              row.map((cell, x) => {
                const util = cell.capacity > 0 ? cell.demand / cell.capacity : 0;
                const overflow = Math.max(0, cell.demand - cell.capacity);
                const fill =
                  overflow > 0 ? '#991b1b' :
                  util >= 0.85 ? '#92400e' :
                  util >= 0.5 ? '#065f46' : '#1e293b';
                const stroke = overflow > 0 ? '#ef4444' : '#334155';
                const rx = 30 + x * 102;
                const ry = 20 + y * 58;
                return (
                  <g key={`${x}-${y}`}>
                    <rect x={rx} y={ry} width="94" height="50" fill={fill} stroke={stroke} strokeWidth={overflow > 0 ? 2.5 : 1} rx="4" />
                    <text x={rx + 47} y={ry + 18} fill="#e2e8f0" fontSize="10" fontWeight="700" textAnchor="middle">
                      GCell ({x},{y})
                    </text>
                    <text x={rx + 47} y={ry + 33} fill="#cbd5e1" fontSize="9.5" textAnchor="middle">
                      D:{cell.demand} / C:{cell.capacity}
                    </text>
                    <text x={rx + 47} y={ry + 45} fill={overflow > 0 ? '#fca5a5' : '#94a3b8'} fontSize="8.5" fontWeight="700" textAnchor="middle">
                      {overflow > 0 ? `OVF +${overflow}` : `${Math.round(util * 100)}% util`}
                    </text>
                  </g>
                );
              })
            )}
          </svg>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '1rem', marginTop: '0.9rem' }}>
          <div>
            <label className="accum-port-label">Net B Global Corridor:</label>
            <select
              className="syn-opt-select"
              value={netBRoute}
              onChange={(e) => setNetBRoute(e.target.value)}
            >
              <option value="center">Center Channel (Through GCell 1,1 &amp; 2,1)</option>
              <option value="top">Top Detour Corridor (Row y=0)</option>
            </select>
          </div>
          <div>
            <label className="accum-port-label">Net C Global Corridor:</label>
            <select
              className="syn-opt-select"
              value={netCRoute}
              onChange={(e) => setNetCRoute(e.target.value)}
            >
              <option value="center">Center Channel (Through GCell 1,1 &amp; 2,1)</option>
              <option value="bottom">Bottom Detour Corridor (Row y=3)</option>
            </select>
          </div>
        </div>
      </div>

      {/* Quantitative Utilization Check */}
      <div className="card combseq-card">
        <h4 className="dff-challenge__section-title">
          📋 Step 1: Compute GCell Utilization Ratio
        </h4>
        <p className="rt-hint-text">
          Suppose a GCell edge has a routing <code>Capacity = 4 tracks</code>, and global routing assigns <code>Demand = 5 nets</code> through that edge.
          Compute the edge Utilization percentage (%).
        </p>
        <div style={{ maxWidth: '240px', marginTop: '0.75rem' }}>
          <label className="accum-port-label">Utilization (%):</label>
          <input
            type="number"
            placeholder="e.g. 125"
            className="syn-opt-input"
            value={utilizationAns}
            onChange={(e) => setUtilizationAns(e.target.value)}
          />
        </div>
      </div>

      {/* Concept Check */}
      <div className="dff-challenge__concept-section">
        <h4 className="dff-challenge__section-title">
          🔬 Step 2: What Happens When Demand Exceeds Capacity?
        </h4>
        <div className="mux-quiz-options-group" role="radiogroup" aria-label="Congestion overflow question">
          <label className={`mux-quiz-option ${overflowConcept === CORRECT_OVERFLOW_CAUSE_ID ? 'selected' : ''}`}>
            <input
              type="radio"
              name="rt6Concept"
              value={CORRECT_OVERFLOW_CAUSE_ID}
              checked={overflowConcept === CORRECT_OVERFLOW_CAUSE_ID}
              onChange={(e) => setOverflowConcept(e.target.value)}
            />
            <span className="mux-quiz-letter">A</span>
            <span className="mux-quiz-text">
              <strong>Track Capacity Exceeded (Overflow):</strong> More signals demand space than physical metal pitch allows, causing detours, severe DRC shorts, or unrouted nets unless nets are re-distributed.
            </span>
          </label>
          <label className={`mux-quiz-option ${overflowConcept === 'opt-zero-problem' ? 'selected' : ''}`}>
            <input
              type="radio"
              name="rt6Concept"
              value="opt-zero-problem"
              checked={overflowConcept === 'opt-zero-problem'}
              onChange={(e) => setOverflowConcept(e.target.value)}
            />
            <span className="mux-quiz-letter">B</span>
            <span className="mux-quiz-text">
              <strong>No impact:</strong> Any number of parallel wires can occupy the exact same track without shorting.
            </span>
          </label>
        </div>
      </div>

      {validationResult && (
        <div className={`level-page__feedback ${validationResult.passed ? 'level-page__feedback--success' : 'level-page__feedback--error'}`}>
          <strong>{validationResult.passed ? '✓ Global Congestion Cleared!' : '⚠️ Check Global Route:'}</strong> {validationResult.feedback}
        </div>
      )}

      <div style={{ textAlign: 'center' }}>
        <button type="button" className="btn btn--primary btn--lg" onClick={handleSubmit}>
          🚦 Verify Global Congestion Solution
        </button>
      </div>
    </div>
  );
}
