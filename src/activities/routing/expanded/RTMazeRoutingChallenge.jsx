/**
 * RTMazeRoutingChallenge.jsx
 * ==========================
 * RT-7: Maze Routing, Obstacles & Shortest-Path Algorithms (Lee / BFS).
 */

import React, { useState } from 'react';
import { solveMaze2D } from '../../../engine/routingEngine.js';
import {
  validateRTMazeRouting,
  validateManualPath,
  CORRECT_LEE_GUARANTEE_ID,
  RT7_WIDTH,
  RT7_HEIGHT,
  RT7_START,
  RT7_TARGET,
  RT7_OBSTACLES,
} from '../validators/validateRTMazeRouting.js';
import RoutingLessonGuide from '../RoutingLessonGuide.jsx';
import '../RoutingShared.css';

export default function RTMazeRoutingChallenge({ onVerify }) {
  const [studentPath, setStudentPath] = useState([RT7_START]);
  const [shortestLengthAns, setShortestLengthAns] = useState('');
  const [leeConcept, setLeeConcept] = useState('');
  const [endpointTestMsg, setEndpointTestMsg] = useState('');
  const [validationResult, setValidationResult] = useState(null);

  const obstacleSet = new Set(RT7_OBSTACLES.map((o) => `${o.x},${o.y}`));
  const pathCheck = validateManualPath(studentPath);
  const currentTip = studentPath[studentPath.length - 1];
  const optimalRef = solveMaze2D(RT7_START, RT7_TARGET, RT7_OBSTACLES, RT7_WIDTH, RT7_HEIGHT);

  const handleCellClick = (x, y) => {
    if (obstacleSet.has(`${x},${y}`)) return;
    // Allow clicking undo if clicking second-to-last cell
    if (studentPath.length > 1) {
      const prev = studentPath[studentPath.length - 2];
      if (prev.x === x && prev.y === y) {
        setStudentPath(studentPath.slice(0, -1));
        return;
      }
    }
    const dist = Math.abs(x - currentTip.x) + Math.abs(y - currentTip.y);
    if (dist === 1 && !studentPath.some((p) => p.x === x && p.y === y)) {
      setStudentPath([...studentPath, { x, y }]);
    }
  };

  const handleAutoLee = () => {
    if (optimalRef.success && optimalRef.path) {
      setStudentPath(optimalRef.path);
    }
  };

  const handleTestInvalidEndpoint = () => {
    const blockedRes = solveMaze2D(RT7_START, RT7_OBSTACLES[0], RT7_OBSTACLES, RT7_WIDTH, RT7_HEIGHT);
    const oobRes = solveMaze2D(RT7_START, { x: 99, y: 2 }, RT7_OBSTACLES, RT7_WIDTH, RT7_HEIGHT);
    setEndpointTestMsg(
      `Blocked check: "${blockedRes.error}" | Out-of-bounds check: "${oobRes.error}"`
    );
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    const res = validateRTMazeRouting({
      studentPath,
      shortestLengthAns,
      leeConcept,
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
          🧭 RT-7: Maze Routing, Obstacles &amp; Shortest-Path Algorithms
        </h3>
        <p className="combseq-desc">
          When an SRAM macro or pre-routed net blocks a direct straight line, EDA routers execute <strong>Lee&apos;s Maze Routing Algorithm (Breadth-First Search)</strong> on the track grid.
          Click adjacent cells from <strong>Start (1,2)</strong> to <strong>Target (6,2)</strong> to route around the blockage, or inspect how Lee BFS finds the guaranteed shortest path.
        </p>
      </div>

      <RoutingLessonGuide
        title="Maze Routing (Lee / BFS & A*) — Pipeline, Complexity & Bounds Checks"
        conceptMeaning="Maze routing expands a wavefront step-by-step (distance 1, 2, 3...) across unblocked orthogonal grid tracks from Source until reaching Target, then backtraces to extract the shortest legal wire."
        whyItMatters="Inside complex detailed routing tiles filled with macro pins, power stripes, and previously routed wires, blind L-routes collide immediately. Lee's algorithm guarantees finding a path if one exists."
        inputsFromPrevStages="Receives GCell track obstacle masks (macros/blockages/existing wires) and 2D pin coordinates (Source & Target)."
        physicalChanges="Computes concrete track waypoints while strictly avoiding blocked grid cells and staying inside core boundaries."
        exitChecks="Zero obstacle collisions, valid in-bounds endpoints, continuous orthogonal path (no diagonal hops), minimal detour penalty."
        formulas={[
          {
            label: 'Unblocked Lower Bound vs Obstacle-Detoured Length',
            equation: 'L_ideal = |x_t - x_s| + |y_t - y_s|   |   L_detour = L_ideal + 2 × k_detour',
            units: 'k_detour = perpendicular detour cells needed to bypass blockage [grid hops]',
          },
        ]}
        workedExample="From Start (1,2) to Target (6,2), ideal straight distance is 5 hops. Because cells (3,1), (3,2), (3,3), (4,3) are blocked by an SRAM macro, the shortest route detours up to row y=0 (2 extra steps up + 2 back down = +4), giving shortest length = 5 + 4 = 9 hops."
        commonMistakes={[
          {
            mistake: 'Allowing router endpoints inside blocked macros or outside chip boundaries without validation.',
            fix: 'Always validate start/target coordinates are within [0..W-1, 0..H-1] and obstacle-free before launching wavefront search.',
          },
        ]}
        disclosure="Demonstrates unweighted unit-cost BFS (Lee's algorithm); industrial routers add bend/via penalties and A* target heuristics for speed."
      />

      {/* Interactive 8x6 Maze Routing Grid */}
      <div className="card combseq-card">
        <div className="rt-workbench-bar" style={{ marginBottom: '0.85rem' }}>
          <span className="badge badge--available">Interactive 8&times;6 Track Maze Grid</span>
          <div style={{ display: 'flex', gap: '0.45rem', flexWrap: 'wrap' }}>
            <span className={`rt-stat-pill ${pathCheck.valid ? 'rt-stat-pill--pass' : 'rt-stat-pill--warn'}`}>
              Current Path: {studentPath.length - 1} hops ({pathCheck.valid ? 'Target Reached!' : 'Click adjacent tile'})
            </span>
            <button type="button" className="btn btn--secondary btn--sm" onClick={handleAutoLee}>
              🤖 Run Lee BFS Auto-Route
            </button>
            <button
              type="button"
              className="btn btn--ghost btn--sm"
              onClick={() => setStudentPath(studentPath.length > 1 ? studentPath.slice(0, -1) : studentPath)}
            >
              ↩ Undo
            </button>
            <button type="button" className="btn btn--ghost btn--sm" onClick={() => setStudentPath([RT7_START])}>
              Reset
            </button>
          </div>
        </div>

        <div className="dff-schematic-wrapper">
          <svg viewBox="0 0 500 370" style={{ width: '100%', maxWidth: '500px' }}>
            <rect x="0" y="0" width="500" height="370" fill="#0f172a" rx="6" />
            {Array.from({ length: RT7_HEIGHT }).map((_, y) =>
              Array.from({ length: RT7_WIDTH }).map((__, x) => {
                const isStart = x === RT7_START.x && y === RT7_START.y;
                const isTarget = x === RT7_TARGET.x && y === RT7_TARGET.y;
                const isObs = obstacleSet.has(`${x},${y}`);
                const pathIdx = studentPath.findIndex((p) => p.x === x && p.y === y);
                const isAdjacentToTip = Math.abs(x - currentTip.x) + Math.abs(y - currentTip.y) === 1 && !isObs && pathIdx === -1;

                const fill = isObs
                  ? '#7f1d1d'
                  : isStart
                  ? '#0284c7'
                  : isTarget
                  ? '#be185d'
                  : pathIdx >= 0
                  ? '#047857'
                  : isAdjacentToTip
                  ? '#1e3a5f'
                  : '#1e293b';

                const stroke = isAdjacentToTip ? '#38bdf8' : isObs ? '#ef4444' : '#334155';
                const cx = 18 + x * 58;
                const cy = 14 + y * 57;
                return (
                  <g
                    key={`${x}-${y}`}
                    style={{ cursor: isObs ? 'not-allowed' : 'pointer' }}
                    onClick={() => handleCellClick(x, y)}
                  >
                    <rect x={cx} y={cy} width="52" height="50" fill={fill} stroke={stroke} strokeWidth={isAdjacentToTip ? 2 : 1} rx="4" />
                    <text x={cx + 26} y={cy + 20} fill="#cbd5e1" fontSize="9" textAnchor="middle">
                      ({x},{y})
                    </text>
                    <text x={cx + 26} y={cy + 36} fill="#ffffff" fontSize="10" fontWeight="800" textAnchor="middle">
                      {isObs ? 'BLK' : isStart ? 'START' : isTarget ? 'TARGET' : pathIdx >= 0 ? `#${pathIdx}` : ''}
                    </text>
                  </g>
                );
              })
            )}
          </svg>
        </div>

        <div className="rt-workbench-bar" style={{ marginTop: '0.75rem' }}>
          <button type="button" className="btn btn--ghost btn--sm" onClick={handleTestInvalidEndpoint}>
            🛡️ Test Invalid / Blocked Endpoint Guard
          </button>
          <span style={{ fontSize: '0.8rem', color: '#334155', flex: '1 1 280px' }}>
            {endpointTestMsg || 'Tip: Highlighted blue cells show legal next orthogonal steps from your wire tip.'}
          </span>
        </div>
      </div>

      {/* Step 1: Shortest Length */}
      <div className="card combseq-card">
        <h4 className="dff-challenge__section-title">
          📋 Step 1: Shortest Path Calculation Around Blockages
        </h4>
        <p className="rt-hint-text">
          What is the minimum Manhattan hop length from <code>Start (1,2)</code> to <code>Target (6,2)</code> avoiding obstacles <code>(3,1), (3,2), (3,3), (4,3)</code>?
        </p>
        <div style={{ maxWidth: '240px', marginTop: '0.75rem' }}>
          <label className="accum-port-label">Minimum Path Length (hops):</label>
          <input
            type="number"
            placeholder={`e.g. ${optimalRef.length}`}
            className="syn-opt-input"
            value={shortestLengthAns}
            onChange={(e) => setShortestLengthAns(e.target.value)}
          />
        </div>
      </div>

      {/* Step 2: Lee BFS Guarantee */}
      <div className="dff-challenge__concept-section">
        <h4 className="dff-challenge__section-title">
          🔬 Step 2: Lee Wavefront Search Property
        </h4>
        <div className="mux-quiz-options-group" role="radiogroup" aria-label="Lee algorithm property">
          <label className={`mux-quiz-option ${leeConcept === CORRECT_LEE_GUARANTEE_ID ? 'selected' : ''}`}>
            <input
              type="radio"
              name="rt7Concept"
              value={CORRECT_LEE_GUARANTEE_ID}
              checked={leeConcept === CORRECT_LEE_GUARANTEE_ID}
              onChange={(e) => setLeeConcept(e.target.value)}
            />
            <span className="mux-quiz-letter">A</span>
            <span className="mux-quiz-text">
              <strong>Guaranteed Shortest Path via BFS Wavefront:</strong> Expanding uniformly ring-by-ring by distance guarantees the first path reaching Target has minimal wirelength on an unweighted grid, if any unblocked path exists.
            </span>
          </label>
          <label className={`mux-quiz-option ${leeConcept === 'opt-random-walk' ? 'selected' : ''}`}>
            <input
              type="radio"
              name="rt7Concept"
              value="opt-random-walk"
              checked={leeConcept === 'opt-random-walk'}
              onChange={(e) => setLeeConcept(e.target.value)}
            />
            <span className="mux-quiz-letter">B</span>
            <span className="mux-quiz-text">
              <strong>Pushes straight through macros:</strong> Maze routers ignore obstacle cells to save runtime.
            </span>
          </label>
        </div>
      </div>

      {validationResult && (
        <div className={`level-page__feedback ${validationResult.passed ? 'level-page__feedback--success' : 'level-page__feedback--error'}`}>
          <strong>{validationResult.passed ? '✓ Optimal Maze Route Verified!' : '⚠️ Route Issue:'}</strong> {validationResult.feedback}
        </div>
      )}

      <div style={{ textAlign: 'center' }}>
        <button type="button" className="btn btn--primary btn--lg" onClick={handleSubmit}>
          🧭 Verify Maze Routing Solution
        </button>
      </div>
    </div>
  );
}
