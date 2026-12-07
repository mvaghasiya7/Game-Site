/**
 * gdsConnectivityEngine.js
 * ========================
 * Geometry-driven electrical connectivity extraction and
 * Educational Connectivity Comparison / LVS Fundamentals engine.
 *
 * Explicit physical connectivity semantics:
 * 1. Same-layer touching/overlapping conductive `drawing` (datatype 0) polygons merge into one node.
 * 2. DIFF regions are split cleanly across active transistor gates (`POLY ∩ DIFF`) so Source and Drain
 *    are NEVER shorted across a MOSFET channel unless POLY fails to cross the full DIFF bar.
 * 3. Cross-layer overlap (e.g. M1 crossing M2 without VIA1, or POLY crossing DIFF) does NOT short!
 * 4. Inter-layer continuity occurs ONLY through valid Via/Contact shapes touching both layers:
 *    - CONTACT: DIFF <-> M1, POLY <-> M1
 *    - VIA1:    M1   <-> M2
 *    - VIA2:    M2   <-> M3
 * 5. Text labels (datatype 20) attach net names ONLY when resting on a physical shape of matching layer;
 *    text labels NEVER create electrical connections between separate shapes!
 * 6. Preassigned shape metadata (`shape.net`) is strictly ignored during physical extraction.
 */

import {
  bboxesDisjointWithMargin,
  checkPolygonEnclosure,
  cleanPolygonVertices,
  pointInPolygon,
  polygonAreaDbu2,
  polygonBbox,
  polygonsIntersect,
  rectToVertices,
  supportsGateExtraction,
} from './gdsGeometry.js';
import { flattenLayout } from './gdsHierarchy.js';
import { dbu2ToUm2, dbuToUm } from './gdsTechnology.js';
import { validateLayoutDatabase } from './gdsLayoutDb.js';

const CONDUCTIVE_METALS_AND_POLY = ['M1', 'M2', 'M3', 'POLY'];

const VIA_BRIDGE_RULES = [
  { viaLayer: 'CONTACT', lowerLayers: ['DIFF', 'POLY'], upperLayer: 'M1' },
  { viaLayer: 'VIA1', lowerLayers: ['M1'], upperLayer: 'M2' },
  { viaLayer: 'VIA2', lowerLayers: ['M2'], upperLayer: 'M3' },
];

/**
 * Axis-aligned subtraction of clipBbox from box returning remaining non-empty sub-rectangles.
 */
function subtractRectFromBox(box, clipBox) {
  if (
    clipBox.x2 <= box.x1 || clipBox.x1 >= box.x2 ||
    clipBox.y2 <= box.y1 || clipBox.y1 >= box.y2
  ) {
    return [box];
  }
  const ix1 = Math.max(box.x1, clipBox.x1);
  const iy1 = Math.max(box.y1, clipBox.y1);
  const ix2 = Math.min(box.x2, clipBox.x2);
  const iy2 = Math.min(box.y2, clipBox.y2);

  const pieces = [];
  if (ix1 > box.x1) pieces.push({ x1: box.x1, y1: box.y1, x2: ix1, y2: box.y2 });
  if (ix2 < box.x2) pieces.push({ x1: ix2, y1: box.y1, x2: box.x2, y2: box.y2 });
  if (iy1 > box.y1) pieces.push({ x1: ix1, y1: box.y1, x2: ix2, y2: iy1 });
  if (iy2 < box.y2) pieces.push({ x1: ix1, y1: iy2, x2: ix2, y2: box.y2 });
  return pieces;
}

/**
 * Split DIFF shapes across crossing POLY shapes to extract Source/Drain islands
 * separately from transistor gate channel regions (`POLY ∩ DIFF`).
 * Shared with the antenna engine so both see the same diffusion junctions.
 */
