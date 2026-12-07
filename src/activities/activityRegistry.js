/**
 * activityRegistry.js — Combined Three-Studio (RTL & Floorplanning)
 */
import React from 'react';

// Kingdom 1: RTL Understanding
import RTLBlockLevelChallenge from './rtl/RTLBlockLevelChallenge.jsx';
import RTLBasicUniversalGatesChallenge from './rtl/RTLBasicUniversalGatesChallenge.jsx';
import { validateBasicUniversalGates } from './rtl/validators/validateBasicUniversalGates.js';
import RTLMuxChallenge from './rtl/RTLMuxChallenge.jsx';
import { validateMuxChallenge } from './rtl/validators/validateMuxChallenge.js';
import RTLDFFChallenge from './rtl/RTLDFFChallenge.jsx';
import { validateDFFChallenge } from './rtl/validators/validateDFFChallenge.js';
import RTLCombSeqChallenge from './rtl/RTLCombSeqChallenge.jsx';
import { validateCombSeqChallenge } from './rtl/validators/validateCombSeqChallenge.js';
import RTLAccumulatorChallenge from './rtl/RTLAccumulatorChallenge.jsx';
import { validateAccumulatorChallenge } from './rtl/validators/validateAccumulatorChallenge.js';
import RTLFSMChallenge from './rtl/RTLFSMChallenge.jsx';
import { validateFSMChallenge } from './rtl/validators/validateFSMChallenge.js';

// Kingdom 2: Synthesis (The Silicon Foundry)
import SynthesisLevelChallenge from './synthesis/SynthesisLevelChallenge.jsx';
import PDKExplorationChallenge from './synthesis/PDKExplorationChallenge.jsx';
import { validatePDKChallenge } from './synthesis/validators/validatePDKChallenge.js';

// Kingdom 3: Floorplanning
import FPExpandedLessonChallenge from './floorplanning/expanded/FPExpandedLessonChallenge.jsx';
import { EXPANDED_LESSONS } from './floorplanning/expanded/fpExpandedCurriculumData.js';
import FPIntroChallenge from './floorplanning/FPIntroChallenge.jsx';
import { validateFPIntro } from './floorplanning/validators/validateFPIntro.js';
import FPGeometryChallenge from './floorplanning/FPGeometryChallenge.jsx';
import { validateFPGeometry } from './floorplanning/validators/validateFPGeometry.js';
import FPPinPlacementChallenge from './floorplanning/FPPinPlacementChallenge.jsx';
import { validateFPPinPlacement } from './floorplanning/validators/validateFPPinPlacement.js';
import FPMacroPlacementChallenge from './floorplanning/FPMacroPlacementChallenge.jsx';
import { validateFPMacroPlacement } from './floorplanning/validators/validateFPMacroPlacement.js';
import FPKingdomChallenge from './floorplanning/FPKingdomChallenge.jsx';
import { validateFPKingdom } from './floorplanning/validators/validateFPKingdom.js';

// Kingdom 5: Clock Tree Synthesis (CTS)
import CTSIntroChallenge from './cts/CTSIntroChallenge.jsx';
import { validateCTSIntro } from './cts/validators/validateCTSIntro.js';
import CTSSkewLatencyChallenge from './cts/CTSSkewLatencyChallenge.jsx';
import { validateCTSSkewLatency } from './cts/validators/validateCTSSkewLatency.js';
import CTSBufferInsertionChallenge from './cts/CTSBufferInsertionChallenge.jsx';
import { validateCTSBufferInsertion } from './cts/validators/validateCTSBufferInsertion.js';
import CTSTopologiesChallenge from './cts/CTSTopologiesChallenge.jsx';
import { validateCTSTopologies } from './cts/validators/validateCTSTopologies.js';
import CTSKingdomChallenge from './cts/CTSKingdomChallenge.jsx';
import { validateCTSKingdom } from './cts/validators/validateCTSKingdom.js';
import CTSExpandedLessonChallenge from './cts/expanded/CTSExpandedLessonChallenge.jsx';
import { validateCTSExpandedLesson } from './cts/validators/validateCTSExpandedLesson.js';
import { CTS_EXPANDED_CURRICULUM } from './cts/expanded/ctsCurriculumData.js';

