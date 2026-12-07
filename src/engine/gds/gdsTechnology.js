/**
 * gdsTechnology.js
 * ================
 * Synthetic Educational Technology Profile (`PDPlayground-Edu130 v1.0`),
 * Layer/Datatype Map, Manufacturing Grid & Synthetic Design Rules, and DBU Unit Utilities.
 *
 * IMPORTANT EDUCATIONAL DISCLOSURE:
 * All GDS layer/datatype numbers, thicknesses, and DRC dimensions here belong to
 * a synthetic educational profile for learning physical verification mechanics.
 * They are NOT proprietary foundry specifications or universal GDSII standards.
 */

export const TECH_PROFILE_ID = 'PDPlayground-Edu130';
export const TECH_PROFILE_VERSION = '1.0.0-educational';

export const DEFAULT_UNITS = Object.freeze({
  userUnitName: 'um',
  userUnitInMeters: 1e-6,
  dbuPerUm: 1000, // 1 DBU = 1 nm = 0.001 um
  dbuInMeters: 1e-9,
  gridDbu: 5, // 5 nm manufacturing grid
});

export const MAX_ABS_DBU = 1_000_000_000; // ±1 meter in 1nm DBU (prevents runaway coordinates)

/**
 * Supported educational layer stack with GDS (layer, datatype) mappings,
 * visual attributes, process phase metadata, and illustrative cross-section properties.
 */
