/**
 * circuitEngine.js
 * ================
 * Functional Educational Logic Circuit Simulator & Verifier for RTL Block Workspace.
 *
 * Supports:
 * - Basic Gates: AND, OR, NOT, NAND, NOR, XOR, XNOR
 * - Circuit Blocks: MUX2, DECODER24, HALF_ADDER, FULL_ADDER
 * - Sequential Blocks: DFF, CLOCK, COUNTER2
 * - Inputs / Outputs: INPUT, OUTPUT
 *
 * Provides:
 * - Real-time signal propagation
 * - Truth table verification
 * - Sequential cycle execution (clock edge + reset + enable)
 * - Synthesizable Verilog code generator
 */

export const BLOCK_CATEGORIES = {
  BASIC_GATES: 'Basic Gates',
  CIRCUIT_BLOCKS: 'Circuit Blocks',
  SEQUENTIAL: 'Sequential Blocks',
  IO: 'Inputs & Outputs',
};

export const BLOCK_DEFINITIONS = {
  // Inputs & Outputs
  INPUT: {
    type: 'INPUT',
    label: 'Input Switch',
    category: BLOCK_CATEGORIES.IO,
    inputs: [],
    outputs: ['Y'],
    color: '#0284c7',
    icon: '🎚️',
    isSequential: false,
    width: 110,
    height: 70,
    description: 'Toggleable binary input signal (0 or 1)',
  },
  OUTPUT: {
    type: 'OUTPUT',
    label: 'Output Probe',
    category: BLOCK_CATEGORIES.IO,
    inputs: ['A'],
    outputs: [],
    color: '#10b981',
    icon: '💡',
    isSequential: false,
    width: 110,
    height: 70,
    description: 'Visual indicator probe displaying output state',
  },

  // Basic Gates
  AND: {
    type: 'AND',
    label: 'AND Gate',
    category: BLOCK_CATEGORIES.BASIC_GATES,
    inputs: ['A', 'B'],
    outputs: ['Y'],
    color: '#7c3aed',
    icon: '&',
    isSequential: false,
    width: 130,
    height: 80,
    evaluate: ([a, b]) => ((a ?? 0) & (b ?? 0)),
    verilog: (out, [a, b]) => `assign ${out} = ${a} & ${b};`,
    description: 'Outputs 1 only when both inputs are 1 (Y = A & B)',
  },
  OR: {
    type: 'OR',
    label: 'OR Gate',
    category: BLOCK_CATEGORIES.BASIC_GATES,
    inputs: ['A', 'B'],
    outputs: ['Y'],
    color: '#3b82f6',
    icon: '≥1',
    isSequential: false,
    width: 130,
    height: 80,
    evaluate: ([a, b]) => ((a ?? 0) | (b ?? 0)),
    verilog: (out, [a, b]) => `assign ${out} = ${a} | ${b};`,
    description: 'Outputs 1 when at least one input is 1 (Y = A | B)',
  },
  NOT: {
    type: 'NOT',
    label: 'NOT Inverter',
    category: BLOCK_CATEGORIES.BASIC_GATES,
    inputs: ['A'],
    outputs: ['Y'],
    color: '#ef4444',
    icon: '1!',
    isSequential: false,
    width: 120,
    height: 70,
    evaluate: ([a]) => ((a ?? 0) ^ 1),
    verilog: (out, [a]) => `assign ${out} = ~${a};`,
    description: 'Inverts the input: 0 becomes 1, 1 becomes 0 (Y = ~A)',
  },
  NAND: {
    type: 'NAND',
    label: 'NAND Gate',
    category: BLOCK_CATEGORIES.BASIC_GATES,
    inputs: ['A', 'B'],
    outputs: ['Y'],
    color: '#8b5cf6',
    icon: '!&',
    isSequential: false,
    width: 130,
    height: 80,
    evaluate: ([a, b]) => (((a ?? 0) & (b ?? 0)) ^ 1),
    verilog: (out, [a, b]) => `assign ${out} = ~(${a} & ${b});`,
    description: 'Universal gate: inverts AND. Outputs 0 only when both are 1',
  },
  NOR: {
    type: 'NOR',
    label: 'NOR Gate',
    category: BLOCK_CATEGORIES.BASIC_GATES,
    inputs: ['A', 'B'],
    outputs: ['Y'],
    color: '#06b6d4',
    icon: '!≥',
    isSequential: false,
    width: 130,
    height: 80,
    evaluate: ([a, b]) => (((a ?? 0) | (b ?? 0)) ^ 1),
    verilog: (out, [a, b]) => `assign ${out} = ~(${a} | ${b});`,
    description: 'Universal gate: inverts OR. Outputs 1 only when both are 0',
  },
  XOR: {
    type: 'XOR',
    label: 'XOR Gate',
    category: BLOCK_CATEGORIES.BASIC_GATES,
    inputs: ['A', 'B'],
    outputs: ['Y'],
    color: '#f59e0b',
    icon: '=1',
    isSequential: false,
    width: 130,
    height: 80,
    evaluate: ([a, b]) => ((a ?? 0) ^ (b ?? 0)),
    verilog: (out, [a, b]) => `assign ${out} = ${a} ^ ${b};`,
    description: 'Outputs 1 when inputs differ (Y = A ^ B)',
  },
  XNOR: {
    type: 'XNOR',
    label: 'XNOR Gate',
    category: BLOCK_CATEGORIES.BASIC_GATES,
    inputs: ['A', 'B'],
    outputs: ['Y'],
    color: '#ec4899',
    icon: '!=1',
    isSequential: false,
    width: 130,
    height: 80,
    evaluate: ([a, b]) => (((a ?? 0) ^ (b ?? 0)) ^ 1),
    verilog: (out, [a, b]) => `assign ${out} = ~(${a} ^ ${b});`,
    description: 'Equivalence gate: outputs 1 when inputs are identical (Y = ~(A ^ B))',
  },

  // Circuit Blocks
  MUX2: {
    type: 'MUX2',
    label: '2:1 Multiplexer',
    category: BLOCK_CATEGORIES.CIRCUIT_BLOCKS,
    inputs: ['A', 'B', 'Sel'],
    outputs: ['Y'],
    color: '#14b8a6',
    icon: '🔀',
    isSequential: false,
    width: 140,
    height: 95,
    evaluate: ([a, b, sel]) => ((sel ?? 0) ? (b ?? 0) : (a ?? 0)),
    verilog: (out, [a, b, sel]) => `assign ${out} = ${sel} ? ${b} : ${a};`,
    description: 'Selects input A when Sel=0, or input B when Sel=1',
  },
  DECODER24: {
    type: 'DECODER24',
    label: '2-to-4 Decoder',
    category: BLOCK_CATEGORIES.CIRCUIT_BLOCKS,
    inputs: ['A', 'B'],
    outputs: ['Y0', 'Y1', 'Y2', 'Y3'],
    color: '#8b5cf6',
    icon: '🔢',
    isSequential: false,
    width: 150,
    height: 110,
    evaluateMultiple: ([a, b]) => {
      const aVal = a ?? 0;
      const bVal = b ?? 0;
      return {
        Y0: (!aVal && !bVal) ? 1 : 0,
        Y1: (!aVal && bVal) ? 1 : 0,
        Y2: (aVal && !bVal) ? 1 : 0,
        Y3: (aVal && bVal) ? 1 : 0,
      };
    },
    description: 'Decodes 2-bit binary inputs into one of 4 active-high outputs',
  },
  HALF_ADDER: {
    type: 'HALF_ADDER',
    label: 'Half Adder',
    category: BLOCK_CATEGORIES.CIRCUIT_BLOCKS,
    inputs: ['A', 'B'],
    outputs: ['Sum', 'Cout'],
    color: '#f97316',
    icon: '➕½',
    isSequential: false,
    width: 140,
    height: 95,
    evaluateMultiple: ([a, b]) => {
      const aVal = a ?? 0;
      const bVal = b ?? 0;
      return {
        Sum: aVal ^ bVal,
        Cout: aVal & bVal,
      };
    },
    description: 'Adds two 1-bit numbers: Sum = A ^ B, Carry = A & B',
  },
  FULL_ADDER: {
    type: 'FULL_ADDER',
    label: 'Full Adder',
    category: BLOCK_CATEGORIES.CIRCUIT_BLOCKS,
    inputs: ['A', 'B', 'Cin'],
    outputs: ['Sum', 'Cout'],
    color: '#ea580c',
    icon: '➕',
    isSequential: false,
    width: 150,
    height: 105,
    evaluateMultiple: ([a, b, cin]) => {
      const aVal = a ?? 0;
      const bVal = b ?? 0;
      const cVal = cin ?? 0;
      const sum = aVal ^ bVal ^ cVal;
      const cout = (aVal & bVal) | (cVal & (aVal ^ bVal));
      return { Sum: sum, Cout: cout };
    },
    description: 'Adds three 1-bit numbers (A, B, Carry-in) into Sum and Carry-out',
  },

  // Sequential Blocks
  DFF: {
    type: 'DFF',
    label: 'D Flip-Flop',
    category: BLOCK_CATEGORIES.SEQUENTIAL,
    inputs: ['D', 'CLK', 'RST', 'EN'],
    outputs: ['Q', 'Q_bar'],
    color: '#d946ef',
    icon: '⏱️',
    isSequential: true,
    width: 150,
    height: 110,
    defaultState: { Q: 0 },
    evaluateSequential: (inputs, currentState, isClockRisingEdge) => {
      const [d, , rst, en] = inputs;
      let nextQ = currentState?.Q ?? 0;

      // Asynchronous / synchronous reset
      if (rst === 1) {
        nextQ = 0;
      } else if (isClockRisingEdge) {
        // Only update on clock edge if enable is active (or unconnected)
        const isEnabled = en === undefined || en === null || en === 1;
        if (isEnabled) {
          nextQ = d ?? 0;
        }
      }

      return {
        state: { Q: nextQ },
        outputs: {
          Q: nextQ,
          Q_bar: nextQ ^ 1,
        },
      };
    },
    description: 'Stores 1 bit of state on the rising clock edge (with optional Reset & Enable)',
  },
  CLOCK: {
    type: 'CLOCK',
    label: 'Clock Generator',
    category: BLOCK_CATEGORIES.SEQUENTIAL,
    inputs: [],
    outputs: ['CLK'],
    color: '#059669',
    icon: '⏰',
    isSequential: true,
    width: 120,
    height: 70,
    description: 'Pulsing clock signal for synchronizing sequential flip-flops',
  },
  COUNTER2: {
    type: 'COUNTER2',
    label: '2-Bit Counter',
    category: BLOCK_CATEGORIES.SEQUENTIAL,
    inputs: ['CLK', 'RST', 'EN'],
    outputs: ['Q1', 'Q0', 'TC'],
    color: '#9333ea',
    icon: '🔄',
    isSequential: true,
    width: 150,
    height: 105,
    defaultState: { count: 0 },
    evaluateSequential: (inputs, currentState, isClockRisingEdge) => {
      const [, rst, en] = inputs;
      let count = currentState?.count ?? 0;

      if (rst === 1) {
        count = 0;
      } else if (isClockRisingEdge) {
        const isEnabled = en === undefined || en === null || en === 1;
        if (isEnabled) {
          count = (count + 1) % 4;
        }
      }

      const q0 = count & 1;
      const q1 = (count >> 1) & 1;
      const tc = count === 3 ? 1 : 0; // Terminal count

      return {
        state: { count },
        outputs: { Q0: q0, Q1: q1, TC: tc },
      };
    },
    description: 'Counts from 00 to 11 on clock edges and rolls over to 00',
  },
};

