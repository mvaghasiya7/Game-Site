/**
 * gdsIndependentReviewRegressions.test.js
 * =======================================
 * Permanent regressions for the 13 defects found in the independent GDS review, plus the
 * merged-geometry semantics adopted to fix them. Expected values were measured with
 * KLayout 0.30.14 (Region width_check(120) / space_check(140), Euclidean, merged) on the
 * exported GDSII, so they do not depend on this engine's own output.
 */
import { describe, it, expect } from 'vitest';
import { validateGDSFinalCapstone, CORRECT_FLOW_SUMMARY_ID } from '../../activities/gds/validators/validateGDSFinalCapstone.js';
import { buildSolvedTapeoutCapstoneForVerification } from '../../engine/gds/gdsPresets.js';
import { polygonsIntersect, rectToVertices, unionAreaPolygons } from '../../engine/gds/gdsGeometry.js';
import { buildMergedRegion } from '../../engine/gds/gdsMergedRegion.js';
import { runEducationalDrc } from '../../engine/gds/gdsDrcEngine.js';
import { runEducationalLvs } from '../../engine/gds/gdsConnectivityEngine.js';
import { analyzeLayoutAntenna, analyzeLayoutAntennaAllStages } from '../../engine/gds/gdsAntennaEngine.js';
import { generateReadinessReportText, runUnifiedVerificationSuite } from '../../engine/gds/gdsSignoffEngine.js';
import { ieeeToGdsReal8, importGdsBinaryToLayout } from '../../engine/gds/gdsStreamBinary.js';
import { cloneLayoutDatabase, createLayoutDatabase, makePath, makeRect, makeText } from '../../engine/gds/gdsLayoutDb.js';

const poly = (id, points, layerKey = 'M1', gdsLayer = 30) => ({ id, type: 'polygon', layerKey, gdsLayer, datatype: 0, points });
const layout = (shapes, texts = [], referenceNetlist = null) =>
  createLayoutDatabase({ topCell: 'T', referenceNetlist, cells: { T: { name: 'T', shapes, texts, instances: [] } } });
const m1 = (db, rule) => runEducationalDrc(db).violations.filter((v) => v.ruleId === rule);
const minMeasured = (viols) => (viols.length ? Math.min(...viols.map((v) => Number(v.measuredValue))) : null);
const submit = (db) => validateGDSFinalCapstone({ layoutDb: db, exportedGdsVerified: true, flowSummaryConcept: CORRECT_FLOW_SUMMARY_ID });

const C_SHAPE = poly('C_SHAPE', [{ x: 1000, y: 0 }, { x: 1000, y: 200 }, { x: 200, y: 200 }, { x: 200, y: 800 }, { x: 1000, y: 800 }, { x: 1000, y: 1000 }, { x: 0, y: 1000 }, { x: 0, y: 0 }]);
const IN_NOTCH = makeRect('IN_NOTCH', 'M1', 500, 300, 1100, 500);