export const EDU_LAYER_STACK = Object.freeze({
  NWELL: {
    key: 'NWELL',
    gdsLayer: 1,
    datatype: 0,
    pinDatatype: 20,
    category: 'FEOL',
    subStage: 'FEOL (Well Implant)',
    name: 'N-Well Implant (NW)',
    shortName: 'NW',
    role: 'Defines n-type doped wells in p-substrate for PMOS transistors and well-bias taps.',
    color: '#d97706',
    fill: 'rgba(217, 119, 6, 0.14)',
    stroke: '#b45309',
    conductive: false,
    zOrder: 1,
    crossSectionThicknessNm: 420,
    minWidthDbu: 400, // 0.40 um
    minSpacingDbu: 400,
    minAreaDbu2: 240_000, // 0.24 um^2
  },
  DIFF: {
    key: 'DIFF',
    gdsLayer: 2,
    datatype: 0,
    pinDatatype: 20,
    category: 'FEOL',
    subStage: 'FEOL (Active Diffusion)',
    name: 'Active Diffusion (OD)',
    shortName: 'OD',
    role: 'Active silicon islands forming MOSFET source/drain and channel regions.',
    color: '#16a34a',
    fill: 'rgba(22, 163, 74, 0.24)',
    stroke: '#15803d',
    conductive: true,
    zOrder: 2,
    crossSectionThicknessNm: 180,
    minWidthDbu: 140, // 0.14 um
    minSpacingDbu: 140,
    minAreaDbu2: 28_000, // 0.028 um^2
  },
  POLY: {
    key: 'POLY',
    gdsLayer: 15,
    datatype: 0,
    pinDatatype: 20,
    category: 'FEOL',
    subStage: 'FEOL (Gate Electrode)',
    name: 'Polysilicon / Gate (PO)',
    shortName: 'PO',
    role: 'Forms MOSFET gate electrodes where it crosses active diffusion.',
    color: '#dc2626',
    fill: 'rgba(220, 38, 38, 0.34)',
    stroke: '#b91c1c',
    conductive: true,
    zOrder: 3,
    crossSectionThicknessNm: 140,
    minWidthDbu: 100, // 0.10 um
    minSpacingDbu: 140,
    minAreaDbu2: 20_000,
    minPolyEndcapDbu: 60, // 0.06 um poly extension beyond DIFF edge
  },
  CONTACT: {
    key: 'CONTACT',
    gdsLayer: 20,
    datatype: 0,
    pinDatatype: 20,
    category: 'FEOL', // Kept 'FEOL' for existing platform table compat; labeled MOL in subStage
    subStage: 'MOL (Middle-of-Line Contact)',
    name: 'Contact Cut (CO)',
    shortName: 'CO',
    role: 'Vertical tungsten plug bridging DIFF or POLY up to Metal 1.',
    color: '#64748b',
    fill: 'rgba(100, 116, 139, 0.78)',
    stroke: '#334155',
    conductive: true,
    isVia: true,
    connectsLayers: ['DIFF', 'POLY', 'M1'],
    zOrder: 4,
    crossSectionThicknessNm: 220,
    minWidthDbu: 100, // Exact/min 0.10 um square contact
    maxWidthDbu: 140,
    minSpacingDbu: 120,
    minEnclosureByLowerDbu: 40, // >= 0.04 um enclosure in DIFF/POLY
    minEnclosureByUpperDbu: 40, // >= 0.04 um enclosure in M1
  },
  M1: {
    key: 'M1',
    gdsLayer: 30,
    datatype: 0,
    pinDatatype: 20,
    category: 'BEOL',
    subStage: 'BEOL (Local Metal 1)',
    name: 'Metal 1 (M1)',
    shortName: 'M1',
    role: 'First BEOL interconnect layer connecting contacts and local cell pins.',
    color: '#2563eb',
    fill: 'rgba(37, 99, 235, 0.32)',
    stroke: '#1d4ed8',
    conductive: true,
    zOrder: 5,
    crossSectionThicknessNm: 240,
    minWidthDbu: 120, // 0.12 um
    minSpacingDbu: 140, // 0.14 um
    minAreaDbu2: 40_000, // 0.040 um^2
    maxAntennaRatio: 300,
    densityWindowDbu: 2000, // 2 um x 2 um educational window
    minDensityPct: 20,
    maxDensityPct: 75,
  },
  VIA1: {
    key: 'VIA1',
    gdsLayer: 35,
    datatype: 0,
    pinDatatype: 20,
    category: 'BEOL',
    subStage: 'BEOL (Via 1)',
    name: 'Via 1 (V1)',
    shortName: 'V1',
    role: 'Inter-layer via connecting Metal 1 to Metal 2.',
    color: '#eab308',
    fill: 'rgba(234, 179, 8, 0.80)',
    stroke: '#a16207',
    conductive: true,
    isVia: true,
    connectsLayers: ['M1', 'M2'],
    zOrder: 6,
    crossSectionThicknessNm: 200,
    minWidthDbu: 100, // 0.10 um
    minSpacingDbu: 120,
    minEnclosureByLowerDbu: 40, // >= 0.04 um by M1
    minEnclosureByUpperDbu: 50, // >= 0.05 um by M2
  },
  M2: {
    key: 'M2',
    gdsLayer: 40,
    datatype: 0,
    pinDatatype: 20,
    category: 'BEOL',
    subStage: 'BEOL (Metal 2)',
    name: 'Metal 2 (M2)',
    shortName: 'M2',
    role: 'Second BEOL interconnect layer for cell-to-cell signal tracks.',
    color: '#db2777',
    fill: 'rgba(219, 39, 119, 0.28)',
    stroke: '#be185d',
    conductive: true,
    zOrder: 7,
    crossSectionThicknessNm: 280,
    minWidthDbu: 140, // 0.14 um
    minSpacingDbu: 140, // 0.14 um
    minAreaDbu2: 50_000, // 0.050 um^2
    maxAntennaRatio: 300,
    densityWindowDbu: 2000,
    minDensityPct: 15,
    maxDensityPct: 75,
  },
  VIA2: {
    key: 'VIA2',
    gdsLayer: 45,
    datatype: 0,
    pinDatatype: 20,
    category: 'BEOL',
    subStage: 'BEOL (Via 2)',
    name: 'Via 2 (V2)',
    shortName: 'V2',
    role: 'Inter-layer via connecting Metal 2 to Metal 3.',
    color: '#06b6d4',
    fill: 'rgba(6, 182, 212, 0.78)',
    stroke: '#0e7490',
    conductive: true,
    isVia: true,
    connectsLayers: ['M2', 'M3'],
    zOrder: 8,
    crossSectionThicknessNm: 220,
    minWidthDbu: 120,
    minSpacingDbu: 140,
    minEnclosureByLowerDbu: 50,
    minEnclosureByUpperDbu: 50,
  },
  M3: {
    key: 'M3',
    gdsLayer: 50,
    datatype: 0,
    pinDatatype: 20,
    category: 'BEOL',
    subStage: 'BEOL (Global / Top Metal 3)',
    name: 'Metal 3 (M3)',
    shortName: 'M3',
    role: 'Upper routing metal; also used for antenna-breaking metal jumpers.',
    color: '#7c3aed',
    fill: 'rgba(124, 58, 237, 0.26)',
    stroke: '#6d28d9',
    conductive: true,
    zOrder: 9,
    crossSectionThicknessNm: 360,
    minWidthDbu: 160,
    minSpacingDbu: 160,
    minAreaDbu2: 64_000,
    maxAntennaRatio: 400,
    densityWindowDbu: 2000,
    minDensityPct: 15,
    maxDensityPct: 75,
  },
  PASSIVATION: {
    key: 'PASSIVATION',
    gdsLayer: 60,
    datatype: 0,
    pinDatatype: 20,
    category: 'PASSIVATION',
    subStage: 'Passivation & Pad Opening',
    name: 'Passivation Opening (PA)',
    shortName: 'PA',
    role: 'Top protective nitride/oxide opening exposing bond/bump pads for packaging.',
    color: '#475569',
    fill: 'rgba(71, 85, 105, 0.16)',
    stroke: '#334155',
    conductive: false,
    zOrder: 10,
    crossSectionThicknessNm: 500,
    minWidthDbu: 500,
    minSpacingDbu: 500,
  },
});

