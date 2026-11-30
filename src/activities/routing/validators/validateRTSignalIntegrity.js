/**
 * validateRTSignalIntegrity.js
 * ============================
 * Pure deterministic validator for Level 4 (rt-4): Signal Integrity.
 *
 * Integrity Guarantees:
 * - Analytical Cc and glitch voltage are verified against routingEngine formulas.
 * - Mitigated crosstalk glitch is NEVER predetermined (e.g. hardcoded 25 mV);
 *   when interactive workbench parameters (parallelLengthUm, wireSpacingUm, shieldEnabled)
 *   are supplied, noise glitch is computed directly via computeMitigatedCrosstalk().
 * - Without interactive workbench parameters, glitchVoltageMv is NOT fabricated from
 *   multiple-choice answers (enforcing fail-closed certification on rt-constraints).
 * - Hardcoded timing slack (timingSlackNs / wnsPs) has been permanently removed because
 *   static noise amplitude alone does not compute path arrival slack.
 */

import {
  computeCouplingCapacitance,
  computeCrosstalkGlitch,
  computeMitigatedCrosstalk,
} from '../../../engine/routingEngine.js';
import {
  createDesignArtifact,
  ARTIFACT_KINDS,
} from '../../../logic/designArtifactContracts.js';

export const CORRECT_CROSSTALK_MITIGATION_ID = 'opt-shielding-spacing';

const PROBLEM_L = 100;   // µm parallel overlap
const PROBLEM_S = 0.20;  // µm edge-to-edge dielectric gap
const PROBLEM_K = 0.04;  // fF dielectric coupling coefficient
const PROBLEM_CG = 60.0; // fF victim ground capacitance
const PROBLEM_VDD = 1.0; // V supply
const NOISE_BUDGET_MV = 50.0;

