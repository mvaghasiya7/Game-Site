/**
 * gdsGeometry.js
 * ==============
 * Pure computational geometry engine for GDSII physical verification.
 * Operates in exact integer database units (DBU) where possible, avoiding
 * bounding-box approximations for general polygon area, union density,
 * intersection, spacing, containment, and enclosure checks.
 */

const EPS = 1e-9;

export function cleanPolygonVertices(points) {
  if (!Array.isArray(points) || points.length === 0) return [];
  const dedup = [];
  for (const pt of points) {
    if (!pt || !Number.isFinite(pt.x) || !Number.isFinite(pt.y)) continue;
    const prev = dedup[dedup.length - 1];
    if (!prev || Math.abs(prev.x - pt.x) > EPS || Math.abs(prev.y - pt.y) > EPS) {
      dedup.push({ x: pt.x, y: pt.y });
    }
  }
  if (dedup.length > 1) {
    const first = dedup[0];
    const last = dedup[dedup.length - 1];
    if (Math.abs(first.x - last.x) <= EPS && Math.abs(first.y - last.y) <= EPS) {
      dedup.pop();
    }
  }
  return dedup;
}

export function rectToVertices(rect) {
  const x1 = Math.min(rect.x1, rect.x2);
  const x2 = Math.max(rect.x1, rect.x2);
  const y1 = Math.min(rect.y1, rect.y2);
  const y2 = Math.max(rect.y1, rect.y2);
  return [
    { x: x1, y: y1 },
    { x: x2, y: y1 },
    { x: x2, y: y2 },
    { x: x1, y: y2 },
  ];
}

// The educational transistor and antenna models intersect axis-aligned boxes.
export function supportsGateExtraction(diffs, polys) {
  const rectangular = s => s.areaDbu2 === s.bbox.width * s.bbox.height;
  return diffs.every(rectangular) && polys.every(p => rectangular(p) ||
    !diffs.some(d => polygonsIntersect(d.points, p.points, false)));
}

/** Twice the signed area, subject to floating-point precision. */
export function signedPolygonArea2(points) {
  const pts = cleanPolygonVertices(points);
  if (pts.length < 3) return 0;
  // Translate before multiplying to retain small areas at large offsets.
  const origin = pts[0];
  let sum = 0;
  for (let i = 1; i + 1 < pts.length; i++) {
    const a = pts[i];
    const b = pts[i + 1];
    sum += (a.x - origin.x) * (b.y - origin.y) - (b.x - origin.x) * (a.y - origin.y);
  }
  return sum;
}

export function ensureCCW(points) {
  const pts = cleanPolygonVertices(points);
  if (signedPolygonArea2(pts) < 0) return [...pts].reverse();
  return pts;
}

export function polygonAreaDbu2(points) {
  return Math.abs(signedPolygonArea2(points)) / 2;
}

export function polygonPerimeterDbu(points) {
  const pts = cleanPolygonVertices(points);
  if (pts.length < 2) return 0;
  let total = 0;
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i];
    const b = pts[(i + 1) % pts.length];
    total += Math.hypot(b.x - a.x, b.y - a.y);
  }
  return total;
}

export function polygonBbox(points) {
  const pts = cleanPolygonVertices(points);
  if (pts.length === 0) return { x1: 0, y1: 0, x2: 0, y2: 0, width: 0, height: 0 };
  let x1 = Infinity, y1 = Infinity, x2 = -Infinity, y2 = -Infinity;
  for (const p of pts) {
    if (p.x < x1) x1 = p.x;
    if (p.y < y1) y1 = p.y;
    if (p.x > x2) x2 = p.x;
    if (p.y > y2) y2 = p.y;
  }
  return { x1, y1, x2, y2, width: x2 - x1, height: y2 - y1 };
}

export function bboxesDisjointWithMargin(boxA, boxB, margin = 0) {
  return (
    boxA.x2 + margin < boxB.x1 - EPS ||
    boxB.x2 + margin < boxA.x1 - EPS ||
    boxA.y2 + margin < boxB.y1 - EPS ||
    boxB.y2 + margin < boxA.y1 - EPS
  );
}

/**
 * Convert a single segment (a -> b) of width `width` and extension `startExt`, `endExt` into 4 CCW vertices.
 */
function segmentQuad(a, b, width, startExt = 0, endExt = 0) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const len = Math.hypot(dx, dy);
  if (len <= EPS) return [];
  const ux = dx / len;
  const uy = dy / len;
  const nx = -uy;
  const ny = ux;
  const hw = width / 2;

  const p0 = { x: a.x - ux * startExt - nx * hw, y: a.y - uy * startExt - ny * hw };
  const p1 = { x: b.x + ux * endExt - nx * hw, y: b.y + uy * endExt - ny * hw };
  const p2 = { x: b.x + ux * endExt + nx * hw, y: b.y + uy * endExt + ny * hw };
  const p3 = { x: a.x - ux * startExt + nx * hw, y: a.y - uy * startExt + ny * hw };
  return ensureCCW([p0, p1, p2, p3]);
}

