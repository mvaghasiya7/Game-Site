/**
 * gdsPresets.js
 * =============
 * Curated progressive educational layout examples (Section 14) + reproducible
 * Final Tape-Out Capstone Challenge (Section 16) + safe upstream stage adapter.
 *
 * All coordinates are integer DBUs (1 DBU = 1 nm) snapped to the 5 nm grid
 * under the synthetic `PDPlayground-Edu130` educational profile.
 */

import {
  createLayoutDatabase,
  makePath,
  makeRect,
  makeText,
  cloneLayoutDatabase,
} from './gdsLayoutDb.js';
import { DEFAULT_UNITS } from './gdsTechnology.js';
import { generateDrcAwareDummyFill } from './gdsDrcEngine.js';

/**
 * 1. Hierarchical Geometry Basics (BOUNDARY, PATH, SREF rotation/reflection, AREF 2x2)
 */
export function createBasicHierarchyPreset() {
  return createLayoutDatabase({
    id: 'preset-basic-hierarchy',
    title: '1. Basic Geometry & Hierarchy (SREF / AREF)',
    libraryName: 'PD_HIER_DEMO',
    topCell: 'CHIP_HIER_TOP',
    cells: {
      LEAF_CELL: {
        name: 'LEAF_CELL',
        shapes: [
          makeRect('LEAF_M1_A', 'M1', 0, 0, 500, 220),
          makePath('LEAF_M2_P', 'M2', [{ x: 100, y: 110 }, { x: 400, y: 110 }, { x: 400, y: 420 }], 220, { pathType: 2 }),
          makeRect('LEAF_V1', 'VIA1', 200, 60, 300, 160),
        ],
        instances: [],
        texts: [makeText('LEAF_T1', 'M1', 100, 110, 'PIN_LOCAL')],
      },
      CHIP_HIER_TOP: {
        name: 'CHIP_HIER_TOP',
        shapes: [
          makeRect('TOP_RING', 'M1', 0, 0, 4200, 220),
        ],
        instances: [
          { id: 'U_ORIG', type: 'sref', cellName: 'LEAF_CELL', x: 300, y: 500, angle: 0, reflectX: false, mag: 1 },
          { id: 'U_ROT90', type: 'sref', cellName: 'LEAF_CELL', x: 1600, y: 500, angle: 90, reflectX: false, mag: 1 },
          { id: 'U_MX', type: 'sref', cellName: 'LEAF_CELL', x: 1850, y: 1200, angle: 0, reflectX: true, mag: 1 },
          {
            id: 'U_ARRAY',
            type: 'aref',
            cellName: 'LEAF_CELL',
            x: 2600,
            y: 500,
            cols: 2,
            rows: 2,
            colStepX: 800,
            colStepY: 0,
            rowStepX: 0,
            rowStepY: 800,
            angle: 0,
            reflectX: false,
            mag: 1,
          },
        ],
        texts: [makeText('TOP_LBL', 'M1', 400, 110, 'VSS_RING')],
      },
    },
    educationalNotes: [
      'Demonstrates BGNSTR hierarchy: editing LEAF_CELL propagates across SREF rotated/reflected instances and 2x2 AREF tiles.',
    ],
  });
}

/**
 * 2. Metal Tracks & Via Connectivity (demonstrates M1 crossing M2 safely vs missing/shorted via)
 */