/**
 * Propagates logic signals throughout the circuit.
 * Evaluates blocks in topological dependency order.
 *
 * @param {Array} blocks - List of block instances
 * @param {Array} wires - List of wires connecting pins
 * @param {Object} inputOverrides - Map of blockId -> { value } or pin values
 * @param {Object} state - State map for sequential blocks
 * @param {boolean} isClockRisingEdge - True if a clock tick just occurred
 * @returns {Object} { pinValues, blockStates, outputMap }
 */
export function simulateCircuit(
  blocks = [],
  wires = [],
  inputOverrides = {},
  state = {},
  isClockRisingEdge = false
) {
  const pinValues = {};
  const blockStates = { ...state };
  const outputMap = {};

  // 1. Initialize input blocks and clock generators
  for (const block of blocks) {
    if (block.type === 'INPUT') {
      const val = inputOverrides[block.id]?.value ?? block.value ?? 0;
      pinValues[`${block.id}:Y`] = val;
    } else if (block.type === 'CLOCK') {
      const clkVal = inputOverrides[block.id]?.value ?? block.value ?? 0;
      pinValues[`${block.id}:CLK`] = clkVal;
    } else if (BLOCK_DEFINITIONS[block.type]?.isSequential) {
      // Initialize sequential outputs from existing state
      const currentBlockState = blockStates[block.id] || BLOCK_DEFINITIONS[block.type]?.defaultState || {};
      if (block.type === 'DFF') {
        const q = currentBlockState.Q ?? 0;
        pinValues[`${block.id}:Q`] = q;
        pinValues[`${block.id}:Q_bar`] = q ^ 1;
      } else if (block.type === 'COUNTER2') {
        const c = currentBlockState.count ?? 0;
        pinValues[`${block.id}:Q0`] = c & 1;
        pinValues[`${block.id}:Q1`] = (c >> 1) & 1;
        pinValues[`${block.id}:TC`] = c === 3 ? 1 : 0;
      }
    }
  }

  // 2. Iterative propagation loop for combinational nets (up to 15 iterations to settle)
  let changed = true;
  let iterations = 0;
  const maxIterations = 20;

  while (changed && iterations < maxIterations) {
    changed = false;
    iterations++;

    // Propagate wire connections from source pins to target input pins
    for (const wire of wires) {
      const sourceVal = pinValues[`${wire.fromBlockId}:${wire.fromPin}`];
      const targetKey = `${wire.toBlockId}:${wire.toPin}`;
      if (sourceVal !== undefined && pinValues[targetKey] !== sourceVal) {
        pinValues[targetKey] = sourceVal;
        changed = true;
      }
    }

    // Evaluate each combinational block
    for (const block of blocks) {
      const def = BLOCK_DEFINITIONS[block.type];
      if (!def || def.isSequential || block.type === 'INPUT') continue;

      if (block.type === 'OUTPUT') {
        const inVal = pinValues[`${block.id}:A`];
        const val = inVal !== undefined ? inVal : 0;
        outputMap[block.label || block.id] = val;
        outputMap[block.id] = val;
        continue;
      }

      // Collect input values
      const inputVals = def.inputs.map((pinName) => {
        return pinValues[`${block.id}:${pinName}`];
      });

      if (def.evaluateMultiple) {
        const results = def.evaluateMultiple(inputVals);
        for (const [outPin, val] of Object.entries(results)) {
          const outKey = `${block.id}:${outPin}`;
          if (pinValues[outKey] !== val) {
            pinValues[outKey] = val;
            changed = true;
          }
        }
      } else if (def.evaluate) {
        const val = def.evaluate(inputVals);
        const outPin = def.outputs[0];
        const outKey = `${block.id}:${outPin}`;
        if (pinValues[outKey] !== val) {
          pinValues[outKey] = val;
          changed = true;
        }
      }
    }
  }

  // 3. Handle sequential blocks if a clock edge occurred
  if (isClockRisingEdge) {
    for (const block of blocks) {
      const def = BLOCK_DEFINITIONS[block.type];
      if (!def?.isSequential || block.type === 'CLOCK') continue;

      const inputVals = def.inputs.map((pinName) => {
        return pinValues[`${block.id}:${pinName}`];
      });

      const currentBlockState = blockStates[block.id] || def.defaultState || {};
      const seqResult = def.evaluateSequential(inputVals, currentBlockState, true);

      blockStates[block.id] = seqResult.state;
      for (const [outPin, val] of Object.entries(seqResult.outputs)) {
        pinValues[`${block.id}:${outPin}`] = val;
      }
    }

    // Run one quick pass of wire propagation to update downstream outputs after state change
    for (const wire of wires) {
      const sourceVal = pinValues[`${wire.fromBlockId}:${wire.fromPin}`];
      const targetKey = `${wire.toBlockId}:${wire.toPin}`;
      if (sourceVal !== undefined) {
        pinValues[targetKey] = sourceVal;
      }
    }
    for (const block of blocks) {
      if (block.type === 'OUTPUT') {
        const inVal = pinValues[`${block.id}:A`];
        const val = inVal !== undefined ? inVal : 0;
        outputMap[block.label || block.id] = val;
        outputMap[block.id] = val;
      }
    }
  }

  return { pinValues, blockStates, outputMap };
}

