/**
 * routingEngine.js
 * ================
 * Pure, deterministic ASIC Routing engine for PD Playground.
 *
 * Core physical design concepts:
 * 1. Multilayer Metal Stack (M1-M6) with alternating preferred routing directions (H / V).
 * 2. Vias: Vertical inter-layer transitions (Via1: M1-M2, Via2: M2-M3, etc.) with via resistance.
 * 3. Short, Spacing & Preferred-Direction DRC Verification.
 * 4. Graph-Based Pin-to-Pin Connectivity Verification (educational interconnect connectivity check).
 * 5. Signal Integrity (SI): Sidewall coupling capacitance Cc = k * (L_parallel / S_edge)
 *    and worst-case crosstalk noise divider dV = Vdd * Cc / (Cc + C_ground).
 * 6. Global Routing Congestion: GCell demand vs track capacity and overflow detection.
 * 7. Grid Graph Maze Routing (Lee / BFS shortest Manhattan path on routing track grid).
 * 8. Interconnect Wire Resistance & Distributed Elmore RC Delay model.
 *
 * Educational Approximations Disclosed:
 * - Wire resistance uses R_sheet * (L / W), assuming uniform copper cross-section
 *   (production extractors like StarRC/QRC use 3D field solvers + CMP dishing models).
 * - Elmore delay uses first-order distributed RC modeling; production STA uses Arnoldi
 *   moment-matching / CCS waveforms with driver slew sensitivity.
 * - Coupling capacitance uses a simplified inverse-gap model Cc = k * (L / S_edge)
 *   where k = 0.04 fF lumps effective low-k dielectric permittivity, wire thickness, and fringing.
 * - Crosstalk glitch uses a static capacitive divider (aggressor rail-to-rail step vs quiet victim);
 *   real SI accounts for switching timing windows and Miller coupling factors.
 * - verifyConnectivity() checks wire/via polygon graph connectivity between expected pins
 *   of a netlist; full foundry LVS extracts MOSFET/FinFET devices into SPICE and runs
 *   graph isomorphism against the synthesized schematic.
 * - solveMaze2D() runs BFS / Lee's shortest path on a unit grid; production routers use
 *   A* + negotiated congestion rip-up-and-reroute across multi-layer track grids.
 */

// ═══════════════════════════════════════════════════════════════════════
//  METAL LAYER TECHNOLOGY DEFINITION (UNITS: µm, Ω/□, fF/µm)
// ═══════════════════════════════════════════════════════════════════════

export const METAL_LAYERS = {
  M1: { name: 'M1', level: 1, direction: 'H', pitchUm: 0.14, widthUm: 0.07, minSpacingUm: 0.07, minEnclosureUm: 0.010, rSheetOhm: 0.18, cUnitFf: 0.20 },
  M2: { name: 'M2', level: 2, direction: 'V', pitchUm: 0.14, widthUm: 0.07, minSpacingUm: 0.07, minEnclosureUm: 0.010, rSheetOhm: 0.15, cUnitFf: 0.18 },
  M3: { name: 'M3', level: 3, direction: 'H', pitchUm: 0.28, widthUm: 0.14, minSpacingUm: 0.14, minEnclosureUm: 0.020, rSheetOhm: 0.08, cUnitFf: 0.15 },
  M4: { name: 'M4', level: 4, direction: 'V', pitchUm: 0.28, widthUm: 0.14, minSpacingUm: 0.14, minEnclosureUm: 0.020, rSheetOhm: 0.05, cUnitFf: 0.12 },
  M5: { name: 'M5', level: 5, direction: 'H', pitchUm: 0.56, widthUm: 0.28, minSpacingUm: 0.28, minEnclosureUm: 0.040, rSheetOhm: 0.02, cUnitFf: 0.08 },
  M6: { name: 'M6', level: 6, direction: 'V', pitchUm: 0.56, widthUm: 0.28, minSpacingUm: 0.28, minEnclosureUm: 0.040, rSheetOhm: 0.01, cUnitFf: 0.05 },
};

export const VIA_RESISTANCE_OHM = {
  VIA1: 5.0, // M1 <-> M2
  VIA2: 4.0, // M2 <-> M3
  VIA3: 3.0, // M3 <-> M4
  VIA4: 2.0, // M4 <-> M5
  VIA5: 1.0, // M5 <-> M6
};

export const LAYER_VIA_MAP = {
  'M1-M2': 'VIA1', 'M2-M1': 'VIA1',
  'M2-M3': 'VIA2', 'M3-M2': 'VIA2',
  'M3-M4': 'VIA3', 'M4-M3': 'VIA3',
  'M4-M5': 'VIA4', 'M5-M4': 'VIA4',
  'M5-M6': 'VIA5', 'M6-M5': 'VIA5',
};

/**
 * Educational coupling shield reduction factor:
 * A grounded VSS guard trace inserted between aggressor and victim shunts ~88%
 * of parallel electric field lines to ground, leaving ~12% residual fringing coupling.
 */
export const SHIELD_COUPLING_FACTOR = 0.12;

export const EDUCATIONAL_APPROXIMATIONS_DISCLOSURE =
  'Educational Simulation Model: Uses simplified uniform R_sheet*(L/W) wire resistance, first-order distributed Elmore RC delay, inverse-gap parallel-plate coupling Cc = k*(L/S), and wire/via graph connectivity (not full 3D EM extraction or transistor-level Calibre LVS).';

// ═══════════════════════════════════════════════════════════════════════
//  WIRE RESISTANCE & CAPACITANCE
// ═══════════════════════════════════════════════════════════════════════

/**
 * Compute wire resistance from sheet resistance and wire dimensions.
 * Formula: R_wire [Ω] = R_sheet [Ω/□] * (Length [µm] / Width [µm])
 *
 * @param {string} layer - Key in METAL_LAYERS
 * @param {number} lengthUm - Length of wire in µm (>= 0)
 * @param {number} [widthUm] - Wire width in µm (defaults to minimum width for layer)
 * @returns {number} Resistance in Ohms (returns NaN if inputs are negative or non-finite)
 */
export function computeWireResistance(layer, lengthUm, widthUm) {
  const metal = METAL_LAYERS[layer] || METAL_LAYERS.M1;
  const l = Number(lengthUm);
  const w = widthUm === undefined ? metal.widthUm : Number(widthUm);
  if (!Number.isFinite(l) || l < 0 || !Number.isFinite(w) || w <= 0) {
    return NaN;
  }
  const r = metal.rSheetOhm * (l / w);
  return Number(r.toFixed(2));
}