export function extractDiffIslandsAndChannels(diffShapes, polyShapes, nwellShapes) {
  const diffIslands = [];
  const channels = [];

  for (const diff of diffShapes) {
    let remainingBoxes = [{
      x1: diff.bbox.x1, y1: diff.bbox.y1,
      x2: diff.bbox.x2, y2: diff.bbox.y2,
    }];

    for (const poly of polyShapes) {
      if (!polygonsIntersect(diff.points, poly.points, false)) continue;
      const ix1 = Math.max(diff.bbox.x1, poly.bbox.x1);
      const iy1 = Math.max(diff.bbox.y1, poly.bbox.y1);
      const ix2 = Math.min(diff.bbox.x2, poly.bbox.x2);
      const iy2 = Math.min(diff.bbox.y2, poly.bbox.y2);

      if (ix2 > ix1 && iy2 > iy1) {
        const chPts = rectToVertices({ x1: ix1, y1: iy1, x2: ix2, y2: iy2 });
        const insideNwell = nwellShapes.some((nw) => checkPolygonEnclosure(nw.points, chPts).isEnclosed);
        channels.push({
          id: `CH_${diff.id}_${poly.id}`,
          type: insideNwell ? 'PMOS' : 'NMOS',
          diffId: diff.id,
          polyId: poly.id,
          bbox: { x1: ix1, y1: iy1, x2: ix2, y2: iy2, width: ix2 - ix1, height: iy2 - iy1 },
          points: chPts,
          areaDbu2: (ix2 - ix1) * (iy2 - iy1),
        });

        const nextPieces = [];
        for (const piece of remainingBoxes) {
          nextPieces.push(...subtractRectFromBox(piece, { x1: ix1, y1: iy1, x2: ix2, y2: iy2 }));
        }
        remainingBoxes = nextPieces;
      }
    }

    remainingBoxes.forEach((box, idx) => {
      const pts = rectToVertices(box);
      diffIslands.push({
        id: remainingBoxes.length === 1 ? diff.id : `${diff.id}#sd${idx}`,
        sourceDiffId: diff.id,
        layerKey: 'DIFF',
        gdsLayer: diff.gdsLayer,
        datatype: 0,
        bbox: { ...box, width: box.x2 - box.x1, height: box.y2 - box.y1 },
        points: pts,
        areaDbu2: polygonAreaDbu2(pts),
      });
    });
  }

  return { diffIslands, channels };
}

/**
 * Extract electrical connected components (nets), pin attachments, and MOS devices from geometry.
 */
