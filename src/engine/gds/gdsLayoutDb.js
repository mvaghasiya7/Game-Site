/**
 * gdsLayoutDb.js
 * ==============
 * Versioned internal educational layout database schema (`pd-gds-layout/v1`),
 * coordinate/shape/hierarchy/resource validators, and immutable mutation helpers.
 *
 * Uses integer database units (default 1 DBU = 1 nm) for shapes and transforms.
 */

import { isSimplePolygon } from './gdsGeometry.js';
import {
  DEFAULT_UNITS,
  EDU_LAYER_STACK,
  MAX_ABS_DBU,
  SYNTHETIC_RULE_DECK,
  TECH_PROFILE_ID,
  resolveLayerSpec,
} from './gdsTechnology.js';

export const GDS_LAYOUT_FORMAT_ID = 'pd-gds-layout';
export const GDS_LAYOUT_SCHEMA_VERSION = 1;

export const LAYOUT_LIMITS = Object.freeze({
  MAX_CELLS: 200,
  MAX_SHAPES_PER_CELL: 4000,
  MAX_INSTANCES_PER_CELL: 500,
  MAX_POLYGON_VERTICES: 1024,
  MAX_HIERARCHY_DEPTH: 16,
  MAX_AREF_INSTANCES: 2500,
  MAX_EXPANDED_SHAPES: 20000,
});

function isValidIntCoord(val) {
  return typeof val === 'number' && Number.isFinite(val) && Number.isInteger(val) && Math.abs(val) <= MAX_ABS_DBU;
}

function stripClosingDuplicateVertex(points) {
  if (!Array.isArray(points) || points.length < 2) return points || [];
  const first = points[0];
  const last = points[points.length - 1];
  if (first && last && first.x === last.x && first.y === last.y) {
    return points.slice(0, -1);
  }
  return points;
}

function checkPolygonValid(points) {
  if (!Array.isArray(points) || points.length < 3) {
    return 'Polygon must have at least 3 vertices.';
  }
  if (points.length > LAYOUT_LIMITS.MAX_POLYGON_VERTICES) {
    return `Polygon vertex count (${points.length}) exceeds limit (${LAYOUT_LIMITS.MAX_POLYGON_VERTICES}).`;
  }
  if (points.some(p => !p)) return "Missing polygon vertex.";
  const clean = stripClosingDuplicateVertex(points);
  if (clean.length < 3) return 'Polygon must have at least 3 distinct vertices.';

  for (let i = 0; i < clean.length; i++) {
    const p = clean[i];
    if (!p || !isValidIntCoord(p.x) || !isValidIntCoord(p.y)) {
      return `Polygon vertex #${i} has non-integer or out-of-range coordinates.`;
    }
    const q = clean[(i + 1) % clean.length];
    if (p.x === q.x && p.y === q.y) {
      return `Polygon has zero-length consecutive edge at vertex #${i}.`;
    }
  }
  if (!isSimplePolygon(clean)) return 'Polygon is degenerate or self-intersects.';
  return null;
}

/**
 * Normalize layer identity on a shape or text object.
 */
export function resolveShapeLayerInfo(shape) {
  const byKey = shape?.layerKey ? resolveLayerSpec(shape.layerKey) : null;
  const byNum = Number.isInteger(shape?.gdsLayer) ? resolveLayerSpec(shape.gdsLayer) : null;
  const spec = byKey || byNum;
  const datatype = Number.isInteger(shape?.datatype) ? shape.datatype : (spec?.datatype ?? 0);
  return {
    layerKey: shape?.layerKey || spec?.key || `L${shape?.gdsLayer ?? 0}`,
    gdsLayer: Number.isInteger(shape?.gdsLayer) ? shape.gdsLayer : (spec?.gdsLayer ?? 0),
    datatype,
    spec,
  };
}

/**
 * Create a clean, versioned educational layout database.
 */
