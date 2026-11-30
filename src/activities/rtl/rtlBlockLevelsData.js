/**
 * rtlBlockLevelsData.js
 * =====================
 * Detailed definitions and configurations for all 14 levels of the
 * RTL Understanding Kingdom Block Programming Learning Journey.
 *
 * All sandboxes start clean (no pre-placed solution gates) so students
 * select and place components from the palette themselves.
 */

export const RTL_BLOCK_LEVELS = {
  'rtl-1': {
    id: 'rtl-1',
    order: 1,
    title: 'Meet the Logic Gates',
    subtitle: 'Fundamental Logic Gates & Truth Table Exploration',
    xpReward: 30,
    duration: '~5 min',
    conceptExplanation: {
      summary:
        'Logic gates are the foundational building blocks of every digital integrated circuit (ASIC). A gate takes one or more binary inputs (0 or 1, corresponding to low voltage GND and high voltage VDD) and produces a deterministic output based on Boolean logic.',
      whyItMatters:
        'Every modern microprocessor with billions of transistors is constructed by combining these basic gates. In RTL design, whether you write Verilog `assign Y = A & B;` or instantiate standard cells, understanding each gate’s behavior is essential.',
      keyConcepts: [
        'AND Gate: Outputs 1 only when BOTH inputs are 1 (Y = A & B)',
        'OR Gate: Outputs 1 when AT LEAST ONE input is 1 (Y = A | B)',
        'NOT Gate (Inverter): Inverts the input: 0 becomes 1, 1 becomes 0 (Y = ~A)',
        'NAND & NOR: Inverted outputs of AND and OR — both are universal gates',
        'XOR Gate: Outputs 1 when inputs are DIFFERENT (Y = A ^ B)',
      ],
    },
    challengeInstructions:
      'Explore the logic gate palette! While the primary target is building and testing the AND gate logic between Inputs A and B and Output Y, test and experiment with each gate block (AND, OR, NOT, NAND, NOR, XOR) from your palette to observe their distinct truth tables and verify their behavior.',
    allowedBlocks: ['INPUT', 'AND', 'OR', 'NOT', 'NAND', 'NOR', 'XOR', 'OUTPUT'],
    initialBlocks: [
      { id: 'in_a', type: 'INPUT', label: 'A', x: 80, y: 150, value: 0, isFixed: true },
      { id: 'in_b', type: 'INPUT', label: 'B', x: 80, y: 310, value: 0, isFixed: true },
      { id: 'out_y', type: 'OUTPUT', label: 'Y', x: 740, y: 230, value: 0, isFixed: true },
    ],
    initialWires: [],
    truthTable: [
      { inputs: { A: 0, B: 0 }, outputs: { Y: 0 } },
      { inputs: { A: 0, B: 1 }, outputs: { Y: 0 } },
      { inputs: { A: 1, B: 0 }, outputs: { Y: 0 } },
      { inputs: { A: 1, B: 1 }, outputs: { Y: 1 } },
    ],
    hints: [
      'Click the "+ AND Gate" in the left palette to add an AND gate onto your canvas.',
      'Click the output pin of Input A and connect it to pin A of the AND gate.',
      'Connect Input B to pin B of the AND gate, and connect pin Y of the AND gate to Output Probe Y.',
      'Toggle inputs A and B to 1 to watch Output Y light up green (1)!',
    ],
    verilogEquivalent: `module and_gate (\n  input  wire A, B,\n  output wire Y\n);\n  assign Y = A & B;\nendmodule`,
  },

  'rtl-2': {
    id: 'rtl-2',
    order: 2,
    title: 'Build Your First Logic Circuit',
    subtitle: 'Connecting Gates, Intermediate Signals & Signal Flow',
    xpReward: 30,
    duration: '~6 min',
    conceptExplanation: {
      summary:
        'Single gates are combined into circuits by feeding the output of one gate into the input of another. The connection between two gates carries an intermediate signal (a wire net in Verilog).',
      whyItMatters:
        'Logic circuits process information through cascading stages of logic gates. Signal flow travels from primary inputs through intermediate nets to primary outputs. Understanding propagation delay and signal routing begins here.',
      keyConcepts: [
        'Intermediate Nets: Output of Gate 1 becomes input of Gate 2',
        'Inversion Cascading: Connecting an AND gate directly into a NOT inverter creates an inverted-AND (NAND) function',
        'Truth Table Evaluation: Y = ~(A & B). Output is 0 only when both A and B are 1',
      ],
    },
    challengeInstructions:
      'Construct a multi-stage logic circuit using two gates from your palette: place an AND gate and a NOT inverter. Feed Input A and Input B into the AND gate, cascade its output into the NOT inverter, and connect to Output Y to observe intermediate signal flow and verify the resulting truth table!',
    allowedBlocks: ['INPUT', 'AND', 'OR', 'NOT', 'NAND', 'OUTPUT'],
    initialBlocks: [
      { id: 'in_a', type: 'INPUT', label: 'A', x: 80, y: 150, value: 0, isFixed: true },
      { id: 'in_b', type: 'INPUT', label: 'B', x: 80, y: 310, value: 0, isFixed: true },
      { id: 'out_y', type: 'OUTPUT', label: 'Y', x: 740, y: 230, value: 0, isFixed: true },
    ],
    initialWires: [],
    truthTable: [
      { inputs: { A: 0, B: 0 }, outputs: { Y: 1 } },
      { inputs: { A: 0, B: 1 }, outputs: { Y: 1 } },
      { inputs: { A: 1, B: 0 }, outputs: { Y: 1 } },
      { inputs: { A: 1, B: 1 }, outputs: { Y: 0 } },
    ],
    hints: [
      'Select and add an AND gate and a NOT inverter from the block palette.',
      'Connect Input A to pin A of AND, and Input B to pin B of AND.',
      'Connect output pin Y of AND to input pin A of the NOT gate.',
      'Connect output pin Y of NOT to Output Y. The output will be 1 when inputs are 0!',
    ],
    verilogEquivalent: `module and_not_circuit (\n  input  wire A, B,\n  output wire Y\n);\n  wire mid_and;\n  assign mid_and = A & B;\n  assign Y = ~mid_and;\nendmodule`,
  },

  'rtl-3': {
    id: 'rtl-3',
    order: 3,
    title: 'Boolean Logic to Circuit',
    subtitle: 'Translating Mathematical Expressions into Gate Hardware',
    xpReward: 35,
    duration: '~7 min',
    conceptExplanation: {
      summary:
        'Digital circuit design begins with mathematical Boolean logic expressions. Each Boolean operator maps directly to physical gates: AND (&), OR (|), and NOT (~).',
      whyItMatters:
        'In RTL design, engineers describe hardware using equations like `Y = (A & B) | C;`. Understanding how parentheses establish evaluation precedence and determine gate levels is critical for timing optimization.',
      keyConcepts: [
        'Target Expression: Y = (A AND B) OR C',
        'First Stage: AND gate evaluates (A AND B)',
        'Second Stage: OR gate combines the intermediate result with Input C',
        '3 Inputs: A, B, C generate 2³ = 8 distinct input combinations in the truth table',
      ],
    },
    challengeInstructions:
      'Translate Boolean logic into physical hardware! Select and add both an AND gate and an OR gate from your palette: wire Inputs A and B into the AND gate to evaluate (A AND B), then combine its intermediate output with Input C through the OR gate to drive Output Y.',
    allowedBlocks: ['INPUT', 'AND', 'OR', 'NOT', 'XOR', 'OUTPUT'],
    initialBlocks: [
      { id: 'in_a', type: 'INPUT', label: 'A', x: 80, y: 110, value: 0, isFixed: true },
      { id: 'in_b', type: 'INPUT', label: 'B', x: 80, y: 230, value: 0, isFixed: true },
      { id: 'in_c', type: 'INPUT', label: 'C', x: 80, y: 350, value: 0, isFixed: true },
      { id: 'out_y', type: 'OUTPUT', label: 'Y', x: 740, y: 230, value: 0, isFixed: true },
    ],
    initialWires: [],
    truthTable: [
      { inputs: { A: 0, B: 0, C: 0 }, outputs: { Y: 0 } },
      { inputs: { A: 0, B: 0, C: 1 }, outputs: { Y: 1 } },
      { inputs: { A: 0, B: 1, C: 0 }, outputs: { Y: 0 } },
      { inputs: { A: 0, B: 1, C: 1 }, outputs: { Y: 1 } },
      { inputs: { A: 1, B: 0, C: 0 }, outputs: { Y: 0 } },
      { inputs: { A: 1, B: 0, C: 1 }, outputs: { Y: 1 } },
      { inputs: { A: 1, B: 1, C: 0 }, outputs: { Y: 1 } },
      { inputs: { A: 1, B: 1, C: 1 }, outputs: { Y: 1 } },
    ],
    hints: [
      'Add an AND gate and an OR gate from the palette.',
      'Wire A and B to the inputs of the AND gate.',
      'Wire the output of the AND gate to pin A of the OR gate.',
      'Wire Input C directly to pin B of the OR gate, and wire OR output to Y.',
    ],
    verilogEquivalent: `module boolean_to_circuit (\n  input  wire A, B, C,\n  output wire Y\n);\n  assign Y = (A & B) | C;\nendmodule`,
  },

  'rtl-4': {
    id: 'rtl-4',
    order: 4,
    title: 'The NAND and NOR Factory',
    subtitle: 'Universal Gates & CMOS Implementation Universality',
    xpReward: 35,
    duration: '~8 min',
    conceptExplanation: {
      summary:
        'A logic gate is called "universal" if any Boolean function (AND, OR, NOT, etc.) can be constructed using only that gate. NAND and NOR are the universal gates of digital electronics.',
      whyItMatters:
        'In CMOS semiconductor physics, inverting gates like NAND and NOR are faster and require fewer transistors (4 transistors) than non-inverting gates like AND (6 transistors: NAND + inverter). Most ASIC libraries are optimized around NAND/NOR networks.',
      keyConcepts: [
        'Inverter with NAND: Tying both inputs of a NAND together produces NOT: Y = ~(A & A) = ~A',
        'OR using NAND (De Morgan’s Law): A | B = ~(~A & ~B). Use two NAND inverters for ~A and ~B, feeding into a 3rd NAND gate!',
        'Every digital computer can be built entirely out of NAND gates!',
      ],
    },
    challengeInstructions:
      'Universal Gate Synthesis Challenge: Build an OR gate function (Y = A | B) using ONLY NAND gates! Select and place three NAND blocks from your palette: use two NAND gates as inverters (~A and ~B) and connect both into a third NAND combination gate to drive Output Y.',
    allowedBlocks: ['INPUT', 'NAND', 'OUTPUT'],
    initialBlocks: [
      { id: 'in_a', type: 'INPUT', label: 'A', x: 80, y: 140, value: 0, isFixed: true },
      { id: 'in_b', type: 'INPUT', label: 'B', x: 80, y: 320, value: 0, isFixed: true },
      { id: 'out_y', type: 'OUTPUT', label: 'Y', x: 740, y: 230, value: 0, isFixed: true },
    ],
    initialWires: [],
    truthTable: [
      { inputs: { A: 0, B: 0 }, outputs: { Y: 0 } },
      { inputs: { A: 0, B: 1 }, outputs: { Y: 1 } },
      { inputs: { A: 1, B: 0 }, outputs: { Y: 1 } },
      { inputs: { A: 1, B: 1 }, outputs: { Y: 1 } },
    ],
    hints: [
      'Add three NAND blocks from the palette into your canvas.',
      'Connect Input A to BOTH pin A and pin B of the first NAND gate to create ~A.',
      'Connect Input B to BOTH pin A and pin B of the second NAND gate to create ~B.',
      'Connect the outputs of the first two NAND gates into the inputs of the third NAND gate, then connect its output to Y.',
    ],
    verilogEquivalent: `module nand_universal_or (\n  input  wire A, B,\n  output wire Y\n);\n  wire not_a, not_b;\n  assign not_a = ~(A & A);\n  assign not_b = ~(B & B);\n  assign Y = ~(not_a & not_b); // Evaluates to A | B\nendmodule`,
  },

  'rtl-5': {
    id: 'rtl-5',
    order: 5,
    title: 'Combinational Circuit Builder',
    subtitle: 'Multi-Stage Logic & Majority Voting Circuit',
    xpReward: 40,
    duration: '~8 min',
    conceptExplanation: {
      summary:
        'Combinational circuits have outputs that depend solely on the current combination of inputs, with no feedback loops or stored memory. Real ASIC designs often require multi-input consensus decision making.',
      whyItMatters:
        'A 3-input Majority Circuit (used in triple modular redundancy for aerospace fault tolerance) outputs 1 whenever two or more inputs agree on 1: Y = (A & B) | (B & C) | (A & C).',
      keyConcepts: [
        'Consensus Function: Y = (A & B) | (B & C) | (A & C)',
        'Parallel AND gates evaluate all 2-input pairs',
        'Output OR tree combines the consensus terms into a single decisive output',
      ],
    },
    challengeInstructions:
      'Multi-Gate Consensus Design: Construct a 3-input Majority Voter by deploying multiple AND gates and an OR gate tree from your palette. Wire all consensus pairs (A & B), (B & C), and (A & C) and combine them so Output Y is 1 whenever at least two inputs agree!',
    allowedBlocks: ['INPUT', 'AND', 'OR', 'NOT', 'OUTPUT'],
    initialBlocks: [
      { id: 'in_a', type: 'INPUT', label: 'A', x: 80, y: 100, value: 0, isFixed: true },
      { id: 'in_b', type: 'INPUT', label: 'B', x: 80, y: 220, value: 0, isFixed: true },
      { id: 'in_c', type: 'INPUT', label: 'C', x: 80, y: 340, value: 0, isFixed: true },
      { id: 'out_y', type: 'OUTPUT', label: 'Y', x: 800, y: 220, value: 0, isFixed: true },
    ],
    initialWires: [],
    truthTable: [
      { inputs: { A: 0, B: 0, C: 0 }, outputs: { Y: 0 } },
      { inputs: { A: 0, B: 0, C: 1 }, outputs: { Y: 0 } },
      { inputs: { A: 0, B: 1, C: 0 }, outputs: { Y: 0 } },
      { inputs: { A: 0, B: 1, C: 1 }, outputs: { Y: 1 } },
      { inputs: { A: 1, B: 0, C: 0 }, outputs: { Y: 0 } },
      { inputs: { A: 1, B: 0, C: 1 }, outputs: { Y: 1 } },
      { inputs: { A: 1, B: 1, C: 0 }, outputs: { Y: 1 } },
      { inputs: { A: 1, B: 1, C: 1 }, outputs: { Y: 1 } },
    ],
    hints: [
      'Add three AND gates and two OR gates from the palette.',
      'Connect A and B to the first AND gate.',
      'Connect B and C to the second AND gate, and A and C to the third AND gate.',
      'OR the first two AND outputs together in OR 1, then OR that result with the third AND output in OR 2 to drive Y.',
    ],
    verilogEquivalent: `module majority_voter (\n  input  wire A, B, C,\n  output wire Y\n);\n  assign Y = (A & B) | (B & C) | (A & C);\nendmodule`,
  },

  'rtl-6': {
    id: 'rtl-6',
    order: 6,
    title: 'The Multiplexer Maze',
    subtitle: 'Dataflow Steering & Control Logic Selection',
    xpReward: 40,
    duration: '~8 min',
    conceptExplanation: {
      summary:
        'A Multiplexer (MUX) is a digital switch that selects one of several input data signals and forwards it to a single output line based on a select control signal (Sel).',
      whyItMatters:
        'Multiplexers are ubiquitous in RTL design: every `if-else` statement and ternary operator `assign Y = Sel ? B : A;` synthesizes directly into a multiplexer tree. They steer datapath operands into ALUs.',
      keyConcepts: [
        '2:1 MUX: 2 data inputs (A, B) and 1 select input (Sel)',
        'When Sel = 0, Output Y = A (Data channel A is selected)',
        'When Sel = 1, Output Y = B (Data channel B is selected)',
        'Gate equivalent: Y = (A & ~Sel) | (B & Sel)',
      ],
    },
    challengeInstructions:
      'Datapath Selection Challenge: Place the 2:1 Multiplexer block from your palette. Wire data inputs A and B and the select control line Sel into the MUX to steer signals to Output Y. Test changing Sel to observe how hardware control logic steers live data!',
    allowedBlocks: ['INPUT', 'MUX2', 'AND', 'OR', 'NOT', 'OUTPUT'],
    initialBlocks: [
      { id: 'in_a', type: 'INPUT', label: 'A', x: 80, y: 110, value: 0, isFixed: true },
      { id: 'in_b', type: 'INPUT', label: 'B', x: 80, y: 230, value: 1, isFixed: true },
      { id: 'in_sel', type: 'INPUT', label: 'Sel', x: 80, y: 350, value: 0, isFixed: true },
      { id: 'out_y', type: 'OUTPUT', label: 'Y', x: 740, y: 230, value: 0, isFixed: true },
    ],
    initialWires: [],
    truthTable: [
      { inputs: { A: 0, B: 0, Sel: 0 }, outputs: { Y: 0 } },
      { inputs: { A: 1, B: 0, Sel: 0 }, outputs: { Y: 1 } },
      { inputs: { A: 0, B: 1, Sel: 0 }, outputs: { Y: 0 } },
      { inputs: { A: 1, B: 1, Sel: 0 }, outputs: { Y: 1 } },
      { inputs: { A: 0, B: 0, Sel: 1 }, outputs: { Y: 0 } },
      { inputs: { A: 1, B: 0, Sel: 1 }, outputs: { Y: 0 } },
      { inputs: { A: 0, B: 1, Sel: 1 }, outputs: { Y: 1 } },
      { inputs: { A: 1, B: 1, Sel: 1 }, outputs: { Y: 1 } },
    ],
    hints: [
      'Add a 2:1 MUX block from the palette into your canvas.',
      'Connect Input A to pin A of the MUX.',
      'Connect Input B to pin B of the MUX.',
      'Connect Input Sel to pin Sel of the MUX, and connect pin Y of the MUX to Output Y.',
    ],
    verilogEquivalent: `module mux21 (\n  input  wire A, B, Sel,\n  output wire Y\n);\n  assign Y = Sel ? B : A;\nendmodule`,
  },

  'rtl-7': {
    id: 'rtl-7',
    order: 7,
    title: 'The Decoder Domain',
    subtitle: 'Binary Addressing & One-Hot Output Selection',
    xpReward: 40,
    duration: '~8 min',
    conceptExplanation: {
      summary:
        'A Decoder converts an N-bit coded binary input into 2^N unique active-high outputs. A 2-to-4 decoder takes 2 inputs (A, B) and asserts exactly one of 4 outputs (Y0, Y1, Y2, Y3).',
      whyItMatters:
        'Decoders are the heart of computer memory addressing, register file write-select logic, and instruction opcode decoding in RISC-V and ARM CPU cores.',
      keyConcepts: [
        'Inputs (A, B) = 00 -> Y0 is active (1), others 0',
        'Inputs (A, B) = 01 -> Y1 is active (1), others 0',
        'Inputs (A, B) = 10 -> Y2 is active (1), others 0',
        'Inputs (A, B) = 11 -> Y3 is active (1), others 0',
      ],
    },
    challengeInstructions:
      'Address Decoding Challenge: Add the 2-to-4 Decoder block from your palette. Wire address inputs A and B and connect all four output lines (Y0 through Y3) to their matching Output Probes to observe one-hot address decoding across all binary combinations!',
    allowedBlocks: ['INPUT', 'DECODER24', 'AND', 'NOT', 'OUTPUT'],
    initialBlocks: [
      { id: 'in_a', type: 'INPUT', label: 'A', x: 80, y: 150, value: 0, isFixed: true },
      { id: 'in_b', type: 'INPUT', label: 'B', x: 80, y: 290, value: 0, isFixed: true },
      { id: 'out_y0', type: 'OUTPUT', label: 'Y0', x: 740, y: 80, value: 0, isFixed: true },
      { id: 'out_y1', type: 'OUTPUT', label: 'Y1', x: 740, y: 170, value: 0, isFixed: true },
      { id: 'out_y2', type: 'OUTPUT', label: 'Y2', x: 740, y: 260, value: 0, isFixed: true },
      { id: 'out_y3', type: 'OUTPUT', label: 'Y3', x: 740, y: 350, value: 0, isFixed: true },
    ],
    initialWires: [],
    truthTable: [
      { inputs: { A: 0, B: 0 }, outputs: { Y0: 1, Y1: 0, Y2: 0, Y3: 0 } },
      { inputs: { A: 0, B: 1 }, outputs: { Y0: 0, Y1: 1, Y2: 0, Y3: 0 } },
      { inputs: { A: 1, B: 0 }, outputs: { Y0: 0, Y1: 0, Y2: 1, Y3: 0 } },
      { inputs: { A: 1, B: 1 }, outputs: { Y0: 0, Y1: 0, Y2: 0, Y3: 1 } },
    ],
    hints: [
      'Select and add the 2:4 Decoder from the Circuit Blocks palette.',
      'Connect Input A to pin A of the decoder, and Input B to pin B.',
      'Connect Y0 to Output Y0, Y1 to Output Y1, Y2 to Output Y2, and Y3 to Output Y3.',
      'Toggle inputs to see the active light shift between Y0, Y1, Y2, and Y3!',
    ],
    verilogEquivalent: `module decoder24 (\n  input  wire A, B,\n  output wire [3:0] Y\n);\n  assign Y[0] = ~A & ~B;\n  assign Y[1] = ~A &  B;\n  assign Y[2] =  A & ~B;\n  assign Y[3] =  A &  B;\nendmodule`,
  },

  'rtl-8': {
    id: 'rtl-8',
    order: 8,
    title: 'The Adder Workshop',
    subtitle: 'Binary Arithmetic, Half Adders & Full Adders',
    xpReward: 45,
    duration: '~9 min',
    conceptExplanation: {
      summary:
        'Binary arithmetic is the mathematical foundation of digital computation. A Half Adder adds two 1-bit numbers (Sum = A ^ B, Carry = A & B). A Full Adder adds three 1-bit inputs (A, B, Cin) to produce Sum and Carry-out.',
      whyItMatters:
        'Every addition, subtraction, multiplication, and ALU in a CPU is built by chaining 1-bit Full Adders into multi-bit ripple carry or carry-lookahead adders.',
      keyConcepts: [
        'Sum bit: S = A ^ B ^ Cin (parity of inputs)',
        'Carry-out: Cout = (A & B) | (Cin & (A ^ B))',
        'When adding 1 + 1, Sum is 0 and Carry is 1 (binary 10 = decimal 2)',
        'When adding 1 + 1 + 1 (with Cin=1), Sum is 1 and Carry is 1 (binary 11 = decimal 3)',
      ],
    },
    challengeInstructions:
      'Arithmetic Datapath Challenge: Assemble a 1-bit Full Adder using the arithmetic blocks from your palette. Connect inputs A, B, and Cin and wire both the Sum and Carry-out (Cout) lines to verify binary addition across all 8 arithmetic cases!',
    allowedBlocks: ['INPUT', 'FULL_ADDER', 'HALF_ADDER', 'XOR', 'AND', 'OR', 'OUTPUT'],
    initialBlocks: [
      { id: 'in_a', type: 'INPUT', label: 'A', x: 80, y: 110, value: 0, isFixed: true },
      { id: 'in_b', type: 'INPUT', label: 'B', x: 80, y: 220, value: 0, isFixed: true },
      { id: 'in_cin', type: 'INPUT', label: 'Cin', x: 80, y: 330, value: 0, isFixed: true },
      { id: 'out_sum', type: 'OUTPUT', label: 'Sum', x: 740, y: 150, value: 0, isFixed: true },
      { id: 'out_cout', type: 'OUTPUT', label: 'Cout', x: 740, y: 280, value: 0, isFixed: true },
    ],
    initialWires: [],
    truthTable: [
      { inputs: { A: 0, B: 0, Cin: 0 }, outputs: { Sum: 0, Cout: 0 } },
      { inputs: { A: 0, B: 0, Cin: 1 }, outputs: { Sum: 1, Cout: 0 } },
      { inputs: { A: 0, B: 1, Cin: 0 }, outputs: { Sum: 1, Cout: 0 } },
      { inputs: { A: 0, B: 1, Cin: 1 }, outputs: { Sum: 0, Cout: 1 } },
      { inputs: { A: 1, B: 0, Cin: 0 }, outputs: { Sum: 1, Cout: 0 } },
      { inputs: { A: 1, B: 0, Cin: 1 }, outputs: { Sum: 0, Cout: 1 } },
      { inputs: { A: 1, B: 1, Cin: 0 }, outputs: { Sum: 0, Cout: 1 } },
      { inputs: { A: 1, B: 1, Cin: 1 }, outputs: { Sum: 1, Cout: 1 } },
    ],
    hints: [
      'Add a Full Adder block from the Circuit Blocks palette.',
      'Connect Input A to pin A, Input B to pin B, and Input Cin to pin Cin of Full Adder.',
      'Connect pin Sum to Output Sum, and pin Cout to Output Cout.',
      'Test 1 + 1: set A=1, B=1, Cin=0 to verify Sum=0 and Cout=1!',
    ],
    verilogEquivalent: `module full_adder (\n  input  wire A, B, Cin,\n  output wire Sum, Cout\n);\n  assign {Cout, Sum} = A + B + Cin;\nendmodule`,
  },

  'rtl-9': {
    id: 'rtl-9',
    order: 9,
    title: 'The Sequential Logic Gateway',
    subtitle: 'Combinational vs Sequential Logic & The Synchronous Clock',
    xpReward: 45,
    duration: '~9 min',
    conceptExplanation: {
      summary:
        'Combinational circuits have no memory — their outputs change the instant inputs change. Sequential circuits incorporate memory elements (flip-flops) controlled by a periodic clock signal (CLK).',
      whyItMatters:
        'All modern synchronous digital systems operate on clock ticks. The clock establishes order in time: logic computations settle during the clock period, and registers sample stable data on the clock rising edge.',
      keyConcepts: [
        'Clock Signal (CLK): A continuous square wave alternating between 0 and 1',
        'Rising Edge (posedge): The instant voltage transitions from 0 to 1',
        'State: The stored binary value that persists across clock cycles',
        'Data input D can wiggle, but Output Q only updates when the clock ticks!',
      ],
    },
    challengeInstructions:
      'Sequential Clock Challenge: Place the D Flip-Flop block from your palette. Wire data input D and the Clock Generator into the flip-flop, and connect pin Q to the output probe. Toggle D to 1 and observe that output Q remains unchanged until you step the clock!',
    allowedBlocks: ['INPUT', 'CLOCK', 'DFF', 'OUTPUT'],
    hasClock: true,
    initialBlocks: [
      { id: 'in_d', type: 'INPUT', label: 'D', x: 80, y: 150, value: 0, isFixed: true },
      { id: 'clk_1', type: 'CLOCK', label: 'CLK', x: 80, y: 290, value: 0, isFixed: true },
      { id: 'out_q', type: 'OUTPUT', label: 'Q', x: 740, y: 220, value: 0, isFixed: true },
    ],
    initialWires: [],
    truthTable: [
      { inputs: { D: 0, CLK: 0 }, outputs: { Q: 0 } },
      { inputs: { D: 1, CLK: 0 }, outputs: { Q: 0 } },
      { inputs: { D: 1, CLK: 1 }, outputs: { Q: 1 } },
      { inputs: { D: 0, CLK: 1 }, outputs: { Q: 0 } },
    ],
    sequentialSteps: [
      { description: 'Initial state: D=1 before clock edge (Q holds 0)', inputs: { D: 1, CLK: 0 }, clockTick: false, expectedOutputs: { Q: 0 } },
      { description: 'Rising Clock Edge: Q samples D=1', inputs: { D: 1, CLK: 1 }, clockTick: true, expectedOutputs: { Q: 1 } },
      { description: 'Change D to 0 while clock is idle: Q retains 1', inputs: { D: 0, CLK: 0 }, clockTick: false, expectedOutputs: { Q: 1 } },
      { description: 'Next Rising Clock Edge: Q samples D=0', inputs: { D: 0, CLK: 1 }, clockTick: true, expectedOutputs: { Q: 0 } },
    ],
    hints: [
      'Add a D Flip-Flop block from the Sequential Blocks palette.',
      'Connect Input D to pin D of D Flip-Flop.',
      'Connect Clock Generator to pin CLK of D Flip-Flop.',
      'Connect pin Q of D Flip-Flop to Output Q.',
      'Use the "Step Clock (↑)" button in the top toolbar to pulse the clock edge!',
    ],
    verilogEquivalent: `module dff_sample (\n  input  wire D, CLK,\n  output reg  Q\n);\n  always @(posedge CLK) begin\n    Q <= D;\n  end\nendmodule`,
  },

  'rtl-10': {
    id: 'rtl-10',
    order: 10,
    title: 'The Flip-Flop Lab',
    subtitle: 'Reset Priority & Clock Enable Signal Controls',
    xpReward: 45,
    duration: '~10 min',
    conceptExplanation: {
      summary:
        'Real-world ASIC flip-flops feature control inputs: Reset (RST) to initialize state on power-up, and Enable (EN) to gate clock updates when the register should hold its data.',
      whyItMatters:
        'Clock gating and enable signals save up to 70% of dynamic power in ASICs by preventing registers from switching unnecessarily when data is unchanged.',
      keyConcepts: [
        'Reset (RST): When RST=1, Q is forced to 0 immediately (highest priority)',
        'Enable (EN): When EN=0, Q ignores clock ticks and preserves its stored data',
        'When EN=1 and RST=0, Q updates to D on the rising clock edge',
      ],
    },
    challengeInstructions:
      'Gated Sequential Lab: Deploy the D Flip-Flop with Enable and Reset from your palette. Wire all control inputs: data D, Clock, Reset (RST), and Enable (EN). Verify that: 1) EN=0 holds state, 2) EN=1 updates state on clock tick, and 3) RST=1 clears Q to 0!',
    allowedBlocks: ['INPUT', 'CLOCK', 'DFF', 'OUTPUT'],
    hasClock: true,
    initialBlocks: [
      { id: 'in_d', type: 'INPUT', label: 'D', x: 80, y: 90, value: 1, isFixed: true },
      { id: 'in_en', type: 'INPUT', label: 'EN', x: 80, y: 190, value: 1, isFixed: true },
      { id: 'in_rst', type: 'INPUT', label: 'RST', x: 80, y: 290, value: 0, isFixed: true },
      { id: 'clk_1', type: 'CLOCK', label: 'CLK', x: 80, y: 390, value: 0, isFixed: true },
      { id: 'out_q', type: 'OUTPUT', label: 'Q', x: 740, y: 230, value: 0, isFixed: true },
    ],
    initialWires: [],
    truthTable: [
      { inputs: { D: 1, EN: 1, RST: 1, CLK: 1 }, outputs: { Q: 0 } },
      { inputs: { D: 1, EN: 1, RST: 0, CLK: 1 }, outputs: { Q: 1 } },
      { inputs: { D: 0, EN: 0, RST: 0, CLK: 1 }, outputs: { Q: 1 } },
      { inputs: { D: 0, EN: 1, RST: 0, CLK: 1 }, outputs: { Q: 0 } },
    ],
    sequentialSteps: [
      { description: 'Reset active: RST=1 clears state to 0', inputs: { D: 1, EN: 1, RST: 1, CLK: 1 }, clockTick: true, expectedOutputs: { Q: 0 } },
      { description: 'Normal update: RST=0, EN=1, D=1 -> Q becomes 1', inputs: { D: 1, EN: 1, RST: 0, CLK: 1 }, clockTick: true, expectedOutputs: { Q: 1 } },
      { description: 'Clock Enable gated: EN=0, D=0 -> Q holds 1', inputs: { D: 0, EN: 0, RST: 0, CLK: 1 }, clockTick: true, expectedOutputs: { Q: 1 } },
      { description: 'Enable active: EN=1, D=0 -> Q updates to 0', inputs: { D: 0, EN: 1, RST: 0, CLK: 1 }, clockTick: true, expectedOutputs: { Q: 0 } },
    ],
    hints: [
      'Add a D Flip-Flop from the Sequential palette.',
      'Connect D to pin D, EN to pin EN, RST to pin RST, and CLK to pin CLK of the DFF block.',
      'Connect pin Q to Output Q.',
      'Notice how when EN is 0, changing D and pulsing the clock has no effect on Q!',
    ],
    verilogEquivalent: `module dff_en_rst (\n  input  wire D, CLK, RST, EN,\n  output reg  Q\n);\n  always @(posedge CLK) begin\n    if (RST)\n      Q <= 1'b0;\n    else if (EN)\n      Q <= D;\n  end\nendmodule`,
  },

  'rtl-11': {
    id: 'rtl-11',
    order: 11,
    title: 'Counter Construction',
    subtitle: 'Clock-Driven State Sequences & Binary Counters',
    xpReward: 50,
    duration: '~10 min',
    conceptExplanation: {
      summary:
        'A binary counter is a sequential circuit that cycles through a predefined sequence of binary states (00 -> 01 -> 10 -> 11 -> 00) on each active clock edge.',
      whyItMatters:
        'Counters are used in timers, program counters (PC) in microprocessors, frequency dividers, baud rate generators in UART communications, and event accumulators.',
      keyConcepts: [
        '2-bit Counter counts 0 -> 1 -> 2 -> 3 (00, 01, 10, 11) and wraps around',
        'Q0 toggles every clock cycle (frequency / 2)',
        'Q1 toggles when Q0 is 1 on clock edge (frequency / 4)',
        'Terminal Count (TC) pulses high when counter reaches maximum value (11)',
      ],
    },
    challengeInstructions:
      'Sequential Counter Synthesis: Place the 2-Bit Counter block from your palette. Connect the Clock generator, Reset, and Enable lines, and wire both Q0 and Q1 output probes. Step the clock to observe the 4-state binary counting sequence: 00 -> 01 -> 10 -> 11!',
    allowedBlocks: ['INPUT', 'CLOCK', 'COUNTER2', 'OUTPUT'],
    hasClock: true,
    initialBlocks: [
      { id: 'clk_1', type: 'CLOCK', label: 'CLK', x: 80, y: 120, value: 0, isFixed: true },
      { id: 'in_rst', type: 'INPUT', label: 'RST', x: 80, y: 240, value: 0, isFixed: true },
      { id: 'in_en', type: 'INPUT', label: 'EN', x: 80, y: 350, value: 1, isFixed: true },
      { id: 'out_q1', type: 'OUTPUT', label: 'Q1 (MSB)', x: 740, y: 160, value: 0, isFixed: true },
      { id: 'out_q0', type: 'OUTPUT', label: 'Q0 (LSB)', x: 740, y: 290, value: 0, isFixed: true },
    ],
    initialWires: [],
    truthTable: [
      { inputs: { RST: 1, EN: 1, CLK: 1 }, outputs: { 'Q1 (MSB)': 0, 'Q0 (LSB)': 0 } },
      { inputs: { RST: 0, EN: 1, CLK: 1 }, outputs: { 'Q1 (MSB)': 0, 'Q0 (LSB)': 1 } },
      { inputs: { RST: 0, EN: 1, CLK: 1 }, outputs: { 'Q1 (MSB)': 1, 'Q0 (LSB)': 0 } },
      { inputs: { RST: 0, EN: 1, CLK: 1 }, outputs: { 'Q1 (MSB)': 1, 'Q0 (LSB)': 1 } },
    ],
    sequentialSteps: [
      { description: 'Reset: initialize counter to 00', inputs: { RST: 1, EN: 1, CLK: 1 }, clockTick: true, expectedOutputs: { 'Q1 (MSB)': 0, 'Q0 (LSB)': 0 } },
      { description: 'Tick 1: Count advances to 01 (decimal 1)', inputs: { RST: 0, EN: 1, CLK: 1 }, clockTick: true, expectedOutputs: { 'Q1 (MSB)': 0, 'Q0 (LSB)': 1 } },
      { description: 'Tick 2: Count advances to 10 (decimal 2)', inputs: { RST: 0, EN: 1, CLK: 1 }, clockTick: true, expectedOutputs: { 'Q1 (MSB)': 1, 'Q0 (LSB)': 0 } },
      { description: 'Tick 3: Count advances to 11 (decimal 3)', inputs: { RST: 0, EN: 1, CLK: 1 }, clockTick: true, expectedOutputs: { 'Q1 (MSB)': 1, 'Q0 (LSB)': 1 } },
      { description: 'Tick 4: Rollover back to 00', inputs: { RST: 0, EN: 1, CLK: 1 }, clockTick: true, expectedOutputs: { 'Q1 (MSB)': 0, 'Q0 (LSB)': 0 } },
    ],
    hints: [
      'Add a 2-Bit Counter from the Sequential Blocks palette.',
      'Connect Clock to pin CLK of the 2-Bit Counter.',
      'Connect Input RST to pin RST, and Input EN to pin EN.',
      'Connect pin Q1 to Output Q1 (MSB), and pin Q0 to Output Q0 (LSB).',
    ],
    verilogEquivalent: `module counter_2bit (\n  input  wire CLK, RST, EN,\n  output reg  [1:0] Q\n);\n  always @(posedge CLK) begin\n    if (RST)\n      Q <= 2'b00;\n    else if (EN)\n      Q <= Q + 1'b1;\n  end\nendmodule`,
  },

  'rtl-12': {
    id: 'rtl-12',
    order: 12,
    title: 'The Finite State Machine Adventure',
    subtitle: 'State Transitions, Control Logic & Sequence Detection',
    xpReward: 50,
    duration: '~12 min',
    conceptExplanation: {
      summary:
        'A Finite State Machine (FSM) consists of a finite number of states, transitions between states governed by inputs and clock ticks, and outputs determined by the current state (Moore) or state and inputs (Mealy).',
      whyItMatters:
        'FSMs control all hardware protocols: USB handshake controllers, PCIe link training, memory DRAM state machines, and CPU instruction decoders.',
      keyConcepts: [
        'Current State Register stores the active state',
        'Next-State Logic calculates the destination state based on (Current State + Inputs)',
        'Sequence Detector: Detects a specific pattern of serial bits (e.g. 1-0-1)',
      ],
    },
    challengeInstructions:
      'Finite State Machine Controller: Build a state transition loop! Select and place both the D Flip-Flop state register and an XOR gate from your palette. Connect input Din and feed state Q back into the logic to control state transitions on each clock pulse.',
    allowedBlocks: ['INPUT', 'CLOCK', 'DFF', 'AND', 'OR', 'NOT', 'XOR', 'OUTPUT'],
    hasClock: true,
    initialBlocks: [
      { id: 'in_bit', type: 'INPUT', label: 'Din', x: 80, y: 140, value: 1, isFixed: true },
      { id: 'clk_1', type: 'CLOCK', label: 'CLK', x: 80, y: 280, value: 0, isFixed: true },
      { id: 'out_y', type: 'OUTPUT', label: 'State (Q)', x: 740, y: 210, value: 0, isFixed: true },
    ],
    initialWires: [],
    truthTable: [
      { inputs: { Din: 0, CLK: 0 }, outputs: { 'State (Q)': 0 } },
      { inputs: { Din: 1, CLK: 1 }, outputs: { 'State (Q)': 1 } },
      { inputs: { Din: 0, CLK: 1 }, outputs: { 'State (Q)': 1 } },
      { inputs: { Din: 1, CLK: 1 }, outputs: { 'State (Q)': 0 } },
    ],
    sequentialSteps: [
      { description: 'Initial state: Din=1, State Q=0 -> Toggle logic computes Din ^ Q = 1', inputs: { Din: 1, CLK: 0 }, clockTick: false, expectedOutputs: { 'State (Q)': 0 } },
      { description: 'Step 1: Clock tick latches next state Q = 1', inputs: { Din: 1, CLK: 1 }, clockTick: true, expectedOutputs: { 'State (Q)': 1 } },
      { description: 'Step 2: Din=0, Q=1 -> Din ^ Q = 1, clock tick retains Q = 1', inputs: { Din: 0, CLK: 1 }, clockTick: true, expectedOutputs: { 'State (Q)': 1 } },
      { description: 'Step 3: Din=1, Q=1 -> Din ^ Q = 0, clock tick resets state to Q = 0', inputs: { Din: 1, CLK: 1 }, clockTick: true, expectedOutputs: { 'State (Q)': 0 } },
    ],
    hints: [
      'Add an XOR gate and a D Flip-Flop from the palette.',
      'Connect Input Din to pin A of XOR gate, and connect output Q of State Register back into pin B of XOR gate (feedback loop!).',
      'Connect XOR output pin Y into pin D of the State Register.',
      'Connect CLK into pin CLK of State Register, and connect Q to Output State (Q).',
    ],
    verilogEquivalent: `module fsm_toggle (\n  input  wire Din, CLK,\n  output reg  Q\n);\n  always @(posedge CLK) begin\n    Q <= Din ^ Q;\n  end\nendmodule`,
  },

  'rtl-13': {
    id: 'rtl-13',
    order: 13,
    title: 'RTL Thinking Challenge',
    subtitle: 'Connecting Visual Hardware Blocks to Verilog HDL Code',
    xpReward: 55,
    duration: '~12 min',
    conceptExplanation: {
      summary:
        'Hardware Description Languages (HDLs) like Verilog do not describe sequential software execution. Instead, they describe concurrent hardware wires, multiplexers, and flip-flops connected on silicon.',
      whyItMatters:
        'Every line of synthesizable RTL maps directly to physical gates. In this level, observe the generated Verilog code update dynamically alongside your visual circuit connections.',
      keyConcepts: [
        'Continuous Assignment: `assign Y = A & B;` builds a permanent combinational wire net',
        'Registered Assignment: `always @(posedge CLK) Q <= D;` instantiates a D flip-flop cell',
        'Concurrent Execution: All gates operate simultaneously in parallel, unlike C or Python code',
      ],
    },
    challengeInstructions:
      'RTL Hardware Datapath: Assemble a registered MUX datapath slice using both the 2:1 MUX and D Flip-Flop blocks from your palette! Steer data through the MUX and latch the result on the clock edge, then open "View Verilog" to inspect the synthesizable code.',
    allowedBlocks: ['INPUT', 'CLOCK', 'MUX2', 'DFF', 'OUTPUT'],
    hasClock: true,
    initialBlocks: [
      { id: 'in_a', type: 'INPUT', label: 'A', x: 80, y: 90, value: 0, isFixed: true },
      { id: 'in_b', type: 'INPUT', label: 'B', x: 80, y: 190, value: 1, isFixed: true },
      { id: 'in_sel', type: 'INPUT', label: 'Sel', x: 80, y: 290, value: 1, isFixed: true },
      { id: 'clk_1', type: 'CLOCK', label: 'CLK', x: 80, y: 390, value: 0, isFixed: true },
      { id: 'out_q', type: 'OUTPUT', label: 'Q', x: 760, y: 230, value: 0, isFixed: true },
    ],
    initialWires: [],
    truthTable: [
      { inputs: { A: 0, B: 1, Sel: 1, CLK: 1 }, outputs: { Q: 1 } },
      { inputs: { A: 1, B: 0, Sel: 1, CLK: 1 }, outputs: { Q: 0 } },
      { inputs: { A: 0, B: 1, Sel: 0, CLK: 1 }, outputs: { Q: 0 } },
      { inputs: { A: 1, B: 0, Sel: 0, CLK: 1 }, outputs: { Q: 1 } },
    ],
    sequentialSteps: [
      { description: 'Initial state: Sel=1 selects B=1, but DFF holds Q=0 before clock tick', inputs: { A: 0, B: 1, Sel: 1, CLK: 0 }, clockTick: false, expectedOutputs: { Q: 0 } },
      { description: 'Clock tick: DFF registers selected channel B=1 -> Q becomes 1', inputs: { A: 0, B: 1, Sel: 1, CLK: 1 }, clockTick: true, expectedOutputs: { Q: 1 } },
      { description: 'Change Sel=0 to select A=0 on clock tick -> Q becomes 0', inputs: { A: 0, B: 1, Sel: 0, CLK: 1 }, clockTick: true, expectedOutputs: { Q: 0 } },
    ],
    hints: [
      'Add a 2:1 MUX and a D Flip-Flop from your palette.',
      'Connect Inputs A and B and Sel into the 2:1 MUX.',
      'Connect the MUX output Y into pin D of the Pipeline DFF.',
      'Connect CLK into pin CLK of the DFF, and connect pin Q of the DFF to Output Q.',
      'Open "View Verilog" to review the synthesized module!',
    ],
    verilogEquivalent: `module registered_mux (\n  input  wire A, B, Sel, CLK,\n  output reg  Q\n);\n  wire mux_out;\n  assign mux_out = Sel ? B : A;\n  always @(posedge CLK) begin\n    Q <= mux_out;\n  end\nendmodule`,
  },

  'rtl-14': {
    id: 'rtl-14',
    order: 14,
    title: 'The RTL Architect',
    subtitle: 'Comprehensive Capstone: Arithmetic Datapath with Registered Accumulator',
    xpReward: 60,
    duration: '~15 min',
    conceptExplanation: {
      summary:
        'Congratulations on reaching the RTL Capstone Challenge! You will now combine combinational arithmetic, multiplexing dataflow, and sequential register storage into an ASIC Arithmetic Accumulator Subsystem.',
      whyItMatters:
        'This subsystem represents the core execute datapath of modern GPUs, neural network multiply-accumulate (MAC) units, and CPU ALUs. Completing this certifies your mastery of the RTL Understanding Kingdom!',
      keyConcepts: [
        'Datapath Slice: Combines Input operand A, previous accumulator value, Full Adder, and Register',
        'Feedback Accumulation: Output of register loops back into adder input to compute cumulative sums',
        'Control Logic: Reset clears accumulator, Clock advances computation cycle by cycle',
      ],
    },
    challengeInstructions:
      'Grand RTL Architect Capstone: Build the complete Arithmetic Accumulator subsystem! Deploy both the Full Adder and D Flip-Flop from your palette. Wire input A, Cin, and Clock, and feed the accumulator output Q back into the adder input to compute cumulative sums cycle-by-cycle.',
    allowedBlocks: ['INPUT', 'CLOCK', 'FULL_ADDER', 'HALF_ADDER', 'DFF', 'OUTPUT'],
    hasClock: true,
    initialBlocks: [
      { id: 'in_a', type: 'INPUT', label: 'A', x: 80, y: 110, value: 1, isFixed: true },
      { id: 'in_cin', type: 'INPUT', label: 'Cin', x: 80, y: 230, value: 0, isFixed: true },
      { id: 'clk_1', type: 'CLOCK', label: 'CLK', x: 80, y: 350, value: 0, isFixed: true },
      { id: 'out_q', type: 'OUTPUT', label: 'Q', x: 780, y: 230, value: 0, isFixed: true },
    ],
    initialWires: [],
    truthTable: [
      { inputs: { A: 1, Cin: 0, CLK: 1 }, outputs: { Q: 1 } },
      { inputs: { A: 1, Cin: 0, CLK: 1 }, outputs: { Q: 0 } },
      { inputs: { A: 0, Cin: 0, CLK: 1 }, outputs: { Q: 0 } },
    ],
    sequentialSteps: [
      { description: 'Initial state before clock edge: Q=0', inputs: { A: 1, Cin: 0, CLK: 0 }, clockTick: false, expectedOutputs: { Q: 0 } },
      { description: 'Clock Tick 1: A=1 + Q=0 -> Sum=1, Q accumulates to 1', inputs: { A: 1, Cin: 0, CLK: 1 }, clockTick: true, expectedOutputs: { Q: 1 } },
      { description: 'Clock Tick 2: A=1 + Q=1 -> Sum=0 (mod 2 carry), Q becomes 0', inputs: { A: 1, Cin: 0, CLK: 1 }, clockTick: true, expectedOutputs: { Q: 0 } },
      { description: 'Clock Tick 3: A=0 + Q=0 -> Sum=0, Q remains 0', inputs: { A: 0, Cin: 0, CLK: 1 }, clockTick: true, expectedOutputs: { Q: 0 } },
    ],
    hints: [
      'Add a Full Adder and a D Flip-Flop from your palette.',
      'Connect Input A to pin A of Adder Stage, and Input Cin to pin Cin.',
      'Connect pin Sum of Adder Stage to pin D of Accumulator Reg.',
      'Connect Clock to pin CLK of Accumulator Reg, and connect pin Q of Accumulator Reg to Output Q.',
      'Crucial step: Connect pin Q of Accumulator Reg back into pin B of Adder Stage for recursive accumulation!',
    ],
    verilogEquivalent: `module accumulator_slice (\n  input  wire A, Cin, CLK,\n  output reg  Q\n);\n  wire sum, cout;\n  assign {cout, sum} = A + Q + Cin;\n  always @(posedge CLK) begin\n    Q <= sum;\n  end\nendmodule`,
  },
};

/**
 * Get level challenge configuration by levelId.
 */
export function getRTLBlockLevelData(levelId) {
  return RTL_BLOCK_LEVELS[levelId] || RTL_BLOCK_LEVELS['rtl-1'];
}