export function extractLayoutConnectivity(db) {
  const dbVal = validateLayoutDatabase(db);
  if (!dbVal.isValid) {
    throw new Error(`Cannot extract connectivity from invalid layout: ${dbVal.errors.join('; ')}`);
  }

  const flat = flattenLayout(db);
  const dbuPerUm = db.units?.dbuPerUm || 1000;
  const drawingShapes = flat.shapes.filter((s) => s.datatype === 0);

  const byLayer = new Map();
  for (const s of drawingShapes) {
    if (!byLayer.has(s.layerKey)) byLayer.set(s.layerKey, []);
    byLayer.get(s.layerKey).push(s);
  }

  const diffShapes = byLayer.get('DIFF') || [];
  const polyShapes = byLayer.get('POLY') || [];
  const nwellShapes = byLayer.get('NWELL') || [];

  const { diffIslands, channels } = extractDiffIslandsAndChannels(diffShapes, polyShapes, nwellShapes);

  // Build graph nodes exclusively from physical conductors (not TEXT)
  const nodes = [];
  for (const lk of CONDUCTIVE_METALS_AND_POLY) {
    for (const s of byLayer.get(lk) || []) {
      nodes.push({
        nodeIndex: nodes.length,
        id: s.id,
        layerKey: lk,
        gdsLayer: s.gdsLayer,
        points: s.points,
        bbox: s.bbox,
        areaDbu2: s.areaDbu2,
      });
    }
  }
  for (const di of diffIslands) {
    nodes.push({
      nodeIndex: nodes.length,
      id: di.id,
      layerKey: 'DIFF',
      gdsLayer: di.gdsLayer,
      points: di.points,
      bbox: di.bbox,
      areaDbu2: di.areaDbu2,
    });
  }

  // Track vias separately as inter-layer bridge edges (require BOTH upper and lower contact!)
  const viaShapes = [];
  for (const vr of VIA_BRIDGE_RULES) {
    for (const v of byLayer.get(vr.viaLayer) || []) {
      viaShapes.push({ shape: v, rule: vr });
    }
  }

  const parent = Array.from({ length: nodes.length }, (_, i) => i);
  const find = (x) => (parent[x] === x ? x : (parent[x] = find(parent[x])));
  const union = (a, b) => {
    const ra = find(a);
    const rb = find(b);
    if (ra !== rb) parent[rb] = ra;
  };

  // 1. Same-layer touching/overlapping continuity
  for (let i = 0; i < nodes.length; i++) {
    for (let j = i + 1; j < nodes.length; j++) {
      if (nodes[i].layerKey !== nodes[j].layerKey) continue;
      if (bboxesDisjointWithMargin(nodes[i].bbox, nodes[j].bbox, 0)) continue;
      if (polygonsIntersect(nodes[i].points, nodes[j].points, true)) {
        union(i, j);
      }
    }
  }

  // 2. Inter-layer continuity ONLY through explicit valid Via/Contact bridge
  const danglingVias = [];
  for (const { shape: via, rule } of viaShapes) {
    const lowerHits = nodes.filter(
      (n) => rule.lowerLayers.includes(n.layerKey) &&
        !bboxesDisjointWithMargin(n.bbox, via.bbox, 0) &&
        polygonsIntersect(n.points, via.points, true)
    );
    const upperHits = nodes.filter(
      (n) => n.layerKey === rule.upperLayer &&
        !bboxesDisjointWithMargin(n.bbox, via.bbox, 0) &&
        polygonsIntersect(n.points, via.points, true)
    );

    if (lowerHits.length === 0 || upperHits.length === 0) {
      danglingVias.push({
        viaId: via.id,
        layerKey: rule.viaLayer,
        missingLower: lowerHits.length === 0,
        missingUpper: upperHits.length === 0,
        locationUm: { x: dbuToUm(via.bbox.x1, dbuPerUm), y: dbuToUm(via.bbox.y1, dbuPerUm) },
      });
    } else {
      const anchor = lowerHits[0].nodeIndex;
      lowerHits.forEach((n) => union(anchor, n.nodeIndex));
      upperHits.forEach((n) => union(anchor, n.nodeIndex));
    }
  }

  // Group into connected components
  const compMap = new Map();
  for (const n of nodes) {
    const root = find(n.nodeIndex);
    if (!compMap.has(root)) {
      compMap.set(root, {
        componentId: `COMP_${compMap.size + 1}`,
        root,
        nodeIds: [],
        layers: new Set(),
        nodes: [],
        pinLabels: [],
        attachedTexts: [],
      });
    }
    const comp = compMap.get(root);
    comp.nodeIds.push(n.id);
    comp.layers.add(n.layerKey);
    comp.nodes.push(n);
  }

  const nodeToComp = new Map();
  for (const comp of compMap.values()) {
    for (const n of comp.nodes) {
      nodeToComp.set(n.id, comp.componentId);
    }
  }

  // Attach TEXT / PIN labels strictly by geometric point-in-conductor on matching layer
  const unattachedTexts = [];
  const labelHits = [];
  for (const txt of flat.texts) {
    if (![0, 20].includes(txt.datatype)) continue;
    const matchingNodes = nodes.filter(
      (n) =>
        (n.layerKey === txt.layerKey || n.gdsLayer === txt.gdsLayer) &&
        pointInPolygon({ x: txt.x, y: txt.y }, n.points, true)
    );
    if (matchingNodes.length === 0) {
      unattachedTexts.push({
        id: txt.id,
        text: txt.text,
        layerKey: txt.layerKey,
        locationUm: { x: dbuToUm(txt.x, dbuPerUm), y: dbuToUm(txt.y, dbuPerUm) },
        reason: `Text label "${txt.text}" does not rest inside any physical drawing shape on ${txt.layerKey}.`,
      });
    } else {
      const compId = nodeToComp.get(matchingNodes[0].id);
      const comp = Array.from(compMap.values()).find((c) => c.componentId === compId);
      if (comp) {
        if (!comp.pinLabels.includes(txt.text)) comp.pinLabels.push(txt.text);
        comp.attachedTexts.push(txt);
      }
      labelHits.push({ text: txt.text, componentId: compId, layerKey: txt.layerKey });
    }
  }

  // Also check pin-purpose rectangles (datatype === 20) intersecting matching drawing conductors
  const pinShapes = flat.shapes.filter((s) => s.datatype === 20);
  const isolatedPinShapes = [];
  for (const ps of pinShapes) {
    const touchingDrawing = nodes.some(
      (n) => (n.layerKey === ps.layerKey || n.gdsLayer === ps.gdsLayer) && polygonsIntersect(n.points, ps.points, true)
    );
    if (!touchingDrawing) {
      isolatedPinShapes.push({
        id: ps.id,
        layerKey: ps.layerKey,
        datatype: ps.datatype,
        locationUm: { x: dbuToUm(ps.bbox.x1, dbuPerUm), y: dbuToUm(ps.bbox.y1, dbuPerUm) },
        reason: `Shape "${ps.id}" on ${ps.layerKey} uses datatype 20 (PIN/TEXT) instead of datatype 0 (DRAWING), leaving no etched mask conductor.`,
      });
    }
  }

  // Build extracted MOS transistor list
  const extractedDevices = channels.map((ch) => {
    const gateCompId = nodeToComp.get(ch.polyId) || null;
    const gateComp = Array.from(compMap.values()).find((c) => c.componentId === gateCompId);
    const gateNet = gateComp?.pinLabels[0] || gateCompId || 'UNCONNECTED_GATE';

    // Collect flanking S/D DIFF islands sharing an edge with this channel
    const sdNodes = nodes.filter((n) => {
      if (n.layerKey !== 'DIFF') return false;
      return !bboxesDisjointWithMargin(n.bbox, ch.bbox, 0) && polygonsIntersect(n.points, ch.points, true);
    });
    const terminalComponents = Array.from(new Set(sdNodes.map((n) => nodeToComp.get(n.id))));
    const terminalNets = terminalComponents.map((cid) => {
      const comp = Array.from(compMap.values()).find((c) => c.componentId === cid);
      return comp?.pinLabels[0] || cid;
    });

    return {
      id: ch.id,
      type: ch.type,
      gateComponentId: gateCompId,
      gateNet,
      terminalComponentIds: terminalComponents,
      terminalNets,
      sourceDrainShorted: terminalComponents.length < 2,
      gateAreaUm2: dbu2ToUm2(ch.areaDbu2, dbuPerUm),
      locationUm: { x: dbuToUm(ch.bbox.x1, dbuPerUm), y: dbuToUm(ch.bbox.y1, dbuPerUm) },
    };
  });

  const components = Array.from(compMap.values()).map((c) => ({
    componentId: c.componentId,
    nodeIds: c.nodeIds,
    layers: Array.from(c.layers),
    pinLabels: c.pinLabels,
    shapeCount: c.nodes.length,
    totalAreaUm2: dbu2ToUm2(c.nodes.reduce((sum, n) => sum + n.areaDbu2, 0), dbuPerUm),
  }));

  return {
    components,
    supported: supportsGateExtraction(diffShapes, polyShapes),
    danglingVias,
    unattachedTexts,
    isolatedPinShapes,
    extractedDevices,
    labelHits,
    nodeToComp,
  };
}