export function createLayoutDatabase({
  id = 'edu-layout',
  title = 'Educational ASIC Layout',
  libraryName = 'PD_EDU_LIB',
  topCell = 'TOP',
  technologyId = TECH_PROFILE_ID,
  ruleDeckId = SYNTHETIC_RULE_DECK.ruleDeckId,
  units = DEFAULT_UNITS,
  cells = null,
  referenceNetlist = null,
  educationalNotes = [],
  seededViolations = [],
  metadata = null,
} = {}) {
  const resolvedCells = cells && typeof cells === 'object' ? JSON.parse(JSON.stringify(cells)) : {
    [topCell]: { name: topCell, shapes: [], instances: [], texts: [] },
  };
  return {
    formatId: GDS_LAYOUT_FORMAT_ID,
    schemaVersion: GDS_LAYOUT_SCHEMA_VERSION,
    id,
    title,
    libraryName,
    topCell,
    technologyId,
    ruleDeckId,
    units: {
      userUnitName: units.userUnitName || 'um',
      userUnitInMeters: units.userUnitInMeters ?? DEFAULT_UNITS.userUnitInMeters,
      dbuPerUm: units.dbuPerUm ?? DEFAULT_UNITS.dbuPerUm,
      dbuInMeters: units.dbuInMeters ?? DEFAULT_UNITS.dbuInMeters,
      gridDbu: units.gridDbu ?? DEFAULT_UNITS.gridDbu,
    },
    cells: resolvedCells,
    referenceNetlist: referenceNetlist ? JSON.parse(JSON.stringify(referenceNetlist)) : null,
    educationalNotes: [...educationalNotes],
    seededViolations: [...seededViolations],
    ...(metadata ? { metadata: JSON.parse(JSON.stringify(metadata)) } : {}),
  };
}

export function cloneLayoutDatabase(db) {
  return JSON.parse(JSON.stringify(db));
}

/**
 * Detect cyclic instance references starting from any cell.
 */
export function detectHierarchyCycles(cells) {
  const visiting = new Set();
  const visited = new Set();
  const cycles = [];

  function dfs(cellName, stack) {
    if (visiting.has(cellName)) {
      const idx = stack.indexOf(cellName);
      cycles.push(stack.slice(idx).concat(cellName).join(' -> '));
      return;
    }
    if (visited.has(cellName)) return;
    visiting.add(cellName);
    const cell = cells?.[cellName];
    for (const inst of Array.isArray(cell?.instances) ? cell.instances : []) {
      if (inst?.cellName && cells[inst.cellName]) {
        dfs(inst.cellName, [...stack, inst.cellName]);
      }
    }
    visiting.delete(cellName);
    visited.add(cellName);
  }

  for (const name of Object.keys(cells || {})) {
    dfs(name, [name]);
  }
  return cycles;
}

/**
 * Rigorously validate a layout database for malformed geometry, missing cells,
 * cyclic hierarchy, unsupported values, and resource bounds.
 *
 * @returns {{ isValid: boolean, errors: string[], warnings: string[] }}
 */