function intersectInfiniteLines(p1, p2, p3, p4) {
  const a1 = p2.y - p1.y;
  const b1 = p1.x - p2.x;
  const c1 = a1 * p1.x + b1 * p1.y;
  const a2 = p4.y - p3.y;
  const b2 = p3.x - p4.x;
  const c2 = a2 * p3.x + b2 * p3.y;
  const det = a1 * b2 - a2 * b1;
  if (Math.abs(det) <= 1e-6) return null;
  return {
    x: (b2 * c1 - b1 * c2) / det,
    y: (a1 * c2 - a2 * c1) / det,
  };
}

function buildRoundCapArc(center, radius, startAngleRad, steps = 16) {
  const pts = [];
  for (let k = 1; k < steps; k++) {
    const theta = startAngleRad + (Math.PI * k) / steps;
    pts.push({
      x: center.x + radius * Math.cos(theta),
      y: center.y + radius * Math.sin(theta),
    });
  }
  return pts;
}

function buildRoundCapDisk(center, dir, sign, radius, steps = 16) {
  const thetaCenter = Math.atan2(dir.y * sign, dir.x * sign);
  const pts = [{ x: center.x, y: center.y }];
  for (let k = 0; k <= steps; k++) {
    const theta = thetaCenter - Math.PI / 2 + (Math.PI * k) / steps;
    pts.push({
      x: Math.round((center.x + radius * Math.cos(theta)) * 1000) / 1000,
      y: Math.round((center.y + radius * Math.sin(theta)) * 1000) / 1000,
    });
  }
  return ensureCCW(pts);
}

/**
 * Expand a polyline path with width and GDS pathType (0: flush, 1: semicircular round cap, 2: half-width square)
 * into clean polygon boundary coordinates (mitered contour).
 */
export function pathToPolygonVertices(points, width, pathType = 0) {
  if (!Array.isArray(points) || points.length < 2 || !(width > 0)) return [];
  const clean = [];
  for (const pt of points) {
    const prev = clean[clean.length - 1];
    if (!prev || Math.hypot(pt.x - prev.x, pt.y - prev.y) > EPS) {
      clean.push({ x: pt.x, y: pt.y });
    }
  }
  if (clean.length < 2) return [];

  const sqExt = pathType === 2 ? width / 2 : 0;
  const hw = width / 2;
  const segCount = clean.length - 1;
  const dirs = [];
  const norms = [];
  for (let i = 0; i < segCount; i++) {
    const dx = clean[i + 1].x - clean[i].x;
    const dy = clean[i + 1].y - clean[i].y;
    const len = Math.hypot(dx, dy);
    dirs.push({ x: dx / len, y: dy / len });
    norms.push({ x: -dy / len, y: dx / len });
  }

  const leftPts = [];
  const rightPts = [];

  // Start cap
  leftPts.push({
    x: clean[0].x - dirs[0].x * sqExt + norms[0].x * hw,
    y: clean[0].y - dirs[0].y * sqExt + norms[0].y * hw,
  });
  rightPts.push({
    x: clean[0].x - dirs[0].x * sqExt - norms[0].x * hw,
    y: clean[0].y - dirs[0].y * sqExt - norms[0].y * hw,
  });

  // Interior miter joints
  for (let i = 1; i < clean.length - 1; i++) {
    const prevA = clean[i - 1];
    const curr = clean[i];
    const nextB = clean[i + 1];

    const l1a = { x: prevA.x + norms[i - 1].x * hw, y: prevA.y + norms[i - 1].y * hw };
    const l1b = { x: curr.x + norms[i - 1].x * hw, y: curr.y + norms[i - 1].y * hw };
    const l2a = { x: curr.x + norms[i].x * hw, y: curr.y + norms[i].y * hw };
    const l2b = { x: nextB.x + norms[i].x * hw, y: nextB.y + norms[i].y * hw };

    const r1a = { x: prevA.x - norms[i - 1].x * hw, y: prevA.y - norms[i - 1].y * hw };
    const r1b = { x: curr.x - norms[i - 1].x * hw, y: curr.y - norms[i - 1].y * hw };
    const r2a = { x: curr.x - norms[i].x * hw, y: curr.y - norms[i].y * hw };
    const r2b = { x: nextB.x - norms[i].x * hw, y: nextB.y - norms[i].y * hw };

    const il = intersectInfiniteLines(l1a, l1b, l2a, l2b);
    const ir = intersectInfiniteLines(r1a, r1b, r2a, r2b);

    leftPts.push(il && Math.hypot(il.x - curr.x, il.y - curr.y) <= width * 3 ? il : l2a);
    rightPts.push(ir && Math.hypot(ir.x - curr.x, ir.y - curr.y) <= width * 3 ? ir : r2a);
  }

  // End cap
  const last = clean[clean.length - 1];
  const dLast = dirs[segCount - 1];
  const nLast = norms[segCount - 1];
  leftPts.push({ x: last.x + dLast.x * sqExt + nLast.x * hw, y: last.y + dLast.y * sqExt + nLast.y * hw });
  rightPts.push({ x: last.x + dLast.x * sqExt - nLast.x * hw, y: last.y + dLast.y * sqExt - nLast.y * hw });

  const endArc = pathType === 1
    ? buildRoundCapArc(last, hw, Math.atan2(dLast.y, dLast.x) - Math.PI / 2, 16)
    : [];
  const startArc = pathType === 1
    ? buildRoundCapArc(clean[0], hw, Math.atan2(dirs[0].y, dirs[0].x) + Math.PI / 2, 16)
    : [];

  const combined = [...rightPts, ...endArc, ...leftPts.reverse(), ...startArc].map((p) => ({
    x: Math.round(p.x * 1000) / 1000,
    y: Math.round(p.y * 1000) / 1000,
  }));
  return ensureCCW(combined);
}

