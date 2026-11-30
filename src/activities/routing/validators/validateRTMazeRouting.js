/**
 * validateRTMazeRouting.js
 * ========================
 * Validator for RT-7: Maze Routing, Obstacles & Shortest-Path Algorithms.
 */

import { solveMaze2D } from '../../../engine/routingEngine.js';

export const CORRECT_LEE_GUARANTEE_ID = 'opt-lee-bfs-shortest';

export const RT7_WIDTH = 8;
export const RT7_HEIGHT = 6;
export const RT7_START = { x: 1, y: 2 };
export const RT7_TARGET = { x: 6, y: 2 };
export const RT7_OBSTACLES = [
  { x: 3, y: 1 },
  { x: 3, y: 2 },
  { x: 3, y: 3 },
  { x: 4, y: 3 },
];

export function validateManualPath(path, start = RT7_START, target = RT7_TARGET, obstacles = RT7_OBSTACLES, width = RT7_WIDTH, height = RT7_HEIGHT) {
  if (!Array.isArray(path) || path.length < 2) {
    return { valid: false, length: Infinity, reason: 'Path must contain at least 2 adjacent grid cells.' };
  }
  const first = path[0];
  const last = path[path.length - 1];
  if (first.x !== start.x || first.y !== start.y) {
    return { valid: false, length: Infinity, reason: `Path must start at (${start.x},${start.y}).` };
  }
  if (last.x !== target.x || last.y !== target.y) {
    return { valid: false, length: Infinity, reason: `Path must terminate at (${target.x},${target.y}).` };
  }
  const obsSet = new Set(obstacles.map((o) => `${o.x},${o.y}`));
  for (let i = 0; i < path.length; i++) {
    const p = path[i];
    if (p.x < 0 || p.x >= width || p.y < 0 || p.y >= height) {
      return { valid: false, length: Infinity, reason: `Step (${p.x},${p.y}) is out of bounds.` };
    }
    if (obsSet.has(`${p.x},${p.y}`)) {
      return { valid: false, length: Infinity, reason: `Step (${p.x},${p.y}) collides with an obstacle blockage.` };
    }
    if (i > 0) {
      const prev = path[i - 1];
      const stepDist = Math.abs(p.x - prev.x) + Math.abs(p.y - prev.y);
      if (stepDist !== 1) {
        return { valid: false, length: Infinity, reason: `Step from (${prev.x},${prev.y}) to (${p.x},${p.y}) must move exactly 1 orthogonal cell (no diagonals or jumps).` };
      }
    }
  }
  return { valid: true, length: path.length - 1, reason: 'Valid continuous orthogonal route' };
}

export function validateRTMazeRouting(submission) {
  if (!submission) {
    return {
      passed: false,
      score: 0,
      stars: 0,
      feedback: 'Please trace a legal obstacle-free path on the maze grid and answer the shortest-path questions.',
    };
  }

  const { studentPath, shortestLengthAns, leeConcept } = submission;
  const optimal = solveMaze2D(RT7_START, RT7_TARGET, RT7_OBSTACLES, RT7_WIDTH, RT7_HEIGHT);
  const pathCheck = validateManualPath(studentPath);

  const hasLenAns = shortestLengthAns !== '' && shortestLengthAns !== undefined && shortestLengthAns !== null;
  const lenVal = hasLenAns ? Number(shortestLengthAns) : NaN;
  const lenOk = Number.isFinite(lenVal) && lenVal === optimal.length;
  const conceptOk = leeConcept === CORRECT_LEE_GUARANTEE_ID;

  // Path must be valid AND match shortest length (<= optimal.length + 2 for 2-star, === optimal.length for optimal)
  const pathValid = pathCheck.valid;
  const pathOptimal = pathValid && pathCheck.length === optimal.length;

  const score1 = pathOptimal ? 20 : pathValid ? 12 : 0;
  const score2 = lenOk ? 15 : 0;
  const score3 = conceptOk ? 15 : 0;

  const score = Math.min(50, score1 + score2 + score3);
  let stars = 0;
  if (score >= 50) stars = 3;
  else if (score >= 38) stars = 2;
  else if (score >= 20) stars = 1;

  const passed = pathValid && lenOk && score >= 38;

  let feedback = '';
  if (!pathValid) {
    feedback = `Maze route invalid: ${pathCheck.reason} Trace a continuous orthogonal path around the SRAM blockage or run Auto Lee BFS.`;
  } else if (!lenOk) {
    feedback = `Shortest path calculation error: Because the macro blocks the horizontal path at x=3, the wire must detour around row y=0 or row y=4, making minimum Manhattan path length ${optimal.length} grid hops (not ${lenVal || '?'}).`;
  } else if (!pathOptimal) {
    feedback = `Route works (${pathCheck.length} hops) but isn't minimal! Optimal Lee BFS path length is ${optimal.length} hops (${score}/50 XP).`;
  } else if (!conceptOk) {
    feedback = 'Algorithm concept check: Lee/BFS explores grid nodes uniformly by wave distance, guaranteeing the shortest legal path whenever one exists (unlike greedy DFS).';
  } else if (stars === 3) {
    feedback = `Flawless Maze Route! You found the optimal ${optimal.length}-hop obstacle-avoidance route and verified Lee wavefront properties.`;
  } else {
    feedback = `Valid maze route (${score}/50 XP, ${stars} Stars)!`;
  }

  return {
    passed,
    score,
    stars,
    feedback,
    pathValid,
    pathOptimal,
    optimalLength: optimal.length,
    lenOk,
    conceptOk,
  };
}