export function validateLayoutDatabase(db) {
  const errors = [];
  const warnings = [];

  if (!db || typeof db !== 'object' || Array.isArray(db)) {
    return { isValid: false, errors: ['Layout database must be a non-null object.'], warnings };
  }
  if (db.schemaVersion != null && db.schemaVersion !== GDS_LAYOUT_SCHEMA_VERSION) errors.push('Unsupported layout schema version.');
  if (!Number.isFinite(db.units?.userUnitInMeters) || db.units.userUnitInMeters <= 0 ||
      Math.abs(db.units.dbuPerUm * db.units.dbuInMeters - 1e-6) > 1e-14) errors.push('Invalid or inconsistent layout unit scale.');
  function checkLayer(item) {
    const { spec, gdsLayer, datatype } = resolveShapeLayerInfo(item);
    if ((item.gdsLayer !== undefined && item.gdsLayer !== gdsLayer) ||
        (item.datatype !== undefined && item.datatype !== datatype) ||
        gdsLayer < 0 || gdsLayer > 65535 || datatype < 0 || datatype > 65535 ||
        (spec && (spec.gdsLayer !== gdsLayer || (item.layerKey && item.layerKey !== spec.key)))) {
      errors.push('Invalid or conflicting layer and datatype for ' + (item.id || item.text || 'geometry'));
    }
  }
  if (!db.units || !Number.isFinite(db.units.dbuPerUm) || db.units.dbuPerUm <= 0) {
    errors.push('Layout database must define positive finite units.dbuPerUm.');
  }
  if (!db.units || !Number.isFinite(db.units.dbuInMeters) || db.units.dbuInMeters <= 0) {
    errors.push('Layout database must define positive finite units.dbuInMeters.');
  }
  if (!db.cells || typeof db.cells !== 'object' || Array.isArray(db.cells)) {
    errors.push('Layout database must define a cells dictionary.');
    return { isValid: false, errors, warnings };
  }

  const cellNames = Object.keys(db.cells);
  if (cellNames.length === 0) {
    errors.push('Layout database must define at least one cell.');
  }
  if (cellNames.length > LAYOUT_LIMITS.MAX_CELLS) {
    errors.push(`Cell count (${cellNames.length}) exceeds limit (${LAYOUT_LIMITS.MAX_CELLS}).`);
  }
  if (!db.topCell || !db.cells[db.topCell]) {
    errors.push(`Top cell "${db.topCell}" is missing from cells dictionary.`);
  }

  for (const cellName of cellNames) {
    const cell = db.cells[cellName];
    if (!cell || typeof cell !== 'object') {
      errors.push(`Cell "${cellName}" must be an object.`);
      continue;
    }

    for (const field of ['shapes', 'instances', 'texts']) {
      if (cell[field] !== undefined && !Array.isArray(cell[field])) errors.push(cellName + '.' + field + ' must be an array.');
    }
    const ids = new Set();
    for (const list of [cell.shapes, cell.instances, cell.texts]) {
      if (!Array.isArray(list)) continue;
      for (const item of list) {
        if (!item?.id) continue;
        if (ids.has(item.id)) errors.push('Duplicate object ID in ' + cellName + ' — ' + item.id);
        ids.add(item.id);
      }
    }
    const shapes = Array.isArray(cell.shapes) ? cell.shapes : [];
    const instances = Array.isArray(cell.instances) ? cell.instances : [];
    const texts = Array.isArray(cell.texts) ? cell.texts : [];

    if (shapes.length > LAYOUT_LIMITS.MAX_SHAPES_PER_CELL) {
      errors.push(`Cell "${cellName}" shape count exceeds ${LAYOUT_LIMITS.MAX_SHAPES_PER_CELL}.`);
    }
    if (instances.length > LAYOUT_LIMITS.MAX_INSTANCES_PER_CELL) {
      errors.push(`Cell "${cellName}" instance count exceeds ${LAYOUT_LIMITS.MAX_INSTANCES_PER_CELL}.`);
    }

    shapes.forEach((shape, sIdx) => {
      if (!shape || typeof shape !== 'object') {
        errors.push(`Cell "${cellName}" shape #${sIdx} is invalid.`);
        return;
      }
      checkLayer(shape);
      const { gdsLayer, datatype } = resolveShapeLayerInfo(shape);
      if (!Number.isInteger(gdsLayer) || gdsLayer < 0 || gdsLayer > 65535) {
        errors.push(`Shape "${shape.id || sIdx}" in "${cellName}" has invalid GDS layer: ${gdsLayer}.`);
      }
      if (!Number.isInteger(datatype) || datatype < 0 || datatype > 65535) {
        errors.push(`Shape "${shape.id || sIdx}" in "${cellName}" has invalid datatype: ${datatype}.`);
      }
      if (shape.type === 'rect') {
        if (!isValidIntCoord(shape.x1) || !isValidIntCoord(shape.y1) || !isValidIntCoord(shape.x2) || !isValidIntCoord(shape.y2)) {
          errors.push(`Rectangle "${shape.id || sIdx}" in "${cellName}" has invalid integer coordinates.`);
        } else if (shape.x2 <= shape.x1 || shape.y2 <= shape.y1) {
          errors.push(`Rectangle "${shape.id || sIdx}" in "${cellName}" has non-positive dimensions.`);
        }
      } else if (shape.type === 'polygon') {
        const polyErr = checkPolygonValid(shape.points);
        if (polyErr) errors.push(`Polygon "${shape.id || sIdx}" in "${cellName}": ${polyErr}`);
      } else if (shape.type === 'path') {
        if (!Array.isArray(shape.points) || shape.points.length < 2) {
          errors.push(`Path "${shape.id || sIdx}" in "${cellName}" must have at least 2 points.`);
        } else {
          if (shape.points.length > LAYOUT_LIMITS.MAX_POLYGON_VERTICES ||
              !shape.points.some(p => p?.x !== shape.points[0]?.x || p?.y !== shape.points[0]?.y))
            errors.push('Path exceeds the vertex limit or has zero length.');
          shape.points.forEach((pt, pIdx) => {
            if (!pt || !isValidIntCoord(pt.x) || !isValidIntCoord(pt.y)) {
              errors.push(`Path "${shape.id || sIdx}" vertex #${pIdx} in "${cellName}" has invalid integer coords.`);
            }
          });
        }
        if (!isValidIntCoord(shape.width) || shape.width <= 0) {
          errors.push(`Path "${shape.id || sIdx}" in "${cellName}" must have positive integer width.`);
        }
        const ptType = shape.pathType ?? 0;
        if (![0, 1, 2].includes(ptType)) {
          errors.push(`Path "${shape.id || sIdx}" has unsupported pathType ${ptType} (supported: 0, 1, 2).`);
        }
      } else {
        errors.push(`Unsupported shape type "${shape.type}" in "${cellName}".`);
      }
    });

    instances.forEach((inst, iIdx) => {
      if (!inst || typeof inst !== 'object') {
        errors.push(`Instance #${iIdx} in "${cellName}" is invalid.`);
        return;
      }
      if (!inst.cellName || !db.cells[inst.cellName]) {
        errors.push(`Instance "${inst.id || iIdx}" in "${cellName}" references missing cell "${inst.cellName}".`);
      }
      if (!isValidIntCoord(inst.x) || !isValidIntCoord(inst.y)) {
        errors.push(`Instance "${inst.id || iIdx}" in "${cellName}" has invalid placement coordinate.`);
      }
      const angle = inst.angle ?? 0;
      if (!Number.isFinite(angle)) {
        errors.push(`Instance "${inst.id || iIdx}" in "${cellName}" has non-finite rotation angle.`);
      } else if (((angle % 90) + 90) % 90 !== 0) {
        warnings.push(`Instance "${inst.id || iIdx}" uses non-orthogonal angle (${angle} deg); Manhattan grid rules may fail.`);
      }
      const mag = inst.mag ?? 1;
      if (!Number.isFinite(mag) || mag <= 0) {
        errors.push(`Instance "${inst.id || iIdx}" has invalid magnification ${mag}.`);
      } else if (mag !== 1) {
        warnings.push(`Instance "${inst.id || iIdx}" has non-unit magnification (${mag}); non-1x scaling is flagged as scaled cell.`);
      }
      if (inst.type === 'aref') {
        const cols = inst.cols ?? 1;
        const rows = inst.rows ?? 1;
        if (!Number.isInteger(cols) || cols <= 0 || !Number.isInteger(rows) || rows <= 0) {
          errors.push(`AREF "${inst.id || iIdx}" must have positive integer rows and cols.`);
        } else if (cols * rows > LAYOUT_LIMITS.MAX_AREF_INSTANCES) {
          errors.push(`AREF "${inst.id || iIdx}" expands to ${cols * rows} instances (limit ${LAYOUT_LIMITS.MAX_AREF_INSTANCES}).`);
        }
        if (!isValidIntCoord(inst.colStepX ?? 0) || !isValidIntCoord(inst.colStepY ?? 0) ||
            !isValidIntCoord(inst.rowStepX ?? 0) || !isValidIntCoord(inst.rowStepY ?? 0)) {
          errors.push(`AREF "${inst.id || iIdx}" has invalid step vector.`);
        }
      } else if (inst.type !== 'sref') {
        errors.push(`Unsupported instance type "${inst.type}" in "${cellName}".`);
      }
    });

    texts.forEach((txt, tIdx) => {
      if (!txt || typeof txt !== 'object') {
        errors.push(`Text #${tIdx} in "${cellName}" is invalid.`);
        return;
      }
      checkLayer(txt);
      if (!isValidIntCoord(txt.x) || !isValidIntCoord(txt.y)) {
        errors.push(`Text "${txt.text || tIdx}" in "${cellName}" has invalid integer coordinates.`);
      }
      if (typeof txt.text !== 'string' || !txt.text.trim()) {
        errors.push(`Text #${tIdx} in "${cellName}" must have non-empty string text.`);
      }
    });
  }

  const cycles = detectHierarchyCycles(db.cells);
  if (!errors.length && !cycles.length) {
    // Charge repeated empty cells and labels too, before building the UI tree.
    const costs = new Map();
    function cost(name) {
      if (costs.has(name)) return costs.get(name);
      const cell = db.cells[name];
      let size = 1 + (cell.shapes?.length || 0) + (cell.texts?.length || 0);
      let depth = 1;
      for (const inst of cell.instances || []) {
        const child = cost(inst.cellName);
        const copies = inst.type === 'aref' ? (inst.cols ?? 1) * (inst.rows ?? 1) : 1;
        size += copies * child.size;
        depth = Math.max(depth, child.depth + 1);
      }
      const result = { size, depth };
      costs.set(name, result);
      return result;
    }
    for (const name of Object.keys(db.cells)) {
      const { size, depth } = cost(name);
      if (size > LAYOUT_LIMITS.MAX_EXPANDED_SHAPES || depth > LAYOUT_LIMITS.MAX_HIERARCHY_DEPTH)
        errors.push('Expanded hierarchy exceeds object or depth limit in ' + name);
    }
  }
  for (const cycle of cycles) {
    errors.push(`Cyclic cell hierarchy detected: ${cycle}`);
  }

  return {
    isValid: errors.length === 0,
    errors,
    warnings,
  };
}