export function createMetalViaPreset({ brokenVia = false, crossShort = false } = {}) {
  const topShapes = [
    makeRect('M1_HORIZ_LEFT', 'M1', 200, 600, 740, 820),
    makeRect('M2_VERT_BRIDGE', 'M2', 500, 580, 1580, 1600),
    makeRect('M1_HORIZ_RIGHT', 'M1', 1320, 1380, 2000, 1580),
    makeRect('M1_ORTHO_NETB', 'M1', 940, 200, 1140, 1200),
    makeRect('V1_RIGHT', 'VIA1', 1400, 1430, 1500, 1530),
  ];

  if (!brokenVia) {
    topShapes.push(makeRect('V1_LEFT', 'VIA1', 560, 660, 660, 760));
  }
  if (crossShort) {
    topShapes.push(makeRect('M1_SHORT_BAR', 'M1', 700, 620, 980, 800));
  }

  return createLayoutDatabase({
    id: 'preset-metal-via',
    title: '2. Metal Tracks & Via Connectivity',
    libraryName: 'PD_VIA_DEMO',
    topCell: 'METAL_VIA_TOP',
    cells: {
      METAL_VIA_TOP: {
        name: 'METAL_VIA_TOP',
        shapes: topShapes,
        instances: [],
        texts: [
          makeText('PIN_A_IN', 'M1', 350, 710, 'NET_A'),
          makeText('PIN_A_OUT', 'M1', 1800, 1480, 'NET_A'),
          makeText('PIN_B_1', 'M1', 1040, 350, 'NET_B'),
        ],
      },
    },
    referenceNetlist: {
      expectedNets: [
        { netName: 'NET_A', pins: ['NET_A'] },
        { netName: 'NET_B', pins: ['NET_B'] },
      ],
    },
    educationalNotes: [
      'Notice M2_VERT_BRIDGE crosses above M1_ORTHO_NETB without shorting because no VIA1 exists at that crossing.',
    ],
  });
}

/**
 * 3. Curated CMOS Inverter with Genuine PMOS/NMOS Diffusion Splitting & Device Extraction
 */
export function createCmosInverterPreset() {
  return createLayoutDatabase({
    id: 'preset-cmos-inverter',
    title: '3. CMOS Inverter Standard Cell (FEOL + MOL + BEOL)',
    libraryName: 'PD_STDCELL_LIB',
    topCell: 'INV_X1',
    cells: {
      INV_X1: {
        name: 'INV_X1',
        shapes: [
          // FEOL
          makeRect('NW_TOP', 'NWELL', 0, 1200, 1800, 2320),
          makeRect('DIFF_PMOS', 'DIFF', 300, 1440, 1500, 1840),
          makeRect('DIFF_NMOS', 'DIFF', 300, 320, 1500, 720),
          makeRect('POLY_GATE', 'POLY', 820, 220, 980, 1940),
          makeRect('POLY_LAND', 'POLY', 560, 940, 840, 1180),
          // MOL Contacts
          makeRect('CO_VDD', 'CONTACT', 490, 1590, 590, 1690),
          makeRect('CO_PMOS_D', 'CONTACT', 1200, 1590, 1300, 1690),
          makeRect('CO_VSS', 'CONTACT', 490, 470, 590, 570),
          makeRect('CO_NMOS_D', 'CONTACT', 1200, 470, 1300, 570),
          makeRect('CO_GATE', 'CONTACT', 640, 1010, 740, 1110),
          // BEOL Metal 1
          makeRect('M1_VDD_RAIL', 'M1', 100, 2000, 1700, 2250),
          makeRect('M1_VDD_STRAP', 'M1', 440, 1540, 640, 2040),
          makeRect('M1_VSS_RAIL', 'M1', 100, 0, 1700, 220),
          makeRect('M1_VSS_STRAP', 'M1', 440, 180, 640, 620),
          makeRect('M1_OUT_Y', 'M1', 1150, 400, 1350, 1740),
          makeRect('M1_IN_A', 'M1', 590, 940, 830, 1180),
        ],
        instances: [],
        texts: [
          makeText('TXT_VDD', 'M1', 250, 2120, 'VDD'),
          makeText('TXT_GND', 'M1', 250, 110, 'GND'),
          makeText('TXT_A', 'M1', 700, 1060, 'A'),
          makeText('TXT_Y', 'M1', 1250, 1060, 'Y'),
        ],
      },
    },
    referenceNetlist: {
      expectedNets: [
        { netName: 'VDD', pins: ['VDD'] },
        { netName: 'GND', pins: ['GND'] },
        { netName: 'A', pins: ['A'] },
        { netName: 'Y', pins: ['Y'] },
      ],
      expectedDevices: [
        { type: 'PMOS', gateNet: 'A', terminals: ['VDD', 'Y'] },
        { type: 'NMOS', gateNet: 'A', terminals: ['GND', 'Y'] },
      ],
    },
    educationalNotes: [
      'Demonstrates true MOS transistor extraction: POLY_GATE crosses DIFF_PMOS inside NWELL (PMOS) and DIFF_NMOS outside NWELL (NMOS).',
    ],
  });
}

/**
 * 4. Curated 2-Input NAND Combinational Cell
 */
