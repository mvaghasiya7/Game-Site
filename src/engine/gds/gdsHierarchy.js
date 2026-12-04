/**
 * gdsHierarchy.js
 * ===============
 * Hierarchy tree inspection, 2D affine coordinate transformations (`STRANS`),
 * `SREF`/`AREF` expansion, and flat geometry compilation for verification and rendering.
 *
 * Transformation order matches the GDSII Stream specification:
 *   1. Reflection across X-axis (y' = -y) when `reflectX` is true
 *   2. Magnification scaling (`mag`)
 *   3. Counter-clockwise rotation (`angle` degrees)
 *   4. Translation (`x`, `y` in DBU)
 */

import {
  cleanPolygonVertices,
  ensureCCW,
  isSimplePolygon,
  pathToPolygonVertices,
  pathToSegmentPolygons,
  polygonAreaDbu2,
  polygonBbox,
  rectToVertices,
} from './gdsGeometry.js';
import { LAYOUT_LIMITS, resolveShapeLayerInfo } from './gdsLayoutDb.js';

/**
 * Build a 2D affine transform matrix [a, b, tx, c, d, ty]:
 *   x' = a*x + b*y + tx
 *   y' = c*x + d*y + ty
 */
export function buildTransformMatrix({ x = 0, y = 0, angle = 0, reflectX = false, mag = 1 } = {}) {
  const rad = (angle * Math.PI) / 180;
  const cos = Math.abs(Math.cos(rad)) < 1e-12 ? 0 : Math.cos(rad);
  const sin = Math.abs(Math.sin(rad)) < 1e-12 ? 0 : Math.sin(rad);
  const ry = reflectX ? -1 : 1;

  return {
    a: cos * mag,
    b: -sin * mag * ry,
    tx: x,
    c: sin * mag,
    d: cos * mag * ry,
    ty: y,
  };
}

export function identityMatrix() {
  return { a: 1, b: 0, tx: 0, c: 0, d: 1, ty: 0 };
}

export function composeMatrices(parent, child) {
  return {
    a: parent.a * child.a + parent.b * child.c,
    b: parent.a * child.b + parent.b * child.d,
    tx: parent.a * child.tx + parent.b * child.ty + parent.tx,
    c: parent.c * child.a + parent.d * child.c,
    d: parent.c * child.b + parent.d * child.d,
    ty: parent.c * child.tx + parent.d * child.ty + parent.ty,
  };
}

export function transformPoint(pt, m) {
  const x = m.a * pt.x + m.b * pt.y + m.tx;
  const y = m.c * pt.x + m.d * pt.y + m.ty;
  // Preserve exact integers whenever transform keeps coordinates integral
  const rx = Math.abs(x - Math.round(x)) < 1e-9 ? Math.round(x) : Number(x.toFixed(4));
  const ry = Math.abs(y - Math.round(y)) < 1e-9 ? Math.round(y) : Number(y.toFixed(4));
  return { x: rx, y: ry };
}

/**
 * Expand single placement transforms for either SREF or AREF instances.
 * For AREF, GDSII records store total array displacements across cols/rows,
 * while our JSON schema stores per-column (`colStepX, colStepY`) and per-row
 * (`rowStepX, rowStepY`) pitch vectors cleanly.
 */
export function expandInstancePlacements(inst) {
  const baseAngle = inst.angle ?? 0;
  const reflectX = Boolean(inst.reflectX);
  const mag = inst.mag ?? 1;

  if (inst.type !== 'aref') {
    return [{
      suffix: '',
      col: 0,
      row: 0,
      matrix: buildTransformMatrix({ x: inst.x, y: inst.y, angle: baseAngle, reflectX, mag }),
    }];
  }

  const cols = Math.max(1, inst.cols ?? 1);
  const rows = Math.max(1, inst.rows ?? 1);
  const colStepX = inst.colStepX ?? 0;
  const colStepY = inst.colStepY ?? 0;
  const rowStepX = inst.rowStepX ?? 0;
  const rowStepY = inst.rowStepY ?? 0;

  const placements = [];
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      placements.push({
        suffix: `[${c},${r}]`,
        col: c,
        row: r,
        matrix: buildTransformMatrix({
          x: inst.x + c * colStepX + r * rowStepX,
          y: inst.y + c * colStepY + r * rowStepY,
          angle: baseAngle,
          reflectX,
          mag,
        }),
      });
    }
  }
  return placements;
}

