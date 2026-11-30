/**
 * validateRTKingdom.js
 * ====================
 * Pure deterministic validator for Level 5 (rt-5): Routing Kingdom Challenge.
 *
 * Integrity Guarantees:
 * - Explicitly separates DRC short detection (`checkRoutingShorts`) from
 *   pin-to-pin topological connectivity (`verifyConnectivity`).
 * - Two non-shorting wires do NOT automatically imply LVS match if any net has an open!
 * - Clearly discloses that wire/via connectivity checking is an educational approximation
 *   of Layout Versus Schematic (production LVS compares full extracted transistor SPICE netlists).
 */

import {
  checkRoutingShorts,
  verifyConnectivity,
  METAL_LAYERS,
  EDUCATIONAL_APPROXIMATIONS_DISCLOSURE,
} from '../../../engine/routingEngine.js';
import {
  createDesignArtifact,
  ARTIFACT_KINDS,
} from '../../../logic/designArtifactContracts.js';

export const CORRECT_LVS_CONCEPT_ID = 'opt-lvs-connectivity-check';

export function validateRTKingdom(submission) {
  if (!submission) {
    return {
      passed: false,
      score: 0,
      stars: 0,
      feedback: 'Please configure metal layer assignments, repair net connectivity, and complete the LVS signoff question.',
    };
  }

  const { net1Layer, net2Layer, lvsConcept, net1BridgeConnected } = submission;

  if (!METAL_LAYERS[net1Layer] || !METAL_LAYERS[net2Layer]) {
    return {
      passed: false,
      score: 0,
      stars: 0,
      noShorts: false,
      layerOk: false,
      conceptOk: false,
      lvsMatch: false,
      feedback: `Invalid metal layer selection: "${net1Layer}" or "${net2Layer}" is not a valid technology layer.`,
    };
  }

  const bridgePresent = net1BridgeConnected !== false;

  // Net 1 (Horizontal): Pin A1 (20, 60) -> Pin B1 (160, 60)
  // When interactive bridge is open (net1BridgeConnected === false), there is an explicit gap
  // from x=70 to x=110 so DRC sees 0 shorts, yet connectivity verification catches the open!
  const segments = bridgePresent
    ? [
        { netId: 'NET_1', layer: net1Layer, x1: 20, y1: 60, x2: 70, y2: 60 },
        { netId: 'NET_1', layer: net1Layer, x1: 70, y1: 60, x2: 110, y2: 60 },
        { netId: 'NET_1', layer: net1Layer, x1: 110, y1: 60, x2: 160, y2: 60 },
        { netId: 'NET_2', layer: net2Layer, x1: 90, y1: 20, x2: 90, y2: 140 },
      ]
    : [
        { netId: 'NET_1', layer: net1Layer, x1: 20, y1: 60, x2: 70, y2: 60 },
        { netId: 'NET_1', layer: net1Layer, x1: 110, y1: 60, x2: 160, y2: 60 },
        { netId: 'NET_2', layer: net2Layer, x1: 90, y1: 20, x2: 90, y2: 140 },
      ];

  const netlist = [
    {
      netId: 'NET_1',
      pins: [
        { x: 20, y: 60, layer: net1Layer },
        { x: 160, y: 60, layer: net1Layer },
      ],
    },
    {
      netId: 'NET_2',
      pins: [
        { x: 90, y: 20, layer: net2Layer },
        { x: 90, y: 140, layer: net2Layer },
      ],
    },
  ];

  // 1. DRC: Short circuit detection + preferred direction adherence
  const shortCheck = checkRoutingShorts(segments, 0);
  const noShorts = !shortCheck.hasShort;

  const net1DirOk = METAL_LAYERS[net1Layer].direction === 'H';
  const net2DirOk = METAL_LAYERS[net2Layer].direction === 'V';
  const layerOk = net1DirOk && net2DirOk;

  // 2. Connectivity Verification (distinct from DRC short detection)
  const connectivity = verifyConnectivity(netlist, segments, []);
  const opensCount = connectivity.openNets.length;
  const noOpens = opensCount === 0;
  const lvsMatch = connectivity.allConnected && noShorts && noOpens;

  const conceptOk = lvsConcept === CORRECT_LVS_CONCEPT_ID;

  const shortAndOpenScore = noShorts && noOpens ? 20 : (noShorts || noOpens ? 8 : 0);
  const layerScore = layerOk ? 15 : 0;
  const conceptScore = conceptOk ? 15 : 0;

  const rawScore = shortAndOpenScore + layerScore + conceptScore;
  const score = Math.min(50, rawScore);

  let stars = 0;
  if (score >= 50) stars = 3;
  else if (score >= 38) stars = 2;
  else if (score >= 20) stars = 1;

  const passed = noShorts && noOpens && layerOk && score >= 38;

  let feedback = '';
  if (!noShorts && !noOpens) {
    feedback = `Both a DRC Short (${net1Layer} collision at (90,60)) AND an Open Circuit on NET_1 exist! Separate Net 1 (M1/M3 H) from Net 2 (M2/M4 V) AND close the missing jumper segment on NET_1.`;
  } else if (!noShorts) {
    feedback = `DRC Short Circuit Violation! NET_1 and NET_2 both use ${net1Layer} and collide at (90, 60). Separate them onto orthogonal layers (e.g. M1 Horizontal + M2 Vertical).`;
  } else if (!noOpens) {
    feedback = `Connectivity Open Circuit Violation! Even though there are 0 shorts, ${connectivity.openNets.join(', ')} has an unrouted gap (x=70 to x=110), so Pin A1 and Pin B1 are disconnected. Remember: 0 shorts does NOT prove LVS connectivity! Complete the NET_1 jumper bridge.`;
  } else if (!net1DirOk) {
    feedback = `Preferred direction DRC violation on NET_1: ${net1Layer} runs Vertical (V), but NET_1 is a Horizontal signal. Choose M1 (H) or M3 (H).`;
  } else if (!net2DirOk) {
    feedback = `Preferred direction DRC violation on NET_2: ${net2Layer} runs Horizontal (H), but NET_2 is a Vertical signal. Choose M2 (V) or M4 (V).`;
  } else if (!conceptOk) {
    feedback = 'Signoff verification concept: Layout Versus Schematic (LVS) extracts devices and connectivity from masks and compares against the schematic netlist to catch opens, shorts, and device mismatches.';
  } else if (stars === 3) {
    feedback = 'Flawless Routing Kingdom Capstone! Zero shorts, zero opens across all netlist pins, and preferred layer directions met. (Note: Wire/via graph connectivity checks routing topology; full tape-out LVS additionally extracts transistor devices into SPICE.)';
  } else {
    feedback = `Great routing optimization (${score}/50 XP, ${stars} Stars)! Zero shorts and verified pin-to-pin connectivity.`;
  }

  const drcErrors = (noShorts ? 0 : shortCheck.shortPairs.length) + (layerOk ? 0 : 1);

  const artifacts = createDesignArtifact({
    kind: ARTIFACT_KINDS.ROUTING_INTERCONNECT,
    sourceLevelId: 'rt-5',
    inputs: {
      net1Layer,
      net2Layer,
      lvsConcept,
      net1BridgeConnected: bridgePresent,
    },
    measurements: {
      segments,
      netlist,
      hasShorts: !noShorts,
      shorts: noShorts ? 0 : shortCheck.shortPairs.length,
      shortDetails: shortCheck.shortPairs,
      opens: opensCount,
      openNets: connectivity.openNets,
      connectivityVerified: connectivity.allConnected,
      lvsMatch,
      drcErrors,
      verificationScope: connectivity.verificationScope,
      educationalDisclosure: EDUCATIONAL_APPROXIMATIONS_DISCLOSURE,
    },
    units: {},
  });

  return {
    passed,
    score,
    stars,
    feedback,
    noShorts,
    noOpens,
    layerOk,
    conceptOk,
    lvsMatch,
    connectivity,
    artifacts,
  };
}