export function createCombinationalNand2Preset() {
  return createLayoutDatabase({
    id: 'preset-comb-nand2',
    title: '4. Curated Combinational Cell (NAND2)',
    libraryName: 'PD_STDCELL_LIB',
    topCell: 'NAND2_X1',
    cells: {
      NAND2_X1: {
        name: 'NAND2_X1',
        shapes: [
          makeRect('NW_NAND', 'NWELL', 0, 1200, 2600, 2360),
          makeRect('DIFF_P', 'DIFF', 260, 1440, 2340, 1840),
          makeRect('DIFF_N', 'DIFF', 260, 320, 2340, 720),
          makeRect('POLY_A', 'POLY', 800, 220, 960, 1940),
          makeRect('POLY_B', 'POLY', 1640, 220, 1800, 1940),
          makeRect('POLY_A_PAD', 'POLY', 560, 940, 840, 1180),
          makeRect('POLY_B_PAD', 'POLY', 1400, 880, 1680, 1120),
          makeRect('CO_A', 'CONTACT', 640, 1010, 740, 1110),
          makeRect('CO_B', 'CONTACT', 1480, 950, 1580, 1050),
          makeRect('CO_P1', 'CONTACT', 450, 1590, 550, 1690),
          makeRect('CO_PY', 'CONTACT', 1250, 1590, 1350, 1690),
          makeRect('CO_P2', 'CONTACT', 2050, 1590, 2150, 1690),
          makeRect('CO_NS', 'CONTACT', 450, 470, 550, 570),
          makeRect('CO_NY', 'CONTACT', 2050, 470, 2150, 570),
          makeRect('M1_VDD', 'M1', 100, 2000, 2500, 2250),
          makeRect('M1_VDD_L', 'M1', 400, 1540, 600, 2040),
          makeRect('M1_VDD_R', 'M1', 2000, 1540, 2200, 2040),
          makeRect('M1_GND', 'M1', 100, 0, 2500, 220),
          makeRect('M1_GND_L', 'M1', 400, 180, 600, 620),
          makeRect('M1_A', 'M1', 590, 940, 820, 1180),
          makeRect('M1_B', 'M1', 1430, 880, 1660, 1120),
          makeRect('M1_Y_TOP', 'M1', 1200, 1280, 1400, 1740),
          makeRect('M1_Y_BOT', 'M1', 2000, 400, 2200, 1200),
          makeRect('V1_YT', 'VIA1', 1250, 1340, 1350, 1440),
          makeRect('V1_YB', 'VIA1', 2050, 1040, 2150, 1140),
          makeRect('M2_Y_STR', 'M2', 1180, 990, 2220, 1500),
        ],
        instances: [],
        texts: [
          makeText('T_VDD', 'M1', 250, 2120, 'VDD'),
          makeText('T_GND', 'M1', 250, 110, 'GND'),
          makeText('T_A', 'M1', 700, 1060, 'A'),
          makeText('T_B', 'M1', 1540, 1000, 'B'),
          makeText('T_Y', 'M2', 1700, 1300, 'Y'),
        ],
      },
    },
    referenceNetlist: {
      expectedNets: [
        { netName: 'VDD', pins: ['VDD'] },
        { netName: 'GND', pins: ['GND'] },
        { netName: 'A', pins: ['A'] },
        { netName: 'B', pins: ['B'] },
        { netName: 'Y', pins: ['Y'] },
      ],
    },
    educationalNotes: [
      'Two series NMOS transistors pull Y low only when both A and B are high; parallel PMOS pull-ups pull Y to VDD.',
    ],
  });
}

/**
 * 5. Hierarchical Registered Multiplexer Example (Curated Multi-Cell Subsystem)
 */
