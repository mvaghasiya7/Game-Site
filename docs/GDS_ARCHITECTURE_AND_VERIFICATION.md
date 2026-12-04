# Kingdom 8: GDSII, Physical Verification & Tape-Out Architecture & Verification

This document details the architecture, computational geometry foundations, synthetic `PDPlayground-Edu130` rule deck, binary GDSII/OASIS interoperability, independent **KLayout (`0.30.14`) + Gdstk (`1.0.2`)** adversarial verification results, and integration status of **Kingdom 8 (GDSII, Physical Verification & Tape-Out)** and the **GDS Layout & Verification Studio** (`/studio/gds` and `/explore/studio/gds`).

---

## 1. Educational Scope & Honest Boundaries

- All layer numbers, datatypes, film thicknesses, and rule limits belong strictly to the synthetic **`PDPlayground-Edu130 v1.0`** educational profile (`src/engine/gds/gdsTechnology.js`). They are **not** proprietary foundry PDK specifications or universal GDSII standards.
- Verification awards **Educational Tape-Out Readiness** strictly across supported 2D geometric/connectivity/antenna/ERC checks (`PASS`, `FAIL`, `NOT RUN`, `NOT APPLICABLE`).
- External sign-off domains remain explicitly **`UNAVAILABLE`** and are never fabricated from 2D GDS polygons:
  - **STA**: requires Liberty (`.lib`), SDC timing constraints, and extracted SPEF parasitics.
  - **3D Parasitic Extraction (RC/SPEF)**: requires foundry dielectric/metal thickness and 3D field-solver models.
  - **IR-Drop / Electromigration (IR/EM)**: requires dynamic switching vectors, bump networks, and foundry EM current limits.

---

## 2. Subsystem Architecture (`src/engine/gds/`)

