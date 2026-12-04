import * as prep from '../../activities/gds/validators/validateGDSTapeoutPrep.js';
import { validateGDSFinalCapstone, CORRECT_FLOW_SUMMARY_ID } from '../../activities/gds/validators/validateGDSFinalCapstone.js';
import { adaptUpstreamStageArtifactsToGdsLayout } from '../../engine/gds/gdsPresets.js';
import { describe, it, expect } from 'vitest';
import {
  DEFAULT_UNITS,
  umToDbu,
  dbuToUm,
} from '../../engine/gds/gdsTechnology.js';
import {
  createLayoutDatabase,
  makeRect,
  makePath,
  makeText,
  cloneLayoutDatabase,
  validateLayoutDatabase,
} from '../../engine/gds/gdsLayoutDb.js';
import {
  checkPolygonEnclosure,
  isSimplePolygon,
  pathToPolygonVertices,
  polygonAreaDbu2,
  polygonBbox,
  polygonMinDistanceDbu,
  unionAreaPolygons,
} from '../../engine/gds/gdsGeometry.js';
import { flattenLayout } from '../../engine/gds/gdsHierarchy.js';
import { evaluateCmpWindowDensity, runEducationalDrc } from '../../engine/gds/gdsDrcEngine.js';
import { runEducationalLvs } from '../../engine/gds/gdsConnectivityEngine.js';
import { analyzeLayoutAntenna, evaluateEducationalAntenna } from '../../engine/gds/gdsAntennaEngine.js';
import { generateReadinessReportText, runUnifiedVerificationSuite } from '../../engine/gds/gdsSignoffEngine.js';
import {
  exportLayoutToGdsBinary,
  importGdsBinaryToLayout,
  ieeeToGdsReal8,
  gdsReal8ToIeee,
} from '../../engine/gds/gdsStreamBinary.js';
import {
  createCmosInverterPreset,
  GDS_PRESETS,
  buildSolvedTapeoutCapstoneForVerification,
  createTapeoutCapstonePreset,
} from '../../engine/gds/gdsPresets.js';

function makeRawBinaryStream(records) {
  const chunks = [];
  let total = 0;
  for (const [recType, dataType, payload = []] of records) {
    const recLen = 4 + payload.length;
    const buf = new Uint8Array(recLen);
    const dv = new DataView(buf.buffer);
    dv.setUint16(0, recLen, false);
    buf[2] = recType;
    buf[3] = dataType;
    for (let i = 0; i < payload.length; i++) buf[4 + i] = payload[i];
    chunks.push(buf);
    total += recLen;
  }
  const out = new Uint8Array(total);
  let off = 0;
  for (const c of chunks) {
    out.set(c, off);
    off += c.length;
  }
  return out;
}