export const EDU_DATATYPE_PURPOSES = Object.freeze([
  { datatype: 0, name: 'drawing', description: 'Physical mask polygons fabricated on silicon/metal layers.' },
  { datatype: 20, name: 'pin', description: 'Port pin geometry and logical text labels for LVS identification (never creates electrical bridges by itself).' },
  { datatype: 16, name: 'annotation', description: 'Educational CAD marker or boundary guide (non-mask data).' },
]);

export const SYNTHETIC_RULE_DECK = Object.freeze({
  ruleDeckId: 'PDPlayground-Edu130-DRC-v1',
  technologyId: TECH_PROFILE_ID,
  disclaimer: 'Educational rule deck with synthetic micron dimensions for coursework only. Not a foundry qualification rule deck.',
  gridDbu: DEFAULT_UNITS.gridDbu,
  rules: {
    minWidthDbu: {
      NWELL: 400, DIFF: 140, POLY: 100, CONTACT: 100,
      M1: 120, VIA1: 100, M2: 140, VIA2: 120, M3: 160,
    },
    minSpacingDbu: {
      NWELL: 400, DIFF: 140, POLY: 140, CONTACT: 120,
      M1: 140, VIA1: 120, M2: 140, VIA2: 140, M3: 160,
    },
    minAreaDbu2: {
      NWELL: 240_000, DIFF: 28_000, POLY: 20_000,
      M1: 40_000, M2: 50_000, M3: 64_000,
    },
    viaEnclosureDbu: {
      CONTACT: { lowerLayers: ['DIFF', 'POLY'], lowerMinDbu: 40, upperLayer: 'M1', upperMinDbu: 40 },
      VIA1: { lowerLayers: ['M1'], lowerMinDbu: 40, upperLayer: 'M2', upperMinDbu: 50 },
      VIA2: { lowerLayers: ['M2'], lowerMinDbu: 50, upperLayer: 'M3', upperMinDbu: 50 },
    },
    minPolyEndcapDbu: 60,
    maxAntennaRatio: {
      M1: 300,
      M2: 300,
      M3: 400,
    },
    densityWindowUm: 2.0,
    densityStepUm: 1.0,
    minMetalDensityPct: 15,
    maxMetalDensityPct: 75,
    densityByLayer: {
      M1: { windowUm: 2.0, stepUm: 1.0, minPct: 20, maxPct: 75, dummyTileDbu: 400, dummyGapDbu: 200, keepoutDbu: 220 },
      M2: { windowUm: 2.0, stepUm: 1.0, minPct: 15, maxPct: 75, dummyTileDbu: 420, dummyGapDbu: 220, keepoutDbu: 240 },
      M3: { windowUm: 2.0, stepUm: 1.0, minPct: 15, maxPct: 75, dummyTileDbu: 440, dummyGapDbu: 240, keepoutDbu: 260 },
    },
  },
});

