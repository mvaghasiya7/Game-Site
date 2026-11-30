/**
 * validateRTTimingDriven.js
 * ===========================
 * Validator for RT-9: RC Delay, Timing-Driven Routing & Optimization Challenge.
 */

import {
  computeRouteMetrics,
  computeElmoreDelayFromFf,
  LAYER_VIA_MAP,
} from '../../../engine/routingEngine.js';

export const CORRECT_TIMING_ROUTING_ID = 'opt-promote-upper-direct';
export const RT9_DELAY_BUDGET_PS = 10.0;

/**
 * Build and evaluate exact RC & Elmore metrics for student's RT-9 optimization settings.
 */
export function evaluateRT9Route({
  layerPair = 'M1-M2',   // 'M1-M2' | 'M3-M4' | 'M5-M6'
  routeTopology = 'detour', // 'detour' (320 um) | 'direct' (240 um)
  doubleVia = false,
} = {}) {
  const [hLayer, vLayer] = layerPair === 'M5-M6'
    ? ['M5', 'M6']
    : layerPair === 'M3-M4'
    ? ['M3', 'M4']
    : ['M1', 'M2'];

  const lenH = routeTopology === 'direct' ? 140 : 190;
  const lenV = routeTopology === 'direct' ? 100 : 130;

  const segments = [
    { netId: 'CRIT_NET', layer: hLayer, x1: 0, y1: 0, x2: lenH, y2: 0 },
    { netId: 'CRIT_NET', layer: vLayer, x1: lenH, y1: 0, x2: lenH, y2: lenV },
  ];

  // Include explicit layer-transition vias up from M1 driver -> hLayer -> vLayer -> M1 capture pin
  const viaStacks = [];
  if (hLayer === 'M1') {
    viaStacks.push({ netId: 'CRIT_NET', x: lenH, y: 0, fromLayer: 'M1', toLayer: 'M2', doubleVia });
    viaStacks.push({ netId: 'CRIT_NET', x: lenH, y: lenV, fromLayer: 'M2', toLayer: 'M1', doubleVia });
  } else if (hLayer === 'M3') {
    viaStacks.push({ netId: 'CRIT_NET', x: 0, y: 0, fromLayer: 'M1', toLayer: 'M2', doubleVia });
    viaStacks.push({ netId: 'CRIT_NET', x: 0, y: 0, fromLayer: 'M2', toLayer: 'M3', doubleVia });
    viaStacks.push({ netId: 'CRIT_NET', x: lenH, y: 0, fromLayer: 'M3', toLayer: 'M4', doubleVia });
    viaStacks.push({ netId: 'CRIT_NET', x: lenH, y: lenV, fromLayer: 'M4', toLayer: 'M3', doubleVia });
  } else {
    viaStacks.push({ netId: 'CRIT_NET', x: 0, y: 0, fromLayer: 'M1', toLayer: 'M2', doubleVia });
    viaStacks.push({ netId: 'CRIT_NET', x: 0, y: 0, fromLayer: 'M2', toLayer: 'M3', doubleVia });
    viaStacks.push({ netId: 'CRIT_NET', x: lenH, y: 0, fromLayer: 'M5', toLayer: 'M6', doubleVia });
    viaStacks.push({ netId: 'CRIT_NET', x: lenH, y: lenV, fromLayer: 'M6', toLayer: 'M5', doubleVia });
  }

  const metrics = computeRouteMetrics(segments, viaStacks, {
    scaleUmPerUnit: 1,
    cLoadFf: 8.0,
    rDriverOhm: 120,
  });

  const slackPs = Number((RT9_DELAY_BUDGET_PS - metrics.elmoreDelayPs).toFixed(3));
  return {
    hLayer,
    vLayer,
    metrics,
    slackPs,
    timingMet: metrics.elmoreDelayPs <= RT9_DELAY_BUDGET_PS,
    layerViaCheck: Boolean(LAYER_VIA_MAP[`${hLayer}-${vLayer}`]),
  };
}

export function validateRTTimingDriven(submission) {
  if (!submission) {
    return {
      passed: false,
      score: 0,
      stars: 0,
      feedback: 'Please optimize the critical path route to close timing and complete the Elmore delay verification.',
    };
  }

  const {
    layerPair = 'M1-M2',
    routeTopology = 'detour',
    doubleVia = false,
    elmoreCalcAns,
    timingConcept,
  } = submission;

  const evalRes = evaluateRT9Route({ layerPair, routeTopology, doubleVia });
  const timingMet = evalRes.timingMet;
  const optimalAchieved = timingMet && evalRes.metrics.elmoreDelayPs <= 5.0;

  // Analytical exercise: R_wire = 100 Ohm, C_wire = 20 fF, C_load = 5 fF -> 100*(10+5)/1000 = 1.50 ps
  const expectedElmorePs = computeElmoreDelayFromFf(100, 20, 5); // 1.500 ps
  const hasElmore = elmoreCalcAns !== '' && elmoreCalcAns !== undefined && elmoreCalcAns !== null;
  const elmoreVal = hasElmore ? Number(elmoreCalcAns) : NaN;
  const elmoreOk = Number.isFinite(elmoreVal) && Math.abs(elmoreVal - expectedElmorePs) <= 0.1;
  const conceptOk = timingConcept === CORRECT_TIMING_ROUTING_ID;

  const routeScore = optimalAchieved ? 25 : timingMet ? 18 : 0;
  const mathScore = elmoreOk ? 15 : 0;
  const conceptScore = conceptOk ? 15 : 0;

  const score = Math.min(55, routeScore + mathScore + conceptScore);
  let stars = 0;
  if (score >= 55) stars = 3;
  else if (score >= 40) stars = 2;
  else if (score >= 22) stars = 1;

  const passed = timingMet && elmoreOk && score >= 40;

  let feedback = '';
  if (!timingMet) {
    feedback = `Setup timing budget missed! Current route delay is ${evalRes.metrics.elmoreDelayPs.toFixed(2)} ps (budget <= ${RT9_DELAY_BUDGET_PS.toFixed(1)} ps, slack = ${evalRes.slackPs.toFixed(2)} ps). Eliminate the detour, promote the critical net onto thick M5/M6 upper layers, and enable double vias!`;
  } else if (!elmoreOk) {
    feedback = `Elmore calculation error: T_elmore = R_wire × (0.5 × C_wire + C_load) / 1000 = 100 × (0.5 × 20 + 5) / 1000 = ${expectedElmorePs.toFixed(2)} ps.`;
  } else if (!conceptOk) {
    feedback = 'Timing-driven routing strategy: Timing-critical nets prioritize short direct Manhattan length and promotion to low-resistance thick top metals (M4–M6), while non-critical nets use denser lower metals.';
  } else if (stars === 3) {
    feedback = `Outstanding Timing Closure! Critical path delay reduced to ${evalRes.metrics.elmoreDelayPs.toFixed(2)} ps (Slack: +${evalRes.slackPs.toFixed(2)} ps) with optimal M5/M6 promotion and direct Manhattan path.`;
  } else {
    feedback = `Timing met (${score}/55 XP, ${stars} Stars)! Delay = ${evalRes.metrics.elmoreDelayPs.toFixed(2)} ps (Slack: +${evalRes.slackPs.toFixed(2)} ps). Promote to M5/M6 + Double Via + Direct route for full 3-star margin!`;
  }

  return {
    passed,
    score,
    stars,
    feedback,
    timingMet,
    optimalAchieved,
    elmoreOk,
    conceptOk,
    evaluation: evalRes,
  };
}
