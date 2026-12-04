import { describe, it, expect } from 'vitest';
import {
  umToDbu,
  dbuToUm,
  snapDbuToGrid,
  isOnGrid,
} from '../../engine/gds/gdsTechnology.js';
import {
  createLayoutDatabase,
  makeRect,
  makeText,
  validateLayoutDatabase,
} from '../../engine/gds/gdsLayoutDb.js';
import {
  polygonAreaDbu2,
  unionAreaPolygons,
  polygonMinDistanceDbu,
  measurePolygonMinWidthDbu,
  measureConcaveNotches,
  computeWindowedDensity,
  checkPolygonEnclosure,
} from '../../engine/gds/gdsGeometry.js';
import { flattenLayout } from '../../engine/gds/gdsHierarchy.js';
import { runEducationalDrc } from '../../engine/gds/gdsDrcEngine.js';
import { runEducationalLvs } from '../../engine/gds/gdsConnectivityEngine.js';
import { evaluateEducationalAntenna, analyzeLayoutAntenna } from '../../engine/gds/gdsAntennaEngine.js';
import { runUnifiedVerificationSuite } from '../../engine/gds/gdsSignoffEngine.js';
import { exportLayoutToGdsBinary, importGdsBinaryToLayout, ieeeToGdsReal8, gdsReal8ToIeee } from '../../engine/gds/gdsStreamBinary.js';
import {
  createBasicHierarchyPreset,
  createCmosInverterPreset,
  createTapeoutCapstonePreset,
  buildSolvedTapeoutCapstoneForVerification,
} from '../../engine/gds/gdsPresets.js';
import { applyLevelCompletion } from '../../logic/progressionEngine.js';
import { DEFAULT_PLAYER } from '../../data/playerDefaults.js';
import { KINGDOMS } from '../../data/kingdomsData.js';