export function createRegisteredMuxPreset() {
  const inv = createCmosInverterPreset();
  return createLayoutDatabase({
    id: 'preset-reg-mux',
    title: '5. Hierarchical Registered 2:1 Mux Subsystem',
    libraryName: 'PD_SUBSYSTEM_LIB',
    topCell: 'REG_MUX_TOP',
    cells: {
      INV_X1: {
        ...inv.cells.INV_X1,
        texts: [],
      },
      REG_MUX_TOP: {
        name: 'REG_MUX_TOP',
        shapes: [
          makeRect('TOP_VDD', 'M1', 0, 2000, 4400, 2250),
          makeRect('TOP_VSS', 'M1', 0, 0, 4400, 220),
          makeRect('M1_BUS_S0', 'M1', 690, 940, 2600, 1180),
          makeRect('V1_S0', 'VIA1', 1300, 1000, 1400, 1100),
          makeRect('M2_OUT_BUS', 'M2', 1240, 940, 3800, 1200),
          makeRect('V1_Q', 'VIA1', 3500, 1000, 3600, 1100),
          makeRect('M1_Q_PIN', 'M1', 3440, 940, 4100, 1180),
        ],
        instances: [
          { id: 'U_MUX_DRV', type: 'sref', cellName: 'INV_X1', x: 100, y: 0, angle: 0, reflectX: false, mag: 1 },
          { id: 'U_DFF_BUF', type: 'sref', cellName: 'INV_X1', x: 2300, y: 0, angle: 0, reflectX: false, mag: 1 },
        ],
        texts: [
          makeText('TM_VDD', 'M1', 200, 2120, 'VDD'),
          makeText('TM_GND', 'M1', 200, 110, 'GND'),
          makeText('TM_Q', 'M1', 3900, 1060, 'Q'),
        ],
      },
    },
    educationalNotes: [
      'Curated hierarchical datapath illustrating repeated INV_X1 instances stitched onto shared power/signal rails.',
    ],
  });
}

/**
 * 6. Reproducible Final Tape-Out Capstone Layout Challenge (`CHIP_TAPEOUT_TOP`).
 * Contains 7 deliberate, realistic, mutually independent, genuinely repairable violations:
 *   1. DRC-W-M1:        W_CLK_M1 width = 80 nm (< 120 nm required)
 *   2. DRC-S-M1:        W_BUS_A & W_BUS_B spacing = 90 nm (< 140 nm required)
 *   3. SHORT (LVS):     SHORT_BRIDGE_M1 connects DATA rail to RST rail
 *   4. OPEN / VIA:      W_OUT_M1 and W_OUT_M2 overlap with zero VIA1 connecting them
 *   5. DRC-ENC-VIA1:    M2 enclosure around V1_CTRL is only 20 nm (< 50 nm required)
 *   6. ANTENNA (M2):    W_ANT_M2 (7.0 um^2) attached to 0.020 um^2 gate => AR = 350 (> 300 limit)
 *   7. DATATYPE / LVS:  W_BIAS_DATATYPE on M1 uses datatype 20 (PIN) instead of datatype 0 (DRAWING)
 */
