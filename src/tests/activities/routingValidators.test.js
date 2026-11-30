import { describe, it, expect } from 'vitest';
import {
  validateRTIntro,
  CORRECT_ROUTING_PHASES_ID,
} from '../../activities/routing/validators/validateRTIntro.js';
import {
  validateRTMetalLayers,
  CORRECT_M2_DIR_ID,
  CORRECT_ALTERNATE_ID,
  CORRECT_GLOBAL_LAYER_ID,
} from '../../activities/routing/validators/validateRTMetalLayers.js';
import {
  validateRTViasContacts,
  CORRECT_VIA_ENCLOSURE_ID,
  CORRECT_REDUNDANT_VIA_ID,
} from '../../activities/routing/validators/validateRTViasContacts.js';
import {
  validateRTSignalIntegrity,
  CORRECT_CROSSTALK_MITIGATION_ID,
} from '../../activities/routing/validators/validateRTSignalIntegrity.js';
import {
  validateRTKingdom,
  CORRECT_LVS_CONCEPT_ID,
} from '../../activities/routing/validators/validateRTKingdom.js';
import {
  validateRTCongestion,
  CORRECT_OVERFLOW_CAUSE_ID,
} from '../../activities/routing/validators/validateRTCongestion.js';
import {
  validateRTMazeRouting,
  CORRECT_LEE_GUARANTEE_ID,
  RT7_START,
  RT7_TARGET,
  RT7_OBSTACLES,
  RT7_WIDTH,
  RT7_HEIGHT,
} from '../../activities/routing/validators/validateRTMazeRouting.js';
import {
  validateRTDetailedRouting,
  CORRECT_VIA_OPEN_FIX_ID,
} from '../../activities/routing/validators/validateRTDetailedRouting.js';
import {
  validateRTTimingDriven,
  CORRECT_TIMING_ROUTING_ID,
} from '../../activities/routing/validators/validateRTTimingDriven.js';
import { solveMaze2D } from '../../engine/routingEngine.js';
import { getStudentDesignForSanityCheck } from '../../logic/studentDesignContext.js';
import { isLevelUnlocked } from '../../logic/progressionEngine.js';
import { KINGDOMS } from '../../data/kingdomsData.js';

