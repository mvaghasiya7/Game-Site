/**
 * gdsPlatformIntegration.test.js
 * ==============================
 * Pins the GDS kingdom to the host platform contracts:
 * - activity registry wiring for gds-1..gds-5
 * - Kingdom 8 studio launcher type
 * - validator results flowing through the shared progression engine (XP, stars,
 *   completion, artifact persistence) and the shared design artifact contract
 * - upstream stage artifact adapter without platform pipeline helpers
 */

import { describe, it, expect } from 'vitest';
import { ACTIVITY_REGISTRY, hasActivity } from '../../activities/activityRegistry.js';
import { KINGDOMS } from '../../data/kingdomsData.js';
import { getStudioForKingdom } from '../../data/studiosData.js';
import { DEFAULT_PLAYER } from '../../data/playerDefaults.js';
import {
  applyLevelCompletion,
  areAllKingdomLevelsCompleted,
  isStudioUnlocked,
  isKingdomUnlocked,
} from '../../logic/progressionEngine.js';
import { ARTIFACT_KINDS, validateDesignArtifact } from '../../logic/designArtifactContracts.js';
import {
  validateGDSIntro,
  CORRECT_GDS_CONTENTS_ID,
  CORRECT_OASIS_ID,
} from '../../activities/gds/validators/validateGDSIntro.js';
import {
  validateGDSFinalCapstone,
  CORRECT_FLOW_SUMMARY_ID,
} from '../../activities/gds/validators/validateGDSFinalCapstone.js';
import {
  adaptUpstreamStageArtifactsToGdsLayout,
  buildSolvedTapeoutCapstoneForVerification,
} from '../../engine/gds/gdsPresets.js';

const gdsKingdom = KINGDOMS.find((k) => k.id === 'gds');
const levelById = (id) => gdsKingdom.levels.find((l) => l.id === id);

describe('GDS kingdom platform integration', () => {
  it('registers a real activity for every Kingdom 8 level with matching XP budgets', () => {
    expect(gdsKingdom.levels.map((l) => l.id)).toEqual(['gds-1', 'gds-2', 'gds-3', 'gds-4', 'gds-5']);
    for (const level of gdsKingdom.levels) {
      expect(hasActivity(level.id)).toBe(true);
      const entry = ACTIVITY_REGISTRY[level.id];
      expect(entry.levelId).toBe(level.id);
      expect(entry.kingdomId).toBe('gds');
      expect(typeof entry.component).toBe('function');
      expect(typeof entry.validator).toBe('function');
      expect(entry.maxScore).toBe(level.xpReward);
      expect(entry.starThresholds[entry.starThresholds.length - 1]).toBe(level.xpReward);
    }
  });

  it('mounts the real GDS studio for Kingdom 8 and leaves the filler-cells terminal alone', () => {
    expect(getStudioForKingdom('gds').componentType).toBe('gds');
    expect(getStudioForKingdom('filler-cells').componentType).toBe('signoff');
  });

  it('awards gds-1 XP through the shared progression engine without exceeding the level reward', () => {
    const result = validateGDSIntro({
      transformedX1Um: 1.38,
      arefCount: 4,
      gdsContentsConcept: CORRECT_GDS_CONTENTS_ID,
      oasisConcept: CORRECT_OASIS_ID,
    });
    expect(result.passed).toBe(true);
    const level = levelById('gds-1');
    const next = applyLevelCompletion(DEFAULT_PLAYER, 'gds', level, Math.min(result.score, level.xpReward), result.artifacts || {});
    expect(next.levelProgress['gds-1'].completed).toBe(true);
    expect(next.levelProgress['gds-1'].xpEarned).toBe(level.xpReward);
    expect(next.totalXP - (DEFAULT_PLAYER.totalXP || 0)).toBe(level.xpReward);
  });

  it('persists the gds-5 mask stream artifact through the shared artifact contract', () => {
    const result = validateGDSFinalCapstone({
      layoutDb: buildSolvedTapeoutCapstoneForVerification(),
      exportedGdsVerified: true,
      flowSummaryConcept: CORRECT_FLOW_SUMMARY_ID,
    });
    expect(result.passed).toBe(true);
    expect(validateDesignArtifact(result.artifacts, ARTIFACT_KINDS.GDS_MASK_STREAM).isValid).toBe(true);

    const level = levelById('gds-5');
    const next = applyLevelCompletion(DEFAULT_PLAYER, 'gds', level, Math.min(result.score, level.xpReward), result.artifacts);
    const stored = next.levelProgress['gds-5'];
    expect(stored.completed).toBe(true);
    expect(stored.xpEarned).toBe(level.xpReward);
    expect(stored.artifacts.kind).toBe(ARTIFACT_KINDS.GDS_MASK_STREAM);
    expect(next.studentDesignArtifacts[ARTIFACT_KINDS.GDS_MASK_STREAM].sourceLevelId).toBe('gds-5');
    // Saved profiles are serialized to storage; the artifact must survive a JSON round trip.
    expect(JSON.parse(JSON.stringify(stored.artifacts))).toEqual(stored.artifacts);
  });

  it('does not award completion for a failing capstone submission', () => {
    const result = validateGDSFinalCapstone({
      layoutDb: null,
      exportedGdsVerified: false,
      flowSummaryConcept: CORRECT_FLOW_SUMMARY_ID,
    });
    expect(result.passed).toBe(false);
    expect(result.artifacts).toBeFalsy();
  });

  it('unlocks the Kingdom 8 studio only after the GDS levels are complete', () => {
    const prev = KINGDOMS.find((k) => k.order === gdsKingdom.order - 1);
    const levelProgress = {};
    for (const k of KINGDOMS.filter((kk) => kk.order < gdsKingdom.order)) {
      for (const l of k.levels) levelProgress[l.id] = { completed: true, xpEarned: l.xpReward, stars: 3 };
    }
    let player = { ...DEFAULT_PLAYER, levelProgress };
    expect(isKingdomUnlocked(player, prev.id)).toBe(true);
    expect(isKingdomUnlocked(player, 'gds')).toBe(true);
    expect(isStudioUnlocked(player, 'gds')).toBe(false);
    for (const l of gdsKingdom.levels) {
      player = applyLevelCompletion(player, 'gds', l, l.xpReward, {});
    }
    expect(areAllKingdomLevelsCompleted(player, 'gds')).toBe(true);
    expect(isStudioUnlocked(player, 'gds')).toBe(true);
  });

  it('adapts saved routing and placement artifacts into a labelled GDS preview', () => {
    const player = {
      levelProgress: {
        'rt-5': { artifacts: { measurements: {
          segments: [{ layer: 'M1', x1: 0, y1: 0, x2: 4, y2: 0 }, { layer: 'M2', x1: 4, y1: 0, x2: 4, y2: 3 }],
          vias: [{ x: 4, y: 0 }],
        } } },
        'pl-5': { artifacts: { measurements: { cells: [{ x: 1, y: 1, width: 2, height: 1 }] } } },
      },
    };
    const adapted = adaptUpstreamStageArtifactsToGdsLayout(player);
    expect(adapted.available).toBe(true);
    expect(adapted.db.metadata.upstreamSources).toEqual(['rt-5', 'pl-5']);
    const shapes = adapted.db.cells[adapted.db.topCell].shapes;
    expect(shapes.map((s) => s.layerKey).sort()).toEqual(['M1', 'M2', 'NWELL', 'VIA1']);
    expect(adaptUpstreamStageArtifactsToGdsLayout({ levelProgress: {} }).available).toBe(false);
  });
});