| Module | Core Responsibility |
| :--- | :--- |
| `src/engine/gds/gdsTechnology.js` | `PDPlayground-Edu130 v1.0` layer stack (`NWELL L1` .. `PASSIVATION L60`, `datatype 0` drawing vs `20` pin), `1 DBU = 1 nm = 0.001 µm`, `5 nm` manufacturing grid, bounds (`MAX_ABS_DBU`), and `SYNTHETIC_RULE_DECK`. |
| `src/engine/gds/gdsLayoutDb.js` | Versioned `pd-gds-layout/v1` database schema, DFS hierarchy cycle detector, self-intersecting/degenerate polygon rejection, resource bounds (`LAYOUT_LIMITS`), and immutable helpers (`makeRect`, `makePath`, `makeText`). |
| `src/engine/gds/gdsGeometry.js` | Origin-relative signed area, `pathToPolygonVertices` (flush `0`, 16-segment semicircular round-cap `1`, square half-width `2`), `pathToSegmentPolygons` & `isSimplePolygon`, `polygonsIntersect` (exact: boundary contact, containment, and strict overlap decided from intersection area), `segmentDistance`, `polygonMinDistanceDbu`, `checkPolygonEnclosure`, Sutherland–Hodgman clipping, slab-sweep `unionAreaPolygons` (split into bounding-box-connected groups for large layouts), and `computeWindowedDensity`. |
| `src/engine/gds/gdsHierarchy.js` | GDSII `STRANS` transforms (`reflectX` → `mag` → `angle` → `translate`), `SREF`/`AREF` expansion, recursive cycle/depth-guarded hierarchy flattening with U-turn path segmentation (`#seg0..k`) and `centerlinePoints` tracking. |
| `src/engine/gds/gdsDrcEngine.js` | Evaluates flattened `drawing` (`datatype = 0`) geometry against `SYNTHETIC_RULE_DECK` on **merged layers** (`gdsMergedRegion.js`): manufacturing grid, Euclidean min width, min spacing (`DRC-S`, separate islands) and notch (`DRC-NOTCH`, same island), island minimum area, via/contact enclosure by the merged landing layers, poly gate endcaps, prohibited channel contacts, `evaluateCmpWindowDensity` (`2.0 × 2.0 µm` sliding window at `1.0 µm` step with `clipPolygonToRect` + `unionAreaPolygons`), and `generateDrcAwareDummyFill`. |
| `src/engine/gds/gdsMergedRegion.js` | Merged-layer view used by DRC: islands of touching/overlapping shapes, the boundary of their union (internal and buried edges removed), KLayout-style Euclidean edge-pair width/space with a 90° facing criterion and shielding, pinch-point detection, and enclosure of rectangular cuts by the union. |
| `src/engine/gds/gdsConnectivityEngine.js` | Ignores `shape.net`; forms same-layer continuity solely from conductive `drawing` (`datatype = 0`) polygons; splits `DIFF` across `POLY ∩ DIFF` channels to extract `PMOS`/`NMOS` transistors; bridges inter-layer shapes only through `CONTACT`, `VIA1`, `VIA2`; attaches `TEXT` labels without bridging separate islands; flags shorts, opens, dangling vias, wrong-purpose (`DT=20`) conductors, and unattached pins. |
| `src/engine/gds/gdsAntennaEngine.js` | Computes exact unrounded `AR = Exposed Metal Area / Connected Gate Area` per etch stage (`analyzeLayoutAntenna`) and for all stages M1, M2, M3 (`analyzeLayoutAntennaAllStages`). Layers above the stage do not exist yet (an M3 diode cannot guard M2 etch). Any diffusion island wired to the net at or below the stage, transistor source/drain or standalone diode, discharges it; gate channels do not. Fails closed when `gateArea <= 0`. |
| `src/engine/gds/gdsSignoffEngine.js` | Aggregates supported verification gates (`DRC`, `CONNECTIVITY`, `LVS`, `ERC`, `ANTENNA` over all three etch stages, and windowed `DENSITY` when required via `checkDensity`/`metadata.requireCmpDensity`) into unified status reports (`PASS`, `FAIL`, `NOT RUN`, `NOT APPLICABLE`, `UNAVAILABLE`) and generates Readiness Reports. |
| `src/engine/gds/gdsStreamBinary.js` | Pure-JS GDSII Stream v6.0.0 binary codec with IBM Excess-64 REAL8 floats (handling carry-overflow checks and short-buffer guards), supporting `BOUNDARY`, `PATH` (`PATHTYPE 0/1/2`), `SREF`, 3-point `AREF`, and `TEXT`; strictly rejects unsupported `BOX`, `NODE`, `BGNEXTN`, `ENDEXTN`, `PATHTYPE 4`, non-mirror `STRANS` flags (`0x0002`, `0x0004`), negative/zero `COLROW`, nested structures, duplicate cells, and malformed streams. |
| `src/engine/gds/gdsImportExport.js` | Validated `pd-gds-layout/v1` educational JSON serializer and importer. |
| `src/engine/gds/gdsPresets.js` | Curated progressive layouts (`preset-basic-hierarchy` .. `preset-capstone-soc`, `createCmpDensityLabPreset`), `buildSolvedTapeoutCapstoneForVerification()` (including DRC-clean M1+M2 dummy fill), and `adaptUpstreamStageArtifactsToGdsLayout()`. |
| `tools/gds_klayout_cli.py` | Companion local Python CLI (`klayout.db`) converting `pd-gds-layout/v1` JSON ↔ `.gds`/`.oas` (with `round_ends` fidelity for `PATHTYPE 1`) and independently inspecting areas & DRC. |
| `tools/verify_klayout_gdstk.mjs` | Repeatable 18-case automated verification harness cross-checking PD Playground against Python `klayout.db` (`0.30.14`) and `gdstk` (`1.0.2`). |

---

## 3. Interactive GDS Studio & Upgraded Curriculum