/**
 * Expand a path into individual segment quads (guaranteed exact union geometry even for U-turns).
 */
export function pathToSegmentPolygons(points, width, pathType = 0) {
  if (!Array.isArray(points) || points.length < 2 || !(width > 0)) return [];
  const sqExt = pathType === 2 ? width / 2 : 0;
  const hw = width / 2;
  const polys = [];
  for (let i = 0; i < points.length - 1; i++) {
    const sExt = i === 0 ? sqExt : 0;
    const eExt = i === points.length - 2 ? sqExt : 0;
    const q = segmentQuad(points[i], points[i + 1], width, sExt, eExt);
    if (q.length >= 3) polys.push(q);
    if (i > 0) {
      // Corner square fill joint at interior vertex
      const v = points[i];
      polys.push(rectToVertices({ x1: v.x - hw, y1: v.y - hw, x2: v.x + hw, y2: v.y + hw }));
    }
  }
  if (pathType === 1) {
    const dStartX = points[1].x - points[0].x;
    const dStartY = points[1].y - points[0].y;
    const ls = Math.hypot(dStartX, dStartY);
    if (ls > EPS) {
      polys.push(buildRoundCapDisk(points[0], { x: dStartX / ls, y: dStartY / ls }, -1, hw, 16));
    }
    const n = points.length;
    const dEndX = points[n - 1].x - points[n - 2].x;
    const dEndY = points[n - 1].y - points[n - 2].y;
    const le = Math.hypot(dEndX, dEndY);
    if (le > EPS) {
      polys.push(buildRoundCapDisk(points[n - 1], { x: dEndX / le, y: dEndY / le }, +1, hw, 16));
    }
  }
  return polys;
}

/**
 * Verify whether a closed vertex sequence forms a strictly simple (non-self-intersecting,
 * non-overlapping-collinear) polygon. Used to guard U-turn paths cleanly.
 */
export function isSimplePolygon(points) {
  const pts = cleanPolygonVertices(points);
  const n = pts.length;
  if (n < 3 || polygonAreaDbu2(pts) <= 1e-6) return false;
  for (let i = 0; i < n; i++) {
    const a1 = pts[i];
    const a2 = pts[(i + 1) % n];
    for (let j = i + 2; j < n; j++) {
      if (i === 0 && j === n - 1) continue;
      const b1 = pts[j];
      const b2 = pts[(j + 1) % n];
      if (segmentsIntersect(a1, a2, b1, b2, true)) return false;
    }
  }
  return true;
}

export function shapeToVertices(shape) {
  if (!shape) return [];
  if (shape.type === 'rect') return rectToVertices(shape);
  if (shape.type === 'polygon') return ensureCCW(shape.points || []);
  if (shape.type === 'path') return pathToPolygonVertices(shape.points || [], shape.width || 0, shape.pathType ?? 0);
  if (Array.isArray(shape.points)) return ensureCCW(shape.points);
  return [];
}

export function pointOnSegment(pt, a, b) {
  const cross = (b.x - a.x) * (pt.y - a.y) - (b.y - a.y) * (pt.x - a.x);
  if (Math.abs(cross) > 1e-6 * Math.max(1, Math.hypot(b.x - a.x, b.y - a.y))) return false;
  return (
    pt.x >= Math.min(a.x, b.x) - 1e-6 &&
    pt.x <= Math.max(a.x, b.x) + 1e-6 &&
    pt.y >= Math.min(a.y, b.y) - 1e-6 &&
    pt.y <= Math.max(a.y, b.y) + 1e-6
  );
}

/**
 * Ray-casting point-in-polygon supporting inclusive boundary check.
 */
export function pointInPolygon(pt, vertices, boundaryInclusive = true) {
  const pts = cleanPolygonVertices(vertices);
  if (pts.length < 3) return false;
  for (let i = 0; i < pts.length; i++) {
    if (pointOnSegment(pt, pts[i], pts[(i + 1) % pts.length])) {
      return boundaryInclusive;
    }
  }
  let inside = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const xi = pts[i].x, yi = pts[i].y;
    const xj = pts[j].x, yj = pts[j].y;
    const intersects = (yi > pt.y) !== (yj > pt.y) &&
      pt.x < ((xj - xi) * (pt.y - yi)) / (yj - yi) + xi;
    if (intersects) inside = !inside;
  }
  return inside;
}