describe('Adversarial GDS Engine Verification & Deliberate Bug Detection', () => {
  it('handles REAL8 edge values, carries, negatives, overflow, and truncated buffers safely', () => {
    // Sub-nm, exact base-16 powers, negative scale/angle values
    for (const v of [0, -0, 1e-12, 1e-9, 5e-10, 0.0625, 0.9999999999, 16, 256, -0.001, -45, -123.456789]) {
      const dec = gdsReal8ToIeee(ieeeToGdsReal8(v));
      if (v === 0) expect(dec).toBe(0);
      else expect(Math.abs(dec - v) / Math.abs(v)).toBeLessThan(1e-12);
    }

    // Valid near-max REAL8 (~16^63 * (1 - 1e-16)) round-trips cleanly; >= 16^64 overflows
    const maxValid = Math.pow(16, 63) * (1 - 1e-16);
    const encMax = ieeeToGdsReal8(maxValid);
    expect(encMax[0]).toBe(0x7f);
    expect(() => ieeeToGdsReal8(Math.pow(16, 64))).toThrow(/exponent range/i);
    expect(() => gdsReal8ToIeee(new Uint8Array(4), 0)).toThrow(/Truncated/);
  });

  it('catches deliberately flawed naive algorithms (bbox enclosure, bbox union area, shape.net trust, mitered U-turns)', () => {
    // 1. Naive bbox enclosure trap: VIA1 falls inside M2 L-shape's outer bbox, yet sits inside L's empty notch!
    const lPadPts = [
      { x: 0, y: 0 }, { x: 600, y: 0 }, { x: 600, y: 200 },
      { x: 200, y: 200 }, { x: 200, y: 600 }, { x: 0, y: 600 },
    ];
    const viaPts = [
      { x: 350, y: 350 }, { x: 450, y: 350 }, { x: 450, y: 450 }, { x: 350, y: 450 },
    ];
    const lBox = polygonBbox(lPadPts);
    const vBox = polygonBbox(viaPts);
    const naiveBboxEnclosed =
      vBox.x1 >= lBox.x1 && vBox.x2 <= lBox.x2 && vBox.y1 >= lBox.y1 && vBox.y2 <= lBox.y2;
    expect(naiveBboxEnclosed).toBe(true); // Buggy bbox falsely thinks VIA1 is enclosed!
    const exactEnc = checkPolygonEnclosure(lPadPts, viaPts);
    expect(exactEnc.isEnclosed).toBe(false);
    expect(exactEnc.missingOverlap).toBe(true);

    // 2. Naive union sum trap on donut hole ring
    const ringDb = createLayoutDatabase({
      id: 'ring-hole',
      topCell: 'RING',
      cells: {
        RING: {
          name: 'RING',
          shapes: [
            makeRect('L', 'M1', 0, 0, 200, 1000),
            makeRect('R', 'M1', 800, 0, 1000, 1000),
            makeRect('B', 'M1', 0, 0, 1000, 200),
            makeRect('T', 'M1', 0, 800, 1000, 1000),
          ],
          instances: [],
          texts: [],
        },
      },
    });
    const ringShapes = flattenLayout(ringDb).shapes;
    const naiveSumArea = ringShapes.reduce((acc, s) => acc + s.areaDbu2, 0);
    expect(naiveSumArea).toBe(800_000); // Naive sum double-counts all 4 corners!
    expect(unionAreaPolygons(ringShapes.map((s) => s.points))).toBe(640_000);

    // 3. Naive LVS trusting shape.net misses missing-VIA open and cross-net short
    const buggyMetaDb = createLayoutDatabase({
      id: 'naive-net',
      topCell: 'TOP',
      cells: {
        TOP: {
          name: 'TOP',
          shapes: [
            makeRect('A_M1', 'M1', 0, 0, 1000, 200, { net: 'SIG1' }),
            makeRect('A_M2', 'M2', 800, 0, 1600, 200, { net: 'SIG1' }), // No VIA1!
            makeRect('B_M1', 'M1', 0, 0, 200, 600, { net: 'SIG2' }),     // Physically overlaps A_M1!
          ],
          instances: [],
          texts: [
            makeText('T1', 'M1', 100, 100, 'SIG1'),
            makeText('T2', 'M2', 1400, 100, 'SIG1'),
            makeText('T3', 'M1', 100, 500, 'SIG2'),
          ],
        },
      },
      referenceNetlist: {
        expectedNets: [
          { netName: 'SIG1', pins: ['SIG1'] },
          { netName: 'SIG2', pins: ['SIG2'] },
        ],
      },
    });
    const lvs = runEducationalLvs(buggyMetaDb);
    expect(lvs.passed).toBe(false);
    expect(lvs.shorts.some((s) => s.nets.includes('SIG1') && s.nets.includes('SIG2'))).toBe(true);
    expect(lvs.opens.some((o) => o.netName === 'SIG1')).toBe(true);

    // 4. U-turn PATH self-overlap: naive single contour folds into 420,000 bowtie; flattenLayout decomposes cleanly to 330,000!
    const uTurnPts = [{ x: 0, y: 0 }, { x: 1000, y: 0 }, { x: 1000, y: 100 }, { x: 0, y: 100 }];
    expect(isSimplePolygon(pathToPolygonVertices(uTurnPts, 200, 0))).toBe(false);
    const uTurnDb = createLayoutDatabase({
      id: 'uturn-db',
      topCell: 'UTURN',
      cells: {
        UTURN: {
          name: 'UTURN',
          shapes: [makePath('U', 'M1', uTurnPts, 200, { pathType: 0 })],
          instances: [],
          texts: [],
        },
      },
    });
    const flatU = flattenLayout(uTurnDb);
    expect(unionAreaPolygons(flatU.shapes.map((s) => s.points))).toBe(330_000);
    expect(runEducationalDrc(uTurnDb).passed).toBe(true);
  });

  it('matches Euclidean diagonal corner spacing and round-cap PATH semantics cleanly', () => {
    // Diagonal distance: sqrt(100^2 + 100^2) = 141.421 >= 140 (PASS) vs sqrt(90^2 + 90^2) = 127.279 < 140 (FAIL)
    const dPass = createLayoutDatabase({
      id: 'diag-pass',
      topCell: 'D',
      cells: {
        D: {
          name: 'D',
          shapes: [makeRect('R1', 'M1', 0, 0, 200, 200), makeRect('R2', 'M1', 300, 300, 500, 500)],
          instances: [],
          texts: [],
        },
      },
    });
    expect(runEducationalDrc(dPass).passed).toBe(true);

    const dFail = createLayoutDatabase({
      id: 'diag-fail',
      topCell: 'D',
      cells: {
        D: {
          name: 'D',
          shapes: [makeRect('R1', 'M1', 0, 0, 200, 200), makeRect('R2', 'M1', 290, 290, 490, 490)],
          instances: [],
          texts: [],
        },
      },
    });
    const dFailRes = runEducationalDrc(dFail);
    expect(dFailRes.passed).toBe(false);
    expect(dFailRes.violations[0].ruleId).toBe('DRC-S-M1');
    expect(dFailRes.violations[0].measuredValue).toBeCloseTo(0.1273, 3);

    // Round-cap PATH (pathType 1): area ~ 200*1000 + pi*100^2 = 231,416 DBU^2; clean DRC at w=200, fails DRC-W-M1 at w=100
    const rndPassDb = createLayoutDatabase({
      id: 'rnd-pass',
      topCell: 'R',
      cells: {
        R: {
          name: 'R',
          shapes: [makePath('PR', 'M1', [{ x: 2000, y: 1000 }, { x: 3000, y: 1000 }], 200, { pathType: 1 })],
          instances: [],
          texts: [],
        },
      },
    });
    const rndFlat = flattenLayout(rndPassDb);
    expect(Math.abs(rndFlat.shapes[0].areaDbu2 - (200_000 + Math.PI * 10_000))).toBeLessThan(400);
    expect(runEducationalDrc(rndPassDb).passed).toBe(true);

    const rndFailDb = createLayoutDatabase({
      id: 'rnd-fail',
      topCell: 'R',
      cells: {
        R: {
          name: 'R',
          shapes: [makePath('PR_NAR', 'M1', [{ x: 2000, y: 1000 }, { x: 3000, y: 1000 }], 100, { pathType: 1 })],
          instances: [],
          texts: [],
        },
      },
    });
    expect(runEducationalDrc(rndFailDb).violations.some((v) => v.ruleId === 'DRC-W-M1')).toBe(true);
  });

  it('preserves negative/large coordinates and combined STRANS (reflectX + mag + angle) SREF/AREF across binary round-trip', () => {
    const advDb = createLayoutDatabase({
      id: 'neg-strans',
      topCell: 'STRANS_TOP',
      cells: {
        SUB: {
          name: 'SUB',
          shapes: [
            makeRect('N_R', 'M1', -250000, -180000, -240000, -179600),
            makeRect('L_R', 'M1', 0, 0, 400, 200),
          ],
          instances: [],
          texts: [makeText('N_T', 'M1', -245000, -179800, 'NEG_NET')],
        },
        STRANS_TOP: {
          name: 'STRANS_TOP',
          shapes: [],
          instances: [
            { id: 'U1', type: 'sref', cellName: 'SUB', x: 1000, y: 1000, angle: 90, reflectX: true, mag: 2 },
            {
              id: 'A1',
              type: 'aref',
              cellName: 'SUB',
              x: 4000,
              y: 1000,
              cols: 2,
              rows: 3,
              colStepX: 0,
              colStepY: 600,
              rowStepX: -500,
              rowStepY: 0,
              angle: 90,
              reflectX: true,
              mag: 1,
            },
          ],
          texts: [],
        },
      },
    });

    const bin = exportLayoutToGdsBinary(advDb);
    const { db: reimp } = importGdsBinaryToLayout(bin);
    const fOrig = flattenLayout(advDb);
    const fReimp = flattenLayout(reimp);
    expect(fReimp.bbox).toEqual(fOrig.bbox);
    expect(unionAreaPolygons(fReimp.shapes.map((s) => s.points))).toBe(unionAreaPolygons(fOrig.shapes.map((s) => s.points)));
    expect(fReimp.texts.length).toBe(fOrig.texts.length);
  });

  it('rejects malformed binary GDSII streams, unsupported extension records, nested structures, and excessive hierarchy depth', () => {
    const header = [0x00, 0x02, [0x02, 0x58]]; // HEADER v600
    const bgnlib = [0x01, 0x02, new Array(24).fill(0)];
    const libname = [0x02, 0x06, [0x41, 0x41]]; // 'AA'
    const bgnstr = [0x05, 0x02, new Array(24).fill(0)];
    const strnameA = [0x06, 0x06, [0x54, 0x4f, 0x50, 0x00]]; // 'TOP'
    const endstr = [0x07, 0x00];
    const endlib = [0x04, 0x00];

    // 1. PATHTYPE 4 / BGNEXTN unsupported
    const badPathType = makeRawBinaryStream([
      header, bgnlib, libname, bgnstr, strnameA,
      [0x09, 0x00], [0x21, 0x02, [0x00, 0x04]], [0x11, 0x00],
      endstr, endlib,
    ]);
    expect(() => importGdsBinaryToLayout(badPathType)).toThrow(/PATHTYPE 4/);

    // 2. STRANS absolute flag (0x0002) unsupported
    const badStrans = makeRawBinaryStream([
      header, bgnlib, libname, bgnstr, strnameA,
      [0x0a, 0x00], [0x12, 0x06, [0x54, 0x4f, 0x50, 0x00]], [0x1a, 0x01, [0x00, 0x02]], [0x10, 0x03, new Array(8).fill(0)], [0x11, 0x00],
      endstr, endlib,
    ]);
    expect(() => importGdsBinaryToLayout(badStrans)).toThrow(/STRANS/);

    // 3. AREF COLROW <= 0 rejected
    const badColrow = makeRawBinaryStream([
      header, bgnlib, libname, bgnstr, strnameA,
      [0x0b, 0x00], [0x12, 0x06, [0x54, 0x4f, 0x50, 0x00]], [0x13, 0x02, [0x00, 0x00, 0x00, 0x02]], [0x10, 0x03, new Array(24).fill(0)], [0x11, 0x00],
      endstr, endlib,
    ]);
    expect(() => importGdsBinaryToLayout(badColrow)).toThrow(/COLROW/);

    // 4. Nested BGNSTR (missing ENDSTR)
    const nestedStr = makeRawBinaryStream([header, bgnlib, libname, bgnstr, strnameA, bgnstr, endlib]);
    expect(() => importGdsBinaryToLayout(nestedStr)).toThrow(/nested BGNSTR|ENDLIB/i);

    // 5. Hierarchy depth > 16 chain rejected cleanly
    const deepCells = {};
    for (let i = 0; i < 20; i++) {
      deepCells[`C${i}`] = {
        name: `C${i}`,
        shapes: [makeRect(`R${i}`, 'M1', 0, 0, 200, 200)],
        instances: i < 19 ? [{ id: `I${i}`, type: 'sref', cellName: `C${i + 1}`, x: 0, y: 0 }] : [],
        texts: [],
      };
    }
    const deepDb = createLayoutDatabase({ id: 'deep', topCell: 'C0', cells: deepCells });
    expect(() => flattenLayout(deepDb)).toThrow(/depth exceeded/i);
  });

  it('catches each of the 7 seeded Capstone bugs independently when the other 6 are resolved', () => {
    // 7 distinct single-bug reversions from the verified clean capstone MUST each fail!
    const clean = buildSolvedTapeoutCapstoneForVerification();
    expect(runUnifiedVerificationSuite(clean).isEducationallyReady).toBe(true);

    // 1. Revert W_CLK_M1 to 80 nm width
    const b1 = cloneLayoutDatabase(clean);
    b1.cells.CHIP_TAPEOUT_TOP.shapes.find((s) => s.id === 'W_CLK_M1').y2 = 3940;
    const s1 = runUnifiedVerificationSuite(b1);
    expect(s1.isEducationallyReady).toBe(false);
    expect(s1.drcResult.violations.some((v) => v.ruleId === 'DRC-W-M1')).toBe(true);

    // 2. Revert W_BUS_B spacing to 90 nm
    const b2 = cloneLayoutDatabase(clean);
    const busB = b2.cells.CHIP_TAPEOUT_TOP.shapes.find((s) => s.id === 'W_BUS_B');
    busB.y1 = 3050;
    busB.y2 = 3210;
    const s2 = runUnifiedVerificationSuite(b2);
    expect(s2.isEducationallyReady).toBe(false);
    expect(s2.drcResult.violations.some((v) => v.ruleId === 'DRC-S-M1')).toBe(true);

    // 3. Re-add SHORT_BRIDGE_M1 between DATA and RST
    const b3 = cloneLayoutDatabase(clean);
    b3.cells.CHIP_TAPEOUT_TOP.shapes.push(makeRect('SHORT_BRIDGE_M1', 'M1', 2350, 2160, 2550, 2440));
    const s3 = runUnifiedVerificationSuite(b3);
    expect(s3.isEducationallyReady).toBe(false);
    expect(s3.lvsResult.shorts.length).toBeGreaterThan(0);

    // 4. Remove V1_OUT_FIX via between W_OUT_M1 and W_OUT_M2
    const b4 = cloneLayoutDatabase(clean);
    b4.cells.CHIP_TAPEOUT_TOP.shapes = b4.cells.CHIP_TAPEOUT_TOP.shapes.filter((s) => s.id !== 'V1_OUT_FIX');
    const s4 = runUnifiedVerificationSuite(b4);
    expect(s4.isEducationallyReady).toBe(false);
    expect(s4.lvsResult.opens.some((o) => o.netName === 'OUT')).toBe(true);

    // 5. Revert W_CTRL_M2 x1 to 3380 nm (only 20 nm enclosure < 50 nm)
    const b5 = cloneLayoutDatabase(clean);
    b5.cells.CHIP_TAPEOUT_TOP.shapes.find((s) => s.id === 'W_CTRL_M2').x1 = 3380;
    const s5 = runUnifiedVerificationSuite(b5);
    expect(s5.isEducationallyReady).toBe(false);
    expect(s5.drcResult.violations.some((v) => v.ruleId === 'DRC-ENC-VIA1-UP')).toBe(true);

    // 6. Revert W_ANT_M2 x2 to 5400 nm (AR = 350 > 300)
    const b6 = cloneLayoutDatabase(clean);
    b6.cells.CHIP_TAPEOUT_TOP.shapes.find((s) => s.id === 'W_ANT_M2').x2 = 5400;
    const s6 = runUnifiedVerificationSuite(b6);
    expect(s6.isEducationallyReady).toBe(false);
    expect(s6.checks.ANTENNA.status).toBe('FAIL');

    // 7. Revert W_BIAS_DATATYPE back to datatype 20 (PIN only -> BIAS_EN open)
    const b7 = cloneLayoutDatabase(clean);
    const bias = b7.cells.CHIP_TAPEOUT_TOP.shapes.find((s) => s.id === 'W_BIAS_DATATYPE');
    bias.datatype = 20;
    bias.purpose = 'pin';
    const s7 = runUnifiedVerificationSuite(b7);
    expect(s7.isEducationallyReady).toBe(false);
    expect(s7.checks.LVS.status).toBe('FAIL');

    // 8. Revert CMP dummy metal fill -> windowed density fails even when all 7 other defects are fixed
    const b8 = cloneLayoutDatabase(clean);
    b8.cells.CHIP_TAPEOUT_TOP.shapes = b8.cells.CHIP_TAPEOUT_TOP.shapes.filter(
      (s) => s.purpose !== 'dummy-fill' && !String(s.id).startsWith('FILL_')
    );
    const s8 = runUnifiedVerificationSuite(b8);
    expect(s8.isEducationallyReady).toBe(false);
    expect(s8.checks.DENSITY.status).toBe('FAIL');
    expect(s8.drcResult.violations.some((v) => String(v.ruleId).startsWith('DRC-DEN-'))).toBe(true);

    // Reject DRC-violating dummy fill touching or within min spacing of W_VDD_RAIL
    const bDrcFill = cloneLayoutDatabase(clean);
    bDrcFill.cells.CHIP_TAPEOUT_TOP.shapes.push(
      makeRect('FILL_BAD_CLOSE', 'M1', 1200, 3920, 1600, 4120, { purpose: 'dummy-fill' }) // 80nm gap < 140nm from W_VDD_RAIL (y1=4200)
    );
    const sDrcFill = runUnifiedVerificationSuite(bDrcFill);
    expect(sDrcFill.isEducationallyReady).toBe(false);
    expect(sDrcFill.checks.DRC.status).toBe('FAIL');

    // Reject excessive >75% overfill plate triggering CMP erosion violation
    const bOver = cloneLayoutDatabase(clean);
    bOver.cells.CHIP_TAPEOUT_TOP.shapes.push(
      makeRect('FILL_OVERDENSE_M2', 'M2', 2600, 2100, 5400, 4400, { purpose: 'dummy-fill' })
    );
    const sOver = runUnifiedVerificationSuite(bOver);
    expect(sOver.isEducationallyReady).toBe(false);
    expect(sOver.checks.DENSITY.status).toBe('FAIL');
  });
});

