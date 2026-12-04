/**
 * gdsDrcEngine.js
 * ===============
 * Genuine geometry-driven Educational Design Rule Checking (DRC) engine.
 * Evaluates flattened integer-DBU polygons against PDPlayground-Edu130 synthetic rules.
 *
 * Distinction Guarantee:
 * Strictly separates manufacturing geometric DRC (width, spacing, enclosure, area,
 * grid, endcap, notch, density) from electrical connectivity (shorts/opens/LVS) and timing (STA).
 */

import {
  bboxesDisjointWithMargin,
  checkPolygonEnclosure,
  clipPolygonToRect,
  computeWindowedDensity,
  polygonAreaDbu2,
  polygonBbox,
  polygonMinDistanceDbu,
  polygonsIntersect,
  rectToVertices,
  unionAreaPolygons,
} from './gdsGeometry.js';
import { flattenLayout } from './gdsHierarchy.js';
import { buildMergedRegion, regionEdgePairViolations, regionEnclosureOfRect } from './gdsMergedRegion.js';
import {
  EDU_LAYER_STACK,
  SYNTHETIC_RULE_DECK,
  dbu2ToUm2,
  dbuToUm,
  snapDbuToGrid,
} from './gdsTechnology.js';
import { cloneLayoutDatabase, makeRect, validateLayoutDatabase } from './gdsLayoutDb.js';

function createViolation({
  ruleId,
  ruleCategory,
  description,
  layer,
  geometryIds,
  location,
  witnessSegment = null,
  requiredValue,
  measuredValue,
  units,
  explanation,
  suggestedCorrection,
}) {
  return {
    ruleId,
    ruleCategory,
    classification: 'MANUFACTURING_DRC',
    description,
    layer,
    geometryIds: [...geometryIds],
    location,
    witnessSegment,
    requiredValue,
    measuredValue,
    units,
    explanation,
    suggestedCorrection,
  };
}

function evidenceError(ruleId, description) {
  return createViolation({
    ruleId, description, ruleCategory: 'Coverage', layer: 'Layout', geometryIds: [],
    location: { xUm: 0, yUm: 0 }, explanation: description,
    suggestedCorrection: 'Review drawing layers, units and verification region.',
  });
}

function buildSlidingAxisStarts(min, max, size, step) {
  const last = Math.max(min, max - size);
  const count = Math.ceil((last - min) / step);
  if (!Number.isSafeInteger(count) || count >= 4096) return [];
  return Array.from({ length: count + 1 }, (_, i) => Math.min(last, min + i * step));
}

/**
 * Evaluate stepped sliding-window CMP metal density across one or more layers
 * using exact polygon clipping and union-area computation (never double-counting overlap).
 */
