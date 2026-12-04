/**
 * validateGDSSignoffChecks.js
 * ===========================
 * Deterministic validator for Level 2 (gds-2): Physical Verification (DRC & Connectivity/LVS).
 * Evaluates an actual layout database using `runEducationalDrc` and `runEducationalLvs` —
 * NEVER awards certification from manual toggle switches.
 */

import { runEducationalDrc } from '../../../engine/gds/gdsDrcEngine.js';
import { runEducationalLvs } from '../../../engine/gds/gdsConnectivityEngine.js';

export const CORRECT_SIGNOFF_GATE_ID = 'opt-tapeout-signoff-gate';
export const CORRECT_LVS_ERROR_ID = 'opt-lvs-open-circuit';

export function validateGDSSignoffChecks(submission) {
  if (!submission || typeof submission !== 'object') {
    return {
      passed: false,
      score: 0,
      stars: 0,
      feedback: 'Please repair the DRC and connectivity violations on the layout and answer the verification questions.',
    };
  }

  const { layoutDb, signoffGateConcept, lvsErrorConcept } = submission;

  let drcClean = false;
  let lvsClean = false;
  let drcCount = null;
  let connIssues = null;

  if (layoutDb && typeof layoutDb === 'object') {
    const drcRes = runEducationalDrc(layoutDb);
    const lvsRes = runEducationalLvs(layoutDb);
    drcCount = drcRes.violationCount;
    connIssues = lvsRes.shorts.length + lvsRes.opens.length + lvsRes.danglingVias.length;
    drcClean = drcRes.passed;
    lvsClean = lvsRes.passed;
  }

  const gateOk = signoffGateConcept === CORRECT_SIGNOFF_GATE_ID;
  const lvsConceptOk = lvsErrorConcept === CORRECT_LVS_ERROR_ID;

  let score = 0;
  if (drcClean) score += 12;
  if (lvsClean) score += 13;
  if (gateOk) score += 5;
  if (lvsConceptOk) score += 5;
  score = Math.min(35, score);

  let stars = 0;
  if (score >= 35) stars = 3;
  else if (score >= 24) stars = 2;
  else if (score >= 12) stars = 1;

  // Must genuinely pass geometric DRC + connectivity extraction on the layout
  const passed = drcClean && lvsClean && score >= 24;

  let feedback = '';
  if (!layoutDb) {
    feedback = 'Missing verification layout database: repair the seeded width, spacing, and via bugs on the canvas first.';
  } else if (!drcClean) {
    feedback = `Geometric DRC failed (${drcCount} violation(s) remaining): widen the narrow M1 trace (>= 0.12 um) and separate parallel traces (>= 0.14 um).`;
  } else if (!lvsClean) {
    feedback = `Connectivity/LVS failed (${connIssues} open/short issue(s) remaining): ensure VIA1 bridges M1 to M2 on NET_A with zero opens or shorts.`;
  } else if (!gateOk || !lvsConceptOk) {
    feedback = `Physical verification passed! (${score}/35 XP, ${stars} Stars). Complete both sign-off reasoning questions to earn 3 stars.`;
  } else {
    feedback = 'Flawless Physical Verification! All geometric DRC rules passed and extracted connectivity matches the reference netlist cleanly.';
  }

  return {
    passed,
    score,
    stars,
    feedback,
    drcClean,
    lvsClean,
    gateOk,
    lvsConceptOk,
  };
}
