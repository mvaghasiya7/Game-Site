/**
 * GDSTapeoutPrepChallenge.jsx
 * ============================
 * Interactive Level 4 (gds-4): Fabrication-Stage Antenna Effect, OPC,
 * and CMP Pattern Density & DRC-Aware Dummy Metal Fill Lab (`PDPlayground-Edu130`).
 */

import React, { useMemo, useState } from 'react';
import {
  validateGDSTapeoutPrep,
  CORRECT_ANTENNA_DIODE_ID,
  CORRECT_OPC_ID,
  CORRECT_CMP_CONCEPT_ID,
} from './validators/validateGDSTapeoutPrep.js';
import { evaluateEducationalAntenna } from '../../engine/gds/gdsAntennaEngine.js';
import {
  evaluateCmpWindowDensity,
  generateDrcAwareDummyFill,
  runEducationalDrc,
} from '../../engine/gds/gdsDrcEngine.js';
import { cloneLayoutDatabase, makeRect } from '../../engine/gds/gdsLayoutDb.js';
import { CMP_LAB_REGION, createCmpDensityLabPreset } from '../../engine/gds/gdsPresets.js';
import { EDU_LAYER_STACK, SYNTHETIC_RULE_DECK } from '../../engine/gds/gdsTechnology.js';
import '../rtl/RTLCombSeqChallenge.css';
import '../rtl/RTLDFFChallenge.css';
import '../rtl/RTLMuxChallenge.css';
import './GDSTapeoutPrepChallenge.css';

const CMP_LAYERS = ['M1', 'M2', 'M3'];

