/**
 * gdsMergedRegion.js
 * ==================
 * Merged-region semantics for same-layer DRC, matching how KLayout `Region` checks
 * treat drawing geometry:
 *
 * - Shapes on one layer are evaluated as their geometric union. Edges shared by
 *   abutting shapes and edges buried inside other shapes are not boundary.
 * - Width and space use Euclidean edge-pair distance between boundary edges that face
 *   each other (angle between the edges' outward normals greater than 90 degrees),
 *   restricted to the part of each edge that lies in front of the other.
 * - A pair is shielded (not reported) when another boundary edge crosses the segment
 *   between the two closest points, and the segment midpoint must lie inside the
 *   region (width) or outside it (space).
 *
 * As in KLayout, corners sharper than 90 degrees are reported as zero-width (or zero-space
 * for acute notches), and curved outlines such as tessellated round path ends can be
 * reported when their radius is small compared with the rule.
 */

import {
  cleanPolygonVertices,
  clipPolygonToRect,
  ensureCCW,
  pointInPolygon,
  polygonAreaDbu2,
  polygonBbox,
  polygonsIntersect,
  segmentDistance,
  unionAreaPolygons,
} from './gdsGeometry.js';

// Exterior probe offset in DBU. Coordinates carry at most 1e-4 DBU of resolution
// (transformed vertices are rounded to 4 decimals), so the probe never lands on a
// different polygon's boundary, while staying far above double precision at 1e9 DBU.
const PROBE_DBU = 2e-5;
const SPLIT_EPS = 1e-12;
const LINE_EPS_DBU = 1e-7;
const MAX_CELLS_PER_ITEM = 4096;

function expandBox(b, m) {
  return { x1: b.x1 - m, y1: b.y1 - m, x2: b.x2 + m, y2: b.y2 + m };
}

function boxesTouch(a, b, m = 0) {
  return !(a.x2 + m < b.x1 || b.x2 + m < a.x1 || a.y2 + m < b.y1 || b.y2 + m < a.y1);
}

function segBox(a, b) {
  return {
    x1: Math.min(a.x, b.x), y1: Math.min(a.y, b.y),
    x2: Math.max(a.x, b.x), y2: Math.max(a.y, b.y),
  };
}

/** Uniform bucket grid; items spanning too many cells go to an always-checked list. */
class BoxGrid {
  constructor(cell) {
    this.cell = cell;
    this.cells = new Map();
    this.big = [];
  }

  range(box) {
    const c = this.cell;
    return [Math.floor(box.x1 / c), Math.floor(box.y1 / c), Math.floor(box.x2 / c), Math.floor(box.y2 / c)];
  }

  insert(box, item) {
    const [ix1, iy1, ix2, iy2] = this.range(box);
    if ((ix2 - ix1 + 1) * (iy2 - iy1 + 1) > MAX_CELLS_PER_ITEM) {
      this.big.push(item);
      return;
    }
    for (let ix = ix1; ix <= ix2; ix++) {
      for (let iy = iy1; iy <= iy2; iy++) {
        const key = ix + ',' + iy;
        let list = this.cells.get(key);
        if (!list) this.cells.set(key, (list = []));
        list.push(item);
      }
    }
  }

  query(box) {
    const out = new Set(this.big);
    const [ix1, iy1, ix2, iy2] = this.range(box);
    if ((ix2 - ix1 + 1) * (iy2 - iy1 + 1) > MAX_CELLS_PER_ITEM) {
      for (const list of this.cells.values()) list.forEach((item) => out.add(item));
      return out;
    }
    for (let ix = ix1; ix <= ix2; ix++) {
      for (let iy = iy1; iy <= iy2; iy++) {
        const list = this.cells.get(ix + ',' + iy);
        if (list) list.forEach((item) => out.add(item));
      }
    }
    return out;
  }
}

function chooseCellSize(boxes, extra = 0) {
  if (!boxes.length) return 1000;
  let sum = 0;
  for (const b of boxes) sum += Math.max(b.x2 - b.x1, b.y2 - b.y1);
  return Math.max(50, sum / boxes.length + extra);
}