export function closestPointOnSegment(pt, a, b) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const lenSq = dx * dx + dy * dy;
  if (lenSq <= EPS) return { x: a.x, y: a.y };
  const t = Math.max(0, Math.min(1, ((pt.x - a.x) * dx + (pt.y - a.y) * dy) / lenSq));
  return { x: a.x + t * dx, y: a.y + t * dy };
}

function orient2d(a, b, c) {
  return (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x);
}

export function segmentsIntersect(a, b, c, d, includeTouch = true) {
  const o1 = orient2d(a, b, c);
  const o2 = orient2d(a, b, d);
  const o3 = orient2d(c, d, a);
  const o4 = orient2d(c, d, b);

  const strict = ((o1 > EPS && o2 < -EPS) || (o1 < -EPS && o2 > EPS)) &&
    ((o3 > EPS && o4 < -EPS) || (o3 < -EPS && o4 > EPS));
  if (strict) return true;
  if (!includeTouch) return false;

  return (
    (Math.abs(o1) <= EPS && pointOnSegment(c, a, b)) ||
    (Math.abs(o2) <= EPS && pointOnSegment(d, a, b)) ||
    (Math.abs(o3) <= EPS && pointOnSegment(a, c, d)) ||
    (Math.abs(o4) <= EPS && pointOnSegment(b, c, d))
  );
}

/**
 * Determine whether two closed polygons overlap or touch (boundary-inclusive by default).
 */
export function polygonsIntersect(ptsA, ptsB, includeTouch = true) {
  const a = cleanPolygonVertices(ptsA);
  const b = cleanPolygonVertices(ptsB);
  if (a.length < 3 || b.length < 3) return false;

  const boxA = polygonBbox(a);
  const boxB = polygonBbox(b);
  if (bboxesDisjointWithMargin(boxA, boxB, 0)) return false;

  for (let i = 0; i < a.length; i++) {
    const a1 = a[i];
    const a2 = a[(i + 1) % a.length];
    for (let j = 0; j < b.length; j++) {
      if (segmentsIntersect(a1, a2, b[j], b[(j + 1) % b.length], includeTouch)) {
        return true;
      }
    }
  }
  if (includeTouch) {
    // No boundary contact at all: the polygons are either disjoint or one strictly contains the other.
    return pointInPolygon(a[0], b, true) || pointInPolygon(b[0], a, true);
  }

  // Strict overlap without a proper edge crossing happens when boundaries only touch or run
  // collinearly (shared edges, containment, identical shapes). Decide it from the exact
  // intersection area instead of a sample point, which can fall outside a concave polygon.
  const areaA = polygonAreaDbu2(a);
  const areaB = polygonAreaDbu2(b);
  const overlap = areaA + areaB - unionAreaPolygons([a, b]);
  return overlap > Math.max(1e-6, 1e-9 * (areaA + areaB));
}

/**
 * Minimum Euclidean distance between segments ab and cd, with the closest points.
 */
export function segmentDistance(a, b, c, d) {
  if (segmentsIntersect(a, b, c, d, true)) {
    const p = segmentIntersectionPoint(a, b, c, d) || closestPointOnSegment(c, a, b);
    return { distance: 0, pa: p, pb: p };
  }
  let best = { distance: Infinity, pa: null, pb: null };
  const consider = (pa, pb) => {
    const dist = Math.hypot(pa.x - pb.x, pa.y - pb.y);
    if (dist < best.distance) best = { distance: dist, pa, pb };
  };
  consider(a, closestPointOnSegment(a, c, d));
  consider(b, closestPointOnSegment(b, c, d));
  consider(closestPointOnSegment(c, a, b), c);
  consider(closestPointOnSegment(d, a, b), d);
  return best;
}

function segmentIntersectionPoint(a, b, c, d) {
  const rx = b.x - a.x;
  const ry = b.y - a.y;
  const sx = d.x - c.x;
  const sy = d.y - c.y;
  const denom = rx * sy - ry * sx;
  if (Math.abs(denom) <= EPS) return null;
  const t = ((c.x - a.x) * sy - (c.y - a.y) * sx) / denom;
  return { x: a.x + t * rx, y: a.y + t * ry };
}

/**
 * Compute exact minimum Euclidean edge-to-edge distance (in DBU) between two polygons,
 * along with exact witness endpoints on polygons A and B.
 */