export function createTapeoutCapstonePreset() {
  return createLayoutDatabase({
    id: 'preset-capstone-soc',
    title: '6. Final Tape-Out Capstone Challenge (8 Violations: 7 Circuit/DRC + CMP Density)',
    libraryName: 'PD_CAPSTONE_LIB',
    topCell: 'CHIP_TAPEOUT_TOP',
    metadata: {
      requireCmpDensity: true,
      cmpTargetLayers: ['M1', 'M2'],
      cmpRegionRect: { x1: 200, y1: 80, x2: 5600, y2: 4480 },
    },
    cells: {
      GATE_LOAD_CELL: {
        name: 'GATE_LOAD_CELL',
        shapes: [
          // Clean 100 x 200 = 0.020 um^2 MOS gate load + well-enclosed S/D/Gate pads
          makeRect('GL_DIFF', 'DIFF', 0, 120, 1000, 320),     // 200 nm tall DIFF (>= 140)
          makeRect('GL_POLY', 'POLY', 450, 20, 550, 500),      // 100 nm POLY, 100/180 nm endcaps (>= 60) -> 0.020 um^2 gate
          makeRect('GL_POLY_PAD', 'POLY', 400, 500, 620, 720),
          makeRect('GL_CO_G', 'CONTACT', 460, 560, 560, 660),
          makeRect('GL_M1_G', 'M1', 410, 500, 650, 740),      // >= 160 nm clear above GL_M1_S/D (340 + 160 = 500)
          makeRect('GL_CO_S', 'CONTACT', 60, 170, 160, 270),   // 50 nm DIFF enclosure on top/bot/left (>= 40)
          makeRect('GL_M1_S', 'M1', 0, 120, 240, 340),         // 240 x 220 = 0.0528 um^2 (>= 0.040)
          makeRect('GL_CO_D', 'CONTACT', 840, 170, 940, 270),
          makeRect('GL_M1_D', 'M1', 760, 120, 1000, 340),
        ],
        instances: [],
        texts: [],
      },
      CHIP_TAPEOUT_TOP: {
        name: 'CHIP_TAPEOUT_TOP',
        shapes: [
          // Power rails (generously separated above W_CLK_M1 & W_BUS_B)
          makeRect('W_VDD_RAIL', 'M1', 200, 4200, 5600, 4440),
          makeRect('W_VSS_RAIL', 'M1', 200, 3480, 5600, 3680),

          // Bug 1 (Min Width M1): height = 80 nm (y1: 3860, y2: 3940) < 120 nm required
          makeRect('W_CLK_M1', 'M1', 400, 3860, 1600, 3940),

          // Bug 2 (Min Spacing M1): W_BUS_A (y: 2800..2960) vs W_BUS_B (y: 3050..3210) => gap 90 nm < 140 nm
          makeRect('W_BUS_A', 'M1', 400, 2800, 1600, 2960),
          makeRect('W_BUS_B', 'M1', 400, 3050, 1600, 3210),

          // Bug 3 (Electrical Short M1): DATA vs RST joined by SHORT_BRIDGE_M1
          makeRect('W_DATA_M1', 'M1', 2000, 2400, 3000, 2600),
          makeRect('W_RST_M1', 'M1', 2000, 2000, 3000, 2200),
          makeRect('SHORT_BRIDGE_M1', 'M1', 2350, 2160, 2550, 2440),

          // Bug 4 (Missing Via1 -> Open OUT net): OUT_M1 overlaps OUT_M2 with NO VIA1
          makeRect('W_OUT_M1', 'M1', 400, 1700, 1600, 1900),
          makeRect('W_OUT_M2', 'M2', 1380, 1680, 2600, 1920),

          // Bug 5 (Insufficient VIA1 upper M2 enclosure): left edge margin = 3400 - 3380 = 20 nm < 50 nm
          makeRect('W_CTRL_M1', 'M1', 3100, 1700, 3600, 1900),
          makeRect('V1_CTRL', 'VIA1', 3400, 1750, 3500, 1850),
          makeRect('W_CTRL_M2', 'M2', 3380, 1680, 4400, 1920),

          // Bug 6 (Antenna M2 over GATE_LOAD_CELL): 5000 x 1400 = 7.00 um^2 / 0.020 um^2 = AR 350 (> 300)
          makeRect('V1_ANT', 'VIA1', 880, 640, 980, 740),
          makeRect('W_ANT_M2', 'M2', 400, 120, 5400, 1520),

          // Bug 7 (Wrong Datatype 20 instead of 0 Drawing): BIAS_EN trace is PIN purpose only -> Open!
          makeRect('W_BIAS_DATATYPE', 'M1', 4200, 2800, 5500, 3020, { datatype: 20, purpose: 'pin' }),
        ],
        instances: [
          { id: 'U_GATE_ANT', type: 'sref', cellName: 'GATE_LOAD_CELL', x: 400, y: 80, angle: 0, reflectX: false, mag: 1 },
        ],
        texts: [
          makeText('P_VDD', 'M1', 350, 4320, 'VDD'),
          makeText('P_VSS', 'M1', 350, 3580, 'GND'),
          makeText('P_CLK', 'M1', 600, 3900, 'CLK'),
          makeText('P_DATA', 'M1', 2150, 2500, 'DATA'),
          makeText('P_RST', 'M1', 2150, 2100, 'RST'),
          makeText('P_OUT_1', 'M1', 550, 1800, 'OUT'),
          makeText('P_OUT_2', 'M2', 2400, 1800, 'OUT'),
          makeText('P_CTRL_1', 'M1', 3200, 1800, 'CTRL'),
          makeText('P_CTRL_2', 'M2', 4200, 1800, 'CTRL'),
          makeText('P_ANT', 'M2', 900, 670, 'GATE_SIG'),
          makeText('P_BIAS', 'M1', 4500, 2900, 'BIAS_EN'),
        ],
      },
    },
    referenceNetlist: {
      expectedNets: [
        { netName: 'VDD', pins: ['VDD'] },
        { netName: 'GND', pins: ['GND'] },
        { netName: 'CLK', pins: ['CLK'] },
        { netName: 'DATA', pins: ['DATA'] },
        { netName: 'RST', pins: ['RST'] },
        { netName: 'OUT', pins: ['OUT'] },
        { netName: 'CTRL', pins: ['CTRL'] },
        { netName: 'GATE_SIG', pins: ['GATE_SIG'] },
        { netName: 'BIAS_EN', pins: ['BIAS_EN'] },
      ],
    },
    seededViolations: [
      { id: 'W_CLK_M1', type: 'DRC Width', hint: 'W_CLK_M1 is 0.08 µm tall; widen y2 to >= 4000 nm (0.14 µm).' },
      { id: 'W_BUS_B', type: 'DRC Spacing', hint: 'W_BUS_B sits 0.09 µm above W_BUS_A; shift W_BUS_B up so y1 >= 3120 nm (>= 0.16 µm gap, staying below W_VSS_RAIL at 3480 nm).' },
      { id: 'SHORT_BRIDGE_M1', type: 'LVS Short', hint: 'Delete SHORT_BRIDGE_M1 connecting DATA and RST rails.' },
      { id: 'V1_OUT', type: 'Open / Missing Via', hint: 'Insert a 100x100 nm VIA1 at (1450, 1750)-(1550, 1850) where W_OUT_M1 overlaps W_OUT_M2.' },
      { id: 'W_CTRL_M2', type: 'DRC Via Enclosure', hint: 'Extend W_CTRL_M2 x1 left from 3380 nm to 3340 nm so V1_CTRL has >= 0.06 µm enclosure.' },
      { id: 'W_ANT_M2', type: 'Antenna Effect', hint: 'Shorten W_ANT_M2 x2 from 5400 nm down to <= 3200 nm (AR <= 196 <= 300) OR jump onto M3.' },
      { id: 'W_BIAS_DATATYPE', type: 'Layer Datatype', hint: 'Change W_BIAS_DATATYPE datatype from 20 (Pin) to 0 (Drawing) so mask metal exists.' },
      { id: 'CMP_FILL', type: 'Windowed CMP Density', hint: 'Insert DRC-clean floating dummy metal fill on M1 (>= 20%) and M2 (>= 15%) across 2.0 x 2.0 µm sliding windows without exceeding 75%.' },
    ],
    educationalNotes: [
      'Final Capstone Layout: Fix all 7 physical, electrical, antenna, and datatype bugs PLUS satisfy windowed CMP dummy metal fill uniformity without violating DRC spacing or >75% max density.',
    ],
  });
}