export function evaluateCmpWindowDensity(db, options = {}) {
  const ruleDeck = options.ruleDeck || SYNTHETIC_RULE_DECK;
  const rules = ruleDeck?.rules || SYNTHETIC_RULE_DECK.rules;
  const dbuPerUm = db?.units?.dbuPerUm || 1000;
  const flat = options.preflattened || flattenLayout(db);
  const layers = Array.isArray(options.layers) && options.layers.length > 0
    ? options.layers
    : (db?.metadata?.cmpTargetLayers?.length ? db.metadata.cmpTargetLayers : ['M1', 'M2']);

  const baseRegion = options.regionRect || db?.metadata?.cmpRegionRect || flat.bbox;
  const reportByLayer = {};
  const violations = [];

  for (const layerKey of layers) {
    const deckSpec = rules.densityByLayer?.[layerKey];
    const stackSpec = EDU_LAYER_STACK[layerKey];
    const region = options.singleWindowRect || baseRegion;
    if ((!deckSpec && !stackSpec?.densityWindowDbu) ||
        ![region.x1, region.y1, region.x2, region.y2].every(Number.isFinite) ||
        region.x1 >= region.x2 || region.y1 >= region.y2) {
      violations.push(evidenceError('DRC-DEN-INPUT', 'Unsupported CMP layer or invalid region for ' + layerKey));
      continue;
    }
    const winUm = deckSpec?.windowUm ?? (stackSpec?.densityWindowDbu ? stackSpec.densityWindowDbu / 1000 : rules.densityWindowUm ?? 2.0);
    const stepUm = deckSpec?.stepUm ?? Math.max(0.5, winUm * 0.5);
    const winSizeDbu = Math.max(1, Math.round(winUm * dbuPerUm));
    const stepDbu = Math.max(1, Math.round(stepUm * dbuPerUm));
    const minPct = deckSpec?.minPct ?? stackSpec?.minDensityPct ?? rules.minMetalDensityPct ?? 15;
    const maxPct = deckSpec?.maxPct ?? stackSpec?.maxDensityPct ?? rules.maxMetalDensityPct ?? 75;

    const layerShapes = flat.shapes.filter((s) => s.datatype === 0 && s.layerKey === layerKey);
    const windows = [];

    if (options.singleWindowRect) {
      const r = options.singleWindowRect;
      const wx1 = Math.min(r.x1, r.x2);
      const wy1 = Math.min(r.y1, r.y2);
      const wx2 = Math.max(r.x1, r.x2);
      const wy2 = Math.max(r.y1, r.y2);
      windows.push({ row: 0, col: 0, rect: { x1: wx1, y1: wy1, x2: wx2, y2: wy2 } });
    } else {
      const xStarts = buildSlidingAxisStarts(baseRegion.x1, baseRegion.x2, winSizeDbu, stepDbu);
      const yStarts = buildSlidingAxisStarts(baseRegion.y1, baseRegion.y2, winSizeDbu, stepDbu);
      const count = xStarts.length * yStarts.length;
      if (!count || count > 4096) {
        violations.push(evidenceError('DRC-DEN-LIMIT', 'CMP exceeds 4096 windows per layer. Select a smaller region.'));
        continue;
      }
      for (let row = 0; row < yStarts.length; row++) {
        for (let col = 0; col < xStarts.length; col++) {
          windows.push({
            row,
            col,
            rect: { x1: xStarts[col], y1: yStarts[row], x2: xStarts[col] + winSizeDbu, y2: yStarts[row] + winSizeDbu },
          });
        }
      }
    }

    const windowMetrics = [];
    for (const w of windows) {
      const { rect, row, col } = w;
      const winAreaDbu2 = Math.max(1, (rect.x2 - rect.x1) * (rect.y2 - rect.y1));
      const allClipped = [];
      const sigClipped = [];
      const fillClipped = [];
      const overlappingIds = [];
      let naiveSumDbu2 = 0;

      for (const sh of layerShapes) {
        if (bboxesDisjointWithMargin(sh.bbox, rect, -1)) continue;
        const clipped = clipPolygonToRect(sh.points, rect);
        if (clipped.length < 3) continue;
        const polyArea = polygonAreaDbu2(clipped);
        if (polyArea <= 0) continue;
        naiveSumDbu2 += polyArea;
        allClipped.push(clipped);
        overlappingIds.push(sh.id);
        const isFill = sh.purpose === 'dummy-fill' || String(sh.sourceShapeId || sh.id || '').startsWith('FILL_');
        if (isFill) fillClipped.push(clipped);
        else sigClipped.push(clipped);
      }

      const unionAreaDbu2 = unionAreaPolygons(allClipped);
      const signalAreaDbu2 = unionAreaPolygons(sigClipped);
      const fillUnionAreaDbu2 = unionAreaPolygons(fillClipped);
      const exactDensityPct = (unionAreaDbu2 / winAreaDbu2) * 100;
      const densityPct = Number(exactDensityPct.toFixed(2));
      const signalPct = Number(((signalAreaDbu2 / winAreaDbu2) * 100).toFixed(2));
      const fillOnlyPct = Number((Math.max(0, unionAreaDbu2 - signalAreaDbu2) / winAreaDbu2 * 100).toFixed(2));
      const status = exactDensityPct < minPct
        ? 'LOW_DENSITY'
        : exactDensityPct > maxPct
        ? 'HIGH_DENSITY'
        : 'PASS';

      const metric = {
        id: `${layerKey}_W_${row}_${col}`,
        row,
        col,
        rect,
        x1Um: dbuToUm(rect.x1, dbuPerUm),
        y1Um: dbuToUm(rect.y1, dbuPerUm),
        x2Um: dbuToUm(rect.x2, dbuPerUm),
        y2Um: dbuToUm(rect.y2, dbuPerUm),
        windowAreaUm2: dbu2ToUm2(winAreaDbu2, dbuPerUm),
        unionAreaDbu2,
        unionAreaUm2: dbu2ToUm2(unionAreaDbu2, dbuPerUm),
        signalAreaUm2: dbu2ToUm2(signalAreaDbu2, dbuPerUm),
        fillAreaUm2: dbu2ToUm2(fillUnionAreaDbu2, dbuPerUm),
        naiveSumAreaUm2: dbu2ToUm2(naiveSumDbu2, dbuPerUm),
        overlapSavingsUm2: dbu2ToUm2(Math.max(0, naiveSumDbu2 - unionAreaDbu2), dbuPerUm),
        densityPct,
        exactDensityPct,
        signalPct,
        fillOnlyPct,
        status,
        geometryIds: overlappingIds,
      };
      windowMetrics.push(metric);

      if (status !== 'PASS') {
        violations.push(createViolation({
          ruleId: `DRC-DEN-${layerKey}`,
          ruleCategory: 'Windowed CMP Density',
          description: `${layerKey} window (${metric.x1Um}, ${metric.y1Um})–(${metric.x2Um}, ${metric.y2Um}) µm density ${densityPct}% outside [${minPct}%, ${maxPct}%]`,
          layer: layerKey,
          geometryIds: overlappingIds,
          location: { xUm: metric.x1Um, yUm: metric.y1Um },
          requiredValue: `${minPct}% - ${maxPct}%`,
          measuredValue: `${densityPct}%`,
          units: '%',
          explanation: status === 'LOW_DENSITY'
            ? `Pattern density ${densityPct}% (< ${minPct}% min) risks oxide dishing during CMP planarization.`
            : `Pattern density ${densityPct}% (> ${maxPct}% max) risks dielectric erosion / over-polishing during CMP.`,
          suggestedCorrection: status === 'LOW_DENSITY'
            ? `Insert DRC-clean floating dummy metal fill on ${layerKey} inside (${metric.x1Um}..${metric.x2Um}, ${metric.y1Um}..${metric.y2Um}) µm.`
            : `Remove excess dummy fill or slot wide ${layerKey} metal in (${metric.x1Um}..${metric.x2Um}, ${metric.y1Um}..${metric.y2Um}) µm.`,
        }));
      }
    }

    const regionRectClip = {
      x1: baseRegion.x1,
      y1: baseRegion.y1,
      x2: Math.max(baseRegion.x1 + winSizeDbu, baseRegion.x2),
      y2: Math.max(baseRegion.y1 + winSizeDbu, baseRegion.y2),
    };
    const overall = computeWindowedDensity(layerShapes.map((s) => s.points), regionRectClip);
    const failedWindows = windowMetrics.filter((m) => m.status !== 'PASS');
    const minObservedPct = windowMetrics.length ? Math.min(...windowMetrics.map((m) => m.densityPct)) : 0;
    const maxObservedPct = windowMetrics.length ? Math.max(...windowMetrics.map((m) => m.densityPct)) : 0;
    const meanDensityPct = windowMetrics.length
      ? Number((windowMetrics.reduce((acc, m) => acc + m.densityPct, 0) / windowMetrics.length).toFixed(2))
      : 0;

    reportByLayer[layerKey] = {
      layerKey,
      windowUm: winUm,
      stepUm,
      minPct,
      maxPct,
      passed: failedWindows.length === 0,
      windowCount: windowMetrics.length,
      failedWindowCount: failedWindows.length,
      lowWindowCount: failedWindows.filter((m) => m.status === 'LOW_DENSITY').length,
      highWindowCount: failedWindows.filter((m) => m.status === 'HIGH_DENSITY').length,
      minObservedPct,
      maxObservedPct,
      meanDensityPct,
      overallDensityPct: overall.densityPct,
      overallUnionAreaUm2: dbu2ToUm2(overall.unionAreaDbu2, dbuPerUm),
      windows: windowMetrics,
    };
  }

  return {
    passed: violations.length === 0,
    ruleDeckId: ruleDeck.ruleDeckId,
    layers: reportByLayer,
    violations,
  };
}

