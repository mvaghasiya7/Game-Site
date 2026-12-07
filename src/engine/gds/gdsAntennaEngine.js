/**
 * gdsAntennaEngine.js
 * ===================
 * Technically grounded Educational Plasma-Charging Antenna Verification engine.
 *
 * Simplified Educational Ratio:
 *   Antenna Ratio = Exposed Conductor Area on Etch Stage Layer / Connected Gate Oxide Area
 *
 * Explicit Scope & Fabrication Disclosures:
 * - Real foundry antenna rule decks check layer-specific partial ratios, cumulative additive
 *   ratios across BEOL steps, sidewall perimeter ratios (perimeter * metal thickness),
 *   and PDK-calibrated diode area curves.
 * - Here, diffusion/diode protection is evaluated explicitly by whether an active diffusion diode path
 *   is ALREADY physically connected at or below the active metal etch stage (NOT by subtracting
 *   an arbitrary number from the geometric ratio), and routing jumpers are modeled physically by
 *   splitting long lower-metal tracks up onto higher metal layers etched later!
 */

import {
  bboxesDisjointWithMargin,
  polygonsIntersect,
  unionAreaPolygons,
  supportsGateExtraction,
} from './gdsGeometry.js';
import { flattenLayout } from './gdsHierarchy.js';
import { extractDiffIslandsAndChannels } from './gdsConnectivityEngine.js';
import { SYNTHETIC_RULE_DECK, dbu2ToUm2, dbuToUm } from './gdsTechnology.js';
import { validateLayoutDatabase } from './gdsLayoutDb.js';

export const ANTENNA_MODEL_DISCLOSURE =
  'Simplified educational area-ratio model (Exposed Conductor Area / Connected Gate Oxide Area). ' +
  'Actual foundry signoff includes layer-specific partial/cumulative ratios, sidewall perimeter ratios, process sequence ordering, and diode area tables.';

/**
 * Evaluate standalone educational antenna ratio parameters with strict boundary validation.
 */
export function evaluateEducationalAntenna({
  metalAreaUm2,
  gateAreaUm2,
  maxAllowedRatio = 300,
  layerKey = 'M2',
  hasDiodeAtOrBelowStage = false,
  jumperSplitFactor = 1,
}) {
  const mArea = Number(metalAreaUm2);
  const gArea = Number(gateAreaUm2);
  const limit = Number(maxAllowedRatio);
  const split = Number(jumperSplitFactor);

  if (!Number.isFinite(mArea) || mArea < 0 || !Number.isFinite(gArea) || gArea <= 0 || !Number.isFinite(limit) || limit <= 0) {
    return {
      isValid: false,
      status: 'FAIL',
      passed: false,
      ratio: 0,
      violation: true,
      diodeRequired: false,
      reason: 'Invalid dimensions: metalAreaUm2 must be >= 0 and gateAreaUm2 / maxAllowedRatio must be > 0.',
      disclosure: ANTENNA_MODEL_DISCLOSURE,
    };
  }
  if (!Number.isFinite(split) || split < 1) {
    return {
      isValid: false,
      status: 'FAIL',
      passed: false,
      ratio: 0,
      violation: true,
      reason: 'jumperSplitFactor must be >= 1.',
      disclosure: ANTENNA_MODEL_DISCLOSURE,
    };
  }

  const exactExposedArea = mArea / split;
  const exactRawRatio = mArea / gArea;
  const exactEffectiveRatio = exactExposedArea / gArea;
  const exposedSegmentAreaUm2 = Number(exactExposedArea.toFixed(4));
  const rawRatio = Number(exactRawRatio.toFixed(2));
  const effectiveSegmentRatio = Number(exactEffectiveRatio.toFixed(2));

  // Threshold exact boundary rule evaluated WITHOUT rounding distortion: <= limit passes; > limit violates
  const ratioExceeded = exactEffectiveRatio > limit;
  // Diode at or below etch stage provides a discharge bleed path per this educational model,
  // unless an explicit insufficient diode area check is modeled.
  const mitigatedByDiode = ratioExceeded && Boolean(hasDiodeAtOrBelowStage);
  const passed = !ratioExceeded || mitigatedByDiode;

  return {
    isValid: true,
    status: passed ? 'PASS' : 'FAIL',
    passed,
    layerKey,
    exposedSegmentAreaUm2,
    gateAreaUm2: gArea,
    rawRatio,
    ratio: effectiveSegmentRatio,
    maxAllowedRatio: limit,
    ratioExceeded,
    mitigatedByDiode,
    diodeRequired: ratioExceeded && !hasDiodeAtOrBelowStage,
    reason: !ratioExceeded
      ? `Clean (${effectiveSegmentRatio} <= ${limit}): Exposed ${layerKey} segment (${exposedSegmentAreaUm2} µm²) within educational ratio budget.`
      : mitigatedByDiode
      ? `Raw ${layerKey} ratio (${effectiveSegmentRatio} > ${limit}) is discharged by a substrate antenna diode connected at/below ${layerKey} etch stage.`
      : `Antenna Violation on ${layerKey}: Ratio ${effectiveSegmentRatio} (${exposedSegmentAreaUm2} µm² / ${gArea} µm²) exceeds educational budget (${limit}).`,
    disclosure: ANTENNA_MODEL_DISCLOSURE,
  };
}