describe('Kingdom 6: Routing Validators & Integrity Regressions', () => {
  describe('rt-1: validateRTIntro', () => {
    it('rejects empty submission', () => {
      const res = validateRTIntro(null);
      expect(res.passed).toBe(false);
      expect(res.score).toBe(0);
    });

    it('validates global/detailed routing phases and 180 um Manhattan distance', () => {
      const res = validateRTIntro({
        routingPhasesConcept: CORRECT_ROUTING_PHASES_ID,
        manhattanDistanceAns: 180,
      });
      expect(res.passed).toBe(true);
      expect(res.score).toBe(30);
      expect(res.stars).toBe(3);
    });
  });

  describe('rt-2: validateRTMetalLayers', () => {
    it('validates M2 vertical direction, alternating preferred layers, and top thick metals', () => {
      const res = validateRTMetalLayers({
        m2Direction: CORRECT_M2_DIR_ID,
        alternateConcept: CORRECT_ALTERNATE_ID,
        globalLayerChoice: CORRECT_GLOBAL_LAYER_ID,
      });
      expect(res.passed).toBe(true);
      expect(res.score).toBe(35);
      expect(res.stars).toBe(3);
    });

    it('rejects wrong preferred direction or layer choice', () => {
      const res = validateRTMetalLayers({
        m2Direction: 'opt-m2-horizontal',
        alternateConcept: 'opt-aesthetic',
        globalLayerChoice: 'opt-bottom-m1',
      });
      expect(res.passed).toBe(false);
    });
  });

  describe('rt-3: validateRTViasContacts (no fabricated enclosure certification)', () => {
    it('validates single (20 Ohm) and double (10 Ohm) via resistance with computed geometry', () => {
      const res = validateRTViasContacts({
        singleViaResistanceAns: 20,
        doubleViaResistanceAns: 10,
        viaEnclosureNm: 18,
        enclosureConcept: CORRECT_VIA_ENCLOSURE_ID,
        redundantViaConcept: CORRECT_REDUNDANT_VIA_ID,
      });
      expect(res.passed).toBe(true);
      expect(res.score).toBe(40);
      expect(res.stars).toBe(3);
      expect(res.artifacts.measurements.viaEnclosureUm).toBeCloseTo(0.018, 4);
      expect(res.artifacts.measurements.drcViolations).toBe(0);
    });

    it('rejects via enclosure < 10 nm DRC rule when geometry is provided', () => {
      const res = validateRTViasContacts({
        singleViaResistanceAns: 20,
        doubleViaResistanceAns: 10,
        viaEnclosureNm: 5,
        enclosureConcept: CORRECT_VIA_ENCLOSURE_ID,
        redundantViaConcept: CORRECT_REDUNDANT_VIA_ID,
      });
      expect(res.passed).toBe(false);
      expect(res.enclosureDrcClean).toBe(false);
      expect(res.artifacts.measurements.drcViolations).toBe(1);
    });

    it('does NOT generate viaEnclosureUm solely from multiple-choice answers (refuses rt-design certification)', () => {
      const quizOnly = validateRTViasContacts({
        singleViaResistanceAns: 20,
        doubleViaResistanceAns: 10,
        enclosureConcept: CORRECT_VIA_ENCLOSURE_ID,
        redundantViaConcept: CORRECT_REDUNDANT_VIA_ID,
      });
      expect(quizOnly.passed).toBe(true);
      expect(quizOnly.artifacts.measurements.viaEnclosureUm).toBeUndefined();
      expect(quizOnly.artifacts.measurements.enclosureComputedFromGeometry).toBe(false);

      const player = {
        levelProgress: {
          'rt-3': { completed: true, artifacts: quizOnly.artifacts },
        },
      };
      const audit = getStudentDesignForSanityCheck(player, 'rt-design');
      expect(audit.canCertify).toBe(false);
    });
  });

  describe('rt-4: validateRTSignalIntegrity (dynamic calculation, no hardcoded timing slack)', () => {
    it('computes crosstalk mitigation directly from student controls and omits fake timingSlackNs', () => {
      const shielded = validateRTSignalIntegrity({
        couplingCapAns: 20.0,
        glitchVoltageAns: 0.25,
        parallelLengthUm: 100,
        wireSpacingUm: 0.20,
        shieldEnabled: true,
        mitigationConcept: CORRECT_CROSSTALK_MITIGATION_ID,
      });
      expect(shielded.passed).toBe(true);
      expect(shielded.score).toBe(45);
      expect(shielded.artifacts.measurements.timingSlackNs).toBeUndefined();
      expect(shielded.artifacts.measurements.wnsPs).toBeUndefined();
      // Actual engine calc: 0.12 * 20 = 2.4 fF -> 2.4 / 62.4 * 1000 = 38.5 mV (NOT hardcoded 25.0 mV!)
      expect(shielded.artifacts.measurements.glitchVoltageMv).toBeCloseTo(38.5, 1);

      const player = {
        levelProgress: {
          'rt-4': { completed: true, artifacts: shielded.artifacts },
        },
      };
      const audit = getStudentDesignForSanityCheck(player, 'rt-constraints');
      expect(audit.canCertify).toBe(true);
    });

    it('rejects unmitigated workbench parameters (> 50 mV) and blocks quiz-only certification', () => {
      const unmitigated = validateRTSignalIntegrity({
        couplingCapAns: 20.0,
        glitchVoltageAns: 0.25,
        parallelLengthUm: 100,
        wireSpacingUm: 0.20,
        shieldEnabled: false,
        mitigationConcept: CORRECT_CROSSTALK_MITIGATION_ID,
      });
      expect(unmitigated.passed).toBe(false);
      expect(unmitigated.artifacts.measurements.glitchVoltageMv).toBe(250);

      // Quiz-only (no workbench controls) does NOT fabricate glitchVoltageMv = 25.0
      const quizOnly = validateRTSignalIntegrity({
        couplingCapAns: 20.0,
        glitchVoltageAns: 0.25,
        mitigationConcept: CORRECT_CROSSTALK_MITIGATION_ID,
      });
      expect(quizOnly.artifacts.measurements.glitchVoltageMv).toBeUndefined();
      const player = {
        levelProgress: {
          'rt-4': { completed: true, artifacts: quizOnly.artifacts },
        },
      };
      expect(getStudentDesignForSanityCheck(player, 'rt-constraints').canCertify).toBe(false);
    });
  });

  describe('rt-5: validateRTKingdom (distinguishes opens from shorts & LVS scope)', () => {
    it('passes orthogonal M1/M2 routing with connected Net 1 bridge and valid LVS concept', () => {
      const res = validateRTKingdom({
        net1Layer: 'M1',
        net2Layer: 'M2',
        net1BridgeConnected: true,
        lvsConcept: CORRECT_LVS_CONCEPT_ID,
      });
      expect(res.passed).toBe(true);
      expect(res.score).toBe(50);
      expect(res.noShorts).toBe(true);
      expect(res.noOpens).toBe(true);
      expect(res.lvsMatch).toBe(true);
    });

    it('does NOT infer LVS match from 0 shorts when NET_1 has an open circuit', () => {
      const res = validateRTKingdom({
        net1Layer: 'M1',
        net2Layer: 'M2',
        net1BridgeConnected: false,
        lvsConcept: CORRECT_LVS_CONCEPT_ID,
      });
      expect(res.noShorts).toBe(true);
      expect(res.noOpens).toBe(false);
      expect(res.lvsMatch).toBe(false);
      expect(res.passed).toBe(false);
      expect(res.artifacts.measurements.opens).toBe(1);
    });

    it('fails with DRC short when both intersecting nets share M1 and rejects invalid layers', () => {
      const resShort = validateRTKingdom({
        net1Layer: 'M1',
        net2Layer: 'M1',
        lvsConcept: CORRECT_LVS_CONCEPT_ID,
      });
      expect(resShort.passed).toBe(false);
      expect(resShort.noShorts).toBe(false);

      const resBadLayer = validateRTKingdom({
        net1Layer: 'M99',
        net2Layer: 'M2',
        lvsConcept: CORRECT_LVS_CONCEPT_ID,
      });
      expect(resBadLayer.passed).toBe(false);
    });
  });

  describe('rt-6..rt-9: Deeper Routing Laboratories & Sequential Progression', () => {
    it('rt-6: validates global routing congestion resolution and utilization math', () => {
      const overflowRes = validateRTCongestion({
        netBRoute: 'center',
        netCRoute: 'center',
        utilizationAns: 125,
        overflowConcept: CORRECT_OVERFLOW_CAUSE_ID,
      });
      expect(overflowRes.passed).toBe(false);
      expect(overflowRes.overflowClean).toBe(false);

      const cleanRes = validateRTCongestion({
        netBRoute: 'top',
        netCRoute: 'bottom',
        utilizationAns: 125,
        overflowConcept: CORRECT_OVERFLOW_CAUSE_ID,
      });
      expect(cleanRes.passed).toBe(true);
      expect(cleanRes.score).toBe(45);
      expect(cleanRes.summary.totalOverflow).toBe(0);
    });

    it('rt-7: validates obstacle-free shortest maze route vs invalid blocked routes', () => {
      const optimal = solveMaze2D(RT7_START, RT7_TARGET, RT7_OBSTACLES, RT7_WIDTH, RT7_HEIGHT);
      const validRes = validateRTMazeRouting({
        studentPath: optimal.path,
        shortestLengthAns: optimal.length,
        leeConcept: CORRECT_LEE_GUARANTEE_ID,
      });
      expect(validRes.passed).toBe(true);
      expect(validRes.score).toBe(50);

      // Route colliding with obstacle must fail
      const blockedPathRes = validateRTMazeRouting({
        studentPath: [
          { x: 1, y: 2 }, { x: 2, y: 2 }, { x: 3, y: 2 }, { x: 4, y: 2 }, { x: 5, y: 2 }, { x: 6, y: 2 },
        ],
        shortestLengthAns: optimal.length,
        leeConcept: CORRECT_LEE_GUARANTEE_ID,
      });
      expect(blockedPathRes.passed).toBe(false);
      expect(blockedPathRes.pathValid).toBe(false);
    });

    it('rt-8: catches shorts, spacing, direction, and missing via opens before accepting clean solution', () => {
      const broken = validateRTDetailedRouting({
        netALayer: 'M1',
        netBLayer: 'M1',
        netCY: 2.5,
        hasViaB1: false,
        detailedConcept: CORRECT_VIA_OPEN_FIX_ID,
      });
      expect(broken.passed).toBe(false);
      expect(broken.drcClean).toBe(false);
      expect(broken.connClean).toBe(false);

      // Short against B1 M1 pin pad at y=1 must also fail
      const pinShort = validateRTDetailedRouting({
        netALayer: 'M1',
        netBLayer: 'M2',
        netCY: 1,
        hasViaB1: true,
        detailedConcept: CORRECT_VIA_OPEN_FIX_ID,
      });
      expect(pinShort.passed).toBe(false);

      const clean = validateRTDetailedRouting({
        netALayer: 'M1',
        netBLayer: 'M2',
        netCY: 4,
        hasViaB1: true,
        detailedConcept: CORRECT_VIA_OPEN_FIX_ID,
      });
      expect(clean.passed).toBe(true);
      expect(clean.score).toBe(50);
    });

    it('rt-9: validates timing-driven layer promotion, double vias, and Elmore RC math', () => {
      const slow = validateRTTimingDriven({
        layerPair: 'M1-M2',
        routeTopology: 'detour',
        doubleVia: false,
        elmoreCalcAns: 1.5,
        timingConcept: CORRECT_TIMING_ROUTING_ID,
      });
      expect(slow.passed).toBe(false);
      expect(slow.timingMet).toBe(false);

      const fast = validateRTTimingDriven({
        layerPair: 'M5-M6',
        routeTopology: 'direct',
        doubleVia: true,
        elmoreCalcAns: 1.5,
        timingConcept: CORRECT_TIMING_ROUTING_ID,
      });
      expect(fast.passed).toBe(true);
      expect(fast.score).toBe(55);
      expect(fast.stars).toBe(3);
    });

    it('unlocks rt-6 through rt-9 sequentially after rt-5 without altering core kingdom XP gates', () => {
      const rtKingdom = KINGDOMS.find((k) => k.id === 'routing');
      expect(rtKingdom.levels).toHaveLength(5);
      expect(rtKingdom.pointsToUnlockNext).toBe(140);

      const player = {
        totalXP: 2000,
        kingdomProgress: {
          'filler-cells': { unlocked: true },
          'routing': { unlocked: true },
        },
        levelProgress: {
          'cts-1': { completed: true }, 'cts-2': { completed: true }, 'cts-3': { completed: true },
          'cts-4': { completed: true }, 'cts-5': { completed: true, xpEarned: 150 },
          'rt-1': { completed: true, xpEarned: 30 },
          'rt-2': { completed: true, xpEarned: 35 },
          'rt-3': { completed: true, xpEarned: 40 },
          'rt-4': { completed: true, xpEarned: 45 },
        },
      };

      expect(isLevelUnlocked(player, rtKingdom, { id: 'rt-6' })).toBe(false);
      player.levelProgress['rt-5'] = { completed: true, xpEarned: 50 };
      expect(isLevelUnlocked(player, rtKingdom, { id: 'rt-6' })).toBe(true);
      expect(isLevelUnlocked(player, rtKingdom, { id: 'rt-7' })).toBe(false);
      player.levelProgress['rt-6'] = { completed: true, xpEarned: 45 };
      expect(isLevelUnlocked(player, rtKingdom, { id: 'rt-7' })).toBe(true);
      expect(isLevelUnlocked(player, rtKingdom, { id: 'rt-8' })).toBe(false);
      player.levelProgress['rt-7'] = { completed: true, xpEarned: 50 };
      expect(isLevelUnlocked(player, rtKingdom, { id: 'rt-8' })).toBe(true);
      expect(isLevelUnlocked(player, rtKingdom, { id: 'rt-9' })).toBe(false);
      player.levelProgress['rt-8'] = { completed: true, xpEarned: 50 };
      expect(isLevelUnlocked(player, rtKingdom, { id: 'rt-9' })).toBe(true);
    });
  });
});