/**
 * Compute distributed wire capacitance from per-unit-length capacitance and wire length.
 * Formula: C_wire [fF] = c_unit [fF/µm] * Length [µm]
 *
 * @param {string} layer - Key in METAL_LAYERS
 * @param {number} lengthUm - Length of wire in µm (>= 0)
 * @returns {number} Capacitance in femtofarads (fF) (returns NaN if length invalid)
 */
export function computeWireCapacitance(layer, lengthUm) {
  const metal = METAL_LAYERS[layer] || METAL_LAYERS.M1;
  const l = Number(lengthUm);
  if (!Number.isFinite(l) || l < 0) {
    return NaN;
  }
  const cFf = metal.cUnitFf * l;
  return Number(cFf.toFixed(3));
}

// ═══════════════════════════════════════════════════════════════════════
//  ELMORE DELAY
// ═══════════════════════════════════════════════════════════════════════

/**
 * Compute distributed Elmore delay for an interconnect wire (pF unit interface).
 * Formula: T_elmore [ps] = R_wire [Ω] * (0.5 * C_wire [pF] + C_load [pF])
 * Unit check: 1 Ω × 1 pF = 1 Ω × 10^-12 F = 10^-12 s = 1 ps.
 *
 * @param {number} rWireOhm - Wire resistance in Ohms
 * @param {number} cWirePf - Distributed wire capacitance in pF
 * @param {number} [cLoadPf=0.005] - Receiver gate load capacitance in pF (default 5 fF)
 * @returns {number} Delay in picoseconds (ps)
 */
export function computeElmoreWireDelay(rWireOhm, cWirePf, cLoadPf = 0.005) {
  const r = Number(rWireOhm);
  const cw = Number(cWirePf);
  const cl = Number(cLoadPf);
  if (!Number.isFinite(r) || r < 0 || !Number.isFinite(cw) || cw < 0 || !Number.isFinite(cl) || cl < 0) {
    return NaN;
  }
  const totalCapPf = (0.5 * cw) + cl;
  const delayPs = r * totalCapPf;
  return Number(delayPs.toFixed(2));
}

/**
 * Compute distributed Elmore delay when capacitances are provided in femtofarads (fF).
 * Formula: T_elmore [ps] = R_wire [Ω] * (0.5 * C_wire [fF] + C_load [fF]) / 1000
 * Unit check: 1 Ω × 1 fF = 10^-15 s = 0.001 ps, hence division by 1000 yields ps.
 *
 * @param {number} rWireOhm - Wire resistance in Ohms
 * @param {number} cWireFf - Distributed wire capacitance in fF
 * @param {number} [cLoadFf=5.0] - Receiver input gate load in fF
 * @returns {number} Delay in picoseconds (ps)
 */
export function computeElmoreDelayFromFf(rWireOhm, cWireFf, cLoadFf = 5.0) {
  const r = Number(rWireOhm);
  const cw = Number(cWireFf);
  const cl = Number(cLoadFf);
  if (!Number.isFinite(r) || r < 0 || !Number.isFinite(cw) || cw < 0 || !Number.isFinite(cl) || cl < 0) {
    return NaN;
  }
  const totalCapFf = (0.5 * cw) + cl;
  const delayPs = (r * totalCapFf) / 1000.0;
  return Number(delayPs.toFixed(3));
}

/**
 * Compute Elmore delay for an interconnect path including driver resistance, wire RC,
 * and via chain resistance.
 *
 * Formula (educational distributed midpoint via model):
 *   T_total [ps] = [ R_driver * (C_wire + C_load)
 *                  + (R_wire + sum(R_via_i)) * (0.5 * C_wire + C_load) ] / 1000
 *
 * Educational note: Placing R_via alongside R_wire models vias distributed near the
 * midpoint of the interconnect (charging 0.5*C_wire + C_load). Vias right next to the
 * driver see C_wire + C_load, whereas vias at the receiver pin see C_load only.
 *
 * @param {string} layer - Metal layer key in METAL_LAYERS
 * @param {number} wireLengthUm - Total wire length in µm
 * @param {Array<string>} [viaTypes=[]] - Via types traversed (e.g., ['VIA1', 'VIA2'])
 * @param {number} [cLoadFf=5.0] - Receiver input gate load capacitance in fF
 * @param {boolean} [doubleVia=false] - If true, each via is double-cut (halves via resistance)
 * @param {number} [rDriverOhm=0] - Optional driver output resistance in Ohms
 * @returns {{ wireR: number, wireC: number, viaR: number, totalR: number, delayPs: number }}
 */
export function computePathDelay(
  layer,
  wireLengthUm,
  viaTypes = [],
  cLoadFf = 5.0,
  doubleVia = false,
  rDriverOhm = 0
) {
  const wireR = computeWireResistance(layer, wireLengthUm);
  const wireC = computeWireCapacitance(layer, wireLengthUm);
  const cl = Number(cLoadFf);
  const rd = Number(rDriverOhm);

  if (!Number.isFinite(wireR) || !Number.isFinite(wireC) || !Number.isFinite(cl) || cl < 0 || !Number.isFinite(rd) || rd < 0) {
    return { wireR: NaN, wireC: NaN, viaR: NaN, totalR: NaN, delayPs: NaN };
  }

  let viaR = 0;
  for (const vt of viaTypes) {
    const r = VIA_RESISTANCE_OHM[vt] || 0;
    viaR += doubleVia ? r / 2 : r;
  }
  viaR = Number(viaR.toFixed(2));
  const totalR = Number((wireR + viaR).toFixed(2));
  const wireAndViaDelayPs = computeElmoreDelayFromFf(totalR, wireC, cl);
  const driverDelayPs = (rd * (wireC + cl)) / 1000.0;
  const delayPs = Number((wireAndViaDelayPs + driverDelayPs).toFixed(3));

  return { wireR, wireC, viaR, totalR, delayPs };
}

