/**
 * validateGDSIntro.js
 * ===================
 * Deterministic validator for Level 1 (gds-1): Understanding GDSII and OASIS.
 * Validates coordinate/unit transform calculation, AREF hierarchy multiplicity,
 * GDSII binary vs non-GDS companion files, and OASIS format knowledge.
 */

export const CORRECT_GDS_CONTENTS_ID = 'opt-polygons-and-layers-only';
export const CORRECT_OASIS_ID = 'opt-oasis-compression';

export function validateGDSIntro(submission) {
  if (!submission || typeof submission !== 'object') {
    return {
      passed: false,
      score: 0,
      stars: 0,
      feedback: 'Please complete the coordinate/unit calculation, hierarchy count, and GDSII/OASIS format questions.',
    };
  }

  const {
    transformedX1Um,
    arefCount,
    gdsContentsConcept,
    oasisConcept,
  } = submission;

  // U_ROT90 places LEAF_M1_A (0..500, 0..220 DBU) at (1600, 500) rotated 90 deg CCW -> x1 = 1600 - 220 = 1380 DBU = 1.38 um
  const x1Num = Number(transformedX1Um);
  const coordOk = Number.isFinite(x1Num) && Math.abs(x1Num - 1.38) <= 0.01;
  const arefNum = Number(arefCount);
  const arefOk = Number.isFinite(arefNum) && arefNum === 4;
  const q1Ok = gdsContentsConcept === CORRECT_GDS_CONTENTS_ID;
  const q2Ok = oasisConcept === CORRECT_OASIS_ID;

  let score = 0;
  if (coordOk) score += 8;
  if (arefOk) score += 6;
  if (q1Ok) score += 8;
  if (q2Ok) score += 8;
  score = Math.min(30, score);

  let stars = 0;
  if (score >= 30) stars = 3;
  else if (score >= 20) stars = 2;
  else if (score >= 10) stars = 1;

  // Require at least one practical geometry calculation AND format concepts >= 20 XP
  const passed = coordOk && q1Ok && score >= 20;

  let feedback = '';
  if (!coordOk) {
    feedback = 'Coordinate/transform error: LEAF_M1_A (0..500, 0..220 DBU) rotated +90 deg maps y=[0..220] onto [-220..0], shifted by U_ROT90 origin x=1600 DBU => x1 = 1380 DBU = 1.38 um.';
  } else if (!arefOk) {
    feedback = 'AREF count error: U_ARRAY has 2 columns x 2 rows = 4 instanced copies of LEAF_CELL.';
  } else if (!q1Ok) {
    feedback = 'GDSII scope error: GDSII stores geometry (BOUNDARY, PATH, TEXT, SREF, AREF) + layer/datatype numbers — never Liberty timing, SDC constraints, or Verilog netlists.';
  } else if (!q2Ok) {
    feedback = 'OASIS format error: OASIS compresses multi-gigabyte mask layouts (~10x smaller) using modal variables, relative integer offsets, and trapezoid encodings without losing precision.';
  } else if (stars === 3) {
    feedback = 'Flawless GDSII Hierarchy & Format Mastery! You calculated transformed DBU coordinates, verified AREF instantiation, and separated binary mask streams from timing/netlist collateral.';
  } else {
    feedback = `Good GDSII foundation (${score}/30 XP, ${stars} Stars)! Check all concept questions to achieve 3 stars.`;
  }

  return {
    passed,
    score,
    stars,
    feedback,
    coordOk,
    arefOk,
    q1Ok,
    q2Ok,
  };
}