/**
 * Compile hierarchy tree metadata starting from `topCell` for browser navigation & reporting.
 */
export function buildHierarchyTree(db, topCellName = null) {
  const rootName = topCellName || db?.topCell;
  const visitedGuard = new Set();

  function walkCell(cellName, depth = 0, instanceId = 'TOP', meta = {}) {
    const cell = db?.cells?.[cellName];
    if (!cell) {
      return { id: instanceId, cellName, missing: true, depth, children: [], shapeCount: 0 };
    }
    if (visitedGuard.has(`${cellName}@${depth}`) || depth > LAYOUT_LIMITS.MAX_HIERARCHY_DEPTH) {
      return { id: instanceId, cellName, depth, truncated: true, children: [], shapeCount: 0 };
    }
    const children = [];
    for (const inst of cell.instances || []) {
      const childCount = inst.type === 'aref' ? (inst.cols || 1) * (inst.rows || 1) : 1;
      children.push(walkCell(inst.cellName, depth + 1, inst.id || inst.cellName, {
        instanceType: inst.type,
        arrayCount: childCount,
        x: inst.x,
        y: inst.y,
        angle: inst.angle ?? 0,
        reflectX: Boolean(inst.reflectX),
      }));
    }
    return {
      id: instanceId,
      cellName,
      depth,
      shapeCount: (cell.shapes || []).length,
      textCount: (cell.texts || []).length,
      children,
      ...meta,
    };
  }

  return walkCell(rootName);
}

/**
 * Recursively flatten a hierarchical cell tree into world-space polygons, texts,
 * and instance bounding boxes with full source lineage tracking.
 */