export default function GDSTapeoutPrepChallenge({ onVerify }) {
  const [antennaRatioAns, setAntennaRatioAns] = useState('');
  const [mitigationMode, setMitigationMode] = useState('none'); // 'none' | 'm3-diode-too-late' | 'm3-jumper' | 'm1-diode'
  const [jumperSplitFactor, setJumperSplitFactor] = useState(2);
  const [diodeDecision, setDiodeDecision] = useState('');
  const [opcConcept, setOpcConcept] = useState('');
  const [cmpConcept, setCmpConcept] = useState('');

  // Real CMP layout state (starts with intentionally sparse multi-layer coupon)
  const [cmpDb, setCmpDb] = useState(() => createCmpDensityLabPreset());
  const [activeCmpLayer, setActiveCmpLayer] = useState('M2');
  const [selectedWindowId, setSelectedWindowId] = useState('M2_W_0_0');
  const [validationResult, setValidationResult] = useState(null);

  const diodeStage = mitigationMode === 'm1-diode'
    ? 'M1'
    : mitigationMode === 'm3-diode-too-late'
    ? 'M3'
    : 'none';

  const antEval = useMemo(
    () =>
      evaluateEducationalAntenna({
        metalAreaUm2: 20.0,
        gateAreaUm2: 0.05,
        maxAllowedRatio: 300,
        layerKey: 'M2',
        hasDiodeAtOrBelowStage: diodeStage === 'M1',
        jumperSplitFactor: mitigationMode === 'm3-jumper' ? jumperSplitFactor : 1,
      }),
    [mitigationMode, diodeStage, jumperSplitFactor]
  );

  // Live sliding-window CMP density + geometry DRC on real layout DB
  const cmpDensityEval = useMemo(
    () => evaluateCmpWindowDensity(cmpDb, { layers: CMP_LAYERS, regionRect: CMP_LAB_REGION }),
    [cmpDb]
  );
  const cmpDrcEval = useMemo(
    () => runEducationalDrc(cmpDb, { checkDensity: false }),
    [cmpDb]
  );

  const activeLayerReport = cmpDensityEval.layers[activeCmpLayer] || cmpDensityEval.layers.M2;
  const activeWindows = activeLayerReport?.windows || [];
  const inspectedWindow =
    activeWindows.find((w) => w.id === selectedWindowId) ||
    activeWindows.find((w) => w.status !== 'PASS') ||
    activeWindows[0] ||
    null;

  const activeLayerShapes = useMemo(
    () => (cmpDb.cells?.CMP_COUPON_TOP?.shapes || []).filter((s) => s.layerKey === activeCmpLayer),
    [cmpDb, activeCmpLayer]
  );

  const cmpOverallReady = Boolean(cmpDensityEval.passed && cmpDrcEval.passed);

  // Interactive slot coordinates inside CMP_COUPON_TOP for point-and-click dummy fill placement/removal
  const interactiveSlots = useMemo(() => {
    const slots = [];
    const tileSize = SYNTHETIC_RULE_DECK.rules.densityByLayer?.[activeCmpLayer]?.dummyTileDbu || 400;
    const gap = 220;
    const pitch = tileSize + gap;
    let idx = 0;
    for (let y = 380; y + tileSize <= 3160; y += pitch) {
      for (let x = 2200; x + tileSize <= 4850; x += pitch) {
        slots.push({ id: `MAN_${activeCmpLayer}_${++idx}`, x1: x, y1: y, x2: x + tileSize, y2: y + tileSize });
      }
    }
    return slots;
  }, [activeCmpLayer]);

  const handleToggleSlotTile = (slot) => {
    const next = cloneLayoutDatabase(cmpDb);
    const shapes = next.cells.CMP_COUPON_TOP.shapes;
    const existingIdx = shapes.findIndex((s) => s.id === slot.id);
    if (existingIdx >= 0) {
      shapes.splice(existingIdx, 1);
    } else {
      shapes.push(makeRect(slot.id, activeCmpLayer, slot.x1, slot.y1, slot.x2, slot.y2, { datatype: 0, purpose: 'dummy-fill' }));
    }
    setCmpDb(next);
  };

  const handleRemoveFillShape = (shapeId) => {
    const next = cloneLayoutDatabase(cmpDb);
    next.cells.CMP_COUPON_TOP.shapes = next.cells.CMP_COUPON_TOP.shapes.filter((s) => s.id !== shapeId);
    setCmpDb(next);
  };

  const handleAutoFillAllLayers = () => {
    let next = cloneLayoutDatabase(cmpDb);
    // Strip any previously planted DRC-bad / flood / overlap hazard shapes before generating clean fill
    next.cells.CMP_COUPON_TOP.shapes = next.cells.CMP_COUPON_TOP.shapes.filter(
      (s) => !String(s.id).startsWith('HAZARD_')
    );
    for (const lk of CMP_LAYERS) {
      next = generateDrcAwareDummyFill(next, {
        layerKey: lk,
        regionRect: CMP_LAB_REGION,
        targetDensityPct: lk === 'M1' ? 30 : 25,
      }).db;
    }
    setCmpDb(next);
  };

  const handleInjectKeepoutDrcFill = () => {
    const next = cloneLayoutDatabase(cmpDb);
    next.cells.CMP_COUPON_TOP.shapes = next.cells.CMP_COUPON_TOP.shapes.filter((s) => s.id !== 'HAZARD_DRC_CLOSE');
    // Place M2 dummy fill only 80 nm right of CMP_TRK_M2_A (x2=1800) -> violates M2 min spacing (140 nm)
    next.cells.CMP_COUPON_TOP.shapes.push(
      makeRect('HAZARD_DRC_CLOSE', 'M2', 1880, 400, 2240, 760, { datatype: 0, purpose: 'dummy-fill' })
    );
    setActiveCmpLayer('M2');
    setCmpDb(next);
  };

  const handleInjectExcessiveOverfill = () => {
    const next = cloneLayoutDatabase(cmpDb);
    next.cells.CMP_COUPON_TOP.shapes = next.cells.CMP_COUPON_TOP.shapes.filter(
      (s) => !(s.layerKey === activeCmpLayer && (s.purpose === 'dummy-fill' || String(s.id).startsWith('FILL_') || String(s.id).startsWith('MAN_') || String(s.id).startsWith('HAZARD_')))
    );
    // Giant DRC-clean wide metal plate (>= 300nm clear of left wires) pushing right-hand windows > 75% (CMP erosion hazard)
    next.cells.CMP_COUPON_TOP.shapes.push(
      makeRect('HAZARD_OVERFILL', activeCmpLayer, 2250, 500, 4800, 3000, { datatype: 0, purpose: 'dummy-fill' })
    );
    setCmpDb(next);
  };

  const handleInjectOverlapProof = () => {
    const next = cloneLayoutDatabase(cmpDb);
    next.cells.CMP_COUPON_TOP.shapes = next.cells.CMP_COUPON_TOP.shapes.filter(
      (s) => !(s.layerKey === activeCmpLayer && (s.purpose === 'dummy-fill' || String(s.id).startsWith('FILL_') || String(s.id).startsWith('MAN_') || String(s.id).startsWith('HAZARD_')))
    );
    // Two 1000x1000 tiles overlapping by 500x1000 inside W_1_2 (2000..4000, 1000..3000) -> Naive sum = 2.00 um^2, True union = 1.50 um^2!
    next.cells.CMP_COUPON_TOP.shapes.push(
      makeRect('HAZARD_OV_A', activeCmpLayer, 2400, 1200, 3400, 2200, { datatype: 0, purpose: 'dummy-fill' }),
      makeRect('HAZARD_OV_B', activeCmpLayer, 2900, 1200, 3900, 2200, { datatype: 0, purpose: 'dummy-fill' })
    );
    setSelectedWindowId(`${activeCmpLayer}_W_1_2`);
    setCmpDb(next);
  };

  const handleClearDummyFill = () => {
    const next = cloneLayoutDatabase(cmpDb);
    next.cells.CMP_COUPON_TOP.shapes = next.cells.CMP_COUPON_TOP.shapes.filter(
      (s) => !(s.purpose === 'dummy-fill' || String(s.id).startsWith('FILL_') || String(s.id).startsWith('MAN_') || String(s.id).startsWith('HAZARD_'))
    );
    setCmpDb(next);
  };

  const handleResetCmpCoupon = () => {
    setCmpDb(createCmpDensityLabPreset());
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    const result = validateGDSTapeoutPrep({
      antennaRatioAns,
      mitigationMode,
      jumperSplitFactor,
      diodeStage,
      diodeDecision,
      opcConcept,
      cmpConcept,
      cmpLayoutDb: cmpDb,
      cmpLayers: CMP_LAYERS,
    });
    setValidationResult(result);
    if (result.passed && onVerify) {
      onVerify(result);
    }
  };

  return (
    <div className="gds-prep-challenge">
      <div className="combseq-concept-box">
        <h3 className="combseq-heading">
          📡 Fabrication-Stage Antenna Effect &amp; Optical Proximity Correction (OPC)
        </h3>
        <p className="combseq-desc">
          During plasma dry-etching of Metal 2 (<strong>M2 etch stage</strong>), ionized plasma deposits electrostatic charge onto
          exposed M2 islands wired to tiny MOS gates. Critically, upper layers like <code>M3</code>{' '}
          <strong>have not been fabricated yet during M2 etch</strong>! Therefore, only a diode already connected at or below{' '}
          <code>M1</code> — or breaking the M2 run with an upper <code>M3</code> bridge jumper so each isolated M2 segment stays
          within the rule ratio — prevents gate-oxide plasma damage.
        </p>
      </div>

      {/* Live Antenna Stage Simulator */}
      <div className="card combseq-card" data-testid="gds4-simulator">
        <div className="gds4-sim-header">
          <div>
            <span className="badge badge--available">Interactive Plasma-Etch Stage Simulator (M2 Etch Step)</span>
            <span className="gds4-sub">
              Total M2 Trace Area: <strong>20.0 &micro;m&sup2;</strong> &middot; MOS Gate Oxide Area:{' '}
              <strong>0.05 &micro;m&sup2;</strong> &middot; Educational Rule Limit: <strong>300:1</strong>
            </span>
          </div>
          <span
            className={`gds4-status-pill ${antEval.passed ? 'pass' : 'fail'}`}
            data-testid="gds4-sim-status"
          >
            {antEval.passed ? `✓ SAFE (AR = ${antEval.ratio.toFixed(1)})` : `⚠️ ANTENNA VIOLATION (AR = ${antEval.ratio.toFixed(1)} > 300)`}
          </span>
        </div>

        <div className="gds4-sim-grid">
          {/* Diagram */}
          <div className="gds4-svg-box">
            <svg viewBox="0 0 600 238" width="100%" aria-label="Antenna etch stage schematic">
              {/* Plasma Ion Arrows */}
              <g opacity="0.75">
                {Array.from({ length: 8 }).map((_, idx) => (
                  <g key={idx}>
                    <line x1={85 + idx * 60} y1="10" x2={85 + idx * 60} y2="38" stroke="#f43f5e" strokeWidth="2" strokeDasharray="3 3" />
                    <polygon points={`${81 + idx * 60},36 ${89 + idx * 60},36 ${85 + idx * 60},44`} fill="#f43f5e" />
                  </g>
                ))}
              </g>
              <text x="300" y="57" textAnchor="middle" fill="#fda4af" fontSize="11" fontWeight="700">
                M2 PLASMA ETCH STAGE (M3 NOT YET BUILT!)
              </text>

              {/* M2 Segments */}
              {mitigationMode === 'm3-jumper' && jumperSplitFactor >= 2 ? (
                <>
                  <rect x="65" y="92" width="215" height="22" rx="4" fill="#db2777" stroke="#fbcfe8" strokeWidth="1.5" />
                  <rect x="320" y="92" width="215" height="22" rx="4" fill="#db2777" stroke="#fbcfe8" strokeWidth="1.5" />
                  <rect x="242" y="67" width="116" height="16" rx="3" fill="rgba(14, 165, 233, 0.14)" stroke="#38bdf8" strokeWidth="1.5" strokeDasharray="4 3" />
                  <text x="300" y="79" textAnchor="middle" fill="#38bdf8" fontSize="9.5" fontWeight="700">
                    M3 Jumper (built later)
                  </text>
                </>
              ) : (
                <rect x="65" y="92" width="470" height="22" rx="4" fill="#db2777" stroke="#fbcfe8" strokeWidth="1.5" />
              )}
              <text x="170" y="107" textAnchor="middle" fill="#ffffff" fontSize="10.5" fontWeight="700">
                M2 Segment ({mitigationMode === 'm3-jumper' ? `${(20 / jumperSplitFactor).toFixed(1)}` : '20.0'} µm²)
              </text>

              {/* VIA1 + M1 + GATE */}
              <rect x="115" y="114" width="14" height="22" fill="#eab308" />
              <rect x="90" y="136" width="120" height="16" rx="3" fill="#2563eb" />
              <text x="150" y="148" textAnchor="middle" fill="#ffffff" fontSize="9.5" fontWeight="700">M1</text>

              <rect x="122" y="152" width="10" height="16" fill="#94a3b8" />
              <rect x="102" y="168" width="50" height="18" rx="3" fill="#dc2626" />
              <text x="127" y="181" textAnchor="middle" fill="#ffffff" fontSize="9.5" fontWeight="700">Gate 0.05</text>

              {/* Diodes */}
              {mitigationMode === 'm1-diode' && (
                <>
                  <line x1="190" y1="152" x2="190" y2="176" stroke="#10b981" strokeWidth="3" />
                  <rect x="172" y="176" width="38" height="22" rx="4" fill="#065f46" stroke="#34d399" />
                  <text x="191" y="191" textAnchor="middle" fill="#a7f3d0" fontSize="9.5" fontWeight="700">M1 Diode ✓</text>
                </>
              )}

              {mitigationMode === 'm3-diode-too-late' && (
                <>
                  <rect x="430" y="164" width="90" height="24" rx="4" fill="#7f1d1d" stroke="#f87171" />
                  <text x="475" y="180" textAnchor="middle" fill="#fecaca" fontSize="9.5" fontWeight="700">M3 Diode (OPEN!)</text>
                  <line x1="475" y1="114" x2="475" y2="164" stroke="#ef4444" strokeWidth="2" strokeDasharray="4 4" />
                </>
              )}

              {/* Silicon Substrate */}
              <rect x="45" y="204" width="510" height="24" rx="4" fill="#1e293b" stroke="#475569" />
              <text x="300" y="220" textAnchor="middle" fill="#94a3b8" fontSize="10.5" fontWeight="700">
                P-Substrate (Ground Drain)
              </text>
            </svg>
          </div>

          {/* Controls */}
          <div className="gds4-controls-col">
            <div className="gds4-ctrl-label">Choose Fabrication Mitigation Strategy at M2 Etch:</div>
            <div className="gds4-btn-stack">
              <button
                type="button"
                data-testid="gds4-mode-none"
                className={`gds4-mode-btn ${mitigationMode === 'none' ? 'active' : ''}`}
                onClick={() => setMitigationMode('none')}
              >
                None (Full 20.0 &micro;m&sup2; M2 &rarr; Gate)
              </button>
              <button
                type="button"
                data-testid="gds4-mode-m3-diode"
                className={`gds4-mode-btn ${mitigationMode === 'm3-diode-too-late' ? 'active' : ''}`}
                onClick={() => setMitigationMode('m3-diode-too-late')}
              >
                Attach Diode via M3 Only (Test Order!)
              </button>
              <button
                type="button"
                data-testid="gds4-mode-m3-jumper"
                className={`gds4-mode-btn ${mitigationMode === 'm3-jumper' ? 'active' : ''}`}
                onClick={() => setMitigationMode('m3-jumper')}
              >
                Split M2 Island Using Upper M3 Jumper
              </button>
              <button
                type="button"
                data-testid="gds4-mode-m1-diode"
                className={`gds4-mode-btn ${mitigationMode === 'm1-diode' ? 'active' : ''}`}
                onClick={() => setMitigationMode('m1-diode')}
              >
                Attach Protection Diode at M1 (Active at M2 Etch)
              </button>
            </div>

            {mitigationMode === 'm3-jumper' && (
              <label className="gds4-split-slider">
                <span>M2 Segments Split Count: <strong>{jumperSplitFactor}</strong> (Exposed M2 = {(20 / jumperSplitFactor).toFixed(2)} &micro;m&sup2;)</span>
                <input
                  type="range"
                  min={1}
                  max={4}
                  step={1}
                  value={jumperSplitFactor}
                  data-testid="gds4-split-slider"
                  onChange={(e) => setJumperSplitFactor(Number(e.target.value))}
                />
              </label>
            )}

            <div className="gds4-eval-readout" data-testid="gds4-eval-reason">
              <strong>Engine Readout:</strong> {antEval.reason}
            </div>
          </div>
        </div>
      </div>

      {/* Step 1: Antenna Ratio Calculation */}
      <div className="dff-challenge__concept-section">
        <h4 className="dff-challenge__section-title">🧮 Step 1: Calculate Baseline Unmitigated M2 Antenna Ratio</h4>
        <div className="mux-quiz-prompt">
          Before mitigation, compute <code>AR = (Exposed M2 Area) / (Gate Area)</code> for <code>20.0 &micro;m&sup2;</code> M2 connected to <code>0.05 &micro;m&sup2;</code> gate oxide:
        </div>
        <div className="gds4-calc-row">
          <label htmlFor="gds4-ar-input">Baseline Antenna Ratio:</label>
          <input
            id="gds4-ar-input"
            type="number"
            className="gds4-number-input"
            data-testid="gds4-ar-input"
            placeholder="e.g. 400"
            value={antennaRatioAns}
            onChange={(e) => setAntennaRatioAns(e.target.value)}
          />
          <span className="gds4-limit-note">(Educational Limit = 300)</span>
        </div>
      </div>

      {/* Step 2: Fabrication Order Question */}
      <div className="dff-challenge__concept-section">
        <h4 className="dff-challenge__section-title">🛠️ Step 2: Why Fabrication Order Controls Antenna Mitigation</h4>
        <div className="mux-quiz-options-group" role="radiogroup" aria-label="Antenna mitigation timing">
          <label className={`mux-quiz-option ${diodeDecision === CORRECT_ANTENNA_DIODE_ID ? 'selected' : ''}`}>
            <input
              type="radio"
              name="diodeQuiz"
              value={CORRECT_ANTENNA_DIODE_ID}
              checked={diodeDecision === CORRECT_ANTENNA_DIODE_ID}
              onChange={(e) => setDiodeDecision(e.target.value)}
            />
            <span className="mux-quiz-letter">A</span>
            <span className="mux-quiz-text">
              <strong>Mitigations must be active BEFORE or AT the plasma etch layer:</strong> During M2 etching, an <code>M1</code> diode connected beneath M2 safely discharges ions to substrate, or an <code>M3</code> jumper isolates smaller M2 segments until M3 later connects them. Adding a diode only at <code>M3</code> fails during M2 etch!
            </span>
          </label>
          <label className={`mux-quiz-option ${diodeDecision === 'opt-antenna-m3-diode' ? 'selected' : ''}`}>
            <input
              type="radio"
              name="diodeQuiz"
              value="opt-antenna-m3-diode"
              checked={diodeDecision === 'opt-antenna-m3-diode'}
              onChange={(e) => setDiodeDecision(e.target.value)}
            />
            <span className="mux-quiz-letter">B</span>
            <span className="mux-quiz-text">
              <strong>Metal layers are fabricated top-down:</strong> Placing a diode at M3 protects M1 and M2 before they are etched.
            </span>
          </label>
        </div>
      </div>

      {/* Step 3: OPC */}
      <div className="dff-challenge__concept-section">
        <h4 className="dff-challenge__section-title">🔆 Step 3: Optical Proximity Correction (OPC)</h4>
        <div className="mux-quiz-options-group" role="radiogroup" aria-label="OPC question">
          <label className={`mux-quiz-option ${opcConcept === CORRECT_OPC_ID ? 'selected' : ''}`}>
            <input
              type="radio"
              name="opcQuiz"
              value={CORRECT_OPC_ID}
              checked={opcConcept === CORRECT_OPC_ID}
              onChange={(e) => setOpcConcept(e.target.value)}
            />
            <span className="mux-quiz-letter">A</span>
            <span className="mux-quiz-text">
              <strong>Pre-warping photomask shapes (hammerheads, serifs, sub-resolution assists):</strong> Compensates optical diffraction at deep sub-wavelength lithography so printed silicon edges match drawn CAD targets.
            </span>
          </label>
          <label className={`mux-quiz-option ${opcConcept === 'opt-opc-color' ? 'selected' : ''}`}>
            <input
              type="radio"
              name="opcQuiz"
              value="opt-opc-color"
              checked={opcConcept === 'opt-opc-color'}
              onChange={(e) => setOpcConcept(e.target.value)}
            />
            <span className="mux-quiz-letter">B</span>
            <span className="mux-quiz-text">
              <strong>Choosing RGB display colors:</strong> OPC only configures GUI layer colors in CAD viewers.
            </span>
          </label>
        </div>
      </div>

      {/* Step 4: Interactive CMP Windowed Density & Dummy Metal Fill Lab */}
      <div className="card combseq-card" data-testid="gds4-cmp-lab">
        <div className="gds4-sim-header">
          <div>
            <span className="badge badge--available">Interactive CMP Planarization &amp; Dummy Metal Fill Lab</span>
            <span className="gds4-sub">
              Profile: <code>PDPlayground-Edu130</code> · Sliding Window: <strong>2.0 × 2.0 µm</strong> (1.0 µm step) ·{' '}
              Limits: <strong>M1 20%–75%</strong>, <strong>M2/M3 15%–75%</strong>
            </span>
          </div>
          <span
            className={`gds4-status-pill ${cmpOverallReady ? 'pass' : 'fail'}`}
            data-testid="gds4-cmp-status"
          >
            {cmpOverallReady
              ? '✓ ALL LAYERS PASS CMP + DRC'
              : `⚠️ ${cmpDrcEval.violationCount} DRC · ${cmpDensityEval.violations.length} WINDOW FAIL`}
          </span>
        </div>

        {/* Layer Switcher + Summary Badges */}
        <div className="gds4-cmp-toolbar">
          <label className="gds4-cmp-layer-label">
            Inspect Metal Layer:
            <select
              className="gds4-cmp-select"
              data-testid="gds4-cmp-layer-select"
              value={activeCmpLayer}
              onChange={(e) => {
                const lk = e.target.value;
                setActiveCmpLayer(lk);
                setSelectedWindowId(`${lk}_W_0_0`);
              }}
            >
              {CMP_LAYERS.map((lk) => {
                const rep = cmpDensityEval.layers[lk];
                return (
                  <option key={lk} value={lk}>
                    {lk} ({rep?.minPct}–{rep?.maxPct}%): {rep?.minObservedPct}%–{rep?.maxObservedPct}% {rep?.passed ? '✓' : '✗'}
                  </option>
                );
              })}
            </select>
          </label>

          <div className="gds4-cmp-btn-row">
            <button type="button" className="gds4-cmp-btn gds4-cmp-btn--primary" data-testid="gds4-cmp-autofill-btn" onClick={handleAutoFillAllLayers}>
              + Insert DRC-Clean Fill (M1/M2/M3)
            </button>
            <button type="button" className="gds4-cmp-btn" data-testid="gds4-cmp-test-drc-btn" onClick={handleInjectKeepoutDrcFill}>
              Test Keepout DRC Fail
            </button>
            <button type="button" className="gds4-cmp-btn" data-testid="gds4-cmp-test-overfill-btn" onClick={handleInjectExcessiveOverfill}>
              Test &gt;75% Erosion Fail
            </button>
            <button type="button" className="gds4-cmp-btn" data-testid="gds4-cmp-test-overlap-btn" onClick={handleInjectOverlapProof}>
              Test Overlap Union Proof
            </button>
            <button type="button" className="gds4-cmp-btn" data-testid="gds4-cmp-clear-btn" onClick={handleClearDummyFill}>
              Clear Fill
            </button>
            <button type="button" className="gds4-cmp-btn" data-testid="gds4-cmp-reset-btn" onClick={handleResetCmpCoupon}>
              ↺ Reset
            </button>
          </div>
        </div>

        {/* Visual Canvas + Heatmap & Union Inspector */}
        <div className="gds4-cmp-grid">
          <div className="gds4-cmp-canvas-box">
            <svg
              viewBox="0 0 5000 3600"
              width="100%"
              aria-label="CMP density coupon and dummy metal fill interactive canvas"
              style={{ transform: 'scaleY(-1)' }}
            >
              <rect x="0" y="0" width="5000" height="3600" fill="#09101d" stroke="#334155" strokeWidth="16" />

              {/* Window density heatmap cells for active layer */}
              {activeWindows.map((w) => {
                const isSelected = inspectedWindow?.id === w.id;
                const tint =
                  w.status === 'LOW_DENSITY'
                    ? 'rgba(245, 158, 11, 0.14)'
                    : w.status === 'HIGH_DENSITY'
                    ? 'rgba(239, 68, 68, 0.24)'
                    : 'rgba(16, 185, 129, 0.10)';
                return (
                  <rect
                    key={w.id}
                    x={w.rect.x1}
                    y={w.rect.y1}
                    width={w.rect.x2 - w.rect.x1}
                    height={w.rect.y2 - w.rect.y1}
                    fill={tint}
                    stroke={isSelected ? '#38bdf8' : 'rgba(148, 163, 184, 0.22)'}
                    strokeWidth={isSelected ? 26 : 8}
                    strokeDasharray={isSelected ? '60 30' : '24 24'}
                    style={{ cursor: 'pointer' }}
                    onClick={() => setSelectedWindowId(w.id)}
                  />
                );
              })}

              {/* Interactive candidate manual dummy-fill grid slots */}
              {interactiveSlots.map((slot) => {
                const exists = activeLayerShapes.some((s) => s.id === slot.id);
                if (exists) return null;
                return (
                  <rect
                    key={slot.id}
                    data-testid={`gds4-cmp-slot-${slot.id}`}
                    x={slot.x1}
                    y={slot.y1}
                    width={slot.x2 - slot.x1}
                    height={slot.y2 - slot.y1}
                    fill="rgba(56, 189, 248, 0.08)"
                    stroke="rgba(56, 189, 248, 0.35)"
                    strokeWidth="12"
                    strokeDasharray="24 20"
                    style={{ cursor: 'pointer' }}
                    onClick={() => handleToggleSlotTile(slot)}
                  />
                );
              })}

              {/* Signal wires vs dummy fill shapes on active layer */}
              {activeLayerShapes.map((sh) => {
                const isFill = sh.purpose === 'dummy-fill' || String(sh.id).startsWith('FILL_') || String(sh.id).startsWith('MAN_') || String(sh.id).startsWith('HAZARD_');
                const spec = EDU_LAYER_STACK[sh.layerKey];
                return (
                  <rect
                    key={sh.id}
                    x={sh.x1}
                    y={sh.y1}
                    width={sh.x2 - sh.x1}
                    height={sh.y2 - sh.y1}
                    fill={isFill ? 'rgba(56, 189, 248, 0.42)' : spec?.color || '#3b82f6'}
                    fillOpacity={isFill ? 0.65 : 0.88}
                    stroke={String(sh.id).startsWith('HAZARD_') ? '#ef4444' : isFill ? '#7dd3fc' : '#ffffff'}
                    strokeWidth={isFill ? 16 : 12}
                    strokeDasharray={isFill ? '36 18' : undefined}
                    style={{ cursor: isFill ? 'pointer' : 'default' }}
                    onClick={() => {
                      if (isFill) handleRemoveFillShape(sh.id);
                    }}
                  >
                    <title>{`${sh.id} (${sh.layerKey}, ${isFill ? 'Dummy Fill — click to remove' : 'Signal Metal'})`}</title>
                  </rect>
                );
              })}
            </svg>
            <div className="gds4-cmp-canvas-hint">
              Click any dashed empty tile slot to place dummy fill on <strong>{activeCmpLayer}</strong>, or click an existing fill tile to remove it.
            </div>
          </div>

          <div className="gds4-cmp-inspector">
            <div className="gds4-cmp-section-hdr">
              Sliding Window Heatmap ({activeCmpLayer}: {activeLayerReport?.minPct}%–{activeLayerReport?.maxPct}%)
            </div>
            <div className="gds4-cmp-heatmap" data-testid="gds4-cmp-heatmap">
              {activeWindows.map((w) => (
                <button
                  key={w.id}
                  type="button"
                  data-testid={`gds4-cmp-window-${w.row}-${w.col}`}
                  className={`gds4-cmp-win-cell ${w.status.toLowerCase()} ${inspectedWindow?.id === w.id ? 'selected' : ''}`}
                  onClick={() => setSelectedWindowId(w.id)}
                >
                  <span>({w.x1Um},{w.y1Um})</span>
                  <strong>{w.densityPct}%</strong>
                </button>
              ))}
            </div>

            {inspectedWindow && (
              <div className="gds4-eval-readout" data-testid="gds4-cmp-window-detail">
                <div>
                  <strong>Window ({inspectedWindow.x1Um}..{inspectedWindow.x2Um}, {inspectedWindow.y1Um}..{inspectedWindow.y2Um}) µm</strong>{' '}
                  <span className={`gds4-cmp-pill ${inspectedWindow.status.toLowerCase()}`}>{inspectedWindow.status}</span>
                </div>
                <div>
                  Signal Area: <strong>{inspectedWindow.signalAreaUm2} µm²</strong> ({inspectedWindow.signalPct}%) ·{' '}
                  Dummy Fill Union: <strong>{inspectedWindow.fillAreaUm2} µm²</strong>
                </div>
                <div>
                  Naive Polygon Sum: <strong>{inspectedWindow.naiveSumAreaUm2} µm²</strong> vs{' '}
                  <strong>Exact Geometric Union Area: {inspectedWindow.unionAreaUm2} µm²</strong>{' '}
                  (Overlap deduped: {inspectedWindow.overlapSavingsUm2} µm²)
                </div>
                <div>
                  Resulting Pattern Density: <strong>{inspectedWindow.densityPct}%</strong> (Required: {activeLayerReport?.minPct}%–{activeLayerReport?.maxPct}%)
                </div>
              </div>
            )}

            {!cmpDrcEval.passed && (
              <div className="gds4-cmp-drc-alert" data-testid="gds4-cmp-drc-alert">
                <strong>DRC Alert ({cmpDrcEval.violationCount}):</strong>{' '}
                {cmpDrcEval.violations[0]?.ruleId} — {cmpDrcEval.violations[0]?.description} (measured {cmpDrcEval.violations[0]?.measuredValue} {cmpDrcEval.violations[0]?.units})
              </div>
            )}

            <div className="gds4-cmp-edu-box">
              <strong>Why Uniformity Matters:</strong>{' '}
              Too sparse (&lt;{activeLayerReport?.minPct}%) causes <strong>oxide dishing</strong> (slurry scoops wide dielectric trenches, starving CMP height). Too dense (&gt;{activeLayerReport?.maxPct}%) causes <strong>metal/dielectric erosion</strong> requiring wire slotting. Notice: <em>FEOL std-cell filler &amp; decap cells</em> preserve N-well/rail continuity and supply decoupling charge on active silicon rows, whereas <em>BEOL dummy metal fill</em> balances copper/oxide planarization thickness on interconnect layers M1–M3!
            </div>
          </div>
        </div>
      </div>

      {/* Step 5: CMP Physics vs Filler/Decap Understanding */}
      <div className="dff-challenge__concept-section">
        <h4 className="dff-challenge__section-title">🧽 Step 4: CMP Dishing, Erosion &amp; BEOL Fill vs FEOL Filler/Decap</h4>
        <div className="mux-quiz-options-group" role="radiogroup" aria-label="CMP dummy fill quiz">
          <label className={`mux-quiz-option ${cmpConcept === CORRECT_CMP_CONCEPT_ID ? 'selected' : ''}`}>
            <input
              type="radio"
              name="cmpQuiz"
              value={CORRECT_CMP_CONCEPT_ID}
              checked={cmpConcept === CORRECT_CMP_CONCEPT_ID}
              onChange={(e) => setCmpConcept(e.target.value)}
            />
            <span className="mux-quiz-letter">A</span>
            <span className="mux-quiz-text">
              <strong>Windowed pattern uniformity via floating DRC-clean dummy tiles:</strong> Sparse BEOL regions cause oxide dishing while over-dense wide metal (&gt;75%) causes erosion; dummy metal fill differs fundamentally from FEOL well/rail filler &amp; decap cells and must still obey DRC spacing and keepouts.
            </span>
          </label>
          <label className={`mux-quiz-option ${cmpConcept === 'opt-cmp-same-as-decap' ? 'selected' : ''}`}>
            <input
              type="radio"
              name="cmpQuiz"
              value="opt-cmp-same-as-decap"
              checked={cmpConcept === 'opt-cmp-same-as-decap'}
              onChange={(e) => setCmpConcept(e.target.value)}
            />
            <span className="mux-quiz-letter">B</span>
            <span className="mux-quiz-text">
              <strong>Filler cells already handle all M1–M3 CMP density:</strong> Dummy metal fill has no DRC spacing rules and can touch adjacent nets safely.
            </span>
          </label>
        </div>
      </div>

      {validationResult && (
        <div
          className={`level-page__feedback ${validationResult.passed ? 'level-page__feedback--success' : 'level-page__feedback--error'}`}
          data-testid="gds4-feedback"
        >
          <strong>{validationResult.passed ? '✓ Antenna, OPC & CMP Engineering Certified!' : '⚠️ Check Calculations, Mitigation, or CMP Density:'}</strong>{' '}
          {validationResult.feedback}
        </div>
      )}

      <div style={{ marginTop: '1.5rem', textAlign: 'center' }}>
        <button type="button" className="btn btn--primary btn--lg" data-testid="gds4-verify-btn" onClick={handleSubmit}>
          📡 Verify Antenna, OPC &amp; CMP Density
        </button>
      </div>
    </div>
  );
}
