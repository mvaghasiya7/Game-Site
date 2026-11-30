/**
 * RTLBasicUniversalGatesChallenge.jsx
 * ====================================
 * Interactive Learning Challenge for Level 1 (rtl-1):
 * "Basic Gates & Universal Gates"
 *
 * Provides:
 * 1. Logic Gate Explorer: Interactive Boolean primitives (AND, OR, NOT, XOR, XNOR, NAND, NOR)
 *    with dynamic SVGs, live truth tables, and CMOS transistor breakdowns.
 * 2. Universal NAND Synthesis Lab: Hands-on construction of NOT, AND, and OR gates
 *    using only NAND gates (demonstrating De Morgan's laws and CMOS library universality).
 * 3. Silicon Architecture & Universality Quiz: Formative conceptual assessment.
 */

import React, { useState } from 'react';
import {
  validateBasicUniversalGates,
  BASIC_GATES,
  CONCEPT_QUESTIONS,
} from './validators/validateBasicUniversalGates.js';
import './RTLBasicUniversalGatesChallenge.css';

export default function RTLBasicUniversalGatesChallenge({
  level,
  kingdom,
  onVerify,
  alreadyCompleted,
}) {
  const [activeTab, setActiveTab] = useState('explorer'); // 'explorer' | 'universality' | 'quiz'

  // Explorer State
  const [selectedGateId, setSelectedGateId] = useState('AND');
  const [inputA, setInputA] = useState(0);
  const [inputB, setInputB] = useState(0);
  const [testedGates, setTestedGates] = useState({ AND: true });

  // Universal Lab State
  const [notA, setNotA] = useState(() => Math.round(Math.random()));
  const [andA, setAndA] = useState(() => Math.round(Math.random()));
  const [andB, setAndB] = useState(() => Math.round(Math.random()));
  const [orA, setOrA] = useState(() => Math.round(Math.random()));
  const [orB, setOrB] = useState(() => Math.round(Math.random()));
  const [universalConstructs, setUniversalConstructs] = useState({
    not: false,
    and: false,
    or: false,
  });

  // Quiz State
  const [quizAnswers, setQuizAnswers] = useState({});

  // Verification Results
  const [result, setResult] = useState(null);

  // Active gate definition
  const currentGate = BASIC_GATES.find((g) => g.id === selectedGateId) || BASIC_GATES[0];
  const currentGateIndex = BASIC_GATES.findIndex((g) => g.id === selectedGateId);
  const isLastGate = currentGateIndex === BASIC_GATES.length - 1;
  const nextGate = !isLastGate ? BASIC_GATES[currentGateIndex + 1] : null;

  // Compute Explorer output
  const computeGateOutput = (gateId, a, b) => {
    switch (gateId) {
      case 'AND': return a & b;
      case 'OR': return a | b;
      case 'NOT': return a === 0 ? 1 : 0;
      case 'XOR': return a ^ b;
      case 'XNOR': return (a ^ b) === 0 ? 1 : 0;
      case 'NAND': return (a & b) === 0 ? 1 : 0;
      case 'NOR': return (a | b) === 0 ? 1 : 0;
      default: return 0;
    }
  };

  const gateOutput = computeGateOutput(selectedGateId, inputA, inputB);

  // Mark gate tested
  const handleSelectGate = (gateId) => {
    setSelectedGateId(gateId);
    setTestedGates((prev) => ({ ...prev, [gateId]: true }));
  };

  // Universal Lab Calculations
  const notNandOutput = computeGateOutput('NAND', notA, notA);
  const andStage1 = computeGateOutput('NAND', andA, andB);
  const andStage2 = computeGateOutput('NAND', andStage1, andStage1);
  const orNandA = computeGateOutput('NAND', orA, orA);
  const orNandB = computeGateOutput('NAND', orB, orB);
  const orFinal = computeGateOutput('NAND', orNandA, orNandB);

  const handleVerifyUniversal = (type) => {
    setUniversalConstructs((prev) => ({ ...prev, [type]: true }));
  };

  // Submit Evaluation
  const handleCheckAnswers = () => {
    const evalResult = validateBasicUniversalGates({
      testedGates,
      universalConstructs,
      quizAnswers,
    });
    setResult(evalResult);

    if (onVerify) {
      onVerify(evalResult);
    }
  };

  // Render SVG Symbol
  const renderGateSvg = (gateId) => {
    switch (gateId) {
      case 'AND':
        return (
          <svg viewBox="0 0 100 80" className="gate-svg-symbol">
            <path d="M 20 15 L 50 15 A 25 25 0 0 1 50 65 L 20 65 Z" fill="#ede9fe" stroke="#7c3aed" strokeWidth="3" />
            <line x1="5" y1="25" x2="20" y2="25" stroke="#7c3aed" strokeWidth="3" />
            <line x1="5" y1="55" x2="20" y2="55" stroke="#7c3aed" strokeWidth="3" />
            <line x1="75" y1="40" x2="95" y2="40" stroke="#7c3aed" strokeWidth="3" />
          </svg>
        );
      case 'OR':
        return (
          <svg viewBox="0 0 100 80" className="gate-svg-symbol">
            <path d="M 20 15 Q 45 15 75 40 Q 45 65 20 65 Q 35 40 20 15 Z" fill="#ede9fe" stroke="#7c3aed" strokeWidth="3" />
            <line x1="5" y1="25" x2="25" y2="25" stroke="#7c3aed" strokeWidth="3" />
            <line x1="5" y1="55" x2="25" y2="55" stroke="#7c3aed" strokeWidth="3" />
            <line x1="75" y1="40" x2="95" y2="40" stroke="#7c3aed" strokeWidth="3" />
          </svg>
        );
      case 'NOT':
        return (
          <svg viewBox="0 0 100 80" className="gate-svg-symbol">
            <polygon points="25,15 65,40 25,65" fill="#ede9fe" stroke="#7c3aed" strokeWidth="3" />
            <circle cx="70" cy="40" r="5" fill="#ffffff" stroke="#7c3aed" strokeWidth="3" />
            <line x1="5" y1="40" x2="25" y2="40" stroke="#7c3aed" strokeWidth="3" />
            <line x1="75" y1="40" x2="95" y2="40" stroke="#7c3aed" strokeWidth="3" />
          </svg>
        );
      case 'NAND':
        return (
          <svg viewBox="0 0 100 80" className="gate-svg-symbol">
            <path d="M 20 15 L 50 15 A 25 25 0 0 1 50 65 L 20 65 Z" fill="#ede9fe" stroke="#7c3aed" strokeWidth="3" />
            <circle cx="78" cy="40" r="5" fill="#ffffff" stroke="#7c3aed" strokeWidth="3" />
            <line x1="5" y1="25" x2="20" y2="25" stroke="#7c3aed" strokeWidth="3" />
            <line x1="5" y1="55" x2="20" y2="55" stroke="#7c3aed" strokeWidth="3" />
            <line x1="83" y1="40" x2="95" y2="40" stroke="#7c3aed" strokeWidth="3" />
          </svg>
        );
      case 'NOR':
        return (
          <svg viewBox="0 0 100 80" className="gate-svg-symbol">
            <path d="M 20 15 Q 45 15 70 40 Q 45 65 20 65 Q 35 40 20 15 Z" fill="#ede9fe" stroke="#7c3aed" strokeWidth="3" />
            <circle cx="76" cy="40" r="5" fill="#ffffff" stroke="#7c3aed" strokeWidth="3" />
            <line x1="5" y1="25" x2="25" y2="25" stroke="#7c3aed" strokeWidth="3" />
            <line x1="5" y1="55" x2="25" y2="55" stroke="#7c3aed" strokeWidth="3" />
            <line x1="81" y1="40" x2="95" y2="40" stroke="#7c3aed" strokeWidth="3" />
          </svg>
        );
      default: // XOR / XNOR
        return (
          <svg viewBox="0 0 100 80" className="gate-svg-symbol">
            <path d="M 12 15 Q 27 40 12 65" fill="none" stroke="#7c3aed" strokeWidth="3" />
            <path d="M 20 15 Q 45 15 75 40 Q 45 65 20 65 Q 35 40 20 15 Z" fill="#ede9fe" stroke="#7c3aed" strokeWidth="3" />
            {gateId === 'XNOR' && <circle cx="80" cy="40" r="5" fill="#ffffff" stroke="#7c3aed" strokeWidth="3" />}
            <line x1="5" y1="25" x2="22" y2="25" stroke="#7c3aed" strokeWidth="3" />
            <line x1="5" y1="55" x2="22" y2="55" stroke="#7c3aed" strokeWidth="3" />
            <line x1={gateId === 'XNOR' ? 85 : 75} y1="40" x2="95" y2="40" stroke="#7c3aed" strokeWidth="3" />
          </svg>
        );
    }
  };

  return (
    <div className="gates-challenge">
      {/* Navigation Tabs */}
      <div className="gates-challenge__nav">
        <button
          type="button"
          className={`gates-challenge__tab ${activeTab === 'explorer' ? 'gates-challenge__tab--active' : ''}`}
          onClick={() => setActiveTab('explorer')}
        >
          <span>🔍</span> Part A: Logic Gate Explorer
          <span style={{ fontSize: '0.75rem', color: '#7c3aed', fontWeight: 700 }}>
            ({Object.keys(testedGates).length}/6 Explored)
          </span>
        </button>

        <button
          type="button"
          className={`gates-challenge__tab ${activeTab === 'universality' ? 'gates-challenge__tab--active' : ''}`}
          onClick={() => setActiveTab('universality')}
        >
          <span>⚡</span> Part B: Universal NAND Synthesis Lab
          <span style={{ fontSize: '0.75rem', color: '#10b981', fontWeight: 700 }}>
            ({Object.values(universalConstructs).filter(Boolean).length}/3 Built)
          </span>
        </button>

        <button
          type="button"
          className={`gates-challenge__tab ${activeTab === 'quiz' ? 'gates-challenge__tab--active' : ''}`}
          onClick={() => setActiveTab('quiz')}
        >
          <span>🧠</span> Part C: Silicon &amp; Universality Theory
          <span style={{ fontSize: '0.75rem', color: '#f59e0b', fontWeight: 700 }}>
            ({Object.keys(quizAnswers).length}/3 Answered)
          </span>
        </button>
      </div>

      {/* ─── TAB 1: LOGIC GATE EXPLORER ─────────────────────── */}
      {activeTab === 'explorer' && (
        <div className="gates-challenge__panel">
          <div className="gates-selector">
            {BASIC_GATES.map((g) => {
              const isExplored = Boolean(testedGates[g.id]);
              const isSelected = selectedGateId === g.id;
              return (
                <button
                  key={g.id}
                  type="button"
                  className={`gate-btn ${isSelected ? 'gate-btn--active' : ''} ${isExplored ? 'gate-btn--explored' : ''}`}
                  onClick={() => handleSelectGate(g.id)}
                >
                  <span>{g.name}</span>
                </button>
              );
            })}
          </div>

          <div className="gate-workbench">
            {/* Interactive Schematic Box */}
            <div className="gate-schematic-box">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <h4 style={{ margin: 0, fontSize: '1rem', color: '#1e293b' }}>
                  {currentGate.name} ({currentGate.formula})
                </h4>
                <span className="badge badge--available" style={{ fontSize: '0.75rem' }}>
                  CMOS: {currentGate.cmosTransistors} Transistors
                </span>
              </div>

              <div className="gate-schematic-canvas">
                {/* Inputs */}
                <div className="gate-inputs-col">
                  <button
                    type="button"
                    className={`gate-toggle-btn ${inputA === 1 ? 'gate-toggle-btn--1' : 'gate-toggle-btn--0'}`}
                    onClick={() => {
                      setInputA(inputA === 1 ? 0 : 1);
                      setTestedGates((p) => ({ ...p, [selectedGateId]: true }));
                    }}
                  >
                    <span>A:</span>
                    <span>{inputA}</span>
                  </button>

                  {selectedGateId !== 'NOT' && (
                    <button
                      type="button"
                      className={`gate-toggle-btn ${inputB === 1 ? 'gate-toggle-btn--1' : 'gate-toggle-btn--0'}`}
                      onClick={() => {
                        setInputB(inputB === 1 ? 0 : 1);
                        setTestedGates((p) => ({ ...p, [selectedGateId]: true }));
                      }}
                    >
                      <span>B:</span>
                      <span>{inputB}</span>
                    </button>
                  )}
                </div>

                {/* SVG Gate Symbol */}
                {renderGateSvg(selectedGateId)}

                {/* Output */}
                <div className="gate-output-box">
                  <span style={{ fontSize: '0.78rem', color: '#64748b', fontWeight: 600 }}>Y (OUT)</span>
                  <div className={`gate-output-pill ${gateOutput === 1 ? 'gate-output-pill--1' : 'gate-output-pill--0'}`}>
                    {gateOutput}
                  </div>
                </div>
              </div>

              {/* CMOS Physics Note */}
              <div className="cmos-info-card">
                <strong>💡 CMOS Silicon Fact:</strong>{' '}
                {selectedGateId === 'NAND' || selectedGateId === 'NOR'
                  ? 'Inverting gates like NAND and NOR need only 4 transistors (2 PMOS pull-up, 2 NMOS pull-down). This makes them faster and smaller!'
                  : selectedGateId === 'AND' || selectedGateId === 'OR'
                  ? 'Non-inverting AND and OR gates are actually built as NAND/NOR followed by an inverter (6 transistors total), adding propagation delay.'
                  : selectedGateId === 'NOT'
                  ? 'An inverter uses only 2 transistors (1 PMOS, 1 NMOS) and has the lowest propagation delay in CMOS libraries.'
                  : 'XOR and XNOR require transmission gates or compound logic structures (~8-12 transistors) and have higher delay.'}
              </div>
            </div>

            {/* Truth Table Box */}
            <div className="gate-details-box">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <h4 style={{ margin: 0, fontSize: '0.95rem', color: '#334155' }}>
                  Truth Table: {currentGate.name}
                </h4>
                <span style={{ fontSize: '0.75rem', color: '#64748b' }}>💡 Click any row to test</span>
              </div>

              <table className="gate-truth-table">
                <thead>
                  <tr>
                    <th>Input A</th>
                    {selectedGateId !== 'NOT' && <th>Input B</th>}
                    <th>Output Y</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {selectedGateId === 'NOT' ? (
                    <>
                      <tr
                        className={inputA === 0 ? 'active-row' : ''}
                        onClick={() => {
                          setInputA(0);
                          setTestedGates((p) => ({ ...p, [selectedGateId]: true }));
                        }}
                        style={{ cursor: 'pointer' }}
                        title="Click to test A=0"
                      >
                        <td>0</td>
                        <td>1</td>
                        <td>{inputA === 0 ? '◀ Active' : 'Click to test'}</td>
                      </tr>
                      <tr
                        className={inputA === 1 ? 'active-row' : ''}
                        onClick={() => {
                          setInputA(1);
                          setTestedGates((p) => ({ ...p, [selectedGateId]: true }));
                        }}
                        style={{ cursor: 'pointer' }}
                        title="Click to test A=1"
                      >
                        <td>1</td>
                        <td>0</td>
                        <td>{inputA === 1 ? '◀ Active' : 'Click to test'}</td>
                      </tr>
                    </>
                  ) : (
                    [
                      [0, 0],
                      [0, 1],
                      [1, 0],
                      [1, 1],
                    ].map(([a, b]) => {
                      const out = computeGateOutput(selectedGateId, a, b);
                      const isActive = inputA === a && inputB === b;
                      return (
                        <tr
                          key={`${a}-${b}`}
                          className={isActive ? 'active-row' : ''}
                          onClick={() => {
                            setInputA(a);
                            setInputB(b);
                            setTestedGates((p) => ({ ...p, [selectedGateId]: true }));
                          }}
                          style={{ cursor: 'pointer' }}
                          title={`Click to test A=${a}, B=${b}`}
                        >
                          <td>{a}</td>
                          <td>{b}</td>
                          <td style={{ fontWeight: 700, color: out === 1 ? '#059669' : '#2563eb' }}>{out}</td>
                          <td>{isActive ? '◀ Active State' : 'Click to test'}</td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>

              <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap', marginTop: '0.5rem' }}>
                {!isLastGate && nextGate ? (
                  <button
                    type="button"
                    className="btn btn--primary btn--sm"
                    style={{ background: '#7c3aed', borderColor: '#6d28d9', fontWeight: 700 }}
                    onClick={() => handleSelectGate(nextGate.id)}
                  >
                    Next Gate: {nextGate.name} →
                  </button>
                ) : (
                  <button
                    type="button"
                    className="btn btn--primary btn--sm"
                    style={{ background: '#059669', borderColor: '#047857', fontWeight: 700 }}
                    onClick={() => setActiveTab('universality')}
                  >
                    Proceed to Universal NAND Lab →
                  </button>
                )}
                {!isLastGate && (
                  <button
                    type="button"
                    className="btn btn--ghost btn--sm"
                    style={{ fontSize: '0.8rem', color: '#64748b' }}
                    onClick={() => setActiveTab('universality')}
                  >
                    Skip to Universal NAND Lab →
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ─── TAB 2: UNIVERSAL NAND SYNTHESIS LAB ───────────────── */}
      {activeTab === 'universality' && (
        <div className="gates-challenge__panel">
          <div style={{ marginBottom: '1.25rem' }}>
            <h3 style={{ margin: '0 0 0.35rem', fontSize: '1.1rem', color: '#1e293b' }}>
              Why is NAND a Universal Gate?
            </h3>
            <p style={{ margin: 0, fontSize: '0.88rem', color: '#475569' }}>
              Any Boolean circuit can be constructed purely from NAND gates (or NOR gates). In CMOS silicon,
              inverting gates are naturally faster and denser. Complete the three synthesis experiments below:
            </p>
          </div>

          <div className="synth-cards-grid">
            {/* Task 1: NOT from NAND */}
            <div className={`synth-task-card ${universalConstructs.not ? 'synth-task-card--passed' : ''}`}>
              <div className="synth-task-header">
                <h4 className="synth-task-title">
                  <span>1. Construct an Inverter (NOT)</span>
                  <span className="synth-task-formula">NOT(A) = NAND(A, A)</span>
                </h4>
                <span className={`badge ${universalConstructs.not ? 'badge--completed' : 'badge--available'}`}>
                  {universalConstructs.not ? '✓ Verified' : 'Incomplete'}
                </span>
              </div>

              <div className="synth-task-workbench">
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                  <button
                    type="button"
                    className={`gate-toggle-btn ${notA === 1 ? 'gate-toggle-btn--1' : 'gate-toggle-btn--0'}`}
                    onClick={() => setNotA(notA === 1 ? 0 : 1)}
                  >
                    Input A: {notA}
                  </button>
                  <span style={{ fontSize: '0.85rem', color: '#64748b' }}>Wired to both NAND inputs</span>
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                  <span style={{ fontSize: '0.85rem', fontWeight: 600 }}>NAND(A, A) = </span>
                  <div className={`gate-output-pill ${notNandOutput === 1 ? 'gate-output-pill--1' : 'gate-output-pill--0'}`}>
                    {notNandOutput}
                  </div>
                  <span style={{ fontSize: '0.82rem', color: '#059669', fontWeight: 600 }}>
                    {notA === 0 && notNandOutput === 1 ? 'Input 0 → Output 1' : 'Input 1 → Output 0'}
                  </span>
                </div>

                <button
                  type="button"
                  className="btn btn--sm btn--primary"
                  onClick={() => handleVerifyUniversal('not')}
                >
                  Verify NOT Implementation
                </button>
              </div>
            </div>

            {/* Task 2: AND from NAND */}
            <div className={`synth-task-card ${universalConstructs.and ? 'synth-task-card--passed' : ''}`}>
              <div className="synth-task-header">
                <h4 className="synth-task-title">
                  <span>2. Construct an AND Gate</span>
                  <span className="synth-task-formula">AND(A, B) = NOT(NAND(A, B))</span>
                </h4>
                <span className={`badge ${universalConstructs.and ? 'badge--completed' : 'badge--available'}`}>
                  {universalConstructs.and ? '✓ Verified' : 'Incomplete'}
                </span>
              </div>

              <div className="synth-task-workbench">
                <div style={{ display: 'flex', gap: '0.5rem' }}>
                  <button
                    type="button"
                    className={`gate-toggle-btn ${andA === 1 ? 'gate-toggle-btn--1' : 'gate-toggle-btn--0'}`}
                    onClick={() => setAndA(andA === 1 ? 0 : 1)}
                  >
                    A: {andA}
                  </button>
                  <button
                    type="button"
                    className={`gate-toggle-btn ${andB === 1 ? 'gate-toggle-btn--1' : 'gate-toggle-btn--0'}`}
                    onClick={() => setAndB(andB === 1 ? 0 : 1)}
                  >
                    B: {andB}
                  </button>
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', fontSize: '0.85rem' }}>
                  <span>Stage 1 NAND: <strong>{andStage1}</strong></span>
                  <span>→</span>
                  <span>Inverter Stage:</span>
                  <div className={`gate-output-pill ${andStage2 === 1 ? 'gate-output-pill--1' : 'gate-output-pill--0'}`}>
                    {andStage2}
                  </div>
                </div>

                <button
                  type="button"
                  className="btn btn--sm btn--primary"
                  onClick={() => handleVerifyUniversal('and')}
                >
                  Verify AND Implementation
                </button>
              </div>
            </div>

            {/* Task 3: OR from NAND (De Morgan's) */}
            <div className={`synth-task-card ${universalConstructs.or ? 'synth-task-card--passed' : ''}`}>
              <div className="synth-task-header">
                <h4 className="synth-task-title">
                  <span>3. Construct an OR Gate (De Morgan's Law)</span>
                  <span className="synth-task-formula">OR(A, B) = NAND(~A, ~B)</span>
                </h4>
                <span className={`badge ${universalConstructs.or ? 'badge--completed' : 'badge--available'}`}>
                  {universalConstructs.or ? '✓ Verified' : 'Incomplete'}
                </span>
              </div>

              <div className="synth-task-workbench">
                <div style={{ display: 'flex', gap: '0.5rem' }}>
                  <button
                    type="button"
                    className={`gate-toggle-btn ${orA === 1 ? 'gate-toggle-btn--1' : 'gate-toggle-btn--0'}`}
                    onClick={() => setOrA(orA === 1 ? 0 : 1)}
                  >
                    A: {orA}
                  </button>
                  <button
                    type="button"
                    className={`gate-toggle-btn ${orB === 1 ? 'gate-toggle-btn--1' : 'gate-toggle-btn--0'}`}
                    onClick={() => setOrB(orB === 1 ? 0 : 1)}
                  >
                    B: {orB}
                  </button>
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '0.85rem' }}>
                  <span>~A: <strong>{orNandA}</strong></span>
                  <span>|</span>
                  <span>~B: <strong>{orNandB}</strong></span>
                  <span>→ NAND(~A, ~B) =</span>
                  <div className={`gate-output-pill ${orFinal === 1 ? 'gate-output-pill--1' : 'gate-output-pill--0'}`}>
                    {orFinal}
                  </div>
                </div>

                <button
                  type="button"
                  className="btn btn--sm btn--primary"
                  onClick={() => handleVerifyUniversal('or')}
                >
                  Verify OR Implementation
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ─── TAB 3: QUIZ ────────────────────────────────────── */}
      {activeTab === 'quiz' && (
        <div className="gates-challenge__panel">
          <div className="quiz-section">
            {/* Question 1 */}
            <div className="quiz-question-card">
              <div className="quiz-question-title">
                1. Why do CMOS ASIC standard-cell libraries favor inverting gates (NAND &amp; NOR) over AND &amp; OR?
              </div>
              <div className="quiz-options">
                <label className={`quiz-option-label ${quizAnswers['q-cmos-physics'] === 'cmos-inverting-efficiency' ? 'quiz-option-label--selected' : ''}`}>
                  <input
                    type="radio"
                    name="q-cmos-physics"
                    value="cmos-inverting-efficiency"
                    checked={quizAnswers['q-cmos-physics'] === 'cmos-inverting-efficiency'}
                    onChange={() => setQuizAnswers((p) => ({ ...p, 'q-cmos-physics': 'cmos-inverting-efficiency' }))}
                  />
                  <span>
                    A CMOS NAND/NOR is a single stage (4 transistors), whereas AND/OR requires an inverting stage PLUS an inverter (6 transistors), increasing area and propagation delay.
                  </span>
                </label>

                <label className={`quiz-option-label ${quizAnswers['q-cmos-physics'] === 'opt-no-and' ? 'quiz-option-label--selected' : ''}`}>
                  <input
                    type="radio"
                    name="q-cmos-physics"
                    value="opt-no-and"
                    checked={quizAnswers['q-cmos-physics'] === 'opt-no-and'}
                    onChange={() => setQuizAnswers((p) => ({ ...p, 'q-cmos-physics': 'opt-no-and' }))}
                  />
                  <span>AND and OR gates cannot be manufactured on silicon wafers due to quantum lithography limits.</span>
                </label>
              </div>
            </div>

            {/* Question 2 */}
            <div className="quiz-question-card">
              <div className="quiz-question-title">
                2. According to De Morgan's Law, what is the complementary equivalence of ~(A · B)?
              </div>
              <div className="quiz-options">
                <label className={`quiz-option-label ${quizAnswers['q-demorgan'] === 'demorgan-or-inverted' ? 'quiz-option-label--selected' : ''}`}>
                  <input
                    type="radio"
                    name="q-demorgan"
                    value="demorgan-or-inverted"
                    checked={quizAnswers['q-demorgan'] === 'demorgan-or-inverted'}
                    onChange={() => setQuizAnswers((p) => ({ ...p, 'q-demorgan': 'demorgan-or-inverted' }))}
                  />
                  <span>~A + ~B (An OR gate with inverted inputs)</span>
                </label>

                <label className={`quiz-option-label ${quizAnswers['q-demorgan'] === 'opt-and-inverted' ? 'quiz-option-label--selected' : ''}`}>
                  <input
                    type="radio"
                    name="q-demorgan"
                    value="opt-and-inverted"
                    checked={quizAnswers['q-demorgan'] === 'opt-and-inverted'}
                    onChange={() => setQuizAnswers((p) => ({ ...p, 'q-demorgan': 'opt-and-inverted' }))}
                  />
                  <span>~A · ~B</span>
                </label>
              </div>
            </div>

            {/* Question 3 */}
            <div className="quiz-question-card">
              <div className="quiz-question-title">
                3. What defines a "Universal Gate" in digital logic design?
              </div>
              <div className="quiz-options">
                <label className={`quiz-option-label ${quizAnswers['q-universal-definition'] === 'universal-all-functions' ? 'quiz-option-label--selected' : ''}`}>
                  <input
                    type="radio"
                    name="q-universal-definition"
                    value="universal-all-functions"
                    checked={quizAnswers['q-universal-definition'] === 'universal-all-functions'}
                    onChange={() => setQuizAnswers((p) => ({ ...p, 'q-universal-definition': 'universal-all-functions' }))}
                  />
                  <span>
                    Any Boolean function (AND, OR, NOT, XOR) can be constructed entirely from instances of this single gate type.
                  </span>
                </label>

                <label className={`quiz-option-label ${quizAnswers['q-universal-definition'] === 'opt-voltage' ? 'quiz-option-label--selected' : ''}`}>
                  <input
                    type="radio"
                    name="q-universal-definition"
                    value="opt-voltage"
                    checked={quizAnswers['q-universal-definition'] === 'opt-voltage'}
                    onChange={() => setQuizAnswers((p) => ({ ...p, 'q-universal-definition': 'opt-voltage' }))}
                  />
                  <span>A gate that operates at all AC and DC supply voltages worldwide.</span>
                </label>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ─── FEEDBACK / RESULT CARD ──────────────────────────── */}
      {result && (
        <div
          style={{
            background: result.passed ? '#f0fdf4' : '#fffbeb',
            border: `1px solid ${result.passed ? '#86efac' : '#fde68a'}`,
            borderRadius: '10px',
            padding: '1.25rem',
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.75rem', flexWrap: 'wrap', gap: '0.5rem' }}>
            <h4 style={{ margin: 0, color: result.passed ? '#15803d' : '#b45309', fontSize: '1.05rem' }}>
              {result.passed ? '🎉 Level Verification Passed!' : '⚠️ Review Challenge Requirements'}
            </h4>
            <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
              <span className="badge badge--available" style={{ background: '#ffffff', color: '#0f172a' }}>
                Score: {result.score}/30 XP
              </span>
              <span style={{ fontSize: '1.2rem', color: '#eab308' }}>
                {'★'.repeat(result.stars)}{'☆'.repeat(3 - result.stars)}
              </span>
            </div>
          </div>

          <p style={{ margin: '0 0 1rem', fontSize: '0.9rem', color: '#334155' }}>
            {result.feedback}
          </p>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
            {result.breakdown.map((item, idx) => (
              <div
                key={idx}
                style={{
                  display: 'flex',
                  alignItems: 'flex-start',
                  gap: '0.6rem',
                  fontSize: '0.85rem',
                  background: '#ffffff',
                  padding: '0.5rem 0.75rem',
                  borderRadius: '6px',
                  border: '1px solid #e2e8f0',
                }}
              >
                <span>{item.passed ? '✅' : '❌'}</span>
                <div>
                  <strong>{item.label}:</strong> {item.explanation}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Footer / Submit Button */}
      <div className="gates-challenge__footer">
        <div style={{ fontSize: '0.85rem', color: '#64748b' }}>
          Explore basic gates, complete at least 2 Universal NAND syntheses, and answer the concept questions.
        </div>

        <button
          type="button"
          className="btn btn--primary"
          onClick={handleCheckAnswers}
          style={{ minWidth: '160px' }}
        >
          {alreadyCompleted ? 'Re-Verify Level 1' : 'Check Answers & Submit'}
        </button>
      </div>
    </div>
  );
}