// Kingdom 6: Routing
import RTIntroChallenge from './routing/RTIntroChallenge.jsx';
import { validateRTIntro } from './routing/validators/validateRTIntro.js';
import RTMetalLayersChallenge from './routing/RTMetalLayersChallenge.jsx';
import { validateRTMetalLayers } from './routing/validators/validateRTMetalLayers.js';
import RTViasContactsChallenge from './routing/RTViasContactsChallenge.jsx';
import { validateRTViasContacts } from './routing/validators/validateRTViasContacts.js';
import RTSignalIntegrityChallenge from './routing/RTSignalIntegrityChallenge.jsx';
import { validateRTSignalIntegrity } from './routing/validators/validateRTSignalIntegrity.js';
import RTKingdomChallenge from './routing/RTKingdomChallenge.jsx';
import { validateRTKingdom } from './routing/validators/validateRTKingdom.js';
import { RT_EXPANDED_CURRICULUM } from './routing/expanded/rtExpandedCurriculumData.js';

// Kingdom 8: GDS & Tape-Out
import GDSIntroChallenge from './gds/GDSIntroChallenge.jsx';
import { validateGDSIntro } from './gds/validators/validateGDSIntro.js';
import GDSSignoffChecksChallenge from './gds/GDSSignoffChecksChallenge.jsx';
import { validateGDSSignoffChecks } from './gds/validators/validateGDSSignoffChecks.js';
import GDSLayerStackChallenge from './gds/GDSLayerStackChallenge.jsx';
import { validateGDSLayerStack } from './gds/validators/validateGDSLayerStack.js';
import GDSTapeoutPrepChallenge from './gds/GDSTapeoutPrepChallenge.jsx';
import { validateGDSTapeoutPrep } from './gds/validators/validateGDSTapeoutPrep.js';
import GDSFinalCapstoneChallenge from './gds/GDSFinalCapstoneChallenge.jsx';
import { validateGDSFinalCapstone } from './gds/validators/validateGDSFinalCapstone.js';