/**
 * Generate DRC-aware floating dummy metal fill tiles into low-density windows of topCell.
 * Enforces keepout >= deck keepoutDbu from signal shapes, fill spacing >= dummyGapDbu,
 * exact manufacturing grid alignment, and upper density safety margin.
 */
export function generateDrcAwareDummyFill(db, {
  layerKey = 'M2',
  regionRect = null,
  targetDensityPct = null,
  ruleDeck = SYNTHETIC_RULE_DECK,
  prefix = `FILL_${layerKey}_`,
  maxTiles = 96,
} = {}) {
  const nextDb = cloneLayoutDatabase(db);
  const topCell = nextDb.cells?.[nextDb.topCell];
  if (!topCell) return { db: nextDb, addedCount: 0, addedShapes: [], report: null };

  const rules = ruleDeck?.rules || SYNTHETIC_RULE_DECK.rules;
  if (nextDb.units.dbuPerUm !== 1000) throw new Error('Automatic fill requires a 1 nm DBU layout.');
  const gridDbu = rules.gridDbu || 5;
  const deckSpec = rules.densityByLayer?.[layerKey] || {};
  const minPct = deckSpec.minPct ?? rules.minMetalDensityPct ?? 15;
  const maxPct = deckSpec.maxPct ?? rules.maxMetalDensityPct ?? 75;
  const target = targetDensityPct ?? Math.min(maxPct - 10, minPct + 12);

  const flat = flattenLayout(nextDb);
  const baseRegion = regionRect || nextDb.metadata?.cmpRegionRect || flat.bbox;
  const baseSignalShapes = flat.shapes
    .filter((s) => s.datatype === 0 && s.layerKey === layerKey && !(s.purpose === 'dummy-fill' || String(s.sourceShapeId || '').startsWith('FILL_')));
  const existingFillShapes = flat.shapes
    .filter((s) => s.datatype === 0 && s.layerKey === layerKey && (s.purpose === 'dummy-fill' || String(s.sourceShapeId || '').startsWith('FILL_')));

  const minSpacingDbu = rules.minSpacingDbu?.[layerKey] ?? 140;
  const minWidthDbu = rules.minWidthDbu?.[layerKey] ?? 140;
  const minAreaDbu2 = rules.minAreaDbu2?.[layerKey] ?? 40_000;
  const minSquareSide = Math.ceil(Math.sqrt(minAreaDbu2));
  const keepoutDbu = Math.max(minSpacingDbu + 20, deckSpec.keepoutDbu ?? minSpacingDbu + 60);
  const gapDbu = Math.max(minSpacingDbu + 20, deckSpec.dummyGapDbu ?? minSpacingDbu + 40);
  const baseTileDbu = snapDbuToGrid(deckSpec.dummyTileDbu ?? 400, gridDbu);
  const fineTileDbu = snapDbuToGrid(Math.max(minWidthDbu + 100, minSquareSide + 40, Math.round(baseTileDbu * 0.65)), gridDbu);
  const microTileDbu = snapDbuToGrid(Math.max(minWidthDbu + 60, minSquareSide + 20), gridDbu);

  const addedShapes = [];
  const placedPolys = existingFillShapes.map((s) => ({ points: s.points, bbox: s.bbox }));

  let report = evaluateCmpWindowDensity(nextDb, { layers: [layerKey], regionRect: baseRegion, ruleDeck, preflattened: flat });
  if (!report.layers[layerKey]) throw new Error(report.violations[0]?.description || 'Cannot evaluate fill windows.');
  let counter = topCell.shapes.filter((s) => String(s.id || '').startsWith(prefix)).length + 1;

  const passes = [
    { tileSize: baseTileDbu, stepScale: 1, minKeepout: keepoutDbu, minGap: gapDbu, fineScan: false },
    { tileSize: fineTileDbu, stepScale: 1, minKeepout: keepoutDbu, minGap: gapDbu, fineScan: false },
    { tileSize: microTileDbu, stepScale: 0.5, minKeepout: minSpacingDbu + 20, minGap: minSpacingDbu + 20, fineScan: true },
  ];

  for (const pass of passes) {
    if (report.layers[layerKey]?.passed) break;
    const { tileSize, stepScale, minKeepout, minGap, fineScan } = pass;
    const pitch = tileSize + minGap;
    const scanStep = snapDbuToGrid(Math.max(gridDbu * 10, Math.round(pitch * stepScale)), gridDbu);

    for (let y = snapDbuToGrid(baseRegion.y1, gridDbu); y + tileSize <= baseRegion.y2; y += scanStep) {
      for (let x = snapDbuToGrid(baseRegion.x1, gridDbu); x + tileSize <= baseRegion.x2; x += scanStep) {
        if (addedShapes.length >= maxTiles) break;
        const candRect = { x1: x, y1: y, x2: x + tileSize, y2: y + tileSize };
        const candPts = rectToVertices(candRect);

        // Find overlapping CMP windows that still need density improvement without exceeding maxPct - 8
        const layerWins = report.layers[layerKey]?.windows || [];
        const overlappingWins = layerWins.filter((w) => !bboxesDisjointWithMargin(candRect, w.rect, -1));
        if (overlappingWins.length === 0) continue;
        const needsDensity = fineScan
          ? overlappingWins.some((w) => w.status === 'LOW_DENSITY' || w.exactDensityPct < minPct + 3)
          : overlappingWins.some((w) => w.exactDensityPct < target);
        if (!needsDensity) continue;

        const candAreaRatioEstimate = overlappingWins.every((w) => {
          const wArea = (w.rect.x2 - w.rect.x1) * (w.rect.y2 - w.rect.y1);
          const tilePct = ((tileSize * tileSize) / wArea) * 100;
          return w.exactDensityPct + tilePct <= maxPct - 8;
        });
        if (!candAreaRatioEstimate) continue;

        let blocked = false;
        for (const sig of baseSignalShapes) {
          if (bboxesDisjointWithMargin(candRect, sig.bbox, minKeepout - 1)) continue;
          if (polygonMinDistanceDbu(candPts, sig.points).distance < minKeepout) {
            blocked = true;
            break;
          }
        }
        if (blocked) continue;

        for (const f of placedPolys) {
          if (bboxesDisjointWithMargin(candRect, f.bbox, minGap - 1)) continue;
          if (polygonMinDistanceDbu(candPts, f.points).distance < minGap) {
            blocked = true;
            break;
          }
        }
        if (blocked) continue;

        let id;
        do { id = prefix + counter++; } while (topCell.shapes.some(s => s.id === id));
        const shape = makeRect(id, layerKey, candRect.x1, candRect.y1, candRect.x2, candRect.y2, {
          datatype: 0,
          purpose: 'dummy-fill',
        });
        topCell.shapes.push(shape);
        addedShapes.push(shape);
        placedPolys.push({ points: candPts, bbox: candRect });

        // Each next candidate must see the density added by the previous tile.
        report = evaluateCmpWindowDensity(nextDb, { layers: [layerKey], regionRect: baseRegion, ruleDeck });
        if (report.layers[layerKey]?.passed) break;
      }
      if (addedShapes.length >= maxTiles || report.layers[layerKey]?.passed) break;
    }
    report = evaluateCmpWindowDensity(nextDb, { layers: [layerKey], regionRect: baseRegion, ruleDeck });
  }

  return {
    db: nextDb,
    addedCount: addedShapes.length,
    addedShapes,
    report,
  };
}