/**
 * Aggregate physical electrical metrics across multi-segment, multi-layer routed geometry.
 * Computes exact per-layer resistance & capacitance segment by segment, plus via transitions.
 *
 * @param {Array<{netId: string, layer: string, x1: number, y1: number, x2: number, y2: number, widthUm?: number}>} segments
 * @param {Array<{netId: string, x: number, y: number, fromLayer: string, toLayer: string, doubleVia?: boolean}>} [vias=[]]
 * @param {{ scaleUmPerUnit?: number, cLoadFf?: number, rDriverOhm?: number }} [options={}]
 * @returns {{
 *   totalWirelengthUm: number,
 *   wireResistanceOhm: number,
 *   viaResistanceOhm: number,
 *   totalResistanceOhm: number,
 *   wireCapFf: number,
 *   elmoreDelayPs: number,
 *   viaCount: number,
 *   segmentCount: number,
 *   byNet: Record<string, { wirelengthUm: number, wireResistanceOhm: number, viaResistanceOhm: number, wireCapFf: number, elmoreDelayPs: number, viaCount: number }>
 * }}
 */
export function computeRouteMetrics(segments = [], vias = [], options = {}) {
  const scale = Number(options.scaleUmPerUnit ?? 1);
  const cLoadFf = Number(options.cLoadFf ?? 5.0);
  const rDriverOhm = Number(options.rDriverOhm ?? 0);

  const byNet = {};
  const ensureNet = (netId) => {
    const id = netId || 'DEFAULT_NET';
    if (!byNet[id]) {
      byNet[id] = {
        wirelengthUm: 0,
        wireResistanceOhm: 0,
        viaResistanceOhm: 0,
        wireCapFf: 0,
        elmoreDelayPs: 0,
        viaCount: 0,
      };
    }
    return byNet[id];
  };

  for (const seg of segments) {
    if (!seg) continue;
    const dx = Math.abs(Number(seg.x2) - Number(seg.x1));
    const dy = Math.abs(Number(seg.y2) - Number(seg.y1));
    const lenUm = (dx + dy) * scale;
    const layer = METAL_LAYERS[seg.layer] ? seg.layer : 'M1';
    const r = computeWireResistance(layer, lenUm, seg.widthUm);
    const c = computeWireCapacitance(layer, lenUm);
    const bucket = ensureNet(seg.netId);
    if (Number.isFinite(lenUm)) bucket.wirelengthUm += lenUm;
    if (Number.isFinite(r)) bucket.wireResistanceOhm += r;
    if (Number.isFinite(c)) bucket.wireCapFf += c;
  }

  for (const via of vias) {
    if (!via) continue;
    const viaKey = LAYER_VIA_MAP[`${via.fromLayer}-${via.toLayer}`];
    const baseViaR = viaKey ? VIA_RESISTANCE_OHM[viaKey] : 4.0;
    const effectiveViaR = via.doubleVia ? baseViaR / 2 : baseViaR;
    const bucket = ensureNet(via.netId);
    bucket.viaResistanceOhm += effectiveViaR;
    bucket.viaCount += 1;
  }

  let totalWirelengthUm = 0;
  let wireResistanceOhm = 0;
  let viaResistanceOhm = 0;
  let wireCapFf = 0;
  let viaCount = 0;
  let worstNetDelayPs = 0;

  for (const bucket of Object.values(byNet)) {
    bucket.wirelengthUm = Number(bucket.wirelengthUm.toFixed(2));
    bucket.wireResistanceOhm = Number(bucket.wireResistanceOhm.toFixed(2));
    bucket.viaResistanceOhm = Number(bucket.viaResistanceOhm.toFixed(2));
    bucket.wireCapFf = Number(bucket.wireCapFf.toFixed(3));
    const totalR = bucket.wireResistanceOhm + bucket.viaResistanceOhm;
    const pathElmore = computeElmoreDelayFromFf(totalR, bucket.wireCapFf, cLoadFf);
    const driverDelay = (rDriverOhm * (bucket.wireCapFf + cLoadFf)) / 1000.0;
    bucket.elmoreDelayPs = Number((pathElmore + driverDelay).toFixed(3));

    totalWirelengthUm += bucket.wirelengthUm;
    wireResistanceOhm += bucket.wireResistanceOhm;
    viaResistanceOhm += bucket.viaResistanceOhm;
    wireCapFf += bucket.wireCapFf;
    viaCount += bucket.viaCount;
    worstNetDelayPs = Math.max(worstNetDelayPs, bucket.elmoreDelayPs);
  }

  const netCount = Object.keys(byNet).length;
  const totalDelayPs = netCount === 1
    ? worstNetDelayPs
    : Number(worstNetDelayPs.toFixed(3));

  return {
    totalWirelengthUm: Number(totalWirelengthUm.toFixed(2)),
    wireResistanceOhm: Number(wireResistanceOhm.toFixed(2)),
    viaResistanceOhm: Number(viaResistanceOhm.toFixed(2)),
    totalResistanceOhm: Number((wireResistanceOhm + viaResistanceOhm).toFixed(2)),
    wireCapFf: Number(wireCapFf.toFixed(3)),
    elmoreDelayPs: totalDelayPs,
    viaCount,
    segmentCount: segments.length,
    byNet,
  };
}

// ═══════════════════════════════════════════════════════════════════════
//  COUPLING CAPACITANCE & CROSSTALK SIGNAL INTEGRITY
// ═══════════════════════════════════════════════════════════════════════

/**
 * Compute sidewall coupling capacitance between two parallel routing wires.
 * Formula: Cc [fF] = k [fF] * (L_parallel [µm] / S_edge [µm])
 *
 * Units & Model Note:
 * - S_edge is the **edge-to-edge dielectric gap spacing** (µm), NOT center-to-center pitch.
 * - Because L and S are both in µm, (L/S) is dimensionless and k carries femtofarads (fF).
 * - Default k = 0.04 fF represents effective ε_eff × metal height plus fringing approximation.
 * - If S_edge === 0 and L_parallel > 0, wires touch (infinite coupling / electrical short).
 *
 * @param {number} parallelLengthUm - Overlap length in micrometers (>= 0)
 * @param {number} spacingUm - Edge-to-edge spacing in micrometers (> 0)
 * @param {number} [kCoeff=0.04] - Effective dielectric coupling factor in fF (> 0)
 * @returns {number} Coupling capacitance in femtofarads (fF), Infinity if S=0 and L>0, or NaN if negative/invalid
 */