export function polygonMinDistanceDbu(ptsA, ptsB) {
  const a = cleanPolygonVertices(ptsA);
  const b = cleanPolygonVertices(ptsB);
  if (a.length < 3 || b.length < 3) {
    return { distance: Infinity, overlapsOrTouches: false, witnessA: null, witnessB: null };
  }

  if (polygonsIntersect(a, b, true)) {
    const cA = { x: a[0].x, y: a[0].y };
    return { distance: 0, overlapsOrTouches: true, witnessA: cA, witnessB: cA };
  }

  let bestDist = Infinity;
  let witnessA = null;
  let witnessB = null;

  for (const va of a) {
    for (let j = 0; j < b.length; j++) {
      const q = closestPointOnSegment(va, b[j], b[(j + 1) % b.length]);
      const d = Math.hypot(va.x - q.x, va.y - q.y);
      if (d < bestDist) {
        bestDist = d;
        witnessA = va;
        witnessB = q;
      }
    }
  }
  for (const vb of b) {
    for (let i = 0; i < a.length; i++) {
      const q = closestPointOnSegment(vb, a[i], a[(i + 1) % a.length]);
      const d = Math.hypot(vb.x - q.x, vb.y - q.y);
      if (d < bestDist) {
        bestDist = d;
        witnessA = q;
        witnessB = vb;
      }
    }
  }

  return {
    distance: Number(bestDist.toFixed(6)),
    overlapsOrTouches: false,
    witnessA,
    witnessB,
  };
}

/**
 * Check whether inner polygon is completely contained within outer polygon,
 * and compute exact minimum boundary-to-boundary enclosure distance in DBU.
 */
export function checkPolygonEnclosure(outerPts, innerPts) {
  const outer = cleanPolygonVertices(outerPts);
  const inner = cleanPolygonVertices(innerPts);
  if (outer.length < 3 || inner.length < 3) {
    return { isEnclosed: false, missingOverlap: true, minEnclosureDbu: -1, witnessSegment: null };
  }

  if (!polygonsIntersect(outer, inner, true)) {
    const dist = polygonMinDistanceDbu(outer, inner);
    return {
      isEnclosed: false,
      missingOverlap: true,
      minEnclosureDbu: -dist.distance,
      witnessSegment: dist.witnessA && dist.witnessB ? { a: dist.witnessA, b: dist.witnessB } : null,
    };
  }

  // Every vertex & edge midpoint of inner must be inside/on outer AND no strict edge crossing
  for (let i = 0; i < inner.length; i++) {
    const p1 = inner[i];
    const p2 = inner[(i + 1) % inner.length];
    if (!pointInPolygon(p1, outer, true)) {
      let minOut = Infinity;
      let qBest = outer[0];
      for (let j = 0; j < outer.length; j++) {
        const q = closestPointOnSegment(p1, outer[j], outer[(j + 1) % outer.length]);
        const d = Math.hypot(p1.x - q.x, p1.y - q.y);
        if (d < minOut) {
          minOut = d;
          qBest = q;
        }
      }
      return {
        isEnclosed: false,
        missingOverlap: false,
        minEnclosureDbu: -Number(minOut.toFixed(4)),
        witnessSegment: { a: qBest, b: p1 },
      };
    }
    const mid = { x: (p1.x + p2.x) / 2, y: (p1.y + p2.y) / 2 };
    if (!pointInPolygon(mid, outer, true)) {
      return {
        isEnclosed: false,
        missingOverlap: false,
        minEnclosureDbu: -1,
        witnessSegment: { a: p1, b: mid },
      };
    }
    for (let j = 0; j < outer.length; j++) {
      if (segmentsIntersect(p1, p2, outer[j], outer[(j + 1) % outer.length], false)) {
        return {
          isEnclosed: false,
          missingOverlap: false,
          minEnclosureDbu: -1,
          witnessSegment: { a: p1, b: p2 },
        };
      }
    }
  }

  // Exact minimum distance between inner boundary and outer boundary (checks both vertex sets)
  let minEnc = Infinity;
  let witnessSegment = null;
  for (const vi of inner) {
    for (let j = 0; j < outer.length; j++) {
      const q = closestPointOnSegment(vi, outer[j], outer[(j + 1) % outer.length]);
      const d = Math.hypot(vi.x - q.x, vi.y - q.y);
      if (d < minEnc) {
        minEnc = d;
        witnessSegment = { a: vi, b: q };
      }
    }
  }
  for (const vo of outer) {
    if (pointInPolygon(vo, inner, false)) continue;
    for (let i = 0; i < inner.length; i++) {
      const q = closestPointOnSegment(vo, inner[i], inner[(i + 1) % inner.length]);
      const d = Math.hypot(vo.x - q.x, vo.y - q.y);
      if (d < minEnc) {
        minEnc = d;
        witnessSegment = { a: q, b: vo };
      }
    }
  }

  return {
    isEnclosed: true,
    missingOverlap: false,
    minEnclosureDbu: Number((minEnc === Infinity ? 0 : minEnc).toFixed(4)),
    witnessSegment,
  };
}

/**
 * Sutherland-Hodgman exact polygon clipping against an axis-aligned rectangle.
 */
