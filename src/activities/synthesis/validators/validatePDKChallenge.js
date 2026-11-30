/**
 * validatePDKChallenge.js
 * ========================
 * Pure deterministic validator for Level 1 (syn-1: "Enter the Foundry: Understanding PDKs").
 *
 * Evaluates:
 * 1. Matching of 6 PDK Vault items to their correct architectural purpose & EDA consumption role.
 * 2. Conceptual synthesis question distinguishing front-end synthesis inputs (.lib)
 *    from general PDK resources (DRC, SPICE, etc.).
 *
 * Scoring & Mastery Rules:
 * - Max XP: 30 (Star thresholds: [10, 20, 30])
 * - Vault Match Score: 4 XP per correct match (up to 24 XP)
 * - Conceptual Checkpoint: 6 XP
 * - Full Mastery: All 6 items correctly matched + conceptual question correct = 30 XP (3 Stars).
 */

import { createActivityResult } from '../../contracts/activityContract.js';

export const PDK_VAULT_ITEMS = [
  {
    id: 'item-drc',
    name: 'Process Design Rules',
    shortCode: 'DRC Ruledecks',
    format: 'ASCII / Proprietary (Runsets)',
    icon: '📐',
    category: 'Manufacturing Constraints',
    correctSlotId: 'slot-manufacturing-rules',
    purpose: 'Defines geometric minimum widths, spacing, and enclosure rules required by foundry lithography to avoid silicon defects.',
    synthesisRole: 'Not consumed by logic synthesis; enforced downstream by physical design and signoff DRC verification tools.',
    commonMisconception: 'Students often assume DRC rules are fed directly to the synthesis engine. In reality, synthesis works at the logic/timing abstraction level.',
  },
  {
    id: 'item-tech',
    name: 'Technology Information',
    shortCode: 'Tech LEF / Layer Stack',
    format: 'Tech LEF (.lef) / ICT / ITF',
    icon: '📑',
    category: 'Interconnect & Layer Definitions',
    correctSlotId: 'slot-interconnect-tech',
    purpose: 'Specifies metal layer properties, sheet resistances, dielectric constants, routing pitches, and preferred routing directions.',
    synthesisRole: 'Consumed by physical-aware (topographical) synthesis engines to estimate wire parasitics before actual routing.',
    commonMisconception: 'Tech LEF does not contain cell logic functions; it strictly describes the physical interconnect process capabilities.',
  },
  {
    id: 'item-spice',
    name: 'Device Models',
    shortCode: 'SPICE Compact Models',
    format: 'BSIM / FinFET (.mod / .sub)',
    icon: '🔬',
    category: 'Analog & Transistor Physics',
    correctSlotId: 'slot-transistor-models',
    purpose: 'Mathematical compact models describing microscopic I-V and C-V transistor physics across manufacturing process corners and temperatures.',
    synthesisRole: 'Consumed by standard-cell library characterization tools (to generate .lib tables); never fed directly into digital logic synthesis.',
    commonMisconception: 'A logic synthesis tool cannot simulate millions of gates using SPICE models because differential equation solvers are too computationally heavy.',
  },
  {
    id: 'item-stdlib',
    name: 'Standard-Cell Library',
    shortCode: 'Cell GDSII / Schematics',
    format: 'GDSII / OASIS / CDL / Verilog',
    icon: '🧱',
    category: 'Pre-Designed Cell Implementations',
    correctSlotId: 'slot-cell-blueprints',
    purpose: 'Pre-designed, silicon-proven building block gates (AND, OR, NAND, DFF, MUX) provided in layout and schematic forms.',
    synthesisRole: 'The target vocabulary that synthesis maps abstract RTL Boolean expressions onto.',
    commonMisconception: 'Standard cells are not part of the base wafer silicon; they are library implementations created on top of the foundry process.',
  },
  {
    id: 'item-liberty',
    name: 'Liberty Timing Files',
    shortCode: '.lib Timing & Power Tables',
    format: '.lib / .db (Liberty format)',
    icon: '⚡',
    category: 'Electrical & Timing Characterization',
    correctSlotId: 'slot-timing-power-tables',
    purpose: '2D/3D lookup tables documenting propagation delays, input pin capacitances, transition times, setup/hold limits, and leakage power across PVT corners.',
    synthesisRole: 'The PRIMARY file consumed by logic synthesis to calculate timing slack and choose optimal drive strength cells.',
    commonMisconception: 'Some think .lib files contain transistor layouts; they are strictly timing and power characterization databases without physical coordinates.',
  },
  {
    id: 'item-lef',
    name: 'LEF Physical Abstracts',
    shortCode: 'Cell LEF (.lef)',
    format: '.lef (Library Exchange Format)',
    icon: '📦',
    category: 'Physical Abstraction & Pin Geometries',
    correctSlotId: 'slot-physical-abstracts',
    purpose: 'Black-box boundary abstracts specifying outer cell height/width, pin coordinates, and metal blockage layers without revealing internal silicon.',
    synthesisRole: 'Used in physical synthesis and floorplanning for cell area calculation, pin accessibility, and placement legal checking.',
    commonMisconception: 'LEF abstracts do NOT contain timing tables; timing is kept separately in .lib files.',
  },
];