export function computeCouplingCapacitance(parallelLengthUm, spacingUm, kCoeff = 0.04) {
  const l = Number(parallelLengthUm);
  const s = Number(spacingUm);
  const k = Number(kCoeff);

  if (!Number.isFinite(l) || l < 0 || !Number.isFinite(s) || s < 0 || !Number.isFinite(k) || k < 0) {
    return NaN;
  }
  if (l === 0) return 0;
  if (s === 0) return Infinity;

  const cc = (k * l) / s;
  return Number(cc.toFixed(3));
}

/**
 * Compute worst-case crosstalk noise voltage glitch induced on a quiet victim net
 * when a single aggressor switches rail-to-rail (0 -> Vdd).
 * Formula: ΔV [V] = Vdd [V] × [ Cc / (Cc + C_ground) ]
 *
 * Educational note: Uses static capacitive voltage divider assuming step input on
 * aggressor and infinite victim holding resistance (worst-case upper bound).
 *
 * @param {number} ccFf - Coupling capacitance between aggressor and victim (fF)
 * @param {number} cGroundFf - Victim net capacitance to ground (fF)
 * @param {number} [vSupply=1.0] - Supply voltage Vdd (V)
 * @returns {{ noiseGlitchV: number, noiseGlitchMv: number, noiseRatio: number, isGlitchCritical: boolean, noiseMarginMv: number }}
 */
export function computeCrosstalkGlitch(ccFf, cGroundFf, vSupply = 1.0) {
  const cc = Number(ccFf);
  const cg = Number(cGroundFf);
  const vdd = Number(vSupply);

  if (cc === Infinity && Number.isFinite(cg) && cg >= 0 && Number.isFinite(vdd) && vdd >= 0) {
    const thresholdMv = 0.25 * vdd * 1000;
    const mv = Number((vdd * 1000).toFixed(1));
    return {
      noiseGlitchV: Number(vdd.toFixed(3)),
      noiseGlitchMv: mv,
      noiseRatio: 1.0,
      isGlitchCritical: vdd > 0,
      noiseMarginMv: Number((thresholdMv - mv).toFixed(1)),
    };
  }

  if (!Number.isFinite(cc) || cc < 0 || !Number.isFinite(cg) || cg < 0 || !Number.isFinite(vdd) || vdd < 0) {
    return { noiseGlitchV: NaN, noiseGlitchMv: NaN, noiseRatio: NaN, isGlitchCritical: true, noiseMarginMv: NaN };
  }

  const cTotal = cc + cg;
  if (cTotal <= 0) {
    return { noiseGlitchV: 0, noiseGlitchMv: 0, noiseRatio: 0, isGlitchCritical: false, noiseMarginMv: Number((0.25 * vdd * 1000).toFixed(1)) };
  }
  const noiseRatio = cc / cTotal;
  const noiseGlitchV = Number((vdd * noiseRatio).toFixed(3));
  const noiseGlitchMv = Number((vdd * noiseRatio * 1000).toFixed(1));
  const thresholdV = 0.25 * vdd;
  const isGlitchCritical = noiseGlitchV >= thresholdV;
  const noiseMarginMv = Number(((thresholdV - (vdd * noiseRatio)) * 1000).toFixed(1));

  return {
    noiseGlitchV,
    noiseGlitchMv,
    noiseRatio: Number(noiseRatio.toFixed(3)),
    isGlitchCritical,
    noiseMarginMv,
  };
}

/**
 * Compute crosstalk after student-controlled physical design mitigations:
 *   1. Parallel run length L (µm)
 *   2. Edge-to-edge wire spacing S (µm)
 *   3. Grounded VSS shield trace insertion (shieldEnabled boolean)
 *
 * Also supports legacy signature (originalCcFf, cGroundFf, techniqueString, vSupply).
 *
 * @returns {{
 *   baseCcFf: number,
 *   mitigatedCcFf: number,
 *   noiseGlitchV: number,
 *   noiseGlitchMv: number,
 *   reductionPercent: number,
 *   isGlitchCritical: boolean,
 *   noiseMarginMv: number
 * }}
 */
export function computeMitigatedCrosstalk(arg1, arg2, arg3, arg4 = 1.0) {
  // Parametric mode: computeMitigatedCrosstalk({ parallelLengthUm, spacingUm, shieldEnabled, cGroundFf, vSupply, kCoeff, budgetMv })
  if (arg1 && typeof arg1 === 'object') {
    const {
      parallelLengthUm = 100,
      spacingUm = 0.20,
      shieldEnabled = false,
      cGroundFf = 60.0,
      vSupply = 1.0,
      kCoeff = 0.04,
      budgetMv = 50.0,
    } = arg1;
    const baseCcFf = computeCouplingCapacitance(parallelLengthUm, spacingUm, kCoeff);
    const effectiveCcFf = Number.isFinite(baseCcFf)
      ? Number((shieldEnabled ? baseCcFf * SHIELD_COUPLING_FACTOR : baseCcFf).toFixed(3))
      : baseCcFf;
    const glitch = computeCrosstalkGlitch(effectiveCcFf, cGroundFf, vSupply);
    const refBaselineCc = computeCouplingCapacitance(100, 0.20, kCoeff);
    const reductionPercent = (refBaselineCc > 0 && Number.isFinite(effectiveCcFf))
      ? Number(((1 - effectiveCcFf / refBaselineCc) * 100).toFixed(1))
      : 0;

    return {
      baseCcFf,
      mitigatedCcFf: effectiveCcFf,
      noiseGlitchV: glitch.noiseGlitchV,
      noiseGlitchMv: glitch.noiseGlitchMv,
      reductionPercent,
      isGlitchCritical: glitch.noiseGlitchMv > budgetMv,
      noiseMarginMv: Number((budgetMv - glitch.noiseGlitchMv).toFixed(1)),
    };
  }

  // Scalar mode: computeMitigatedCrosstalk(originalCcFf, cGroundFf, technique, vSupply)
  const originalCcFf = Number(arg1);
  const cGroundFf = Number(arg2);
  const technique = arg3;
  const vSupply = Number(arg4);

  let mitigatedCcFf = originalCcFf;
  switch (technique) {
    case 'double-spacing':
      mitigatedCcFf = originalCcFf / 2;
      break;
    case 'shielding':
      mitigatedCcFf = originalCcFf * SHIELD_COUPLING_FACTOR;
      break;
    case 'both':
      mitigatedCcFf = (originalCcFf / 2) * SHIELD_COUPLING_FACTOR;
      break;
    default:
      break;
  }

  mitigatedCcFf = Number(mitigatedCcFf.toFixed(3));
  const result = computeCrosstalkGlitch(mitigatedCcFf, cGroundFf, vSupply);
  const reductionPercent = originalCcFf > 0
    ? Number(((1 - mitigatedCcFf / originalCcFf) * 100).toFixed(1))
    : 0;

  return {
    baseCcFf: originalCcFf,
    mitigatedCcFf,
    noiseGlitchV: result.noiseGlitchV,
    noiseGlitchMv: result.noiseGlitchMv,
    reductionPercent,
    isGlitchCritical: result.isGlitchCritical,
    noiseMarginMv: result.noiseMarginMv,
  };
}

