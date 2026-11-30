/**
 * rtExpandedCurriculumData.js
 * ===========================
 * Deepened Routing Kingdom Curriculum Modules (RT-6 through RT-9).
 * Reuses existing routingEngine algorithms and UI styling patterns while
 * keeping the canonical 5 core Routing levels (rt-1..rt-5) intact for saved student progress.
 */

import RTCongestionChallenge from './RTCongestionChallenge.jsx';
import RTMazeRoutingChallenge from './RTMazeRoutingChallenge.jsx';
import RTDetailedRoutingChallenge from './RTDetailedRoutingChallenge.jsx';
import RTTimingDrivenChallenge from './RTTimingDrivenChallenge.jsx';

import { validateRTCongestion } from '../validators/validateRTCongestion.js';
import { validateRTMazeRouting } from '../validators/validateRTMazeRouting.js';
import { validateRTDetailedRouting } from '../validators/validateRTDetailedRouting.js';
import { validateRTTimingDriven } from '../validators/validateRTTimingDriven.js';

export const RT_EXPANDED_CURRICULUM = {
  'rt-6': {
    id: 'rt-6',
    order: 6,
    title: 'Global Routing Congestion & Overflow',
    subtitle: 'Analyze GCell demand, track capacity, utilization hotspots, and overflow mitigation.',
    description:
      'Explore how global routers divide the chip into GCells, detect capacity overflow, and detour non-critical nets around macro bottlenecks.',
    xpReward: 45,
    starThresholds: [18, 32, 45],
    duration: '~12 min',
    component: RTCongestionChallenge,
    validate: validateRTCongestion,
  },
  'rt-7': {
    id: 'rt-7',
    order: 7,
    title: 'Maze Routing & Obstacle Avoidance',
    subtitle: 'Wavefront shortest-path BFS (Lee algorithm) and endpoint boundary validation.',
    description:
      'Route interconnects cleanly around macro blockages using Breadth-First Search wavefront expansion and verify invalid/blocked endpoint handling.',
    xpReward: 50,
    starThresholds: [20, 38, 50],
    duration: '~15 min',
    component: RTMazeRoutingChallenge,
    validate: validateRTMazeRouting,
  },
  'rt-8': {
    id: 'rt-8',
    order: 8,
    title: 'Detailed Routing, Multilayer Vias & DRC',
    subtitle: 'Track assignment, Via1 transitions, opens, shorts, preferred directions, and spacing checks.',
    description:
      'Resolve real multi-net crossing shorts, inter-layer Via1 open circuits, preferred H/V track rules, and minimum spacing violations.',
    xpReward: 50,
    starThresholds: [20, 38, 50],
    duration: '~15 min',
    component: RTDetailedRoutingChallenge,
    validate: validateRTDetailedRouting,
  },
  'rt-9': {
    id: 'rt-9',
    order: 9,
    title: 'Timing-Driven Routing & Elmore RC Closure',
    subtitle: 'Wire resistance, via chains, layer promotion, and practical path delay optimization.',
    description:
      'Optimize critical-path interconnect delay via upper-layer copper promotion (M5/M6), direct shortest routing, and double-cut via insertion.',
    xpReward: 55,
    starThresholds: [22, 40, 55],
    duration: '~15 min',
    component: RTTimingDrivenChallenge,
    validate: validateRTTimingDriven,
  },
};

export const RT_EXPANDED_IDS = ['rt-6', 'rt-7', 'rt-8', 'rt-9'];