export function clipPolygonToRect(points, rect) {
  let output = cleanPolygonVertices(points);
  if (output.length < 3 || !rect) return [];
  const x1 = Math.min(rect.x1, rect.x2);
  const x2 = Math.max(rect.x1, rect.x2);
  const y1 = Math.min(rect.y1, rect.y2);
  const y2 = Math.max(rect.y1, rect.y2);
  if (x2 <= x1 || y2 <= y1) return [];

  const edges = [
    { inside: (p) => p.x >= x1 - EPS, intersect: (a, b) => ({ x: x1, y: a.y + ((b.y - a.y) * (x1 - a.x)) / (b.x - a.x) }) },
    { inside: (p) => p.x <= x2 + EPS, intersect: (a, b) => ({ x: x2, y: a.y + ((b.y - a.y) * (x2 - a.x)) / (b.x - a.x) }) },
    { inside: (p) => p.y >= y1 - EPS, intersect: (a, b) => ({ x: a.x + ((b.x - a.x) * (y1 - a.y)) / (b.y - a.y), y: y1 }) },
    { inside: (p) => p.y <= y2 + EPS, intersect: (a, b) => ({ x: a.x + ((b.x - a.x) * (y2 - a.y)) / (b.y - a.y), y: y2 }) },
  ];

  for (const edge of edges) {
    const input = output;
    output = [];
    if (input.length === 0) break;
    let s = input[input.length - 1];
    for (const e of input) {
      const eIn = edge.inside(e);
      const sIn = edge.inside(s);
      if (eIn) {
        if (!sIn) output.push(edge.intersect(s, e));
        output.push(e);
      } else if (sIn) {
        output.push(edge.intersect(s, e));
      }
      s = e;
    }
    output = cleanPolygonVertices(output);
  }
  return output.length >= 3 && polygonAreaDbu2(output) > 1e-6 ? output : [];
}

/**
 * Exact geometric union area (without double-counting overlaps) across any set of
 * arbitrary simple polygons (rectangles, rectilinear L/U shapes, or general tilted polygons).
 * Uses exact vertical trapezoidal slab integration across vertex and edge-intersection Y coordinates.
 */
export function unionAreaPolygons(polygonList) {
  const polys = (polygonList || [])
    .map((p) => cleanPolygonVertices(p))
    .filter((p) => p.length >= 3 && polygonAreaDbu2(p) > 1e-6);

  if (polys.length === 0) return 0;
  if (polys.length === 1) return polygonAreaDbu2(polys[0]);

  // Polygons whose bounding boxes are not connected cannot overlap, so the union area is the
  // sum over bounding-box-connected groups. This keeps large layouts tractable without
  // changing the result.
  if (polys.length > 8) {
    const groups = groupByBboxOverlap(polys);
    if (groups.length > 1) {
      const total = groups.reduce((acc, g) => acc + unionAreaOfGroup(g), 0);
      return Number(total.toFixed(6));
    }
  }
  return unionAreaOfGroup(polys);
}

function groupByBboxOverlap(polys) {
  const boxes = polys.map((p, i) => ({ i, b: polygonBbox(p) }));
  boxes.sort((u, v) => u.b.x1 - v.b.x1);
  const parent = polys.map((_, i) => i);
  const find = (x) => (parent[x] === x ? x : (parent[x] = find(parent[x])));
  const active = [];
  for (const cur of boxes) {
    for (let k = active.length - 1; k >= 0; k--) {
      if (active[k].b.x2 < cur.b.x1) active.splice(k, 1);
    }
    for (const other of active) {
      if (other.b.y2 >= cur.b.y1 && cur.b.y2 >= other.b.y1) parent[find(cur.i)] = find(other.i);
    }
    active.push(cur);
  }
  const byRoot = new Map();
  polys.forEach((p, i) => {
    const r = find(i);
    if (!byRoot.has(r)) byRoot.set(r, []);
    byRoot.get(r).push(p);
  });
  return Array.from(byRoot.values());
}