export function flattenLayout(db, { topCell = null, maxShapes = LAYOUT_LIMITS.MAX_EXPANDED_SHAPES, maxDepth = LAYOUT_LIMITS.MAX_HIERARCHY_DEPTH } = {}) {
  const rootName = topCell || db?.topCell;
  if (!db?.cells?.[rootName]) {
    throw new Error(`Cannot flatten missing topCell "${rootName}".`);
  }

  const flatShapes = [];
  const flatTexts = [];
  const flatInstances = [];
  let totalBbox = { x1: Infinity, y1: Infinity, x2: -Infinity, y2: -Infinity };

  const expandBbox = (b) => {
    if (!b || b.width <= 0 || b.height <= 0) return;
    totalBbox.x1 = Math.min(totalBbox.x1, b.x1);
    totalBbox.y1 = Math.min(totalBbox.y1, b.y1);
    totalBbox.x2 = Math.max(totalBbox.x2, b.x2);
    totalBbox.y2 = Math.max(totalBbox.y2, b.y2);
  };

  function visit(cellName, currentMatrix, pathStack, activeCells, depth) {
    if (depth > maxDepth) {
      throw new Error(`Hierarchy depth exceeded limit (${maxDepth}) at "${cellName}".`);
    }
    if (activeCells.has(cellName)) {
      throw new Error(`Cyclic cell reference detected involving "${cellName}".`);
    }
    const cell = db.cells[cellName];
    if (!cell) {
      throw new Error(`Referenced child cell "${cellName}" does not exist.`);
    }
    activeCells.add(cellName);

    const instancePathStr = pathStack.join('/');

    for (const shape of cell.shapes || []) {
      if (flatShapes.length >= maxShapes) {
        throw new Error(`Flattened geometry count exceeded limit (${maxShapes}).`);
      }
      let localPolys = [];
      if (shape.type === 'rect') {
        localPolys = [rectToVertices(shape)];
      } else if (shape.type === 'polygon') {
        localPolys = [cleanPolygonVertices(shape.points || [])];
      } else if (shape.type === 'path') {
        const miter = pathToPolygonVertices(shape.points || [], shape.width || 0, shape.pathType ?? 0);
        if (isSimplePolygon(miter)) {
          localPolys = [miter];
        } else {
          localPolys = pathToSegmentPolygons(shape.points || [], shape.width || 0, shape.pathType ?? 0);
        }
      }

      const layerInfo = resolveShapeLayerInfo(shape);
      const baseId = pathStack.length > 1 ? `${instancePathStr}:${shape.id}` : shape.id;

      const worldCenterPts = shape.type === 'path'
        ? (shape.points || []).map((pt) => transformPoint(pt, currentMatrix))
        : null;
      const instMag = Math.hypot(currentMatrix.a, currentMatrix.c) || 1;

      localPolys.forEach((localPts, segIdx) => {
        if (!localPts || localPts.length < 3) return;
        if (flatShapes.length >= maxShapes) {
          throw new Error(`Flattened geometry count exceeded limit (${maxShapes}).`);
        }
        const worldPts = ensureCCW(localPts.map((pt) => transformPoint(pt, currentMatrix)));
        const bbox = polygonBbox(worldPts);
        expandBbox(bbox);

        flatShapes.push({
          id: localPolys.length > 1 ? `${baseId}#seg${segIdx}` : baseId,
          sourceShapeId: shape.id,
          sourceCell: cellName,
          isTopLevel: depth === 0,
          instancePath: instancePathStr,
          type: shape.type,
          layerKey: layerInfo.layerKey,
          gdsLayer: layerInfo.gdsLayer,
          datatype: layerInfo.datatype,
          purpose: shape.purpose || (layerInfo.datatype === 20 ? 'pin' : 'drawing'),
          points: worldPts,
          centerlinePoints: worldCenterPts,
          effectiveMag: instMag,
          bbox,
          areaDbu2: polygonAreaDbu2(worldPts),
          rawShape: shape,
        });
      });
    }

    for (const txt of cell.texts || []) {
      const worldPt = transformPoint({ x: txt.x, y: txt.y }, currentMatrix);
      const layerInfo = resolveShapeLayerInfo(txt);
      flatTexts.push({
        id: pathStack.length > 1 ? `${instancePathStr}:${txt.id}` : txt.id,
        sourceTextId: txt.id,
        sourceCell: cellName,
        instancePath: instancePathStr,
        layerKey: layerInfo.layerKey,
        gdsLayer: layerInfo.gdsLayer,
        datatype: layerInfo.datatype,
        x: worldPt.x,
        y: worldPt.y,
        text: txt.text,
        purpose: txt.purpose || 'pin',
      });
    }

    for (const inst of cell.instances || []) {
      const placements = expandInstancePlacements(inst);
      for (const pl of placements) {
        const nextMat = composeMatrices(currentMatrix, pl.matrix);
        const childLabel = `${inst.id || inst.cellName}${pl.suffix}`;
        const childOrigin = transformPoint({ x: 0, y: 0 }, nextMat);
        flatInstances.push({
          id: pathStack.length > 1 ? `${instancePathStr}/${childLabel}` : childLabel,
          cellName: inst.cellName,
          type: inst.type,
          origin: childOrigin,
          angle: inst.angle ?? 0,
          reflectX: Boolean(inst.reflectX),
          mag: inst.mag ?? 1,
          matrix: nextMat,
        });
        visit(inst.cellName, nextMat, [...pathStack, childLabel], activeCells, depth + 1);
      }
    }

    activeCells.delete(cellName);
  }

  visit(rootName, identityMatrix(), [rootName], new Set(), 0);

  if (totalBbox.x1 === Infinity) {
    totalBbox = { x1: 0, y1: 0, x2: 1000, y2: 1000, width: 1000, height: 1000 };
  } else {
    totalBbox.width = totalBbox.x2 - totalBbox.x1;
    totalBbox.height = totalBbox.y2 - totalBbox.y1;
  }

  return {
    topCell: rootName,
    shapes: flatShapes,
    texts: flatTexts,
    instances: flatInstances,
    bbox: totalBbox,
  };
}