export const ACTIVITY_REGISTRY = {
  // RTL Understanding — 14-Level Progressive Block Programming Learning Journey
  'rtl-1': {
    levelId: 'rtl-1',
    kingdomId: 'rtl-understanding',
    title: 'Meet the Logic Gates',
    component: RTLBlockLevelChallenge,
  },
  'rtl-2': {
    levelId: 'rtl-2',
    kingdomId: 'rtl-understanding',
    title: 'Build Your First Logic Circuit',
    component: RTLBlockLevelChallenge,
  },
  'rtl-3': {
    levelId: 'rtl-3',
    kingdomId: 'rtl-understanding',
    title: 'Boolean Logic to Circuit',
    component: RTLBlockLevelChallenge,
  },
  'rtl-4': {
    levelId: 'rtl-4',
    kingdomId: 'rtl-understanding',
    title: 'The NAND and NOR Factory',
    component: RTLBlockLevelChallenge,
  },
  'rtl-5': {
    levelId: 'rtl-5',
    kingdomId: 'rtl-understanding',
    title: 'Combinational Circuit Builder',
    component: RTLBlockLevelChallenge,
  },
  'rtl-6': {
    levelId: 'rtl-6',
    kingdomId: 'rtl-understanding',
    title: 'The Multiplexer Maze',
    component: RTLBlockLevelChallenge,
  },
  'rtl-7': {
    levelId: 'rtl-7',
    kingdomId: 'rtl-understanding',
    title: 'The Decoder Domain',
    component: RTLBlockLevelChallenge,
  },
  'rtl-8': {
    levelId: 'rtl-8',
    kingdomId: 'rtl-understanding',
    title: 'The Adder Workshop',
    component: RTLBlockLevelChallenge,
  },
  'rtl-9': {
    levelId: 'rtl-9',
    kingdomId: 'rtl-understanding',
    title: 'The Sequential Logic Gateway',
    component: RTLBlockLevelChallenge,
  },
  'rtl-10': {
    levelId: 'rtl-10',
    kingdomId: 'rtl-understanding',
    title: 'The Flip-Flop Lab',
    component: RTLBlockLevelChallenge,
  },
  'rtl-11': {
    levelId: 'rtl-11',
    kingdomId: 'rtl-understanding',
    title: 'Counter Construction',
    component: RTLBlockLevelChallenge,
  },
  'rtl-12': {
    levelId: 'rtl-12',
    kingdomId: 'rtl-understanding',
    title: 'The Finite State Machine Adventure',
    component: RTLBlockLevelChallenge,
  },
  'rtl-13': {
    levelId: 'rtl-13',
    kingdomId: 'rtl-understanding',
    title: 'RTL Thinking Challenge',
    component: RTLBlockLevelChallenge,
  },
  'rtl-14': {
    levelId: 'rtl-14',
    kingdomId: 'rtl-understanding',
    title: 'The RTL Architect',
    component: RTLBlockLevelChallenge,
  },

  // Kingdom 2: The Silicon Foundry (Synthesis — 14-Level PDK & File Ecosystem Curriculum)
  'syn-1': {
    levelId: 'syn-1',
    kingdomId: 'synthesis',
    title: 'Enter the Silicon Foundry — Synthesis & Its File Ecosystem',
    component: SynthesisLevelChallenge,
  },
  'syn-2': {
    levelId: 'syn-2',
    kingdomId: 'synthesis',
    title: 'What is a PDK? — Process Design Kits, Nodes & Folder Anatomy',
    component: SynthesisLevelChallenge,
  },
  'syn-3': {
    levelId: 'syn-3',
    kingdomId: 'synthesis',
    title: 'Design Input Files — Synthesizable RTL (.v / .sv) vs. Testbenches',
    component: SynthesisLevelChallenge,
  },
  'syn-4': {
    levelId: 'syn-4',
    kingdomId: 'synthesis',
    title: 'SPICE Models & PVT Corners — Transistor Physics (.sp/.mod) to .lib',
    component: SynthesisLevelChallenge,
  },
  'syn-5': {
    levelId: 'syn-5',
    kingdomId: 'synthesis',
    title: 'Standard-Cell Libraries & Views — Drive Strengths, Multi-Vt & 5-File Bundle',
    component: SynthesisLevelChallenge,
  },
  'syn-6': {
    levelId: 'syn-6',
    kingdomId: 'synthesis',
    title: 'Liberty Files (.lib & .db) — NLDM 2D Timing Tables & Power Models',
    component: SynthesisLevelChallenge,
  },
  'syn-7': {
    levelId: 'syn-7',
    kingdomId: 'synthesis',
    title: 'Physical Library Files (LEF) — Tech LEF vs. Cell LEF Abstracts',
    component: SynthesisLevelChallenge,
  },
  'syn-8': {
    levelId: 'syn-8',
    kingdomId: 'synthesis',
    title: 'Wire & Parasitic Files — WLM, .itf, .tlup, .captable & .spef',
    component: SynthesisLevelChallenge,
  },
  'syn-9': {
    levelId: 'syn-9',
    kingdomId: 'synthesis',
    title: 'Design Constraint Files (.sdc) — Clocks, I/O Delays & DRC Limits',
    component: SynthesisLevelChallenge,
  },
  'syn-10': {
    levelId: 'syn-10',
    kingdomId: 'synthesis',
    title: 'Power Intent Files (.upf / .cpf) — Domains, Isolation & Level Shifters',
    component: SynthesisLevelChallenge,
  },
  'syn-11': {
    levelId: 'syn-11',
    kingdomId: 'synthesis',
    title: 'Backend PDK & Signoff Files — .gds, .oas, .cdl, DRC/LVS & Layer Maps',
    component: SynthesisLevelChallenge,
  },
  'syn-12': {
    levelId: 'syn-12',
    kingdomId: 'synthesis',
    title: 'Synthesis Scripts (.tcl) & Flow — target_library, GTECH & Tech Mapping',
    component: SynthesisLevelChallenge,
  },
  'syn-13': {
    levelId: 'syn-13',
    kingdomId: 'synthesis',
    title: 'Synthesis Output Files & Reports — Gate .v, .sdf, .ddc & QoR Reports',
    component: SynthesisLevelChallenge,
  },
  'syn-14': {
    levelId: 'syn-14',
    kingdomId: 'synthesis',
    title: 'The Silicon Foundry Capstone — Complete File-to-Netlist Handoff',
    component: SynthesisLevelChallenge,
  },

  // Floorplanning Core (FP-1 to FP-5)
  'fp-1': {
    levelId: 'fp-1',
    kingdomId: 'floorplanning',
    title: 'Introduction to Floorplanning — Die, Core, and Power Grid',
    component: FPIntroChallenge,
    validator: validateFPIntro,
  },
  'fp-2': {
    levelId: 'fp-2',
    kingdomId: 'floorplanning',
    title: 'Core Utilization & Aspect Ratio Geometry',
    component: FPGeometryChallenge,
    validator: validateFPGeometry,
  },
  'fp-3': {
    levelId: 'fp-3',
    kingdomId: 'floorplanning',
    title: 'I/O Pin Placement & Ring Design',
    component: FPPinPlacementChallenge,
    validator: validateFPPinPlacement,
  },
  'fp-4': {
    levelId: 'fp-4',
    kingdomId: 'floorplanning',
    title: 'Macro Placement & Halo Clearances',
    component: FPMacroPlacementChallenge,
    validator: validateFPMacroPlacement,
  },
  'fp-5': {
    levelId: 'fp-5',
    kingdomId: 'floorplanning',
    title: 'Floorplanning Kingdom Capstone — Complete Floorplan Strategy',
    component: FPKingdomChallenge,
    validator: validateFPKingdom,
  },

  // Clock Tree Synthesis Core (CTS-1 to CTS-5)
  'cts-1': {
    levelId: 'cts-1',
    kingdomId: 'cts',
    title: 'What is Clock Tree Synthesis (CTS)?',
    component: CTSIntroChallenge,
    validator: validateCTSIntro,
  },
  'cts-2': {
    levelId: 'cts-2',
    kingdomId: 'cts',
    title: 'Clock Skew and Timing Latency',
    component: CTSSkewLatencyChallenge,
    validator: validateCTSSkewLatency,
  },
  'cts-3': {
    levelId: 'cts-3',
    kingdomId: 'cts',
    title: 'Buffer Insertion & Transition Slew Control',
    component: CTSBufferInsertionChallenge,
    validator: validateCTSBufferInsertion,
  },
  'cts-4': {
    levelId: 'cts-4',
    kingdomId: 'cts',
    title: 'Clock Tree Topologies (H-Tree, Spine, Mesh)',
    component: CTSTopologiesChallenge,
    validator: validateCTSTopologies,
  },
  'cts-5': {
    levelId: 'cts-5',
    kingdomId: 'cts',
    title: 'CTS Kingdom Capstone — Multi-Sink Balancing & ICG',
    component: CTSKingdomChallenge,
    validator: validateCTSKingdom,
  },

  // Routing Core (RT-1 to RT-5)
  'rt-1': {
    levelId: 'rt-1',
    kingdomId: 'routing',
    title: 'Introduction to Routing (Global & Detailed)',
    component: RTIntroChallenge,
    validator: validateRTIntro,
  },
  'rt-2': {
    levelId: 'rt-2',
    kingdomId: 'routing',
    title: 'Metal Layer Stacks & Preferred Directions',
    component: RTMetalLayersChallenge,
    validator: validateRTMetalLayers,
  },
  'rt-3': {
    levelId: 'rt-3',
    kingdomId: 'routing',
    title: 'Via & Contact Rules (Multi-Cut Overhang DRC)',
    component: RTViasContactsChallenge,
    validator: validateRTViasContacts,
  },
  'rt-4': {
    levelId: 'rt-4',
    kingdomId: 'routing',
    title: 'Signal Integrity & Crosstalk Noise Shielding',
    component: RTSignalIntegrityChallenge,
    validator: validateRTSignalIntegrity,
  },
  'rt-5': {
    levelId: 'rt-5',
    kingdomId: 'routing',
    title: 'Routing Kingdom Capstone — Multi-Layer LVS & Connectivity',
    component: RTKingdomChallenge,
    validator: validateRTKingdom,
  },

  // ─── Kingdom 8: GDS & Tape-Out ─────────────────────────────────────────────
  'gds-1': {
    levelId: 'gds-1',
    kingdomId: 'gds',
    title: 'What is GDSII?',
    component: GDSIntroChallenge,
    validator: validateGDSIntro,
    maxScore: 30,
    starThresholds: [10, 20, 30],
  },
  'gds-2': {
    levelId: 'gds-2',
    kingdomId: 'gds',
    title: 'Final Sign-Off Checks',
    component: GDSSignoffChecksChallenge,
    validator: validateGDSSignoffChecks,
    maxScore: 35,
    starThresholds: [12, 24, 35],
  },
  'gds-3': {
    levelId: 'gds-3',
    kingdomId: 'gds',
    title: 'Layer Stack in GDS',
    component: GDSLayerStackChallenge,
    validator: validateGDSLayerStack,
    maxScore: 40,
    starThresholds: [15, 28, 40],
  },
  'gds-4': {
    levelId: 'gds-4',
    kingdomId: 'gds',
    title: 'Tape-Out Preparation',
    component: GDSTapeoutPrepChallenge,
    validator: validateGDSTapeoutPrep,
    maxScore: 45,
    starThresholds: [18, 32, 45],
  },
  'gds-5': {
    levelId: 'gds-5',
    kingdomId: 'gds',
    title: 'GDS Kingdom Challenge',
    component: GDSFinalCapstoneChallenge,
    validator: validateGDSFinalCapstone,
    maxScore: 50,
    starThresholds: [20, 38, 50],
  },
};