describe('Independent review: capstone certification integrity', () => {
  it('G1: a centre patch over the 80 nm clock wire no longer hides the width bug', () => {
    const db = cloneLayoutDatabase(buildSolvedTapeoutCapstoneForVerification());
    const shapes = db.cells.CHIP_TAPEOUT_TOP.shapes;
    shapes.find((s) => s.id === 'W_CLK_M1').y2 = 3940;
    shapes.push(makeRect('PATCH', 'M1', 900, 3860, 1100, 4000));
    const width = m1(db, 'DRC-W-M1');
    expect(minMeasured(width)).toBeCloseTo(0.08, 4); // KLayout: two 80 nm edge pairs
    expect(width.some((v) => v.geometryIds.includes('W_CLK_M1'))).toBe(true);
    const r = submit(db);
    expect(r.passed).toBe(false);
    expect(r.artifacts).toBeUndefined();
  });

  it('G2: an M3 antenna on the gate net (ratio 432 > 400) blocks certification', () => {
    const db = cloneLayoutDatabase(buildSolvedTapeoutCapstoneForVerification());
    db.cells.CHIP_TAPEOUT_TOP.shapes.push(
      makeRect('V2_ANT', 'VIA2', 1000, 800, 1120, 920),
      makeRect('W_ANT_M3', 'M3', 200, 100, 5600, 1700),
    );
    const suite = runUnifiedVerificationSuite(db);
    expect(suite.checks.ANTENNA.status).toBe('FAIL');
    expect(suite.antennaResult.violations.map((v) => v.ruleId)).toEqual(['ANT-M3-01']);
    expect(suite.antennaResult.violations[0].measuredValue).toBeCloseTo(432, 6);
    const r = submit(db);
    expect(r.passed).toBe(false);
    expect(r.antClean).toBe(false);
    expect(r.feedback).toMatch(/M3 etch/);
  });

  it('keeps the solved capstone certified and still evaluates all three etch stages', () => {
    const db = buildSolvedTapeoutCapstoneForVerification();
    const r = submit(db);
    expect(r).toMatchObject({ passed: true, score: 50 });
    const suite = runUnifiedVerificationSuite(db);
    expect(suite.checks.ANTENNA.stagesEvaluated).toEqual(['M1', 'M2', 'M3']);
    expect(suite.antennaResult.stages.M1.netsAnalyzed.length).toBeGreaterThan(0);
    expect(suite.antennaResult.stages.M2.netsAnalyzed[0].ratio).toBeCloseTo(140, 6);
  });

  it('fails the capstone when GATE_SIG no longer reaches the load transistor gate', () => {
    const db = cloneLayoutDatabase(buildSolvedTapeoutCapstoneForVerification());
    db.cells.CHIP_TAPEOUT_TOP.shapes = db.cells.CHIP_TAPEOUT_TOP.shapes.filter((s) => s.id !== 'V1_ANT');
    const r = submit(db);
    expect(r.passed).toBe(false);
    expect(r.lvsClean).toBe(false);
    expect(r.feedback).toMatch(/GATE_SIG no longer reaches the gate/);
  });
});

describe('Independent review: antenna physics and stages', () => {
  const gateLoad = [
    makeRect('D', 'DIFF', 0, 120, 1000, 320), makeRect('P', 'POLY', 450, 20, 550, 500), makeRect('PP', 'POLY', 400, 500, 620, 720),
    makeRect('CG', 'CONTACT', 460, 560, 560, 660), makeRect('M1G', 'M1', 410, 500, 650, 740), makeRect('M1J', 'M1', 410, 500, 650, 1300),
  ];

  it('G3: an M1-stage violation (ratio 404.8 > 300) blocks readiness', () => {
    const db = layout([...gateLoad, makeRect('M1LONG', 'M1', 410, 900, 20410, 1300)]);
    expect(analyzeLayoutAntenna(db, { targetStage: 'M1' }).netsAnalyzed[0].ratio).toBeCloseTo(404.8, 6);
    const suite = runUnifiedVerificationSuite(db);
    expect(suite.checks.ANTENNA.status).toBe('FAIL');
    expect(suite.isEducationallyReady).toBe(false);
    expect(generateReadinessReportText(db, suite)).toMatch(/\[ANTENNA\] M1 antenna ratio 404\.8 > 300/);
  });

  it('reports NOT APPLICABLE only when no gate is wired to M1, M2 or M3', () => {
    const db = layout([makeRect('M1A', 'M1', 0, 0, 500, 500)]);
    const suite = runUnifiedVerificationSuite(db);
    expect(suite.checks.ANTENNA.status).toBe('NOT APPLICABLE');
  });

  function chain({ driverPoly, driverDiff = true }) {
    const shapes = [
      makeRect('DL', 'DIFF', 0, 0, 600, 400), makeRect('PL', 'POLY', 250, -100, 350, 500), makeRect('PLPAD', 'POLY', 200, 500, 400, 800),
      makeRect('COL', 'CONTACT', 250, 600, 350, 700), makeRect('M1L', 'M1', 200, 550, 400, 750), makeRect('V1L', 'VIA1', 250, 600, 350, 700),
      makeRect('M2LONG', 'M2', 200, 550, 70200, 750),
      makeRect('V1D', 'VIA1', 70050, 600, 70150, 700), makeRect('M1D', 'M1', 70000, 550, 70200, 750), makeRect('COD', 'CONTACT', 70050, 600, 70150, 700),
    ];
    if (driverDiff) shapes.push(makeRect('DD', 'DIFF', 69900, 500, 70700, 800));
    if (driverPoly) shapes.push(makeRect('PD', 'POLY', 70400, 400, 70500, 900));
    return analyzeLayoutAntenna(layout(shapes), { targetStage: 'M2' });
  }

  it('A1: a driving transistor drain protects the gate exactly like a standalone diode', () => {
    expect(chain({ driverPoly: true }).passed).toBe(true);
    expect(chain({ driverPoly: false }).passed).toBe(true);
    const unprotected = chain({ driverPoly: false, driverDiff: false });
    expect(unprotected.passed).toBe(false);
    expect(unprotected.netsAnalyzed[0].ratio).toBeCloseTo(350, 6);
  });

  it('does not let the gate channel itself act as a discharge path', () => {
    const shapes = [...gateLoad, makeRect('M1LONG', 'M1', 410, 900, 20410, 1300)];
    const res = analyzeLayoutAntennaAllStages(layout(shapes));
    expect(res.stages.M1.netsAnalyzed[0].hasBleedDiode).toBe(false);
  });
});