describe('Independent GDS Studio audit', () => {
  function layout(shapes = []) {
    return createLayoutDatabase({ cells: { TOP: { shapes, instances: [], texts: [] } } });
  }

  it('preserves a small polygon far from the origin in both windings and in the stream', () => {
    const x = 999999000;
    const points = [{ x, y: x }, { x: x + 125, y: x }, { x: x + 125, y: x + 200 }, { x, y: x + 200 }];
    expect(polygonAreaDbu2(points)).toBe(25000);
    expect(polygonAreaDbu2([...points].reverse())).toBe(25000);
    const db = layout([{ id: 'far', type: 'polygon', layerKey: 'M1', gdsLayer: 30, datatype: 0, points }]);
    const back = importGdsBinaryToLayout(exportLayoutToGdsBinary(db)).db;
    expect(flattenLayout(back).shapes[0].areaDbu2).toBe(25000);
  });

  it('rejects a polygon that touches a nonadjacent edge', () => {
    const points = [[0,0], [400,0], [400,400], [200,0], [0,400]].map(([x,y]) => ({x,y}));
    expect(validateLayoutDatabase(layout([{ type: 'polygon', layerKey: 'M1', points }])).isValid).toBe(false);
  });

  it('does not certify empty geometry or a layer that has no mapped drawing rules', () => {
    expect(runUnifiedVerificationSuite(layout()).isEducationallyReady).toBe(false);
    const unknown = makeRect('other', 'L700', 0, 0, 500, 500, { gdsLayer: 700 });
    expect(runUnifiedVerificationSuite(layout([unknown])).isEducationallyReady).toBe(false);
  });

  it('rejects contradictory layer identity and inconsistent DBU scales', () => {
    const db = layout([makeRect('a', 'M1', 0, 0, 500, 500, { gdsLayer: 99 })]);
    expect(validateLayoutDatabase(db).isValid).toBe(false);
    db.cells.TOP.shapes[0].gdsLayer = 30;
    db.units.dbuPerUm = 2000;
    expect(validateLayoutDatabase(db).isValid).toBe(false);
  });

  it('applies the same physical 120 nm width at half-nanometer DBU', () => {
    const db = layout([makeRect('thin', 'M1', 0, 0, 1000, 200)]);
    Object.assign(db.units, { dbuPerUm: 2000, dbuInMeters: 5e-10, gridDbu: 10 });
    const back = importGdsBinaryToLayout(exportLayoutToGdsBinary(db)).db;
    expect(runEducationalDrc(back).violations.map(v => v.ruleId)).toContain('DRC-W-M1');
    back.cells.TOP.shapes[0].y2 = 240;
    expect(runEducationalDrc(back).passed).toBe(true);
  });

  it('uses the deck grid even if a layout requests a finer editing snap', () => {
    const db = layout([makeRect('off', 'M1', 1, 0, 501, 500)]);
    db.units.gridDbu = 1;
    expect(runEducationalDrc(db).violations.map(v => v.ruleId)).toContain('DRC-GRID-01');
  });

  it('checks every prescribed CMP step including the trailing window', () => {
    const db = layout([makeRect('stripe', 'M1', 0, 0, 12500, 500)]);
    const r = evaluateCmpWindowDensity(db, { layers: ['M1'], regionRect: { x1: 0, y1: 0, x2: 12500, y2: 2000 } });
    expect(r.layers.M1.windows.map(w => w.rect.x1)).toEqual([0,1000,2000,3000,4000,5000,6000,7000,8000,9000,10000,10500]);
  });

  it('keeps mandatory CMP active and detects removal of fill alone', () => {
    const db = buildSolvedTapeoutCapstoneForVerification();
    const top = db.cells[db.topCell];
    top.shapes = top.shapes.filter(s => s.purpose !== 'dummy-fill');
    const result = runUnifiedVerificationSuite(db, { checkDensity: false });
    expect(result.checks.DENSITY.status).toBe('FAIL');
    expect(result.isEducationallyReady).toBe(false);
  });

  it('rejects a supplied empty schematic and identifies an extra transistor', () => {
    const db = createCmosInverterPreset();
    db.referenceNetlist.expectedDevices.pop();
    const suite = runUnifiedVerificationSuite(db);
    expect(suite.checks.LVS.status).toBe('FAIL');
    expect(generateReadinessReportText(db, suite)).toMatch(/unexpected.*MOS/i);
    db.referenceNetlist = { expectedNets: [] };
    expect(runUnifiedVerificationSuite(db).isEducationallyReady).toBe(false);
    expect(runEducationalLvs(db).passed).toBe(false);
  });

  it('does not accept annotation text as a physical reference pin', () => {
    const db = layout([makeRect('a', 'M1', 0, 0, 500, 500)]);
    db.cells.TOP.texts.push(makeText('label', 'M1', 100, 100, 'IN', { datatype: 16 }));
    db.referenceNetlist = { expectedNets: [{ netName: 'IN', pins: ['IN'] }] };
    expect(runEducationalLvs(db).passed).toBe(false);
  });

  it('rejects ambiguous streams with missing units, missing datatype or an open boundary', () => {
    const stream = exportLayoutToGdsBinary(layout([makeRect('a', 'M1', 0, 0, 500, 500)]));
    const records = [];
    for (let pos = 0; pos < stream.length;) {
      const length = stream[pos] * 256 + stream[pos + 1];
      records.push(Array.from(stream.slice(pos, pos + length)));
      pos += length;
    }
    for (const type of [0x03, 0x0e]) {
      const incomplete = Uint8Array.from(records.filter(r => r[2] !== type).flat());
      expect(() => importGdsBinaryToLayout(incomplete)).toThrow();
    }
    records.find(r => r[2] === 0x10)[43] = 1;
    expect(() => importGdsBinaryToLayout(Uint8Array.from(records.flat()))).toThrow(/closed/i);
  });

  it('round trips unsigned layer and datatype identifiers', () => {
    const shape = makeRect('custom', 'L40000', 0, 0, 400, 500, { gdsLayer: 40000, datatype: 50000 });
    const back = importGdsBinaryToLayout(exportLayoutToGdsBinary(layout([shape]))).db;
    expect(back.cells.TOP.shapes[0]).toMatchObject({ gdsLayer: 40000, datatype: 50000 });
  });

  it('rejects fractional array pitch instead of shifting repeated geometry', () => {
    const db = layout();
    db.cells.LEAF = { shapes: [makeRect('a','M1',0,0,400,400)], instances: [], texts: [] };
    db.cells.TOP.instances.push({ type: 'aref', cellName: 'LEAF', x: 0, y: 0, cols: 2, rows: 1, colStepX: 600 });
    const stream = exportLayoutToGdsBinary(db);
    for (let i = 0; i < stream.length; i += stream[i] * 256 + stream[i + 1]) {
      if (stream[i + 2] === 0x10 && stream[i + 1] === 28) stream[i + 15] += 1;
    }
    expect(() => importGdsBinaryToLayout(stream)).toThrow(/pitch/i);
  });

  it('grades the actual capstone against fixed endpoints, reference, region and export', () => {
    const db = buildSolvedTapeoutCapstoneForVerification();
    const grade = (exportedGdsVerified = true) => validateGDSFinalCapstone({
      layoutDb: db, exportedGdsVerified, flowSummaryConcept: CORRECT_FLOW_SUMMARY_ID,
    });
    expect(grade()).toMatchObject({ passed: true, score: 50 });
    expect(grade(false).passed).toBe(false);
    expect(grade('PASS').passed).toBe(false);
    delete db.referenceNetlist;
    db.metadata.cmpRegionRect = { x1: 0, y1: 0, x2: 1, y2: 1 };
    expect(grade().passed).toBe(true);
    const top = db.cells[db.topCell];
    const shapes = top.shapes;
    for (const id of ['W_BUS_B', 'V1_ANT', 'V1_OUT_FIX']) {
      top.shapes = shapes.filter(s => s.id !== id);
      expect(grade().passed, id).toBe(false);
    }
    top.texts = top.texts.filter(t => t.id !== 'P_OUT_2');
    expect(grade().passed).toBe(false);
    top.shapes = shapes.filter(s => s.purpose !== 'dummy-fill');
    expect(grade().densityClean).toBe(false);
  });

  it('rechecks the current database when formatting a previously passing report', () => {
    const db = layout([makeRect('ok','M1',0,0,500,500)]);
    const old = runUnifiedVerificationSuite(db);
    expect(old.isEducationallyReady).toBe(true);
    db.cells.TOP.shapes.length = 0;
    expect(generateReadinessReportText(db, old)).toContain('NOT READY');
    db.cells.TOP.instances = {};
    expect(generateReadinessReportText(db, old)).toContain('Schema Error');
  });

  it('bounds nested replication even when the leaf has only labels', () => {
    const db = layout();
    const array = cellName => ({ type: 'aref', cellName, cols: 200, rows: 1, x: 0, y: 0, colStepX: 500 });
    db.cells.TOP.instances.push(array('MID'));
    db.cells.MID = { instances: [array('END')], shapes: [], texts: [] };
    db.cells.END = { instances: [], shapes: [], texts: [makeText('p','M1',0,0,'P')] };
    expect(validateLayoutDatabase(db).errors.join()).toMatch(/expanded hierarchy/i);
  });

  it('blocks unmeasurable CMP instead of coarsening or passing the sweep', () => {
    const db = layout([makeRect('ok','M1',0,0,500,500)]);
    for (const x2 of [0, 10000000]) {
      const suite = runUnifiedVerificationSuite(db, { checkDensity: true,
        densityLayers: ['M1'], densityRegionRect: { x1: 0, y1: 0, x2, y2: 2000 } });
      expect(suite.checks.DENSITY.status).toBe('FAIL');
      expect(suite.isEducationallyReady).toBe(false);
    }
  });

  it('refuses to remap an unsupported upstream M4 route onto M1', () => {
    const segments = [{ layer: 'M4', x1: 0, y1: 0, x2: 2, y2: 0 }];
    const result = adaptUpstreamStageArtifactsToGdsLayout({
      levelProgress: { 'rt-5': { artifacts: { measurements: { segments } } } },
    });
    expect(result.available).toBe(false);
    expect(result.reason).toContain('M4');
  });

  it('counts overlapping gate area once and refuses unsupported extraction', () => {
    const db = createTapeoutCapstonePreset();
    const shapes = db.cells.GATE_LOAD_CELL.shapes;
    const poly = shapes.find(s => s.id === 'GL_POLY');
    shapes.push({ ...poly, id: 'duplicate-mask' });
    const antenna = analyzeLayoutAntenna(db);
    expect(antenna.netsAnalyzed[0].ratio).toBe(350);
    expect(antenna.passed).toBe(false);
    expect(analyzeLayoutAntenna(db, { targetStage: 'M9' }).passed).toBe(false);
    shapes.pop();
    Object.assign(poly, { type: 'polygon', points: [
      { x: 450, y: 20 }, { x: 550, y: 20 }, { x: 500, y: 500 },
    ] });
    const suite = runUnifiedVerificationSuite(db);
    expect(suite.checks.ANTENNA.status).toBe('FAIL');
    expect(suite.checks.CONNECTIVITY.status).toBe('FAIL');
    expect(runEducationalLvs(db).passed).toBe(false);
  });

  it('preserves long ASCII labels and refuses lossy text substitution', () => {
    const db = layout();
    const label = makeText('p', 'M1', 0, 0, 'A'.repeat(80));
    db.cells.TOP.texts.push(label);
    const back = importGdsBinaryToLayout(exportLayoutToGdsBinary(db)).db;
    expect(back.cells.TOP.texts[0].text).toBe(label.text);
    label.text = 'µ';
    expect(() => exportLayoutToGdsBinary(db)).toThrow(/ASCII/);
  });

  it('grades the whole CMP coupon and rejects contradictory mitigation or damaged signal tracks', () => {
    const db = prep.buildSolvedCmpLabLayoutForVerification();
    const grade = extra => prep.validateGDSTapeoutPrep({
      antennaRatioAns: 400, mitigationMode: 'm1-diode', diodeStage: 'M1',
      diodeDecision: prep.CORRECT_ANTENNA_DIODE_ID, opcConcept: prep.CORRECT_OPC_ID,
      cmpConcept: prep.CORRECT_CMP_CONCEPT_ID, cmpLayoutDb: db, ...extra,
    });
    expect(grade({}).score).toBe(45);
    expect(grade({ mitigationMode: 'm3-diode-too-late' }).passed).toBe(false);
    expect(grade({ mitigationMode: 'm3-jumper', diodeStage: 'none', jumperSplitFactor: 1.5 }).passed).toBe(false);
    expect(grade({ cmpLayoutDb: { cells: {} } }).passed).toBe(false);
    const top = db.cells[db.topCell];
    const shapes = top.shapes;
    top.shapes = shapes.filter(s => s.id !== 'CMP_VDD_M1');
    expect(grade({}).cmpLvsNoShort).toBe(false);
    top.shapes = shapes.filter(s => s.layerKey !== 'M3' || s.purpose !== 'dummy-fill');
    db.metadata.cmpRegionRect = { x1: 0, y1: 0, x2: 2000, y2: 2000 };
    expect(grade({ cmpLayers: ['M1'] }).passed).toBe(false);
    expect(grade({ cmpLayers: ['M1'] }).cmpReport.layers.M3.passed).toBe(false);
  });
});