export const VAULT_SLOTS = [
  {
    id: 'slot-manufacturing-rules',
    title: 'Manufacturing & Photolithography Constraints',
    expectedItemId: 'item-drc',
    badge: 'Fabrication Rules',
    hint: 'Contains minimum spacing, enclosure, and width design rules to guarantee wafer manufacturability.',
  },
  {
    id: 'slot-interconnect-tech',
    title: 'Interconnect & Metal Stack Definitions',
    expectedItemId: 'item-tech',
    badge: 'Layer Stack',
    hint: 'Defines metal layers, sheet resistance, capacitance tables, and routing directions.',
  },
  {
    id: 'slot-transistor-models',
    title: 'Analog Physics & Transistor Models',
    expectedItemId: 'item-spice',
    badge: 'Transistor Physics',
    hint: 'BSIM / FinFET compact mathematical equations used to characterize cell libraries under SPICE simulation.',
  },
  {
    id: 'slot-cell-blueprints',
    title: 'Pre-Designed Logic Gate Blueprints',
    expectedItemId: 'item-stdlib',
    badge: 'Logic Library',
    hint: 'The pre-designed library of logic building blocks (NAND, NOR, Flip-Flops) that synthesis targets.',
  },
  {
    id: 'slot-timing-power-tables',
    title: 'Electrical Timing & Power Characterization',
    expectedItemId: 'item-liberty',
    badge: 'Primary Synthesis Input',
    hint: 'Lookup tables (.lib) used directly by the synthesis engine to evaluate gate delay and power.',
  },
  {
    id: 'slot-physical-abstracts',
    title: 'Physical Abstraction & Pin Geometries',
    expectedItemId: 'item-lef',
    badge: 'Placement & Routing',
    hint: 'Black-box boundaries and pin coordinates (.lef) without proprietary internal transistor layouts.',
  },
];

export const CORRECT_SYNTHESIS_CONCEPT_ID = 'opt-liberty-primary';

export const CONCEPT_QUESTION = {
  prompt: 'Which file in the PDK/library bundle is the primary file consumed directly by the digital logic synthesis compiler to evaluate gate delays, calculate timing slack, and optimize cell drive strengths?',
  options: [
    {
      id: 'opt-spice-models',
      label: 'Device SPICE Models (.mod)',
      explanation: 'Incorrect. SPICE models operate at the differential equation transistor level. Logic synthesis compilers require pre-characterized lookup tables (.lib) because running SPICE on millions of logic paths is computationally prohibitive.',
    },
    {
      id: 'opt-liberty-primary',
      label: 'Liberty Timing Files (.lib)',
      explanation: 'Correct! Synthesis compilers ingest .lib files to read non-linear delay models (NLDM/CCS), input pin capacitances, and power figures to optimize gate-level netlists.',
    },
    {
      id: 'opt-drc-runset',
      label: 'DRC Ruledecks (Runsets)',
      explanation: 'Incorrect. DRC ruledecks are consumed by physical verification engines at tapeout signoff, not by the front-end logic synthesis tool.',
    },
    {
      id: 'opt-all-files',
      label: 'All files are consumed equally by the synthesis compiler',
      explanation: 'Incorrect. A major misconception! Different EDA tools consume specific subsets of the PDK. Synthesis primarily reads Liberty (.lib) and Tech LEF, while P&R reads LEF/DEF, and signoff reads DRC decks and GDSII.',
    },
  ],
};