// ═══════════════════════════════════════════════════════════════════════
//  DRC: TRUE 2D SEGMENT DISTANCE, SHORTS & SPACING VIOLATIONS
// ═══════════════════════════════════════════════════════════════════════

/**
 * Compute minimum Euclidean distance between two 2D line segments [p1, p2] and [q1, q2].
 * Correctly handles overlapping, crossing, collinear, T-junction, and diagonal segments.
 */
export function segmentToSegmentDistance(s1, s2) {
  const p = { x: Number(s1.x1), y: Number(s1.y1) };
  const q = { x: Number(s1.x2), y: Number(s1.y2) };
  const r = { x: Number(s2.x1), y: Number(s2.y1) };
  const s = { x: Number(s2.x2), y: Number(s2.y2) };

  // Fast exact path for axis-aligned orthogonal segments (99% of Manhattan wires)
  const s1Orthogonal = (p.x === q.x || p.y === q.y);
  const s2Orthogonal = (r.x === s.x || r.y === s.y);
  if (s1Orthogonal && s2Orthogonal) {
    const dx = Math.max(0, Math.max(Math.min(r.x, s.x) - Math.max(p.x, q.x), Math.min(p.x, q.x) - Math.max(r.x, s.x)));
    const dy = Math.max(0, Math.max(Math.min(r.y, s.y) - Math.max(p.y, q.y), Math.min(p.y, q.y) - Math.max(r.y, s.y)));
    return Math.hypot(dx, dy);
  }

  // General 2D segment intersection check
  const cross = (a, b, c) => (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x);
  const onBox = (a, b, c) =>
    c.x >= Math.min(a.x, b.x) - 1e-9 && c.x <= Math.max(a.x, b.x) + 1e-9 &&
    c.y >= Math.min(a.y, b.y) - 1e-9 && c.y <= Math.max(a.y, b.y) + 1e-9;

  const d1 = cross(r, s, p);
  const d2 = cross(r, s, q);
  const d3 = cross(p, q, r);
  const d4 = cross(p, q, s);

  if (((d1 > 0 && d2 < 0) || (d1 < 0 && d2 > 0)) &&
      ((d3 > 0 && d4 < 0) || (d3 < 0 && d4 > 0))) {
    return 0;
  }
  if (Math.abs(d1) < 1e-9 && onBox(r, s, p)) return 0;
  if (Math.abs(d2) < 1e-9 && onBox(r, s, q)) return 0;
  if (Math.abs(d3) < 1e-9 && onBox(p, q, r)) return 0;
  if (Math.abs(d4) < 1e-9 && onBox(p, q, s)) return 0;

  const pointToSegDist = (pt, a, b) => {
    const vx = b.x - a.x;
    const vy = b.y - a.y;
    const wx = pt.x - a.x;
    const wy = pt.y - a.y;
    const lenSq = vx * vx + vy * vy;
    if (lenSq <= 1e-12) return Math.hypot(pt.x - a.x, pt.y - a.y);
    const t = Math.max(0, Math.min(1, (wx * vx + wy * vy) / lenSq));
    return Math.hypot(pt.x - (a.x + t * vx), pt.y - (a.y + t * vy));
  };

  return Math.min(
    pointToSegDist(p, r, s),
    pointToSegDist(q, r, s),
    pointToSegDist(r, p, q),
    pointToSegDist(s, p, q)
  );
}

/**
 * Check a list of routed point-to-point wires for DRC shorts or spacing violations on the same metal layer.
 *
 * @param {Array<{netId: string, layer: string, x1: number, y1: number, x2: number, y2: number}>} segments
 * @param {number} [minSpacing=0] - Minimum DRC center-line clearance in the same coordinate units as x/y
 * @returns {{ hasShort: boolean, shortPairs: Array<string>, violations: Array<{net1: string, net2: string, layer: string, type: string, distance: number}> }}
 */
export function checkRoutingShorts(segments, minSpacing = 0) {
  if (!Array.isArray(segments) || segments.length < 2) {
    return { hasShort: false, shortPairs: [], violations: [] };
  }

  const shortPairs = [];
  const violations = [];
  const sSpacing = Math.max(0, Number(minSpacing) || 0);

  for (let i = 0; i < segments.length; i++) {
    for (let j = i + 1; j < segments.length; j++) {
      const s1 = segments[i];
      const s2 = segments[j];

      if (s1.layer === s2.layer && s1.netId !== s2.netId) {
        const dist = segmentToSegmentDistance(s1, s2);
        const violates = sSpacing === 0 ? dist <= 1e-6 : dist < sSpacing - 1e-6 || dist === 0;
        if (violates) {
          const isPhysicalShort = dist <= 1e-6;
          shortPairs.push(`${s1.netId} & ${s2.netId} on ${s1.layer}`);
          violations.push({
            net1: s1.netId,
            net2: s2.netId,
            layer: s1.layer,
            type: isPhysicalShort ? 'short' : 'spacing',
            distance: Number(dist.toFixed(3)),
          });
        }
      }
    }
  }

  return {
    hasShort: shortPairs.length > 0,
    shortPairs,
    violations,
  };
}

// ═══════════════════════════════════════════════════════════════════════
//  CONNECTIVITY VERIFICATION (GRAPH BFS OVER WIRES & VIAS)
// ═══════════════════════════════════════════════════════════════════════

/**
 * Test whether point (px, py) lies on orthogonal or general segment s within epsilon.
 */
function isPointOnSegment(px, py, seg, eps = 0.25) {
  const dist = segmentToSegmentDistance(
    { x1: px, y1: py, x2: px, y2: py },
    seg
  );
  return dist <= eps;
}