describe('Independent review: concave polygon intersection and connectivity', () => {
  it('P1: a rectangle in the notch of a C-shape is 100 nm away, not touching', () => {
    expect(polygonsIntersect(C_SHAPE.points, rectToVertices(IN_NOTCH), true)).toBe(false);
    expect(polygonsIntersect(C_SHAPE.points, rectToVertices(IN_NOTCH), false)).toBe(false);
    const space = m1(layout([C_SHAPE, IN_NOTCH]), 'DRC-S-M1');
    expect(minMeasured(space)).toBeCloseTo(0.1, 4); // KLayout space_check: 100
  });

  it('P2: the same geometry is two separate nets in LVS', () => {
    const db = layout([C_SHAPE, IN_NOTCH], [makeText('LA', 'M1', 100, 500, 'A'), makeText('LB', 'M1', 700, 400, 'B')],
      { expectedNets: [{ netName: 'A', pins: ['A'] }, { netName: 'B', pins: ['B'] }] });
    const lvs = runEducationalLvs(db);
    expect(lvs.shorts).toEqual([]);
    expect(lvs.status).toBe('PASS');
  });

  it('classifies strict overlap from area, not from a sample point', () => {
    const sq = (x1, y1, x2, y2) => rectToVertices({ x1, y1, x2, y2 });
    expect(polygonsIntersect(sq(0, 0, 10, 10), sq(5, 0, 15, 10), false)).toBe(true); // shared edges, overlapping
    expect(polygonsIntersect(sq(0, 0, 10, 10), sq(0, 0, 10, 10), false)).toBe(true); // identical
    expect(polygonsIntersect(sq(0, 0, 10, 10), sq(2, 2, 8, 8), false)).toBe(true); // contained
    expect(polygonsIntersect(sq(0, 0, 10, 10), sq(10, 0, 20, 10), false)).toBe(false); // abutting only
    expect(polygonsIntersect(sq(0, 0, 10, 10), sq(10, 0, 20, 10), true)).toBe(true);
    expect(polygonsIntersect(sq(0, 0, 10, 10), sq(10, 10, 20, 20), true)).toBe(true); // corner touch
    expect(polygonsIntersect(sq(0, 0, 10, 10), sq(11, 0, 20, 10), true)).toBe(false);
  });
});