/**
 * Lookup layer specification by canonical key (e.g. 'M1') or numeric GDS layer (e.g. 30).
 */
export function resolveLayerSpec(layerRef) {
  if (!layerRef && layerRef !== 0) return null;
  if (typeof layerRef === 'string') {
    const key = layerRef.trim().toUpperCase();
    if (EDU_LAYER_STACK[key]) return EDU_LAYER_STACK[key];
    const parsedNum = Number(key);
    if (Number.isInteger(parsedNum)) layerRef = parsedNum;
  }
  if (typeof layerRef === 'number' && Number.isInteger(layerRef)) {
    for (const spec of Object.values(EDU_LAYER_STACK)) {
      if (spec.gdsLayer === layerRef) return spec;
    }
  }
  return null;
}

/**
 * Convert micrometers to integer database units (DBU) cleanly.
 */
export function umToDbu(um, dbuPerUm = DEFAULT_UNITS.dbuPerUm) {
  const n = Number(um);
  const scale = Number(dbuPerUm);
  if (!Number.isFinite(n) || !Number.isFinite(scale) || scale <= 0) {
    throw new Error(`Invalid coordinate conversion umToDbu(${um}, ${dbuPerUm})`);
  }
  const dbu = Math.round(n * scale);
  if (!Number.isSafeInteger(dbu) || Math.abs(dbu) > MAX_ABS_DBU) {
    throw new Error(`Coordinate out of safe DBU range: ${dbu}`);
  }
  return dbu;
}

/**
 * Convert integer DBU to micrometers rounded safely for display.
 */
export function dbuToUm(dbu, dbuPerUm = DEFAULT_UNITS.dbuPerUm) {
  const n = Number(dbu);
  const scale = Number(dbuPerUm);
  if (!Number.isFinite(n) || !Number.isFinite(scale) || scale <= 0) return 0;
  return Number((n / scale).toFixed(4));
}

export function dbu2ToUm2(areaDbu2, dbuPerUm = DEFAULT_UNITS.dbuPerUm) {
  const a = Number(areaDbu2);
  const scale = Number(dbuPerUm);
  if (!Number.isFinite(a) || !Number.isFinite(scale) || scale <= 0) return 0;
  return Number((a / (scale * scale)).toFixed(6));
}

export function um2ToDbu2(areaUm2, dbuPerUm = DEFAULT_UNITS.dbuPerUm) {
  const a = Number(areaUm2);
  const scale = Number(dbuPerUm);
  if (!Number.isFinite(a) || a < 0 || !Number.isFinite(scale) || scale <= 0) {
    throw new Error(`Invalid area conversion um2ToDbu2(${areaUm2})`);
  }
  return Math.round(a * scale * scale);
}

/**
 * Snap an integer DBU coordinate to the technology manufacturing grid.
 */
export function snapDbuToGrid(dbu, gridDbu = DEFAULT_UNITS.gridDbu) {
  const g = Math.max(1, Math.round(Number(gridDbu) || 1));
  return Math.round(Number(dbu) / g) * g;
}

export function isOnGrid(dbu, gridDbu = DEFAULT_UNITS.gridDbu) {
  const n = Number(dbu);
  const g = Math.max(1, Math.round(Number(gridDbu) || 1));
  if (!Number.isFinite(n)) return false;
  return Math.abs(Math.round(n) % g) === 0;
}
