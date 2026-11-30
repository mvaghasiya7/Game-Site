import { describe, it, expect } from 'vitest';
import {
  validatePDKChallenge,
  PDK_VAULT_ITEMS,
  VAULT_SLOTS,
  CORRECT_SYNTHESIS_CONCEPT_ID
} from '../../activities/synthesis/validators/validatePDKChallenge.js';

describe('Synthesis Level 1: validatePDKChallenge', () => {
  it('identifies incomplete configuration when slots are empty', () => {
    const result = validatePDKChallenge({
      slotAssignments: {},
      conceptAnswer: '',
    });
    expect(result.passed).toBe(false);
    expect(result.score).toBe(0);
    expect(result.feedback).toContain('PDK Vault Incomplete: 0/6');
  });

  it('correctly validates a 100% correct matching and synthesis concept question', () => {
    const slotAssignments = {
      'slot-manufacturing-rules': 'item-drc',
      'slot-interconnect-tech': 'item-tech',
      'slot-transistor-models': 'item-spice',
      'slot-cell-blueprints': 'item-stdlib',
      'slot-timing-power-tables': 'item-liberty',
      'slot-physical-abstracts': 'item-lef',
    };

    const result = validatePDKChallenge({
      slotAssignments,
      conceptAnswer: CORRECT_SYNTHESIS_CONCEPT_ID,
    });

    expect(result.passed).toBe(true);
    expect(result.score).toBe(30);
    expect(result.stars).toBe(3);
    expect(result.breakdown[0].passed).toBe(true);
    expect(result.breakdown[1].passed).toBe(true);
    expect(result.feedback).toContain('Silicon Vault Unlocked');
  });

  it('penalizes incorrect slot assignments and wrong synthesis answer', () => {
    const slotAssignments = {
      'slot-manufacturing-rules': 'item-liberty', // wrong
      'slot-interconnect-tech': 'item-tech',       // correct
      'slot-transistor-models': 'item-spice',      // correct
      'slot-cell-blueprints': 'item-stdlib',       // correct
      'slot-timing-power-tables': 'item-drc',      // wrong
      'slot-physical-abstracts': 'item-lef',       // correct
    };

    const result = validatePDKChallenge({
      slotAssignments,
      conceptAnswer: 'opt-spice-models', // wrong
    });

    expect(result.passed).toBe(false);
    expect(result.score).toBe(16); // 4 items * 4 XP = 16 XP (< 22 XP passing threshold)
    expect(result.breakdown[0].passed).toBe(false);
    expect(result.breakdown[1].passed).toBe(false);
  });
});