describe('Independent review: merged-geometry DRC matches KLayout', () => {
  it('D1: a thin wire through a wide pad keeps both 50 nm arms flagged', () => {
    const db = layout([makeRect('PAD', 'M1', 900, -200, 1300, 250), makeRect('THIN', 'M1', 0, 0, 2200, 50)]);
    expect(minMeasured(m1(db, 'DRC-W-M1'))).toBeCloseTo(0.05, 4);
  });

  it('D2: a gap bridged by a third rectangle is solid metal, not a spacing error', () => {
    const db = layout([makeRect('A', 'M1', 0, 0, 200, 200), makeRect('B', 'M1', 260, 0, 460, 200), makeRect('BR', 'M1', 100, 0, 360, 200)]);
    expect(runEducationalDrc(db).violations.filter((v) => v.layer === 'M1')).toEqual([]);
  });

  it('D3: two abutting 70 nm halves form a legal 140 nm wire', () => {
    const db = layout([makeRect('H1', 'M1', 0, 0, 2000, 70), makeRect('H2', 'M1', 0, 70, 2000, 140)]);
    expect(runEducationalDrc(db).passed).toBe(true);
  });

  it('D4: a diagonal neck where two squares overlap by 10 x 10 nm is 14.1 nm wide', () => {
    const db = layout([makeRect('SQ1', 'M1', 0, 0, 400, 400), makeRect('SQ2', 'M1', 390, 390, 790, 790)]);
    expect(minMeasured(m1(db, 'DRC-W-M1'))).toBeCloseTo(Math.SQRT2 * 10 / 1000, 4);
  });

  it('D5/D6: 45-degree shapes are measured across their true width', () => {
    const wide = layout([poly('ROT', [{ x: 0, y: 0 }, { x: 100, y: -100 }, { x: 2100, y: 1900 }, { x: 2000, y: 2000 }])]);
    expect(m1(wide, 'DRC-W-M1')).toEqual([]);
    const narrow = layout([poly('ROT2', [{ x: 0, y: 0 }, { x: 80, y: -80 }, { x: 2080, y: 1920 }, { x: 2000, y: 2000 }])]);
    expect(minMeasured(m1(narrow, 'DRC-W-M1'))).toBeCloseTo(0.1131, 4); // KLayout: 113
    const path130 = layout([makePath('D130', 'M1', [{ x: 0, y: 0 }, { x: 2000, y: 2000 }], 130, { pathType: 0 })]);
    expect(m1(path130, 'DRC-W-M1')).toEqual([]);
    const path100 = layout([makePath('D100', 'M1', [{ x: 0, y: 0 }, { x: 2000, y: 2000 }], 100, { pathType: 0 })]);
    expect(minMeasured(m1(path100, 'DRC-W-M1'))).toBeCloseTo(0.1, 3); // KLayout: 99 after grid snapping
  });

  it('reports acute corners, kissing corners and notch spacing like KLayout', () => {
    const tri = layout([poly('TRI', [{ x: 0, y: 0 }, { x: 3000, y: 0 }, { x: 3000, y: 1092 }])]);
    expect(minMeasured(m1(tri, 'DRC-W-M1'))).toBe(0);
    const kiss = runEducationalDrc(layout([makeRect('K1', 'M1', 0, 0, 400, 400), makeRect('K2', 'M1', 400, 400, 800, 800)]));
    expect(kiss.violations.some((v) => v.ruleId === 'DRC-W-M1' && Number(v.measuredValue) === 0)).toBe(true);
    expect(kiss.violations.some((v) => v.ruleId === 'DRC-NOTCH-M1' && Number(v.measuredValue) === 0)).toBe(true);
    const notch = layout([makeRect('N1', 'M1', 0, 0, 1000, 300), makeRect('N2', 'M1', 0, 340, 1000, 640), makeRect('N3', 'M1', 800, 0, 1000, 640)]);
    const notchViols = m1(notch, 'DRC-NOTCH-M1');
    expect(minMeasured(notchViols)).toBeCloseTo(0.04, 4);
    expect(m1(notch, 'DRC-S-M1')).toEqual([]);
  });

  it('shields spacing across an intervening wire', () => {
    const db = layout([makeRect('A', 'M1', 0, 0, 1000, 200), makeRect('B', 'M1', 0, 300, 1000, 500), makeRect('C', 'M1', 0, 600, 1000, 800)]);
    const pairs = m1(db, 'DRC-S-M1').map((v) => v.geometryIds.join('+')).sort();
    expect(pairs).toEqual(['A+B', 'B+C']);
  });

  it('measures via enclosure against the merged landing metal', () => {
    const via = makeRect('V', 'VIA1', 950, 50, 1050, 150);
    const split = layout([makeRect('L', 'M1', 0, 0, 1000, 200), makeRect('R', 'M1', 1000, 0, 2000, 200), makeRect('U', 'M2', 0, 0, 2000, 200), via]);
    expect(runEducationalDrc(split).violations.filter((v) => v.ruleId.startsWith('DRC-ENC'))).toEqual([]);
    const partial = layout([makeRect('L', 'M1', 0, 0, 1000, 200), makeRect('U', 'M2', 0, 0, 2000, 200), via]);
    const low = runEducationalDrc(partial).violations.filter((v) => v.ruleId === 'DRC-ENC-VIA1-LOW');
    expect(low).toHaveLength(1);
    expect(low[0].explanation).toMatch(/only partly covered/);
  });

  it('agrees with KLayout on 40 fixed random Manhattan layouts', () => {
    for (const row of KLAYOUT_FIXED_CASES) {
      const shapes = row.rects.map((r, k) => makeRect('R' + k, 'M1', ...r));
      const drc = runEducationalDrc(layout(shapes)).violations;
      const w = minMeasured(drc.filter((v) => v.ruleId === 'DRC-W-M1'));
      const s = minMeasured(drc.filter((v) => v.ruleId === 'DRC-S-M1' || v.ruleId === 'DRC-NOTCH-M1'));
      const near = (pd, kl) => (pd === null ? kl === null : kl !== null && Math.abs(pd * 1000 - kl) <= 0.5 + 1e-6);
      expect(near(w, row.klMinWidth), JSON.stringify({ row, w })).toBe(true);
      expect(near(s, row.klMinSpace), JSON.stringify({ row, s })).toBe(true);
      expect(buildMergedRegion(shapes.map((sh) => ({ id: sh.id, points: rectToVertices(sh) }))).islands.length).toBe(row.klMergedPolygons);
    }
  });

  it('keeps large layouts tractable', () => {
    const shapes = [];
    for (let i = 0; i < 2000; i++) {
      const x = (i % 40) * 400;
      const y = Math.floor(i / 40) * 400;
      shapes.push(makeRect('R' + i, 'M1', x, y, x + 200, y + 200));
    }
    const t0 = performance.now();
    const suite = runUnifiedVerificationSuite(layout(shapes));
    expect(suite.checks.DRC.status).toBe('PASS');
    expect(performance.now() - t0).toBeLessThan(10000);
    expect(unionAreaPolygons(shapes.map((s) => rectToVertices(s)))).toBe(2000 * 200 * 200);
  });
});

