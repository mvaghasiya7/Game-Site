/**
 * synthesisLevelsData.js
 * =======================
 * Comprehensive 14-Level Curriculum and Interactive Data for Synthesis Kingdom.
 *
 * Covers the entire ASIC logic synthesis domain:
 * 1.  syn-1:  Enter the Silicon Foundry — ASIC Synthesis Overview & Tool Flow
 * 2.  syn-2:  The PDK Vault — Process Design Kits & Foundry Geometry Nodes
 * 3.  syn-3:  Standard-Cell Architecture — Silicon Gates & Drive Strength Scaling
 * 4.  syn-4:  Liberty Characterization (.lib) — NLDM Timing Tables, Slew & Capacitance
 * 5.  syn-5:  Physical Library Models (LEF) — Cell Abstracts, Pins & Obstructions
 * 6.  syn-6:  Synopsys Design Constraints (SDC) — Clocks, Uncertainty & Timing Budgets
 * 7.  syn-7:  I/O & Environmental Constraints — Input/Output Delays & Driving Cells
 * 8.  syn-8:  RTL Translation & Elaboration — AST Parsing & Generic GTECH Netlists
 * 9.  syn-9:  Boolean Logic Optimization — Minimization, Factoring & Constant Folding
 * 10. syn-10: Sequential Synthesis & The Latch Hazard — Clock Edges & Latch Prevention
 * 11. syn-11: Technology Mapping — Pattern Matching, Tree Covering & AOI/OAI Cells
 * 12. syn-12: The PPA Trade-Off Bench — Gate Sizing, Power Budgets & Multi-Vt Cells
 * 13. syn-13: Static Timing Analysis (STA) in Synthesis — Setup Slack & Critical Paths
 * 14. syn-14: Design for Testability (DFT) & Silicon Capstone — Scan Chains & Netlist Handoff
 */