/**
 * Analyze geometric antenna ratios directly from layout polygons at a chosen BEOL fabrication stage.
 * Layers above `targetStage` (e.g. M3 bridge jumpers when evaluating M2 etch) do NOT exist yet during M2 etch!
 */
export function analyzeLayoutAntenna(db, options = {}) {
  const dbVal = validateLayoutDatabase(db);
  if (!dbVal.isValid) {
    return { status: 'FAIL', passed: false, violations: [], netsAnalyzed: [], error: dbVal.errors.join('; ') };
  }

  const targetStage = options.targetStage || 'M2';
  if (!['M1', 'M2', 'M3'].includes(targetStage)) {
    return { status: 'FAIL', passed: false, violations: [], netsAnalyzed: [], error: 'Unsupported antenna stage.' };
  }
  const stageOrder = ['POLY', 'CONTACT', 'M1', 'VIA1', 'M2', 'VIA2', 'M3'];
  const stageIdx = stageOrder.indexOf(targetStage);
  const activeLayers = new Set(stageIdx >= 0 ? stageOrder.slice(0, stageIdx + 1) : ['POLY', 'CONTACT', 'M1', 'VIA1', 'M2']);

  const ruleDeck = options.ruleDeck || SYNTHETIC_RULE_DECK;
  const maxAllowedRatio =
    options.maxAllowedRatio ??
    ruleDeck.rules?.maxAntennaRatio?.[targetStage] ??
    300;
  const dbuPerUm = db.units?.dbuPerUm || 1000;
  const flat = flattenLayout(db);
  const drawing = flat.shapes.filter((s) => s.datatype === 0);

  const byLayer = new Map();
  for (const s of drawing) {
    if (!byLayer.has(s.layerKey)) byLayer.set(s.layerKey, []);
    byLayer.get(s.layerKey).push(s);
  }

  // Gate regions are the POLY ∩ DIFF channels. Every remaining diffusion island, whether a
  // transistor source/drain or a standalone diode, is a reverse-biased junction to the
  // substrate or well, so any of them wired to the net at or below the etch stage bleeds
  // plasma charge (the usual foundry antenna-rule treatment of diffusion connections).
  const diffs = byLayer.get('DIFF') || [];
  const polys = byLayer.get('POLY') || [];
  if (!supportsGateExtraction(diffs, polys)) {
    return { status: 'FAIL', passed: false, violations: [], netsAnalyzed: [], error: 'Unsupported nonrectangular gate or diffusion geometry.' };
  }
  const { diffIslands, channels } = extractDiffIslandsAndChannels(diffs, polys, byLayer.get('NWELL') || []);
  const gateRegions = channels.map((ch) => ({
    polyId: ch.polyId,
    diffId: ch.diffId,
    areaDbu2: ch.areaDbu2,
    bbox: ch.bbox,
    points: ch.points,
  }));
  const diodeDiffs = diffIslands;

  // Build fabrication-stage connected graph up through `targetStage` (excluding upper jumper layers not etched yet!)
  const stageNodes = [];
  for (const lk of ['DIFF', 'POLY', 'M1', 'M2', 'M3']) {
    if (lk !== 'DIFF' && !activeLayers.has(lk)) continue;
    // Diffusion islands exclude the gate channels themselves
    const list = lk === 'DIFF' ? diodeDiffs : (byLayer.get(lk) || []);
    for (const s of list) {
      stageNodes.push({
        idx: stageNodes.length,
        id: s.id,
        layerKey: lk,
        points: s.points,
        bbox: s.bbox,
      });
    }
  }

  const parent = Array.from({ length: stageNodes.length }, (_, i) => i);
  const find = (x) => (parent[x] === x ? x : (parent[x] = find(parent[x])));
  const union = (a, b) => {
    const ra = find(a);
    const rb = find(b);
    if (ra !== rb) parent[rb] = ra;
  };

  for (let i = 0; i < stageNodes.length; i++) {
    for (let j = i + 1; j < stageNodes.length; j++) {
      if (stageNodes[i].layerKey !== stageNodes[j].layerKey) continue;
      if (!bboxesDisjointWithMargin(stageNodes[i].bbox, stageNodes[j].bbox, 0) &&
        polygonsIntersect(stageNodes[i].points, stageNodes[j].points, true)) {
        union(i, j);
      }
    }
  }

  const stageViaRules = [
    { viaLayer: 'CONTACT', lower: ['DIFF', 'POLY'], upper: 'M1' },
    { viaLayer: 'VIA1', lower: ['M1'], upper: 'M2' },
    { viaLayer: 'VIA2', lower: ['M2'], upper: 'M3' },
  ].filter((r) => activeLayers.has(r.viaLayer) && activeLayers.has(r.upper));

  for (const vr of stageViaRules) {
    for (const via of byLayer.get(vr.viaLayer) || []) {
      const lows = stageNodes.filter((n) => vr.lower.includes(n.layerKey) && polygonsIntersect(n.points, via.points, true));
      const ups = stageNodes.filter((n) => n.layerKey === vr.upper && polygonsIntersect(n.points, via.points, true));
      if (lows.length > 0 && ups.length > 0) {
        const anchor = lows[0].idx;
        lows.forEach((n) => union(anchor, n.idx));
        ups.forEach((n) => union(anchor, n.idx));
      }
    }
  }

  // Group stage islands connected to each gate component
  const groups = new Map();
  for (const n of stageNodes) {
    const root = find(n.idx);
    if (!groups.has(root)) groups.set(root, []);
    groups.get(root).push(n);
  }

  const netsAnalyzed = [];
  const violations = [];

  for (const compNodes of groups.values()) {
    const polyIdsInComp = new Set(compNodes.filter((n) => n.layerKey === 'POLY').map((n) => n.id));
    const attachedGates = gateRegions.filter((g) => polyIdsInComp.has(g.polyId));
    if (attachedGates.length === 0) continue;

    const targetShapes = compNodes.filter((n) => n.layerKey === targetStage);
    if (targetShapes.length === 0) continue;

    const exposedAreaDbu2 = unionAreaPolygons(targetShapes.map((s) => s.points));
    const gateAreaDbu2 = unionAreaPolygons(attachedGates.map(g => g.points));
    const hasBleedDiode = compNodes.some((n) => n.layerKey === 'DIFF');

    const scaleSq = dbuPerUm * dbuPerUm;
    const exposedAreaUm2Exact = exposedAreaDbu2 / scaleSq;
    const gateAreaUm2Exact = gateAreaDbu2 / scaleSq;
    const exposedAreaUm2 = dbu2ToUm2(exposedAreaDbu2, dbuPerUm);
    const gateAreaUm2 = dbu2ToUm2(gateAreaDbu2, dbuPerUm);
    const evalRes = evaluateEducationalAntenna({
      metalAreaUm2: exposedAreaUm2Exact,
      gateAreaUm2: gateAreaUm2Exact,
      maxAllowedRatio,
      layerKey: targetStage,
      hasDiodeAtOrBelowStage: hasBleedDiode,
    });

    const netEntry = {
      id: targetShapes.map((s) => s.id).join('+'),
      targetStage,
      exposedAreaUm2,
      gateAreaUm2,
      gateCount: attachedGates.length,
      ratio: evalRes.ratio,
      maxAllowedRatio,
      hasBleedDiode,
      passed: evalRes.passed,
      reason: evalRes.reason,
    };
    netsAnalyzed.push(netEntry);

    if (!evalRes.passed) {
      const lead = targetShapes[0];
      violations.push({
        ruleId: `ANT-${targetStage}-01`,
        ruleCategory: 'Antenna Charging',
        classification: 'ANTENNA_DRC',
        description: `${targetStage} antenna ratio ${evalRes.ratio} > ${maxAllowedRatio}`,
        layer: targetStage,
        geometryIds: targetShapes.map((s) => s.id),
        location: { xUm: dbuToUm(lead.bbox.x1, dbuPerUm), yUm: dbuToUm(lead.bbox.y1, dbuPerUm) },
        requiredValue: maxAllowedRatio,
        measuredValue: evalRes.ratio,
        units: 'ratio',
        explanation:
          `During ${targetStage} plasma etch, ${targetStage} polygon(s) (${exposedAreaUm2} µm²) collect charge wired to gate area ${gateAreaUm2} µm² ` +
          `yielding Antenna Ratio = ${evalRes.ratio} (> limit ${maxAllowedRatio}).`,
        suggestedCorrection:
          `Insert an ${targetStage === 'M2' ? 'M3' : 'upper-metal'} jumper bridge near the gate to split the exposed area during ${targetStage} etch, ` +
          'or shorten the trace / add an antenna diffusion diode at M1.',
      });
    }
  }

  return {
    status: violations.length === 0 ? 'PASS' : 'FAIL',
    passed: violations.length === 0,
    targetStage,
    maxAllowedRatio,
    netsAnalyzed,
    violations,
    disclosure: ANTENNA_MODEL_DISCLOSURE,
  };
}

export const ANTENNA_ETCH_STAGES = Object.freeze(['M1', 'M2', 'M3']);

/**
 * Evaluate every metal etch stage. Each stage sees only the layers fabricated up to it,
 * so a long M1 run, an M2 run and an M3 run are each judged against their own limit.
 */
export function analyzeLayoutAntennaAllStages(db, options = {}) {
  const stages = {};
  const netsAnalyzed = [];
  const violations = [];
  let error = null;
  for (const targetStage of ANTENNA_ETCH_STAGES) {
    const res = analyzeLayoutAntenna(db, { ...options, targetStage });
    stages[targetStage] = res;
    if (res.error && !error) error = res.error;
    netsAnalyzed.push(...(res.netsAnalyzed || []));
    violations.push(...(res.violations || []));
  }
  const passed = !error && violations.length === 0;
  return {
    status: passed ? 'PASS' : 'FAIL',
    passed,
    stagesEvaluated: [...ANTENNA_ETCH_STAGES],
    stages,
    netsAnalyzed,
    violations,
    ...(error ? { error } : {}),
    disclosure: ANTENNA_MODEL_DISCLOSURE,
  };
}