/** Record where edge p->q is cut by edge r->s (crossings, T-junctions, collinear overlaps). */
function addSplitPoints(p, q, r, s, splits) {
  const dx = q.x - p.x;
  const dy = q.y - p.y;
  const ex = s.x - r.x;
  const ey = s.y - r.y;
  const len2 = dx * dx + dy * dy;
  const len = Math.sqrt(len2);
  const elen = Math.hypot(ex, ey);
  if (len === 0 || elen === 0) return;
  const rx = r.x - p.x;
  const ry = r.y - p.y;
  const denom = dx * ey - dy * ex;
  const inside = (t) => t > SPLIT_EPS && t < 1 - SPLIT_EPS;

  if (Math.abs(denom) > 1e-12 * len * elen) {
    const t = (rx * ey - ry * ex) / denom;
    const u = (rx * dy - ry * dx) / denom;
    if (!inside(t) || u < -SPLIT_EPS || u > 1 + SPLIT_EPS) return;
    // Use the exact vertex when the other edge ends on this one, so shared pieces match.
    if (Math.abs(u) <= SPLIT_EPS) splits.push({ t, pt: { x: r.x, y: r.y } });
    else if (Math.abs(u - 1) <= SPLIT_EPS) splits.push({ t, pt: { x: s.x, y: s.y } });
    else splits.push({ t, pt: { x: p.x + t * dx, y: p.y + t * dy } });
    return;
  }
  // Parallel: only collinear edges contribute their endpoints.
  if (Math.abs(rx * dy - ry * dx) / len > LINE_EPS_DBU) return;
  for (const v of [r, s]) {
    const t = ((v.x - p.x) * dx + (v.y - p.y) * dy) / len2;
    if (inside(t)) splits.push({ t, pt: { x: v.x, y: v.y } });
  }
}

function pieceKey(a, b) {
  return `${a.x.toFixed(6)},${a.y.toFixed(6)},${b.x.toFixed(6)},${b.y.toFixed(6)}`;
}

/**
 * Build the merged view of one layer's drawing shapes.
 * @param {Array<{id:string, points:Array<{x:number,y:number}>, bbox?:object}>} shapes
 */
export function buildMergedRegion(shapes) {
  const polys = [];
  for (const s of shapes || []) {
    const pts = ensureCCW(cleanPolygonVertices(s.points || []));
    if (pts.length < 3 || polygonAreaDbu2(pts) <= 1e-9) continue;
    polys.push({ idx: polys.length, id: s.id, shape: s, pts, bbox: polygonBbox(pts) });
  }

  const polyGrid = new BoxGrid(chooseCellSize(polys.map((p) => p.bbox)));
  polys.forEach((p) => polyGrid.insert(p.bbox, p));

  // Islands: shapes that touch or overlap form one connected piece of metal.
  const parent = polys.map((_, i) => i);
  const find = (x) => (parent[x] === x ? x : (parent[x] = find(parent[x])));
  for (const p of polys) {
    for (const q of polyGrid.query(p.bbox)) {
      if (q.idx <= p.idx || !boxesTouch(p.bbox, q.bbox)) continue;
      if (find(p.idx) === find(q.idx)) continue;
      if (polygonsIntersect(p.pts, q.pts, true)) parent[find(q.idx)] = find(p.idx);
    }
  }
  const islandIndex = new Map();
  const islands = [];
  for (const p of polys) {
    const root = find(p.idx);
    if (!islandIndex.has(root)) {
      islandIndex.set(root, islands.length);
      islands.push([]);
    }
    p.island = islandIndex.get(root);
    islands[p.island].push(p);
  }

  // inclusive=true: inside or on the boundary; inclusive=false: strictly inside some shape.
  const covers = (pt, inclusive = true) => {
    for (const q of polyGrid.query({ x1: pt.x, y1: pt.y, x2: pt.x, y2: pt.y })) {
      if (pt.x < q.bbox.x1 || pt.x > q.bbox.x2 || pt.y < q.bbox.y1 || pt.y > q.bbox.y2) continue;
      if (pointInPolygon(pt, q.pts, inclusive)) return true;
    }
    return false;
  };

  // Boundary of the union: keep the pieces of each polygon edge whose outside is not covered.
  const edges = [];
  const byKey = new Map();
  for (const p of polys) {
    const neighbours = [...polyGrid.query(p.bbox)].filter((q) => q.idx !== p.idx && boxesTouch(p.bbox, q.bbox));
    for (let k = 0; k < p.pts.length; k++) {
      const a = p.pts[k];
      const b = p.pts[(k + 1) % p.pts.length];
      const eb = segBox(a, b);
      const splits = [{ t: 0, pt: a }, { t: 1, pt: b }];
      for (const q of neighbours) {
        if (!boxesTouch(eb, q.bbox, LINE_EPS_DBU)) continue;
        for (let m = 0; m < q.pts.length; m++) addSplitPoints(a, b, q.pts[m], q.pts[(m + 1) % q.pts.length], splits);
      }
      splits.sort((u, v) => u.t - v.t);
      const len = Math.hypot(b.x - a.x, b.y - a.y);
      const nx = (b.y - a.y) / len; // outward normal (polygon is CCW, interior on the left)
      const ny = -(b.x - a.x) / len;
      for (let i = 0; i + 1 < splits.length; i++) {
        const s0 = splits[i].pt;
        const s1 = splits[i + 1].pt;
        if (Math.hypot(s1.x - s0.x, s1.y - s0.y) <= LINE_EPS_DBU) continue;
        const mid = { x: (s0.x + s1.x) / 2, y: (s0.y + s1.y) / 2 };
        const probe = { x: mid.x + nx * PROBE_DBU, y: mid.y + ny * PROBE_DBU };
        let covered = false;
        for (const q of neighbours) {
          if (probe.x < q.bbox.x1 || probe.x > q.bbox.x2 || probe.y < q.bbox.y1 || probe.y > q.bbox.y2) continue;
          if (pointInPolygon(probe, q.pts, true)) {
            covered = true;
            break;
          }
        }
        if (covered) continue;
        const key = pieceKey(s0, s1);
        const existing = byKey.get(key);
        if (existing) {
          if (!existing.shapeIds.includes(p.id)) existing.shapeIds.push(p.id);
          continue;
        }
        const edge = {
          idx: edges.length,
          a: s0,
          b: s1,
          nx,
          ny,
          shapeIds: [p.id],
          island: p.island,
          bbox: segBox(s0, s1),
        };
        byKey.set(key, edge);
        edges.push(edge);
      }
    }
  }

  return { polys, islands, edges, polyGrid, covers };
}