/**
 * Validates circuit behavior against a challenge's expected test vectors.
 *
 * @param {Array} blocks - Current blocks
 * @param {Array} wires - Current wires
 * @param {Object} challenge - Level challenge specification
 * @returns {Object} Verification result with score, feedback, stars, and table results
 */
export function verifyCircuit(blocks, wires, challenge) {
  if (!blocks || blocks.length === 0) {
    return {
      passed: false,
      score: 0,
      stars: 1,
      feedback: 'The circuit workspace is empty. Place the required blocks and connect them with wires to begin!',
      results: [],
    };
  }

  // Check required block types or minimum connections
  const outputs = blocks.filter((b) => b.type === 'OUTPUT');
  if (outputs.length === 0) {
    return {
      passed: false,
      score: 0,
      stars: 1,
      feedback: 'Your circuit must have at least one Output Probe connected to display the result!',
      results: [],
    };
  }

  // Check if outputs have connected wires
  const connectedOutputs = outputs.filter((out) =>
    wires.some((w) => w.toBlockId === out.id && w.toPin === 'A')
  );
  if (connectedOutputs.length === 0) {
    return {
      passed: false,
      score: 0,
      stars: 1,
      feedback: 'Connect an output wire into your Output Probe to measure the circuit logic!',
      results: [],
    };
  }

  // 1. Truth-table based verification (Combinational)
  if (challenge.truthTable && challenge.truthTable.length > 0) {
    const inputBlocks = blocks.filter((b) => b.type === 'INPUT');
    const tableResults = [];
    let passedCases = 0;
    const totalCases = challenge.truthTable.length;

    for (const row of challenge.truthTable) {
      // Map inputs
      const inputOverrides = {};
      for (const inBlock of inputBlocks) {
        const label = inBlock.label || inBlock.id;
        if (row.inputs[label] !== undefined) {
          inputOverrides[inBlock.id] = { value: row.inputs[label] };
        } else if (row.inputs[inBlock.name] !== undefined) {
          inputOverrides[inBlock.id] = { value: row.inputs[inBlock.name] };
        } else {
          // Fallback matching by order
          const inputNames = Object.keys(row.inputs);
          const idx = inputBlocks.indexOf(inBlock);
          if (idx < inputNames.length) {
            inputOverrides[inBlock.id] = { value: row.inputs[inputNames[idx]] };
          }
        }
      }

      const sim = simulateCircuit(blocks, wires, inputOverrides, {}, false);

      let rowMatch = true;
      const actualOutputs = {};

      for (const [outName, expectedVal] of Object.entries(row.outputs)) {
        // Find matching output probe
        let actual = sim.outputMap[outName];
        if (actual === undefined) {
          // Check by label matching
          const matchingOutputBlock = outputs.find(
            (o) => (o.label && o.label.toUpperCase() === outName.toUpperCase()) || o.name === outName
          );
          if (matchingOutputBlock) {
            actual = sim.outputMap[matchingOutputBlock.id];
          } else if (outputs.length === 1 && Object.keys(row.outputs).length === 1) {
            actual = sim.outputMap[outputs[0].id];
          } else {
            const outKeys = Object.keys(row.outputs);
            const outIdx = outKeys.indexOf(outName);
            if (outIdx >= 0 && outIdx < outputs.length) {
              actual = sim.outputMap[outputs[outIdx].id];
            }
          }
        }

        actualOutputs[outName] = actual ?? 0;
        if (actual !== expectedVal) {
          rowMatch = false;
        }
      }

      if (rowMatch) passedCases++;
      tableResults.push({
        inputs: row.inputs,
        expected: row.outputs,
        actual: actualOutputs,
        match: rowMatch,
      });
    }

    const allPassed = passedCases === totalCases;
    const maxScore = challenge.xpReward || 30;
    const score = allPassed ? maxScore : Math.round((passedCases / totalCases) * maxScore * 0.7);
    const stars = allPassed ? 3 : passedCases > 0 ? 2 : 1;

    let feedback = '';
    if (allPassed) {
      feedback = `🎯 Excellent! Your circuit perfectly satisfies all ${totalCases}/${totalCases} truth table test vectors. Full logic functionality verified!`;
    } else {
      const firstFail = tableResults.find((r) => !r.match);
      const inStr = Object.entries(firstFail.inputs).map(([k, v]) => `${k}=${v}`).join(', ');
      const expStr = Object.entries(firstFail.expected).map(([k, v]) => `${k}=${v}`).join(', ');
      const actStr = Object.entries(firstFail.actual).map(([k, v]) => `${k}=${v}`).join(', ');
      feedback = `Mismatch on input combination (${inStr}): Expected ${expStr}, but circuit produced ${actStr}. Check gate connections and try again!`;
    }

    return {
      passed: allPassed,
      score,
      stars,
      feedback,
      passedCases,
      totalCases,
      results: tableResults,
    };
  }

  // 2. Sequential / Clock verification
  if (challenge.sequentialSteps && challenge.sequentialSteps.length > 0) {
    let currentState = {};
    const stepResults = [];
    let passedSteps = 0;
    const totalSteps = challenge.sequentialSteps.length;

    for (const step of challenge.sequentialSteps) {
      const inputOverrides = {};
      const inputBlocks = blocks.filter((b) => b.type === 'INPUT' || b.type === 'CLOCK');

      for (const inBlock of inputBlocks) {
        const label = inBlock.label || inBlock.id;
        if (step.inputs[label] !== undefined) {
          inputOverrides[inBlock.id] = { value: step.inputs[label] };
        }
      }

      const isTick = Boolean(step.clockTick);
      const sim = simulateCircuit(blocks, wires, inputOverrides, currentState, isTick);
      currentState = sim.blockStates;

      let stepMatch = true;
      const actualOutputs = {};

      for (const [outName, expectedVal] of Object.entries(step.expectedOutputs)) {
        let actual = sim.outputMap[outName];
        if (actual === undefined && outputs.length === 1) {
          actual = sim.outputMap[outputs[0].id];
        }
        actualOutputs[outName] = actual ?? 0;
        if (actual !== expectedVal) {
          stepMatch = false;
        }
      }

      if (stepMatch) passedSteps++;
      stepResults.push({
        step: step.description,
        inputs: step.inputs,
        expected: step.expectedOutputs,
        actual: actualOutputs,
        match: stepMatch,
      });
    }

    const allPassed = passedSteps === totalSteps;
    const maxScore = challenge.xpReward || 40;
    const score = allPassed ? maxScore : Math.round((passedSteps / totalSteps) * maxScore * 0.7);
    const stars = allPassed ? 3 : passedSteps > 0 ? 2 : 1;

    const feedback = allPassed
      ? `⏱️ Brilliant! Sequential state transitions verified across all ${totalSteps} clock cycles. Registers and state flow operate correctly!`
      : `Sequential timing issue on step: "${stepResults.find((r) => !r.match)?.step}". Check your flip-flop clock and reset connections!`;

    return {
      passed: allPassed,
      score,
      stars,
      feedback,
      passedCases: passedSteps,
      totalCases: totalSteps,
      results: stepResults,
    };
  }

  // Fallback: at least one connection made
  const hasWires = wires.length > 0;
  return {
    passed: hasWires,
    score: hasWires ? challenge.xpReward || 30 : 0,
    stars: hasWires ? 3 : 1,
    feedback: hasWires
      ? 'Circuit assembled and verified successfully!'
      : 'Connect your blocks with wires to complete the circuit.',
    results: [],
  };
}