- **Routes (`src/App.jsx`):** Normal routes `/studio/gds`, `/gds-studio` (`localStorage`: `pdplayground_gds_studio_v1`); Explore route `/explore/studio/gds` (`sessionStorage`: `pdplayground_explore_gds_studio_v1`).
- **Host platform wiring:** `/kingdom/gds/studio` and `/explore/kingdom/gds/studio` are served by the shared `KingdomStudioPage`, which mounts `<GDSStudioPage embedded />` for `componentType: 'gds'` (`src/data/studiosData.js`). In Normal mode that page stays locked until `gds-1`..`gds-5` are complete (`isStudioUnlocked`); Explore mode is always open. Launchers: the Kingdom 8 page card (`gds-studio-banner`), the end-of-kingdom `KingdomStudioCard`, and the Explore catalog badge. Lessons are registered in `src/activities/activityRegistry.js`, and their results flow through `LevelPage` and `applyLevelCompletion` (XP capped at the level reward, Explore awards none, `gds-5` persists a `gds.mask_stream` artifact). `adaptUpstreamStageArtifactsToGdsLayout()` reads saved `rt-5`/`pl-5`/`fp-5` measurements directly and records which stages it used in `metadata.upstreamSources`.
- **Studio (`src/pages/GDSStudioPage/`):** `GDSCanvas.jsx` (Cartesian Y-up SVG viewport, zoom/pan/fit, pointer selection & drag, rect/via draw, ruler, violation markers), `GDSVerificationPanel.jsx` (unified status banners, click-to-zoom defect inspector, MOS extraction summary, binary `.gds` & JSON export, Readiness Report modal), `GDSCrossSectionView.jsx`, Undo/Redo/Reset, accessible shape selector, Quick-Add Via by DBU, and local `.gds`/`.json` import.
- **Upgraded 5 Lessons (`gds-1`–`gds-5`, canonical XP `30/35/40/45/50` preserved):**
  - `gds-1` (`GDSIntroChallenge.jsx`): `CHIP_HIER_TOP` canvas & live binary `.gds` record stream disassembly, `+90°` SREF transform (`x1 = 1.38 µm`), `2×2` AREF (`4` instances), GDSII/OASIS semantics.
  - `gds-2` (`GDSSignoffChecksChallenge.jsx`): Interactive 3-bug repair lab (`CHIP_VERIFY_LAB`: width `>= 120 nm`, spacing `>= 140 nm`, `NET_A` `VIA1`) graded live by `runEducationalDrc` & `runEducationalLvs`.
  - `gds-3` (`GDSLayerStackChallenge.jsx`): `INV_X1` CMOS inverter beside `GDSCrossSectionView`, live `M1_OUT_Y` Datatype `0` vs `20` connectivity experiment (`2` MOSFETs: `PMOS` + `NMOS`), MOL `CONTACT` lookup, synthetic `PDPlayground-Edu130` layer mapping.
  - `gds-4` (`GDSTapeoutPrepChallenge.jsx`): Interactive plasma-etch antenna simulator (`20.0 / 0.05 = 400 > 300`) demonstrating fabrication-stage failure of late `M3` diodes at `M2` etch while verifying `M1` diodes or `M3` jumpers + OPC, paired with the interactive **CMP Density & DRC-Aware Dummy Metal Fill Lab** (`2.0 × 2.0 µm` sliding window at `1.0 µm` step, union area overlap elimination, Keepout DRC & >75% Overfill checks).
  - `gds-5` (`GDSFinalCapstoneChallenge.jsx`): Embeds full `GDSStudioPage` preloaded with 8 independent seeded bugs (`CHIP_TAPEOUT_TOP`: `W_CLK_M1` width, `W_BUS_B` spacing, `SHORT_BRIDGE_M1` short, missing `OUT` `VIA1`, `V1_CTRL` enclosure, `W_ANT_M2` antenna `AR=350`, `W_BIAS_DATATYPE` `DT=20`, and `CMP_FILL` windowed metal density), live `0/8` → `8/8` checklist + Reset button + `+ DRC-Clean Dummy Fill` support, binary `.gds` round-trip check, and `gds.mask_stream` artifact emission (`cmpMinDensityPct`, `cmpMaxDensityPct`, `cmpFailedWindows`).

---

## 4. Independent KLayout (`0.30.14`) & Gdstk (`1.0.2`) Cross-Verification (30 Cases)

Executed via `node tools/verify_klayout_gdstk.mjs` (set `PYTHON` to the interpreter that has `klayout` and `gdstk`). Each case is exported by this engine and read back by KLayout and Gdstk. A case passes only when all of the following hold:

- M1 union area agrees across the three tools (0% tolerance, 0.1% for round-ended and 45° paths whose outlines are snapped to the 1 nm grid by the other tools);
- the XOR of every flattened drawing layer against KLayout's flattening is zero (within the same tolerance), so placement, rotation, mirroring, magnification and arrays are verified, not just area;
- this engine's minimum M1 width and minimum M1 space (`DRC-S` plus `DRC-NOTCH`) equal KLayout's merged `width_check(120)` and `space_check(140)` minima within 0.5 DBU (KLayout reports whole DBU), including "no violation";
- binary `.gds` re-import preserves the M1 area and KLayout's `.gds` → `.oas` conversion preserves it.

