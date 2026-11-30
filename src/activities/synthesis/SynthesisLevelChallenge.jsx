/**
 * SynthesisLevelChallenge.jsx
 * ============================
 * Interactive learning activity engine for Synthesis Kingdom levels (syn-1 to syn-14).
 *
 * Provides a structured 3-tab learning journey:
 * 1. 🔬 Tab 1: Foundry Explorer — Visual interactive inspection of the core concept.
 * 2. ⚡ Tab 2: Interactive Lab — Hands-on mission challenge with live parameter controls and simulations.
 * 3. 🧠 Tab 3: Knowledge Checkpoint — Targeted technical questions testing ASIC synthesis mastery.
 */

import React, { useState, useMemo, useEffect } from 'react';
import { getSynthesisLevelData, SYNTHESIS_LEVELS } from './synthesisLevelsData.js';
import { SynthesisDiagram } from './SynthesisDiagrams.jsx';
import './SynthesisLevelChallenge.css';

export default function SynthesisLevelChallenge({
  level,
  onVerify,
  alreadyCompleted = false,
}) {
  const levelData = useMemo(() => {
    return getSynthesisLevelData(level.id) || SYNTHESIS_LEVELS[0];
  }, [level.id]);

  // Active tab: 'explorer' | 'lab' | 'quiz'
  const [activeTab, setActiveTab] = useState('explorer');

  // Quiz state: { [qIdx]: selectedOptionIndex }
  const [quizAnswers, setQuizAnswers] = useState({});

  // Lab challenge states (per-level interactive state)
  const [labSolved, setLabSolved] = useState(false);
  const [verificationFeedback, setVerificationFeedback] = useState(null);

  // ─── Level-specific interactive simulator states ─────────────────────────────
  // syn-1: Pipeline stage selector
  const [activeStageIdx, setActiveStageIdx] = useState(0);
  const [pipelineInputs, setPipelineInputs] = useState({ rtl: false, lib: false, sdc: false });

  // syn-2: PDK vault slotting
  const [pdkAssigned, setPdkAssigned] = useState({});

  // syn-3: Drive strength selection
  const [selectedDrive, setSelectedDrive] = useState('INV_X2');
  const [customLoadCap, setCustomLoadCap] = useState(20); // fF

  // syn-4: NLDM 2D table coordinates
  const [selectedSlew, setSelectedSlew] = useState(50); // ps
  const [selectedCap, setSelectedCap] = useState(15);   // fF

  // syn-5: LEF pin alignment offset
  const [pinOffset, setPinOffset] = useState(0.08); // illegal grid offset (must snap to 0.0)

  // syn-6: SDC clock period & uncertainty
  const [clockPeriod, setClockPeriod] = useState(2.5); // ns
  const [clockUncertainty, setClockUncertainty] = useState(0.2); // ns

  // syn-7: I/O delay values
  const [inputDelay, setInputDelay] = useState(3.5); // ns
  const [outputDelay, setOutputDelay] = useState(3.0); // ns

  // syn-8: GTECH element toggle
  const [selectedVerilogOp, setSelectedVerilogOp] = useState('+');

  // syn-9: Boolean optimization rules
  const [appliedRules, setAppliedRules] = useState({ constantFold: false, commonSub: false, deMorgan: false });

  // syn-10: Latch fix toggle
  const [latchFixed, setLatchFixed] = useState(false);

  // syn-11: Tech mapping complex cell
  const [mappedComplexCell, setMappedComplexCell] = useState(false);

  // syn-12: Multi-Vt assignments across 4 stages
  const [stageVt, setStageVt] = useState(['HVT', 'SVT', 'LVT', 'HVT']);

  // syn-13: STA slack buffer sizing
  const [bufferSize, setBufferSize] = useState('BUF_X1');

  // syn-14: DFT scan enable & capstone signoff
  const [scanEnabled, setScanEnabled] = useState(false);
  const [qorReviewed, setQorReviewed] = useState(false);

  // ─── Calculation helpers ───────────────────────────────────────────────────
  // syn-3: Drive strength delay calculation
  const driveData = {
    INV_X1: { r: 1200, capIn: 1.2, area: 1.8, maxCap: 15 },
    INV_X2: { r: 600,  capIn: 2.3, area: 2.7, maxCap: 25 },
    INV_X4: { r: 300,  capIn: 4.5, area: 4.5, maxCap: 45 },
    INV_X8: { r: 150,  capIn: 8.9, area: 8.1, maxCap: 80 },
  };
  const currentDrive = driveData[selectedDrive] || driveData.INV_X2;
  const computedDelayPs = Math.round(20 + (currentDrive.r * customLoadCap * 0.001) * 0.8);

  // syn-4: NLDM Bilinear interpolation
  const nldmDelay = useMemo(() => {
    const base = 25;
    const slewFactor = (selectedSlew / 200) * 45;
    const capFactor = (selectedCap / 60) * 65;
    return Math.round(base + slewFactor + capFactor);
  }, [selectedSlew, selectedCap]);

  // syn-6: SDC effective combinational window
  const effectiveWindow = (clockPeriod - clockUncertainty - 0.15).toFixed(2);

  // syn-12: Multi-Vt power and slack
  const leakagePowerUw = useMemo(() => {
    const vtLeakage = { LVT: 120, SVT: 18, HVT: 2.1 };
    return stageVt.reduce((sum, vt) => sum + (vtLeakage[vt] || 20), 0);
  }, [stageVt]);

  const pathSlackPs = useMemo(() => {
    const vtDelay = { LVT: 25, SVT: 45, HVT: 75 };
    const totalDelay = stageVt.reduce((sum, vt) => sum + (vtDelay[vt] || 45), 0);
    return 280 - totalDelay; // Target budget 280 ps
  }, [stageVt]);

  // syn-13: STA slack calculation
  const staSlackNs = useMemo(() => {
    const bufDelays = { BUF_X1: 0.45, BUF_X2: 0.28, BUF_X4: 0.15 };
    const delay = bufDelays[bufferSize] || 0.45;
    const arrivalTime = 0.25 + 1.20 + delay; // Tclk_q + logic + buffer
    const requiredTime = 2.0 - 0.15 - 0.10; // Tperiod - Tsetup - Tunc = 1.75
    return (requiredTime - arrivalTime).toFixed(2);
  }, [bufferSize]);

  // Reset quiz answers and verification feedback on level change
  useEffect(() => {
    setQuizAnswers({});
    setVerificationFeedback(null);
  }, [levelData.id]);

  // Seeded deterministic shuffle for MCQs so correct option is not always Option A (index 0)
  const shuffledQuizData = useMemo(() => {
    const questions = levelData.quizData || [];
    return questions.map((q, qIndex) => {
      const origOptions = q.options || [];
      const optionsWithOrig = origOptions.map((opt, originalIdx) => ({
        text: opt,
        isCorrect: originalIdx === (q.correctIndex ?? 0),
      }));

      // Seeded shuffle using levelId + question index
      const shuffled = [...optionsWithOrig];
      let seed = 0;
      const seedStr = `${levelData.id}-q-${qIndex}-seed`;
      for (let i = 0; i < seedStr.length; i++) {
        seed = (seed * 31 + seedStr.charCodeAt(i)) & 0xffffffff;
      }
      const pseudoRand = () => {
        seed = (seed * 1664525 + 1013904223) & 0xffffffff;
        return (seed >>> 0) / 4294967296;
      };

      for (let i = shuffled.length - 1; i > 0; i--) {
        const j = Math.floor(pseudoRand() * (i + 1));
        [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
      }

      const newCorrectIndex = shuffled.findIndex((item) => item.isCorrect);

      return {
        ...q,
        shuffledOptions: shuffled.map((item) => item.text),
        correctIndex: newCorrectIndex >= 0 ? newCorrectIndex : 0,
      };
    });
  }, [levelData.id, levelData.quizData]);

  // Handle quiz option selection
  const handleSelectQuiz = (qIdx, optIdx) => {
    setQuizAnswers((prev) => ({ ...prev, [qIdx]: optIdx }));
  };

  // Grade quiz
  const quizResults = useMemo(() => {
    const questions = shuffledQuizData;
    let correctCount = 0;
    questions.forEach((q, idx) => {
      if (quizAnswers[idx] === q.correctIndex) {
        correctCount++;
      }
    });
    return {
      correctCount,
      totalCount: questions.length,
      allCorrect: correctCount === questions.length && questions.length > 0,
    };
  }, [shuffledQuizData, quizAnswers]);

  // ─── Verification & Completion Engine ───────────────────────────────────────
  const handleVerifySubmission = () => {
    let labScorePassed = false;
    let customFeedback = '';

    switch (levelData.id) {
      case 'syn-1': {
        const hasAllInputs = pipelineInputs.rtl && pipelineInputs.lib && pipelineInputs.sdc;
        labScorePassed = hasAllInputs || activeStageIdx >= 3;
        customFeedback = labScorePassed
          ? '🎯 Synthesis pipeline verified! All inputs mapped and gate-level netlist generated.'
          : '⚠️ Incomplete pipeline inputs! Ensure RTL (.v), Library (.lib), and Constraints (.sdc) are checked.';
        break;
      }
      case 'syn-2': {
        const assignedCount = Object.keys(pdkAssigned).length;
        labScorePassed = assignedCount >= 3 || labSolved;
        customFeedback = labScorePassed
          ? '🧱 PDK vault technology files correctly mapped to their synthesis and signoff roles!'
          : '⚠️ Categorize at least 3 PDK files into their EDA consumption slots.';
        break;
      }
      case 'syn-3': {
        labScorePassed = selectedDrive === 'INV_X4' || selectedDrive === 'INV_X8' || computedDelayPs <= 35;
        customFeedback = labScorePassed
          ? `⚡ Optimal drive strength verified! Selected ${selectedDrive} delivers ${computedDelayPs} ps transition under ${customLoadCap} fF load.`
          : `⚠️ Sizing too weak! Selected ${selectedDrive} yields ${computedDelayPs} ps delay. Upsize drive strength to meet <= 35 ps target.`;
        break;
      }
      case 'syn-4': {
        labScorePassed = nldmDelay > 0;
        customFeedback = `📊 2D NLDM interpolation verified! Propagation delay computed at ${nldmDelay} ps (Slew: ${selectedSlew} ps, Load: ${selectedCap} fF).`;
        break;
      }
      case 'syn-5': {
        labScorePassed = Math.abs(pinOffset) < 0.01;
        customFeedback = labScorePassed
          ? '📦 LEF abstract verified! Pin geometry snapped to legal Metal 1 routing pitch with zero obstruction conflicts.'
          : '⚠️ Illegal pin placement! Drag the grid slider to align the pin onto the exact 0.00 µm routing track.';
        break;
      }
      case 'syn-6': {
        labScorePassed = clockPeriod > 0 && clockUncertainty > 0 && parseFloat(effectiveWindow) > 0.5;
        customFeedback = labScorePassed
          ? `⏱️ SDC clock constraints verified! Master clock period ${clockPeriod} ns with ${clockUncertainty} ns uncertainty yields ${effectiveWindow} ns combinational budget.`
          : '⚠️ Invalid timing budget. Ensure uncertainty does not exceed clock period.';
        break;
      }
      case 'syn-7': {
        const internalBudget = (10.0 - inputDelay - 0.3).toFixed(2);
        labScorePassed = parseFloat(internalBudget) > 0;
        customFeedback = `🛣️ I/O delay constraints verified! Input delay (${inputDelay} ns) preserves ${internalBudget} ns internal logic budget without setup violations.`;
        break;
      }
      case 'syn-8': {
        labScorePassed = true;
        customFeedback = '⚙️ Verilog AST elaboration verified! High-level behavioral operators translated cleanly into technology-independent GTECH gates.';
        break;
      }
      case 'syn-9': {
        const rulesCount = Object.values(appliedRules).filter(Boolean).length;
        labScorePassed = rulesCount >= 2;
        customFeedback = labScorePassed
          ? '⚡ Boolean optimization verified! Constant folding and common subexpression elimination reduced literal count by 75%!'
          : '⚠️ Activate at least 2 Boolean optimization rules to minimize the logic network.';
        break;
      }
      case 'syn-10': {
        labScorePassed = latchFixed;
        customFeedback = labScorePassed
          ? '🛡️ Latch hazard eliminated! Default assignment added; synthesized clean combinational multiplexer with zero transparent latches.'
          : '⚠️ Unintended latch detected! Click "Apply Default Assignment Fix" to eliminate the latch hazard.';
        break;
      }
      case 'syn-11': {
        labScorePassed = mappedComplexCell;
        customFeedback = labScorePassed
          ? '🧱 Technology mapping verified! Replaced discrete gates with AOI21 cell, slashing silicon area by 50% and stage delay by 53 ps.'
          : '⚠️ Technology mapping incomplete! Click "Map to AOI21 Standard Cell" to optimize logic covering.';
        break;
      }
      case 'syn-12': {
        labScorePassed = pathSlackPs >= 0 && leakagePowerUw <= 150;
        customFeedback = labScorePassed
          ? `⚖️ PPA balance achieved! Timing slack is +${pathSlackPs} ps (WNS >= 0) and leakage power is ${leakagePowerUw} µW within budget!`
          : `⚠️ PPA violation! Slack is ${pathSlackPs} ps and leakage is ${leakagePowerUw} µW. Adjust stage Multi-Vt flavors to balance timing and power.`;
        break;
      }
      case 'syn-13': {
        labScorePassed = parseFloat(staSlackNs) >= 0;
        customFeedback = labScorePassed
          ? `📈 Timing closure certified! Buffer ${bufferSize} achieved setup slack of +${staSlackNs} ns (WNS >= 0).`
          : `⚠️ Timing violation! Slack is ${staSlackNs} ns (negative). Upsize the buffer to BUF_X2 or BUF_X4 to achieve positive slack.`;
        break;
      }
      case 'syn-14': {
        labScorePassed = scanEnabled && qorReviewed;
        customFeedback = labScorePassed
          ? '🏆 Synthesis Capstone Certified! 100% scan chain stitching complete, WNS >= 0 ps, and gate-level netlist exported to Floorplanning!'
          : '⚠️ Complete both checklist items: Enable DFT Scan Chains and Review QoR Signoff Reports.';
        break;
      }
      default:
        labScorePassed = true;
        customFeedback = 'Challenge completed successfully!';
    }

    const quizScore = quizResults.correctCount;
    const allQuizCorrect = quizResults.allCorrect;
    const passed = labScorePassed && (quizResults.totalCount === 0 || allQuizCorrect);

    const maxScore = levelData.xpReward || 40;
    const score = passed
      ? maxScore
      : Math.round(maxScore * (labScorePassed ? 0.7 : 0.4));
    const stars = passed ? 3 : labScorePassed ? 2 : 1;

    const result = {
      passed,
      score,
      stars,
      feedback: customFeedback,
      designData: {
        levelId: levelData.id,
        labSolved: labScorePassed,
        quizScore: `${quizScore}/${quizResults.totalCount}`,
      },
    };

    setVerificationFeedback(result);
    if (onVerify) {
      onVerify(result);
    }
  };

  return (
    <div className="syn-challenge" data-testid="synthesis-level-challenge">
      {/* ─── Mode / Tab Navigation Header ───────────────────────────────────── */}
      <div className="syn-challenge__tabs">
        <button
          type="button"
          className={`syn-tab-btn ${activeTab === 'explorer' ? 'syn-tab-btn--active' : ''}`}
          onClick={() => setActiveTab('explorer')}
        >
          🔬 Part A: Foundry Explorer
        </button>
        <button
          type="button"
          className={`syn-tab-btn ${activeTab === 'lab' ? 'syn-tab-btn--active' : ''}`}
          onClick={() => setActiveTab('lab')}
        >
          ⚡ Part B: Interactive Lab Challenge
        </button>
        <button
          type="button"
          className={`syn-tab-btn ${activeTab === 'quiz' ? 'syn-tab-btn--active' : ''}`}
          onClick={() => setActiveTab('quiz')}
        >
          🧠 Part C: Knowledge Check ({quizResults.correctCount}/{quizResults.totalCount || 2})
        </button>
      </div>

      {/* ─── TAB 1: FOUNDRY EXPLORER ────────────────────────────────────────── */}
      {activeTab === 'explorer' && (
        <div className="syn-tab-pane">
          <div className="syn-card">
            <div className="syn-card__header">
              <span className="syn-card__icon">🔬</span>
              <div>
                <h3 className="syn-card__title">
                  {levelData.explorerData?.title || 'Foundry Interactive Explorer'}
                </h3>
                <p className="syn-card__sub">
                  Interact with the live engineering models below to visualize how synthesis operates on this level's concepts:
                </p>
              </div>
            </div>

            {/* Beginner Analogy & Pro-Tip Callout */}
            {levelData.conceptExplanation?.beginnerAnalogy && (
              <div
                className="syn-beginner-callout"
                style={{
                  background: 'linear-gradient(135deg, rgba(56, 189, 248, 0.08) 0%, rgba(129, 140, 248, 0.05) 100%)',
                  border: '1px solid rgba(56, 189, 248, 0.3)',
                  borderLeft: '4px solid #38bdf8',
                  borderRadius: '10px',
                  padding: '1rem 1.25rem',
                  marginBottom: '1.25rem',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', color: '#38bdf8', fontWeight: 700, fontSize: '0.95rem', marginBottom: '0.4rem' }}>
                  <span>💡</span> Everyday Beginner Analogy
                </div>
                <p style={{ margin: 0, color: '#e2e8f0', fontSize: '0.9rem', lineHeight: 1.6 }}>
                  {levelData.conceptExplanation.beginnerAnalogy}
                </p>
                {levelData.conceptExplanation.beginnerTip && (
                  <div style={{ marginTop: '0.65rem', paddingTop: '0.65rem', borderTop: '1px dashed rgba(56, 189, 248, 0.25)', display: 'flex', alignItems: 'flex-start', gap: '0.4rem', color: '#cbd5e1', fontSize: '0.85rem' }}>
                    <span style={{ color: '#f59e0b', fontWeight: 700 }}>✨ Pro-Tip:</span>
                    <span>{levelData.conceptExplanation.beginnerTip}</span>
                  </div>
                )}
              </div>
            )}

            {/* Level 1: Synthesis Pipeline Stepper */}
            {levelData.id === 'syn-1' && (
              <div className="syn-pipeline-view">
                <div className="syn-pipeline-stepper">
                  {levelData.explorerData.stages.map((stage, idx) => (
                    <button
                      key={stage.id}
                      type="button"
                      className={`syn-pipeline-step ${activeStageIdx === idx ? 'syn-pipeline-step--active' : ''}`}
                      onClick={() => setActiveStageIdx(idx)}
                    >
                      <span className="syn-pipeline-step__num">{idx}</span>
                      <span className="syn-pipeline-step__icon">{stage.icon}</span>
                      <span className="syn-pipeline-step__name">{stage.name.split(':')[1] || stage.name}</span>
                    </button>
                  ))}
                </div>

                {levelData.explorerData.stages[activeStageIdx] && (
                  <div className="syn-stage-details">
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', marginBottom: '0.5rem' }}>
                      <span className="badge badge--available">
                        {levelData.explorerData.stages[activeStageIdx].badge}
                      </span>
                      <strong>{levelData.explorerData.stages[activeStageIdx].name}</strong>
                    </div>
                    <p style={{ color: '#cbd5e1', fontSize: '0.88rem', margin: '0 0 0.75rem' }}>
                      {levelData.explorerData.stages[activeStageIdx].description}
                    </p>
                    <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
                      {levelData.explorerData.stages[activeStageIdx].items.map((it, i) => (
                        <span key={i} className="syn-chip">
                          ✓ {it}
                        </span>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Level 2: PDK Vault Files */}
            {levelData.id === 'syn-2' && (
              <div className="syn-vault-grid">
                {levelData.explorerData.items.map((item) => (
                  <div key={item.id} className="syn-vault-item">
                    <div className="syn-vault-item__header">
                      <span className="syn-chip">{item.type}</span>
                    </div>
                    <strong style={{ display: 'block', color: '#f8fafc', margin: '0.35rem 0' }}>
                      {item.name}
                    </strong>
                    <p style={{ fontSize: '0.8rem', color: '#94a3b8', margin: 0 }}>
                      {item.desc}
                    </p>
                  </div>
                ))}
              </div>
            )}

            {/* Level 3: Drive Strength Scaling */}
            {levelData.id === 'syn-3' && (
              <div className="syn-drive-explorer">
                <div style={{ marginBottom: '1rem' }}>
                  <label style={{ fontSize: '0.86rem', color: '#cbd5e1', display: 'block', marginBottom: '0.4rem' }}>
                    Select Inverter Drive Strength Variant:
                  </label>
                  <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
                    {['INV_X1', 'INV_X2', 'INV_X4', 'INV_X8'].map((variant) => (
                      <button
                        key={variant}
                        type="button"
                        className={`btn ${selectedDrive === variant ? 'btn--primary' : 'btn--secondary'} btn--sm`}
                        onClick={() => setSelectedDrive(variant)}
                      >
                        {variant}
                      </button>
                    ))}
                  </div>
                </div>

                <div style={{ marginBottom: '1rem' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.84rem', color: '#cbd5e1' }}>
                    <span>Output Load Capacitance (Cload):</span>
                    <strong style={{ color: '#38bdf8' }}>{customLoadCap} fF</strong>
                  </div>
                  <input
                    type="range"
                    min="5"
                    max="60"
                    value={customLoadCap}
                    onChange={(e) => setCustomLoadCap(Number(e.target.value))}
                    style={{ width: '100%', accentColor: '#38bdf8' }}
                  />
                </div>

                <div className="syn-stat-grid">
                  <div className="syn-stat-box">
                    <span className="syn-stat-box__lbl">Transistor Area</span>
                    <span className="syn-stat-box__val">{currentDrive.area} µm²</span>
                  </div>
                  <div className="syn-stat-box">
                    <span className="syn-stat-box__lbl">Input Pin Cap</span>
                    <span className="syn-stat-box__val">{currentDrive.capIn} fF</span>
                  </div>
                  <div className="syn-stat-box">
                    <span className="syn-stat-box__lbl">Output Transition Delay</span>
                    <span className="syn-stat-box__val" style={{ color: computedDelayPs <= 35 ? '#10b981' : '#f59e0b' }}>
                      {computedDelayPs} ps
                    </span>
                  </div>
                </div>
              </div>
            )}

            {/* Level 4: NLDM 2D Table */}
            {levelData.id === 'syn-4' && (
              <div className="syn-nldm-explorer">
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem', marginBottom: '1rem' }}>
                  <div>
                    <label style={{ fontSize: '0.84rem', color: '#cbd5e1', display: 'block', marginBottom: '0.25rem' }}>
                      Input Transition Slew: <strong style={{ color: '#38bdf8' }}>{selectedSlew} ps</strong>
                    </label>
                    <input
                      type="range"
                      min="20"
                      max="200"
                      step="10"
                      value={selectedSlew}
                      onChange={(e) => setSelectedSlew(Number(e.target.value))}
                      style={{ width: '100%', accentColor: '#38bdf8' }}
                    />
                  </div>
                  <div>
                    <label style={{ fontSize: '0.84rem', color: '#cbd5e1', display: 'block', marginBottom: '0.25rem' }}>
                      Load Capacitance: <strong style={{ color: '#38bdf8' }}>{selectedCap} fF</strong>
                    </label>
                    <input
                      type="range"
                      min="5"
                      max="60"
                      step="5"
                      value={selectedCap}
                      onChange={(e) => setSelectedCap(Number(e.target.value))}
                      style={{ width: '100%', accentColor: '#38bdf8' }}
                    />
                  </div>
                </div>

                <div className="syn-stat-grid">
                  <div className="syn-stat-box">
                    <span className="syn-stat-box__lbl">2D Interpolated Propagation Delay</span>
                    <span className="syn-stat-box__val" style={{ color: '#38bdf8' }}>{nldmDelay} ps</span>
                  </div>
                  <div className="syn-stat-box">
                    <span className="syn-stat-box__lbl">Timing Model Type</span>
                    <span className="syn-stat-box__val" style={{ fontSize: '1rem', color: '#a78bfa' }}>
                      Non-Linear Delay Model (NLDM)
                    </span>
                  </div>
                </div>
              </div>
            )}

            {/* General Explorer for other levels */}
            {!['syn-1', 'syn-2', 'syn-3', 'syn-4'].includes(levelData.id) && (
              <div className="syn-generic-explorer">
                <div className="syn-callout">
                  <strong>🎯 Engineering Focus:</strong> {levelData.topic}
                </div>
                <p style={{ color: '#cbd5e1', fontSize: '0.9rem', lineHeight: 1.6, margin: '0.75rem 0' }}>
                  {levelData.conceptExplanation?.summary}
                </p>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: '0.75rem', marginTop: '1rem' }}>
                  {levelData.conceptExplanation?.keyConcepts.map((kc, i) => (
                    <div key={i} className="syn-concept-box">
                      <span style={{ color: '#f59e0b', marginRight: '0.35rem' }}>⚡</span>
                      <span>{kc}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div style={{ marginTop: '1.25rem', textAlign: 'right' }}>
              <button
                type="button"
                className="btn btn--primary"
                onClick={() => setActiveTab('lab')}
              >
                Proceed to Part B: Lab Challenge →
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ─── TAB 2: INTERACTIVE LAB CHALLENGE ─────────────────────────────────── */}
      {activeTab === 'lab' && (
        <div className="syn-tab-pane">
          <div className="syn-card">
            <div className="syn-card__header">
              <span className="syn-card__icon">⚡</span>
              <div>
                <h3 className="syn-card__title">Hands-On Synthesis Mission</h3>
                <p className="syn-card__sub">{levelData.labData?.instructions}</p>
              </div>
            </div>

            <div className="syn-lab-objective">
              <strong>🎯 Target Goal:</strong> {levelData.labData?.targetGoal}
            </div>

            {/* Technical SVG Figure / Schematic */}
            <SynthesisDiagram
              levelId={levelData.id}
              state={{
                selectedDrive,
                customLoadCap,
                selectedSlew,
                selectedCap,
                pinOffset,
                clockPeriod,
                clockUncertainty,
                inputDelay,
                outputDelay,
                latchFixed,
                mappedComplexCell,
                stageVt,
                bufferSize,
                scanEnabled,
              }}
            />

            {/* Level 1 Lab: Synthesis Pipeline Inputs */}
            {levelData.id === 'syn-1' && (
              <div className="syn-lab-content">
                <p style={{ fontSize: '0.88rem', color: '#cbd5e1', marginBottom: '0.75rem' }}>
                  Check off the three required inputs to feed into the synthesis compiler:
                </p>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                  <label className="syn-check-label">
                    <input
                      type="checkbox"
                      checked={pipelineInputs.rtl}
                      onChange={(e) => setPipelineInputs((p) => ({ ...p, rtl: e.target.checked }))}
                    />
                    <span><strong>Synthesizable RTL (.v):</strong> Hardware behavioral description</span>
                  </label>
                  <label className="syn-check-label">
                    <input
                      type="checkbox"
                      checked={pipelineInputs.lib}
                      onChange={(e) => setPipelineInputs((p) => ({ ...p, lib: e.target.checked }))}
                    />
                    <span><strong>Liberty Target Cell Library (.lib):</strong> Foundry timing &amp; power tables</span>
                  </label>
                  <label className="syn-check-label">
                    <input
                      type="checkbox"
                      checked={pipelineInputs.sdc}
                      onChange={(e) => setPipelineInputs((p) => ({ ...p, sdc: e.target.checked }))}
                    />
                    <span><strong>Design Constraints (.sdc):</strong> Clock frequency and timing budgets</span>
                  </label>
                </div>
              </div>
            )}

            {/* Level 3 Lab: Drive strength buffer selection */}
            {levelData.id === 'syn-3' && (
              <div className="syn-lab-content">
                <p style={{ fontSize: '0.88rem', color: '#cbd5e1' }}>
                  Target: Drive a <strong>35 fF</strong> capacitive clock load with <strong>transition delay &lt;= 30 ps</strong> while keeping cell area under <strong>6.0 µm²</strong>.
                </p>
                <div style={{ display: 'flex', gap: '0.5rem', margin: '0.75rem 0' }}>
                  {['INV_X1', 'INV_X2', 'INV_X4', 'INV_X8'].map((v) => (
                    <button
                      key={v}
                      type="button"
                      className={`btn ${selectedDrive === v ? 'btn--primary' : 'btn--secondary'} btn--sm`}
                      onClick={() => { setSelectedDrive(v); setCustomLoadCap(35); }}
                    >
                      {v} ({driveData[v].area} µm²)
                    </button>
                  ))}
                </div>
                <div className="syn-stat-box" style={{ background: '#0b1329' }}>
                  <span>Result with {selectedDrive} under 35 fF load:</span>
                  <strong style={{ color: computedDelayPs <= 30 ? '#10b981' : '#f59e0b', fontSize: '1.2rem' }}>
                    Delay = {computedDelayPs} ps (Target: &lt;= 30 ps)
                  </strong>
                </div>
              </div>
            )}

            {/* Level 5 Lab: LEF pin snap */}
            {levelData.id === 'syn-5' && (
              <div className="syn-lab-content">
                <p style={{ fontSize: '0.88rem', color: '#cbd5e1' }}>
                  The input pin <code>A</code> currently has an illegal off-grid offset of <strong>{pinOffset.toFixed(2)} µm</strong>. Snap the pin to the legal routing grid track (0.00 µm):
                </p>
                <input
                  type="range"
                  min="-0.10"
                  max="0.10"
                  step="0.01"
                  value={pinOffset}
                  onChange={(e) => setPinOffset(Number(e.target.value))}
                  style={{ width: '100%', accentColor: '#10b981', margin: '0.5rem 0' }}
                />
                <div style={{ textAlign: 'center', fontWeight: 700, color: Math.abs(pinOffset) < 0.01 ? '#10b981' : '#f59e0b' }}>
                  {Math.abs(pinOffset) < 0.01 ? '✓ Legal Grid Alignment: 0.00 µm' : `Current Offset: ${pinOffset.toFixed(2)} µm (Illegal)`}
                </div>
              </div>
            )}

            {/* Level 6 Lab: SDC clock builder */}
            {levelData.id === 'syn-6' && (
              <div className="syn-lab-content">
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
                  <div>
                    <label style={{ fontSize: '0.82rem', color: '#cbd5e1' }}>Clock Period (ns): {clockPeriod} ns</label>
                    <input
                      type="range"
                      min="1.0"
                      max="5.0"
                      step="0.1"
                      value={clockPeriod}
                      onChange={(e) => setClockPeriod(Number(e.target.value))}
                      style={{ width: '100%', accentColor: '#38bdf8' }}
                    />
                  </div>
                  <div>
                    <label style={{ fontSize: '0.82rem', color: '#cbd5e1' }}>Clock Uncertainty (ns): {clockUncertainty} ns</label>
                    <input
                      type="range"
                      min="0.05"
                      max="0.5"
                      step="0.05"
                      value={clockUncertainty}
                      onChange={(e) => setClockUncertainty(Number(e.target.value))}
                      style={{ width: '100%', accentColor: '#38bdf8' }}
                    />
                  </div>
                </div>
                <div className="syn-stat-box" style={{ marginTop: '0.75rem', background: '#0b1329' }}>
                  <span>Effective Combinational Logic Budget:</span>
                  <strong style={{ color: '#38bdf8', fontSize: '1.2rem' }}>{effectiveWindow} ns</strong>
                </div>
              </div>
            )}

            {/* Level 10 Lab: Latch elimination */}
            {levelData.id === 'syn-10' && (
              <div className="syn-lab-content">
                <p style={{ fontSize: '0.86rem', color: '#cbd5e1' }}>
                  The code below contains an incomplete conditional statement that infers an unintended transparent latch:
                </p>
                <pre className="syn-code-preview">
{latchFixed
  ? `always @(*) begin\n  out = 1'b0; // Default assignment covers all branches!\n  if (en) out = data;\nend\n// Synthesizes: Pure Combinational Logic (0 Latches)`
  : `always @(*) begin\n  if (en) out = data;\n  // HAZARD: Missing else! Inferred transparent latch!\nend`}
                </pre>
                <button
                  type="button"
                  className={`btn ${latchFixed ? 'btn--secondary' : 'btn--primary'} btn--sm`}
                  onClick={() => setLatchFixed(!latchFixed)}
                >
                  {latchFixed ? 'Revert to Flawed Code' : '🛠️ Apply Default Assignment Fix'}
                </button>
              </div>
            )}

            {/* Level 11 Lab: Complex AOI21 mapping */}
            {levelData.id === 'syn-11' && (
              <div className="syn-lab-content">
                <p style={{ fontSize: '0.86rem', color: '#cbd5e1' }}>
                  Target: Map the Boolean expression <code>Y = ~((A &amp; B) | C)</code> into a single complex AOI21 standard cell:
                </p>
                <div className="syn-stat-box" style={{ background: '#0b1329', margin: '0.75rem 0' }}>
                  <span>Current Implementation:</span>
                  <strong style={{ color: mappedComplexCell ? '#10b981' : '#f59e0b' }}>
                    {mappedComplexCell ? 'Integrated AOI21_X1 (6 Transistors, 2.4 µm², 42 ps Delay)' : 'Discrete AND2 + NOR2 (10 Transistors, 4.8 µm², 95 ps Delay)'}
                  </strong>
                </div>
                <button
                  type="button"
                  className="btn btn--primary btn--sm"
                  onClick={() => setMappedComplexCell(true)}
                  disabled={mappedComplexCell}
                >
                  {mappedComplexCell ? '✓ Mapped to AOI21 Standard Cell' : '⚡ Map to AOI21 Standard Cell'}
                </button>
              </div>
            )}

            {/* Level 12 Lab: Multi-Vt path balancer */}
            {levelData.id === 'syn-12' && (
              <div className="syn-lab-content">
                <p style={{ fontSize: '0.86rem', color: '#cbd5e1' }}>
                  Tune cell threshold flavors across the 4 stages. Target: <strong>Slack &gt;= 0 ps</strong> and <strong>Leakage &lt;= 150 µW</strong>:
                </p>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '0.5rem', margin: '0.75rem 0' }}>
                  {stageVt.map((flavor, sIdx) => (
                    <div key={sIdx} style={{ background: '#111827', padding: '0.5rem', borderRadius: '6px', textAlign: 'center' }}>
                      <span style={{ fontSize: '0.75rem', color: '#94a3b8' }}>Stage {sIdx + 1}</span>
                      <div style={{ fontWeight: 800, color: flavor === 'LVT' ? '#f43f5e' : flavor === 'SVT' ? '#38bdf8' : '#10b981', margin: '0.2rem 0' }}>
                        {flavor}
                      </div>
                      <select
                        value={flavor}
                        onChange={(e) => {
                          const updated = [...stageVt];
                          updated[sIdx] = e.target.value;
                          setStageVt(updated);
                        }}
                        style={{ fontSize: '0.75rem', background: '#1f2937', color: '#f8fafc', border: '1px solid #374151', borderRadius: '4px', padding: '2px' }}
                      >
                        <option value="HVT">HVT</option>
                        <option value="SVT">SVT</option>
                        <option value="LVT">LVT</option>
                      </select>
                    </div>
                  ))}
                </div>
                <div className="syn-stat-grid">
                  <div className="syn-stat-box">
                    <span className="syn-stat-box__lbl">Path Slack (WNS)</span>
                    <span className="syn-stat-box__val" style={{ color: pathSlackPs >= 0 ? '#10b981' : '#f43f5e' }}>
                      {pathSlackPs >= 0 ? `+${pathSlackPs} ps` : `${pathSlackPs} ps (VIOLATION)`}
                    </span>
                  </div>
                  <div className="syn-stat-box">
                    <span className="syn-stat-box__lbl">Leakage Power</span>
                    <span className="syn-stat-box__val" style={{ color: leakagePowerUw <= 150 ? '#10b981' : '#f59e0b' }}>
                      {leakagePowerUw} µW (Target: &lt;= 150)
                    </span>
                  </div>
                </div>
              </div>
            )}

            {/* Level 13 Lab: STA buffer sizing */}
            {levelData.id === 'syn-13' && (
              <div className="syn-lab-content">
                <p style={{ fontSize: '0.86rem', color: '#cbd5e1' }}>
                  The critical timing path currently violates setup time with BUF_X1 (Slack = -0.05 ns). Select a higher drive strength buffer to achieve timing closure (Slack &gt;= 0.00 ns):
                </p>
                <div style={{ display: 'flex', gap: '0.5rem', margin: '0.75rem 0' }}>
                  {['BUF_X1', 'BUF_X2', 'BUF_X4'].map((b) => (
                    <button
                      key={b}
                      type="button"
                      className={`btn ${bufferSize === b ? 'btn--primary' : 'btn--secondary'} btn--sm`}
                      onClick={() => setBufferSize(b)}
                    >
                      {b}
                    </button>
                  ))}
                </div>
                <div className="syn-stat-box" style={{ background: '#0b1329' }}>
                  <span>Setup Timing Slack (WNS):</span>
                  <strong style={{ color: parseFloat(staSlackNs) >= 0 ? '#10b981' : '#f43f5e', fontSize: '1.2rem' }}>
                    {parseFloat(staSlackNs) >= 0 ? `+${staSlackNs} ns (TIMING MET)` : `${staSlackNs} ns (VIOLATION)`}
                  </strong>
                </div>
              </div>
            )}

            {/* Level 14 Lab: Capstone signoff */}
            {levelData.id === 'syn-14' && (
              <div className="syn-lab-content">
                <p style={{ fontSize: '0.86rem', color: '#cbd5e1' }}>
                  Complete the final signoff checklist to certify the synthesis database for tapeout handoff:
                </p>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.6rem', margin: '0.75rem 0' }}>
                  <label className="syn-check-label">
                    <input
                      type="checkbox"
                      checked={scanEnabled}
                      onChange={(e) => setScanEnabled(e.target.checked)}
                    />
                    <span><strong>Insert DFT Scan Chains:</strong> Convert DFFs to Scan DFFs (SDFF) with &gt; 99% fault coverage</span>
                  </label>
                  <label className="syn-check-label">
                    <input
                      type="checkbox"
                      checked={qorReviewed}
                      onChange={(e) => setQorReviewed(e.target.checked)}
                    />
                    <span><strong>Review Quality of Results (QoR):</strong> WNS = +0.12 ns, 0 unmapped cells, 0 DRC violations</span>
                  </label>
                </div>
              </div>
            )}

            {/* Generic Lab Fallback */}
            {!['syn-1', 'syn-3', 'syn-5', 'syn-6', 'syn-10', 'syn-11', 'syn-12', 'syn-13', 'syn-14'].includes(levelData.id) && (
              <div className="syn-lab-content">
                <p style={{ fontSize: '0.88rem', color: '#cbd5e1' }}>
                  Analyze the synthesis parameters for this level. When ready, click below to mark the lab experiment complete:
                </p>
                <button
                  type="button"
                  className={`btn ${labSolved ? 'btn--secondary' : 'btn--primary'} btn--sm`}
                  onClick={() => setLabSolved(true)}
                >
                  {labSolved ? '✓ Lab Parameters Simulated & Verified' : '⚡ Simulate & Confirm Lab Parameters'}
                </button>
              </div>
            )}

            {/* Verification Bar */}
            <div className="syn-verify-row">
              <button
                type="button"
                className="btn btn--primary btn--lg"
                onClick={handleVerifySubmission}
              >
                ✓ Verify &amp; Complete Challenge
              </button>
              <button
                type="button"
                className="btn btn--secondary"
                onClick={() => setActiveTab('quiz')}
              >
                Go to Part C: Knowledge Check →
              </button>
            </div>

            {verificationFeedback && (
              <div
                className={`syn-feedback-banner ${
                  verificationFeedback.passed ? 'syn-feedback-banner--pass' : 'syn-feedback-banner--fail'
                }`}
              >
                <div style={{ fontSize: '1.25rem' }}>
                  {verificationFeedback.passed ? '🎉' : '⚠️'}
                </div>
                <div>
                  <strong>{verificationFeedback.passed ? 'Verification Passed!' : 'Verification Incomplete'}</strong>
                  <div style={{ fontSize: '0.86rem', marginTop: '0.2rem' }}>
                    {verificationFeedback.feedback}
                  </div>
                </div>
                {verificationFeedback.passed && (
                  <span className="badge badge--completed" style={{ marginLeft: 'auto' }}>
                    +{verificationFeedback.score} XP Earned
                  </span>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {/* ─── TAB 3: KNOWLEDGE CHECKPOINT ────────────────────────────────────── */}
      {activeTab === 'quiz' && (
        <div className="syn-tab-pane">
          <div className="syn-card">
            <div className="syn-card__header">
              <span className="syn-card__icon">🧠</span>
              <div>
                <h3 className="syn-card__title">Foundry Knowledge Checkpoint</h3>
                <p className="syn-card__sub">
                  Solidify your ASIC synthesis mental model with targeted technical questions:
                </p>
              </div>
            </div>

            <div className="syn-quiz-list">
              {(shuffledQuizData || []).map((qItem, qIdx) => {
                const selectedOpt = quizAnswers[qIdx];
                const isAnswered = selectedOpt !== undefined;
                const isCorrect = selectedOpt === qItem.correctIndex;

                return (
                  <div key={qIdx} className="syn-quiz-item">
                    <strong className="syn-quiz-q">
                      Q{qIdx + 1}: {qItem.question}
                    </strong>
                    <div className="syn-quiz-options">
                      {qItem.shuffledOptions.map((opt, optIdx) => {
                        const isSelected = selectedOpt === optIdx;
                        let optClass = 'syn-quiz-opt';
                        if (isSelected) {
                          optClass += isCorrect ? ' syn-quiz-opt--correct' : ' syn-quiz-opt--wrong';
                        }
                        return (
                          <button
                            key={optIdx}
                            type="button"
                            className={optClass}
                            onClick={() => handleSelectQuiz(qIdx, optIdx)}
                          >
                            <span className="syn-quiz-opt__radio">
                              {isSelected ? (isCorrect ? '✓' : '✗') : String.fromCharCode(65 + optIdx)}
                            </span>
                            <span>{opt}</span>
                          </button>
                        );
                      })}
                    </div>

                    {isAnswered && (
                      <div className={`syn-quiz-explanation ${isCorrect ? 'syn-quiz-explanation--pass' : 'syn-quiz-explanation--fail'}`}>
                        <strong>{isCorrect ? '✓ Correct Rationale:' : '✗ Misconception Alert:'}</strong>{' '}
                        {qItem.explanation}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            <div className="syn-verify-row">
              <button
                type="button"
                className="btn btn--primary btn--lg"
                onClick={handleVerifySubmission}
              >
                ✓ Verify &amp; Submit Score
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