// Register Floorplanning 3.0 Expanded Track (FP-6 through FP-36)
Object.entries(EXPANDED_LESSONS).forEach(([id, lesson]) => {
  ACTIVITY_REGISTRY[id] = {
    levelId: id,
    kingdomId: 'floorplanning',
    title: lesson.title + ' — ' + lesson.moduleTitle,
    component: FPExpandedLessonChallenge,
    validator: lesson.validate,
    maxScore: lesson.xpReward,
    starThresholds: lesson.starThresholds,
    isExpanded: true,
  };
});

// Register CTS 1.1 Expanded Track (CTS-6 through CTS-12)
Object.entries(CTS_EXPANDED_CURRICULUM).forEach(([id, lesson]) => {
  ACTIVITY_REGISTRY[id] = {
    levelId: id,
    kingdomId: 'cts',
    title: lesson.title,
    component: CTSExpandedLessonChallenge,
    validator: (submission) => validateCTSExpandedLesson({ ...submission, lessonId: id }),
    maxScore: lesson.xpReward,
    starThresholds: lesson.starThresholds,
    isExpanded: true,
  };
});

// Register Routing Expanded Track (RT-6 through RT-9)
Object.entries(RT_EXPANDED_CURRICULUM).forEach(([id, lesson]) => {
  ACTIVITY_REGISTRY[id] = {
    levelId: id,
    kingdomId: 'routing',
    title: lesson.title,
    component: lesson.component,
    validator: lesson.validator,
    maxScore: lesson.xpReward,
    starThresholds: lesson.starThresholds,
    isExpanded: true,
  };
});

export function hasActivity(levelId) {
  return Boolean(ACTIVITY_REGISTRY[levelId]);
}

export function getActivity(levelId) {
  return ACTIVITY_REGISTRY[levelId] || null;
}

export function getActivityConfig(levelId) {
  return ACTIVITY_REGISTRY[levelId] || null;
}