| Test Case | PD M1 Area (DBU²) | KLayout M1 Area | Gdstk M1 Area | XOR all layers (DBU²) | Min width PD / KL (DBU) | Min space PD / KL (DBU) |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: |
| `small-far-from-origin` | `25,000` | `25,000` | `25,000` | `0` | `- / -` | `- / -` |
| `preset-basic-hierarchy` | `1,694,000` | `1,694,000` | `1,694,000` | `0` | `- / -` | `- / -` |
| `preset-metal-via` | `454,800` | `454,800` | `454,800` | `0` | `- / -` | `- / -` |
| `preset-cmos-inverter` | `1,249,600` | `1,249,600` | `1,249,600` | `0` | `- / -` | `- / -` |
| `preset-comb-nand2` | `1,754,400` | `1,754,400` | `1,754,400` | `0` | `- / -` | `- / -` |
| `preset-reg-mux` | `3,526,400` | `3,526,400` | `3,526,400` | `0` | `- / -` | `- / -` |
| `preset-capstone-soc` | `3,799,200` | `3,799,200` | `3,799,200` | `0` | `80 / 80` | `90 / 90` |
| `capstone-solved` | `7,731,600` | `7,731,600` | `7,731,600` | `0` | `- / -` | `- / -` |
| `capstone-bug1-width-only` | `7,659,600` | `7,659,600` | `7,659,600` | `0` | `80 / 80` | `- / -` |
| `capstone-bug2-space-only` | `7,731,600` | `7,731,600` | `7,731,600` | `0` | `- / -` | `90 / 90` |
| `neg-large-coords` | `4,400,000` | `4,400,000` | `4,400,000` | `0` | `- / -` | `- / -` |
| `sref-aref-rot-mx-mag` | `800,000` | `800,000` | `800,000` | `0` | `- / -` | `- / -` |
| `hole-ring-union` | `640,000` | `640,000` | `640,000` | `0` | `- / -` | `- / -` |
| `uturn-self-overlap` | `330,000` | `330,000` | `330,000` | `0` | `- / -` | `- / -` |
| `paths-pt0-pt1-pt2-l-bend` | `831,215` | `831,580` | `830,998` | `376` | `- / -` | `- / -` |
| `diag-corner-pass-vs-fail` | `160,000` | `160,000` | `160,000` | `0` | `- / -` | `127.3 / 127` |
| `random-overlap-m1` | `2,060,000` | `2,060,000` | `2,060,000` | `0` | `- / -` | `50 / 50` |
| `non-manhattan-chamfer` | `1,265,000` | `1,265,000` | `1,265,000` | `0` | `- / -` | `- / -` |
| `capstone-width-centre-patch` | `7,671,600` | `7,671,600` | `7,671,600` | `0` | `80 / 80` | `- / -` |
| `concave-c-vs-rect-100nm` | `640,000` | `640,000` | `640,000` | `0` | `- / -` | `100 / 100` |
| `bridged-gap` | `92,000` | `92,000` | `92,000` | `0` | `- / -` | `- / -` |
| `abutting-halves` | `280,000` | `280,000` | `280,000` | `0` | `- / -` | `- / -` |
| `thin-wire-through-pad` | `270,000` | `270,000` | `270,000` | `0` | `50 / 50` | `- / -` |
| `corner-neck-overlap` | `319,900` | `319,900` | `319,900` | `0` | `14.1 / 14` | `- / -` |
| `kissing-corners` | `320,000` | `320,000` | `320,000` | `0` | `0 / 0` | `0 / 0` |
| `notch-closing-wall` | `608,000` | `608,000` | `608,000` | `0` | `- / -` | `40 / 40` |
| `rot45-rect-w141` | `400,000` | `400,000` | `400,000` | `0` | `- / -` | `- / -` |
| `rot45-rect-w113` | `320,000` | `320,000` | `320,000` | `0` | `113.1 / 113` | `- / -` |
| `acute-triangle` | `1,638,000` | `1,638,000` | `1,638,000` | `0` | `0 / 0` | `- / -` |
| `diag-path-w130` | `367,696` | `368,000` | `368,000` | `0` | `- / -` | `- / -` |

Result: 30/30 cases.

What these cases do not establish: enclosure, minimum area, grid, endcap, CMP density, LVS and antenna results are checked by the unit suites (`src/tests/engine/gds*.test.js`), not by this harness. Importing GDSII written by other tools is covered by `gdsIndependentReviewRegressions.test.js` and was exercised manually with KLayout- and gdstk-written files.

Additional evidence kept in the unit suite: 40 seeded random Manhattan layouts whose KLayout minimum width, minimum space and merged polygon count are recorded and must match exactly. During development, 1,200 further random Manhattan layouts matched KLayout on both minima.

## 5. Verification contract and limits

The reference table compares flattened M1 drawing union area, the indicated width and spacing flags, binary re-import and local KLayout OASIS conversion. The original 17 cases remain. The additional 125 × 200 DBU rectangle starts at (999999000, 999999000). All three engines recover 25,000 DBU². Zero reference area requires zero measured area.