/** Part of segment a-b strictly on the given side of the directed line through e (side +1 = left). */
function clipToSide(a, b, e, side) {
  const dx = e.b.x - e.a.x;
  const dy = e.b.y - e.a.y;
  const len = Math.hypot(dx, dy);
  const ca = side * (dx * (a.y - e.a.y) - dy * (a.x - e.a.x)) / len;
  const cb = side * (dx * (b.y - e.a.y) - dy * (b.x - e.a.x)) / len;
  const eps = LINE_EPS_DBU;
  if (ca <= eps && cb <= eps) return null;
  if (ca > eps && cb > eps) return [a, b];
  const t = ca / (ca - cb);
  const cut = { x: a.x + t * (b.x - a.x), y: a.y + t * (b.y - a.y) };
  return ca > eps ? [a, cut] : [cut, b];
}

function pairDistance(e1, e2, side) {
  // Facing criterion: angle between outward normals above 90 degrees.
  if (e1.nx * e2.nx + e1.ny * e2.ny >= -1e-12) return null;
  // Kissing corners: collinear, opposite edges that meet at one point. KLayout reports
  // these as zero width and zero space (the merged outline touches itself).
  if (e1.nx * e2.nx + e1.ny * e2.ny <= -1 + 1e-12) {
    const len = Math.hypot(e1.b.x - e1.a.x, e1.b.y - e1.a.y);
    const off = (p) => Math.abs((e1.b.x - e1.a.x) * (p.y - e1.a.y) - (e1.b.y - e1.a.y) * (p.x - e1.a.x)) / len;
    if (off(e2.a) <= LINE_EPS_DBU && off(e2.b) <= LINE_EPS_DBU) {
      for (const p of [e1.a, e1.b]) {
        for (const q of [e2.a, e2.b]) {
          if (Math.hypot(p.x - q.x, p.y - q.y) <= LINE_EPS_DBU) return { distance: 0, pa: p, pb: q };
        }
      }
      return null;
    }
  }
  const part2 = clipToSide(e2.a, e2.b, e1, side);
  const part1 = clipToSide(e1.a, e1.b, e2, side);
  if (!part1 || !part2) return null;
  const res = segmentDistance(part1[0], part1[1], part2[0], part2[1]);
  // Parallel pieces: report the middle of their common span rather than an end point,
  // which can coincide with a wall that closes a notch.
  const dx = part1[1].x - part1[0].x;
  const dy = part1[1].y - part1[0].y;
  const l2 = dx * dx + dy * dy;
  const ex = part2[1].x - part2[0].x;
  const ey = part2[1].y - part2[0].y;
  if (res.distance > 0 && l2 > 0 && Math.abs(dx * ey - dy * ex) <= 1e-9 * Math.sqrt(l2) * Math.hypot(ex, ey)) {
    const proj = (p) => ((p.x - part1[0].x) * dx + (p.y - part1[0].y) * dy) / l2;
    const lo = Math.max(0, Math.min(proj(part2[0]), proj(part2[1])));
    const hi = Math.min(1, Math.max(proj(part2[0]), proj(part2[1])));
    if (hi > lo) {
      const t = (lo + hi) / 2;
      const pa = { x: part1[0].x + t * dx, y: part1[0].y + t * dy };
      const pb = closestPointOnLine(pa, part2[0], part2[1]);
      return { distance: Math.hypot(pa.x - pb.x, pa.y - pb.y), pa, pb };
    }
  }
  return res;
}

