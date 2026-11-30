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

  // Kingdom 2: The Silicon Foundry (Synthesis — 14-Level Comprehensive Curriculum)
  'syn-1': {
    levelId: 'syn-1',
    kingdomId: 'synthesis',
    title: 'Enter the Silicon Foundry — ASIC Synthesis Flow & Tool Architecture',
    component: SynthesisLevelChallenge,
  },
  'syn-2': {
    levelId: 'syn-2',
    kingdomId: 'synthesis',
    title: 'The PDK Vault — Process Design Kits & Foundry Geometry Nodes',
    component: SynthesisLevelChallenge,
  },
  'syn-3': {
    levelId: 'syn-3',
    kingdomId: 'synthesis',
    title: 'Standard-Cell Architecture — Silicon Gates & Drive Strength Scaling',
    component: SynthesisLevelChallenge,
  },
  'syn-4': {
    levelId: 'syn-4',
    kingdomId: 'synthesis',
    title: 'Liberty Characterization (.lib) — NLDM Timing Tables, Slew & Capacitance',
    component: SynthesisLevelChallenge,
  },
  'syn-5': {
    levelId: 'syn-5',
    kingdomId: 'synthesis',
    title: 'Physical Library Models (LEF) — Cell Abstracts, Pins & Obstructions',
    component: SynthesisLevelChallenge,
  },
  'syn-6': {
    levelId: 'syn-6',
    kingdomId: 'synthesis',
    title: 'Synopsys Design Constraints (SDC) — Clocks, Uncertainty & Jitter',
    component: SynthesisLevelChallenge,
  },
  'syn-7': {
    levelId: 'syn-7',
    kingdomId: 'synthesis',
    title: 'I/O & Environmental Constraints — Input/Output Delays & Driving Cells',
    component: SynthesisLevelChallenge,
  },
  'syn-8': {
    levelId: 'syn-8',
    kingdomId: 'synthesis',
    title: 'RTL Translation & Elaboration — AST Parsing & Generic GTECH Netlists',
    component: SynthesisLevelChallenge,
  },
  'syn-9': {
    levelId: 'syn-9',
    kingdomId: 'synthesis',
    title: 'Boolean Logic Optimization — Minimization, Factoring & Constant Folding',
    component: SynthesisLevelChallenge,
  },
  'syn-10': {
    levelId: 'syn-10',
    kingdomId: 'synthesis',
    title: 'Sequential Synthesis & The Latch Hazard — Clock Edges & Latch Prevention',
    component: SynthesisLevelChallenge,
  },
  'syn-11': {
    levelId: 'syn-11',
    kingdomId: 'synthesis',
    title: 'Technology Mapping & AOI/OAI Cells — Pattern Matching & Tree Covering',
    component: SynthesisLevelChallenge,
  },
  'syn-12': {
    levelId: 'syn-12',
    kingdomId: 'synthesis',
    title: 'The PPA Balancing Act — Gate Sizing, Power Budgets & Multi-Vt Cells',
    component: SynthesisLevelChallenge,
  },
  'syn-13': {
    levelId: 'syn-13',
    kingdomId: 'synthesis',
    title: 'Static Timing Analysis (STA) in Synthesis — Setup Slack & Critical Paths',
    component: SynthesisLevelChallenge,
  },
  'syn-14': {
    levelId: 'syn-14',
    kingdomId: 'synthesis',
    title: 'The Silicon Architect Capstone — Scan Chains, QoR Reports & Netlist Handoff',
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

export function hasActivity(levelId) {
  return Boolean(ACTIVITY_REGISTRY[levelId]);
}

export function getActivity(levelId) {
  return ACTIVITY_REGISTRY[levelId] || null;
}

export function getActivityConfig(levelId) {
  return ACTIVITY_REGISTRY[levelId] || null;
}