/**
 * Compare extracted physical connectivity (and devices when present) against reference schematic/netlist.
 * Never fabricates LVS PASS from `shape.net`; compares extracted components connected to pin labels.
 */
export function runEducationalLvs(db) {
  const extraction = extractLayoutConnectivity(db);
  const ref = db.referenceNetlist;
  const hasDevices = Boolean(ref?.expectedDevices?.length || extraction.extractedDevices.length);
  const label = hasDevices
    ? 'Educational Connectivity & Device Comparison (MOS LVS Fundamentals)'
    : 'Educational Connectivity Comparison / LVS Fundamentals';

  const shorts = [];
  const opens = [];
  const deviceMismatches = [];
  if (!extraction.supported) deviceMismatches.push({
    type: 'UNSUPPORTED_FEOL', reason: 'Extraction requires rectangular diffusion and rectangular crossing gate shapes.',
  });

  // Map label -> componentIds where that label physically landed
  const pinToComps = new Map();
  for (const hit of extraction.labelHits) {
    if (!pinToComps.has(hit.text)) pinToComps.set(hit.text, new Set());
    pinToComps.get(hit.text).add(hit.componentId);
  }

  // Flag any floating pin datatype shapes lacking physical mask geometry (e.g. wrong datatype 20)
  for (const iso of extraction.isolatedPinShapes) {
    opens.push({
      type: 'MISSING_DRAWING_DATATYPE',
      pin: iso.id,
      reason: iso.reason,
      locationUm: iso.locationUm,
      suggestedCorrection: `Change datatype of "${iso.id}" from 20 (pin) to 0 (drawing) so physical copper is patterned.`,
    });
  }

  for (const txt of extraction.unattachedTexts) {
    opens.push({
      type: 'FLOATING_LABEL',
      pin: txt.text,
      reason: txt.reason,
      locationUm: txt.locationUm,
      suggestedCorrection: `Place physical drawing geometry on ${txt.layerKey} beneath label "${txt.text}".`,
    });
  }

  const named = value => typeof value === 'string' && value.trim().length > 0;
  const nets = ref?.expectedNets;
  const names = new Set(Array.isArray(nets) ? nets.map(n => n?.netName) : []);
  const validReference = Array.isArray(nets) && nets.length > 0 && names.size === nets.length &&
    nets.every(n => named(n?.netName) && Array.isArray(n.pins) && n.pins.length && n.pins.every(named)) &&
    (ref.expectedDevices === undefined || (Array.isArray(ref.expectedDevices) &&
      ref.expectedDevices.every(d => named(d?.type) && names.has(d.gateNet) &&
        Array.isArray(d.terminals) && d.terminals.length === 2 && d.terminals.every(t => names.has(t)))));
  if (ref != null && !validReference) {
    deviceMismatches.push({ type: 'INVALID_REFERENCE', reason: 'Invalid reference nets, pins or device terminals.' });
  }
  if (validReference) {
    // 1. Check Opens: every pin belonging to an expected net must map to the SAME single component
    const netToCompSet = new Map();
    for (const netSpec of ref.expectedNets) {
      const compsForNet = new Set();
      for (const pinName of netSpec.pins || []) {
        const hitSet = pinToComps.get(pinName);
        if (!hitSet || hitSet.size === 0) {
          opens.push({
            type: 'OPEN_PIN',
            netName: netSpec.netName,
            pin: pinName,
            reason: `Expected pin "${pinName}" on net "${netSpec.netName}" has no physical conductive attachment.`,
            suggestedCorrection: `Check physical copper & via path to pin "${pinName}" and verify drawing datatype 0.`,
          });
        } else {
          for (const cid of hitSet) compsForNet.add(cid);
        }
      }
      netToCompSet.set(netSpec.netName, compsForNet);
      if (compsForNet.size > 1) {
        opens.push({
          type: 'DISCONNECTED_NET',
          netName: netSpec.netName,
          componentIds: Array.from(compsForNet),
          reason: `Net "${netSpec.netName}" split into ${compsForNet.size} disconnected physical islands (${(netSpec.pins || []).join(', ')}). Likely missing via or broken track.`,
          suggestedCorrection: `Add connecting metal segment or inter-layer via bridging the disjoint islands of "${netSpec.netName}".`,
        });
      }
    }

    // 2. Check Shorts: distinct expected nets MUST remain in disjoint physical components
    const expectedList = ref.expectedNets;
    for (let i = 0; i < expectedList.length; i++) {
      for (let j = i + 1; j < expectedList.length; j++) {
        const netA = expectedList[i].netName;
        const netB = expectedList[j].netName;
        const setA = netToCompSet.get(netA) || new Set();
        const setB = netToCompSet.get(netB) || new Set();
        const shared = Array.from(setA).filter((cid) => setB.has(cid));
        if (shared.length > 0) {
          shorts.push({
            type: 'NET_SHORT',
            nets: [netA, netB],
            componentId: shared[0],
            reason: `Electrical SHORT detected: intended separate nets "${netA}" and "${netB}" share physical component ${shared[0]}.`,
            suggestedCorrection: `Separate or remove the bridging conductor/via connecting "${netA}" and "${netB}".`,
          });
        }
      }
    }

    // 3. Optional Device Comparison (e.g., CMOS Inverter PMOS + NMOS check)
    if (Array.isArray(ref.expectedDevices)) {
      for (const dev of extraction.extractedDevices) {
        if (dev.sourceDrainShorted) {
          deviceMismatches.push({
            type: 'SD_SHORTED',
            deviceId: dev.id,
            reason: `${dev.type} channel "${dev.id}" does not separate Source and Drain regions across diffusion.`,
            suggestedCorrection: 'Extend polysilicon gate across full DIFF width so Source and Drain islands are cleanly split.',
          });
        }
      }

      const used = new Set();
      for (const exp of ref.expectedDevices) {
        const expectedGateComps = netToCompSet.get(exp.gateNet) || new Set();
        const matchIdx = extraction.extractedDevices.findIndex((ed, idx) => {
          if (used.has(idx) || ed.type !== exp.type || ed.sourceDrainShorted) return false;
          if (!expectedGateComps.has(ed.gateComponentId)) return false;
          // Compare 2 S/D terminal components against expected 2 net names (order-independent symmetric S/D)
          const tA = ed.terminalComponentIds;
          const e0Comps = netToCompSet.get(exp.terminals[0]) || new Set();
          const e1Comps = netToCompSet.get(exp.terminals[1]) || new Set();
          return (
            (e0Comps.has(tA[0]) && e1Comps.has(tA[1])) ||
            (e0Comps.has(tA[1]) && e1Comps.has(tA[0]))
          );
        });
        if (matchIdx === -1) {
          deviceMismatches.push({
            type: 'DEVICE_MISMATCH',
            expected: exp,
            reason: `Missing or miswired ${exp.type} transistor (Gate=${exp.gateNet}, S/D=${exp.terminals.join('/')}).`,
            suggestedCorrection: `Verify ${exp.type} NWELL placement, poly gate connection to "${exp.gateNet}", and contacts to ${exp.terminals.join(' and ')}.`,
          });
        } else {
          used.add(matchIdx);
        }
      }
      extraction.extractedDevices.forEach((device, index) => {
        if (!used.has(index)) deviceMismatches.push({
          type: 'UNEXPECTED_DEVICE', reason: 'Unexpected ' + device.type + ' device ' + device.id,
        });
      });
    }
  } else {
    // Check component-level multiple distinct labels even without reference netlist
    for (const comp of extraction.components) {
      if (comp.pinLabels.length > 1) {
        shorts.push({
          type: 'LABEL_CONFLICT',
          nets: comp.pinLabels,
          componentId: comp.componentId,
          reason: `Conductive island ${comp.componentId} carries conflicting net labels: ${comp.pinLabels.join(', ')}.`,
          suggestedCorrection: `Break unintended metal/via connection between ${comp.pinLabels.join(' and ')}.`,
        });
      }
    }
  }

  const passed =
    shorts.length === 0 &&
    opens.length === 0 &&
    deviceMismatches.length === 0 &&
    extraction.danglingVias.length === 0;

  return {
    status: passed ? 'PASS' : 'FAIL',
    passed,
    classification: label,
    scopeDisclosure:
      'Educational polygon connectivity and bounded MOS channel extraction. Not full transistor SPICE LVS with parameter/LPE property checking.',
    shorts,
    opens,
    deviceMismatches,
    danglingVias: extraction.danglingVias,
    extractedComponents: extraction.components,
    extractedDevices: extraction.extractedDevices,
  };
}
