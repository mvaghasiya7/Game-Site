/**
 * validateBasicUniversalGates.js
 * ===============================
 * Deterministic validator for Level 1 (rtl-1: "Basic Gates & Universal Gates").
 *
 * Evaluates:
 * 1. Interactive truth table verification for fundamental gates: AND, OR, NOT, XOR, XNOR.
 * 2. Universal Gate synthesis challenges:
 *    - NOT constructed from NAND: NOT(A) = NAND(A, A)
 *    - AND constructed from NAND: AND(A, B) = NAND(NAND(A, B), NAND(A, B))
 *    - OR constructed from NAND: OR(A, B) = NAND(NAND(A, A), NAND(B, B)) [De Morgan's]
 * 3. Conceptual CMOS standard cell & Boolean universality questions.
 *
 * Scoring:
 * - Max XP: 30 (Star thresholds: [10, 20, 30])
 * - Passing gate: Must complete at least 2 universal gate constructions and get >= 20 XP.
 */

import { createActivityResult } from '../../contracts/activityContract.js';

export const BASIC_GATES = [
  { id: 'AND', name: 'AND Gate', formula: 'Y = A · B', symbol: '&', cmosTransistors: 6 },
  { id: 'OR', name: 'OR Gate', formula: 'Y = A + B', symbol: '≥1', cmosTransistors: 6 },
  { id: 'NOT', name: 'Inverter (NOT)', formula: 'Y = ~A', symbol: '1', cmosTransistors: 2 },
  { id: 'XOR', name: 'XOR Gate', formula: 'Y = A ⊕ B', symbol: '=1', cmosTransistors: 8 },
  { id: 'XNOR', name: 'XNOR Gate', formula: 'Y = ~(A ⊕ B)', symbol: '=1', cmosTransistors: 8 },
  { id: 'NAND', name: 'NAND (Universal)', formula: 'Y = ~(A · B)', symbol: '&', cmosTransistors: 4 },
  { id: 'NOR', name: 'NOR (Universal)', formula: 'Y = ~(A + B)', symbol: '≥1', cmosTransistors: 4 },
];

export const CONCEPT_QUESTIONS = [
  {
    id: 'q-cmos-physics',
    question: 'Why do CMOS ASIC standard-cell libraries favor inverting gates (NAND & NOR) over AND & OR?',
    correctAnswer: 'cmos-inverting-efficiency',
    explanation:
      'In CMOS technology, inverting gates (NAND, NOR) are constructed with a single pull-up/pull-down stage (4 transistors for 2-input). Non-inverting gates (AND, OR) require an inverting gate PLUS an inverter stage (6 transistors), resulting in greater silicon area, higher capacitance, and additional propagation delay.',
  },
  {
    id: 'q-demorgan',
    question: "According to De Morgan's Law, what is the complementary equivalence of ~(A · B)?",
    correctAnswer: 'demorgan-or-inverted',
    explanation:
      "De Morgan's theorem states that ~(A · B) = ~A + ~B. A NAND gate is functionally equivalent to an OR gate with active-low (inverted) inputs, which allows synthesis tools to construct an OR gate using 3 NAND gates: NAND(~A, ~B).",
  },
  {
    id: 'q-universal-definition',
    question: 'What defines a "Universal Gate" in digital logic design?',
    correctAnswer: 'universal-all-functions',
    explanation:
      'A gate is called Universal if any Boolean function (AND, OR, NOT, XOR, etc.) can be realized solely by combining instances of that single gate type, without requiring any other components.',
  },
];

/**
 * Validates student submission for Level 1 Basic & Universal Gates Challenge.
 *
 * @param {Object} submission
 * @param {Object} submission.testedGates - Map of gate ID to boolean whether student verified truth table
 * @param {Object} submission.universalConstructs - Map of target { not: boolean, and: boolean, or: boolean }
 * @param {Object} submission.quizAnswers - Map of question ID to selected answer ID
 * @returns {Object} ActivityResult_v1
 */
