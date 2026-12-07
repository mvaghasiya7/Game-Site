/**
 * validateGDSTapeoutPrep.js
 * =========================
 * Deterministic validator for Level 4 (gds-4): Antenna Effect, Fabrication Order,
 * OPC, and CMP Pattern Density / DRC-Aware Dummy Metal Fill (`PDPlayground-Edu130`).
 */

import { evaluateEducationalAntenna } from '../../../engine/gds/gdsAntennaEngine.js';
import {
  evaluateCmpWindowDensity,
  generateDrcAwareDummyFill,
  runEducationalDrc,
} from '../../../engine/gds/gdsDrcEngine.js';
import { CMP_LAB_REGION, createCmpDensityLabPreset } from '../../../engine/gds/gdsPresets.js';
import { validateLayoutDatabase } from '../../../engine/gds/gdsLayoutDb.js';
import { runEducationalLvs } from '../../../engine/gds/gdsConnectivityEngine.js';

export const CORRECT_ANTENNA_DIODE_ID = 'opt-antenna-jumper-or-low-diode';
export const CORRECT_OPC_ID = 'opt-opc-diffraction-correction';
export const CORRECT_CMP_CONCEPT_ID = 'opt-cmp-dishing-vs-filler';

/**
 * Deterministic solved CMP lab generator for automated testing & verification.
 */
export function buildSolvedCmpLabLayoutForVerification(layers = ['M1', 'M2', 'M3']) {
  let db = createCmpDensityLabPreset();
  for (const layerKey of layers) {
    const targetDensityPct = layerKey === 'M1' ? 30 : 25;
    db = generateDrcAwareDummyFill(db, {
      layerKey,
      regionRect: CMP_LAB_REGION,
      targetDensityPct,
    }).db;
  }
  return db;
}