/**
 * Verify topological net connectivity across wire segments and inter-layer vias.
 * Uses true graph traversal (BFS from Pin 0 across touching segments & vias),
 * so disconnected islands or missing bridge segments are accurately detected as OPENS.
 *
 * Also checks inter-net shorts separately via checkRoutingShorts().
 *
 * Educational note: Distinguishes wire/via connectivity checking (this function) from
 * full foundry LVS, which extracts transistor masks into SPICE and runs schematic isomorphism.
 *
 * @param {Array<{netId: string, pins: Array<{x: number, y: number, layer: string}>}>} netlist
 * @param {Array<{netId: string, layer: string, x1: number, y1: number, x2: number, y2: number}>} segments
 * @param {Array<{netId: string, x: number, y: number, fromLayer: string, toLayer: string}>} [vias=[]]
 * @param {{ width?: number, height?: number }} [bounds=null] - Optional grid bounds check for pins/endpoints
 * @returns {{
 *   allConnected: boolean,
 *   openNets: Array<string>,
 *   shortedNets: Array<string>,
 *   outOfBoundsPins: Array<string>,
 *   details: Array<{netId: string, connected: boolean, openPinCount: number, reason: string}>,
 *   verificationScope: string
 * }}
 */
export function verifyConnectivity(netlist, segments = [], vias = [], bounds = null) {
  const details = [];
  const openNets = [];
  const shortedNets = [];
  const outOfBoundsPins = [];

  if (!Array.isArray(netlist) || netlist.length === 0) {
    return {
      allConnected: false,
      openNets: [],
      shortedNets: [],
      outOfBoundsPins: [],
      details: [{ netId: 'none', connected: false, openPinCount: 0, reason: 'Empty netlist' }],
      verificationScope: 'educational-wire-via-graph',
    };
  }

  // 1. Inter-net short detection (wires touching across distinct nets on same layer)
  const shortCheck = checkRoutingShorts(segments, 0);
  if (shortCheck.hasShort) {
    for (const pair of shortCheck.shortPairs) {
      shortedNets.push(pair);
    }
  }

  // 2. Per-net connected component BFS over (segments + vias)
  for (const net of netlist) {
    const pins = Array.isArray(net.pins) ? net.pins : [];
    const netSegments = (segments || []).filter((s) => s && s.netId === net.netId);
    const netVias = (vias || []).filter((v) => v && v.netId === net.netId);

    // Optional bounds check on pins
    if (bounds) {
      for (let i = 0; i < pins.length; i++) {
        const p = pins[i];
        if (p.x < 0 || p.x >= bounds.width || p.y < 0 || p.y >= bounds.height) {
          outOfBoundsPins.push(`${net.netId}:Pin${i}(${p.x},${p.y})`);
        }
      }
    }

    if (pins.length === 0) {
      details.push({ netId: net.netId, connected: true, openPinCount: 0, reason: 'No pins in net' });
      continue;
    }

    if (pins.length === 1) {
      details.push({ netId: net.netId, connected: true, openPinCount: 0, reason: 'Single-pin net' });
      continue;
    }

    if (netSegments.length === 0) {
      openNets.push(net.netId);
      details.push({
        netId: net.netId,
        connected: false,
        openPinCount: pins.length - 1,
        reason: `Open circuit: no wire segments routed for ${net.netId}`,
      });
      continue;
    }

    // Check which segments & vias directly touch each other (connected components)
    // Nodes: 0..S-1 are segments, S..S+V-1 are vias
    const S = netSegments.length;
    const V = netVias.length;
    const adj = Array.from({ length: S + V }, () => []);

    // Segment <-> Segment on same layer (endpoints or T-junction touching within tolerance)
    for (let i = 0; i < S; i++) {
      for (let j = i + 1; j < S; j++) {
        if (netSegments[i].layer === netSegments[j].layer) {
          if (segmentToSegmentDistance(netSegments[i], netSegments[j]) <= 0.25) {
            adj[i].push(j);
            adj[j].push(i);
          }
        }
      }
    }

    // Via <-> Segment (same (x,y) and layer matches fromLayer or toLayer)
    // Also check valid adjacent metal stack transition (LAYER_VIA_MAP)
    for (let vi = 0; vi < V; vi++) {
      const via = netVias[vi];
      const isValidTransition = Boolean(LAYER_VIA_MAP[`${via.fromLayer}-${via.toLayer}`]);
      if (!isValidTransition) continue;

      const viaNode = S + vi;
      for (let si = 0; si < S; si++) {
        const seg = netSegments[si];
        if ((seg.layer === via.fromLayer || seg.layer === via.toLayer) && isPointOnSegment(via.x, via.y, seg)) {
          adj[viaNode].push(si);
          adj[si].push(viaNode);
        }
      }
      // Co-located vias stacking multiple layers (e.g. M1->M2 + M2->M3 at same (x,y))
      for (let vj = vi + 1; vj < V; vj++) {
        const v2 = netVias[vj];
        if (Math.hypot(via.x - v2.x, via.y - v2.y) <= 0.25 &&
            (via.fromLayer === v2.fromLayer || via.fromLayer === v2.toLayer ||
             via.toLayer === v2.fromLayer || via.toLayer === v2.toLayer)) {
          adj[viaNode].push(S + vj);
          adj[S + vj].push(viaNode);
        }
      }
    }

    // Find nodes directly contacting each pin (matching pin's layer OR via touching pin on pin.layer)
    const pinNodes = pins.map((pin) => {
      const touching = [];
      for (let si = 0; si < S; si++) {
        const seg = netSegments[si];
        if (seg.layer === pin.layer && isPointOnSegment(pin.x, pin.y, seg)) {
          touching.push(si);
        }
      }
      for (let vi = 0; vi < V; vi++) {
        const via = netVias[vi];
        if ((via.fromLayer === pin.layer || via.toLayer === pin.layer) &&
            Math.hypot(via.x - pin.x, via.y - pin.y) <= 0.25) {
          touching.push(S + vi);
        }
      }
      return touching;
    });

    // BFS starting from ALL nodes touching Pin 0
    const visited = new Set();
    const queue = [...pinNodes[0]];
    for (const node of queue) visited.add(node);

    while (queue.length > 0) {
      const curr = queue.shift();
      for (const nxt of adj[curr]) {
        if (!visited.has(nxt)) {
          visited.add(nxt);
          queue.push(nxt);
        }
      }
    }

    // Every pin[0..k] must share the connected component of Pin 0
    // (And Pin 0 itself must actually touch at least 1 routed node!)
    const pin0Touched = pinNodes[0].length > 0;
    const pinReachable = pins.map((_, idx) =>
      pin0Touched && pinNodes[idx].some((node) => visited.has(node))
    );
    const openPinCount = pinReachable.filter((ok) => !ok).length;
    const allPinsConnected = openPinCount === 0 && pin0Touched;

    if (!allPinsConnected) {
      openNets.push(net.netId);
    }

    details.push({
      netId: net.netId,
      connected: allPinsConnected,
      openPinCount,
      reason: allPinsConnected
        ? `All ${pins.length} pins connected via continuous wire/via path`
        : !pin0Touched
        ? `Open circuit: start pin on ${pins[0].layer} at (${pins[0].x},${pins[0].y}) has no contacting wire/via`
        : `Open circuit: ${openPinCount} of ${pins.length} pins disconnected (broken trace or missing via)`,
    });
  }

  return {
    allConnected: openNets.length === 0 && shortedNets.length === 0 && outOfBoundsPins.length === 0,
    openNets,
    shortedNets,
    outOfBoundsPins,
    details,
    verificationScope: 'educational-wire-via-graph',
  };
}