/**
 * Curated CMP Density & Dummy Metal Fill Interactive Lab Coupon (for gds-4).
 */
export const CMP_LAB_REGION = Object.freeze({ x1: 0, y1: 0, x2: 5000, y2: 3600 });

export function createCmpDensityLabPreset() {
  return createLayoutDatabase({
    id: 'preset-cmp-density-lab',
    title: 'CMP Windowed Density & Dummy Metal Fill Coupon',
    libraryName: 'PD_CMP_LAB',
    topCell: 'CMP_COUPON_TOP',
    metadata: {
      requireCmpDensity: true,
      cmpTargetLayers: ['M1', 'M2', 'M3'],
      cmpRegionRect: { ...CMP_LAB_REGION },
    },
    cells: {
      CMP_COUPON_TOP: {
        name: 'CMP_COUPON_TOP',
        shapes: [
          // M1 power & dense lower-left cluster, sparse upper-right
          makeRect('CMP_VDD_M1', 'M1', 100, 3200, 4900, 3440),
          makeRect('CMP_VSS_M1', 'M1', 100, 160, 4900, 380),
          makeRect('CMP_BUS_M1_A', 'M1', 200, 700, 1900, 1020),
          makeRect('CMP_BUS_M1_B', 'M1', 200, 1220, 1900, 1540),
          makeRect('CMP_BUS_M1_C', 'M1', 200, 1740, 1700, 2060),
          // M2 left channel bus, empty middle/right macro keepout needing dummy fill
          makeRect('CMP_TRK_M2_A', 'M2', 200, 400, 1800, 700),
          makeRect('CMP_TRK_M2_B', 'M2', 200, 920, 1800, 1220),
          makeRect('CMP_TRK_M2_C', 'M2', 200, 1440, 1800, 1740),
          // M3 clock spine on left, sparse right
          makeRect('CMP_CLK_M3_A', 'M3', 240, 400, 620, 3200),
          makeRect('CMP_CLK_M3_B', 'M3', 960, 400, 1340, 3200),
        ],
        instances: [],
        texts: [],
      },
    },
  });
}

