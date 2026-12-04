#!/usr/bin/env node
/**
 * tools/verify_klayout_gdstk.mjs
 * ==============================
 * Independent multi-tool cross-verification runner comparing PD Playground's
 * geometry, hierarchy, binary GDSII v6.0 encoder, DRC flags, and OASIS round-trips
 * directly against Python `klayout.db` and `gdstk`.
 *
 * Requires Python with `klayout` and `gdstk` installed. Writes all intermediate
 * binaries inside OS temp dir and removes them on exit.
 */

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, '..');

const { exportLayoutToGdsBinary, importGdsBinaryToLayout } = await import(
  `file://${repoRoot}/src/engine/gds/gdsStreamBinary.js`
);
const { flattenLayout } = await import(`file://${repoRoot}/src/engine/gds/gdsHierarchy.js`);
const { unionAreaPolygons } = await import(`file://${repoRoot}/src/engine/gds/gdsGeometry.js`);
const { runEducationalDrc } = await import(`file://${repoRoot}/src/engine/gds/gdsDrcEngine.js`);
const { createLayoutDatabase, makeRect, makePath, makeText, cloneLayoutDatabase } = await import(
  `file://${repoRoot}/src/engine/gds/gdsLayoutDb.js`
);
const { GDS_PRESETS, buildSolvedTapeoutCapstoneForVerification } = await import(
  `file://${repoRoot}/src/engine/gds/gdsPresets.js`
);

const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'pd-gds-klayout-'));

