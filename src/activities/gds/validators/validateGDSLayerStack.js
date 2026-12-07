/**
 * validateGDSLayerStack.js
 * ========================
 * Deterministic validator for Level 3 (gds-3): FEOL, MOL, BEOL & Synthetic Tech Layer Stack.
 * Distinguishes synthetic educational GDS layer mappings from universal standards,
 * evaluates process-phase classification, datatype drawing vs pin semantics,
 * and checks real CMOS inverter MOS transistor extraction.
 */

import { runEducationalLvs } from '../../../engine/gds/gdsConnectivityEngine.js';
import { createCmosInverterPreset } from '../../../engine/gds/gdsPresets.js';

export const CORRECT_FEOL_ID = 'opt-feol-transistors';
export const CORRECT_DATATYPE_ID = 'opt-datatype-drawing-vs-pin';
export const CORRECT_M1_LAYER_ID = 'opt-layer-30-m1';

export function validateGDSLayerStack(submission) {
  if (!submission || typeof submission !== 'object') {
    return {
      passed: false,
      score: 0,
      stars: 0,
      feedback: 'Please inspect the CMOS Inverter stack, answer all FEOL/MOL/BEOL questions, and verify extracted MOS devices.',
    };
  }

  const {
    feolConcept,
    datatypeConcept,
    m1LayerChoice,
    molLayerAnswer,
    extractedDeviceCount,
  } = submission;

  const q1Ok = feolConcept === CORRECT_FEOL_ID;
  const q2Ok = datatypeConcept === CORRECT_DATATYPE_ID;
  const q3Ok = m1LayerChoice === CORRECT_M1_LAYER_ID;
  const molOk = String(molLayerAnswer || '').trim().toUpperCase() === 'CONTACT';

  // Verify against ground-truth extraction count of INV_X1 (2 devices: 1 PMOS + 1 NMOS)
  const expectedDevices = runEducationalLvs(createCmosInverterPreset()).extractedDevices.length;
  const devOk = Number(extractedDeviceCount) === expectedDevices;

  let score = 0;
  if (q1Ok) score += 10;
  if (q2Ok) score += 10;
  if (q3Ok) score += 8;
  if (molOk) score += 6;
  if (devOk) score += 6;
  score = Math.min(40, score);

  let stars = 0;
  if (score >= 40) stars = 3;
  else if (score >= 28) stars = 2;
  else if (score >= 15) stars = 1;

  const passed = q1Ok && q2Ok && score >= 28;

  let feedback = '';
  if (!q1Ok) {
    feedback = 'FEOL concept error: Front-End of Line (FEOL) fabricates active MOS transistors (wells, active diffusion, gate oxide, poly gates) in silicon prior to contacts and metal layers.';
  } else if (!q2Ok) {
    feedback = 'Datatype error: Under PDPlayground-Edu130, datatype 0 denotes physical etched mask polygons while datatype 20 carries non-mask LVS pins/labels.';
  } else if (!molOk) {
    feedback = 'MOL error: Middle-of-Line (MOL) CONTACT (Layer 20 in this synthetic profile) bridges active DIFF/POLY up to Metal 1.';
  } else if (!q3Ok) {
    feedback = 'Layer table lookup error: Metal 1 is mapped to Layer 30 in the PDPlayground-Edu130 synthetic layer profile (technology-specific, not universal).';
  } else if (!devOk) {
    feedback = `Inverter device count check: INV_X1 extracts ${expectedDevices} MOSFETs (1 PMOS inside NWELL + 1 NMOS outside NWELL). (${score}/40 XP, ${stars} Stars).`;
  } else {
    feedback = 'Flawless FEOL / MOL / BEOL Mastery! You linked GDS mask layers to fabrication sequence, datatype roles, and real MOS channel extraction.';
  }

  return {
    passed,
    score,
    stars,
    feedback,
    q1Ok,
    q2Ok,
    q3Ok,
    molOk,
    devOk,
  };
}
