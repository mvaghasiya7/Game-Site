/**
 * SynthesisLevelChallenge.jsx
 * ============================
 * Interactive learning activity engine for Synthesis Kingdom levels (syn-1 to syn-14).
 * Focused on PDKs, all ASIC synthesis & foundry file types, constraints, and outputs.
 *
 * 3-tab structure per level:
 * 1. 🔬 Part A: Foundry Explorer — Interactive file viewers, PDK trees & live models.
 * 2. ⚡ Part B: Interactive Lab — SVG schematic + tailored hands-on verification challenge.
 * 3. 🧠 Part C: Knowledge Check — Seeded-shuffled technical MCQs with rationale.
 */

import React, { useState, useMemo, useEffect } from 'react';
import { getSynthesisLevelData, SYNTHESIS_LEVELS } from './synthesisLevelsData.js';
import { SynthesisDiagram } from './SynthesisDiagrams.jsx';
import FormattedText from '../../components/FormattedText/FormattedText.jsx';
import './SynthesisLevelChallenge.css';

export default function SynthesisLevelChallenge({
  level,
  onVerify,
}) {
  const levelData = useMemo(() => {
    return getSynthesisLevelData(level.id) || SYNTHESIS_LEVELS[0];
  }, [level.id]);

  // Active tab: 'explorer' | 'lab' | 'quiz'
  const [activeTab, setActiveTab] = useState('explorer');

  // Quiz & feedback state
  const [quizAnswers, setQuizAnswers] = useState({});
  const [verificationFeedback, setVerificationFeedback] = useState(null);

  // ─── Per-level Interactive Explorer & Lab States ─────────────────────────────
  // syn-1: Ecosystem stages + Mandatory 3-input bundle (plus trap options)
  const [activeStageIdx, setActiveStageIdx] = useState(0);
  const [pipelineInputs, setPipelineInputs] = useState({
    rtl: false,
    lib: false,
    sdc: false,
    tb: false,
    gds: false,
  });

  // syn-2: PDK Folder Explorer + PDK role matching
  const [activePdkFolderIdx, setActivePdkFolderIdx] = useState(0);
  const [pdkAssigned, setPdkAssigned] = useState({});

  // syn-3: RTL vs Testbench tabs + Sanitizer toggles (removed non-synthesizable lines)
  const [activeRtlTab, setActiveRtlTab] = useState('rtl');
  const [removedTbLines, setRemovedTbLines] = useState({
    initial: false,
    delay: false,
    display: false,
  });

  // syn-4: PVT Corner Simulator
  const [pvtCorner, setPvtCorner] = useState({
    process: 'TT',
    voltage: '1.08',
    temp: '25',
  });

  // syn-5: Standard-cell 5-file switcher + Drive/Vt selector
  const [activeCellViewId, setActiveCellViewId] = useState('lib');
  const [selectedDrive, setSelectedDrive] = useState('INV_X2');
  const [selectedVt, setSelectedVt] = useState('LVT');

  // syn-6: Liberty (.lib) & NLDM 2D Table + format choice
  const [selectedSlew, setSelectedSlew] = useState(50);
  const [selectedCap, setSelectedCap] = useState(15);
  const [libBinaryChoice, setLibBinaryChoice] = useState('.lib');

  // syn-7: Tech LEF vs Cell LEF viewer + Grid snap + Load order
  const [activeLefTab, setActiveLefTab] = useState('tech');
  const [pinOffset, setPinOffset] = useState(0.08);
  const [lefOrderTechFirst, setLefOrderTechFirst] = useState(false);

  // syn-8: Parasitic files explorer + Matching + Wire RC slider
  const [activeParasiticTab, setActiveParasiticTab] = useState('wlm');
  const [parasiticMatches, setParasiticMatches] = useState({ wlm: '', tlup: '', spef: '' });
  const [wireLayer, setWireLayer] = useState('M1');
  const [wireFanout, setWireFanout] = useState(6);

  // syn-9: SDC live builder & budget
  const [clockPeriod, setClockPeriod] = useState(5.0);
  const [clockUncertainty, setClockUncertainty] = useState(0.10);
  const [inputDelay, setInputDelay] = useState(2.2);
  const [outputDelay, setOutputDelay] = useState(1.0);

  // syn-10: UPF domain crossings
  const [upfIsoEnabled, setUpfIsoEnabled] = useState(false);
  const [upfLsEnabled, setUpfLsEnabled] = useState(false);

  // syn-11: Backend PDK matrix + Signoff-only audit checkboxes
  const [activeBackendTab, setActiveBackendTab] = useState('gds');
  const [backendAudit, setBackendAudit] = useState({
    gds: false,
    cdl: false,
    drc: false,
    map: false,
    lib: false,
    sdc: false,
  });

  // syn-12: Tcl stepper + Script config + AOI21 mapping
  const [activeTclIdx, setActiveTclIdx] = useState(0);
  const [tclTargetSet, setTclTargetSet] = useState(false);
  const [tclSdcBeforeCompile, setTclSdcBeforeCompile] = useState(false);
  const [mappedComplexCell, setMappedComplexCell] = useState(false);

  // syn-13: Output files explorer + Buffer sizing + Handoff checks
  const [activeOutputTab, setActiveOutputTab] = useState('gate_v');
  const [bufferSize, setBufferSize] = useState('BUF_X1');
  const [handoffExports, setHandoffExports] = useState({ netlist: false, sdf: false });

  // syn-14: Capstone checks
  const [capstoneInputsChecked, setCapstoneInputsChecked] = useState(false);
  const [scanEnabled, setScanEnabled] = useState(false);
  const [qorReviewed, setQorReviewed] = useState(false);

  // ─── Calculation Helpers ───────────────────────────────────────────────────
  // syn-4: Simulated gate delay across PVT corner
  const pvtDelayPs = useMemo(() => {
    const pMult = pvtCorner.process === 'SS' ? 1.45 : pvtCorner.process === 'FF' ? 0.72 : 1.0;
    const vMult = pvtCorner.voltage === '0.90' ? 1.32 : pvtCorner.voltage === '1.20' ? 0.85 : 1.0;
    const tMult = pvtCorner.temp === '125' ? 1.18 : pvtCorner.temp === '-40' ? 0.88 : 1.0;
    return Math.round(45 * pMult * vMult * tMult);
  }, [pvtCorner]);

  // syn-5: Standard cell Drive & Vt metrics
  const cellDriveMetrics = {
    INV_X1: { area: 1.8, baseDelay: 68 },
    INV_X2: { area: 2.7, baseDelay: 43 },
    INV_X4: { area: 4.5, baseDelay: 25 },
    INV_X8: { area: 8.1, baseDelay: 17 },
  };
  const vtMetrics = {
    LVT: { delayScale: 0.82, leakageNw: 120 },
    SVT: { delayScale: 1.0, leakageNw: 18 },
    HVT: { delayScale: 1.38, leakageNw: 2.1 },
  };
  const currentCellArea = cellDriveMetrics[selectedDrive]?.area || 2.7;
  const currentCellDelay = Math.round(
    (cellDriveMetrics[selectedDrive]?.baseDelay || 43) * (vtMetrics[selectedVt]?.delayScale || 1.0)
  );
  const currentCellLeakage = vtMetrics[selectedVt]?.leakageNw || 18;

  // syn-6: NLDM bilinear delay
  const nldmDelay = useMemo(() => {
    const base = 25;
    const slewFactor = (selectedSlew / 200) * 45;
    const capFactor = (selectedCap / 60) * 65;
    return Math.round(base + slewFactor + capFactor);
  }, [selectedSlew, selectedCap]);

  // syn-8: Wire RC delay estimate
  const wireRcDelayPs = useMemo(() => {
    const mult = wireLayer === 'M4' ? 0.45 : wireLayer === 'M2' ? 0.75 : 1.0;
    return Math.round(wireFanout * 14 * mult);
  }, [wireLayer, wireFanout]);

  // syn-9: SDC remaining internal budget
  const sdcInternalBudget = useMemo(() => {
    return (clockPeriod - clockUncertainty - inputDelay - 0.15).toFixed(2);
  }, [clockPeriod, clockUncertainty, inputDelay]);

  // syn-13: STA slack
  const staSlackNs = useMemo(() => {
    const bufDelays = { BUF_X1: 0.45, BUF_X2: 0.28, BUF_X4: 0.15 };
    const delay = bufDelays[bufferSize] || 0.45;
    const arrivalTime = 0.25 + 1.2 + delay;
    const requiredTime = 2.0 - 0.15 - 0.1;
    return (requiredTime - arrivalTime).toFixed(2);
  }, [bufferSize]);

  // Reset per-level transient feedback & quiz answers when navigating levels
  useEffect(() => {
    setActiveTab('explorer');
    setQuizAnswers({});
    setVerificationFeedback(null);
  }, [levelData.id]);

  // Randomly jumble MCQ options on level load and prevent repeated correct letters
  const shuffledQuizData = useMemo(() => {
    const questions = levelData.quizData || [];
    const usedCorrectIndices = new Set();

    return questions.map((q) => {
      const origOptions = q.options || [];
      const optionsWithOrig = origOptions.map((opt, originalIdx) => ({
        text: opt,
        isCorrect: originalIdx === (q.correctIndex ?? 0),
      }));

      let shuffled = [...optionsWithOrig];
      let newCorrectIndex = 0;

      // Shuffle up to 8 times until we land on a distinct correct position when possible
      for (let attempt = 0; attempt < 8; attempt++) {
        shuffled = [...optionsWithOrig];
        for (let i = shuffled.length - 1; i > 0; i--) {
          const j = Math.floor(Math.random() * (i + 1));
          [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
        }
        newCorrectIndex = shuffled.findIndex((item) => item.isCorrect);
        if (!usedCorrectIndices.has(newCorrectIndex)) {
          break;
        }
      }

      if (newCorrectIndex >= 0) {
        usedCorrectIndices.add(newCorrectIndex);
      }

      return {
        ...q,
        shuffledOptions: shuffled.map((item) => item.text),
        correctIndex: newCorrectIndex >= 0 ? newCorrectIndex : 0,
      };
    });
  }, [levelData.id, levelData.quizData]);

  const handleSelectQuiz = (qIdx, optIdx) => {
    setQuizAnswers((prev) => ({ ...prev, [qIdx]: optIdx }));
  };

  const quizResults = useMemo(() => {
    let correctCount = 0;
    shuffledQuizData.forEach((q, idx) => {
      if (quizAnswers[idx] === q.correctIndex) correctCount++;
    });
    return {
      correctCount,
      totalCount: shuffledQuizData.length,
      allCorrect: correctCount === shuffledQuizData.length && shuffledQuizData.length > 0,
    };
  }, [shuffledQuizData, quizAnswers]);

  // ─── Verification Engine (All 14 Levels Have Custom Validation) ──────────────
  const handleVerifySubmission = () => {
    let labPassed = false;
    let feedback = '';

    switch (levelData.id) {
      case 'syn-1': {
        const validCore = pipelineInputs.rtl && pipelineInputs.lib && pipelineInputs.sdc;
        const noWrongFiles = !pipelineInputs.tb && !pipelineInputs.gds;
        labPassed = validCore && noWrongFiles;
        feedback = labPassed
          ? '🎯 Perfect Synthesis Input Bundle! RTL (.v), Liberty (.lib), and SDC (.sdc) selected—with testbenches and GDSII excluded.'
          : !noWrongFiles
          ? '⚠️ Extra non-synthesis file selected! Uncheck simulation testbench (_tb.v) and mask layout (.gds)—synthesis does not read them.'
          : '⚠️ Missing mandatory input! Synthesis requires all 3: RTL (.v), Liberty (.lib), and Constraints (.sdc).';
        break;
      }
      case 'syn-2': {
        const expected = {
          lib: 'synthesis',
          tech_lef: 'physical_syn',
          spice: 'char',
          drc: 'signoff',
          map: 'signoff',
        };
        const correctMatches = Object.keys(expected).filter((k) => pdkAssigned[k] === expected[k]).length;
        labPassed = correctMatches === 5;
        feedback = labPassed
          ? '🧱 PDK Vault Mastered! All 5 foundry artifacts mapped to their exact EDA consumer stages.'
          : `⚠️ ${correctMatches}/5 PDK roles matched correctly. Remember: .lib feeds Synthesis, tech.lef feeds Physical Syn/P&R, SPICE builds .lib, and DRC/Layer Map run at Tapeout Signoff.`;
        break;
      }
      case 'syn-3': {
        labPassed = removedTbLines.initial && removedTbLines.delay && removedTbLines.display;
        feedback = labPassed
          ? '✅ RTL Sanitized! All simulation-only constructs (`initial`, `#10`, `$display`) removed—synthesizable hardware compiles cleanly.'
          : '⚠️ Simulation constructs remain in the RTL input! Click all 3 non-synthesizable lines (`initial`, `#10`, `$display`) to strip them.';
        break;
      }
      case 'syn-4': {
        labPassed = pvtCorner.process === 'SS' && pvtCorner.voltage === '0.90' && pvtCorner.temp === '125';
        feedback = labPassed
          ? `🌡️ Worst-Case Setup Corner Verified (${pvtCorner.process}, ${pvtCorner.voltage}V, ${pvtCorner.temp}°C → ${pvtDelayPs} ps)! Characterized .lib guarantees setup speed in worst-case silicon.`
          : '⚠️ Not the slowest Setup corner! Select Slow-Slow (SS), Min Voltage (0.90V), and Hot Temp (125°C) to test worst-case slow switching.';
        break;
      }
      case 'syn-5': {
        const speedOk = currentCellDelay <= 30;
        const areaOk = currentCellArea <= 5.0;
        const leakOk = currentCellLeakage <= 50;
        labPassed = speedOk && areaOk && leakOk;
        feedback = labPassed
          ? `🧱 Optimal Cell Chosen: ${selectedDrive}_${selectedVt} (${currentCellDelay} ps, ${currentCellArea} µm², ${currentCellLeakage} nW leakage)!`
          : `⚠️ Target missed with ${selectedDrive}_${selectedVt} (${currentCellDelay} ps, ${currentCellArea} µm², ${currentCellLeakage} nW). Try INV_X4 with SVT or HVT!`;
        break;
      }
      case 'syn-6': {
        const tableMatched = selectedSlew === 100 && selectedCap === 30;
        const formatMatched = libBinaryChoice === '.db';
        labPassed = tableMatched && formatMatched;
        feedback = labPassed
          ? `📊 Liberty Mastery Verified! At (Slew=100 ps, Cload=30 fF) NLDM delay is ${nldmDelay} ps, and Synopsys tools load compiled .db binaries.`
          : !tableMatched
          ? `⚠️ Set Slew slider to 100 ps and Load Capacitance slider to 30 fF (currently ${selectedSlew} ps, ${selectedCap} fF).`
          : '⚠️ Select `.db` as the compiled Synopsys binary Liberty format!';
        break;
      }
      case 'syn-7': {
        const aligned = Math.abs(pinOffset) < 0.01;
        labPassed = aligned && lefOrderTechFirst;
        feedback = labPassed
          ? '📐 LEF Verification Passed! Pin A snapped cleanly to 0.00 µm Metal 1 grid and `tech.lef` loads before `cells.lef`.'
          : !aligned
          ? '⚠️ Pin A is off-grid! Slide Pin Offset to exactly 0.00 µm.'
          : '⚠️ Confirm the mandatory load order: `tech.lef` must load BEFORE `cells.lef`!';
        break;
      }
      case 'syn-8': {
        const matchOk =
          parasiticMatches.wlm === 'logical' &&
          parasiticMatches.tlup === 'physical' &&
          parasiticMatches.spef === 'postroute';
        const rcOk = wireRcDelayPs <= 60;
        labPassed = matchOk && rcOk;
        feedback = labPassed
          ? `〰️ Parasitic Flow Certified! Files matched cleanly and ${wireLayer} wire RC delay is ${wireRcDelayPs} ps (<= 60 ps budget).`
          : !matchOk
          ? '⚠️ Match all 3 parasitic formats: WLM (.lib) → Logical Synth, .tlup/.captable → Physical Synth, .spef → Post-Route STA.'
          : `⚠️ Wire RC delay (${wireRcDelayPs} ps) exceeds 60 ps! Promote to Metal 2/4 or buffer down fanout.`;
        break;
      }
      case 'syn-9': {
        const periodOk = clockPeriod <= 4.0;
        const uncOk = clockUncertainty >= 0.2;
        const inOk = inputDelay <= 1.5;
        const budgetOk = parseFloat(sdcInternalBudget) >= 2.0;
        labPassed = periodOk && uncOk && inOk && budgetOk;
        feedback = labPassed
          ? `⏱️ SDC Timing Budget Certified! Period ${clockPeriod} ns, Uncertainty ${clockUncertainty} ns, Input Delay ${inputDelay} ns → ${sdcInternalBudget} ns internal combinational window!`
          : '⚠️ Check constraints: Clock Period <= 4.0 ns (250+ MHz), Uncertainty >= 0.20 ns, Input Delay <= 1.5 ns, and Internal Budget >= 2.00 ns.';
        break;
      }
      case 'syn-10': {
        labPassed = upfIsoEnabled && upfLsEnabled;
        feedback = labPassed
          ? '🔋 UPF Power Crossing Secured! Isolation Cell clamps floating sleep nets and Level Shifter translates 0.8V → 1.2V safely.'
          : '⚠️ Enable BOTH Isolation (`set_isolation`) and Level Shifter (`set_level_shifter`) to protect the 0.8V → 1.2V crossing!';
        break;
      }
      case 'syn-11': {
        const pickedBackend = backendAudit.gds && backendAudit.cdl && backendAudit.drc && backendAudit.map;
        const excludedSyn = !backendAudit.lib && !backendAudit.sdc;
        labPassed = pickedBackend && excludedSyn;
        feedback = labPassed
          ? '🗺️ PDK Audit Complete! You separated Backend/Signoff files (.gds, .cdl, .drc, .map) from Synthesis inputs (.lib, .sdc).'
          : '⚠️ Select ONLY the 4 Backend/Signoff files (.gds, .cdl, .drc, .map) and leave .lib/.sdc unchecked.';
        break;
      }
      case 'syn-12': {
        labPassed = tclTargetSet && tclSdcBeforeCompile && mappedComplexCell;
        feedback = labPassed
          ? '⚙️ `run_synth.tcl` & Tech Mapping Verified! `target_library` linked, `.sdc` loaded pre-compile, and logic mapped to compact `AOI21_X1`.'
          : '⚠️ Complete all 3 steps: link `target_library`, load `.sdc` before `compile_ultra`, and map to `AOI21_X1`.';
        break;
      }
      case 'syn-13': {
        const timingOk = parseFloat(staSlackNs) >= 0;
        const exportsOk = handoffExports.netlist && handoffExports.sdf;
        labPassed = timingOk && exportsOk;
        feedback = labPassed
          ? `📦 Synthesis Outputs Verified! Slack = +${staSlackNs} ns (WNS >= 0), with _synth.v and .sdf exported cleanly.`
          : !timingOk
          ? `⚠️ ` + `timing.rpt still shows negative slack (${staSlackNs} ns)! Upsize buffer to BUF_X2 or BUF_X4.`
          : '⚠️ Check both output files (`chip_synth.v` and `chip_synth.sdf`) to complete the deliverable bundle!';
        break;
      }
      case 'syn-14': {
        labPassed = capstoneInputsChecked && scanEnabled && qorReviewed;
        feedback = labPassed
          ? '🏆 SILICON FOUNDRY CAPSTONE CERTIFIED! PDK, File Ecosystem, DFT Scan (.scandef), and Floorplan Handoff (_synth.v + _mapped.sdc + .sdf) approved!'
          : '⚠️ Complete all 3 Capstone Signoff steps below before final certification.';
        break;
      }
      default:
        labPassed = true;
        feedback = 'Challenge verified!';
    }

    const quizScore = quizResults.correctCount;
    const allQuizCorrect = quizResults.allCorrect;
    const passed = labPassed && (quizResults.totalCount === 0 || allQuizCorrect);

    const maxScore = levelData.xpReward || 40;
    const score = passed ? maxScore : Math.round(maxScore * (labPassed ? 0.7 : 0.4));
    const stars = passed ? 3 : labPassed ? 2 : 1;

    const result = {
      passed,
      score,
      stars,
      feedback: !labPassed
        ? feedback
        : !allQuizCorrect
        ? `${feedback} (Also answer all Part C Knowledge Check questions correctly for full 3-star completion!)`
        : feedback,
      designData: {
        levelId: levelData.id,
        labSolved: labPassed,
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
          🔬 Part A: File &amp; PDK Explorer
        </button>
        <button
          type="button"
          className={`syn-tab-btn ${activeTab === 'lab' ? 'syn-tab-btn--active' : ''}`}
          onClick={() => setActiveTab('lab')}
        >
          ⚡ Part B: Interactive Lab
        </button>
        <button
          type="button"
          className={`syn-tab-btn ${activeTab === 'quiz' ? 'syn-tab-btn--active' : ''}`}
          onClick={() => setActiveTab('quiz')}
        >
          🧠 Part C: Knowledge Check ({quizResults.correctCount}/{quizResults.totalCount || 2})
        </button>
      </div>

      {/* ═══════════════════════════════════════════════════════════════════════
          TAB 1: FOUNDRY & FILE EXPLORER (PART A)
         ═══════════════════════════════════════════════════════════════════════ */}
      {activeTab === 'explorer' && (
        <div className="syn-tab-pane">
          <div className="syn-card">
            <div className="syn-card__header">
              <span className="syn-card__icon">🔬</span>
              <div>
                <h3 className="syn-card__title">
                  {levelData.explorerData?.title || 'Foundry File & PDK Explorer'}
                </h3>
                <p className="syn-card__sub">
                  Inspect real foundry files, formats, and synthesis interactions below:
                </p>
              </div>
            </div>

            {/* Beginner Analogy & Pro-Tip Callout */}
            {levelData.conceptExplanation?.beginnerAnalogy && (
              <div className="syn-beginner-callout">
                <div className="syn-beginner-callout__title">
                  <span>💡</span> Everyday Beginner Analogy
                </div>
                <p className="syn-beginner-callout__text">
                  <FormattedText text={levelData.conceptExplanation.beginnerAnalogy} />
                </p>
                {levelData.conceptExplanation.beginnerTip && (
                  <div className="syn-beginner-callout__tip">
                    <span style={{ color: '#f59e0b', fontWeight: 700 }}>✨ Pro-Tip:</span>
                    <span><FormattedText text={levelData.conceptExplanation.beginnerTip} /></span>
                  </div>
                )}
              </div>
            )}

            {/* syn-1: 4-Stage File Ecosystem Stepper */}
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
                      <span className="syn-pipeline-step__num">{idx + 1}</span>
                      <span className="syn-pipeline-step__icon">{stage.icon}</span>
                      <span className="syn-pipeline-step__name">{stage.name.replace(/^\d+\.\s*/, '')}</span>
                    </button>
                  ))}
                </div>
                {levelData.explorerData.stages[activeStageIdx] && (
                  <div className="syn-stage-details">
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', marginBottom: '0.5rem' }}>
                      <span className="badge badge--available">{levelData.explorerData.stages[activeStageIdx].badge}</span>
                      <strong>{levelData.explorerData.stages[activeStageIdx].name}</strong>
                    </div>
                    <p style={{ color: '#cbd5e1', fontSize: '0.88rem', margin: '0 0 0.75rem' }}>
                      {levelData.explorerData.stages[activeStageIdx].description}
                    </p>
                    <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
                      {levelData.explorerData.stages[activeStageIdx].items.map((it, i) => (
                        <span key={i} className="syn-chip">📄 {it}</span>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* syn-2: Interactive PDK Folder Explorer */}
            {levelData.id === 'syn-2' && (
              <div className="syn-file-browser">
                <div className="syn-file-tabs">
                  {levelData.explorerData.folders.map((folder, idx) => (
                    <button
                      key={folder.id}
                      type="button"
                      className={`syn-file-tab ${activePdkFolderIdx === idx ? 'syn-file-tab--active' : ''}`}
                      onClick={() => setActivePdkFolderIdx(idx)}
                    >
                      📁 {folder.path}
                    </button>
                  ))}
                </div>
                {levelData.explorerData.folders[activePdkFolderIdx] && (
                  <div className="syn-stage-details">
                    <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.5rem', marginBottom: '0.5rem' }}>
                      <strong style={{ color: '#38bdf8' }}>
                        {levelData.explorerData.folders[activePdkFolderIdx].path}
                        {levelData.explorerData.folders[activePdkFolderIdx].file}
                      </strong>
                      <span className="syn-chip">
                        Synthesis Reads? {levelData.explorerData.folders[activePdkFolderIdx].usedBySynthesis}
                      </span>
                    </div>
                    <p style={{ color: '#cbd5e1', fontSize: '0.88rem', margin: '0 0 0.5rem' }}>
                      {levelData.explorerData.folders[activePdkFolderIdx].desc}
                    </p>
                    <div style={{ fontSize: '0.8rem', color: '#f59e0b', fontWeight: 700 }}>
                      Primary Stage: {levelData.explorerData.folders[activePdkFolderIdx].stage}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* syn-3: RTL (.v) vs Testbench (_tb.v) vs filelist.f */}
            {levelData.id === 'syn-3' && (
              <div className="syn-file-browser">
                <div className="syn-file-tabs">
                  {levelData.explorerData.files.map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      className={`syn-file-tab ${activeRtlTab === f.id ? 'syn-file-tab--active' : ''}`}
                      onClick={() => setActiveRtlTab(f.id)}
                    >
                      📄 {f.name}
                    </button>
                  ))}
                </div>
                {(() => {
                  const fileObj = levelData.explorerData.files.find((f) => f.id === activeRtlTab) || levelData.explorerData.files[0];
                  return (
                    <div className="syn-stage-details">
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.5rem' }}>
                        <strong>{fileObj.name}</strong>
                        <span className="syn-chip" style={{ color: fileObj.accepted ? '#10b981' : '#f43f5e' }}>
                          {fileObj.badge}
                        </span>
                      </div>
                      <pre className="syn-code-preview">{fileObj.code}</pre>
                      <p style={{ color: '#cbd5e1', fontSize: '0.85rem', margin: 0 }}>{fileObj.note}</p>
                    </div>
                  );
                })()}
              </div>
            )}

            {/* syn-4: SPICE & PVT Corner Explorer */}
            {levelData.id === 'syn-4' && (
              <div>
                <pre className="syn-code-preview">{levelData.explorerData.spiceSnippet}</pre>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: '0.75rem', marginTop: '0.75rem' }}>
                  <div className="syn-stat-box">
                    <span className="syn-stat-box__lbl">Process Corner</span>
                    <div style={{ display: 'flex', gap: '0.35rem', marginTop: '0.25rem' }}>
                      {['SS', 'TT', 'FF'].map((p) => (
                        <button
                          key={p}
                          type="button"
                          className={`btn btn--sm ${pvtCorner.process === p ? 'btn--primary' : 'btn--secondary'}`}
                          onClick={() => setPvtCorner((prev) => ({ ...prev, process: p }))}
                        >
                          {p}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div className="syn-stat-box">
                    <span className="syn-stat-box__lbl">Supply Voltage</span>
                    <div style={{ display: 'flex', gap: '0.35rem', marginTop: '0.25rem' }}>
                      {['0.90', '1.08', '1.20'].map((v) => (
                        <button
                          key={v}
                          type="button"
                          className={`btn btn--sm ${pvtCorner.voltage === v ? 'btn--primary' : 'btn--secondary'}`}
                          onClick={() => setPvtCorner((prev) => ({ ...prev, voltage: v }))}
                        >
                          {v}V
                        </button>
                      ))}
                    </div>
                  </div>
                  <div className="syn-stat-box">
                    <span className="syn-stat-box__lbl">Temperature</span>
                    <div style={{ display: 'flex', gap: '0.35rem', marginTop: '0.25rem' }}>
                      {['-40', '25', '125'].map((t) => (
                        <button
                          key={t}
                          type="button"
                          className={`btn btn--sm ${pvtCorner.temp === t ? 'btn--primary' : 'btn--secondary'}`}
                          onClick={() => setPvtCorner((prev) => ({ ...prev, temp: t }))}
                        >
                          {t}°C
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
                <div className="syn-stat-grid">
                  <div className="syn-stat-box">
                    <span className="syn-stat-box__lbl">Generated Liberty Filename</span>
                    <span className="syn-stat-box__val" style={{ fontSize: '0.95rem', color: '#38bdf8', fontFamily: 'monospace' }}>
                      sc_{pvtCorner.process.toLowerCase()}_{pvtCorner.voltage}v_{pvtCorner.temp}c.lib
                    </span>
                  </div>
                  <div className="syn-stat-box">
                    <span className="syn-stat-box__lbl">SPICE-Characterized Gate Delay</span>
                    <span className="syn-stat-box__val" style={{ color: '#fbbf24' }}>{pvtDelayPs} ps</span>
                  </div>
                </div>
              </div>
            )}

            {/* syn-5: 5 Views of One Standard Cell */}
            {levelData.id === 'syn-5' && (
              <div className="syn-file-browser">
                <div className="syn-file-tabs">
                  {levelData.explorerData.views.map((v) => (
                    <button
                      key={v.id}
                      type="button"
                      className={`syn-file-tab ${activeCellViewId === v.id ? 'syn-file-tab--active' : ''}`}
                      onClick={() => setActiveCellViewId(v.id)}
                    >
                      {v.ext}
                    </button>
                  ))}
                </div>
                {(() => {
                  const viewObj = levelData.explorerData.views.find((v) => v.id === activeCellViewId) || levelData.explorerData.views[0];
                  return (
                    <div className="syn-stage-details">
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.5rem' }}>
                        <strong style={{ color: '#38bdf8' }}>{viewObj.ext}</strong>
                        <span className="syn-chip">Used by: {viewObj.consumer}</span>
                      </div>
                      <pre className="syn-code-preview">{viewObj.snippet}</pre>
                      <p style={{ color: '#cbd5e1', fontSize: '0.85rem', margin: 0 }}>{viewObj.role}</p>
                    </div>
                  );
                })()}
              </div>
            )}

            {/* syn-6: Liberty (.lib) Syntax + Live 2D NLDM Table */}
            {levelData.id === 'syn-6' && (
              <div>
                <pre className="syn-code-preview">{levelData.explorerData.libSnippet}</pre>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem', marginTop: '0.75rem' }}>
                  <div>
                    <label style={{ fontSize: '0.84rem', color: '#cbd5e1', display: 'block' }}>
                      index_1 Input Slew: <strong style={{ color: '#38bdf8' }}>{selectedSlew} ps</strong>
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
                    <label style={{ fontSize: '0.84rem', color: '#cbd5e1', display: 'block' }}>
                      index_2 Load Cap (Cload): <strong style={{ color: '#38bdf8' }}>{selectedCap} fF</strong>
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
                    <span className="syn-stat-box__lbl">Interpolated Propagation Delay</span>
                    <span className="syn-stat-box__val" style={{ color: '#38bdf8' }}>{nldmDelay} ps</span>
                  </div>
                  <div className="syn-stat-box">
                    <span className="syn-stat-box__lbl">Binary Synopsys Equivalent</span>
                    <span className="syn-stat-box__val" style={{ color: '#a78bfa', fontSize: '1rem' }}>.lib → compiled .db</span>
                  </div>
                </div>
              </div>
            )}

            {/* syn-7: Tech LEF vs Cell LEF */}
            {levelData.id === 'syn-7' && (
              <div className="syn-file-browser">
                <div className="syn-file-tabs">
                  <button
                    type="button"
                    className={`syn-file-tab ${activeLefTab === 'tech' ? 'syn-file-tab--active' : ''}`}
                    onClick={() => setActiveLefTab('tech')}
                  >
                    1. tech.lef (Load First — PDK Metal Stack)
                  </button>
                  <button
                    type="button"
                    className={`syn-file-tab ${activeLefTab === 'cell' ? 'syn-file-tab--active' : ''}`}
                    onClick={() => setActiveLefTab('cell')}
                  >
                    2. cells.lef (Load Second — Gate Macros)
                  </button>
                </div>
                <div className="syn-stage-details">
                  <pre className="syn-code-preview">
                    {activeLefTab === 'tech' ? levelData.explorerData.techLef : levelData.explorerData.cellLef}
                  </pre>
                  <p style={{ color: '#cbd5e1', fontSize: '0.85rem', margin: 0 }}>
                    {activeLefTab === 'tech'
                      ? 'Tech LEF defines manufacturing layer rules (`PITCH`, `WIDTH`, `DIRECTION`) and placement `SITE` rows.'
                      : 'Cell LEF gives each gate a black-box boundary (`SIZE`), `PIN` access shapes, and internal routing keep-outs (`OBS`).'}
                  </p>
                </div>
              </div>
            )}

            {/* syn-8: Parasitic Progression Viewer */}
            {levelData.id === 'syn-8' && (
              <div className="syn-file-browser">
                <div className="syn-file-tabs">
                  {levelData.explorerData.files.map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      className={`syn-file-tab ${activeParasiticTab === f.id ? 'syn-file-tab--active' : ''}`}
                      onClick={() => setActiveParasiticTab(f.id)}
                    >
                      {f.name}
                    </button>
                  ))}
                </div>
                {(() => {
                  const pObj = levelData.explorerData.files.find((f) => f.id === activeParasiticTab) || levelData.explorerData.files[0];
                  return (
                    <div className="syn-stage-details">
                      <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.4rem', marginBottom: '0.5rem' }}>
                        <strong style={{ color: '#38bdf8' }}>{pObj.stage}</strong>
                        <span className="syn-chip">Accuracy: {pObj.accuracy}</span>
                      </div>
                      <pre className="syn-code-preview">{pObj.snippet}</pre>
                    </div>
                  );
                })()}
              </div>
            )}

            {/* syn-9: Live SDC Script Builder */}
            {levelData.id === 'syn-9' && (
              <div>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '0.75rem' }}>
                  <div>
                    <label style={{ fontSize: '0.82rem', color: '#cbd5e1' }}>Clock Period: {clockPeriod} ns</label>
                    <input
                      type="range"
                      min="2.0"
                      max="6.0"
                      step="0.2"
                      value={clockPeriod}
                      onChange={(e) => setClockPeriod(Number(e.target.value))}
                      style={{ width: '100%', accentColor: '#38bdf8' }}
                    />
                  </div>
                  <div>
                    <label style={{ fontSize: '0.82rem', color: '#cbd5e1' }}>Uncertainty: {clockUncertainty} ns</label>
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
                  <div>
                    <label style={{ fontSize: '0.82rem', color: '#cbd5e1' }}>Input Delay: {inputDelay} ns</label>
                    <input
                      type="range"
                      min="0.5"
                      max="3.0"
                      step="0.1"
                      value={inputDelay}
                      onChange={(e) => setInputDelay(Number(e.target.value))}
                      style={{ width: '100%', accentColor: '#38bdf8' }}
                    />
                  </div>
                </div>
                <pre className="syn-code-preview">
{`# Generated design.sdc
create_clock -name sys_clk -period ${clockPeriod.toFixed(2)} [get_ports clk]
set_clock_uncertainty ${clockUncertainty.toFixed(2)} [get_clocks sys_clk]
set_input_delay  -clock sys_clk ${inputDelay.toFixed(2)} [all_inputs]
set_output_delay -clock sys_clk ${outputDelay.toFixed(2)} [all_outputs]
set_max_transition 0.25 [current_design]`}
                </pre>
              </div>
            )}

            {/* syn-10: UPF Viewer */}
            {levelData.id === 'syn-10' && (
              <div>
                <pre className="syn-code-preview">{levelData.explorerData.upfSnippet}</pre>
                <div className="syn-stat-grid">
                  <div className="syn-stat-box">
                    <span className="syn-stat-box__lbl">Isolation Cell (`ISO`)</span>
                    <span style={{ fontSize: '0.82rem', color: '#cbd5e1' }}>Clamps sleeping domain outputs to `0` or `1` so `X` never corrupts Always-On logic.</span>
                  </div>
                  <div className="syn-stat-box">
                    <span className="syn-stat-box__lbl">Level Shifter (`LS`)</span>
                    <span style={{ fontSize: '0.82rem', color: '#cbd5e1' }}>Translates `0.8V` signals cleanly to `1.2V` across multi-voltage boundaries.</span>
                  </div>
                </div>
              </div>
            )}

            {/* syn-11: Backend PDK File Matrix */}
            {levelData.id === 'syn-11' && (
              <div className="syn-file-browser">
                <div className="syn-file-tabs">
                  {levelData.explorerData.files.map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      className={`syn-file-tab ${activeBackendTab === f.id ? 'syn-file-tab--active' : ''}`}
                      onClick={() => setActiveBackendTab(f.id)}
                    >
                      {f.ext}
                    </button>
                  ))}
                </div>
                {(() => {
                  const bObj = levelData.explorerData.files.find((f) => f.id === activeBackendTab) || levelData.explorerData.files[0];
                  return (
                    <div className="syn-stage-details">
                      <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.4rem', marginBottom: '0.5rem' }}>
                        <strong style={{ color: '#fbbf24' }}>{bObj.format} · Consumer: {bObj.consumer}</strong>
                        <span className="syn-chip" style={{ color: '#f87171' }}>Synthesis? {bObj.synthesisUses}</span>
                      </div>
                      <pre className="syn-code-preview">{bObj.snippet}</pre>
                    </div>
                  );
                })()}
              </div>
            )}

            {/* syn-12: Tcl Run Script Stepper */}
            {levelData.id === 'syn-12' && (
              <div className="syn-pipeline-view">
                <div className="syn-pipeline-stepper">
                  {levelData.explorerData.steps.map((s, idx) => (
                    <button
                      key={idx}
                      type="button"
                      className={`syn-pipeline-step ${activeTclIdx === idx ? 'syn-pipeline-step--active' : ''}`}
                      onClick={() => setActiveTclIdx(idx)}
                    >
                      <span className="syn-pipeline-step__num">{idx + 1}</span>
                      <span className="syn-pipeline-step__name">{s.phase.replace(/^\d+\.\s*/, '')}</span>
                    </button>
                  ))}
                </div>
                {levelData.explorerData.steps[activeTclIdx] && (
                  <div className="syn-stage-details">
                    <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.4rem' }}>
                      <strong style={{ color: '#38bdf8' }}>{levelData.explorerData.steps[activeTclIdx].phase}</strong>
                      <span className="syn-chip">Files: {levelData.explorerData.steps[activeTclIdx].filesLoaded}</span>
                    </div>
                    <pre className="syn-code-preview">{levelData.explorerData.steps[activeTclIdx].cmd}</pre>
                    <p style={{ color: '#cbd5e1', fontSize: '0.85rem', margin: 0 }}>{levelData.explorerData.steps[activeTclIdx].effect}</p>
                  </div>
                )}
              </div>
            )}

            {/* syn-13: Output Bundle Inspector */}
            {levelData.id === 'syn-13' && (
              <div className="syn-file-browser">
                <div className="syn-file-tabs">
                  {levelData.explorerData.outputs.map((out) => (
                    <button
                      key={out.id}
                      type="button"
                      className={`syn-file-tab ${activeOutputTab === out.id ? 'syn-file-tab--active' : ''}`}
                      onClick={() => setActiveOutputTab(out.id)}
                    >
                      📦 {out.file}
                    </button>
                  ))}
                </div>
                {(() => {
                  const oObj = levelData.explorerData.outputs.find((o) => o.id === activeOutputTab) || levelData.explorerData.outputs[0];
                  return (
                    <div className="syn-stage-details">
                      <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', marginBottom: '0.5rem' }}>
                        <strong style={{ color: '#34d399' }}>{oObj.file}</strong>
                        <span className="syn-chip">Read By: {oObj.consumer}</span>
                      </div>
                      <pre className="syn-code-preview">{oObj.snippet}</pre>
                      <p style={{ color: '#cbd5e1', fontSize: '0.85rem', margin: 0 }}>{oObj.desc}</p>
                    </div>
                  );
                })()}
              </div>
            )}

            {/* syn-14: Capstone Master File Reference Matrix */}
            {levelData.id === 'syn-14' && (
              <div className="syn-vault-grid">
                {levelData.explorerData.categories.map((cat, idx) => (
                  <div key={idx} className="syn-vault-item" style={{ borderTop: `3px solid ${cat.color}` }}>
                    <strong style={{ color: cat.color, display: 'block', marginBottom: '0.5rem' }}>{cat.name}</strong>
                    <ul style={{ margin: 0, paddingLeft: '1.1rem', fontSize: '0.82rem', color: '#cbd5e1', lineHeight: 1.6 }}>
                      {cat.files.map((f, i) => (
                        <li key={i}>{f}</li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>
            )}

            <div style={{ marginTop: '1.25rem', textAlign: 'right' }}>
              <button type="button" className="btn btn--primary" onClick={() => setActiveTab('lab')}>
                Proceed to Part B: Interactive Lab →
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ═══════════════════════════════════════════════════════════════════════
          TAB 2: INTERACTIVE LAB CHALLENGE (PART B)
         ═══════════════════════════════════════════════════════════════════════ */}
      {activeTab === 'lab' && (
        <div className="syn-tab-pane">
          <div className="syn-card">
            <div className="syn-card__header">
              <span className="syn-card__icon">⚡</span>
              <div>
                <h3 className="syn-card__title">Hands-On Foundry Mission</h3>
                <p className="syn-card__sub"><FormattedText text={levelData.labData?.instructions} /></p>
              </div>
            </div>

            <div className="syn-lab-objective">
              <strong>🎯 Target Goal:</strong> <FormattedText text={levelData.labData?.targetGoal} />
            </div>

            {/* Technical SVG Figure */}
            <SynthesisDiagram
              levelId={levelData.id}
              state={{
                pipelineInputs,
                removedTbLines,
                pvtCorner,
                selectedDrive,
                selectedVt,
                selectedSlew,
                selectedCap,
                pinOffset,
                lefOrderTechFirst,
                wireLayer,
                wireFanout,
                clockPeriod,
                clockUncertainty,
                inputDelay,
                outputDelay,
                upfIsoEnabled,
                upfLsEnabled,
                mappedComplexCell,
                bufferSize,
                scanEnabled,
                qorReviewed,
                capstoneInputsChecked,
              }}
            />

            {/* syn-1 Lab */}
            {levelData.id === 'syn-1' && (
              <div className="syn-lab-content">
                <p style={{ fontSize: '0.88rem', color: '#cbd5e1', marginBottom: '0.75rem' }}>
                  Check ONLY the 3 mandatory files required as inputs to logic synthesis:
                </p>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                  {[
                    { key: 'rtl', label: 'Synthesizable RTL (.v / .sv)', desc: 'Hardware behavior description' },
                    { key: 'lib', label: 'Liberty Standard-Cell Library (.lib / .db)', desc: 'Foundry timing & power tables' },
                    { key: 'sdc', label: 'Synopsys Design Constraints (.sdc)', desc: 'Target clock period & I/O budgets' },
                    { key: 'tb', label: 'Simulation Testbench (_tb.v)', desc: 'Stimulus waveform & $display logs' },
                    { key: 'gds', label: 'Final Photolithography Layout (.gds)', desc: 'Binary polygon mask file' },
                  ].map((item) => (
                    <label key={item.key} className="syn-check-label">
                      <input
                        type="checkbox"
                        checked={pipelineInputs[item.key]}
                        onChange={(e) => setPipelineInputs((p) => ({ ...p, [item.key]: e.target.checked }))}
                      />
                      <span><strong>{item.label}:</strong> {item.desc}</span>
                    </label>
                  ))}
                </div>
              </div>
            )}

            {/* syn-2 Lab */}
            {levelData.id === 'syn-2' && (
              <div className="syn-lab-content">
                <p style={{ fontSize: '0.88rem', color: '#cbd5e1', marginBottom: '0.75rem' }}>
                  Assign each PDK artifact to the stage that directly reads it:
                </p>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.6rem' }}>
                  {[
                    { id: 'lib', name: 'Liberty Timing Library (.lib)' },
                    { id: 'tech_lef', name: 'Technology LEF (tech.lef)' },
                    { id: 'spice', name: 'SPICE Device Models (.sp / .mod)' },
                    { id: 'drc', name: 'DRC Ruledecks (.drc / SVRF)' },
                    { id: 'map', name: 'GDS Layer Map (.map)' },
                  ].map((item) => (
                    <div key={item.id} className="syn-match-row">
                      <strong style={{ color: '#f8fafc', fontSize: '0.88rem' }}>{item.name}</strong>
                      <select
                        className="syn-select"
                        value={pdkAssigned[item.id] || ''}
                        onChange={(e) => setPdkAssigned((prev) => ({ ...prev, [item.id]: e.target.value }))}
                      >
                        <option value="">-- Choose Stage --</option>
                        <option value="synthesis">Logic Synthesis &amp; STA</option>
                        <option value="physical_syn">Physical Synthesis &amp; Place-and-Route</option>
                        <option value="char">Cell Library Characterization (Builds .lib)</option>
                        <option value="signoff">Tapeout / Physical Signoff Only</option>
                      </select>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* syn-3 Lab */}
            {levelData.id === 'syn-3' && (
              <div className="syn-lab-content">
                <p style={{ fontSize: '0.88rem', color: '#cbd5e1', marginBottom: '0.75rem' }}>
                  <FormattedText text="Click to strip out the 3 non-synthesizable simulation constructs from `design_input.v`:" />
                </p>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.45rem', fontFamily: 'monospace', fontSize: '0.85rem' }}>
                  <div className="syn-code-line syn-code-line--hw">✓ input wire clk, rst_n, a, b; (Synthesizable Hardware)</div>
                  <div className="syn-code-line syn-code-line--hw">✓ always @(posedge clk) q &lt;= a &amp; b; (Synthesizable Flip-Flop)</div>
                  {[
                    { key: 'initial', text: 'initial begin clk = 0; end // Simulation initialization' },
                    { key: 'delay', text: '#10 a = 1\'b1; // Explicit time delay' },
                    { key: 'display', text: '$display("Simulation output y=%b", q); // Console print' },
                  ].map((line) => (
                    <button
                      key={line.key}
                      type="button"
                      className={`syn-code-toggle ${removedTbLines[line.key] ? 'syn-code-toggle--removed' : ''}`}
                      onClick={() => setRemovedTbLines((p) => ({ ...p, [line.key]: !p[line.key] }))}
                    >
                      {removedTbLines[line.key] ? `✓ Stripped: // ${line.text}` : `⚠️ Click to Strip: ${line.text}`}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* syn-4 Lab */}
            {levelData.id === 'syn-4' && (
              <div className="syn-lab-content">
                <p style={{ fontSize: '0.88rem', color: '#cbd5e1', marginBottom: '0.75rem' }}>
                  <FormattedText text="Select the worst-case Setup Timing Corner (slowest transistor switching) to generate your signoff `.lib`:" />
                </p>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: '0.75rem' }}>
                  <div>
                    <span className="syn-stat-box__lbl">Process:</span>
                    <div style={{ display: 'flex', gap: '0.4rem', marginTop: '0.35rem' }}>
                      {['SS', 'TT', 'FF'].map((p) => (
                        <button key={p} type="button" className={`btn btn--sm ${pvtCorner.process === p ? 'btn--primary' : 'btn--secondary'}`} onClick={() => setPvtCorner((c) => ({ ...c, process: p }))}>{p}</button>
                      ))}
                    </div>
                  </div>
                  <div>
                    <span className="syn-stat-box__lbl">Voltage:</span>
                    <div style={{ display: 'flex', gap: '0.4rem', marginTop: '0.35rem' }}>
                      {['0.90', '1.08', '1.20'].map((v) => (
                        <button key={v} type="button" className={`btn btn--sm ${pvtCorner.voltage === v ? 'btn--primary' : 'btn--secondary'}`} onClick={() => setPvtCorner((c) => ({ ...c, voltage: v }))}>{v}V</button>
                      ))}
                    </div>
                  </div>
                  <div>
                    <span className="syn-stat-box__lbl">Temperature:</span>
                    <div style={{ display: 'flex', gap: '0.4rem', marginTop: '0.35rem' }}>
                      {['-40', '25', '125'].map((t) => (
                        <button key={t} type="button" className={`btn btn--sm ${pvtCorner.temp === t ? 'btn--primary' : 'btn--secondary'}`} onClick={() => setPvtCorner((c) => ({ ...c, temp: t }))}>{t}°C</button>
                      ))}
                    </div>
                  </div>
                </div>
                <div className="syn-stat-box" style={{ marginTop: '0.85rem' }}>
                  <span>Corner Result: <strong>{pvtCorner.process} / {pvtCorner.voltage}V / {pvtCorner.temp}°C</strong> → Gate Delay = <strong>{pvtDelayPs} ps</strong></span>
                </div>
              </div>
            )}

            {/* syn-5 Lab */}
            {levelData.id === 'syn-5' && (
              <div className="syn-lab-content">
                <p style={{ fontSize: '0.88rem', color: '#cbd5e1', marginBottom: '0.75rem' }}>
                  Choose Drive Strength &amp; Vt Flavor: Target <strong>Delay &lt;= 30 ps</strong>, <strong>Area &lt;= 5.0 µm²</strong>, and <strong>Leakage &lt;= 50 nW</strong>.
                </p>
                <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap', marginBottom: '0.75rem' }}>
                  {['INV_X1', 'INV_X2', 'INV_X4', 'INV_X8'].map((d) => (
                    <button key={d} type="button" className={`btn btn--sm ${selectedDrive === d ? 'btn--primary' : 'btn--secondary'}`} onClick={() => setSelectedDrive(d)}>
                      {d} ({cellDriveMetrics[d].area} µm²)
                    </button>
                  ))}
                </div>
                <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap', marginBottom: '0.85rem' }}>
                  {['LVT', 'SVT', 'HVT'].map((vt) => (
                    <button key={vt} type="button" className={`btn btn--sm ${selectedVt === vt ? 'btn--primary' : 'btn--secondary'}`} onClick={() => setSelectedVt(vt)}>
                      {vt} ({vtMetrics[vt].leakageNw} nW)
                    </button>
                  ))}
                </div>
                <div className="syn-stat-grid">
                  <div className="syn-stat-box">
                    <span className="syn-stat-box__lbl">Cell Delay</span>
                    <span className="syn-stat-box__val" style={{ color: currentCellDelay <= 30 ? '#10b981' : '#f59e0b' }}>{currentCellDelay} ps (&lt;= 30)</span>
                  </div>
                  <div className="syn-stat-box">
                    <span className="syn-stat-box__lbl">Cell Area</span>
                    <span className="syn-stat-box__val" style={{ color: currentCellArea <= 5.0 ? '#10b981' : '#f43f5e' }}>{currentCellArea} µm² (&lt;= 5.0)</span>
                  </div>
                  <div className="syn-stat-box">
                    <span className="syn-stat-box__lbl">Leakage Power</span>
                    <span className="syn-stat-box__val" style={{ color: currentCellLeakage <= 50 ? '#10b981' : '#f43f5e' }}>{currentCellLeakage} nW (&lt;= 50)</span>
                  </div>
                </div>
              </div>
            )}

            {/* syn-6 Lab */}
            {levelData.id === 'syn-6' && (
              <div className="syn-lab-content">
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem', marginBottom: '0.85rem' }}>
                  <div>
                    <label style={{ fontSize: '0.84rem', color: '#cbd5e1' }}>Set Input Slew to 100 ps: <strong>{selectedSlew} ps</strong></label>
                    <input type="range" min="20" max="200" step="10" value={selectedSlew} onChange={(e) => setSelectedSlew(Number(e.target.value))} style={{ width: '100%', accentColor: '#38bdf8' }} />
                  </div>
                  <div>
                    <label style={{ fontSize: '0.84rem', color: '#cbd5e1' }}>Set Load Cap to 30 fF: <strong>{selectedCap} fF</strong></label>
                    <input type="range" min="5" max="60" step="5" value={selectedCap} onChange={(e) => setSelectedCap(Number(e.target.value))} style={{ width: '100%', accentColor: '#38bdf8' }} />
                  </div>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', flexWrap: 'wrap' }}>
                  <span style={{ fontSize: '0.86rem', color: '#cbd5e1' }}>Which binary format does Synopsys Design Compiler load?</span>
                  {['.lib', '.db', '.gds'].map((fmt) => (
                    <button key={fmt} type="button" className={`btn btn--sm ${libBinaryChoice === fmt ? 'btn--primary' : 'btn--secondary'}`} onClick={() => setLibBinaryChoice(fmt)}>{fmt}</button>
                  ))}
                </div>
              </div>
            )}

            {/* syn-7 Lab */}
            {levelData.id === 'syn-7' && (
              <div className="syn-lab-content">
                <p style={{ fontSize: '0.88rem', color: '#cbd5e1' }}>
                  1. Snap Pin A onto the legal Metal 1 grid track (<strong>0.00 µm</strong>): currently <strong>{pinOffset.toFixed(2)} µm</strong>
                </p>
                <input
                  type="range"
                  min="-0.10"
                  max="0.10"
                  step="0.01"
                  value={pinOffset}
                  onChange={(e) => setPinOffset(Number(e.target.value))}
                  style={{ width: '100%', accentColor: '#10b981', margin: '0.5rem 0 0.85rem' }}
                />
                <label className="syn-check-label">
                  <input type="checkbox" checked={lefOrderTechFirst} onChange={(e) => setLefOrderTechFirst(e.target.checked)} />
                  <span><FormattedText text="**2. Confirm Load Order:** Load `tech.lef` FIRST (defines metal layers) before `cells.lef`." /></span>
                </label>
              </div>
            )}

            {/* syn-8 Lab */}
            {levelData.id === 'syn-8' && (
              <div className="syn-lab-content">
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', marginBottom: '1rem' }}>
                  {[
                    { id: 'wlm', label: 'Wireload Model (inside .lib)' },
                    { id: 'tlup', label: 'TLUPlus (.tlup) / CapTable (from .itf)' },
                    { id: 'spef', label: 'SPEF (.spef)' },
                  ].map((item) => (
                    <div key={item.id} className="syn-match-row">
                      <strong style={{ fontSize: '0.86rem', color: '#f8fafc' }}>{item.label}</strong>
                      <select
                        className="syn-select"
                        value={parasiticMatches[item.id]}
                        onChange={(e) => setParasiticMatches((p) => ({ ...p, [item.id]: e.target.value }))}
                      >
                        <option value="">-- Select Stage --</option>
                        <option value="logical">Early Logical Synthesis (Fanout Estimate)</option>
                        <option value="physical">Physical Synthesis &amp; Place-and-Route (3D Metal RC)</option>
                        <option value="postroute">Post-Route Signoff STA (Extracted Real RC)</option>
                      </select>
                    </div>
                  ))}
                </div>
                <div style={{ display: 'flex', gap: '1rem', alignItems: 'center', flexWrap: 'wrap' }}>
                  <div>
                    <span style={{ fontSize: '0.82rem', color: '#cbd5e1', marginRight: '0.5rem' }}>Metal Layer:</span>
                    {['M1', 'M2', 'M4'].map((m) => (
                      <button key={m} type="button" className={`btn btn--sm ${wireLayer === m ? 'btn--primary' : 'btn--secondary'}`} onClick={() => setWireLayer(m)} style={{ marginRight: '0.35rem' }}>{m}</button>
                    ))}
                  </div>
                  <div style={{ flex: 1, minWidth: '180px' }}>
                    <label style={{ fontSize: '0.82rem', color: '#cbd5e1' }}>Net Fanout ({wireFanout}) → Wire RC: <strong>{wireRcDelayPs} ps</strong> (Target &lt;= 60 ps)</label>
                    <input type="range" min="1" max="10" value={wireFanout} onChange={(e) => setWireFanout(Number(e.target.value))} style={{ width: '100%', accentColor: '#38bdf8' }} />
                  </div>
                </div>
              </div>
            )}

            {/* syn-9 Lab */}
            {levelData.id === 'syn-9' && (
              <div className="syn-lab-content">
                <p style={{ fontSize: '0.86rem', color: '#cbd5e1', marginBottom: '0.75rem' }}>
                  <FormattedText text="Tune `.sdc` constraints: Target **Period <= 4.0 ns**, **Uncertainty >= 0.20 ns**, **Input Delay <= 1.5 ns**, and keep **Internal Logic Budget >= 2.00 ns**." />
                </p>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: '0.75rem' }}>
                  <div>
                    <label style={{ fontSize: '0.82rem', color: '#cbd5e1' }}>Period: {clockPeriod} ns</label>
                    <input type="range" min="2.0" max="5.0" step="0.1" value={clockPeriod} onChange={(e) => setClockPeriod(Number(e.target.value))} style={{ width: '100%', accentColor: '#38bdf8' }} />
                  </div>
                  <div>
                    <label style={{ fontSize: '0.82rem', color: '#cbd5e1' }}>Uncertainty: {clockUncertainty} ns</label>
                    <input type="range" min="0.05" max="0.4" step="0.05" value={clockUncertainty} onChange={(e) => setClockUncertainty(Number(e.target.value))} style={{ width: '100%', accentColor: '#38bdf8' }} />
                  </div>
                  <div>
                    <label style={{ fontSize: '0.82rem', color: '#cbd5e1' }}>Input Delay: {inputDelay} ns</label>
                    <input type="range" min="0.5" max="2.5" step="0.1" value={inputDelay} onChange={(e) => setInputDelay(Number(e.target.value))} style={{ width: '100%', accentColor: '#38bdf8' }} />
                  </div>
                </div>
                <div className="syn-stat-box" style={{ marginTop: '0.85rem' }}>
                  <span>Internal Combinational Logic Window:</span>
                  <strong style={{ color: parseFloat(sdcInternalBudget) >= 2.0 ? '#10b981' : '#f59e0b', fontSize: '1.15rem' }}>
                    {sdcInternalBudget} ns (Target &gt;= 2.00 ns)
                  </strong>
                </div>
              </div>
            )}

            {/* syn-10 Lab */}
            {levelData.id === 'syn-10' && (
              <div className="syn-lab-content">
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.6rem' }}>
                  <label className="syn-check-label">
                    <input type="checkbox" checked={upfIsoEnabled} onChange={(e) => setUpfIsoEnabled(e.target.checked)} />
                    <span><FormattedText text="**`set_isolation iso_core`:** Insert Isolation Cell to clamp PD_CORE outputs to `0` during sleep." /></span>
                  </label>
                  <label className="syn-check-label">
                    <input type="checkbox" checked={upfLsEnabled} onChange={(e) => setUpfLsEnabled(e.target.checked)} />
                    <span><FormattedText text="**`set_level_shifter ls_core`:** Insert Level Shifter to translate 0.8V signals cleanly up to 1.2V." /></span>
                  </label>
                </div>
              </div>
            )}

            {/* syn-11 Lab */}
            {levelData.id === 'syn-11' && (
              <div className="syn-lab-content">
                <p style={{ fontSize: '0.88rem', color: '#cbd5e1', marginBottom: '0.75rem' }}>
                  Check ONLY the 4 Backend / Physical Signoff files (do NOT select Synthesis files!):
                </p>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '0.5rem' }}>
                  {[
                    { key: 'gds', label: 'GDSII / OASIS (.gds / .oas)' },
                    { key: 'cdl', label: 'CDL Transistor Netlist (.cdl)' },
                    { key: 'drc', label: 'DRC / LVS Ruledeck (.drc / .lvs)' },
                    { key: 'map', label: 'GDS Layer Map (.map)' },
                    { key: 'lib', label: 'Liberty Timing (.lib)' },
                    { key: 'sdc', label: 'Timing Constraints (.sdc)' },
                  ].map((item) => (
                    <label key={item.key} className="syn-check-label">
                      <input
                        type="checkbox"
                        checked={backendAudit[item.key]}
                        onChange={(e) => setBackendAudit((p) => ({ ...p, [item.key]: e.target.checked }))}
                      />
                      <span>{item.label}</span>
                    </label>
                  ))}
                </div>
              </div>
            )}

            {/* syn-12 Lab */}
            {levelData.id === 'syn-12' && (
              <div className="syn-lab-content">
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.55rem', marginBottom: '0.85rem' }}>
                  <label className="syn-check-label">
                    <input type="checkbox" checked={tclTargetSet} onChange={(e) => setTclTargetSet(e.target.checked)} />
                    <span><FormattedText text='**`set target_library "sc_hd_ss.db"`:** Point synthesis to the standard-cell `.db` library.' /></span>
                  </label>
                  <label className="syn-check-label">
                    <input type="checkbox" checked={tclSdcBeforeCompile} onChange={(e) => setTclSdcBeforeCompile(e.target.checked)} />
                    <span><FormattedText text="**`read_sdc` before `compile_ultra`:** Load timing constraints before optimization." /></span>
                  </label>
                </div>
                <button
                  type="button"
                  className="btn btn--primary btn--sm"
                  onClick={() => setMappedComplexCell(true)}
                  disabled={mappedComplexCell}
                >
                  {mappedComplexCell ? '✓ Mapped Logic to Integrated AOI21_X1' : '⚡ Run Technology Mapping → AOI21_X1'}
                </button>
              </div>
            )}

            {/* syn-13 Lab */}
            {levelData.id === 'syn-13' && (
              <div className="syn-lab-content">
                <p style={{ fontSize: '0.86rem', color: '#cbd5e1', marginBottom: '0.6rem' }}>
                  <FormattedText text="1. Fix critical path violation in `timing.rpt` (`BUF_X1` gives `-0.05 ns` slack). Upsize buffer to achieve `Slack >= 0.00 ns`:" />
                </p>
                <div style={{ display: 'flex', gap: '0.5rem', marginBottom: '0.85rem' }}>
                  {['BUF_X1', 'BUF_X2', 'BUF_X4'].map((b) => (
                    <button key={b} type="button" className={`btn btn--sm ${bufferSize === b ? 'btn--primary' : 'btn--secondary'}`} onClick={() => setBufferSize(b)}>{b}</button>
                  ))}
                  <span className="syn-chip" style={{ alignSelf: 'center', color: parseFloat(staSlackNs) >= 0 ? '#10b981' : '#f43f5e' }}>
                    Slack: {parseFloat(staSlackNs) >= 0 ? `+${staSlackNs} ns` : `${staSlackNs} ns`}
                  </span>
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                  <label className="syn-check-label">
                    <input type="checkbox" checked={handoffExports.netlist} onChange={(e) => setHandoffExports((p) => ({ ...p, netlist: e.target.checked }))} />
                    <span><FormattedText text="**Export `chip_synth.v`:** Structural gate-level netlist for Floorplanning." /></span>
                  </label>
                  <label className="syn-check-label">
                    <input type="checkbox" checked={handoffExports.sdf} onChange={(e) => setHandoffExports((p) => ({ ...p, sdf: e.target.checked }))} />
                    <span><FormattedText text="**Export `chip_synth.sdf`:** Cell/wire delay annotations for Gate-Level Simulation." /></span>
                  </label>
                </div>
              </div>
            )}

            {/* syn-14 Lab */}
            {levelData.id === 'syn-14' && (
              <div className="syn-lab-content">
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.6rem' }}>
                  <label className="syn-check-label">
                    <input type="checkbox" checked={capstoneInputsChecked} onChange={(e) => setCapstoneInputsChecked(e.target.checked)} />
                    <span><strong>1. Certify Input Bundle:</strong> RTL (.v) + Liberty (.lib/.db) + SDC (.sdc) + Tech/Cell LEF + TLUPlus loaded (0 .gds/.drc).</span>
                  </label>
                  <label className="syn-check-label">
                    <input type="checkbox" checked={scanEnabled} onChange={(e) => setScanEnabled(e.target.checked)} />
                    <span><FormattedText text="**2. Insert DFT Scan Chains:** Replace DFFs with Scan DFFs (`SDFF`) and export `.scandef` (>99% fault coverage)." /></span>
                  </label>
                  <label className="syn-check-label">
                    <input type="checkbox" checked={qorReviewed} onChange={(e) => setQorReviewed(e.target.checked)} />
                    <span><FormattedText text="**3. Certify QoR & Handoff Bundle:** WNS = +0.12 ns, 0 latches, export `_synth.v`, `_mapped.sdc`, `.sdf`." /></span>
                  </label>
                </div>
              </div>
            )}

            {/* Verification Bar */}
            <div className="syn-verify-row">
              <button type="button" className="btn btn--primary btn--lg" onClick={handleVerifySubmission}>
                ✓ Verify &amp; Complete Lab
              </button>
              <button type="button" className="btn btn--secondary" onClick={() => setActiveTab('quiz')}>
                Go to Part C: Knowledge Check →
              </button>
            </div>

            {verificationFeedback && (
              <div className={`syn-feedback-banner ${verificationFeedback.passed ? 'syn-feedback-banner--pass' : 'syn-feedback-banner--fail'}`}>
                <div style={{ fontSize: '1.25rem' }}>{verificationFeedback.passed ? '🎉' : '⚠️'}</div>
                <div>
                  <strong>{verificationFeedback.passed ? 'Verification Passed!' : 'Verification Incomplete'}</strong>
                  <div style={{ fontSize: '0.86rem', marginTop: '0.2rem' }}><FormattedText text={verificationFeedback.feedback} /></div>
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

      {/* ═══════════════════════════════════════════════════════════════════════
          TAB 3: KNOWLEDGE CHECKPOINT (PART C — RANDOMIZED OPTIONS)
         ═══════════════════════════════════════════════════════════════════════ */}
      {activeTab === 'quiz' && (
        <div className="syn-tab-pane">
          <div className="syn-card">
            <div className="syn-card__header">
              <span className="syn-card__icon">🧠</span>
              <div>
                <h3 className="syn-card__title">Foundry Knowledge Checkpoint</h3>
                <p className="syn-card__sub">
                  Verify your understanding of PDKs, file formats, and synthesis concepts:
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
                      Q{qIdx + 1}: <FormattedText text={qItem.question} />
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
                            <span><FormattedText text={opt} /></span>
                          </button>
                        );
                      })}
                    </div>

                    {isAnswered && (
                      <div className={`syn-quiz-explanation ${isCorrect ? 'syn-quiz-explanation--pass' : 'syn-quiz-explanation--fail'}`}>
                        <strong>{isCorrect ? '✓ Correct Rationale:' : '✗ Misconception Alert:'}</strong>{' '}
                        <FormattedText text={qItem.explanation} />
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            <div className="syn-verify-row">
              <button type="button" className="btn btn--primary btn--lg" onClick={handleVerifySubmission}>
                ✓ Verify &amp; Submit Score
              </button>
            </div>

            {verificationFeedback && (
              <div className={`syn-feedback-banner ${verificationFeedback.passed ? 'syn-feedback-banner--pass' : 'syn-feedback-banner--fail'}`}>
                <div style={{ fontSize: '1.25rem' }}>{verificationFeedback.passed ? '🎉' : '⚠️'}</div>
                <div>
                  <strong>{verificationFeedback.passed ? 'Level Certified!' : 'Keep Going'}</strong>
                  <div style={{ fontSize: '0.86rem', marginTop: '0.2rem' }}><FormattedText text={verificationFeedback.feedback} /></div>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