try {
  // Single-bug reversions of the solved capstone for its two geometric DRC bugs (width, spacing)
  const cleanCap = buildSolvedTapeoutCapstoneForVerification();
  const capBug1 = cloneLayoutDatabase(cleanCap);
  capBug1.cells.CHIP_TAPEOUT_TOP.shapes.find((s) => s.id === 'W_CLK_M1').y2 = 3940;
  const capBug2 = cloneLayoutDatabase(cleanCap);
  const bb = capBug2.cells.CHIP_TAPEOUT_TOP.shapes.find((s) => s.id === 'W_BUS_B');
  bb.y1 = 3050;
  bb.y2 = 3210;

  // Randomized 18-rect overlapping M1 case
  let seed = 42;
  const randInt = (lo, hi) => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return lo + (seed % (hi - lo + 1));
  };
  const randShapes = [];
  for (let i = 0; i < 18; i++) {
    const x1 = randInt(0, 60) * 50;
    const y1 = randInt(0, 40) * 50;
    randShapes.push(makeRect(`R_${i}`, 'M1', x1, y1, x1 + randInt(3, 12) * 50, y1 + randInt(3, 10) * 50));
  }

  const cases = [
    {
      name: 'small-far-from-origin', tolPct: 0,
      db: createLayoutDatabase({ cells: { TOP: {
        shapes: [makeRect('far', 'M1', 999999000, 999999000, 999999125, 999999200)],
        instances: [], texts: [],
      } } }),
    },
    ...GDS_PRESETS.map((p) => ({ name: p.id, db: p.create(), tolPct: 0 })),
    { name: 'capstone-solved', db: cleanCap, tolPct: 0 },
    { name: 'capstone-bug1-width-only', db: capBug1, tolPct: 0 },
    { name: 'capstone-bug2-space-only', db: capBug2, tolPct: 0 },
    {
      name: 'neg-large-coords',
      tolPct: 0,
      db: createLayoutDatabase({
        id: 'neg-large',
        topCell: 'NEG_TOP',
        cells: {
          NEG_TOP: {
            name: 'NEG_TOP',
            shapes: [
              makeRect('R_NEG', 'M1', -250000, -180000, -240000, -179600),
              makeRect('R_ZERO', 'M1', -400, -200, 600, 200),
            ],
            instances: [],
            texts: [makeText('T_NEG', 'M1', -245000, -179800, 'VSS_NEG')],
          },
        },
      }),
    },
    {
      name: 'sref-aref-rot-mx-mag',
      tolPct: 0,
      db: createLayoutDatabase({
        id: 'strans-combo',
        topCell: 'STRANS_TOP',
        cells: {
          SUB_B: {
            name: 'SUB_B',
            shapes: [makeRect('SB_R', 'M1', 0, 0, 400, 200), makeRect('SB_UP', 'M2', 100, 100, 300, 500)],
            instances: [],
            texts: [],
          },
          STRANS_TOP: {
            name: 'STRANS_TOP',
            shapes: [],
            instances: [
              { id: 'U_MX_ROT90_MAG2', type: 'sref', cellName: 'SUB_B', x: 1000, y: 1000, angle: 90, reflectX: true, mag: 2 },
              {
                id: 'U_AREF_ROT90_MX',
                type: 'aref',
                cellName: 'SUB_B',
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
      }),
    },
    {
      name: 'hole-ring-union',
      tolPct: 0,
      db: createLayoutDatabase({
        id: 'ring',
        topCell: 'RING_TOP',
        cells: {
          RING_TOP: {
            name: 'RING_TOP',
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
      }),
    },
    {
      name: 'uturn-self-overlap',
      tolPct: 0,
      db: createLayoutDatabase({
        id: 'uturn',
        topCell: 'UTURN_TOP',
        cells: {
          UTURN_TOP: {
            name: 'UTURN_TOP',
            shapes: [makePath('U_P', 'M1', [{ x: 0, y: 0 }, { x: 1000, y: 0 }, { x: 1000, y: 100 }, { x: 0, y: 100 }], 200, { pathType: 0 })],
            instances: [],
            texts: [],
          },
        },
      }),
    },
    {
      name: 'paths-pt0-pt1-pt2-l-bend',
      tolPct: 0.1, // Semicircular 16-segment discretization vs KLayout circle tolerance
      db: createLayoutDatabase({
        id: 'paths',
        topCell: 'PATH_TOP',
        cells: {
          PATH_TOP: {
            name: 'PATH_TOP',
            shapes: [
              makePath('P0', 'M1', [{ x: 0, y: 0 }, { x: 1000, y: 0 }, { x: 1000, y: 800 }], 200, { pathType: 0 }),
              makePath('P2', 'M1', [{ x: 2000, y: 0 }, { x: 3000, y: 0 }], 200, { pathType: 2 }),
              makePath('P1_RND', 'M1', [{ x: 2000, y: 1000 }, { x: 3000, y: 1000 }], 200, { pathType: 1 }),
            ],
            instances: [],
            texts: [],
          },
        },
      }),
    },
    {
      name: 'diag-corner-pass-vs-fail',
      tolPct: 0,
      db: createLayoutDatabase({
        id: 'diag',
        topCell: 'DIAG_TOP',
        cells: {
          DIAG_TOP: {
            name: 'DIAG_TOP',
            shapes: [
              makeRect('DA', 'M1', 0, 0, 200, 200),
              makeRect('DB_PASS', 'M1', 300, 300, 500, 500),
              makeRect('DC', 'M1', 1000, 0, 1200, 200),
              makeRect('DD_FAIL', 'M1', 1290, 290, 1490, 490),
            ],
            instances: [],
            texts: [],
          },
        },
      }),
    },
    {
      name: 'random-overlap-m1',
      tolPct: 0,
      db: createLayoutDatabase({
        id: 'rand',
        topCell: 'RAND_TOP',
        cells: { RAND_TOP: { name: 'RAND_TOP', shapes: randShapes, instances: [], texts: [] } },
      }),
    },
    {
      name: 'non-manhattan-chamfer',
      tolPct: 0,
      db: createLayoutDatabase({
        id: 'nm',
        topCell: 'NM_TOP',
        cells: {
          CHAMFER_LEAF: {
            name: 'CHAMFER_LEAF',
            shapes: [
              {
                id: 'HEX',
                type: 'polygon',
                layerKey: 'M1',
                gdsLayer: 30,
                datatype: 0,
                points: [{ x: 0, y: 200 }, { x: 200, y: 0 }, { x: 1000, y: 0 }, { x: 1200, y: 200 }, { x: 1000, y: 800 }, { x: 0, y: 800 }],
              },
            ],
            instances: [],
            texts: [],
          },
          NM_TOP: {
            name: 'NM_TOP',
            shapes: [
              makeRect('BASE_BAR', 'M1', 100, 100, 1400, 600),
              {
                id: 'SLANT_45',
                type: 'polygon',
                layerKey: 'M1',
                gdsLayer: 30,
                datatype: 0,
                points: [{ x: 700, y: 400 }, { x: 1200, y: 400 }, { x: 1600, y: 900 }, { x: 1400, y: 1200 }, { x: 800, y: 900 }],
              },
            ],
            instances: [{ id: 'U90', type: 'sref', cellName: 'CHAMFER_LEAF', x: 1400, y: 200, angle: 90, reflectX: false, mag: 1 }],
            texts: [],
          },
        },
      }),
    },
    // Merged-geometry cases (independent review counterexamples). KLayout evaluates the
    // union of a layer, so these pin down width/space semantics, not just areas.
    {
      name: 'capstone-width-centre-patch',
      tolPct: 0,
      db: (() => {
        const d = cloneLayoutDatabase(cleanCap);
        const top = d.cells.CHIP_TAPEOUT_TOP.shapes;
        top.find((s) => s.id === 'W_CLK_M1').y2 = 3940;
        top.push(makeRect('PATCH', 'M1', 900, 3860, 1100, 4000));
        return d;
      })(),
    },
    ...[
      ['concave-c-vs-rect-100nm', [
        { id: 'C', type: 'polygon', layerKey: 'M1', gdsLayer: 30, datatype: 0, points: [{ x: 1000, y: 0 }, { x: 1000, y: 200 }, { x: 200, y: 200 }, { x: 200, y: 800 }, { x: 1000, y: 800 }, { x: 1000, y: 1000 }, { x: 0, y: 1000 }, { x: 0, y: 0 }] },
        makeRect('IN_NOTCH', 'M1', 500, 300, 1100, 500),
      ]],
      ['bridged-gap', [makeRect('A', 'M1', 0, 0, 200, 200), makeRect('B', 'M1', 260, 0, 460, 200), makeRect('BR', 'M1', 100, 0, 360, 200)]],
      ['abutting-halves', [makeRect('H1', 'M1', 0, 0, 2000, 70), makeRect('H2', 'M1', 0, 70, 2000, 140)]],
      ['thin-wire-through-pad', [makeRect('PAD', 'M1', 900, -200, 1300, 250), makeRect('THIN', 'M1', 0, 0, 2200, 50)]],
      ['corner-neck-overlap', [makeRect('SQ1', 'M1', 0, 0, 400, 400), makeRect('SQ2', 'M1', 390, 390, 790, 790)]],
      ['kissing-corners', [makeRect('K1', 'M1', 0, 0, 400, 400), makeRect('K2', 'M1', 400, 400, 800, 800)]],
      ['notch-closing-wall', [makeRect('N1', 'M1', 0, 0, 1000, 300), makeRect('N2', 'M1', 0, 340, 1000, 640), makeRect('N3', 'M1', 800, 0, 1000, 640)]],
      ['rot45-rect-w141', [{ id: 'ROT', type: 'polygon', layerKey: 'M1', gdsLayer: 30, datatype: 0, points: [{ x: 0, y: 0 }, { x: 100, y: -100 }, { x: 2100, y: 1900 }, { x: 2000, y: 2000 }] }]],
      ['rot45-rect-w113', [{ id: 'ROT2', type: 'polygon', layerKey: 'M1', gdsLayer: 30, datatype: 0, points: [{ x: 0, y: 0 }, { x: 80, y: -80 }, { x: 2080, y: 1920 }, { x: 2000, y: 2000 }] }]],
      ['acute-triangle', [{ id: 'TRI', type: 'polygon', layerKey: 'M1', gdsLayer: 30, datatype: 0, points: [{ x: 0, y: 0 }, { x: 3000, y: 0 }, { x: 3000, y: 1092 }] }]],
      ['diag-path-w130', [makePath('D130', 'M1', [{ x: 0, y: 0 }, { x: 2000, y: 2000 }], 130, { pathType: 0 })]],
    ].map(([name, shapes]) => ({
      name,
      // A 45-degree PATH outline has fractional vertices here; KLayout and gdstk snap it to the
      // 1 nm grid (about 0.08% area for this case). XOR after snapping must still be zero.
      tolPct: name === 'diag-path-w130' ? 0.1 : 0,
      db: createLayoutDatabase({ id: name, topCell: 'MERGED_TOP', cells: { MERGED_TOP: { name: 'MERGED_TOP', shapes, instances: [], texts: [] } } }),
    })),
  ];

  const manifest = [];
  const pdMap = new Map();
  for (const c of cases) {
    const bin = exportLayoutToGdsBinary(c.db);
    const { db: reimp } = importGdsBinaryToLayout(bin);
    const gdsPath = path.join(tempDir, `${c.name}.gds`);
    const oasPath = path.join(tempDir, `${c.name}.oas`);
    fs.writeFileSync(gdsPath, bin);

    const flat = flattenLayout(c.db);
    const flatReimp = flattenLayout(reimp);
    const pdM1 = Math.round(unionAreaPolygons(flat.shapes.filter((s) => s.layerKey === 'M1' && s.datatype === 0).map((s) => s.points)));
    const pdReimpM1 = Math.round(unionAreaPolygons(flatReimp.shapes.filter((s) => s.layerKey === 'M1' && s.datatype === 0).map((s) => s.points)));
    const pdDrc = runEducationalDrc(c.db);

    const minDbu = (pred) => {
      const vals = pdDrc.violations.filter(pred).map((v) => Number(v.measuredValue) * 1000);
      return vals.length ? Math.min(...vals) : null;
    };
    // Every drawn polygon of every layer, for an exact XOR against KLayout's flattening.
    const layers = {};
    for (const s of flat.shapes) {
      const key = `${s.gdsLayer}/${s.datatype}`;
      (layers[key] ||= []).push(s.points.map((p) => [p.x, p.y]));
    }

    pdMap.set(c.name, {
      tolPct: c.tolPct,
      pdM1,
      pdReimpM1,
      wMin: minDbu((v) => v.ruleId === 'DRC-W-M1'),
      // KLayout's space check covers both separate shapes and notches of one merged shape.
      sMin: minDbu((v) => v.ruleId === 'DRC-S-M1' || v.ruleId === 'DRC-NOTCH-M1'),
    });
    manifest.push({ name: c.name, topCell: c.db.topCell, gdsPath, oasPath, layers });
  }

  const pyCode = `
import json, sys
from pathlib import Path
import klayout.db as db, gdstk
manifest = json.loads(Path(sys.argv[1]).read_text())
out = []
for c in manifest:
    ly = db.Layout(); ly.read(c["gdsPath"])
    top = ly.cell(c["topCell"])
    idx = ly.find_layer(30, 0)
    reg = db.Region(top.begin_shapes_rec(idx)) if idx is not None else db.Region()
    ly.write(c["oasPath"])
    ly_o = db.Layout(); ly_o.read(c["oasPath"])
    idx_o = ly_o.find_layer(30, 0)
    reg_o = db.Region(ly_o.cell(c["topCell"]).begin_shapes_rec(idx_o)) if idx_o is not None else db.Region()
    lib_g = gdstk.read_gds(c["gdsPath"])
    flat_g = next(x for x in lib_g.cells if x.name == c["topCell"]).copy("F").flatten()
    polys = [p for p in flat_g.polygons if p.layer == 30 and p.datatype == 0]
    for pe in flat_g.paths:
        for p in pe.to_polygons():
            if p.layer == 30 and p.datatype == 0: polys.append(p)
    ga = sum(p.area() for p in gdstk.boolean(polys, [], "or", layer=30, datatype=0)) if polys else 0.0
    w = [e.distance() for e in reg.width_check(120).each()]
    sp = [e.distance() for e in reg.space_check(140).each()]
    xor_by_layer = {}
    for key, polys in c["layers"].items():
        L, D = map(int, key.split("/"))
        li = ly.find_layer(L, D)
        kl_reg = db.Region(top.begin_shapes_rec(li)) if li is not None else db.Region()
        pd_reg = db.Region()
        for pts in polys:
            pd_reg.insert(db.DPolygon([db.DPoint(x, y) for x, y in pts]).to_itype(1.0))
        xor_by_layer[key] = {"xor": (kl_reg ^ pd_reg).area(), "area": kl_reg.area()}
    out.append({
        "name": c["name"],
        "klArea": int(reg.area()),
        "oasArea": int(reg_o.area()),
        "gdstkArea": round(ga * 1_000_000),
        "klWMin": min(w) if w else None,
        "klSMin": min(sp) if sp else None,
        "xor": xor_by_layer,
    })
print(json.dumps(out))
`;
  const pyPath = path.join(tempDir, 'run_check.py');
  const mPath = path.join(tempDir, 'manifest.json');
  fs.writeFileSync(pyPath, pyCode);
  fs.writeFileSync(mPath, JSON.stringify(manifest));

  const rows = JSON.parse(execFileSync('python', [pyPath, mPath], { encoding: 'utf8' }));
  let failures = 0;
  for (const r of rows) {
    const exp = pdMap.get(r.name);
    const diffKlPct = r.klArea > 0 ? (Math.abs(exp.pdM1 - r.klArea) / r.klArea) * 100 : (exp.pdM1 === 0 ? 0 : Infinity);
    const diffGdPct = r.gdstkArea > 0 ? (Math.abs(exp.pdM1 - r.gdstkArea) / r.gdstkArea) * 100 : (exp.pdM1 === 0 ? 0 : Infinity);
    // KLayout reports edge-pair distances rounded to whole DBU.
    const sameMin = (pd, kl) => (pd === null) === (kl === null) && (pd === null || Math.abs(pd - kl) <= 0.5 + 1e-6);
    const xorOk = Object.values(r.xor).every((x) => x.xor <= (x.area * exp.tolPct) / 100);
    const xorTotal = Object.values(r.xor).reduce((acc, x) => acc + x.xor, 0);
    const ok =
      exp.pdM1 === exp.pdReimpM1 &&
      r.klArea === r.oasArea &&
      diffKlPct <= exp.tolPct &&
      diffGdPct <= exp.tolPct &&
      xorOk &&
      sameMin(exp.wMin, r.klWMin) &&
      sameMin(exp.sMin, r.klSMin);
    const fmt = (v) => (v === null ? '-' : Number(v.toFixed(1)));

    console.log(
      `${ok ? '✓' : '✗'} ${r.name.padEnd(28)} | PD=${exp.pdM1} KL=${r.klArea} gdstk=${r.gdstkArea} | XOR(all layers)=${xorTotal} | minW ${fmt(exp.wMin)}/${fmt(r.klWMin)} minS ${fmt(exp.sMin)}/${fmt(r.klSMin)}`
    );
    if (!ok) failures++;
  }
  console.log(`\nTotal verified against KLayout + Gdstk + OASIS (area, all-layer XOR, min width/space): ${rows.length - failures}/${rows.length}`);
  if (failures > 0) process.exit(1);
} finally {
  fs.rmSync(tempDir, { recursive: true, force: true });
}