export function validateGDSTapeoutPrep(submission) {
  if (!submission || typeof submission !== 'object') {
    return {
      passed: false,
      score: 0,
      stars: 0,
      feedback: 'Please complete the Antenna ratio/mitigation check, repair CMP metal density with DRC-clean dummy fill, and answer the fabrication questions.',
    };
  }

  const {
    antennaRatioAns,
    mitigationMode, // 'none' | 'm3-jumper' | 'm1-diode' | 'm3-diode-too-late'
    jumperSplitFactor = 1,
    diodeStage, // 'M1' | 'M3' | 'none'
    diodeDecision,
    opcConcept,
    cmpConcept,
    cmpLayoutDb,
  } = submission;

  // 1. Antenna calculation & stage mitigation
  const arVal = Number(antennaRatioAns);
  const arOk = Number.isFinite(arVal) && Math.abs(arVal - 400) <= 2;

  const jumper = mitigationMode === 'm3-jumper';
  const split = jumper ? Number(jumperSplitFactor) : 1;
  const hasLowDiode = mitigationMode === 'm1-diode';
  const consistentStage = diodeStage === undefined || diodeStage === (hasLowDiode ? 'M1' : 'none');
  const antEval = evaluateEducationalAntenna({
    metalAreaUm2: 20.0,
    gateAreaUm2: 0.05,
    maxAllowedRatio: 300,
    layerKey: 'M2',
    hasDiodeAtOrBelowStage: hasLowDiode,
    jumperSplitFactor: split,
  });

  const mitigationOk = consistentStage && (hasLowDiode || (jumper && Number.isSafeInteger(split) && split >= 2)) && antEval.passed;
  const diodeConceptOk = diodeDecision === CORRECT_ANTENNA_DIODE_ID;
  const opcOk = opcConcept === CORRECT_OPC_ID;
  const cmpConceptOk = cmpConcept === CORRECT_CMP_CONCEPT_ID;

  // 2. Real engine evaluation of CMP layout density + DRC cleanliness
  let cmpDensityPassed = false;
  let cmpDrcClean = false;
  let cmpLvsNoShort = false;
  let cmpErrorDetail = 'Missing CMP coupon layout database.';
  let cmpReport = null;

  const preset = createCmpDensityLabPreset();
  const validation = validateLayoutDatabase(cmpLayoutDb);
  if (!validation.isValid) {
    cmpErrorDetail = validation.errors[0];
  } else if (cmpLayoutDb.topCell !== preset.topCell || cmpLayoutDb.units.dbuPerUm !== preset.units.dbuPerUm) {
    cmpErrorDetail = 'Restore the CMP coupon top cell and original units.';
  } else {
    const layers = preset.metadata.cmpTargetLayers;
    cmpReport = evaluateCmpWindowDensity(cmpLayoutDb, { layers, regionRect: CMP_LAB_REGION });
    const drc = runEducationalDrc(cmpLayoutDb, { checkDensity: false });
    // The coupon has no schematic labels. Preserve its separate signal tracks
    // and check that each added tile stays electrically isolated from them.
    const lvs = runEducationalLvs({ ...cmpLayoutDb, referenceNetlist: null });
    const tracks = cmpLayoutDb.cells[preset.topCell].shapes || [];
    const isolated = preset.cells[preset.topCell].shapes.every(original => {
      const track = tracks.find(s => s.type === 'rect' && s.layerKey === original.layerKey && s.datatype === 0 &&
        ['x1', 'y1', 'x2', 'y2'].every(k => s[k] === original[k]));
      return track && lvs.extractedComponents.some(c => c.nodeIds.length === 1 && c.nodeIds[0] === track.id);
    });
    const nonDensityDrcViols = drc.violations || [];
    cmpDrcClean = nonDensityDrcViols.length === 0;
    cmpLvsNoShort = isolated && lvs.passed;
    cmpDensityPassed = Boolean(cmpReport.passed);

    if (!cmpDrcClean) {
      const firstDrc = nonDensityDrcViols[0];
      cmpErrorDetail = `Dummy fill caused DRC violation [${firstDrc.ruleId}]: ${firstDrc.description} (${firstDrc.measuredValue} ${firstDrc.units} vs required ${firstDrc.requiredValue}).`;
    } else if (!cmpLvsNoShort) {
      cmpErrorDetail = 'Preserve the original coupon tracks and keep fill electrically separate from each signal.';
    } else if (!cmpDensityPassed) {
      const firstDen = cmpReport.violations[0];
      cmpErrorDetail = firstDen
        ? `${firstDen.description} — ${firstDen.explanation}`
        : 'Windowed CMP density check did not pass across all sliding windows.';
    } else {
      cmpErrorDetail = '';
    }
  }

  const cmpOk = Boolean(cmpDensityPassed && cmpDrcClean && cmpLvsNoShort);

  let score = 0;
  if (arOk) score += 8;
  if (mitigationOk) score += 10;
  if (cmpOk) score += 12;
  if (diodeConceptOk) score += 5;
  if (opcOk) score += 5;
  if (cmpConceptOk) score += 5;
  score = Math.min(45, score);

  let stars = 0;
  if (score >= 45) stars = 3;
  else if (score >= 32) stars = 2;
  else if (score >= 18) stars = 1;

  const passed = arOk && mitigationOk && cmpOk && score >= 32;

  let feedback = '';
  if (!arOk) {
    feedback = 'Antenna ratio error: Exposed M2 Area (20.0 um^2) / Gate Area (0.05 um^2) = 400 (> 300 educational limit).';
  } else if (!mitigationOk) {
    feedback = !consistentStage || (jumper && !Number.isSafeInteger(split))
      ? 'Use a consistent mitigation mode and diode stage, with an integer jumper split.'
      : mitigationMode === 'm3-diode-too-late' || diodeStage === 'M3'
      ? 'Fabrication-stage error: Connecting a diode at M3 is TOO LATE — M3 is not etched yet during M2 plasma etching! Use an M1 diode or split M2 with an M3 jumper.'
      : `Antenna mitigation still failing (${antEval.reason}): apply an M3 bridge jumper (split >= 2) or an M1 diode connected below the M2 etch stage.`;
  } else if (!cmpOk) {
    feedback = `CMP Density & Dummy Fill check failed: ${cmpErrorDetail}`;
  } else if (!diodeConceptOk) {
    feedback = `Antenna & CMP checks passed! (${score}/45 XP). Check why fabrication order determines whether a diode or jumper actually protects the gate.`;
  } else if (!opcOk) {
    feedback = `Antenna & CMP checks passed! (${score}/45 XP). Review Optical Proximity Correction (OPC) to earn higher mastery.`;
  } else if (!cmpConceptOk) {
    feedback = `Antenna & CMP checks passed! (${score}/45 XP). Review why CMP dummy metal fill solves dishing/erosion differently from FEOL filler cells & decap.`;
  } else {
    feedback = 'Flawless Antenna, OPC & CMP Engineering! You computed AR=400, mitigated M2 plasma charging, balanced sliding-window CMP density with DRC-clean dummy fill, and mastered OPC/CMP DFM.';
  }

  return {
    passed,
    score,
    stars,
    feedback,
    arOk,
    mitigationOk,
    cmpOk,
    cmpDensityPassed,
    cmpDrcClean,
    cmpLvsNoShort,
    diodeConceptOk,
    opcOk,
    cmpConceptOk,
    evaluatedRatio: antEval.ratio,
    cmpReport,
  };
}