/**
 * Helper to create normalized cell rectangle shapes cleanly in integer DBU.
 */
export function makeRect(id, layerKey, x1, y1, x2, y2, extra = {}) {
  const spec = EDU_LAYER_STACK[layerKey] || resolveLayerSpec(layerKey);
  return {
    id,
    type: 'rect',
    layerKey: spec?.key || layerKey,
    gdsLayer: spec?.gdsLayer ?? extra.gdsLayer ?? 0,
    datatype: extra.datatype ?? spec?.datatype ?? 0,
    x1: Math.min(Math.round(x1), Math.round(x2)),
    y1: Math.min(Math.round(y1), Math.round(y2)),
    x2: Math.max(Math.round(x1), Math.round(x2)),
    y2: Math.max(Math.round(y1), Math.round(y2)),
    ...extra,
  };
}

export function makePath(id, layerKey, points, width, extra = {}) {
  const spec = EDU_LAYER_STACK[layerKey] || resolveLayerSpec(layerKey);
  return {
    id,
    type: 'path',
    layerKey: spec?.key || layerKey,
    gdsLayer: spec?.gdsLayer ?? extra.gdsLayer ?? 0,
    datatype: extra.datatype ?? spec?.datatype ?? 0,
    points: points.map((p) => ({ x: Math.round(p.x), y: Math.round(p.y) })),
    width: Math.round(width),
    pathType: extra.pathType ?? 0,
    ...extra,
  };
}

export function makeText(id, layerKey, x, y, text, extra = {}) {
  const spec = EDU_LAYER_STACK[layerKey] || resolveLayerSpec(layerKey);
  return {
    id,
    layerKey: spec?.key || layerKey,
    gdsLayer: spec?.gdsLayer ?? extra.gdsLayer ?? 0,
    datatype: extra.datatype ?? spec?.pinDatatype ?? 20,
    x: Math.round(x),
    y: Math.round(y),
    text: String(text),
    purpose: extra.purpose || 'pin',
  };
}