export function validateBasicUniversalGates(submission = {}) {
  const testedGates = submission.testedGates || {};
  const universalConstructs = submission.universalConstructs || {};
  const quizAnswers = submission.quizAnswers || {};

  const breakdown = [];
  let score = 0;

  // 1. Basic Gates Exploration (max 8 XP)
  const basicGatesChecked = ['AND', 'OR', 'NOT', 'XOR', 'NAND', 'NOR'].filter(
    (g) => testedGates[g]
  );
  const gatesPassed = basicGatesChecked.length >= 4;
  const gatesScore = Math.min(8, basicGatesChecked.length * 1.5 + (basicGatesChecked.length >= 6 ? 2 : 0));
  score += Math.round(gatesScore);

  breakdown.push({
    label: 'Basic Logic Gates Exploration',
    passed: gatesPassed,
    explanation: gatesPassed
      ? `Explored ${basicGatesChecked.length}/6 gate truth tables, observing Boolean truth values and CMOS transistor counts.`
      : `Explored ${basicGatesChecked.length}/6 gates. Toggle inputs on at least 4 gates (AND, OR, NOT, NAND, NOR, XOR) to complete.`,
  });

  // 2. Universal NAND Gate Syntheses (max 12 XP: 4 XP each for NOT, AND, OR)
  const notPassed = Boolean(universalConstructs.not);
  const andPassed = Boolean(universalConstructs.and);
  const orPassed = Boolean(universalConstructs.or);

  let universalCount = 0;
  if (notPassed) { universalCount++; score += 4; }
  if (andPassed) { universalCount++; score += 4; }
  if (orPassed) { universalCount++; score += 4; }

  breakdown.push({
    label: 'Universal Gate 1: NOT from NAND [NOT(A) = NAND(A, A)]',
    passed: notPassed,
    explanation: notPassed
      ? 'Constructed an Inverter by tying both inputs of a NAND gate to signal A: NAND(A, A) = ~(A · A) = ~A.'
      : 'Connect signal A to both inputs of the NAND gate to create an Inverter.',
  });

  breakdown.push({
    label: 'Universal Gate 2: AND from NAND [AND(A, B) = NOT(NAND(A, B))]',
    passed: andPassed,
    explanation: andPassed
      ? 'Constructed an AND gate by passing A and B through a NAND stage, then inverting the result with a second NAND stage.'
      : 'Invert the output of NAND(A, B) using a second NAND gate wired as an inverter.',
  });

  breakdown.push({
    label: 'Universal Gate 3: OR from NAND via De Morgan [OR(A, B) = NAND(~A, ~B)]',
    passed: orPassed,
    explanation: orPassed
      ? "Constructed an OR gate using De Morgan's theorem: inverting A and B with NAND gates, then feeding ~A and ~B into a third NAND gate."
      : "Invert input A and input B first using 2 NAND gates, then feed both inverted inputs into a third NAND gate: ~(~A · ~B) = A + B.",
  });

  // 3. CMOS & Universal Conceptual Quiz (max 10 XP: ~3.33 XP each)
  let quizCorrect = 0;
  CONCEPT_QUESTIONS.forEach((q) => {
    const isCorrect = quizAnswers[q.id] === q.correctAnswer;
    if (isCorrect) quizCorrect++;
  });

  const quizScore = Math.round((quizCorrect / CONCEPT_QUESTIONS.length) * 10);
  score += quizScore;

  breakdown.push({
    label: 'ASIC Silicon & Universality Theory',
    passed: quizCorrect >= 2,
    explanation:
      quizCorrect === CONCEPT_QUESTIONS.length
        ? `Perfect! All ${CONCEPT_QUESTIONS.length} ASIC conceptual questions answered correctly.`
        : `${quizCorrect}/${CONCEPT_QUESTIONS.length} concept questions correct. ${CONCEPT_QUESTIONS[0].explanation}`,
  });

  const totalScore = Math.min(30, score);
  const passed = universalCount >= 2 && totalScore >= 18;
  const stars = totalScore >= 28 ? 3 : totalScore >= 22 ? 2 : totalScore >= 18 ? 1 : 0;

  return createActivityResult({
    levelId: 'rtl-1',
    passed,
    score: totalScore,
    stars,
    feedback: passed
      ? `Universal Gates Mastered! You earned ${totalScore} XP (${stars} Stars) by demonstrating NAND universality and understanding why CMOS standard cells rely on inverting logic primitives.`
      : `Keep going! Complete at least 2 of the 3 Universal NAND constructions and answer the concept questions to certify this level (current score: ${totalScore}/30 XP).`,
    breakdown,
    stateSnapshot: {
      testedGates,
      universalConstructs,
      quizAnswers,
    },
  });
}