function closestPointOnLine(p, a, b) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const t = ((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy);
  return { x: a.x + t * dx, y: a.y + t * dy };
}

function shielded(region, grid, e1, e2, pa, pb) {
  const wx = pb.x - pa.x;
  const wy = pb.y - pa.y;
  const wl = Math.hypot(wx, wy);
  if (wl <= LINE_EPS_DBU) return false;
  const box = segBox(pa, pb);
  const offLine = (p) => (wx * (p.y - pa.y) - wy * (p.x - pa.x)) / wl;
  const along = (p) => ((p.x - pa.x) * wx + (p.y - pa.y) * wy) / (wl * wl);
  const touches = new Map();
  for (const e of grid.query(box)) {
    if (e === e1 || e === e2 || !boxesTouch(box, e.bbox, LINE_EPS_DBU)) continue;
    const sa = offLine(e.a);
    const sb = offLine(e.b);
    // Edges running along the witness (for example the closing wall of a notch) do not block it.
    if (Math.abs(sa) <= LINE_EPS_DBU && Math.abs(sb) <= LINE_EPS_DBU) continue;
    if ((sa > LINE_EPS_DBU && sb < -LINE_EPS_DBU) || (sa < -LINE_EPS_DBU && sb > LINE_EPS_DBU)) {
      // Proper crossing of the witness line: blocking if it happens strictly inside the witness.
      const t = sa / (sa - sb);
      const cx = e.a.x + t * (e.b.x - e.a.x);
      const cy = e.a.y + t * (e.b.y - e.a.y);
      const u = along({ x: cx, y: cy });
      if (u > 1e-9 && u < 1 - 1e-9) return true;
      continue;
    }
    // Record vertices lying strictly inside the witness with the side their edge leaves to.
    for (const [p, s] of [[e.a, sb], [e.b, sa]]) {
      if (Math.abs(offLine(p)) > LINE_EPS_DBU) continue;
      const u = along(p);
      if (!(u > 1e-9 && u < 1 - 1e-9)) continue;
      const key = p.x.toFixed(6) + ',' + p.y.toFixed(6);
      const sides = touches.get(key) || new Set();
      if (Math.abs(s) > LINE_EPS_DBU) sides.add(Math.sign(s));
      touches.set(key, sides);
    }
  }
  // The outline crosses the witness through a vertex when its edges leave to both sides;
  // edges that leave to one side only graze the witness at a concave corner.
  for (const sides of touches.values()) if (sides.has(1) && sides.has(-1)) return true;
  return false;
}

function pinchPoints(region) {
  const byPoint = new Map();
  for (const e of region.edges) {
    for (const p of [e.a, e.b]) {
      const key = p.x.toFixed(6) + ',' + p.y.toFixed(6);
      let list = byPoint.get(key);
      if (!list) {
        list = [];
        list.pt = p;
        byPoint.set(key, list);
      }
      list.push(e);
    }
  }
  return Array.from(byPoint.values()).filter((list) => list.length >= 4);
}

function sharesChain(e1, e2) {
  const same = (p, q) => Math.abs(p.x - q.x) <= LINE_EPS_DBU && Math.abs(p.y - q.y) <= LINE_EPS_DBU;
  return same(e1.b, e2.a) || same(e2.b, e1.a);
}