// ═══════════════════════════════════════════════════════════════════════
//  MAZE ROUTING (Lee / BFS Shortest Manhattan Path)
// ═══════════════════════════════════════════════════════════════════════

/**
 * Breadth-First-Search (BFS) / Lee's algorithm 2D grid pathfinder.
 *
 * @param {{x: number, y: number}} start
 * @param {{x: number, y: number}} target
 * @param {Array<{x: number, y: number}>} [obstacles=[]]
 * @param {number} [width=10] - grid width (columns)
 * @param {number} [height=10] - grid height (rows)
 * @returns {{ path: Array<{x: number, y: number}>|null, length: number, exploredCount: number, success: boolean, error: string|null }}
 */
export function solveMaze2D(start, target, obstacles = [], width = 10, height = 10) {
  if (!Number.isInteger(width) || !Number.isInteger(height) || width < 1 || height < 1) {
    return { path: null, length: Infinity, exploredCount: 0, success: false, error: `Invalid grid dimensions (${width}x${height})` };
  }

  if (!start || !target ||
      !Number.isInteger(start.x) || !Number.isInteger(start.y) ||
      !Number.isInteger(target.x) || !Number.isInteger(target.y)) {
    return { path: null, length: Infinity, exploredCount: 0, success: false, error: 'Start and target must have valid integer grid coordinates' };
  }

  if (start.x < 0 || start.x >= width || start.y < 0 || start.y >= height) {
    return { path: null, length: Infinity, exploredCount: 0, success: false, error: `Start point (${start.x},${start.y}) is out of bounds [0..${width - 1}, 0..${height - 1}]` };
  }

  if (target.x < 0 || target.x >= width || target.y < 0 || target.y >= height) {
    return { path: null, length: Infinity, exploredCount: 0, success: false, error: `Target point (${target.x},${target.y}) is out of bounds [0..${width - 1}, 0..${height - 1}]` };
  }

  const obstacleSet = new Set(
    (Array.isArray(obstacles) ? obstacles : [])
      .filter((obs) => obs && Number.isInteger(obs.x) && Number.isInteger(obs.y))
      .map((obs) => `${obs.x},${obs.y}`)
  );

  if (obstacleSet.has(`${start.x},${start.y}`)) {
    return { path: null, length: Infinity, exploredCount: 0, success: false, error: `Start endpoint (${start.x},${start.y}) is blocked by an obstacle` };
  }
  if (obstacleSet.has(`${target.x},${target.y}`)) {
    return { path: null, length: Infinity, exploredCount: 0, success: false, error: `Target endpoint (${target.x},${target.y}) is blocked by an obstacle` };
  }

  if (start.x === target.x && start.y === target.y) {
    return { path: [{ x: start.x, y: start.y }], length: 0, exploredCount: 1, success: true, error: null };
  }

  const queue = [{ x: start.x, y: start.y, path: [{ x: start.x, y: start.y }] }];
  const visited = new Set();
  visited.add(`${start.x},${start.y}`);

  const directions = [
    { dx: 1, dy: 0 },
    { dx: -1, dy: 0 },
    { dx: 0, dy: 1 },
    { dx: 0, dy: -1 },
  ];

  while (queue.length > 0) {
    const current = queue.shift();

    if (current.x === target.x && current.y === target.y) {
      return {
        path: current.path,
        length: current.path.length - 1,
        exploredCount: visited.size,
        success: true,
        error: null,
      };
    }

    for (const dir of directions) {
      const nx = current.x + dir.dx;
      const ny = current.y + dir.dy;
      const key = `${nx},${ny}`;

      if (nx >= 0 && nx < width && ny >= 0 && ny < height && !visited.has(key) && !obstacleSet.has(key)) {
        visited.add(key);
        queue.push({
          x: nx,
          y: ny,
          path: [...current.path, { x: nx, y: ny }],
        });
      }
    }
  }

  return {
    path: null,
    length: Infinity,
    exploredCount: visited.size,
    success: false,
    error: `No path exists between (${start.x},${start.y}) and (${target.x},${target.y}): target is unreachable`,
  };
}

// ═══════════════════════════════════════════════════════════════════════
//  GLOBAL ROUTING: GCELL DEMAND, CAPACITY & OVERFLOW
// ═══════════════════════════════════════════════════════════════════════

/**
 * Create a global routing GCell grid.
 * Each GCell has track capacity (`capacity`, default 4 tracks) and demand (`demand`, starts 0).
 */
export function createCongestionGrid(cols, rows, baseCapacity = 4) {
  const safeCols = Math.max(1, Math.floor(Number(cols) || 1));
  const safeRows = Math.max(1, Math.floor(Number(rows) || 1));
  const safeCap = Math.max(0, Number(baseCapacity) || 0);
  const grid = [];
  for (let y = 0; y < safeRows; y++) {
    const row = [];
    for (let x = 0; x < safeCols; x++) {
      row.push({ demand: 0, capacity: safeCap });
    }
    grid.push(row);
  }
  return { grid, cols: safeCols, rows: safeRows };
}

/**
 * Add routing demand along a GCell coordinate path.
 */