export const SYNTHESIS_LEVELS = [
  // ─── LEVEL 1: ASIC SYNTHESIS OVERVIEW & TOOL FLOW ──────────────────────────
  {
    id: 'syn-1',
    order: 1,
    title: 'Enter the Silicon Foundry',
    topic: 'ASIC Synthesis Flow & Tool Architecture',
    description:
      'Discover how synthesis transforms human-readable Verilog RTL into physical silicon logic gates. Explore the 3-stage synthesis pipeline: Translation, Optimization, and Technology Mapping.',
    xpReward: 35,
    starThresholds: [12, 24, 35],
    pointsRequired: 0,
    duration: '~8 min',
    conceptExplanation: {
      summary:
        'Logic synthesis is the algorithmic bridge between digital design concepts and physical microchip manufacturing. In an ASIC design flow, synthesis takes three primary inputs: synthesizable Register-Transfer Level (RTL) code, target standard-cell library timing and power models (.lib), and design constraints (SDC). The synthesis engine processes these inputs through three sequential phases: Translation (generating generic GTECH gates), Logic Optimization (technology-independent Boolean simplification), and Technology Mapping (binding Boolean equations into real foundry standard cells). The final deliverable is an optimized gate-level Verilog netlist ready for physical floorplanning.',
      keyConcepts: [
        'The 3 Synthesis Inputs: RTL Source Code (.v), Target Standard-Cell Library (.lib), and Design Constraints (.sdc).',
        'Phase 1 — Translation & Elaboration: Parsing HDL syntax into an Abstract Syntax Tree (AST) and building generic Boolean networks (GTECH).',
        'Phase 2 — Logic Optimization: Restructuring logic equations without library dependencies (constant propagation, redundancy elimination, multi-level factoring).',
        'Phase 3 — Technology Mapping: Selecting physical foundry cells (NAND, NOR, AOI, DFF) to satisfy timing, area, and power budgets.',
        'Primary Synthesis Outputs: Gate-level Verilog netlist (.v), static timing reports, cell area reports, and power dissipation estimates.',
      ],
      whyItMatters:
        'Without logic synthesis, engineers would have to manually draw millions of microscopic transistors by hand. Synthesis automates gate selection while guaranteeing functional correctness and meeting GHz clock frequencies.',
      beginnerAnalogy:
        'Think of synthesis like an automated master architect and LEGO builder. You write a story in human-readable English (Verilog RTL); the synthesis tool reads your story, converts it into physical LEGO bricks (foundry standard cells), and ensures your castle fits within a strict room size and cost budget!',
      beginnerTip:
        'Remember the Golden Rule: RTL tells the tool *what* to do, the .lib library tells it *what bricks exist*, and SDC tells it *how fast* to run.',
    },
    explorerData: {
      type: 'flow_pipeline',
      title: 'The ASIC Logic Synthesis Tool Pipeline',
      stages: [
        {
          id: 'inputs',
          name: 'Stage 0: Synthesis Inputs',
          icon: '📥',
          badge: 'Inputs',
          items: ['RTL Verilog (.v)', 'Target Tech Library (.lib)', 'Design Constraints (.sdc)'],
          description: 'The three required inputs that specify what the hardware does, what gates are available, and how fast it must run.',
        },
        {
          id: 'translation',
          name: 'Stage 1: Translation & Elaboration',
          icon: '⚙️',
          badge: 'GTECH Netlist',
          items: ['HDL Syntax Parsing', 'Hierarchy Flattening', 'Generic Gates (GTECH)'],
          description: 'Parses the Verilog AST, resolves parameters, and converts high-level behavioral expressions into unmapped generic logic.',
        },
        {
          id: 'optimization',
          name: 'Stage 2: Boolean Optimization',
          icon: '⚡',
          badge: 'Optimized Logic',
          items: ['Constant Folding', 'Redundancy Removal', 'Multi-Level Factoring'],
          description: 'Minimizes Boolean equations mathematically to reduce total logic depth and gate count before binding to silicon.',
        },
        {
          id: 'tech_mapping',
          name: 'Stage 3: Technology Mapping',
          icon: '🧱',
          badge: 'Mapped Netlist',
          items: ['Library Pattern Matching', 'Complex Cell Binding (AOI/OAI)', 'Drive Sizing'],
          description: 'Replaces generic logic trees with characterized physical standard cells from the foundry library.',
        },
        {
          id: 'outputs',
          name: 'Stage 4: Synthesis Deliverables',
          icon: '📦',
          badge: 'Deliverables',
          items: ['Gate Netlist (design_synth.v)', 'Timing Report (WNS/TNS)', 'Area & Power Reports'],
          description: 'The clean gate-level netlist and Quality of Results (QoR) reports handed off to the Floorplanning Kingdom.',
        },
      ],
    },
    labData: {
      type: 'pipeline_config',
      instructions: 'Configure the synthesis execution script to produce a valid mapped gate netlist. Ensure all 3 required inputs and the correct phase sequence are selected.',
      targetGoal: 'Activate the synthesis compiler and produce a verified gate netlist with zero unmapped cells.',
    },
    quizData: [
      {
        question: 'Which three primary files must be provided as inputs to an ASIC logic synthesis tool?',
        options: [
          'Synthesizable RTL (.v), Target Standard-Cell Library (.lib), and Design Constraints (.sdc)',
          'GDSII layout, SPICE netlist, and PCB schematic',
          'RTL testbench, floorplan DEF file, and bond wire diagram',
          'LEF abstracts, DRC runset, and wafer lithography masks',
        ],
        correctIndex: 0,
        explanation: 'Logic synthesis requires synthesizable RTL (.v) for behavior, Liberty (.lib) for available foundry gate timing/area models, and SDC (.sdc) for clock frequency and I/O timing budgets.',
      },
      {
        question: 'What is the primary output generated by logic synthesis that is passed downstream to Floorplanning?',
        options: [
          'A gate-level Verilog netlist containing instantiated foundry standard cells',
          'A photo-mask file ready for chemical silicon etching',
          'A simulated testbench waveform file in VCD format',
          'A behavioral C++ simulation model',
        ],
        correctIndex: 0,
        explanation: 'Synthesis outputs a gate-level Verilog netlist (e.g. `design_synth.v`) consisting of physical library primitives (NAND2_X1, DFF_X2, etc.) interconnected by internal wires.',
      },
    ],
  },

  // ─── LEVEL 2: PROCESS DESIGN KITS & FOUNDRY NODES ──────────────────────────
  {
    id: 'syn-2',
    order: 2,
    title: 'The PDK Vault',
    topic: 'Process Design Kits & Semiconductor Process Nodes',
    description:
      'Step into the foundry vault! Inspect the critical technology files that bridge semiconductor physics with digital synthesis EDA tools: DRC rules, SPICE models, Tech LEF, and .lib files.',
    xpReward: 35,
    starThresholds: [12, 24, 35],
    pointsRequired: 30,
    duration: '~9 min',
    conceptExplanation: {
      summary:
        'A Process Design Kit (PDK) is the comprehensive collection of files delivered by a semiconductor fabrication plant (foundry) to enable engineers to design chips for a specific manufacturing process (e.g., SkyWater 130nm, TSMC 28nm, Intel 18A). The PDK provides both frontend electrical models (transistor SPICE models, Liberty timing libraries) and backend physical models (Tech LEF, DRC ruledecks, LVS runsets, GDS layer maps). Understanding which PDK files are consumed during logic synthesis versus physical design prevents costly design respins and tool configuration errors.',
      keyConcepts: [
        'Process Node Nomenclature: Named historically after minimum transistor gate length (e.g., 130nm planar CMOS vs. 7nm FinFET vs. 2nm Gate-All-Around / GAAFET).',
        'Frontend vs. Backend PDK Files: Frontend files describe electrical/timing behavior (.lib, SPICE); backend files describe physical geometries (LEF, DRC, GDS layer map).',
        'Liberty (.lib): Characterized electrical lookup tables consumed directly by synthesis to model gate propagation delays and power dissipation.',
        'Tech LEF (.lef): Defines metal routing layer stacks, pitches, thicknesses, resistances, and routing direction rules.',
        'DRC Ruledecks: Manufacturing geometrical limits (minimum spacing and width) checked during physical signoff, not during logic synthesis.',
      ],
      whyItMatters:
        'Digital logic synthesis relies on the PDK to guarantee that the logic gates selected in software can actually be manufactured reliably in physical silicon without violating foundry physical limits.',
      beginnerAnalogy:
        'Think of a PDK like a master recipe and baking kit from a commercial bakery. It tells you the exact oven temperatures (SPICE models), the standardized cookie cutter dimensions (Standard cells), and the safety rules (DRC rules) so your cake doesn\'t collapse!',
      beginnerTip:
        'Don\'t confuse DRC with .lib: synthesis only needs .lib to pick gates; DRC is checked much later when drawing the physical wires on the silicon wafer.',
    },
    explorerData: {
      type: 'pdk_vault',
      title: 'Foundry Technology Vault File Categorizer',
      items: [
        { id: 'lib', name: 'Liberty Timing (.lib)', type: 'Frontend / Synthesis', desc: 'Delay, power, and pin capacitance characterization tables across PVT corners.' },
        { id: 'tech_lef', name: 'Tech LEF (.lef)', type: 'Physical Routing', desc: 'Metal layer stack, routing pitches, sheet resistances, and design rules.' },
        { id: 'spice', name: 'SPICE Models (.mod)', type: 'Transistor Physics', desc: 'BSIM / FinFET differential equations used to characterize standard cells.' },
        { id: 'drc', name: 'DRC Ruledecks', type: 'Signoff Verification', desc: 'Lithography minimum width and enclosure rules enforced after routing.' },
        { id: 'gds_map', name: 'GDS Layer Map', type: 'Tapeout Export', desc: 'Numerical layer and data-type mapping for physical mask generation.' },
      ],
    },
    labData: {
      type: 'pdk_matching',
      instructions: 'Categorize each PDK artifact into its correct architectural role: identify which files are directly consumed by Logic Synthesis versus Physical Signoff.',
      targetGoal: 'Match all 5 foundry artifacts to their correct EDA consumption stage.',
    },
    quizData: [
      {
        question: 'Why does a digital logic synthesis tool NOT consume raw SPICE transistor models directly?',
        options: [
          'SPICE differential equations are computationally prohibitive for circuits with millions of gates; synthesis uses pre-characterized .lib tables instead',
          'SPICE models can only simulate analog resistors and inductors',
          'Foundries keep SPICE models confidential and never release them in PDKs',
          'SPICE models do not support digital 0 and 1 voltage states',
        ],
        correctIndex: 0,
        explanation: 'Simulating millions of gates with SPICE non-linear differential equations would take weeks for a single clock cycle. Standard-cell library characterization tools pre-compute delays with SPICE into Liberty (.lib) lookup tables for instant evaluation.',
      },
      {
        question: 'Which PDK file defines the metal layer stack, routing pitches, and sheet resistances used during physical synthesis?',
        options: [
          'Technology LEF (Tech LEF)',
          'Verilog testbench (.v)',
          'Liberty timing file (.lib)',
          'Synopsys Design Constraints (.sdc)',
        ],
        correctIndex: 0,
        explanation: 'Tech LEF contains the geometric and electrical specifications of the interconnect layer stack (M1 through Top Metal), allowing physical synthesis to estimate wire capacitance and resistances.',
      },
    ],
  },

  // ─── LEVEL 3: STANDARD-CELL ARCHITECTURE & DRIVE STRENGTH ──────────────────
  {
    id: 'syn-3',
    order: 3,
    title: 'Standard-Cell Architecture',
    topic: 'Silicon Gate Anatomy & Drive Strength Scaling',
    description:
      'Examine the microscopic anatomy of standard cells in silicon: fixed row heights, power rails (VDD/VSS), and drive strength scaling (X1, X2, X4, X8) to drive high-fanout capacitive nets.',
    xpReward: 35,
    starThresholds: [12, 24, 35],
    pointsRequired: 65,
    duration: '~10 min',
    conceptExplanation: {
      summary:
        'Standard cells are pre-designed, layout-optimized building blocks provided in the foundry library. To enable automated placement, all cells in a library share a fixed uniform height (measured in tracks, e.g., 7-track or 9-track cells) with standardized VDD and VSS power rails along the top and bottom edges. The width of a cell varies depending on logic complexity and transistor size. Furthermore, each logic gate is offered in multiple drive strengths (such as INV_X1, INV_X2, INV_X4, INV_X8). A higher drive strength cell has wider transistors that deliver more current to charge and discharge load capacitances faster, but occupies greater silicon area and presents higher input capacitance to driving gates.',
      keyConcepts: [
        'Standard Cell Row Height: Fixed height across the library (e.g. 7-track for low power, 9-track/12-track for high performance).',
        'Power Rails: Continuous horizontal VDD (top) and VSS (bottom) rails abutting adjacent cells to create unified power rows.',
        'Drive Strength Suffix (_X1, _X2, _X4, _X8): Indicates transistor channel width multiplier relative to the minimum-size unit cell.',
        'Fanout & Capacitive Load: High-fanout nets (e.g., clocks, enables) require higher drive strength cells to prevent slow signal transitions (slew degradation).',
        'Trade-Off: Higher drive strength = faster switching delay under load, but larger silicon area and higher input gate capacitance.',
      ],
      whyItMatters:
        'Mastering drive strength scaling is central to timing closure. Sizing a gate too small causes timing violations; sizing every gate to X8 causes routing congestion and excessive power consumption.',
      beginnerAnalogy:
        'Think of standard cells like train cars on tracks. Every train car has the exact same track height so they couple together seamlessly in rows, but some cars have small engines (X1) for light loads, while freight engines (X8) have massive motors to pull heavy cargo cars (high capacitance wires)!',
      beginnerTip:
        'Bigger isn\'t always better: choosing INV_X8 makes that gate faster, but makes it heavier (higher input capacitance) for whichever gate is trying to drive it!',
    },
    explorerData: {
      type: 'drive_strength_comparator',
      title: 'Inverter Drive Strength Scaling Workbench',
      variants: [
        { name: 'INV_X1', width: '1.2 µm', area: '1.8 µm²', driveCurrent: '1.0 mA', inputCap: '1.2 fF', maxFanout: 4, delayUnder10fF: '65 ps' },
        { name: 'INV_X2', width: '1.8 µm', area: '2.7 µm²', driveCurrent: '2.1 mA', inputCap: '2.3 fF', maxFanout: 8, delayUnder10fF: '42 ps' },
        { name: 'INV_X4', width: '3.0 µm', area: '4.5 µm²', driveCurrent: '4.2 mA', inputCap: '4.5 fF', maxFanout: 16, delayUnder10fF: '26 ps' },
        { name: 'INV_X8', width: '5.4 µm', area: '8.1 µm²', driveCurrent: '8.4 mA', inputCap: '8.9 fF', maxFanout: 32, delayUnder10fF: '17 ps' },
      ],
    },
    labData: {
      type: 'drive_strength_selection',
      instructions: 'Select the optimal drive strength inverter for a critical clock buffer driving an aggregate capacitive load of 35 fF while keeping area below 6 µm².',
      targetGoal: 'Achieve transition delay <= 30 ps without exceeding the maximum allowable cell area.',
    },
    quizData: [
      {
        question: 'What is the main engineering penalty incurred when replacing an INV_X1 with an INV_X8 gate?',
        options: [
          'Greater silicon area and higher input pin capacitance presented to preceding gates',
          'Reduced output drive current and slower rise times',
          'Inability to abut neighboring standard cells in the same placement row',
          'Inversion of the Boolean truth table from NOT to buffer',
        ],
        correctIndex: 0,
        explanation: 'INV_X8 uses much wider PMOS/NMOS transistors. While it drives output loads rapidly, its larger gate area increases silicon footprint and presents significantly higher input capacitance to the gate driving it.',
      },
      {
        question: 'Why do all standard cells in a digital ASIC library share the exact same height?',
        options: [
          'To allow automated place-and-route tools to align cells cleanly into continuous horizontal placement rows with shared power rails',
          'Because the foundry lithography laser can only cut rectangular chips at one specific vertical pitch',
          'To ensure all logic gates have identical propagation delays',
          'Because Verilog syntax requires all modules to be dimensionally identical',
        ],
        correctIndex: 0,
        explanation: 'Uniform cell height enables automated placement tools to tile cells into regular horizontal rows where VDD and VSS rails automatically connect by abutment.',
      },
    ],
  },

  // ─── LEVEL 4: LIBERTY CHARACTERIZATION (.LIB) & NLDM ───────────────────────
  {
    id: 'syn-4',
    order: 4,
    title: 'Liberty Characterization (.lib)',
    topic: 'Non-Linear Delay Models (NLDM), Slew & Capacitance Lookup Tables',
    description:
      'Master Liberty (.lib) files! Explore 2D Non-Linear Delay Model (NLDM) lookup tables and calculate gate propagation delay as a function of input transition time (slew) and output load capacitance.',
    xpReward: 40,
    starThresholds: [15, 28, 40],
    pointsRequired: 100,
    duration: '~11 min',
    conceptExplanation: {
      summary:
        'The Liberty file format (.lib) is the industry-standard ASCII modeling language describing the electrical, timing, and power characteristics of a standard-cell library. Instead of using a single constant delay, modern EDA tools model gate delays using Non-Linear Delay Models (NLDM) or Composite Current Source (CCS) models. In NLDM, gate propagation delay and output transition time are tabulated in 2D lookup tables indexed by two independent variables: Input Transition Time (slew rate, measured in ps or ns) and Output Load Capacitance ($C_{\\text{load}}$, measured in fF or pF). The synthesis engine uses bilinear interpolation across table entries to accurately evaluate timing paths in nanoseconds.',
      keyConcepts: [
        'Input Transition Time (Slew): The time required for an input voltage signal to swing from 10% to 90% (or 20% to 80%) of VDD.',
        'Output Load Capacitance ($C_{\\text{load}}$): The sum of all driven gate input capacitances plus the interconnect wire parasitics.',
        'Propagation Delay ($t_{\\text{pd}}$): Measured from the 50% voltage point of the input transition to the 50% voltage point of the resulting output transition.',
        '2D Table Interpolation: Synthesis tools compute exact delay between discrete table coordinate points using bilinear interpolation.',
        'Cell Leakage vs. Dynamic Power: .lib defines static leakage power (occurring even when inputs are idle) and internal dynamic switching energy per transition.',
      ],
      whyItMatters:
        'Understanding .lib tables explains why gate delays are dynamic rather than fixed. Slower input slews or heavy capacitive loading degrade speed exponentially, leading directly to timing violations.',
      beginnerAnalogy:
        'Think of a .lib file like a shipping courier\'s pricing and delivery time chart. The heavier your package (output load capacitance) and the slower the courier drives to your house (input slew), the longer your delivery takes (propagation delay)!',
      beginnerTip:
        'If a gate is too slow in your timing report, check whether it\'s driving a long wire (high load cap) or receiving a sluggish, smeared signal (slow input slew).',
    },
    explorerData: {
      type: 'nldm_table_calculator',
      title: 'Interactive 2D NLDM Delay Lookup Table (NAND2_X1)',
      slewAxis: [20, 50, 100, 200], // ps
      capAxis: [5, 15, 30, 60],     // fF
      tableValues: [
        // Slew = 20ps
        [28, 41, 62, 104],
        // Slew = 50ps
        [35, 49, 71, 115],
        // Slew = 100ps
        [48, 64, 88, 134],
        // Slew = 200ps
        [72, 91, 118, 172],
      ],
    },
    labData: {
      type: 'delay_interpolation',
      instructions: 'Given an input transition of 75 ps and an output load of 22.5 fF on a NAND2_X1 gate, use bilinear interpolation across the 2D table to determine the exact propagation delay.',
      targetGoal: 'Calculate propagation delay within 1 ps of the true interpolated NLDM value.',
    },
    quizData: [
      {
        question: 'In a standard-cell Non-Linear Delay Model (NLDM) lookup table, what are the two independent index variables used to calculate gate delay?',
        options: [
          'Input transition time (slew) and total output load capacitance (Cload)',
          'Transistor gate threshold voltage (Vt) and supply current (Idd)',
          'Clock frequency (MHz) and silicon die area (mm²)',
          'Operating junction temperature (°C) and Verilog line count',
        ],
        correctIndex: 0,
        explanation: 'NLDM delay tables are 2-dimensional matrices indexed by input slew (transition time) along one axis and output load capacitance along the other.',
      },
      {
        question: 'What happens to the propagation delay of a logic gate if the wire interconnect capacitance connected to its output pin increases by 300%?',
        options: [
          'The propagation delay increases because the output transistors take longer to charge and discharge the heavier capacitive load',
          'The propagation delay decreases because higher capacitance boosts current flow',
          'The delay remains unchanged because digital gates operate as ideal binary switches',
          'The gate permanently switches from combinational to sequential behavior',
        ],
        correctIndex: 0,
        explanation: 'A larger output capacitive load requires more electric charge ($Q = C \\cdot V$) to swing the voltage, causing the output voltage ramp to slow down and increasing propagation delay.',
      },
    ],
  },

  // ─── LEVEL 5: PHYSICAL LIBRARY MODELS (LEF) ────────────────────────────────
  {
    id: 'syn-5',
    order: 5,
    title: 'Physical Library Models (LEF)',
    topic: 'Library Exchange Format (LEF), Cell Boundaries, Pins & Obstructions',
    description:
      'Differentiate logical (.lib) from physical (LEF) models. Understand cell bounding boxes, Place-and-Route (PR) boundaries, pin access geometries, and routing obstructions (OBS).',
    xpReward: 40,
    starThresholds: [15, 28, 40],
    pointsRequired: 140,
    duration: '~10 min',
    conceptExplanation: {
      summary:
        'While the Liberty (.lib) format captures electrical behavior, the Library Exchange Format (LEF) captures physical geometry. A full transistor layout in GDSII contains dense microscopic geometries (diffusion, poly-silicon, contacts) that are computationally unnecessary for synthesis and automated place-and-route tools. LEF provides an abstract "black-box" representation containing only the essential physical information: the cell bounding box (SIZE and ORIGIN), the Place-and-Route (PR) boundary, metal pin locations with layer geometry, and routing obstructions (OBS). Obstructions inform routing tools where internal cell metal already exists so routing wires avoid short circuits.',
      keyConcepts: [
        'LEF as a Black-Box Abstraction: Conceals internal transistor layouts while providing exact external interfaces for place-and-route engines.',
        'PR Boundary (Cell Boundary): Defines the rectangular perimeter occupied by the cell in a standard-cell placement row.',
        'Pin Definitions: Exact metal polygons (e.g., Metal 1) where routing wires can make legal electrical connections to inputs and outputs.',
        'Routing Obstructions (OBS): Keep-out zones indicating where internal cell interconnects reside, preventing router short circuits.',
        'Physical-Aware (Topographical) Synthesis: Modern synthesis tools read LEF to estimate realistic wirelengths and routing congestion before detailed placement.',
      ],
      whyItMatters:
        'Using LEF abstracts protects foundry intellectual property and speeds up EDA tool processing by 10,000x compared to parsing raw transistor GDSII layouts.',
      beginnerAnalogy:
        'Think of a LEF file like an apartment floorplan brochure. It doesn\'t show you the microscopic plumbing inside the walls (transistor layout); it only shows the outer walls (PR boundary), the door and plug socket locations (pins), and where you cannot place furniture (obstructions)!',
      beginnerTip:
        'LEF protects foundry trade secrets: designers can place and wire gates without ever seeing the proprietary atomic transistor blueprints.',
    },
    explorerData: {
      type: 'lef_viewer',
      title: 'Standard Cell LEF vs GDSII Layer Visualizer',
      layers: [
        { name: 'PR Boundary (SIZE)', role: 'Bounding box for legal row abutment', color: '#38bdf8' },
        { name: 'Pin Metal Polygons', role: 'Access points for A, B, and Y signal routes', color: '#10b981' },
        { name: 'Obstructions (OBS)', role: 'Metal 1 keep-out zones inside the cell', color: '#f59e0b' },
        { name: 'Power Rails (VDD/VSS)', role: 'Standardized abutment power delivery', color: '#ef4444' },
      ],
    },
    labData: {
      type: 'lef_validation',
      instructions: 'Inspect a custom standard cell LEF definition. Verify that pin coordinates are placed on legal routing grid pitches and that no routing obstructions overlap the I/O pins.',
      targetGoal: 'Identify and resolve the illegal pin placement that violates the M1 routing track grid.',
    },
    quizData: [
      {
        question: 'Why do automated physical design tools use LEF abstracts instead of full GDSII layout files during placement and routing?',
        options: [
          'LEF contains only the boundary, pins, and obstructions, reducing memory usage and protecting proprietary transistor intellectual property',
          'GDSII files cannot store metal interconnect wires',
          'LEF files are the only format that can be manufactured by silicon foundries',
          'GDSII files do not support rectangular standard cells',
        ],
        correctIndex: 0,
        explanation: 'LEF abstracts strip out internal transistor details, keeping only the bounding box, pin polygons, and routing obstructions. This drastically reduces file size and memory footprint while shielding foundry IP.',
      },
      {
        question: 'What is the role of an OBS (Obstruction) statement inside a standard-cell LEF file?',
        options: [
          'It specifies metal regions inside the cell that external routers must avoid to prevent electrical short circuits with internal cell wiring',
          'It stops the synthesis compiler from using the gate in combinational logic',
          'It prevents static timing analysis from calculating delay through the cell',
          'It acts as an optical barrier during wafer photo-lithography',
        ],
        correctIndex: 0,
        explanation: 'An obstruction (OBS) designates metal layers used internally by the standard cell. The detailed router must not route other net wires through these areas to prevent shorts.',
      },
    ],
  },

  // ─── LEVEL 6: SYNOPSYS DESIGN CONSTRAINTS (SDC) & CLOCKS ───────────────────
  {
    id: 'syn-6',
    order: 6,
    title: 'Design Constraints (SDC)',
    topic: 'Synopsys Design Constraints (SDC), Clocks, Uncertainty & Jitter',
    description:
      'Logic synthesis is driven by constraints! Learn the industry-standard SDC format: declare primary clocks (`create_clock`), define clock uncertainty (jitter/skew), and set latency budgets.',
    xpReward: 40,
    starThresholds: [15, 28, 40],
    pointsRequired: 180,
    duration: '~11 min',
    conceptExplanation: {
      summary:
        'A synthesis tool has no inherent sense of how fast a circuit needs to run. Without constraints, the tool would synthesize the smallest, slowest possible circuit. Synopsys Design Constraints (SDC) is the universal Tcl-based language used to specify design intent and operating requirements. The most important command is `create_clock`, which establishes the clock name, period, and waveform edges. SDC also models non-ideal physical effects before the clock tree is built, using `set_clock_uncertainty` to reserve timing margin for clock jitter and post-layout clock skew.',
      keyConcepts: [
        '`create_clock -period <T> -name <clk> [get_ports <port>]`: Declares the master clock frequency and period.',
        '`set_clock_uncertainty <margin> [get_clocks <clk>]`: Reserves a timing margin for clock jitter (phase noise) and future clock skew.',
        '`set_clock_latency <delay> [get_clocks <clk>]`: Models insertion delay from the clock source (PLL or crystal oscillator) to the chip pins.',
        'Effective Clock Period ($T_{\\text{eff}}$): Equals $T_{\\text{period}} - T_{\\text{uncertainty}}$, representing the actual budget available for combinational logic.',
        'Over-constraining: Deliberately setting a tighter clock period in synthesis (e.g. 5–10% margin) to ensure timing closure after physical routing.',
      ],
      whyItMatters:
        'If SDC constraints are missing or incorrect, synthesis will optimize for the wrong target — producing either an unroutable power-hungry design or a chip that fails at target operating frequency.',
      beginnerAnalogy:
        'Think of SDC constraints like a strict train schedule. If the express train departs station A at 12:00 PM and must arrive at station B by 12:05 PM, your travel time budget is exactly 5 minutes. The clock uncertainty is an extra 30-second buffer in case of bad weather or train track jitter!',
      beginnerTip:
        'Without create_clock, the synthesis tool thinks you have infinite time, so it creates the smallest, slowest circuit possible!',
    },
    explorerData: {
      type: 'sdc_waveform_builder',
      title: 'SDC Clock Constraint & Timing Budget Waveform',
      defaultPeriod: 5.0, // ns (200 MHz)
      defaultUncertainty: 0.3, // ns
      defaultSetup: 0.2, // ns
    },
    labData: {
      type: 'sdc_authoring',
      instructions: 'Write the exact SDC command sequence to constrain a 500 MHz system clock (`sys_clk`) on port `clk_in` with 150 ps of clock uncertainty.',
      targetGoal: 'Synthesize the design to meet a 2.0 ns clock period with positive setup slack.',
    },
    quizData: [
      {
        question: 'What is the consequence of failing to provide a `create_clock` constraint to a synthesis engine for a sequential digital design?',
        options: [
          'The tool treats all flip-flops as unconstrained, optimizing purely for minimum area rather than meeting the required clock frequency',
          'The synthesis compiler immediately crashes with a syntax error',
          'All flip-flops are automatically replaced with combinational buffers',
          'The clock frequency defaults automatically to 1 GHz',
        ],
        correctIndex: 0,
        explanation: 'Without a clock constraint, the synthesis engine does not know your target frequency. It treats all timing paths as unconstrained and will choose the smallest, slowest gates to minimize area.',
      },
      {
        question: 'Why do engineers apply `set_clock_uncertainty` during logic synthesis before clock tree synthesis (CTS)?',
        options: [
          'To reserve a safety margin in the timing budget for clock jitter and anticipated post-layout clock skew before the physical clock tree exists',
          'To account for inaccuracies in the Verilog HDL syntax',
          'To randomize the clock frequency to avoid electromagnetic resonance',
          'To allow the clock pin to accept arbitrary analog voltages',
        ],
        correctIndex: 0,
        explanation: 'During synthesis, physical clock buffers do not exist yet. `set_clock_uncertainty` subtracts a safety margin (e.g., 100-300 ps) from the cycle budget to budget for clock jitter and future skew.',
      },
    ],
  },

  // ─── LEVEL 7: I/O & ENVIRONMENTAL CONSTRAINTS ──────────────────────────────
  {
    id: 'syn-7',
    order: 7,
    title: 'I/O & Environmental Constraints',
    topic: 'Input/Output Delays, Driving Cells & Maximum Capacitance/Fanout',
    description:
      'ASIC blocks do not exist in isolation! Model chip I/O interfaces: apply `set_input_delay` and `set_output_delay`, assign driving cells (`set_driving_cell`), and enforce Design Rule Constraints (DRCs).',
    xpReward: 40,
    starThresholds: [15, 28, 40],
    pointsRequired: 220,
    duration: '~11 min',
    conceptExplanation: {
      summary:
        'A chip or hierarchical block interfaces with the outside world. To optimize boundary paths (In-to-Reg and Reg-to-Out), synthesis needs to know how much time external components consume outside the chip. The command `set_input_delay` specifies how many nanoseconds after the clock edge an input signal arrives at the chip pad. Similarly, `set_output_delay` specifies how much time external downstream logic requires before the next clock edge. In addition to timing budgets, synthesis enforces foundry electrical Design Rule Constraints (DRCs): `set_max_transition`, `set_max_fanout`, and `set_max_capacitance` to guarantee signal integrity.',
      keyConcepts: [
        '`set_input_delay -clock clk <T> [get_ports in_*]`: Models external board trace delay and off-chip driver propagation time.',
        '`set_output_delay -clock clk <T> [get_ports out_*]`: Models off-chip board trace delay and external receiver setup time.',
        'Internal Budget Calculation: Internal In-to-Reg time available = $T_{\\text{clk}} - T_{\\text{input\\_delay}} - T_{\\text{setup}}$.',
        '`set_driving_cell -lib_cell <cell> [get_ports in_*]`: Models the drive strength and slew of the external chip driving the input pad.',
        '`set_load <C> [get_ports out_*]`: Specifies the capacitive load of the external board trace and receiving device pins.',
        'Design Rule Constraints (DRCs): Hard limits on maximum slew, fanout, and net capacitance that take precedence over area optimization.',
      ],
      whyItMatters:
        'Neglecting I/O delays is the #1 reason chips fail when soldered onto printed circuit boards (PCBs). Internal logic may meet timing, but I/O setup violations will cause communication failures.',
      beginnerAnalogy:
        'Think of ordering food for delivery. If it takes the restaurant 35 minutes to prepare and package the food before handing it to you (Input Delay), and you have a 1-hour total lunch break, your internal eating time cannot exceed 25 minutes!',
      beginnerTip:
        'Always budget for external chips: a design that works perfectly inside a simulator can crash on a real PCB if input/output delays aren\'t modeled.',
    },
    explorerData: {
      type: 'io_budget_diagram',
      title: 'Chip Boundary Timing Budget Partitioning',
      period: 10.0, // ns
      inputDelay: 3.5, // ns
      outputDelay: 4.0, // ns
      internalInToRegBudget: '6.5 ns (10.0 - 3.5)',
      internalRegToOutBudget: '6.0 ns (10.0 - 4.0)',
    },
    labData: {
      type: 'io_constraint_solver',
      instructions: 'A peripheral bus runs on a 100 MHz clock (10 ns). The off-chip sensor takes 4.2 ns to deliver data to the input pin, and internal flip-flops require 0.3 ns setup time. Determine the maximum internal combinational logic delay allowed.',
      targetGoal: 'Calculate and apply the correct maximum combinational path delay budget (5.5 ns).',
    },
    quizData: [
      {
        question: 'What does the SDC command `set_input_delay -clock clk 3.0 [get_ports data_in]` signify to the synthesis engine?',
        options: [
          'External circuitry outside the chip takes 3.0 ns after the clock edge before the data signal arrives at the data_in pin',
          'The synthesis tool must insert 3.0 ns of buffer delay on the data_in net',
          'The clock frequency must be reduced by 3.0 MHz',
          'The data_in signal changes state every 3.0 nanoseconds',
        ],
        correctIndex: 0,
        explanation: '`set_input_delay` describes off-chip delay: the signal is launched by an external clock edge and takes 3.0 ns through external chips and board traces before reaching this chip’s input pin.',
      },
      {
        question: 'Which type of synthesis constraint has strict priority over area and power optimization during logic synthesis?',
        options: [
          'Design Rule Constraints (DRCs) such as max_transition and max_capacitance',
          'Verilog code line length constraints',
          'Hierarchy naming conventions',
          'Module instance parameter overrides',
        ],
        correctIndex: 0,
        explanation: 'DRCs (max transition, max capacitance, max fanout) are electrical foundry requirements that must be met to ensure signal integrity and avoid transistor breakdown, taking absolute priority over area reduction.',
      },
    ],
  },

  // ─── LEVEL 8: RTL TRANSLATION & ELABORATION (GTECH) ────────────────────────
  {
    id: 'syn-8',
    order: 8,
    title: 'RTL Translation & Elaboration',
    topic: 'AST Parsing, Hierarchy Flattening & Generic GTECH Netlists',
    description:
      'Peek inside the compiler! See how the synthesis parser parses Verilog code into an Abstract Syntax Tree (AST), unrolls loops, resolves parameters, and constructs a technology-independent GTECH netlist.',
    xpReward: 45,
    starThresholds: [18, 32, 45],
    pointsRequired: 260,
    duration: '~12 min',
    conceptExplanation: {
      summary:
        'The first active phase of synthesis is Translation and Elaboration. During translation, the compiler reads HDL source files, checks syntax, and constructs an Abstract Syntax Tree (AST). During elaboration, it evaluates Verilog `parameter` values, resolves bit-widths of nets, unrolls `generate for` loops, and detects hierarchy. It replaces high-level behavioral constructs (such as `+`, `*`, `if-else`, and `case`) with generic, technology-independent Boolean logic gates and generic macro blocks. This intermediate format is commonly called a GTECH netlist. No physical foundry gates exist yet at this stage.',
      keyConcepts: [
        'Syntax Analysis & AST: Parsing tokens into hierarchical tree structures representing expressions and always blocks.',
        'Parameter Evaluation: Resolving compile-time constants (e.g., `parameter DATA_WIDTH = 32;`) before logic generation.',
        'Generate Loop Unrolling: Expanding parameterized repeated hardware structures into parallel logic trees.',
        'Generic GTECH Library: A virtual library of ideal, technology-independent gates (GTECH_AND, GTECH_MUX, GTECH_DFF) used as an intermediate representation.',
        'Operator Inferencing: Mapping the `+` operator to an arithmetic adder and conditional `? :` to a multiplexer.',
      ],
      whyItMatters:
        'Elaboration is where architectural bugs, bus width mismatches, and syntax errors are surfaced before expensive optimization algorithms run.',
      beginnerAnalogy:
        'Think of elaboration like turning a word problem in math class (\'John has 3 apples and Mary has 5\') into raw algebraic symbols (\'x + y = z\'). Before deciding whether to compute it on paper, a calculator, or an abacus, you first write down the pure math equation!',
      beginnerTip:
        'Watch out for bit-width mismatch warnings during elaboration: adding an 8-bit wire to a 16-bit register will silently drop bits if not sized correctly.',
    },
    explorerData: {
      type: 'ast_gtech_inspector',
      title: 'Verilog RTL to Generic GTECH Netlist Translation',
      codeSnippet: 'assign out_y = (sel) ? (a + b) : (a & b);',
      inferredElements: [
        { type: 'Arithmetic Adder', operator: '+', gtech: 'GTECH_ADD_8B' },
        { type: 'Bitwise AND', operator: '&', gtech: 'GTECH_AND2' },
        { type: 'Multiplexer', operator: '? :', gtech: 'GTECH_MUX2_8B' },
      ],
    },
    labData: {
      type: 'elaboration_debugger',
      instructions: 'Inspect an RTL module containing an undetected bit-width mismatch between a 16-bit accumulator and an 8-bit input adder. Diagnose the synthesis truncation warning during elaboration.',
      targetGoal: 'Correct the Verilog signal declaration to prevent data truncation during GTECH generation.',
    },
    quizData: [
      {
        question: 'What is a GTECH netlist in the context of ASIC logic synthesis?',
        options: [
          'A technology-independent representation of the circuit using generic logic gates and functional operators before mapping to real silicon cells',
          'A compressed archive of SPICE analog simulation waveforms',
          'A physical mask layout file sent to the silicon foundry',
          'A high-level C++ test harness used for verification',
        ],
        correctIndex: 0,
        explanation: 'GTECH is a generic technology library. During elaboration, synthesis converts behavioral code into GTECH gates so optimization algorithms can operate on pure Boolean equations without library constraints.',
      },
      {
        question: 'During synthesis elaboration, what does the compiler do when encountering a Verilog `generate for` block?',
        options: [
          'It unrolls the loop completely at compile time, creating parallel hardware instances for each iteration index',
          'It executes the loop sequentially on an embedded CPU during chip operation',
          'It converts the loop into a single time-multiplexed hardware block',
          'It ignores the loop because synthesis does not support iterative code',
        ],
        correctIndex: 0,
        explanation: 'Hardware is spatial, not sequential. At compile time, elaboration unrolls the generate loop and instantiates duplicate parallel hardware logic for every iteration.',
      },
    ],
  },

  // ─── LEVEL 9: BOOLEAN LOGIC OPTIMIZATION ───────────────────────────────────
  {
    id: 'syn-9',
    order: 9,
    title: 'Boolean Logic Optimization',
    topic: 'Combinational Minimization, Multi-Level Factoring & Constant Folding',
    description:
      'Explore the mathematical brain of synthesis! Apply Boolean algebra rules: constant folding, redundancy removal, dead-code elimination, and Espresso-style multi-level factoring.',
    xpReward: 45,
    starThresholds: [18, 32, 45],
    pointsRequired: 300,
    duration: '~12 min',
    conceptExplanation: {
      summary:
        'Once GTECH gates are inferred, the synthesis engine performs technology-independent combinational optimization. The goal is to minimize literal count, logic depth, and total gate count. Key algorithms include Constant Propagation (folding static expressions such as $A \\cdot 0 = 0$ or $A + 1 = 1$), Dead Logic Elimination (removing unreferenced nets and registers whose outputs go nowhere), and Multi-Level Boolean Factoring (identifying common subexpressions to share logic across multiple output cones). By simplifying Boolean equations mathematically before mapping, the synthesizer achieves substantial area and power savings.',
    keyConcepts: [
      'Constant Folding: Evaluating constant inputs at compile time (e.g. `wire y = a & 1\'b0;` folds immediately to `0`).',
      'Dead Logic Elimination: Pruning logic cones whose outputs are never sampled by a register or primary output port.',
      'Common Subexpression Extraction: Factoring identical terms out of multiple equations: $Y1 = A \\cdot B \\cdot C$ and $Y2 = A \\cdot B \\cdot D$ shares $A \\cdot B$.',
      'Logic Depth vs. Gate Count Trade-Off: Flattening logic reduces path delay (fewer gate stages) but increases total gate count and area.',
      'De Morgan’s Restructuring: Converting AND-OR two-level forms into NAND-NAND trees which are naturally denser and faster in CMOS technology.',
    ],
    whyItMatters:
      'Good Boolean optimization can reduce circuit gate count by 30% to 50% without changing behavior, drastically cutting silicon manufacturing costs.',
      beginnerAnalogy:
        'Think of Boolean optimization like simplifying a wordy sentence. Instead of saying \'If it is raining and hot, OR if it is raining and not hot\', you simply say \'If it is raining\'! It means the exact same thing, but saves breath, paper, and ink!',
      beginnerTip:
        'Constant folding is free speed: any logic connected to 0 or 1 gets pruned away by the synthesis compiler before physical gates are ever touched.',
    },
    explorerData: {
      type: 'boolean_optimizer_sandbox',
      title: 'Interactive Boolean Logic Optimization Engine',
      examples: [
        { raw: 'Y = (A & B) | (A & ~B)', optimized: 'Y = A', rule: 'Complementarity Elimination' },
        { raw: 'Y = (A & 1\'b0) | (B & 1\'b1)', optimized: 'Y = B', rule: 'Constant Propagation & Identity' },
        { raw: 'Y1 = A & B & C; Y2 = A & B & D;', optimized: 'Shared Subexpression: (A & B)', rule: 'Common Node Extraction' },
      ],
    },
    labData: {
      type: 'logic_minimizer_challenge',
      instructions: 'Given a complex 4-variable logic equation with 12 literals, apply Boolean factoring and identity reduction to simplify the logic to its minimal 3-literal form.',
      targetGoal: 'Reduce literal count from 12 to 3 while maintaining 100% truth table equivalence.',
    },
    quizData: [
      {
        question: 'What optimization does a synthesis compiler perform when encountering the Verilog assignment: `assign y = a & 1\'b0;`?',
        options: [
          'Constant folding: It ties signal y permanently to VSS (0) and deletes the AND gate entirely',
          'It infers an inverter and connects it to signal a',
          'It generates an AND gate with one input pulled low through a 10 kΩ resistor',
          'It throws a fatal syntax error because 1\'b0 is illegal in assign statements',
        ],
        correctIndex: 0,
        explanation: 'Since $A \\cdot 0 = 0$ for all possible values of $A$, the synthesizer folds the constant, eliminates the gate, and connects the net directly to ground (VSS).',
      },
      {
        question: 'In multi-level logic optimization, what is the primary benefit of Common Subexpression Elimination?',
        options: [
          'It shares a single logic gate output across multiple functional cones, reducing total silicon area and gate count',
          'It increases the clock frequency by duplicating gates',
          'It guarantees zero dynamic power dissipation',
          'It converts combinational logic directly into static RAM',
        ],
        correctIndex: 0,
        explanation: 'By computing a common subexpression once (e.g. $A \\cdot B$) and fanning its output out to multiple receiving circuits, the total number of physical transistors required is minimized.',
      },
    ],
  },

  // ─── LEVEL 10: SEQUENTIAL SYNTHESIS & THE LATCH HAZARD ─────────────────────
  {
    id: 'syn-10',
    order: 10,
    title: 'Sequential Synthesis & The Latch Hazard',
    topic: 'Flip-Flop Inference, Sync/Async Resets & Latch Prevention',
    description:
      'Learn how `always` blocks infer physical flip-flops on clock edges, master synchronous versus asynchronous resets, and avoid the dangerous unintended transparent latch trap.',
    xpReward: 45,
    starThresholds: [18, 32, 45],
    pointsRequired: 345,
    duration: '~13 min',
    conceptExplanation: {
      summary:
        'Sequential synthesis maps behavioral memory constructs into physical flip-flops and registers. A sequential block triggered by `always @(posedge clk)` tells the compiler to infer edge-triggered D flip-flops (DFF). Engineers must also specify reset schemes: Asynchronous reset (`posedge clk or posedge rst_n`) immediately clears the register regardless of the clock, whereas Synchronous reset samples the reset signal only on the active clock edge. Crucially, in combinational always blocks (`always @(*)`), if an output signal is not assigned a value in every single execution branch (e.g., missing an `else` clause or omitting a `default` case), the synthesis tool is forced to infer a transparent level-sensitive latch to hold the previous value. Unintended latches cause severe timing closure failures, race conditions, and testability hazards in ASIC designs.',
      keyConcepts: [
        'Edge-Triggered DFF Inference: Triggered by `always @(posedge clk)`, capturing input D precisely on the low-to-high clock transition.',
        'Asynchronous vs Synchronous Reset: Async resets clear state instantly; sync resets wait for the next active clock edge.',
        'The Transparent Latch Hazard: Occurs in combinational `always @(*)` blocks when an output is not assigned in all branches of `if-else` or `case` statements.',
        'Why Latches are Hazardous in ASICs: Level-sensitive latches allow data to race through while enable is high, making Static Timing Analysis (STA) and DFT testing extremely complex.',
        'Latch Prevention Rule: In combinational blocks, assign a default value to every output at the very beginning of the block, or cover all branches explicitly.',
      ],
      whyItMatters:
        'Unintended latches are one of the most common design defects flagged in synthesis audit reports. Eliminating them is mandatory for tapeout approval.',
      beginnerAnalogy:
        'Think of a transparent latch like an automatic sliding door that stays open whenever the sensor detects you. If you don\'t step out of the way, people can push through in a chaotic stampede. A flip-flop, on the other hand, is a revolving turnstile that moves exactly ONE notch only when the clock bell rings!',
      beginnerTip:
        'To banish latches forever: assign a default value (out = 0;) at the very top of every combinational always @(*) block before any if statements!',
    },
    explorerData: {
      type: 'latch_detective_sandbox',
      title: 'Verilog Always Block Latch Detective',
      examples: [
        {
          code: 'always @(*) begin\n  if (en) out = data;\nend',
          hasLatch: true,
          explanation: 'HAZARD: Missing else clause! When en is 0, out must hold its previous value, inferring an unintended transparent latch.',
        },
        {
          code: 'always @(*) begin\n  out = 1\'b0; // Default assignment\n  if (en) out = data;\nend',
          hasLatch: false,
          explanation: 'CLEAN: Default assignment covers all branches. Pure combinational multiplexer synthesized without latches.',
        },
      ],
    },
    labData: {
      type: 'latch_removal_lab',
      instructions: 'Inspect a Verilog priority encoder containing an incomplete case statement that generates 3 unwanted latches during synthesis. Refactor the code with a default assignment to eliminate all latches.',
      targetGoal: 'Eliminate 100% of inferred latches and synthesize clean combinational gates.',
    },
    quizData: [
      {
        question: 'What causes a synthesis tool to infer an unintended transparent latch in a combinational Verilog `always @(*)` block?',
        options: [
          'An output variable is not assigned a value in every possible branch of an if-else or case statement',
          'Using non-blocking assignments (<=) instead of blocking assignments (=)',
          'Connecting a clock signal to a combinational multiplexer',
          'Declaring too many input wires in the module header',
        ],
        correctIndex: 0,
        explanation: 'If an output is left unassigned in any conditional branch, hardware semantics dictate that the signal must retain its previous value. The synthesizer must infer a level-sensitive latch to store that state.',
      },
      {
        question: 'Why are transparent latches generally avoided in modern synchronous digital ASIC design flows?',
        options: [
          'They are level-sensitive, making Static Timing Analysis (STA) timing closure and automated DFT scan testing much more difficult and error-prone',
          'Foundries do not possess standard-cell layouts for latches',
          'Latches consume 100x more silicon area than edge-triggered flip-flops',
          'Latches cannot store binary 0 or 1 states',
        ],
        correctIndex: 0,
        explanation: 'Transparent latches allow data to flow continuously while the enable signal is high. This creates complex timing borrowing, race conditions, and severe testing hurdles for ATPG scan chains.',
      },
    ],
  },

  // ─── LEVEL 11: TECHNOLOGY MAPPING & AOI/OAI CELLS ──────────────────────────
  {
    id: 'syn-11',
    order: 11,
    title: 'Technology Mapping & AOI/OAI Cells',
    topic: 'Pattern Matching, Tree Covering & Complex AND-OR-Invert Gates',
    description:
      'Map abstract Boolean equations onto real silicon gates! Discover how tree covering algorithms bind logic into complex AOI (AND-OR-Invert) and OAI cells for superior area, delay, and power efficiency.',
    xpReward: 50,
    starThresholds: [20, 38, 50],
    pointsRequired: 390,
    duration: '~13 min',
    conceptExplanation: {
      summary:
        'Technology mapping is the crucial synthesis phase that transforms generic GTECH logic trees into physical standard cells available in the target library. The compiler utilizes graph algorithms such as Directed Acyclic Graph (DAG) covering and tree matching using dynamic programming. Instead of simply translating every Boolean AND and OR into separate discrete gates, the synthesizer recognizes complex logic patterns and maps them into composite standard cells such as AOI21 (AND-OR-Invert: $Y = \\overline{(A \\cdot B) + C}$) and OAI22 (OR-AND-Invert: $Y = \\overline{(A + B) \\cdot (C + D)}$). Because CMOS inverting gates can be built with a single shared pull-up and pull-down transistor network, complex AOI/OAI cells dramatically reduce transistor count, silicon area, and stage delay compared to cascading discrete gates.',
      keyConcepts: [
        'Pattern Matching & Tree Covering: Decomposing logic equations into base trees and finding optimal sub-tree matches from the library.',
        'Why CMOS Inverting Logic is Superior: CMOS naturally builds inverting gates (NAND, NOR, AOI, OAI) with fewer transistors than non-inverting gates (AND, OR).',
        'AOI21 Architecture: Implements $Y = \\overline{(A \\cdot B) + C}$ in a single stage with only 6 transistors, whereas discrete AND + OR + NOT requires 10 transistors.',
        'Stage Delay Reduction: Eliminating intermediate nets eliminates capacitive interconnect parasitics between cascaded gates.',
        'Area-Delay Trade-off: Mapping engines choose complex cells along timing-critical paths to shave picoseconds off propagation delays.',
      ],
      whyItMatters:
        'Using AOI and OAI cells reduces total transistor count by 20% to 35% compared to discrete gates, directly shrinking the chip die size and manufacturing cost.',
      beginnerAnalogy:
        'Think of an AOI cell like buying a value meal at a fast-food restaurant. Instead of buying a burger, fries, and drink separately (cascading AND, OR, and NOT gates), the value meal packs everything into one single box with less packaging and lower cost!',
      beginnerTip:
        'In CMOS technology, inverting gates (NAND, NOR, AOI, OAI) are naturally faster and smaller than non-inverting gates (AND, OR) because they don\'t need an extra inverter stage.',
    },
    explorerData: {
      type: 'aoi_cell_comparator',
      title: 'Discrete Gate Cascade vs Integrated AOI21 Standard Cell',
      comparisons: [
        {
          approach: 'Discrete Cascade (AND + OR + NOT)',
          gatesCount: 3,
          transistors: 10,
          internalNets: 2,
          delay: '95 ps',
          area: '4.8 µm²',
        },
        {
          approach: 'Integrated AOI21 Standard Cell',
          gatesCount: 1,
          transistors: 6,
          internalNets: 0,
          delay: '42 ps',
          area: '2.4 µm²',
        },
      ],
    },
    labData: {
      type: 'tech_mapping_challenge',
      instructions: 'Given a Boolean expression $Y = \\overline{(A \\cdot B) + (C \\cdot D)}$, replace the discrete two AND gates and one NOR gate with a single OAI22 or AOI22 library cell.',
      targetGoal: 'Achieve 50% area reduction and 40 ps delay reduction using the optimal complex cell.',
    },
    quizData: [
      {
        question: 'Why does an integrated AOI21 standard cell ($Y = \\overline{(A \\cdot B) + C}$) provide better timing and area than cascading a separate AND2 gate into a NOR2 gate?',
        options: [
          'It implements the logic function in a single transistor stage, using fewer transistors and eliminating the high-capacitance intermediate interconnect wire',
          'It operates at twice the supply voltage of discrete gates',
          'It uses bipolar junction transistors instead of CMOS transistors',
          'It replaces combinational logic with an internal flip-flop',
        ],
        correctIndex: 0,
        explanation: 'In CMOS, an AOI21 cell is built as a single unified pull-up/pull-down transistor stage with only 6 transistors. It eliminates the internal intermediate net and its associated capacitance, slashing delay and area.',
      },
      {
        question: 'What fundamental algorithm do modern logic synthesis engines use to perform technology mapping from generic logic trees to library gates?',
        options: [
          'Tree covering using dynamic programming (DAGON algorithm)',
          'Bubble sort',
          'Dijkstra shortest path on PCB copper traces',
          'Monte Carlo random coin flipping',
        ],
        correctIndex: 0,
        explanation: 'Technology mapping represents the logic as a subject graph and matches library pattern trees using dynamic programming tree-covering algorithms to find the minimum-cost (delay or area) implementation.',
      },
    ],
  },

  // ─── LEVEL 12: THE PPA TRADE-OFF BENCH & MULTI-VT ──────────────────────────
  {
    id: 'syn-12',
    order: 12,
    title: 'The PPA Balancing Act',
    topic: 'Power, Performance & Area (PPA) Optimization and Multi-Vt Strategies',
    description:
      'Master the golden triangle of ASIC engineering: Power, Performance, and Area. Optimize gate drive sizing, dynamic vs. leakage power, and deploy Multi-Vt (HVT/SVT/LVT) cell swapping.',
    xpReward: 50,
    starThresholds: [20, 38, 50],
    pointsRequired: 440,
    duration: '~14 min',
    conceptExplanation: {
      summary:
        'Every chip design is governed by the three conflicting vectors of PPA: Power, Performance (clock frequency), and Area. During synthesis, the tool constantly balances these trade-offs. To speed up a critical path, the optimizer can upsize gates (e.g. from X1 to X4), but this increases silicon area and dynamic switching power ($P_{\\text{dyn}} = \\alpha \\cdot C \\cdot V^2 \\cdot f$). Modern sub-micron libraries provide Multi-Threshold Voltage (Multi-Vt) cell variants with identical physical footprints: Low-Vt (LVT) cells switch extremely fast but suffer from high sub-threshold leakage current; High-Vt (HVT) cells switch slower but have near-zero leakage; and Standard-Vt (SVT) cells provide a balanced middle ground. An expert synthesis strategy utilizes LVT cells strictly on timing-critical paths and swaps non-critical paths to HVT cells to minimize battery drain.',
      keyConcepts: [
        'The PPA Triangle: Increasing Performance (speed) almost always increases Area and Power consumption.',
        'Dynamic Power ($P_{\\text{dyn}} = \\alpha \\cdot C_{\\text{load}} \\cdot V_{\\text{DD}}^2 \\cdot f_{\\text{clk}}$): Dissipated when transistors charge and discharge capacitive nodes.',
        'Static Leakage Power ($P_{\\text{leak}} = I_{\\text{leak}} \\cdot V_{\\text{DD}}$): Power consumed continuously even when the chip is idle due to sub-threshold transistor leakage.',
        'Multi-Vt Strategy: Using fast, leaky Low-Vt (LVT) cells only where needed for timing closure, and swapping 80%+ of non-critical paths to low-leakage High-Vt (HVT) cells.',
        'Footprint Compatibility: LVT, SVT, and HVT variants of the same cell share the exact same physical LEF boundary, allowing post-layout zero-cost swapping.',
      ],
      whyItMatters:
        'In battery-powered smartphones and IoT devices, an uncontrolled synthesis run using all-LVT gates can drain the battery in hours even in standby mode.',
      beginnerAnalogy:
        'Think of Multi-Vt like sports cars versus electric commuter cars. Low-Vt (LVT) is a Formula 1 supercar: it accelerates blisteringly fast, but guzzles fuel (high leakage current). High-Vt (HVT) is a hybrid commuter car: it cruises at normal speed while using almost zero fuel. You only put the race car on the critical path!',
      beginnerTip:
        'Aim to keep 80% or more of your chip using HVT cells. Only use power-hungry LVT cells on the small percentage of paths that are failing timing.',
    },
    explorerData: {
      type: 'multi_vt_explorer',
      title: 'Multi-Vt Threshold Voltage Flavor Comparison (NAND2_X1)',
      flavors: [
        { flavor: 'LVT (Low-Vt)', delay: '32 ps', leakage: '120 nW', usage: 'Timing-critical paths only (10–15% of chip)' },
        { flavor: 'SVT (Standard-Vt)', delay: '48 ps', leakage: '18 nW', usage: 'Balanced paths with moderate slack' },
        { flavor: 'HVT (High-Vt)', delay: '72 ps', leakage: '2.1 nW', usage: 'Non-critical paths with ample slack (70–80% of chip)' },
      ],
    },
    labData: {
      type: 'ppa_optimization_bench',
      instructions: 'A 5-stage datapath has +350 ps of positive timing slack but exceeds the total leakage power budget by 45%. Swap non-critical path cells from LVT to HVT to meet the leakage budget without inducing negative setup slack.',
      targetGoal: 'Reduce leakage power by > 50% while maintaining setup slack >= 0 ps.',
    },
    quizData: [
      {
        question: 'Why do synthesis engineers prefer to use High-Vt (HVT) standard cells on paths that have plenty of positive timing slack?',
        options: [
          'HVT cells have significantly lower static sub-threshold leakage power without jeopardizing overall chip clock frequency',
          'HVT cells operate without any supply voltage',
          'HVT cells run 10x faster than Low-Vt cells',
          'HVT cells do not require metal interconnect wires',
        ],
        correctIndex: 0,
        explanation: 'Because non-critical paths have surplus timing slack, the slower switching speed of HVT cells does not cause timing violations, while their higher threshold voltage slashes leakage current by up to 50x.',
      },
      {
        question: 'If a designer doubles the clock frequency (f) and doubles the load capacitance (C) of a digital block, what happens to its dynamic power consumption (Pdyn)?',
        options: [
          'Dynamic power quadruples (increases by 4x), because Pdyn is directly proportional to C · f',
          'Dynamic power remains completely unchanged',
          'Dynamic power is cut in half',
          'Dynamic power decreases exponentially',
        ],
        correctIndex: 0,
        explanation: 'Dynamic power formula is $P_{\\text{dyn}} = \\alpha \\cdot C \\cdot V^2 \\cdot f$. Doubling both $C$ and $f$ scales power by $2 \\times 2 = 4\\times$.',
      },
    ],
  },

  // ─── LEVEL 13: STATIC TIMING ANALYSIS (STA) IN SYNTHESIS ───────────────────
  {
    id: 'syn-13',
    order: 13,
    title: 'Static Timing Analysis (STA)',
    topic: 'Setup Slack, Arrival Time, Required Time & Critical Timing Paths',
    description:
      'Learn the mathematical engine that certifies chip speed! Trace register-to-register paths, calculate Data Arrival Time vs. Data Required Time, and evaluate Setup Slack ($WNS \\ge 0$).',
    xpReward: 50,
    starThresholds: [20, 38, 50],
    pointsRequired: 490,
    duration: '~14 min',
    conceptExplanation: {
      summary:
        'Static Timing Analysis (STA) is the exhaustive verification method used by synthesis and physical design tools to prove that a circuit meets its target clock frequency under all operational conditions without needing simulation testbenches. STA decomposes the design into timing paths, the most common being Register-to-Register paths (launch flip-flop to capture flip-flop). For setup time compliance, data launched at clock edge $T_0$ must propagate through clock-to-Q ($T_{\\text{clk}\\rightarrow\\text{Q}}$) and combinational logic ($T_{\\text{comb}}$) to arrive at the capture flip-flop before the next clock edge ($T_{\\text{period}}$) minus setup time ($T_{\\text{setup}}$) and uncertainty ($T_{\\text{unc}}$). The difference between Required Time and Arrival Time is Slack ($\\text{Slack} = \\text{Required Time} - \\text{Arrival Time}$). A positive slack indicates timing is satisfied; negative slack represents a timing violation (Worst Negative Slack, WNS < 0).',
      keyConcepts: [
        'Register-to-Register Path: From launch flip-flop clock pin, through launch DFF, through combinational gates, to capture DFF data pin.',
        'Data Arrival Time (AT): $\\text{AT} = T_{\\text{launch\\_clk}} + T_{\\text{clk}\\rightarrow\\text{Q}} + T_{\\text{comb\\_delay}}$.',
        'Data Required Time (RT): $\\text{RT} = T_{\\text{period}} + T_{\\text{capture\\_clk}} - T_{\\text{setup}} - T_{\\text{uncertainty}}$.',
        'Setup Timing Slack: $\\text{Slack} = \\text{RT} - \\text{AT}$. Must be $\\ge 0$ for error-free synchronous operation.',
        'WNS & TNS: Worst Negative Slack (the single worst path slack) and Total Negative Slack (the sum of all negative slacks in the design).',
      ],
      whyItMatters:
        'A single timing violation on a critical path means the chip cannot run at its target frequency. Synthesis uses STA continuously to guide gate sizing and logic restructuring.',
      beginnerAnalogy:
        'Think of STA like calculating whether an airplane flight will land on time before the connecting flight gates close. If your flight arrives at 3:15 PM (Arrival Time) and your connecting flight gate closes at 3:30 PM (Required Time), you have +15 minutes of positive slack! If you arrive at 3:35 PM, your slack is -5 minutes and you miss your connection!',
      beginnerTip:
        'Slack >= 0 is the magic number of digital design. If Worst Negative Slack (WNS) is negative, your chip will experience bit errors at that clock frequency.',
    },
    explorerData: {
      type: 'sta_path_analyzer',
      title: 'Register-to-Register Timing Path Slack Calculator',
      defaultValues: {
        clockPeriod: 2.0,      // ns (500 MHz)
        clkToQ: 0.25,          // ns
        combDelay: 1.20,       // ns
        setupTime: 0.15,       // ns
        uncertainty: 0.10,     // ns
      },
      formulas: {
        arrivalTime: 'Tclk_q + Tcomb = 0.25 + 1.20 = 1.45 ns',
        requiredTime: 'Tperiod - Tsetup - Tunc = 2.00 - 0.15 - 0.10 = 1.75 ns',
        slack: 'Required - Arrival = 1.75 - 1.45 = +0.30 ns (TIMING MET)',
      },
    },
    labData: {
      type: 'timing_closure_lab',
      instructions: 'A critical datapath has an arrival time of 2.15 ns against a required time of 1.90 ns (Slack = -0.25 ns, violating timing!). Upsize critical path logic buffers to reduce combinational delay by 350 ps and achieve timing closure.',
      targetGoal: 'Convert negative slack (WNS = -0.25 ns) into positive slack (WNS >= +0.10 ns).',
    },
    quizData: [
      {
        question: 'If a register-to-register path has a Data Arrival Time of 1.85 ns and a Data Required Time of 1.60 ns, what is the setup slack and what does it indicate?',
        options: [
          'Slack = -0.25 ns; it indicates a timing violation where data arrives too late, causing potential bit corruption',
          'Slack = +0.25 ns; timing is comfortably met',
          'Slack = 0.00 ns; the path is running at exactly the speed of light',
          'Slack = +3.45 ns; the clock period can be immediately doubled',
        ],
        correctIndex: 0,
        explanation: '$\\text{Slack} = \\text{Required Time} - \\text{Arrival Time} = 1.60 - 1.85 = -0.25\\text{ ns}$. Because slack is negative, data arrives 250 ps after the setup window closes, causing a setup timing violation.',
      },
      {
        question: 'What is the definition of Worst Negative Slack (WNS) in a static timing analysis report?',
        options: [
          'The slack of the most violating (most negative) timing path across the entire design',
          'The average power consumed by all registers during negative clock edges',
          'The total number of unplaced standard cells in the netlist',
          'The maximum delay through the reset network',
        ],
        correctIndex: 0,
        explanation: 'WNS represents the worst violation in the chip. If WNS is 0 or positive, all timing paths in that clock domain have satisfied their setup requirements.',
      },
    ],
  },

  // ─── LEVEL 14: DFT SCAN INSERTION & SILICON ARCHITECT CAPSTONE ─────────────
  {
    id: 'syn-14',
    order: 14,
    title: 'The Silicon Architect Capstone',
    topic: 'Design for Testability (DFT), Scan Chains & Final Netlist Handoff',
    description:
      'The ultimate synthesis milestone! Replace standard flip-flops with Scan DFFs, stitch scan chains for manufacturing testability, analyze Quality of Results (QoR) reports, and export the certified gate-level netlist.',
    xpReward: 60,
    starThresholds: [24, 45, 60],
    pointsRequired: 540,
    duration: '~15 min',
    conceptExplanation: {
      summary:
        'In the final stage of synthesis, two critical operations occur: Design for Testability (DFT) insertion and Final Quality of Results (QoR) Signoff. When silicon chips are manufactured on silicon wafers, physical defects (dust particles, metal voids, oxide shorts) can render individual transistors defective. Standard sequential circuits are impossible to test exhaustively because internal registers cannot be observed directly. DFT solves this by replacing standard D flip-flops with Scan Flip-Flops (SDFF), which feature a Scan-In (SI), Scan-Enable (SE), and Scan-Out (SO) port. In test mode, all flip-flops are chained together into a giant shift register (Scan Chain), allowing Automated Test Equipment (ATE) to shift in test patterns (ATPG) and capture manufacturing faults (stuck-at-0 and stuck-at-1 faults) with > 99% fault coverage. Once DFT is complete, the synthesis engineer reviews Quality of Results (QoR) reports for timing, area, and power, certifies the design, and exports the golden gate-level Verilog netlist (`design_synth.v`) for downstream Floorplanning.',
      keyConcepts: [
        'Manufacturing Faults vs Design Bugs: Functional simulation catches design bugs; DFT catches physical silicon manufacturing defects.',
        'Scan Flip-Flop (SDFF): A standard DFF augmented with a 2:1 multiplexer on the D input controlled by Scan-Enable (SE).',
        'Functional Mode vs Scan Test Mode: When SE = 0, the chip operates normally; when SE = 1, registers form a continuous serial shift chain.',
        'Stuck-at Fault Models: Simulates whether an internal silicon wire is permanently shorted to ground (stuck-at-0) or VDD (stuck-at-1).',
        'Quality of Results (QoR) Review: Verifying that WNS >= 0, total cell area is within budget, leakage power is legal, and no unmapped GTECH gates remain.',
        'Netlist Handoff: Delivering `design_synth.v` and updated SDC constraints to Kingdom 3 (Floorplanning).',
      ],
      whyItMatters:
        'A chip without DFT scan chains cannot be tested after fabrication. Shipping untested chips leads to shipping defective silicon to customers.',
      beginnerAnalogy:
        'Think of DFT scan chains like adding diagnostic ports and check-engine sensors to a car. After the car rolls off the factory assembly line, the technician plugs in an OBD scanner to test every single piston and wire in 10 seconds before shipping the car to the customer!',
      beginnerTip:
        'Design for Testability isn\'t optional: without scan chains, an ASIC with 10 million transistors would be completely impossible to test for manufacturing defects!',
    },
    explorerData: {
      type: 'dft_scan_chain_visualizer',
      title: 'Scan Chain Insertion & Fault Coverage Architecture',
      dftModes: [
        { mode: 'Normal Functional Mode (SE = 0)', behavior: 'Each flip-flop samples its upstream combinational datapath logic on the clock edge.' },
        { mode: 'Scan Shift Mode (SE = 1)', behavior: 'Flip-flops disconnect from datapath and form a serial shift register: SI -> DFF1 -> DFF2 -> DFF3 -> SO.' },
        { mode: 'Scan Capture Mode', behavior: 'Applies test vector to combinational logic and captures response in one clock cycle to detect stuck-at faults.' },
      ],
    },
    labData: {
      type: 'synthesis_capstone_signoff',
      instructions: 'Review the comprehensive synthesis sign-off report for the top-level ASIC core: verify 100% scan chain stitching, resolve the remaining fanout violation, confirm WNS >= 0, and certify netlist handoff.',
      targetGoal: 'Achieve Quality of Results (QoR) certification and export the golden gate-level netlist.',
    },
    quizData: [
      {
        question: 'Why do ASIC engineers replace standard D flip-flops with Scan D flip-flops (SDFF) during synthesis?',
        options: [
          'To connect all internal registers into a serial shift chain during factory testing, enabling automated test equipment to detect physical manufacturing defects',
          'To make the flip-flops run at double the clock frequency',
          'To reduce the total silicon area of the registers',
          'To allow the chip to be reprogrammed like an FPGA',
        ],
        correctIndex: 0,
        explanation: 'Scan flip-flops enable testability. In test mode (SE = 1), registers form a shift register allowing test patterns to be loaded into any internal state node and responses read out to catch stuck-at hardware defects.',
      },
      {
        question: 'What is the primary indicator of successful timing closure in a synthesis Quality of Results (QoR) summary report?',
        options: [
          'Worst Negative Slack (WNS) is greater than or equal to 0.0 ps with zero setup timing violations',
          'The number of cells in the netlist exactly equals 1,000',
          'Total power consumption is exactly zero milliwatts',
          'The Verilog source file size is less than 10 kilobytes',
        ],
        correctIndex: 0,
        explanation: 'WNS $\\ge 0$ proves mathematically that all critical timing paths meet their setup requirements under the specified clock frequency, clock uncertainty, and I/O constraints.',
      },
    ],
  },
];

/**
 * Helper to fetch synthesis level data by level ID (e.g. 'syn-1' through 'syn-14').
 */
export function getSynthesisLevelData(levelId) {
  return SYNTHESIS_LEVELS.find((l) => l.id === levelId) || null;
}