/**
 * Deterministic reference solution generator (used for automated tests & verification proofs — never exposed as an instant cheat button in student flow).
 */
export function buildSolvedTapeoutCapstoneForVerification() {
  let db = cloneLayoutDatabase(createTapeoutCapstonePreset());
  // Ensure GL_M1_G sits >= 160 nm above GL_M1_S/D inside GATE_LOAD_CELL too (note: we adjust cell pad cleanly in preset below)
  const shapes = db.cells.CHIP_TAPEOUT_TOP.shapes;

  // 1. Widen W_CLK_M1 from 80 nm to 140 nm
  const clk = shapes.find((s) => s.id === 'W_CLK_M1');
  clk.y2 = 4000;
  // 2. Move W_BUS_B up cleanly (160 nm above W_BUS_A at 2960, 200 nm below W_VSS_RAIL at 3480)
  const busB = shapes.find((s) => s.id === 'W_BUS_B');
  busB.y1 = 3120;
  busB.y2 = 3280;
  // 3. Delete SHORT_BRIDGE_M1
  db.cells.CHIP_TAPEOUT_TOP.shapes = shapes.filter((s) => s.id !== 'SHORT_BRIDGE_M1');
  // 4. Add missing VIA1 between W_OUT_M1 and W_OUT_M2
  db.cells.CHIP_TAPEOUT_TOP.shapes.push(makeRect('V1_OUT_FIX', 'VIA1', 1450, 1750, 1550, 1850));
  // 5. Fix V1_CTRL upper M2 enclosure margin (>= 60 nm >= 50 nm required)
  const ctrlM2 = db.cells.CHIP_TAPEOUT_TOP.shapes.find((s) => s.id === 'W_CTRL_M2');
  ctrlM2.x1 = 3340;
  // 6. Reduce W_ANT_M2 exposed length so AR = (2.0 * 1.4) / 0.020 = 140 <= 300
  const antM2 = db.cells.CHIP_TAPEOUT_TOP.shapes.find((s) => s.id === 'W_ANT_M2');
  antM2.x2 = 2400;
  // 7. Fix W_BIAS_DATATYPE from 20 to 0 (drawing mask)
  const bias = db.cells.CHIP_TAPEOUT_TOP.shapes.find((s) => s.id === 'W_BIAS_DATATYPE');
  bias.datatype = 0;
  bias.purpose = 'drawing';

  // 8. Insert DRC-clean dummy CMP metal fill on M1 and M2 to pass all sliding windows
  const regionRect = db.metadata?.cmpRegionRect || { x1: 200, y1: 80, x2: 5600, y2: 4480 };
  db = generateDrcAwareDummyFill(db, { layerKey: 'M1', targetDensityPct: 30, regionRect }).db;
  db = generateDrcAwareDummyFill(db, { layerKey: 'M2', targetDensityPct: 26, regionRect }).db;

  return db;
}

export const GDS_PRESETS = Object.freeze([
  { id: 'preset-basic-hierarchy', label: '1. Basic Geometry & Hierarchy (SREF / AREF)', create: createBasicHierarchyPreset },
  { id: 'preset-metal-via', label: '2. Metal Tracks & Via Connectivity', create: createMetalViaPreset },
  { id: 'preset-cmos-inverter', label: '3. CMOS Inverter Standard Cell', create: createCmosInverterPreset },
  { id: 'preset-comb-nand2', label: '4. Curated Combinational Cell (NAND2)', create: createCombinationalNand2Preset },
  { id: 'preset-reg-mux', label: '5. Hierarchical Registered Mux Subsystem', create: createRegisteredMuxPreset },
  { id: 'preset-capstone-soc', label: '6. Final Tape-Out Capstone (8 Violations)', create: createTapeoutCapstonePreset },
]);

