/**
 * validateRTDetailedRouting.js
 * ============================
 * Validator for RT-8: Detailed Routing, Multilayer Connections, Opens, Shorts & Spacing Violations.
 */

import {
  verifyConnectivity,
  runDRCChecks,
} from '../../../engine/routingEngine.js';

export const CORRECT_VIA_OPEN_FIX_ID = 'opt-insert-via-connect-layers';
export const RT8_MIN_SPACING = 1.0;

export function buildRT8Geometry({
  netALayer = 'M1',
  netBLayer = 'M1',
  netCY = 2.5,
  hasViaB1 = false,
} = {}) {
  const safeCY = Number(netCY);
  const segments = [
    // NET_A: Horizontal wire from Pin A1(1,2) to Pin A2(7,2)
    { netId: 'NET_A', layer: netALayer, x1: 1, y1: 2, x2: 7, y2: 2 },
    // NET_B: Standard cell M1 pin landing pad at B1(4,1) + vertical wire B1(4,1) to B2(4,5)
    { netId: 'NET_B', layer: 'M1', x1: 3.8, y1: 1, x2: 4.2, y2: 1 },
    { netId: 'NET_B', layer: netBLayer, x1: 4, y1: 1, x2: 4, y2: 5 },
    // NET_C: Parallel horizontal M1 trace from Pin C1(1, yC) to Pin C2(7, yC)
    { netId: 'NET_C', layer: 'M1', x1: 1, y1: safeCY, x2: 7, y2: safeCY },
  ];

  // If Via1 is inserted at Pin B1 (4,1), it bridges M1 pin to M2 vertical wire
  const vias = hasViaB1
    ? [{ netId: 'NET_B', x: 4, y: 1, fromLayer: 'M1', toLayer: 'M2' }]
    : [];

  // Netlist expects NET_A pins on M1, NET_B from B1(M1) to B2(M2), NET_C pins on M1
  const netlist = [
    {
      netId: 'NET_A',
      pins: [
        { x: 1, y: 2, layer: 'M1' },
        { x: 7, y: 2, layer: 'M1' },
      ],
    },
    {
      netId: 'NET_B',
      pins: [
        { x: 4, y: 1, layer: 'M1' },
        { x: 4, y: 5, layer: 'M2' },
      ],
    },
    {
      netId: 'NET_C',
      pins: [
        { x: 1, y: safeCY, layer: 'M1' },
        { x: 7, y: safeCY, layer: 'M1' },
      ],
    },
  ];

  return { segments, vias, netlist };
}

export function validateRTDetailedRouting(submission) {
  if (!submission) {
    return {
      passed: false,
      score: 0,
      stars: 0,
      feedback: 'Please resolve all DRC shorts, spacing violations, preferred direction errors, and open circuits.',
    };
  }

  const {
    netALayer = 'M1',
    netBLayer = 'M1',
    netCY = 2.5,
    hasViaB1 = false,
    detailedConcept,
  } = submission;

  const { segments, vias, netlist } = buildRT8Geometry({ netALayer, netBLayer, netCY, hasViaB1 });

  const drc = runDRCChecks(segments, { minSpacing: RT8_MIN_SPACING, checkPreferredDirection: true });
  const conn = verifyConnectivity(netlist, segments, vias);

  const drcClean = drc.clean;
  const connClean = conn.allConnected;
  const conceptOk = detailedConcept === CORRECT_VIA_OPEN_FIX_ID;

  const drcScore = drcClean ? 20 : Math.max(0, 10 - drc.errorCount * 3);
  const connScore = connClean ? 20 : 0;
  const conceptScore = conceptOk ? 10 : 0;

  const score = Math.min(50, drcScore + connScore + conceptScore);
  let stars = 0;
  if (score >= 50) stars = 3;
  else if (score >= 38) stars = 2;
  else if (score >= 20) stars = 1;

  const passed = drcClean && connClean && score >= 38;

  let feedback = '';
  if (!drcClean) {
    feedback = `DRC Errors (${drc.errorCount}): ${drc.errors.map((e) => e.message).join(' | ')}`;
  } else if (!connClean) {
    feedback = `Connectivity Open(s): ${conn.details.filter((d) => !d.connected).map((d) => `${d.netId}: ${d.reason}`).join(' | ')}`;
  } else if (!conceptOk) {
    feedback = 'Detailed routing concept: Metal layers are separated by oxide insulator; transitioning from an M1 pin onto an M2 track requires inserting a Via1 cut.';
  } else if (stars === 3) {
    feedback = 'Flawless Detailed Route! Zero DRC shorts, zero spacing violations, valid H/V tracks, and 100% via-bridged connectivity across all 3 nets.';
  } else {
    feedback = `Detailed routing DRC & connectivity clean (${score}/50 XP, ${stars} Stars)!`;
  }

  return {
    passed,
    score,
    stars,
    feedback,
    drcClean,
    connClean,
    conceptOk,
    drc,
    conn,
  };
}