/**
 * Euclidean width (side 'inside') or space (side 'outside') violations below `limit`.
 * Returns one entry per facing edge pair with the measured distance and witness points.
 */
export function regionEdgePairViolations(region, limit, mode) {
  const side = mode === 'width' ? 1 : -1;
  const out = [];
  if (!(limit > 0) || region.edges.length === 0) return out;
  const grid = new BoxGrid(chooseCellSize(region.edges.map((e) => e.bbox), limit));
  region.edges.forEach((e) => grid.insert(e.bbox, e));
  // Pinch points: the merged outline passes through one point twice (a corner touching an
  // edge or another corner). The metal is joined only at a point, a zero-width neck that is
  // also a zero spacing. KLayout reports both.
  for (const ends of pinchPoints(region)) {
    const [e1, e2] = [ends[0], ends.find((e) => e.island === ends[0].island && e !== ends[0] && !sharesChain(ends[0], e)) || ends[1]];
    const pt = ends.pt;
    out.push({ distance: 0, witnessA: pt, witnessB: pt, e1: { ...e1, shapeIds: Array.from(new Set(ends.flatMap((e) => e.shapeIds))) }, e2, sameIsland: true });
  }
  for (const e1 of region.edges) {
    for (const e2 of grid.query(expandBox(e1.bbox, limit))) {
      if (e2.idx <= e1.idx || !boxesTouch(e1.bbox, e2.bbox, limit)) continue;
      const res = pairDistance(e1, e2, side);
      if (!res || !(res.distance < limit - 1e-4)) continue;
      if (res.distance > LINE_EPS_DBU) {
        // Touching pairs (acute corners and acute notches) are already decided by the
        // half-plane clipping; their witness midpoint sits on the boundary itself.
        const mid = { x: (res.pa.x + res.pb.x) / 2, y: (res.pa.y + res.pb.y) / 2 };
        // Width needs metal between the edges; space needs no metal strictly between them.
        if (mode === 'width' ? !region.covers(mid, true) : region.covers(mid, false)) continue;
        if (shielded(region, grid, e1, e2, res.pa, res.pb)) continue;
      }
      out.push({ distance: res.distance, witnessA: res.pa, witnessB: res.pb, e1, e2, sameIsland: e1.island === e2.island });
    }
  }
  return out;
}

/**
 * Enclosure of a rectangular cut by the merged region.
 * Returns { covered, overlaps, minEnclosureDbu, witnessSegment, shapeIds }.
 */
export function regionEnclosureOfRect(region, cutPts, searchDbu) {
  const cut = cleanPolygonVertices(cutPts);
  const cb = polygonBbox(cut);
  const cutArea = polygonAreaDbu2(cut);
  const near = [...region.polyGrid.query(cb)].filter((p) => boxesTouch(p.bbox, cb));
  const clipped = near.map((p) => clipPolygonToRect(p.pts, cb)).filter((p) => p.length >= 3);
  const coveredArea = clipped.length ? unionAreaPolygons(clipped) : 0;
  const shapeIds = near.filter((p) => polygonsIntersect(p.pts, cut, true)).map((p) => p.id);
  if (coveredArea <= 1e-6) {
    return { covered: false, overlaps: false, minEnclosureDbu: 0, witnessSegment: null, shapeIds };
  }
  if (coveredArea < cutArea - Math.max(1e-6, cutArea * 1e-9)) {
    return { covered: false, overlaps: true, minEnclosureDbu: 0, witnessSegment: null, shapeIds };
  }
  const box = expandBox(cb, searchDbu);
  let best = { distance: Infinity, pa: null, pb: null };
  for (const e of region.edges) {
    if (!boxesTouch(e.bbox, box)) continue;
    for (let i = 0; i < cut.length; i++) {
      const d = segmentDistance(cut[i], cut[(i + 1) % cut.length], e.a, e.b);
      if (d.distance < best.distance) best = d;
    }
  }
  return {
    covered: true,
    overlaps: true,
    minEnclosureDbu: Number.isFinite(best.distance) ? Number(best.distance.toFixed(4)) : searchDbu,
    witnessSegment: best.pa ? { a: best.pb, b: best.pa } : null,
    shapeIds,
  };
}