describe('Independent review: GDSII import interoperability', () => {
  const rec = (type, dt, payload = []) => { const len = 4 + payload.length; return [len >> 8, len & 255, type, dt, ...payload]; };
  const i2 = (v) => [(v >> 8) & 255, v & 255];
  const i4 = (v) => [(v >>> 24) & 255, (v >>> 16) & 255, (v >>> 8) & 255, v & 255];
  const ascii = (s) => { const b = [...s].map((c) => c.charCodeAt(0)); if (b.length % 2) b.push(0); return b; };
  const stream = (pts) => {
    const ts = Array(12).fill(0).flatMap(() => i2(1));
    return new Uint8Array([
      ...rec(0x00, 2, i2(600)), ...rec(0x01, 2, ts), ...rec(0x02, 6, ascii('LIB')), ...rec(0x03, 5, [...ieeeToGdsReal8(1e-3), ...ieeeToGdsReal8(1e-9)]),
      ...rec(0x05, 2, ts), ...rec(0x06, 6, ascii('TOP')),
      ...rec(0x08, 0), ...rec(0x0d, 2, i2(30)), ...rec(0x0e, 2, i2(0)), ...rec(0x10, 3, pts.flatMap(([x, y]) => [...i4(x), ...i4(y)])), ...rec(0x11, 0),
      ...rec(0x07, 0), ...rec(0x04, 0),
    ]);
  };

  it('I1: drops repeated consecutive vertices instead of rejecting the stream', () => {
    const { db, warnings } = importGdsBinaryToLayout(stream([[0, 0], [1000, 0], [1000, 0], [1000, 800], [0, 800], [0, 0]]));
    const shape = db.cells.TOP.shapes[0];
    expect(shape).toMatchObject({ type: 'rect', x1: 0, y1: 0, x2: 1000, y2: 800 });
    expect(warnings.some((w) => /repeated vertex/.test(w))).toBe(true);
  });

  it('still rejects a boundary that collapses to fewer than three distinct vertices', () => {
    expect(() => importGdsBinaryToLayout(stream([[0, 0], [1000, 0], [1000, 0], [0, 0], [0, 0]]))).toThrow(/degenerate/);
  });
});