function unionAreaOfGroup(polys) {
  if (polys.length === 1) return polygonAreaDbu2(polys[0]);

  // Extract all non-horizontal edges
  const allEdges = [];
  const ySet = new Set();

  polys.forEach((pts, polyIdx) => {
    for (let i = 0; i < pts.length; i++) {
      const a = pts[i];
      const b = pts[(i + 1) % pts.length];
      ySet.add(a.y);
      if (Math.abs(a.y - b.y) > EPS) {
        allEdges.push({ polyIdx, a, b, yMin: Math.min(a.y, b.y), yMax: Math.max(a.y, b.y) });
      }
    }
  });

  // Collect all pairwise segment intersection Y coordinates so no edges cross inside a horizontal slab
  for (let i = 0; i < allEdges.length; i++) {
    const e1 = allEdges[i];
    for (let j = i + 1; j < allEdges.length; j++) {
      const e2 = allEdges[j];
      if (e1.yMax <= e2.yMin + EPS || e2.yMax <= e1.yMin + EPS) continue;
      const denom = (e1.a.x - e1.b.x) * (e2.a.y - e2.b.y) - (e1.a.y - e1.b.y) * (e2.a.x - e2.b.x);
      if (Math.abs(denom) <= EPS) continue;
      const t = ((e1.a.x - e2.a.x) * (e2.a.y - e2.b.y) - (e1.a.y - e2.a.y) * (e2.a.x - e2.b.x)) / denom;
      const u = -((e1.a.x - e1.b.x) * (e1.a.y - e2.a.y) - (e1.a.y - e1.b.y) * (e1.a.x - e2.a.x)) / denom;
      if (t > EPS && t < 1 - EPS && u > EPS && u < 1 - EPS) {
        ySet.add(e1.a.y + t * (e1.b.y - e1.a.y));
      }
    }
  }

  const ys = Array.from(ySet).sort((u, v) => u - v);
  // Merge near-identical y levels
  const yLevels = [];
  for (const y of ys) {
    if (yLevels.length === 0 || y - yLevels[yLevels.length - 1] > 1e-7) {
      yLevels.push(y);
    }
  }

  const evalXAtY = (edge, y) => {
    return edge.a.x + ((edge.b.x - edge.a.x) * (y - edge.a.y)) / (edge.b.y - edge.a.y);
  };

  let totalArea = 0;
  for (let k = 0; k < yLevels.length - 1; k++) {
    const y0 = yLevels[k];
    const y1 = yLevels[k + 1];
    const dy = y1 - y0;
    if (dy <= 1e-8) continue;
    const yMid = (y0 + y1) / 2;

    // Group active edges per polygon inside this slab
    const polyIntervals = [];
    for (let pIdx = 0; pIdx < polys.length; pIdx++) {
      const crossings = [];
      for (const edge of allEdges) {
        if (edge.polyIdx !== pIdx) continue;
        if (edge.yMin <= yMid && edge.yMax >= yMid) {
          crossings.push({
            xMid: evalXAtY(edge, yMid),
            x0: evalXAtY(edge, y0),
            x1: evalXAtY(edge, y1),
          });
        }
      }
      crossings.sort((u, v) => u.xMid - v.xMid);
      for (let c = 0; c + 1 < crossings.length; c += 2) {
        polyIntervals.push({
          lMid: crossings[c].xMid,
          rMid: crossings[c + 1].xMid,
          l0: crossings[c].x0,
          l1: crossings[c].x1,
          r0: crossings[c + 1].x0,
          r1: crossings[c + 1].x1,
        });
      }
    }

    if (polyIntervals.length === 0) continue;
    polyIntervals.sort((u, v) => u.lMid - v.lMid || u.rMid - v.rMid);

    // Union horizontal trapezoidal strips across all polygons (no edge crosses inside open slab)
    let cur = { ...polyIntervals[0] };
    for (let m = 1; m < polyIntervals.length; m++) {
      const nxt = polyIntervals[m];
      if (nxt.lMid <= cur.rMid + EPS) {
        if (nxt.rMid > cur.rMid) {
          cur.rMid = nxt.rMid;
          cur.r0 = nxt.r0;
          cur.r1 = nxt.r1;
        }
      } else {
        const w0 = Math.max(0, cur.r0 - cur.l0);
        const w1 = Math.max(0, cur.r1 - cur.l1);
        totalArea += 0.5 * (w0 + w1) * dy;
        cur = { ...nxt };
      }
    }
    const w0 = Math.max(0, cur.r0 - cur.l0);
    const w1 = Math.max(0, cur.r1 - cur.l1);
    totalArea += 0.5 * (w0 + w1) * dy;
  }

  return Number(totalArea.toFixed(6));
}

/**
 * Compute minimum geometric run width of a polygon (in DBU).
 * For rectilinear/orthogonal polygons, evaluates exact horizontal & vertical interior span
 * slices across all x and y coordinate bands (capturing narrow arms cleanly).
 */