export function addRoutingDemand(congestionGrid, path, demandPerCell = 1) {
  if (!congestionGrid?.grid || !Array.isArray(path)) return;
  const d = Number(demandPerCell);
  if (!Number.isFinite(d) || d < 0) return;

  for (const p of path) {
    if (p && Number.isInteger(p.x) && Number.isInteger(p.y) &&
        p.x >= 0 && p.x < congestionGrid.cols &&
        p.y >= 0 && p.y < congestionGrid.rows) {
      congestionGrid.grid[p.y][p.x].demand += d;
    }
  }
}

/**
 * Analyze GCell demand, capacity, overflow, and utilization across the global routing grid.
 */
export function analyzeCongestion(congestionGrid) {
  let totalOverflow = 0;
  let maxOverflow = 0;
  let totalUtil = 0;
  let maxUtilization = 0;
  let cellCount = 0;
  const overflowCells = [];

  for (let y = 0; y < congestionGrid.rows; y++) {
    for (let x = 0; x < congestionGrid.cols; x++) {
      const cell = congestionGrid.grid[y][x];
      const overflow = Math.max(0, cell.demand - cell.capacity);
      const utilization = cell.capacity > 0 ? cell.demand / cell.capacity : (cell.demand > 0 ? Infinity : 0);
      totalUtil += Number.isFinite(utilization) ? utilization : 0;
      if (Number.isFinite(utilization)) {
        maxUtilization = Math.max(maxUtilization, utilization);
      }
      cellCount++;

      if (overflow > 0) {
        totalOverflow += overflow;
        maxOverflow = Math.max(maxOverflow, overflow);
        overflowCells.push({
          x,
          y,
          demand: cell.demand,
          capacity: cell.capacity,
          overflow,
          utilization: Number.isFinite(utilization) ? Number(utilization.toFixed(2)) : Infinity,
        });
      }
    }
  }

  return {
    totalOverflow,
    maxOverflow,
    overflowCellCount: overflowCells.length,
    overflowCells,
    maxUtilization: Number(maxUtilization.toFixed(2)),
    avgUtilization: cellCount > 0 ? Number((totalUtil / cellCount).toFixed(3)) : 0,
  };
}

// ═══════════════════════════════════════════════════════════════════════
//  DRC DESIGN RULE CHECKING
// ═══════════════════════════════════════════════════════════════════════

/**
 * Run DRC checks on routed segments and optional vias.
 * Checks:
 *  - Valid metal layer keys
 *  - Zero-length degenerate segments
 *  - Manhattan geometry (no diagonal routing)
 *  - Preferred layer direction adherence (odd layers H, even layers V)
 *  - Minimum width check if segment specifies widthUm
 *  - Inter-net electrical shorts & optional minimum spacing
 *
 * @param {Array} segments
 * @param {{ minSpacing?: number, checkPreferredDirection?: boolean, bounds?: { width: number, height: number } }} [options={}]
 * @returns {{ errors: Array<{type: string, segment: object|null, message: string}>, errorCount: number, clean: boolean }}
 */
export function runDRCChecks(segments = [], options = {}) {
  const { minSpacing = 0, checkPreferredDirection = true, bounds = null } = options;
  const errors = [];

  if (!Array.isArray(segments)) {
    return { errors, errorCount: 0, clean: true };
  }

  for (const seg of segments) {
    if (!seg) continue;
    const metal = METAL_LAYERS[seg.layer];
    if (!metal) {
      errors.push({ type: 'invalid-layer', segment: seg, message: `Unknown metal layer "${seg.layer}"` });
      continue;
    }

    const x1 = Number(seg.x1);
    const y1 = Number(seg.y1);
    const x2 = Number(seg.x2);
    const y2 = Number(seg.y2);

    if (![x1, y1, x2, y2].every(Number.isFinite)) {
      errors.push({ type: 'invalid-coords', segment: seg, message: `Non-finite coordinates on net ${seg.netId}` });
      continue;
    }

    if (bounds) {
      if (x1 < 0 || x1 >= bounds.width || x2 < 0 || x2 >= bounds.width ||
          y1 < 0 || y1 >= bounds.height || y2 < 0 || y2 >= bounds.height) {
        errors.push({ type: 'out-of-bounds', segment: seg, message: `Segment for ${seg.netId} extends outside core grid bounds` });
      }
    }

    const dx = Math.abs(x2 - x1);
    const dy = Math.abs(y2 - y1);

    if (dx < 1e-6 && dy < 1e-6) {
      errors.push({ type: 'zero-length', segment: seg, message: `Zero-length degenerate wire on ${seg.netId} (${seg.layer})` });
      continue;
    }

    const isHorizontal = dy < 1e-6;
    const isVertical = dx < 1e-6;

    if (!isHorizontal && !isVertical) {
      errors.push({ type: 'diagonal', segment: seg, message: `Diagonal wire on ${seg.netId} (${seg.layer}): Manhattan grid allows only orthogonal H/V traces` });
    } else if (checkPreferredDirection) {
      if (isHorizontal && metal.direction === 'V') {
        errors.push({ type: 'wrong-direction', segment: seg, message: `${seg.layer} preferred direction is Vertical (V), but ${seg.netId} segment runs Horizontal (H)` });
      }
      if (isVertical && metal.direction === 'H') {
        errors.push({ type: 'wrong-direction', segment: seg, message: `${seg.layer} preferred direction is Horizontal (H), but ${seg.netId} segment runs Vertical (V)` });
      }
    }

    if (seg.widthUm !== undefined && Number(seg.widthUm) < metal.widthUm) {
      errors.push({ type: 'min-width', segment: seg, message: `${seg.netId} wire width ${seg.widthUm} µm violates ${seg.layer} minimum width (${metal.widthUm} µm)` });
    }
  }

  // Inter-net shorts & spacing clearance
  const spacingCheck = checkRoutingShorts(segments, minSpacing);
  for (const v of spacingCheck.violations) {
    errors.push({
      type: v.type,
      segment: null,
      message: v.type === 'short'
        ? `Electrical short between ${v.net1} and ${v.net2} on ${v.layer}`
        : `DRC spacing violation between ${v.net1} and ${v.net2} on ${v.layer} (dist=${v.distance} < ${minSpacing})`,
    });
  }

  return {
    errors,
    errorCount: errors.length,
    clean: errors.length === 0,
  };
}