/**
 * Evaluate synthetic educational DRC rules over a layout database.
 */
export function runEducationalDrc(db, options = {}) {
  const dbVal = validateLayoutDatabase(db);
  if (!dbVal.isValid) {
    return {
      status: 'FAIL',
      passed: false,
      ruleDeckId: options.ruleDeck?.ruleDeckId || SYNTHETIC_RULE_DECK.ruleDeckId,
      disclaimer: SYNTHETIC_RULE_DECK.disclaimer,
      violationCount: dbVal.errors.length,
      violations: dbVal.errors.map((err, idx) => createViolation({
        ruleId: `DRC-SCHEMA-${idx + 1}`,
        ruleCategory: 'Schema Validity',
        description: 'Invalid layout geometry or hierarchy',
        layer: 'ALL',
        geometryIds: [],
        location: { xUm: 0, yUm: 0 },
        requiredValue: 'Valid layout DB',
        measuredValue: err,
        units: 'schema',
        explanation: err,
        suggestedCorrection: 'Correct invalid coordinates, dimensions, or cell references.',
      })),
      metrics: { flatShapeCount: 0 },
    };
  }

  const ruleDeck = options.ruleDeck || SYNTHETIC_RULE_DECK;
  const rules = ruleDeck.rules || SYNTHETIC_RULE_DECK.rules;
  const dbuPerUm = db.units?.dbuPerUm || 1000;
  const scale = dbuPerUm / 1000;
  const gridNm = rules.gridDbu || ruleDeck.gridDbu || 5;
  const gridDbu = gridNm * scale;
  const isOnGrid = value => Math.abs(value / gridDbu - Math.round(value / gridDbu)) <= 1e-8;
  const scaled = (value, power = 1) => value == null ? undefined : value * scale ** power;
  const flat = flattenLayout(db);
  const violations = [];

  // Separate physical drawing polygons (datatype 0) from non-mask annotations
  const drawingByLayer = new Map();
  for (const s of flat.shapes) {
    if (s.datatype !== 0) continue;
    if (!drawingByLayer.has(s.layerKey)) drawingByLayer.set(s.layerKey, []);
    drawingByLayer.get(s.layerKey).push(s);
  }

  if (!drawingByLayer.size) violations.push(evidenceError('DRC-EMPTY', 'No physical drawing geometry.'));
  for (const item of [...flat.shapes, ...flat.texts]) {
    if (!Object.hasOwn(EDU_LAYER_STACK, item.layerKey) || ![0, 16, 20].includes(item.datatype)) {
      violations.push(evidenceError('DRC-MAPPING', 'Unsupported layer or purpose on ' + item.id));
    }
  }

  // 1. Manufacturing Grid Check on all physical mask vertices (uses centerline for tessellated round-cap PATHs)
  for (const s of flat.shapes) {
    if (s.datatype !== 0) continue;
    const ptsToCheck = s.type === 'path' && s.rawShape?.pathType === 1 && Array.isArray(s.centerlinePoints)
      ? s.centerlinePoints
      : s.points;
    for (const pt of ptsToCheck) {
      if (!isOnGrid(pt.x) || !isOnGrid(pt.y)) {
        violations.push(createViolation({
          ruleId: 'DRC-GRID-01',
          ruleCategory: 'Manufacturing Grid',
          description: `Off-grid coordinate (must snap to ${dbuToUm(gridDbu, dbuPerUm)} µm grid)`,
          layer: s.layerKey,
          geometryIds: [s.id],
          location: { xUm: dbuToUm(pt.x, dbuPerUm), yUm: dbuToUm(pt.y, dbuPerUm) },
          witnessSegment: { a: pt, b: pt },
          requiredValue: `${gridNm} nm grid multiple`,
          measuredValue: `(${dbuToUm(pt.x, dbuPerUm)}, ${dbuToUm(pt.y, dbuPerUm)}) µm`,
          units: 'nm',
          explanation: `Mask photomask writers snap vertices onto the ${gridNm} nm manufacturing grid. Coordinate (${pt.x}, ${pt.y}) DBU is off-grid.`,
          suggestedCorrection: `Snap "${s.id}" vertices onto multiples of ${gridNm} nm (${dbuToUm(gridDbu, dbuPerUm)} µm).`,
        }));
        break;
      }
    }
  }

  // 2. Per-layer Minimum Width, Spacing/Notch and Island Minimum Area on MERGED geometry.
  //    Same-layer drawing shapes are evaluated as their union (KLayout Region semantics):
  //    abutting or overlapping shapes form one piece of metal, so internal edges never create
  //    width or spacing errors, and narrow necks that only exist in the union are found.
  const regions = new Map();
  for (const [layerKey, shapes] of drawingByLayer.entries()) regions.set(layerKey, buildMergedRegion(shapes));

  const reportPairs = (pairs, layerKey, kind, limit) => {
    // One violation per contributing shape set; keep the closest witness.
    const grouped = new Map();
    for (const pr of pairs) {
      const ids = Array.from(new Set([...pr.e1.shapeIds, ...pr.e2.shapeIds])).sort();
      const ruleId = kind === 'width' ? `DRC-W-${layerKey}` : pr.sameIsland ? `DRC-NOTCH-${layerKey}` : `DRC-S-${layerKey}`;
      const key = ruleId + '|' + ids.join('|');
      const prev = grouped.get(key);
      if (!prev || pr.distance < prev.pr.distance) grouped.set(key, { pr, ids, ruleId });
    }
    const ordered = Array.from(grouped.values()).sort((u, v) => u.pr.distance - v.pr.distance);
    for (const { pr, ids, ruleId } of ordered) {
      const reqUm = dbuToUm(limit, dbuPerUm);
      const measUm = dbuToUm(Number(pr.distance.toFixed(4)), dbuPerUm);
      const deltaUm = Number((reqUm - measUm).toFixed(4));
      const names = ids.map((id) => `"${id}"`).join(', ');
      const witnessSegment = { a: pr.witnessA, b: pr.witnessB };
      const location = { xUm: dbuToUm(pr.witnessA.x, dbuPerUm), yUm: dbuToUm(pr.witnessA.y, dbuPerUm) };
      if (kind === 'width') {
        violations.push(createViolation({
          ruleId,
          ruleCategory: 'Minimum Width',
          description: `${layerKey} minimum width < ${reqUm} µm`,
          layer: layerKey,
          geometryIds: ids,
          location,
          witnessSegment,
          requiredValue: reqUm,
          measuredValue: measUm,
          units: 'µm',
          explanation: `Merged ${layerKey} metal formed by ${names} is ${measUm} µm wide here, below the ${reqUm} µm minimum printable width (shortfall: ${deltaUm} µm). Narrow traces suffer photolithography pinching.`,
          suggestedCorrection: `Widen the merged ${layerKey} shape at the marked location by at least +${deltaUm} µm (covering only part of a thin wire leaves the uncovered part too narrow).`,
        }));
      } else {
        const notch = ruleId.startsWith('DRC-NOTCH');
        violations.push(createViolation({
          ruleId,
          ruleCategory: notch ? 'Concave Notch Spacing' : 'Minimum Spacing',
          description: notch ? `${layerKey} internal notch spacing < ${reqUm} µm` : `${layerKey} spacing < ${reqUm} µm`,
          layer: layerKey,
          geometryIds: ids,
          location,
          witnessSegment,
          requiredValue: reqUm,
          measuredValue: measUm,
          units: 'µm',
          explanation: notch
            ? `A notch in merged ${layerKey} metal (${names}) is ${measUm} µm wide (minimum: ${reqUm} µm).`
            : `Gap between ${names} on ${layerKey} is ${measUm} µm (< ${reqUm} µm required). Required additional separation: ${deltaUm} µm.`,
          suggestedCorrection: notch
            ? `Fill the notch or widen it to >= ${reqUm} µm.`
            : `Move the shapes apart (or narrow one edge within width limits) by +${deltaUm} µm.`,
        }));
      }
    }
  };

  for (const [layerKey, region] of regions.entries()) {
    const minW = scaled(rules.minWidthDbu?.[layerKey]);
    const minS = scaled(rules.minSpacingDbu?.[layerKey]);
    const minA = scaled(rules.minAreaDbu2?.[layerKey], 2);

    if (typeof minW === 'number') reportPairs(regionEdgePairViolations(region, minW, 'width'), layerKey, 'width', minW);
    if (typeof minS === 'number') reportPairs(regionEdgePairViolations(region, minS, 'space'), layerKey, 'space', minS);

    // 2c. Connected-Island Minimum Area (true geometric union area prevents false splits)
    if (typeof minA === 'number') {
      for (const island of region.islands) {
        const unionDbu2 = unionAreaPolygons(island.map((x) => x.pts));
        if (unionDbu2 < minA - 1e-3) {
          const reqUm2 = dbu2ToUm2(minA, dbuPerUm);
          const measUm2 = dbu2ToUm2(unionDbu2, dbuPerUm);
          violations.push(createViolation({
            ruleId: `DRC-A-${layerKey}`,
            ruleCategory: 'Minimum Area',
            description: `${layerKey} island area < ${reqUm2} µm²`,
            layer: layerKey,
            geometryIds: island.map((x) => x.id),
            location: { xUm: dbuToUm(island[0].bbox.x1, dbuPerUm), yUm: dbuToUm(island[0].bbox.y1, dbuPerUm) },
            requiredValue: reqUm2,
            measuredValue: measUm2,
            units: 'µm²',
            explanation: `Isolated ${layerKey} polygon island measures ${measUm2} µm² (< ${reqUm2} µm² minimum). Undersized islands lift off during chemical-mechanical polishing.`,
            suggestedCorrection: `Extend length or width of "${island[0].id}" until area >= ${reqUm2} µm².`,
          }));
        }
      }
    }
  }

  // 3. Via & Contact Enclosure Checks against the MERGED landing layers
  const viaRules = rules.viaEnclosureDbu || {};
  const emptyRegion = buildMergedRegion([]);
  const enclosureBy = (layerKeys, via, minDbu) => {
    let best = null;
    for (const lk of layerKeys) {
      const region = regions.get(lk) || emptyRegion;
      const rectLike = Math.abs(via.areaDbu2 - via.bbox.width * via.bbox.height) <= 1e-6;
      let res;
      if (rectLike) {
        res = regionEnclosureOfRect(region, via.points, Math.max(minDbu * 4, 1));
      } else {
        // Non-rectangular cuts: fall back to the best single enclosing shape.
        res = { covered: false, overlaps: false, minEnclosureDbu: 0, witnessSegment: null, shapeIds: [] };
        for (const p of region.polys) {
          if (!polygonsIntersect(p.pts, via.points, true)) continue;
          res.overlaps = true;
          res.shapeIds.push(p.id);
          const enc = checkPolygonEnclosure(p.pts, via.points);
          if (enc.isEnclosed && (!res.covered || enc.minEnclosureDbu > res.minEnclosureDbu)) {
            res = { ...res, covered: true, minEnclosureDbu: enc.minEnclosureDbu, witnessSegment: enc.witnessSegment };
          }
        }
      }
      res.layerKey = lk;
      const rank = (r) => (r.covered ? 2 : r.overlaps ? 1 : 0);
      if (!best || rank(res) > rank(best) || (rank(res) === rank(best) && res.minEnclosureDbu > best.minEnclosureDbu)) best = res;
    }
    return best;
  };

  for (const [viaLayer, cfg] of Object.entries(viaRules)) {
    const lowerMin = scaled(cfg.lowerMinDbu);
    const upperMin = scaled(cfg.upperMinDbu);
    for (const via of drawingByLayer.get(viaLayer) || []) {
      for (const [which, layers, minDbu, label] of [
        ['LOW', cfg.lowerLayers, lowerMin, cfg.lowerLayers.join('/')],
        ['UP', [cfg.upperLayer], upperMin, cfg.upperLayer],
      ]) {
        const res = enclosureBy(layers, via, minDbu);
        if (res.covered && res.minEnclosureDbu >= minDbu - 1e-4) continue;
        const reqUm = dbuToUm(minDbu, dbuPerUm);
        const measUm = res.covered ? dbuToUm(Math.max(0, res.minEnclosureDbu), dbuPerUm) : 0;
        const explanation = !res.overlaps
          ? `${viaLayer} cut "${via.id}" has no overlapping ${label} ${which === 'LOW' ? 'pad underneath' : 'landing pad above it'}.`
          : !res.covered
          ? `${viaLayer} cut "${via.id}" is only partly covered by ${label}; part of the cut has no landing metal.`
          : `${viaLayer} cut "${via.id}" enclosure by ${label} is ${measUm} µm (required >= ${reqUm} µm).${which === 'LOW' ? ' Misalignment risks resistive/open contacts.' : ''}`;
        violations.push(createViolation({
          ruleId: `DRC-ENC-${viaLayer}-${which}`,
          ruleCategory: 'Via/Contact Enclosure',
          description: `${viaLayer} missing/insufficient enclosure by ${label}`,
          layer: viaLayer,
          geometryIds: [via.id, ...res.shapeIds],
          location: { xUm: dbuToUm(via.bbox.x1, dbuPerUm), yUm: dbuToUm(via.bbox.y1, dbuPerUm) },
          witnessSegment: res.witnessSegment,
          requiredValue: reqUm,
          measuredValue: measUm,
          units: 'µm',
          explanation,
          suggestedCorrection: which === 'LOW'
            ? `Expand or center the ${label} shape around "${via.id}" with >= ${reqUm} µm margin on all 4 sides.`
            : `Widen or extend ${label} over "${via.id}" to achieve >= ${reqUm} µm enclosure on all edges.`,
        }));
      }
    }
  }

  // 4. Poly Endcap Required Overlap & Prohibited Contact-on-Gate Check
  const diffShapes = drawingByLayer.get('DIFF') || [];
  const polyShapes = drawingByLayer.get('POLY') || [];
  const contactShapes = drawingByLayer.get('CONTACT') || [];
  const minEndcap = scaled(rules.minPolyEndcapDbu ?? 60);

  for (const poly of polyShapes) {
    for (const diff of diffShapes) {
      if (!polygonsIntersect(poly.points, diff.points, false)) continue;
      // Check orthogonal gate channel extension past DIFF edges
      const isVerticalGate = poly.bbox.height >= poly.bbox.width || (poly.bbox.y1 <= diff.bbox.y1 && poly.bbox.y2 >= diff.bbox.y2);
      const isHorizontalGate = poly.bbox.x1 <= diff.bbox.x1 && poly.bbox.x2 >= diff.bbox.x2 && !isVerticalGate;
      let extA = 0;
      let extB = 0;
      if (isVerticalGate) {
        extA = diff.bbox.y1 - poly.bbox.y1;
        extB = poly.bbox.y2 - diff.bbox.y2;
      } else if (isHorizontalGate) {
        extA = diff.bbox.x1 - poly.bbox.x1;
        extB = poly.bbox.x2 - diff.bbox.x2;
      }
      const minActualEndcap = Math.min(extA, extB);
      if (minActualEndcap < minEndcap) {
        const reqUm = dbuToUm(minEndcap, dbuPerUm);
        const measUm = dbuToUm(Math.max(0, minActualEndcap), dbuPerUm);
        violations.push(createViolation({
          ruleId: 'DRC-POLY-ENDCAP',
          ruleCategory: 'Required Gate Overlap',
          description: `Poly gate extension beyond DIFF < ${reqUm} µm`,
          layer: 'POLY',
          geometryIds: [poly.id, diff.id],
          location: { xUm: dbuToUm(poly.bbox.x1, dbuPerUm), yUm: dbuToUm(poly.bbox.y1, dbuPerUm) },
          requiredValue: reqUm,
          measuredValue: measUm,
          units: 'µm',
          explanation: `Polysilicon gate "${poly.id}" extends only ${measUm} µm beyond active diffusion "${diff.id}" (minimum ${reqUm} µm). Insufficient endcap shorts Source to Drain.`,
          suggestedCorrection: `Extend "${poly.id}" past both edges of "${diff.id}" by >= ${reqUm} µm.`,
        }));
      }

      // Prohibited Overlap: CONTACT must not land inside active gate channel (POLY ∩ DIFF)
      const gateBox = {
        x1: Math.max(poly.bbox.x1, diff.bbox.x1),
        y1: Math.max(poly.bbox.y1, diff.bbox.y1),
        x2: Math.min(poly.bbox.x2, diff.bbox.x2),
        y2: Math.min(poly.bbox.y2, diff.bbox.y2),
      };
      if (gateBox.x2 > gateBox.x1 && gateBox.y2 > gateBox.y1) {
        const gateVerts = [
          { x: gateBox.x1, y: gateBox.y1 }, { x: gateBox.x2, y: gateBox.y1 },
          { x: gateBox.x2, y: gateBox.y2 }, { x: gateBox.x1, y: gateBox.y2 },
        ];
        for (const co of contactShapes) {
          if (polygonsIntersect(co.points, gateVerts, false)) {
            violations.push(createViolation({
              ruleId: 'DRC-CO-ON-GATE',
              ruleCategory: 'Prohibited Overlap',
              description: 'Contact cut illegally placed inside active transistor gate region',
              layer: 'CONTACT',
              geometryIds: [co.id, poly.id, diff.id],
              location: { xUm: dbuToUm(co.bbox.x1, dbuPerUm), yUm: dbuToUm(co.bbox.y1, dbuPerUm) },
              requiredValue: '0 overlap with channel',
              measuredValue: 'Contact intersects POLY ∩ DIFF',
              units: 'geometry',
              explanation: `Placing CONTACT "${co.id}" directly over a transistor channel damages the thin gate oxide and shorts terminals.`,
              suggestedCorrection: `Move CONTACT "${co.id}" onto active diffusion away from the gate or onto poly field extension.`,
            }));
          }
        }
      }
    }
  }

  // 5. Optional Windowed CMP Density Check (enabled when requested or metadata specifies requireCmpDensity: true)
  let densityReport = {};
  if (options.checkDensity) {
    const cmpEval = evaluateCmpWindowDensity(db, {
      ruleDeck,
      preflattened: flat,
      layers: options.densityLayers || (options.densityLayer ? [options.densityLayer] : db?.metadata?.cmpTargetLayers || ['M1', 'M2']),
      regionRect: options.densityRegionRect || db?.metadata?.cmpRegionRect,
      singleWindowRect: options.densityWindowRect || null,
    });
    densityReport = cmpEval.layers;
    violations.push(...cmpEval.violations);
  }

  return {
    status: violations.length === 0 ? 'PASS' : 'FAIL',
    passed: violations.length === 0,
    ruleDeckId: ruleDeck.ruleDeckId,
    disclaimer: ruleDeck.disclaimer,
    violationCount: violations.length,
    violations,
    densityReport,
    metrics: {
      flatShapeCount: flat.shapes.length,
      drawingShapeCount: flat.shapes.filter((s) => s.datatype === 0).length,
      layoutBboxUm: {
        x1: dbuToUm(flat.bbox.x1, dbuPerUm),
        y1: dbuToUm(flat.bbox.y1, dbuPerUm),
        x2: dbuToUm(flat.bbox.x2, dbuPerUm),
        y2: dbuToUm(flat.bbox.y2, dbuPerUm),
      },
    },
  };
}