/**
 * Generates clean, synthesizable IEEE 1364 Verilog RTL code for the wired blocks.
 */
export function generateVerilog(blocks = [], wires = [], moduleName = 'rtl_module') {
  const inputs = blocks.filter((b) => b.type === 'INPUT');
  const outputs = blocks.filter((b) => b.type === 'OUTPUT');
  const gates = blocks.filter((b) => !['INPUT', 'OUTPUT'].includes(b.type));

  const inputSignals = inputs.map((b) => b.label || b.id);
  const outputSignals = outputs.map((b) => b.label || b.id);

  const lines = [];
  lines.push(`// Synthesizable IEEE 1364 Verilog Module`);
  lines.push(`// Auto-generated by RTL Block Programming Workspace`);
  lines.push(`module ${moduleName} (`);
  if (inputSignals.length > 0) {
    lines.push(`  input  wire ${inputSignals.join(', ')},`);
  }
  if (outputSignals.length > 0) {
    lines.push(`  output wire ${outputSignals.join(', ')}`);
  }
  lines.push(`);`);
  lines.push(``);

  // Wire declarations for intermediate connections
  const declaredWires = new Set([...inputSignals, ...outputSignals]);
  for (const block of gates) {
    const def = BLOCK_DEFINITIONS[block.type];
    if (def) {
      for (const outPin of def.outputs) {
        const netName = `${block.id}_${outPin}`;
        if (!declaredWires.has(netName)) {
          lines.push(`  wire ${netName};`);
          declaredWires.add(netName);
        }
      }
    }
  }
  lines.push(``);

  // Gate instances or assign statements
  for (const block of gates) {
    const def = BLOCK_DEFINITIONS[block.type];
    if (!def) continue;

    // Find input wire connections for this block
    const inputWireMap = {};
    for (const inPin of def.inputs) {
      const wire = wires.find((w) => w.toBlockId === block.id && w.toPin === inPin);
      if (wire) {
        const srcBlock = blocks.find((b) => b.id === wire.fromBlockId);
        if (srcBlock?.type === 'INPUT') {
          inputWireMap[inPin] = srcBlock.label || srcBlock.id;
        } else {
          inputWireMap[inPin] = `${wire.fromBlockId}_${wire.fromPin}`;
        }
      } else {
        inputWireMap[inPin] = "1'b0"; // Tied low if unconnected
      }
    }

    if (def.isSequential) {
      if (block.type === 'DFF') {
        const qNet = `${block.id}_Q`;
        lines.push(`  // D Flip-Flop Instance`);
        lines.push(`  reg ${qNet}_reg;`);
        lines.push(`  always @(posedge ${inputWireMap['CLK'] || 'clk'}) begin`);
        lines.push(`    if (${inputWireMap['RST'] || "1'b0"})`);
        lines.push(`      ${qNet}_reg <= 1'b0;`);
        lines.push(`    else if (${inputWireMap['EN'] || "1'b1"})`);
        lines.push(`      ${qNet}_reg <= ${inputWireMap['D'] || "1'b0"};`);
        lines.push(`  end`);
        lines.push(`  assign ${qNet} = ${qNet}_reg;`);
      }
    } else if (def.evaluate) {
      const outPin = def.outputs[0];
      const outNet = `${block.id}_${outPin}`;
      const inputArgs = def.inputs.map((pin) => inputWireMap[pin]);
      if (def.verilog) {
        lines.push(`  ${def.verilog(outNet, inputArgs)}`);
      }
    }
  }

  // Connect outputs
  lines.push(``);
  for (const outBlock of outputs) {
    const wire = wires.find((w) => w.toBlockId === outBlock.id && w.toPin === 'A');
    const outName = outBlock.label || outBlock.id;
    if (wire) {
      const srcBlock = blocks.find((b) => b.id === wire.fromBlockId);
      const srcNet = srcBlock?.type === 'INPUT' ? (srcBlock.label || srcBlock.id) : `${wire.fromBlockId}_${wire.fromPin}`;
      lines.push(`  assign ${outName} = ${srcNet};`);
    } else {
      lines.push(`  assign ${outName} = 1'b0;`);
    }
  }

  lines.push(``);
  lines.push(`endmodule`);
  return lines.join('\n');
}
