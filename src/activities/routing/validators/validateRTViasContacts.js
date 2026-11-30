/**
 * validateRTViasContacts.js
 * =========================
 * Pure deterministic validator for Level 3 (rt-3): Vias and Contacts.
 *
 * Integrity Guarantees:
 * - Resistance calculations are verified directly against VIA_RESISTANCE_OHM.
 * - Via enclosure DRC metrics (viaEnclosureUm, drcErrors) are NEVER fabricated
 *   from multiple-choice answers (enclosureConcept). They are emitted ONLY when
 *   actual physical via-enclosure geometry parameters (viaEnclosureNm / viaEnclosureUm)
 *   are supplied and evaluated against METAL_LAYERS.M1.minEnclosureUm (0.010 µm = 10 nm).
 */

import { METAL_LAYERS, VIA_RESISTANCE_OHM } from '../../../engine/routingEngine.js';
import {
  createDesignArtifact,
  ARTIFACT_KINDS,
} from '../../../logic/designArtifactContracts.js';

export const CORRECT_VIA_ENCLOSURE_ID = 'opt-misalign-open';
export const CORRECT_REDUNDANT_VIA_ID = 'opt-double-via-reliability';

const VIA1_RESISTANCE = VIA_RESISTANCE_OHM.VIA1; // 5.0 Ω
const NUM_VIAS_IN_CHAIN = 4;
const EXPECTED_SINGLE_TOTAL = NUM_VIAS_IN_CHAIN * VIA1_RESISTANCE; // 20 Ω
const EXPECTED_DOUBLE_TOTAL = EXPECTED_SINGLE_TOTAL / 2;            // 10 Ω
const MIN_ENCLOSURE_UM = METAL_LAYERS.M1.minEnclosureUm;            // 0.010 µm (10 nm)