### Geometry and units

- The deck uses a 1 nm reference DBU. For a database with D units per micrometre, multiply linear limits by D/1000 and area limits by its square. Editing snap cannot relax the physical 5 nm grid. Automatic fill currently requires the native 1 nm DBU.
- Area products use coordinates relative to a local vertex. This reduces cancellation at large offsets. Intersection, clipping and union still use floating-point arithmetic. Integer DBU quantization, transformed coordinates, narrow slivers and nearly coincident edges can affect threshold results. Represent holes as unions of simple boundaries. A self-touching boundary is rejected.
- Round PATH ends are discretized. The three areas in the PATH row differ within the existing case tolerance. The geometry comparison covers selected metrics and examples only.
- CMP evaluates each prescribed step plus a trailing edge window. Oversize sweeps fail above 4,096 windows per layer. Fill rechecks density after each insertion. A placement attempt can leave failing windows. Inspect the final checks.
- The database preflights depth 16 and 20,000 expanded objects per root, including instances and text. Dense pairwise checks can still be slow.
- Same-layer checks run on merged geometry. Width and space are Euclidean edge-pair distances between facing boundary edges (normals more than 90° apart), shielded by intervening edges, as in KLayout. Corners sharper than 90° report zero width, kissing corners and pinch points report zero width and zero spacing, and tessellated round path ends narrower than about the rule divided by 0.707 report width errors, exactly as KLayout does.
- For Manhattan geometry the results match KLayout exactly. For 45° geometry this engine additionally requires material (width) or empty space (space) at the midpoint between the two edges, so it does not report a few pairs KLayout reports across an empty gap next to a 45° jog; KLayout also snaps merged intersection points to the DBU grid. In 379 of 400 random 45° layouts (two seeds) both minima were identical; in every other case KLayout reported a smaller or additional value, and this engine never reported a stricter one.
- Via enclosure is measured against the union of the landing layer, so a via may land across abutting shapes. Non-rectangular cuts fall back to the best single enclosing shape.

### Coverage and evidence

Drawing uses datatype 0. Text type 16 is annotation. Attached labels of types 0 and 20 can identify pins. Unknown layer purposes block readiness. Without a schematic, standalone LVS is inapplicable. A supplied malformed reference fails. An explicit device list also rejects unmatched extracted devices. The MOS and antenna models require rectangular diffusion and rectangular crossing gates. Overlapping gate areas count once per stage island. Antenna ratios are partial (per etch stage) area ratios for M1, M2 and M3; cumulative ratios, sidewall area and diode-area tables are not modelled. Any diffusion island wired to the net at or below the stage (transistor source/drain or a standalone diode) is treated as a discharge path. Floating-gate ERC is limited.

The combined suite honors mandatory density even if a caller disables the optional check. Geometry-only DRC remains available separately. Reports recompute with the current database and prior check options. The Studio dialog keeps keyboard focus inside the report and restores it on close.

GDS-4 evaluates all three required metal layers over the original coupon region. The exercise preserves the supplied rectangular tracks and verifies their isolation. It accepts manually drawn fill as well as generated tiles. Contradictory diode stages and fractional jumper counts cannot establish mitigation.

GDS-5 fixes the exercise units, top cell, pin locations, reference nets and M1/M2 density region. It requires two distinct unlabelled M1 bus components spanning the original endpoints, the GATE_SIG net reaching the gate of the load transistor, a measured passing antenna check at every etch stage, passing LVS, the flow answer and verified export. Bus span is a geometric exercise constraint. It cannot establish arbitrary functional equivalence. The validator reads the emitted stream back and reruns checks with the exercise reference. The embedded checklist follows connected components after import, when original object IDs are lost. Edits invalidate earlier grading and export evidence. A binary layout alone does not carry the reference, fill provenance or lesson state.

### Interchange

The supported stream subset uses printable ASCII, integer pitches and signed 32-bit XY records. Layer and purpose fields preserve the full unsigned 16-bit pattern. Readers may impose narrower limits. Missing units, malformed coordinates, unsupported records and fractional array pitches fail explicitly. Properties, text styling and presentation do not round-trip as a complete archival representation. Use educational JSON to retain project metadata. The optional OASIS path requires local KLayout.

Run `npm.cmd test -- --run gds`, `node tools/verify_klayout_gdstk.mjs` and `node tests/test_gds_studio_e2e.cjs` from the checkout root. The comparison requires local Python with KLayout and Gdstk. The browser exercise requires an installed compatible browser.
