import { describe, it, expect } from 'vitest';
import {
  computeCouplingCapacitance,
  computeCrosstalkGlitch,
  computeMitigatedCrosstalk,
  checkRoutingShorts,
  segmentToSegmentDistance,
  verifyConnectivity,
  solveMaze2D,
  computeWireResistance,
  computeWireCapacitance,
  computeElmoreWireDelay,
  computeElmoreDelayFromFf,
  computePathDelay,
  computeRouteMetrics,
  createCongestionGrid,
  addRoutingDemand,
  analyzeCongestion,
  runDRCChecks,
  METAL_LAYERS,
  VIA_RESISTANCE_OHM,
} from '../../engine/routingEngine.js';

describe('Routing Engine', () => {
  it('computes wire resistance and capacitance from layer specs with consistent units', () => {
    // M1 has rSheet = 0.18 Ohm/sq, width = 0.07 um. Length = 70 um -> 1000 squares -> R = 180 Ohm
    expect(computeWireResistance('M1', 70, 0.07)).toBe(180.0);
    // M3 has rSheet = 0.08 Ohm/sq, width = 0.14 um. Length = 140 um -> 1000 squares -> R = 80 Ohm
    expect(computeWireResistance('M3', 140, 0.14)).toBe(80.0);
    // Capacitance: M1 cUnit = 0.20 fF/um * 50 um = 10.0 fF
    expect(computeWireCapacitance('M1', 50)).toBe(10.0);

    // Rejects invalid negative inputs cleanly with NaN
    expect(Number.isNaN(computeWireResistance('M1', -10, 0.07))).toBe(true);
    expect(Number.isNaN(computeWireResistance('M1', 10, 0))).toBe(true);
    expect(Number.isNaN(computeWireCapacitance('M1', -5))).toBe(true);
  });

  it('computes distributed Elmore delay in ps accurately for pF and fF inputs', () => {
    // R = 100 Ohm, Cwire = 0.010 pF (10 fF), Cload = 0.005 pF (5 fF) -> 1.00 ps
    expect(computeElmoreWireDelay(100, 0.010, 0.005)).toBe(1.00);
    // R = 100 Ohm, Cwire = 20 fF, Cload = 5 fF -> 100 * (10 + 5) / 1000 = 1.500 ps
    expect(computeElmoreDelayFromFf(100, 20, 5)).toBe(1.500);

    // Full path delay with single vs double vias
    const singleViaPath = computePathDelay('M1', 70, ['VIA1', 'VIA1'], 5.0, false);
    const doubleViaPath = computePathDelay('M1', 70, ['VIA1', 'VIA1'], 5.0, true);
    expect(singleViaPath.viaR).toBe(10.0);
    expect(doubleViaPath.viaR).toBe(5.0);
    expect(doubleViaPath.delayPs).toBeLessThan(singleViaPath.delayPs);
  });

  it('aggregates multi-segment, multi-layer route metrics via computeRouteMetrics', () => {
    const segments = [
      { netId: 'NET_1', layer: 'M5', x1: 0, y1: 0, x2: 140, y2: 0 },
      { netId: 'NET_1', layer: 'M6', x1: 140, y1: 0, x2: 140, y2: 100 },
    ];
    const vias = [
      { netId: 'NET_1', x: 140, y: 0, fromLayer: 'M5', toLayer: 'M6', doubleVia: false },
    ];
    const res = computeRouteMetrics(segments, vias, { scaleUmPerUnit: 1, cLoadFf: 5.0, rDriverOhm: 0 });
    expect(res.totalWirelengthUm).toBe(240);
    expect(res.viaResistanceOhm).toBe(1.0); // VIA5 = 1.0 Ohm
    expect(res.viaCount).toBe(1);
    expect(res.elmoreDelayPs).toBeGreaterThan(0);
  });

  it('computes coupling capacitance, crosstalk glitch voltage, and dynamic mitigations', () => {
    // 100 um parallel run, 0.20 um edge spacing -> Cc = 0.04 * (100 / 0.20) = 20.0 fF
    const cc = computeCouplingCapacitance(100, 0.20, 0.04);
    expect(cc).toBe(20.0);

    // Zero spacing must NOT return 0 fF safe capacitance; wires touch (Infinity -> full Vdd glitch)
    const zeroGapCc = computeCouplingCapacitance(100, 0, 0.04);
    expect(zeroGapCc).toBe(Infinity);
    const zeroGapGlitch = computeCrosstalkGlitch(zeroGapCc, 60.0, 1.0);
    expect(zeroGapGlitch.noiseGlitchV).toBe(1.0);
    expect(zeroGapGlitch.isGlitchCritical).toBe(true);

    // Negative inputs yield NaN
    expect(Number.isNaN(computeCouplingCapacitance(100, -0.1, 0.04))).toBe(true);

    // Victim Cground = 60.0 fF, Vdd = 1.0V -> Glitch = 0.25 V (250 mV)
    const glitch = computeCrosstalkGlitch(20.0, 60.0, 1.0);
    expect(glitch.noiseGlitchV).toBe(0.250);
    expect(glitch.noiseGlitchMv).toBe(250);
    expect(glitch.isGlitchCritical).toBe(true);

    // Student parametric mitigation reacts directly to L, S, shieldEnabled
    const unmitigated = computeMitigatedCrosstalk({ parallelLengthUm: 100, spacingUm: 0.20, shieldEnabled: false });
    const widerSpaced = computeMitigatedCrosstalk({ parallelLengthUm: 100, spacingUm: 0.40, shieldEnabled: false });
    const shielded = computeMitigatedCrosstalk({ parallelLengthUm: 100, spacingUm: 0.20, shieldEnabled: true });
    expect(unmitigated.noiseGlitchMv).toBe(250);
    expect(widerSpaced.mitigatedCcFf).toBe(10.0);
    expect(shielded.mitigatedCcFf).toBeCloseTo(2.4, 2);
    expect(shielded.noiseGlitchMv).toBeLessThan(50);
  });

  it('detects electrical shorts, spacing violations, and avoids bounding-box diagonal false positives', () => {
    const segmentsWithShort = [
      { netId: 'NET_A', layer: 'M2', x1: 50, y1: 20, x2: 50, y2: 180 },
      { netId: 'NET_B', layer: 'M2', x1: 20, y1: 100, x2: 120, y2: 100 },
    ];
    expect(checkRoutingShorts(segmentsWithShort).hasShort).toBe(true);

    // Different layers do not short
    const segmentsDifferentLayers = [
      { netId: 'NET_A', layer: 'M2', x1: 50, y1: 20, x2: 50, y2: 180 },
      { netId: 'NET_B', layer: 'M3', x1: 20, y1: 100, x2: 120, y2: 100 },
    ];
    expect(checkRoutingShorts(segmentsDifferentLayers).hasShort).toBe(false);

    // Diagonal parallel segments with overlapping bounding boxes do not false-positive short
    const s1 = { netId: 'N1', layer: 'M1', x1: 0, y1: 0, x2: 10, y2: 10 };
    const s2 = { netId: 'N2', layer: 'M1', x1: 4, y1: 0, x2: 14, y2: 10 };
    expect(segmentToSegmentDistance(s1, s2)).toBeGreaterThan(2);
    expect(checkRoutingShorts([s1, s2], 0).hasShort).toBe(false);

    // Spacing violation check
    const parallel = [
      { netId: 'N1', layer: 'M1', x1: 10, y1: 20, x2: 100, y2: 20 },
      { netId: 'N2', layer: 'M1', x1: 10, y1: 25, x2: 100, y2: 25 },
    ];
    expect(checkRoutingShorts(parallel, 0).hasShort).toBe(false);
    expect(checkRoutingShorts(parallel, 6).hasShort).toBe(true);
  });

  it('distinguishes pin-to-pin graph connectivity (opens) from DRC shorts via verifyConnectivity', () => {
    const netlist = [
      { netId: 'NET_1', pins: [{ x: 0, y: 0, layer: 'M1' }, { x: 100, y: 0, layer: 'M1' }] },
      { netId: 'NET_2', pins: [{ x: 50, y: 20, layer: 'M1' }, { x: 50, y: 80, layer: 'M2' }] },
    ];

    // Case 1: Both pins of NET_1 touch isolated wire stubs, leaving a disconnected middle gap!
    // Must detect OPEN CIRCUIT even though shorts === 0.
    const openGapSegments = [
      { netId: 'NET_1', layer: 'M1', x1: 0, y1: 0, x2: 30, y2: 0 },
      { netId: 'NET_1', layer: 'M1', x1: 70, y1: 0, x2: 100, y2: 0 },
      { netId: 'NET_2', layer: 'M2', x1: 50, y1: 20, x2: 50, y2: 80 },
    ];
    // Notice NET_2 also lacks Via1 at (50, 20)
    const connOpen = verifyConnectivity(netlist, openGapSegments, []);
    expect(connOpen.allConnected).toBe(false);
    expect(connOpen.shortedNets).toHaveLength(0);
    expect(connOpen.openNets).toEqual(['NET_1', 'NET_2']);

    // Case 2: Bridge NET_1 and insert Via1 at (50, 20) for NET_2 -> Clean connected graph
    const completeSegments = [
      ...openGapSegments,
      { netId: 'NET_1', layer: 'M1', x1: 30, y1: 0, x2: 70, y2: 0 },
    ];
    const vias = [{ netId: 'NET_2', x: 50, y: 20, fromLayer: 'M1', toLayer: 'M2' }];
    const connPass = verifyConnectivity(netlist, completeSegments, vias);
    expect(connPass.allConnected).toBe(true);
    expect(connPass.openNets).toHaveLength(0);
    expect(connPass.shortedNets).toHaveLength(0);
  });

  it('solves 2D grid maze routing and validates out-of-bounds or blocked endpoints', () => {
    const start = { x: 0, y: 0 };
    const target = { x: 2, y: 2 };
    const obstacles = [{ x: 1, y: 0 }, { x: 1, y: 1 }];
    const res = solveMaze2D(start, target, obstacles, 5, 5);
    expect(res.success).toBe(true);
    expect(res.length).toBe(4);
    expect(res.path[0]).toEqual(start);
    expect(res.path[res.path.length - 1]).toEqual(target);

    // Out-of-bounds validation
    const oobStart = solveMaze2D({ x: -1, y: 0 }, target, [], 5, 5);
    expect(oobStart.success).toBe(false);
    expect(oobStart.error).toMatch(/out of bounds/i);

    const oobTarget = solveMaze2D(start, { x: 5, y: 2 }, [], 5, 5);
    expect(oobTarget.success).toBe(false);
    expect(oobTarget.error).toMatch(/out of bounds/i);

    // Blocked start/target validation
    const blockedTarget = solveMaze2D(start, { x: 1, y: 1 }, obstacles, 5, 5);
    expect(blockedTarget.success).toBe(false);
    expect(blockedTarget.error).toMatch(/blocked/i);

    const blockedStart = solveMaze2D({ x: 1, y: 0 }, target, obstacles, 5, 5);
    expect(blockedStart.success).toBe(false);
    expect(blockedStart.error).toMatch(/blocked/i);

    // Completely walled off target
    const walledTarget = solveMaze2D(
      { x: 0, y: 0 },
      { x: 4, y: 4 },
      [{ x: 3, y: 4 }, { x: 4, y: 3 }],
      5,
      5
    );
    expect(walledTarget.success).toBe(false);
  });

  it('computes GCell congestion demand/capacity overflow and runs comprehensive DRC checks', () => {
    const cg = createCongestionGrid(3, 3, 2);
    addRoutingDemand(cg, [{ x: 1, y: 1 }, { x: 2, y: 1 }], 1);
    addRoutingDemand(cg, [{ x: 1, y: 1 }, { x: 2, y: 1 }], 1);
    addRoutingDemand(cg, [{ x: 1, y: 1 }], 1); // cell (1,1) demand=3 > cap=2 => overflow=1
    const stats = analyzeCongestion(cg);
    expect(stats.totalOverflow).toBe(1);
    expect(stats.overflowCells[0]).toMatchObject({ x: 1, y: 1, overflow: 1 });

    // DRC checks catch diagonal, wrong preferred direction, and unknown layer
    const drcRes = runDRCChecks([
      { netId: 'N1', layer: 'M2', x1: 0, y1: 0, x2: 10, y2: 0 }, // Horizontal on V layer
      { netId: 'N2', layer: 'M1', x1: 0, y1: 0, x2: 5, y2: 5 },  // Diagonal
    ]);
    expect(drcRes.clean).toBe(false);
    expect(drcRes.errorCount).toBeGreaterThanOrEqual(2);
  });

  it('defines metal layer properties with alternating preferred routing directions', () => {
    expect(METAL_LAYERS.M1.direction).toBe('H');
    expect(METAL_LAYERS.M2.direction).toBe('V');
    expect(METAL_LAYERS.M3.direction).toBe('H');
    expect(METAL_LAYERS.M4.direction).toBe('V');
    expect(VIA_RESISTANCE_OHM.VIA1).toBe(5.0);
  });
});
