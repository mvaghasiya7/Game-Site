/**
 * validateRTCongestion.js
 * =======================
 * Validator for RT-6: Global Routing Congestion, Demand, Capacity & Overflow.
 */

import {
  createCongestionGrid,
  addRoutingDemand,
  analyzeCongestion,
} from '../../../engine/routingEngine.js';

export const CORRECT_OVERFLOW_CAUSE_ID = 'opt-gcell-capacity-exceeded';

// Static 5x4 GCell grid problem definition (base capacity = 3 tracks/cell, blocked macro center has capacity 1)
export const RT6_COLS = 5;
export const RT6_ROWS = 4;

export const RT6_ROUTE_OPTIONS = {
  A: {
    straight: [{ x: 0, y: 1 }, { x: 1, y: 1 }, { x: 2, y: 1 }, { x: 3, y: 1 }, { x: 4, y: 1 }],
  },
  B: {
    center: [{ x: 0, y: 1 }, { x: 1, y: 1 }, { x: 2, y: 1 }, { x: 3, y: 1 }, { x: 4, y: 1 }],
    top: [{ x: 0, y: 1 }, { x: 0, y: 0 }, { x: 1, y: 0 }, { x: 2, y: 0 }, { x: 3, y: 0 }, { x: 4, y: 0 }, { x: 4, y: 1 }],
  },
  C: {
    center: [{ x: 0, y: 2 }, { x: 1, y: 1 }, { x: 2, y: 1 }, { x: 3, y: 2 }, { x: 4, y: 2 }],
    bottom: [{ x: 0, y: 2 }, { x: 0, y: 3 }, { x: 1, y: 3 }, { x: 2, y: 3 }, { x: 3, y: 3 }, { x: 4, y: 3 }, { x: 4, y: 2 }],
  },
  D: {
    center: [{ x: 1, y: 2 }, { x: 1, y: 1 }, { x: 2, y: 1 }, { x: 3, y: 1 }],
  },
};

export function evaluateRT6CongestionGrid(netBRoute = 'center', netCRoute = 'center') {
  const cg = createCongestionGrid(RT6_COLS, RT6_ROWS, 3);
  // Central hotspot cells (1,1) and (2,1) have partial blockage so capacity = 2
  cg.grid[1][1].capacity = 2;
  cg.grid[1][2].capacity = 2;

  addRoutingDemand(cg, RT6_ROUTE_OPTIONS.A.straight, 1);
  addRoutingDemand(cg, RT6_ROUTE_OPTIONS.B[netBRoute] || RT6_ROUTE_OPTIONS.B.center, 1);
  addRoutingDemand(cg, RT6_ROUTE_OPTIONS.C[netCRoute] || RT6_ROUTE_OPTIONS.C.center, 1);
  addRoutingDemand(cg, RT6_ROUTE_OPTIONS.D.center, 1);

  const summary = analyzeCongestion(cg);
  return { congestionGrid: cg, summary };
}

export function validateRTCongestion(submission) {
  if (!submission) {
    return {
      passed: false,
      score: 0,
      stars: 0,
      feedback: 'Please resolve GCell congestion overflow and complete the utilization calculation.',
    };
  }

  const { netBRoute = 'center', netCRoute = 'center', utilizationAns, overflowConcept } = submission;
  const { summary } = evaluateRT6CongestionGrid(netBRoute, netCRoute);
  const overflowClean = summary.totalOverflow === 0;

  // Problem: If a GCell has Demand = 5 tracks and Capacity = 4 tracks, Utilization = 5/4 = 125% (Overflow = 1)
  const hasUtilAns = utilizationAns !== '' && utilizationAns !== undefined && utilizationAns !== null;
  const utilVal = hasUtilAns ? Number(utilizationAns) : NaN;
  const utilOk = Number.isFinite(utilVal) && (Math.abs(utilVal - 125) <= 1 || Math.abs(utilVal - 1.25) <= 0.02);

  const conceptOk = overflowConcept === CORRECT_OVERFLOW_CAUSE_ID;

  const score1 = overflowClean ? 20 : 0;
  const score2 = utilOk ? 15 : 0;
  const score3 = conceptOk ? 10 : 0;

  const score = Math.min(45, score1 + score2 + score3);
  let stars = 0;
  if (score >= 45) stars = 3;
  else if (score >= 32) stars = 2;
  else if (score >= 18) stars = 1;

  const passed = overflowClean && utilOk && score >= 32;

  let feedback = '';
  if (!overflowClean) {
    feedback = `Global routing congestion remains! Peak utilization is ${(summary.maxUtilization * 100).toFixed(0)}% with ${summary.totalOverflow} overflow tracks in GCell(s) ${summary.overflowCells.map((c) => `(${c.x},${c.y})`).join(', ')}. Detour Net B via the top row and/or Net C via the bottom row to achieve 0 overflow.`;
  } else if (!utilOk) {
    feedback = 'Utilization calculation error: GCell Utilization = (Demand / Capacity) × 100%. For Demand = 5 and Capacity = 4, Utilization = 125% (Overflow = 1 track).';
  } else if (!conceptOk) {
    feedback = 'Concept check: GCell overflow occurs whenever wire demand crossing a tile boundary exceeds available routing tracks, forcing detours or DRC shorts in detailed routing.';
  } else if (stars === 3) {
    feedback = `Clean Global Route! Total Overflow = 0 and max GCell utilization = ${(summary.maxUtilization * 100).toFixed(0)}%.`;
  } else {
    feedback = `Congestion resolved (${score}/45 XP, ${stars} Stars)!`;
  }

  return {
    passed,
    score,
    stars,
    feedback,
    overflowClean,
    utilOk,
    conceptOk,
    summary,
  };
}