export function validateRTViasContacts(submission) {
  if (!submission) {
    return {
      passed: false,
      score: 0,
      stars: 0,
      feedback: 'Please complete all via resistance calculations, geometry settings, and DRC questions.',
    };
  }

  const {
    singleViaResistanceAns,
    doubleViaResistanceAns,
    enclosureConcept,
    redundantViaConcept,
    viaEnclosureNm,
    viaEnclosureUm: rawViaEnclosureUm,
  } = submission;

  const hasSingleInput = singleViaResistanceAns !== '' && singleViaResistanceAns !== undefined && singleViaResistanceAns !== null;
  const hasDoubleInput = doubleViaResistanceAns !== '' && doubleViaResistanceAns !== undefined && doubleViaResistanceAns !== null;
  const rSingleVal = hasSingleInput ? Number(singleViaResistanceAns) : NaN;
  const rDoubleVal = hasDoubleInput ? Number(doubleViaResistanceAns) : NaN;
  const rSingleOk = Number.isFinite(rSingleVal) && Math.abs(rSingleVal - EXPECTED_SINGLE_TOTAL) <= 0.1;
  const rDoubleOk = Number.isFinite(rDoubleVal) && Math.abs(rDoubleVal - EXPECTED_DOUBLE_TOTAL) <= 0.1;
  const encOk = enclosureConcept === CORRECT_VIA_ENCLOSURE_ID;
  const redOk = redundantViaConcept === CORRECT_REDUNDANT_VIA_ID;

  // Check if explicit via enclosure geometry was supplied (from interactive UI workbench)
  const hasEnclosureGeometry =
    (viaEnclosureNm !== undefined && viaEnclosureNm !== null && viaEnclosureNm !== '' && Number.isFinite(Number(viaEnclosureNm))) ||
    (rawViaEnclosureUm !== undefined && rawViaEnclosureUm !== null && rawViaEnclosureUm !== '' && Number.isFinite(Number(rawViaEnclosureUm)));

  let computedEnclosureUm;
  let enclosureDrcClean = true;
  let drcViolations;

  if (hasEnclosureGeometry) {
    const umVal = rawViaEnclosureUm !== undefined && rawViaEnclosureUm !== null && rawViaEnclosureUm !== ''
      ? Number(rawViaEnclosureUm)
      : Number(viaEnclosureNm) / 1000.0;
    computedEnclosureUm = Number(Math.max(0, umVal).toFixed(4));
    enclosureDrcClean = computedEnclosureUm >= MIN_ENCLOSURE_UM;
    drcViolations = enclosureDrcClean ? 0 : 1;
  }

  const score1 = (rSingleOk && rDoubleOk) ? 15 : (rSingleOk || rDoubleOk) ? 8 : 0;
  const score2 = hasEnclosureGeometry
    ? (encOk && enclosureDrcClean ? 15 : (enclosureDrcClean || encOk ? 6 : 0))
    : (encOk ? 15 : 0);
  const score3 = redOk ? 10 : 0;

  const rawScore = score1 + score2 + score3;
  const score = Math.min(40, rawScore);

  let stars = 0;
  if (score >= 40) stars = 3;
  else if (score >= 28) stars = 2;
  else if (score >= 15) stars = 1;

  const passed = (rSingleOk || rDoubleOk) && encOk && (!hasEnclosureGeometry || enclosureDrcClean) && score >= 28;

  let feedback = '';
  if (!rSingleOk || !rDoubleOk) {
    feedback = `Via resistance calculation error: ${NUM_VIAS_IN_CHAIN} series Via1 cuts at ${VIA1_RESISTANCE} Ω each = ${EXPECTED_SINGLE_TOTAL} Ω. Replacing each cut with a parallel double via halves total resistance to ${EXPECTED_DOUBLE_TOTAL} Ω.`;
  } else if (hasEnclosureGeometry && !enclosureDrcClean) {
    feedback = `Via enclosure DRC violation: Configured metal overhang ${(computedEnclosureUm * 1000).toFixed(0)} nm is below foundry minimum ${(MIN_ENCLOSURE_UM * 1000).toFixed(0)} nm (${MIN_ENCLOSURE_UM} µm). Mask overlay misalignment leaves the via uncontacted (open defect). Increase Metal Enclosure to >= 10 nm.`;
  } else if (!encOk) {
    feedback = 'Via enclosure concept error: Inadequate metal enclosure around a via cut causes slight photolithographic mask shifts to leave the via open or poorly landed.';
  } else if (!redOk) {
    feedback = 'Redundant via concept: Automated double-via insertion provides a parallel current path that improves manufacturing yield against random particle voids and halves electromigration current density.';
  } else if (stars === 3) {
    feedback = 'Flawless Via & Contact Analysis! You accurately computed via resistance chains, verified metal enclosure against lithographic misalignment, and mastered redundant multi-cut via rules.';
  } else {
    feedback = `Good via analysis (${score}/40 XP, ${stars} Stars)! You understand how inter-layer transitions affect chip yield and parasitics.`;
  }

  const studentSingleR = Number.isFinite(rSingleVal) ? rSingleVal : 0;
  const studentDoubleR = Number.isFinite(rDoubleVal) ? rDoubleVal : 0;

  // Build artifact measurements strictly from computed/student-provided values only.
  // Never synthesize viaEnclosureUm or drcViolations when no enclosure geometry was evaluated.
  const measurements = {
    studentSingleViaResistance: studentSingleR,
    studentDoubleViaResistance: studentDoubleR,
    expectedSingleViaResistance: EXPECTED_SINGLE_TOTAL,
    expectedDoubleViaResistance: EXPECTED_DOUBLE_TOTAL,
    viaCountInChain: NUM_VIAS_IN_CHAIN,
    perViaResistance: VIA1_RESISTANCE,
    enclosureComputedFromGeometry: hasEnclosureGeometry,
    understandsEnclosureConcept: encOk,
    understandsRedundancyConcept: redOk,
  };

  const units = {
    studentSingleViaResistance: 'Ω',
    studentDoubleViaResistance: 'Ω',
    expectedSingleViaResistance: 'Ω',
    expectedDoubleViaResistance: 'Ω',
    perViaResistance: 'Ω',
  };

  if (hasEnclosureGeometry) {
    measurements.viaEnclosureUm = computedEnclosureUm;
    measurements.enclosureUm = computedEnclosureUm;
    measurements.drcViolations = drcViolations;
    measurements.drcErrors = drcViolations;
    units.viaEnclosureUm = 'µm';
    units.enclosureUm = 'µm';
  }

  const artifacts = createDesignArtifact({
    kind: ARTIFACT_KINDS.ROUTING_INTERCONNECT,
    sourceLevelId: 'rt-3',
    inputs: {
      singleViaResistanceAns,
      doubleViaResistanceAns,
      enclosureConcept,
      redundantViaConcept,
      ...(hasEnclosureGeometry ? { viaEnclosureUm: computedEnclosureUm } : {}),
    },
    measurements,
    units,
  });

  return {
    passed,
    score,
    stars,
    feedback,
    rSingleOk,
    rDoubleOk,
    encOk,
    redOk,
    enclosureDrcClean: hasEnclosureGeometry ? enclosureDrcClean : null,
    viaEnclosureUm: hasEnclosureGeometry ? computedEnclosureUm : null,
    artifacts,
  };
}