/**
 * Small versioned adapter importing genuine upstream stage artifacts (Placement/Routing/Floorplanning)
 * into a clearly labeled educational GDS preview when saved in `player.levelProgress`.
 */
export function adaptUpstreamStageArtifactsToGdsLayout(player) {
  const rt5 = player?.levelProgress?.['rt-5']?.artifacts?.measurements || {};
  const pl5 = player?.levelProgress?.['pl-5']?.artifacts?.measurements || {};
  const fp5 = player?.levelProgress?.['fp-5']?.artifacts?.measurements || {};

  const segments = Array.isArray(rt5.segments) ? rt5.segments : [];
  const vias = Array.isArray(rt5.vias) ? rt5.vias : [];
  const cells = Array.isArray(pl5.cells) ? pl5.cells : [];

  if (segments.length === 0 && cells.length === 0) {
    return {
      available: false,
      reason: 'No upstream routing (`rt-5`) or placement (`pl-5`) coordinate artifacts found in saved profile; using curated educational layout.',
      db: null,
    };
  }

  const shapes = [];
  let idx = 0;
  const scaleUmToDbu = DEFAULT_UNITS.dbuPerUm;

  for (const c of cells) {
    if (Number.isFinite(c.x) && Number.isFinite(c.y) && Number.isFinite(c.width) && Number.isFinite(c.height)) {
      shapes.push(
        makeRect(
          `UP_CELL_${++idx}`,
          'NWELL',
          Math.round(c.x * scaleUmToDbu),
          Math.round(c.y * scaleUmToDbu),
          Math.round((c.x + c.width) * scaleUmToDbu),
          Math.round((c.y + c.height) * scaleUmToDbu),
        )
      );
    }
  }

  for (const seg of segments) {
    if (!Number.isFinite(seg.x1) || !Number.isFinite(seg.y1) || !Number.isFinite(seg.x2) || !Number.isFinite(seg.y2)) continue;
    const lk = seg.layer;
    if (!['M1', 'M2', 'M3'].includes(lk)) {
      return { available: false, db: null, reason: 'Unsupported upstream routing layer ' + (lk || '(missing)') };
    }
    const x1 = Math.round(seg.x1 * scaleUmToDbu);
    const y1 = Math.round(seg.y1 * scaleUmToDbu);
    const x2 = Math.round(seg.x2 * scaleUmToDbu);
    const y2 = Math.round(seg.y2 * scaleUmToDbu);
    if (x1 === x2 && y1 === y2) continue;
    shapes.push(makePath(`UP_ROUTE_${++idx}`, lk, [{ x: x1, y: y1 }, { x: x2, y: y2 }], 200, { pathType: 2 }));
  }

  for (const v of vias) {
    if (!Number.isFinite(v.x) || !Number.isFinite(v.y)) continue;
    const vx = Math.round(v.x * scaleUmToDbu);
    const vy = Math.round(v.y * scaleUmToDbu);
    shapes.push(makeRect(`UP_VIA_${++idx}`, 'VIA1', vx - 60, vy - 60, vx + 60, vy + 60));
  }

  if (shapes.length === 0) {
    return { available: false, reason: 'Upstream artifacts contained no convertible geometry coordinates.', db: null };
  }

  return {
    available: true,
    disclosure:
      'Adapted from saved student Placement/Routing artifacts at consistent 1000 DBU/µm scale (abstract coarse cell/track coordinates; does NOT perform automatic full RTL-to-GDS synthesis or standard-cell FEOL detailing).',
    sourceDieUm: fp5.coreWidth && fp5.coreHeight ? `${fp5.coreWidth}x${fp5.coreHeight} µm` : 'Derived bounds',
    db: createLayoutDatabase({
      id: 'adapted-upstream-stage',
      title: 'Upstream Stage Handoff Preview (Curated Adapter)',
      libraryName: 'PD_STAGE_HANDOFF',
      topCell: 'STAGE_HANDOFF_TOP',
      metadata: {
        upstreamSources: ['rt-5', 'pl-5', 'fp-5'].filter((id) => player?.levelProgress?.[id]?.artifacts?.measurements),
      },
      cells: {
        STAGE_HANDOFF_TOP: { name: 'STAGE_HANDOFF_TOP', shapes, instances: [], texts: [] },
      },
    }),
  };
}