export function measurePolygonMinWidthDbu(points) {
  const pts = cleanPolygonVertices(points);
  if (pts.length < 3) return { minWidthDbu: 0, witnessSegment: null };

  const xs = Array.from(new Set(pts.map((p) => p.x))).sort((a, b) => a - b);
  const ys = Array.from(new Set(pts.map((p) => p.y))).sort((a, b) => a - b);

  let minWidth = Infinity;
  let witnessSegment = null;

  // Horizontal slices between consecutive Y coordinates
  for (let i = 0; i < ys.length - 1; i++) {
    const ym = (ys[i] + ys[i + 1]) / 2;
    const xHits = [];
    for (let e = 0; e < pts.length; e++) {
      const a = pts[e];
      const b = pts[(e + 1) % pts.length];
      if ((a.y < ym && b.y >= ym) || (b.y < ym && a.y >= ym)) {
        xHits.push(a.x + ((b.x - a.x) * (ym - a.y)) / (b.y - a.y));
      }
    }
    xHits.sort((u, v) => u - v);
    for (let k = 0; k + 1 < xHits.length; k += 2) {
      const span = xHits[k + 1] - xHits[k];
      if (span > 1e-4 && span < minWidth) {
        minWidth = span;
        witnessSegment = { a: { x: xHits[k], y: ym }, b: { x: xHits[k + 1], y: ym } };
      }
    }
  }

  // Vertical slices between consecutive X coordinates
  for (let i = 0; i < xs.length - 1; i++) {
    const xm = (xs[i] + xs[i + 1]) / 2;
    const yHits = [];
    for (let e = 0; e < pts.length; e++) {
      const a = pts[e];
      const b = pts[(e + 1) % pts.length];
      if ((a.x < xm && b.x >= xm) || (b.x < xm && a.x >= xm)) {
        yHits.push(a.y + ((b.y - a.y) * (xm - a.x)) / (b.x - a.x));
      }
    }
    yHits.sort((u, v) => u - v);
    for (let k = 0; k + 1 < yHits.length; k += 2) {
      const span = yHits[k + 1] - yHits[k];
      if (span > 1e-4 && span < minWidth) {
        minWidth = span;
        witnessSegment = { a: { x: xm, y: yHits[k] }, b: { x: xm, y: yHits[k + 1] } };
      }
    }
  }

  if (!Number.isFinite(minWidth)) return { minWidthDbu: 0, witnessSegment: null };
  return { minWidthDbu: Number(minWidth.toFixed(4)), witnessSegment };
}

/**
 * Measure exact edge-to-edge notch gaps within a concave polygon
 * (empty air gaps bounded on both sides of a horizontal/vertical slice).
 */
export function measureConcaveNotches(points) {
  const pts = cleanPolygonVertices(points);
  if (pts.length < 5) return [];
  const xs = Array.from(new Set(pts.map((p) => p.x))).sort((a, b) => a - b);
  const ys = Array.from(new Set(pts.map((p) => p.y))).sort((a, b) => a - b);
  const notches = [];

  for (let i = 0; i < ys.length - 1; i++) {
    const ym = (ys[i] + ys[i + 1]) / 2;
    const xHits = [];
    for (let e = 0; e < pts.length; e++) {
      const a = pts[e];
      const b = pts[(e + 1) % pts.length];
      if ((a.y < ym && b.y >= ym) || (b.y < ym && a.y >= ym)) {
        xHits.push(a.x + ((b.x - a.x) * (ym - a.y)) / (b.y - a.y));
      }
    }
    xHits.sort((u, v) => u - v);
    for (let k = 1; k + 1 < xHits.length; k += 2) {
      const gap = xHits[k + 1] - xHits[k];
      if (gap > 1e-4) {
        notches.push({ gapDbu: Number(gap.toFixed(4)), a: { x: xHits[k], y: ym }, b: { x: xHits[k + 1], y: ym } });
      }
    }
  }

  for (let i = 0; i < xs.length - 1; i++) {
    const xm = (xs[i] + xs[i + 1]) / 2;
    const yHits = [];
    for (let e = 0; e < pts.length; e++) {
      const a = pts[e];
      const b = pts[(e + 1) % pts.length];
      if ((a.x < xm && b.x >= xm) || (b.x < xm && a.x >= xm)) {
        yHits.push(a.y + ((b.y - a.y) * (xm - a.x)) / (b.x - a.x));
      }
    }
    yHits.sort((u, v) => u - v);
    for (let k = 1; k + 1 < yHits.length; k += 2) {
      const gap = yHits[k + 1] - yHits[k];
      if (gap > 1e-4) {
        notches.push({ gapDbu: Number(gap.toFixed(4)), a: { x: xm, y: yHits[k] }, b: { x: xm, y: yHits[k + 1] } });
      }
    }
  }
  return notches;
}

/**
 * Compute windowed metal/layer density using exact clipped geometric union area (no double counting).
 */
export function computeWindowedDensity(polygonList, windowRect) {
  const wx1 = Math.min(windowRect.x1, windowRect.x2);
  const wy1 = Math.min(windowRect.y1, windowRect.y2);
  const wx2 = Math.max(windowRect.x1, windowRect.x2);
  const wy2 = Math.max(windowRect.y1, windowRect.y2);
  const windowAreaDbu2 = (wx2 - wx1) * (wy2 - wy1);
  if (windowAreaDbu2 <= 0) {
    return { densityPct: 0, unionAreaDbu2: 0, windowAreaDbu2: 0 };
  }

  const clipped = (polygonList || [])
    .map((poly) => clipPolygonToRect(poly, { x1: wx1, y1: wy1, x2: wx2, y2: wy2 }))
    .filter((poly) => poly.length >= 3);

  const unionAreaDbu2 = unionAreaPolygons(clipped);
  const densityPct = Number(((unionAreaDbu2 / windowAreaDbu2) * 100).toFixed(2));
  return {
    densityPct,
    unionAreaDbu2,
    windowAreaDbu2,
  };
}