export function validateRTSignalIntegrity(submission) {
  if (!submission) {
    return {
      passed: false,
      score: 0,
      stars: 0,
      feedback: 'Please complete all crosstalk noise calculations, mitigation tuning, and concept questions.',
    };
  }

  const {
    couplingCapAns,
    glitchVoltageAns,
    mitigationConcept,
    parallelLengthUm,
    wireSpacingUm,
    shieldEnabled,
  } = submission;

  const refCc = computeCouplingCapacitance(PROBLEM_L, PROBLEM_S, PROBLEM_K);
  const refGlitch = computeCrosstalkGlitch(refCc, PROBLEM_CG, PROBLEM_VDD);

  const hasCcInput = couplingCapAns !== '' && couplingCapAns !== undefined && couplingCapAns !== null;
  const hasGlitchInput = glitchVoltageAns !== '' && glitchVoltageAns !== undefined && glitchVoltageAns !== null;

  const ccVal = hasCcInput ? Number(couplingCapAns) : NaN;
  const ccOk = Number.isFinite(ccVal) && Math.abs(ccVal - refCc) <= 0.5;

  const glitchVal = hasGlitchInput ? Number(glitchVoltageAns) : NaN;
  const glitchOk = Number.isFinite(glitchVal) && (
    Math.abs(glitchVal - refGlitch.noiseGlitchV) <= 0.02 ||
    Math.abs(glitchVal - refGlitch.noiseGlitchMv) <= 10
  );

  const conceptOk = mitigationConcept === CORRECT_CROSSTALK_MITIGATION_ID;

  // Check if student-controlled workbench mitigation parameters were submitted
  const hasWorkbenchParams =
    parallelLengthUm !== undefined && parallelLengthUm !== null && parallelLengthUm !== '' &&
    wireSpacingUm !== undefined && wireSpacingUm !== null && wireSpacingUm !== '';

  let mitigationResult = null;
  let mitigationSafe = true;

  if (hasWorkbenchParams) {
    const lVal = Number(parallelLengthUm);
    const sVal = Number(wireSpacingUm);
    if (!Number.isFinite(lVal) || lVal <= 0 || !Number.isFinite(sVal) || sVal <= 0) {
      return {
        passed: false,
        score: 0,
        stars: 0,
        feedback: 'Invalid workbench geometry parameters: parallel length L and edge spacing S must be positive numbers.',
      };
    }
    mitigationResult = computeMitigatedCrosstalk({
      parallelLengthUm: lVal,
      spacingUm: sVal,
      shieldEnabled: Boolean(shieldEnabled),
      cGroundFf: PROBLEM_CG,
      vSupply: PROBLEM_VDD,
      kCoeff: PROBLEM_K,
      budgetMv: NOISE_BUDGET_MV,
    });
    mitigationSafe = Number.isFinite(mitigationResult.noiseGlitchMv) && mitigationResult.noiseGlitchMv <= NOISE_BUDGET_MV;
  }

  const score1 = ccOk ? 15 : 0;
  const score2 = glitchOk ? 15 : 0;
  const score3 = hasWorkbenchParams
    ? (conceptOk && mitigationSafe ? 15 : (conceptOk || mitigationSafe ? 7 : 0))
    : (conceptOk ? 15 : 0);

  const rawScore = score1 + score2 + score3;
  const score = Math.min(45, rawScore);

  let stars = 0;
  if (score >= 45) stars = 3;
  else if (score >= 32) stars = 2;
  else if (score >= 18) stars = 1;

  const passed = (ccOk || glitchOk) && conceptOk && (!hasWorkbenchParams || mitigationSafe) && score >= 32;

  let feedback = '';
  if (!ccOk) {
    feedback = `Coupling capacitance calculation error: Cc = k × (L / S) = ${PROBLEM_K} × (${PROBLEM_L} / ${PROBLEM_S}) = ${refCc.toFixed(1)} fF.`;
  } else if (!glitchOk) {
    feedback = `Glitch voltage calculation error: ΔV = Vdd × [Cc / (Cc + Cg)] = ${PROBLEM_VDD} × [${refCc} / (${refCc} + ${PROBLEM_CG})] = ${refGlitch.noiseGlitchV.toFixed(2)} V (${refGlitch.noiseGlitchMv.toFixed(0)} mV).`;
  } else if (hasWorkbenchParams && !mitigationSafe) {
    feedback = `Crosstalk budget violated in Mitigation Workbench: Current victim noise is ${mitigationResult.noiseGlitchMv.toFixed(1)} mV (budget: <= ${NOISE_BUDGET_MV} mV). Increase edge spacing S, shorten parallel overlap L, or enable the grounded VSS guard shield to suppress Cc.`;
  } else if (!conceptOk) {
    feedback = 'Signal integrity mitigation concept: Crosstalk noise is mitigated by inserting grounded VSS shield traces between aggressor and victim, increasing spacing S, or reducing parallel run length L.';
  } else if (stars === 3) {
    feedback = hasWorkbenchParams
      ? `Flawless Signal Integrity Analysis! Your mitigated route achieves Cc = ${mitigationResult.mitigatedCcFf.toFixed(2)} fF and victim noise ${mitigationResult.noiseGlitchMv.toFixed(1)} mV (<= ${NOISE_BUDGET_MV} mV budget).`
      : 'Flawless Signal Integrity Analysis! You accurately calculated sidewall coupling capacitance and predicted victim noise glitches.';
  } else {
    feedback = `Good signal integrity analysis (${score}/45 XP, ${stars} Stars)!`;
  }

  const measurements = {
    referenceCcFf: refCc,
    referenceGlitchV: refGlitch.noiseGlitchV,
    referenceGlitchMv: refGlitch.noiseGlitchMv,
    maxAllowedNoiseMv: NOISE_BUDGET_MV,
    mitigationComputedFromControls: hasWorkbenchParams,
    studentCcFf: Number.isFinite(ccVal) ? ccVal : 0,
    studentGlitchV: Number.isFinite(glitchVal) ? glitchVal : 0,
    ccAccurate: ccOk,
    glitchAccurate: glitchOk,
  };

  const units = {
    referenceCcFf: 'fF',
    referenceGlitchV: 'V',
    referenceGlitchMv: 'mV',
    maxAllowedNoiseMv: 'mV',
    studentCcFf: 'fF',
    studentGlitchV: 'V',
  };

  if (mitigationResult) {
    measurements.parallelLengthUm = Number(parallelLengthUm);
    measurements.wireSpacingUm = Number(wireSpacingUm);
    measurements.shieldEnabled = Boolean(shieldEnabled);
    measurements.mitigatedCcFf = mitigationResult.mitigatedCcFf;
    measurements.glitchVoltageMv = mitigationResult.noiseGlitchMv;
    measurements.maxVictimNoiseMv = mitigationResult.noiseGlitchMv;
    measurements.mitigationReductionPercent = mitigationResult.reductionPercent;
    units.parallelLengthUm = 'µm';
    units.wireSpacingUm = 'µm';
    units.mitigatedCcFf = 'fF';
    units.glitchVoltageMv = 'mV';
    units.maxVictimNoiseMv = 'mV';
    units.mitigationReductionPercent = '%';
  }

  const artifacts = createDesignArtifact({
    kind: ARTIFACT_KINDS.ROUTING_INTERCONNECT,
    sourceLevelId: 'rt-4',
    inputs: {
      couplingCapAns,
      glitchVoltageAns,
      mitigationConcept,
      ...(hasWorkbenchParams ? { parallelLengthUm: Number(parallelLengthUm), wireSpacingUm: Number(wireSpacingUm), shieldEnabled: Boolean(shieldEnabled) } : {}),
    },
    measurements,
    units,
  });

  return {
    passed,
    score,
    stars,
    feedback,
    ccOk,
    glitchOk,
    conceptOk,
    mitigationSafe: hasWorkbenchParams ? mitigationSafe : null,
    mitigationResult,
    artifacts,
  };
}