// KLayout 0.30.14 results for fixed seeded layouts: min width_check(120) / space_check(140)
// distance (DBU, integer as reported by KLayout) and the merged polygon count.
const KLAYOUT_FIXED_CASES = [
  {"rects": [[450, 160, 540, 330], [20, 400, 270, 450], [430, 480, 640, 610], [280, 330, 610, 700], [20, 70, 270, 200]], "klMinWidth": 50, "klMinSpace": 10, "klMergedPolygons": 3},
  {"rects": [[130, 340, 260, 670], [390, 350, 640, 720], [280, 130, 570, 380], [530, 200, 660, 490]], "klMinWidth": null, "klMinSpace": 20, "klMergedPolygons": 2},
  {"rects": [[260, 190, 510, 480], [390, 220, 680, 430], [200, 240, 530, 570], [320, 270, 530, 560], [50, 290, 180, 460]], "klMinWidth": null, "klMinSpace": 20, "klMergedPolygons": 2},
  {"rects": [[0, 110, 170, 200], [300, 30, 590, 400], [250, 40, 620, 210], [440, 510, 610, 600]], "klMinWidth": 90, "klMinSpace": 80, "klMergedPolygons": 3},
  {"rects": [[250, 240, 500, 450], [320, 300, 410, 550], [390, 430, 480, 560]], "klMinWidth": 90, "klMinSpace": null, "klMergedPolygons": 1},
  {"rects": [[300, 480, 470, 650], [280, 50, 490, 260], [30, 130, 360, 340]], "klMinWidth": null, "klMinSpace": null, "klMergedPolygons": 2},
  {"rects": [[440, 580, 690, 790], [300, 350, 670, 640], [220, 60, 390, 110], [80, 160, 130, 250], [360, 270, 530, 360], [430, 30, 480, 200]], "klMinWidth": 50, "klMinSpace": 40, "klMergedPolygons": 4},
  {"rects": [[300, 170, 430, 340], [160, 490, 530, 540], [110, 210, 240, 260]], "klMinWidth": 50, "klMinSpace": 60, "klMergedPolygons": 3},
  {"rects": [[310, 590, 640, 640], [420, 170, 590, 540], [250, 310, 580, 560]], "klMinWidth": 50, "klMinSpace": 30, "klMergedPolygons": 2},
  {"rects": [[550, 300, 600, 670], [430, 240, 680, 290], [350, 340, 400, 550], [0, 320, 330, 650]], "klMinWidth": 50, "klMinSpace": 10, "klMergedPolygons": 4},
  {"rects": [[190, 370, 480, 540], [440, 240, 810, 530], [460, 180, 510, 270], [510, 340, 640, 510], [410, 420, 700, 590]], "klMinWidth": 50, "klMinSpace": null, "klMergedPolygons": 1},
  {"rects": [[20, 490, 310, 860], [220, 600, 510, 930], [420, 390, 710, 520], [570, 560, 860, 850]], "klMinWidth": null, "klMinSpace": 40, "klMergedPolygons": 3},
  {"rects": [[310, 20, 440, 350], [340, 460, 670, 750], [40, 550, 170, 800]], "klMinWidth": null, "klMinSpace": 110, "klMergedPolygons": 3},
  {"rects": [[210, 200, 380, 290], [100, 140, 190, 390], [310, 600, 480, 930]], "klMinWidth": 90, "klMinSpace": 20, "klMergedPolygons": 3},
  {"rects": [[210, 120, 260, 170], [420, 30, 550, 160], [320, 580, 490, 630], [400, 320, 490, 690], [590, 140, 800, 390], [170, 280, 260, 570]], "klMinWidth": 50, "klMinSpace": 40, "klMergedPolygons": 5},
  {"rects": [[590, 80, 920, 170], [310, 600, 400, 850], [110, 140, 200, 190], [470, 280, 560, 410], [570, 190, 900, 360], [270, 60, 480, 310]], "klMinWidth": 32, "klMinSpace": 10, "klMergedPolygons": 5},
  {"rects": [[420, 210, 550, 460], [550, 320, 640, 490], [460, 210, 790, 420], [70, 340, 200, 590], [190, 460, 400, 590], [590, 450, 880, 740]], "klMinWidth": 64, "klMinSpace": 20, "klMergedPolygons": 2},
  {"rects": [[580, 210, 870, 420], [210, 570, 340, 700], [250, 340, 460, 430], [460, 300, 550, 430], [480, 460, 610, 510], [300, 540, 350, 630]], "klMinWidth": 50, "klMinSpace": 30, "klMergedPolygons": 4},
  {"rects": [[350, 240, 600, 570], [0, 40, 130, 410], [0, 140, 90, 430], [100, 510, 230, 640], [270, 260, 480, 510], [550, 400, 760, 530], [590, 220, 960, 310]], "klMinWidth": 71, "klMinSpace": 40, "klMergedPolygons": 3},
  {"rects": [[430, 570, 760, 780], [200, 130, 330, 380], [180, 310, 550, 680]], "klMinWidth": null, "klMinSpace": null, "klMergedPolygons": 1},
  {"rects": [[190, 280, 480, 370], [480, 600, 530, 890], [250, 600, 580, 890]], "klMinWidth": 90, "klMinSpace": null, "klMergedPolygons": 2},
  {"rects": [[460, 90, 830, 460], [110, 600, 360, 770], [170, 110, 420, 480]], "klMinWidth": null, "klMinSpace": 40, "klMergedPolygons": 3},
  {"rects": [[210, 110, 460, 440], [60, 240, 350, 410], [280, 430, 450, 680], [30, 40, 360, 130]], "klMinWidth": 90, "klMinSpace": 110, "klMergedPolygons": 1},
  {"rects": [[150, 570, 280, 700], [420, 200, 750, 290], [40, 10, 330, 180], [290, 260, 340, 390], [360, 30, 730, 160], [410, 250, 540, 460]], "klMinWidth": 50, "klMinSpace": 30, "klMergedPolygons": 5},
  {"rects": [[30, 560, 200, 650], [180, 150, 350, 440], [200, 240, 370, 610], [90, 500, 180, 830], [320, 240, 690, 490], [350, 560, 400, 730]], "klMinWidth": 50, "klMinSpace": 20, "klMergedPolygons": 1},
  {"rects": [[230, 90, 600, 140], [370, 310, 500, 440], [180, 200, 390, 570], [600, 540, 690, 750], [50, 260, 220, 350], [550, 160, 640, 210]], "klMinWidth": 50, "klMinSpace": 20, "klMergedPolygons": 4},
  {"rects": [[540, 10, 630, 140], [130, 310, 300, 520], [50, 370, 140, 580], [40, 400, 290, 450]], "klMinWidth": 50, "klMinSpace": null, "klMergedPolygons": 2},
  {"rects": [[520, 480, 690, 770], [310, 40, 640, 370], [530, 320, 900, 530], [210, 10, 420, 300], [100, 570, 350, 740], [0, 480, 130, 770], [470, 310, 840, 480]], "klMinWidth": null, "klMinSpace": null, "klMergedPolygons": 2},
  {"rects": [[530, 520, 820, 610], [290, 150, 460, 320], [260, 160, 390, 530]], "klMinWidth": 90, "klMinSpace": null, "klMergedPolygons": 2},
  {"rects": [[330, 460, 500, 550], [160, 240, 370, 290], [410, 570, 780, 700], [340, 420, 630, 670], [100, 400, 310, 530]], "klMinWidth": 50, "klMinSpace": 20, "klMergedPolygons": 3},
  {"rects": [[170, 130, 300, 420], [480, 470, 770, 640], [290, 40, 340, 370], [290, 550, 340, 720], [160, 420, 330, 750], [420, 10, 630, 380]], "klMinWidth": 50, "klMinSpace": 50, "klMergedPolygons": 3},
  {"rects": [[430, 550, 800, 760], [510, 540, 720, 670], [110, 80, 480, 450], [190, 580, 320, 670], [220, 200, 390, 330], [290, 440, 340, 770]], "klMinWidth": 50, "klMinSpace": 90, "klMergedPolygons": 2},
  {"rects": [[340, 100, 590, 390], [110, 170, 280, 540], [530, 310, 780, 600], [540, 190, 830, 560]], "klMinWidth": null, "klMinSpace": 60, "klMergedPolygons": 2},
  {"rects": [[50, 40, 260, 90], [240, 130, 610, 220], [590, 40, 720, 130]], "klMinWidth": 20, "klMinSpace": 40, "klMergedPolygons": 2},
  {"rects": [[400, 300, 690, 590], [600, 340, 930, 550], [190, 440, 320, 770], [600, 490, 690, 620], [380, 400, 710, 530]], "klMinWidth": 90, "klMinSpace": 60, "klMergedPolygons": 2},
  {"rects": [[130, 30, 300, 160], [280, 40, 490, 330], [120, 390, 210, 560], [380, 410, 470, 780], [190, 210, 240, 580], [160, 470, 490, 840], [260, 430, 310, 640]], "klMinWidth": 50, "klMinSpace": 20, "klMergedPolygons": 2},
  {"rects": [[90, 550, 220, 600], [30, 470, 360, 720], [340, 590, 710, 800], [120, 480, 170, 650]], "klMinWidth": null, "klMinSpace": null, "klMergedPolygons": 1},
  {"rects": [[120, 140, 250, 390], [190, 160, 280, 530], [120, 370, 210, 700], [230, 370, 520, 580], [70, 460, 400, 750], [0, 230, 370, 320], [440, 20, 770, 350]], "klMinWidth": 90, "klMinSpace": 20, "klMergedPolygons": 2},
  {"rects": [[250, 260, 380, 430], [340, 440, 470, 810], [560, 80, 850, 290]], "klMinWidth": null, "klMinSpace": 10, "klMergedPolygons": 3},
  {"rects": [[580, 0, 910, 250], [50, 420, 420, 790], [600, 310, 650, 600], [470, 0, 560, 290], [90, 90, 380, 460], [270, 570, 440, 700], [70, 150, 240, 240]], "klMinWidth": 50, "klMinSpace": 20, "klMergedPolygons": 4}

];