/**
 * Validates the Level 1 PDK Exploration submission.
 *
 * @param {Object} submission
 * @param {Object.<string, string>} submission.slotAssignments - Map of slotId -> itemId
 * @param {string} submission.conceptAnswer - Selected option ID
 * @returns {Object} ActivityResult_v1
 */
export function validatePDKChallenge(submission = {}) {
  const slotAssignments = submission.slotAssignments || {};
  const conceptAnswer = submission.conceptAnswer || '';

  // Evaluate each slot
  const slotEvaluations = VAULT_SLOTS.map((slot) => {
    const assignedItemId = slotAssignments[slot.id];
    const isAssigned = Boolean(assignedItemId);
    const assignedItem = PDK_VAULT_ITEMS.find((it) => it.id === assignedItemId);
    const isCorrect = isAssigned && assignedItemId === slot.expectedItemId;

    let explanation = '';
    if (!isAssigned) {
      explanation = `Empty slot: ${slot.title} has not been matched yet.`;
    } else if (isCorrect) {
      explanation = `Correct! ${assignedItem.name} (${assignedItem.shortCode}) belongs here: ${assignedItem.purpose}`;
    } else {
      explanation = `Incorrect match: ${assignedItem.name} does not belong in "${slot.title}". Hint: ${slot.hint}`;
    }

    return {
      slotId: slot.id,
      slotTitle: slot.title,
      assignedItemId,
      expectedItemId: slot.expectedItemId,
      isCorrect,
      explanation,
    };
  });

  const correctMatchesCount = slotEvaluations.filter((s) => s.isCorrect).length;
  const allMatchesCorrect = correctMatchesCount === VAULT_SLOTS.length;
  const isConceptCorrect = conceptAnswer === CORRECT_SYNTHESIS_CONCEPT_ID;

  // Granular score calculation:
  // 6 matches * 4 XP = 24 XP
  // 1 concept question * 6 XP = 6 XP
  // Total = 30 XP
  const matchScore = correctMatchesCount * 4;
  const conceptScore = isConceptCorrect ? 6 : 0;
  const totalScore = matchScore + conceptScore;

  // Stars: threshold [10, 20, 30]
  let stars = 0;
  if (totalScore >= 30) stars = 3;
  else if (totalScore >= 20) stars = 2;
  else if (totalScore >= 10) stars = 1;

  const passed = allMatchesCorrect && isConceptCorrect;

  const breakdown = [
    {
      label: 'PDK Vault Classification (6 items)',
      passed: allMatchesCorrect,
      explanation: allMatchesCorrect
        ? 'All 6 PDK vault components correctly matched to their functional domains and EDA tool roles.'
        : `${correctMatchesCount} of 6 PDK vault items correctly matched. Review slot feedback below.`,
    },
    {
      label: 'Synthesis File Flow Mastery',
      passed: isConceptCorrect,
      explanation: isConceptCorrect
        ? 'Mastered the synthesis input pipeline: Liberty (.lib) files provide the timing and power characterization tables needed for logic optimization.'
        : 'Review which specific file format from the PDK provides lookup tables for gate delays in synthesis.',
    },
  ];

  let feedback = '';
  if (passed) {
    feedback = 'Outstanding! You have mastered the architecture of a semiconductor PDK and understand how synthesis consumes Liberty timing files to bridge physics with logic.';
  } else if (!allMatchesCorrect) {
    feedback = `PDK Vault Incomplete: ${correctMatchesCount}/6 items correctly slotted. Drag each technology artifact to its corresponding purpose slot.`;
  } else {
    feedback = 'All PDK files correctly classified! Answer the conceptual checkpoint question correctly to complete your foundry clearance.';
  }

  return createActivityResult({
    levelId: 'syn-1',
    passed,
    score: totalScore,
    stars,
    feedback,
    breakdown,
    stateSnapshot: {
      slotAssignments,
      conceptAnswer,
      correctMatchesCount,
    },
  });
}