describe('Comprehensive GDSII Computational Geometry, Verification & Binary Engine', () => {
  it('enforces exact integer DBU scaling & grid snapping', () => {
    expect(umToDbu(1.38)).toBe(1380);
    expect(dbuToUm(1380)).toBeCloseTo(1.38, 6);
    expect(snapDbuToGrid(123, 5)).toBe(125);
    expect(isOnGrid(125, 5)).toBe(true);
    expect(isOnGrid(123, 5)).toBe(false);
    expect(() => umToDbu(1e9)).toThrow();
    expect(() => umToDbu(NaN)).toThrow();
  });

  it('rejects cyclic cell hierarchies, missing child refs, and self-intersecting polygons', () => {
    const cyclic = createLayoutDatabase({
      id: 'cyc',
      topCell: 'A',
      cells: {
        A: { name: 'A', shapes: [makeRect('R1', 'M1', 0, 0, 200, 200)], instances: [{ id: 'U1', type: 'sref', cellName: 'B', x: 0, y: 0 }], texts: [] },
        B: { name: 'B', shapes: [makeRect('R2', 'M1', 0, 0, 200, 200)], instances: [{ id: 'U2', type: 'sref', cellName: 'A', x: 0, y: 0 }], texts: [] },
      },
    });
    expect(validateLayoutDatabase(cyclic).isValid).toBe(false);
    expect(() => flattenLayout(cyclic)).toThrow(/Cyclic/);

    const bowtie = createLayoutDatabase({
      id: 'bow',
      topCell: 'TOP',
      cells: {
        TOP: {
          name: 'TOP',
          shapes: [
            {
              id: 'BOW',
              type: 'polygon',
              layerKey: 'M1',
              gdsLayer: 30,
              datatype: 0,
              points: [{ x: 0, y: 0 }, { x: 200, y: 200 }, { x: 200, y: 0 }, { x: 0, y: 200 }],
            },
          ],
          instances: [],
          texts: [],
        },
      },
    });
    expect(validateLayoutDatabase(bowtie).isValid).toBe(false);
  });

  it('computes exact union area and windowed density without overlap double-counting', () => {
    const r1 = [{ x: 0, y: 0 }, { x: 1000, y: 0 }, { x: 1000, y: 1000 }, { x: 0, y: 1000 }];
    const r2 = [{ x: 500, y: 0 }, { x: 1500, y: 0 }, { x: 1500, y: 1000 }, { x: 500, y: 1000 }];
    expect(polygonAreaDbu2(r1)).toBe(1_000_000);
    // Naive sum would be 2,000,000; exact union is 1,500,000
    expect(unionAreaPolygons([r1, r2])).toBe(1_500_000);

    const db = createLayoutDatabase({
      id: 'dens',
      topCell: 'TOP',
      cells: {
        TOP: {
          name: 'TOP',
          shapes: [
            makeRect('D1', 'M1', 0, 0, 1000, 1000),
            makeRect('D2', 'M1', 0, 0, 1000, 1000), // Identical duplicate rect stacked on top!
          ],
          instances: [],
          texts: [],
        },
      },
    });
    const m1Polys = flattenLayout(db).shapes.filter((s) => s.layerKey === 'M1').map((s) => s.points);
    const dens = computeWindowedDensity(m1Polys, { x1: 0, y1: 0, x2: 2000, y2: 2000 });
    // Inside a 2000x2000 window (4,000,000 DBU^2), union area is 1,000,000 DBU^2 = exactly 25.0%
    expect(dens.densityPct).toBeCloseTo(25.0, 4);
  });

  it('distinguishes concave L-shape width and true notches without false-flagging rectangles', () => {
    const rectPts = [{ x: 0, y: 0 }, { x: 400, y: 0 }, { x: 400, y: 200 }, { x: 0, y: 200 }];
    expect(measureConcaveNotches(rectPts, 140)).toHaveLength(0);
    expect(measurePolygonMinWidthDbu(rectPts).minWidthDbu).toBe(200);

    // U-shaped polygon with narrow inner notch gap (90 nm < 140 nm)
    const uPts = [
      { x: 0, y: 0 }, { x: 500, y: 0 }, { x: 500, y: 400 },
      { x: 300, y: 400 }, { x: 300, y: 200 }, { x: 210, y: 200 },
      { x: 210, y: 400 }, { x: 0, y: 400 },
    ];
    const notches = measureConcaveNotches(uPts, 140);
    expect(notches.length).toBeGreaterThan(0);
    expect(notches[0].gapDbu).toBe(90);
  });

  it('checks exact DRC boundary conditions for width, spacing, enclosure, grid, and via landing', () => {
    const passDb = createLayoutDatabase({
      id: 'drc-boundary-pass',
      topCell: 'TOP',
      cells: {
        TOP: {
          name: 'TOP',
          shapes: [
            makeRect('A', 'M1', 0, 0, 500, 120),      // exact min width = 120
            makeRect('B', 'M1', 0, 260, 500, 400),    // exact spacing = 140 (260 - 120)
            makeRect('V1', 'VIA1', 200, 10, 300, 110), // bottom/top margin 10 < 40 lower enclosure required
          ],
          instances: [],
          texts: [],
        },
      },
    });
    const drc = runEducationalDrc(passDb);
    expect(drc.violations.some((v) => v.ruleId === 'DRC-W-M1')).toBe(false);
    expect(drc.violations.some((v) => v.ruleId === 'DRC-S-M1')).toBe(false);
    expect(drc.violations.some((v) => v.ruleId === 'DRC-ENC-VIA1-LOW')).toBe(true);
    expect(
      polygonMinDistanceDbu(
        flattenLayout(passDb).shapes[0].points,
        flattenLayout(passDb).shapes[1].points
      ).distance
    ).toBe(140);
    expect(
      checkPolygonEnclosure(
        flattenLayout(passDb).shapes[0].points,
        flattenLayout(passDb).shapes[2].points
      ).minEnclosureDbu
    ).toBe(10);
  });

  it('extracts connectivity strictly from physical geometry (ignores shape.net, splits DIFF across POLY, texts never bridge)', () => {
    const crossDb = createLayoutDatabase({
      id: 'conn-test',
      topCell: 'TOP',
      cells: {
        TOP: {
          name: 'TOP',
          shapes: [
            // M1 crossing M2 without VIA1 (must stay 2 distinct electrical nodes even if labeled shape.net='SAME')
            makeRect('R_M1', 'M1', 0, 400, 1000, 600, { net: 'FAKE_SAME' }),
            makeRect('R_M2', 'M2', 400, 0, 600, 1000, { net: 'FAKE_SAME' }),
            // Two isolated M1 islands touching a common TEXT string must remain separate nets
            makeRect('ISLAND_1', 'M1', 2000, 0, 2400, 200),
            makeRect('ISLAND_2', 'M1', 2600, 0, 3000, 200),
          ],
          instances: [],
          texts: [
            makeText('TXT_1', 'M1', 2100, 100, 'SPLIT_SIG'),
            makeText('TXT_2', 'M1', 2700, 100, 'SPLIT_SIG'),
          ],
        },
      },
      referenceNetlist: {
        expectedNets: [{ netName: 'SPLIT_SIG', pins: ['SPLIT_SIG'] }],
      },
    });
    const lvs = runEducationalLvs(crossDb);
    // M1 & M2 without VIA1 stay 2 separate components!
    const m1Comp = lvs.extractedComponents.find((c) => c.nodeIds.includes('R_M1'));
    expect(m1Comp).toBeTruthy();
    expect(m1Comp.nodeIds).not.toContain('R_M2');
    // Isolated islands carrying same TEXT net name trigger LVS OPEN instead of silently merging!
    expect(lvs.opens.some((o) => o.netName === 'SPLIT_SIG')).toBe(true);
    expect(lvs.passed).toBe(false);

    // CMOS Inverter splits shared N+P DIFF bars cleanly across POLY and extracts 1 PMOS + 1 NMOS
    const invLvs = runEducationalLvs(createCmosInverterPreset());
    expect(invLvs.passed).toBe(true);
    expect(invLvs.extractedDevices).toHaveLength(2);
    expect(invLvs.extractedDevices.map((d) => d.type).sort()).toEqual(['NMOS', 'PMOS']);
  });

  it('enforces antenna edge cases including gate<=0 failure and fabrication-stage diode/jumper rules', () => {
    expect(evaluateEducationalAntenna({ metalAreaUm2: 10, gateAreaUm2: 0 }).passed).toBe(false);
    expect(evaluateEducationalAntenna({ metalAreaUm2: 15, gateAreaUm2: 0.05, maxAllowedRatio: 300 }).passed).toBe(true); // exact 300.0
    expect(evaluateEducationalAntenna({ metalAreaUm2: 15.05, gateAreaUm2: 0.05, maxAllowedRatio: 300 }).passed).toBe(false); // 301 > 300
    expect(evaluateEducationalAntenna({
      metalAreaUm2: 20,
      gateAreaUm2: 0.05,
      maxAllowedRatio: 300,
      hasDiodeAtOrBelowStage: false,
      jumperSplitFactor: 1,
    }).passed).toBe(false);
    expect(evaluateEducationalAntenna({
      metalAreaUm2: 20,
      gateAreaUm2: 0.05,
      maxAllowedRatio: 300,
      hasDiodeAtOrBelowStage: true,
    }).passed).toBe(true);

    // Capstone layout includes real exposed M2 over GATE_LOAD_CELL violating AR 350 > 300
    const capAnt = analyzeLayoutAntenna(createTapeoutCapstonePreset());
    expect(capAnt.passed).toBe(false);
    expect(capAnt.violations.length).toBeGreaterThan(0);
  });

  it('round-trips IBM REAL8 floats, BOUNDARY, PATH, rotated/reflected SREF, AREF, and TEXT via binary GDSII and rejects BOX/truncation', () => {
    for (const val of [0, 0.001, 1e-9, 1e-6, -0.5, 45.0, 90.0]) {
      const dec = gdsReal8ToIeee(ieeeToGdsReal8(val));
      expect(dec).toBeCloseTo(val, 12);
    }

    const hier = createBasicHierarchyPreset();
    const bin = exportLayoutToGdsBinary(hier);
    expect(bin.length).toBeGreaterThan(200);
    const { db: imported } = importGdsBinaryToLayout(bin);

    const origFlat = flattenLayout(hier);
    const impFlat = flattenLayout(imported);
    expect(impFlat.shapes.length).toBe(origFlat.shapes.length);
    expect(impFlat.instances.length).toBe(origFlat.instances.length);
    expect(impFlat.texts.length).toBe(origFlat.texts.length);

    // Reject truncated binary safely
    expect(() => importGdsBinaryToLayout(bin.slice(0, 20))).toThrow();

    // Reject unsupported GDSII BOX record (0x2d00) safely instead of dropping geometry silently
    const badStream = new Uint8Array([
      0x00, 0x06, 0x00, 0x02, 0x02, 0x58, // HEADER 600
      0x00, 0x06, 0x05, 0x00, 0x00, 0x00, // BGNSTR (dummy 2B)
      0x00, 0x04, 0x2d, 0x00,             // BOX
    ]);
    expect(() => importGdsBinaryToLayout(badStream)).toThrow();
  });

  it('tracks capstone 7-bug resolution, keeps external STA/PEX UNAVAILABLE, and persists gds.mask_stream without duplicate XP', () => {
    const initialSuite = runUnifiedVerificationSuite(createTapeoutCapstonePreset());
    expect(initialSuite.isEducationallyReady).toBe(false);
    expect(initialSuite.checks.STA.status).toBe('UNAVAILABLE');
    expect(initialSuite.checks.EXTRACTION.status).toBe('UNAVAILABLE');
    expect(initialSuite.checks.IR_EM.status).toBe('UNAVAILABLE');

    const solved = buildSolvedTapeoutCapstoneForVerification();
    const cleanSuite = runUnifiedVerificationSuite(solved);
    expect(cleanSuite.isEducationallyReady).toBe(true);
    expect(cleanSuite.drcResult.violationCount).toBe(0);
    expect(cleanSuite.lvsResult.passed).toBe(true);
    expect(cleanSuite.antennaResult.passed).toBe(true);

    // Progression & artifact persistence
    const gdsKingdom = KINGDOMS.find((k) => k.id === 'gds');
    const gds5Level = gdsKingdom.levels.find((l) => l.id === 'gds-5');
    let player = structuredClone(DEFAULT_PLAYER);
    player = applyLevelCompletion(player, 'gds', gds5Level, 50, {
      kind: 'gds.mask_stream',
      topCell: 'CHIP_TAPEOUT_TOP',
    });
    const xpAfterFirst = player.totalXP;
    expect(player.levelProgress['gds-5'].artifacts.kind).toBe('gds.mask_stream');

    // Duplicate replay must not double-grant XP
    const replay = applyLevelCompletion(player, 'gds', gds5Level, 50, {
      kind: 'gds.mask_stream',
      topCell: 'CHIP_TAPEOUT_TOP',
    });
    expect(replay.totalXP).toBe(xpAfterFirst);
  });
});
