/**
 * synthesisLevelsData.js
 * =======================
 * Comprehensive 14-Level Curriculum and Interactive Data for Synthesis Kingdom.
 * Focused on: What is a PDK, every ASIC Synthesis & Foundry file type, and how
 * Synthesis transforms RTL + PDK + Constraints into verified Gate-Level Netlists.
 *
 * Curriculum Map:
 * 1.  syn-1:  Enter the Silicon Foundry — Synthesis & Its File Ecosystem
 * 2.  syn-2:  What is a PDK? — Process Design Kits, Nodes & Folder Anatomy
 * 3.  syn-3:  Design Input Files — Synthesizable RTL (.v / .sv) vs. Testbenches
 * 4.  syn-4:  Foundry Device Physics — SPICE Models (.sp / .mod) & PVT Corners
 * 5.  syn-5:  Standard-Cell Libraries — Cell Naming, Drive Strengths & Multi-View Files
 * 6.  syn-6:  Liberty Timing & Power Files (.lib / .db) — NLDM Lookup Tables
 * 7.  syn-7:  Physical Library Files (.lef) — Tech LEF vs. Cell LEF Abstracts
 * 8.  syn-8:  Interconnect & Parasitic Files — WLM, .itf, .tlup, .captable & .spef
 * 9.  syn-9:  Design Constraint Files (.sdc) — Clocks, I/O Delays & DRC Limits
 * 10. syn-10: Power Intent Files (.upf / .cpf) — Domains, Isolation & Level Shifters
 * 11. syn-11: Backend PDK & Signoff Files — .gds, .oas, .cdl, DRC/LVS & Layer Maps
 * 12. syn-12: Synthesis Execution — Tcl Run Scripts (.tcl), GTECH & Cell Mapping
 * 13. syn-13: Synthesis Output Files & Reports — Gate .v, .sdf, .ddc & QoR Reports
 * 14. syn-14: Silicon Foundry Capstone — Complete File-to-Netlist Handoff
 */

export const SYNTHESIS_LEVELS = [
  // ─── LEVEL 1: SYNTHESIS & ITS FILE ECOSYSTEM ───────────────────────────────
  {
    id: 'syn-1',
    order: 1,
    title: 'Enter the Silicon Foundry',
    topic: 'ASIC Synthesis Flow & The Complete File Ecosystem',
    description:
      'Discover what logic synthesis does and meet the 3 pillars of files it connects: your RTL design files, the foundry PDK/cell libraries, and your timing constraints.',
    xpReward: 35,
    starThresholds: [12, 24, 35],
    pointsRequired: 0,
    duration: '~8 min',
    conceptExplanation: {
      summary:
        'Logic synthesis is the automated translation step that turns your human-readable Verilog RTL code into a physical gate-level netlist made of real silicon standard cells. A silicon factory (foundry) cannot manufacture abstract code like `assign y = a + b;`—it needs specific logic gates (`NAND2`, `XOR2`, `DFF`) from a foundry library. To bridge software and silicon, a synthesis tool combines three file groups: (1) Designer RTL inputs (`.v`/`.sv`), (2) Foundry Library & Technology files (`.lib`/`.db`, `.lef`), and (3) Timing/Power Constraints (`.sdc`, `.upf`). It outputs a gate-level Verilog netlist, timing delays (`.sdf`), and Quality of Results (`.rpt`) reports for Floorplanning.',
      keyConcepts: [
        'What Synthesis Does: Translates behavioral RTL into structural, library-specific logic gates while meeting speed, area, and power targets.',
        'The 3 Mandatory Inputs: Design RTL (`.v`/`.sv`), Target Standard-Cell Library (`.lib`/`.db`), and Design Constraints (`.sdc`).',
        '3 Internal Compilation Stages: Translation (RTL -> generic GTECH), Boolean Optimization, and Technology Mapping (GTECH -> Foundry Cells).',
        'Key Synthesis Outputs: Gate-level netlist (`_synth.v`), mapped constraints (`_mapped.sdc`), delay file (`.sdf`), and reports (`.rpt`).',
      ],
      whyItMatters:
        'Every downstream physical design stage—Floorplanning, Placement, CTS, and Routing—depends on the gate-level netlist and files produced during synthesis.',
      beginnerAnalogy:
        'Think of synthesis like turning a chef’s recipe into a factory meal kit. Your Verilog RTL is the recipe ("make a sandwich"), the foundry PDK/.lib is the catalog of available ingredients & prep times, the SDC constraint is the delivery deadline ("ready in 10 minutes"), and the gate netlist is the exact step-by-step packing list sent to the assembly line!',
      beginnerTip:
        'Always remember the Golden Triangle of Synthesis Inputs: RTL (.v) = What it does; Liberty (.lib) = What bricks exist; SDC (.sdc) = How fast it must run.',
    },
    explorerData: {
      type: 'file_ecosystem_pipeline',
      title: 'The Synthesis File Ecosystem: Inputs → Engine → Outputs',
      stages: [
        {
          id: 'design_inputs',
          name: '1. Designer Inputs',
          icon: '📝',
          badge: 'What You Write',
          items: ['RTL Code (.v / .sv)', 'RTL Filelist (filelist.f)', 'Constraints (.sdc)', 'Power Intent (.upf)'],
          description: 'Files authored by the RTL and ASIC design team describing hardware behavior, clock speeds, and power domains.',
        },
        {
          id: 'foundry_pdk',
          name: '2. Foundry PDK & Libraries',
          icon: '🏭',
          badge: 'From the Fab',
          items: ['Liberty Timing (.lib / .db)', 'Tech & Cell LEF (.lef)', 'Parasitic Tech (.tlup / .captable)'],
          description: 'Files delivered by the semiconductor foundry or library vendor describing real gate delays, areas, and metal layers.',
        },
        {
          id: 'synth_engine',
          name: '3. Synthesis Compiler',
          icon: '⚙️',
          badge: 'Tcl-Driven',
          items: ['run_synth.tcl', 'Elaboration (GTECH)', 'Logic Optimization', 'Technology Mapping'],
          description: 'Tools like Design Compiler, Genus, or Yosys read inputs via Tcl scripts and map RTL to optimal standard cells.',
        },
        {
          id: 'synth_outputs',
          name: '4. Synthesis Outputs',
          icon: '📦',
          badge: 'Handoff Package',
          items: ['Gate Netlist (_synth.v)', 'Mapped SDC (_mapped.sdc)', 'Timing Delays (.sdf)', 'QoR Reports (.rpt)'],
          description: 'Verified deliverables handed off to Verification (Gate-Level Sim) and Physical Design (Floorplanning).',
        },
      ],
    },
    labData: {
      type: 'synthesis_input_bundle',
      instructions: 'Select ONLY the 3 mandatory input files required by a basic logic synthesis run (leave out simulation testbenches and final mask GDSII files).',
      targetGoal: 'Select RTL (.v), Liberty (.lib), and Constraints (.sdc) without adding wrong-stage files.',
    },
    quizData: [
      {
        question: 'Which three primary files are mandatory inputs to run basic ASIC logic synthesis?',
        options: [
          'Verilog Testbench (_tb.v), DRC ruledeck (.drc), and DEF floorplan (.def)',
          'Synthesizable RTL (.v), Standard-Cell Liberty Library (.lib/.db), and Design Constraints (.sdc)',
          'OASIS mask file (.oas), LVS netlist (.cdl), and VCD waveform (.vcd)',
          'GDSII layout (.gds), SPICE transistor netlist (.sp), and PCB schematic',
        ],
        correctIndex: 1,
        explanation: 'Synthesis needs RTL (.v) for logic behavior, Liberty (.lib/.db) for available standard-cell timing/area/power models, and SDC (.sdc) for clock and timing targets.',
      },
      {
        question: 'What is the primary hardware file generated by synthesis and passed forward to Floorplanning?',
        options: [
          'A raw SPICE differential-equation file',
          'A photolithography GDSII mask file ready for wafer fabrication',
          'A structural gate-level Verilog netlist containing instantiated foundry standard cells',
          'A behavioral Verilog testbench containing $display statements',
        ],
        correctIndex: 2,
        explanation: 'Synthesis outputs a structural gate-level netlist (e.g., `chip_synth.v`) made of physical library gates (`NAND2_X1`, `DFF_X1`, etc.) wired together.',
      },
    ],
  },

  // ─── LEVEL 2: WHAT IS A PDK? ───────────────────────────────────────────────
  {
    id: 'syn-2',
    order: 2,
    title: 'What is a PDK?',
    topic: 'Process Design Kits (PDKs), Foundry Nodes & Folder Anatomy',
    description:
      'Step inside a real semiconductor Process Design Kit (PDK). Learn what a PDK actually is, how process nodes work, and how PDK files split into Frontend vs. Backend views.',
    xpReward: 35,
    starThresholds: [12, 24, 35],
    pointsRequired: 30,
    duration: '~9 min',
    conceptExplanation: {
      summary:
        'A Process Design Kit (PDK) is the official package of files provided by a semiconductor foundry (like TSMC, SkyWater, Samsung, or GlobalFoundries) that models a specific manufacturing technology node—such as 130nm planar CMOS, 28nm CMOS, or 5nm FinFET. Think of the PDK as the bridge between silicon physics and EDA software: it tells your tools what transistors exist, how fast they switch, how thick metal wires are, and what minimum spacings the factory laser can print. Inside any PDK directory (like `sky130A/`), files divide cleanly into Base Process/Tech files (`models/` SPICE, `tech/` LEF & DRC/LVS rules) and Pre-built IP/Cell Libraries (`libs.ref/` containing `.lib`, `.lef`, `.v`, `.cdl`, `.gds`).',
      keyConcepts: [
        'What is a PDK?: A foundry-delivered collection of device models, design rules, interconnect stack files, and layer maps for one process node.',
        'Process Nodes: Historical gate-length labels (180nm, 130nm, 28nm planar; 16nm/7nm FinFET; 3nm/2nm GAAFET). Each node requires its own PDK.',
        'Frontend PDK Files: Used by Synthesis & Simulation — Liberty timing (`.lib`), Verilog cell models (`.v`), and SPICE characterization models (`.sp`/`.mod`).',
        'Backend PDK Files: Used by Place & Route & Signoff — Tech LEF (`tech.lef`), Cell LEF (`.lef`), DRC/LVS ruledecks, and GDSII layer maps (`.map`).',
        'PDK vs. Customer RTL: The foundry gives you the PDK; your engineering team writes the RTL and uses synthesis to map RTL onto that PDK.',
      ],
      whyItMatters:
        'Without a PDK, an EDA tool has zero knowledge of silicon physics. Mixing files from two different PDKs (e.g., 130nm LEF with 28nm .lib) causes catastrophic tapeout failure.',
      beginnerAnalogy:
        'Imagine building a house in two different cities: an earthquake zone with strict steel rules vs. a desert town with wood rules. A PDK is the city’s complete Builder’s Rulebook + Material Catalog—it specifies exact brick sizes, wire thickness codes, and safety inspections for that specific factory!',
      beginnerTip:
        'A PDK is NOT a single file—it is an entire folder hierarchy (`libs.tech/` for bare wafer rules + `libs.ref/` for standard-cell libraries).',
    },
    explorerData: {
      type: 'pdk_folder_explorer',
      title: 'Interactive Foundry PDK Directory Explorer (foundry_130nm_pdk/)',
      folders: [
        {
          id: 'spice_dir',
          path: 'libs.tech/ngspice/models/',
          file: 'sky130_tt.spice / .mod',
          stage: 'Library Characterization',
          usedBySynthesis: 'No (Indirect via .lib)',
          desc: 'Transistor I-V and C-V physics equations (BSIM4/FinFET). Used to simulate individual gates and generate .lib tables.',
        },
        {
          id: 'lib_dir',
          path: 'libs.ref/sc_hd/lib/',
          file: 'sc_hd__tt_025C_1v80.lib',
          stage: 'Logic Synthesis & STA',
          usedBySynthesis: 'YES — Primary Timing & Power Input',
          desc: 'Pre-characterized gate delay, input capacitance, setup/hold, and power lookup tables for every standard cell.',
        },
        {
          id: 'lef_dir',
          path: 'libs.ref/sc_hd/lef/',
          file: 'tech.lef + sc_hd.lef',
          stage: 'Physical Synthesis & P&R',
          usedBySynthesis: 'YES (Physical-Aware Mode)',
          desc: 'Tech LEF defines metal layers & pitches; Cell LEF defines gate bounding boxes, pin shapes, and routing blockages (OBS).',
        },
        {
          id: 'rc_dir',
          path: 'libs.tech/parasitics/',
          file: 'node_130nm.tlup / .captable',
          stage: 'Physical Synthesis & P&R',
          usedBySynthesis: 'YES (Wire RC Estimation)',
          desc: 'Interconnect resistance and capacitance tables derived from metal thickness and oxide insulation spacing.',
        },
        {
          id: 'signoff_dir',
          path: 'libs.tech/calibre/',
          file: 'drc_rules.svrf / lvs_rules.svrf / .map',
          stage: 'Tapeout Physical Signoff',
          usedBySynthesis: 'No (Post-Routing Signoff Only)',
          desc: 'Manufacturing geometry checks (DRC), schematic comparison rules (LVS), and GDSII layer numbers checked before fab tapeout.',
        },
      ],
    },
    labData: {
      type: 'pdk_role_sorter',
      instructions: 'Inspect each PDK artifact and assign it to the exact ASIC stage that consumes it directly.',
      targetGoal: 'Correctly classify all 5 PDK artifacts (Liberty .lib, Tech LEF, SPICE .mod, DRC Runset, GDS Layer Map).',
    },
    quizData: [
      {
        question: 'What is a Process Design Kit (PDK) in ASIC semiconductor design?',
        options: [
          'A software compiler that converts Python scripts into Verilog RTL',
          'A printed circuit board (PCB) soldering guide for packaged chips',
          'An automated testbench generator for functional verification',
          'A foundry-supplied collection of transistor models, technology rules, layer definitions, and cell views for a specific manufacturing node',
        ],
        correctIndex: 3,
        explanation: 'A PDK bridges semiconductor fabrication physics with EDA tools by supplying process-specific device models, metal stack info, DRC/LVS rules, and standard-cell libraries.',
      },
      {
        question: 'Why are PDK files split into Frontend views and Backend views?',
        options: [
          'Frontend files only describe PMOS transistors and Backend files only describe NMOS transistors',
          'Frontend tools (Synthesis/STA) need logical/timing abstractions (.lib, .v), while Backend tools (P&R/Signoff) need physical geometry and fab rules (.lef, .drc, .gds)',
          'Foundries split them solely to compress files into smaller ZIP archives',
          'Frontend files are free while Backend files can only run on Windows',
        ],
        correctIndex: 1,
        explanation: 'Logic synthesis works with Boolean functions, pin capacitances, and timing tables (.lib/.v), whereas physical layout tools work with micron coordinates, metal tracks, and mask polygons (.lef/.drc/.gds).',
      },
    ],
  },

  // ─── LEVEL 3: DESIGN INPUT — SYNTHESIZABLE RTL (.V / .SV) ──────────────────
  {
    id: 'syn-3',
    order: 3,
    title: 'Design Input Files: RTL (.v / .sv)',
    topic: 'Synthesizable Verilog/SystemVerilog vs. Simulation Testbenches',
    description:
      'Examine the designer’s primary input file: RTL (.v / .sv) and file manifests (filelist.f). Learn why testbench code (`initial`, `#delay`, `$display`) fails synthesis.',
    xpReward: 35,
    starThresholds: [12, 24, 35],
    pointsRequired: 65,
    duration: '~9 min',
    conceptExplanation: {
      summary:
        'Your chip design enters synthesis as Register-Transfer Level (RTL) source files—most commonly Verilog (`.v`), SystemVerilog (`.sv`), or VHDL (`.vhd`), often listed in a manifest file called `filelist.f`. However, not all valid Verilog is hardware! Verification engineers write **Testbench files (`*_tb.v`)** using software-like commands (`initial begin`, `#10` delays, `$display`, `$finish`, `force`, `real`) to simulate waveforms. A silicon foundry cannot build a `#10ns` time delay out of thin air—real delays come from physical gates! Therefore, synthesis tools strictly accept **Synthesizable RTL** (`module`, `input`/`output`, `assign`, `always_ff`/`always @(posedge clk)`, `always_comb`/`always @(*)`) and reject or ignore non-synthesizable simulation constructs.',
      keyConcepts: [
        'Synthesizable RTL (`.v` / `.sv`): Describes registers, muxes, adders, and Boolean logic that map directly to flip-flops and gates.',
        'Simulation Testbench (`_tb.v`): Generates clock/stimulus waveforms and prints logs (`$display`, `$monitor`). NEVER fed into synthesis!',
        'Filelist Manifest (`filelist.f`): A plain text list of all RTL module paths (`+incdir+`, `-f`, `.v`/`.sv` files) passed to the synthesis script.',
        'Non-Synthesizable Constructs: `#delay` timing controls, `initial` blocks (in ASICs), `$display`/`$finish`, file I/O (`$fopen`), and `while` loops with unknown bounds.',
        'Top Module Selection: Synthesis must be told which module in the hierarchy is the `TOP` chip/block to elaborate.',
      ],
      whyItMatters:
        'Accidentally feeding a testbench file or non-synthesizable `#delay` into synthesis immediately halts compilation or produces broken hardware that behaves differently in silicon than in simulation.',
      beginnerAnalogy:
        'Think of Synthesizable RTL as the architectural blueprints for an airplane, while a Testbench (`_tb.v`) is the wind tunnel test simulator! You don’t weld the wind tunnel fan onto the airplane’s wing before takeoff—you only send the airplane blueprints to the factory.',
      beginnerTip:
        'When reading a Verilog file: if you see `#10`, `initial`, or `$display`, you are looking at a simulation testbench or non-synthesizable code, NOT real ASIC hardware!',
    },
    explorerData: {
      type: 'rtl_file_inspector',
      title: 'RTL Source (.v) vs. Testbench (_tb.v) vs. filelist.f Inspector',
      files: [
        {
          id: 'rtl',
          name: 'counter_top.v',
          badge: 'Synthesizable RTL',
          accepted: true,
          code: `module counter_top (\n  input  wire       clk,\n  input  wire       rst_n,\n  output reg  [3:0] count\n);\n  always @(posedge clk or negedge rst_n) begin\n    if (!rst_n) count <= 4'b0000;\n    else        count <= count + 4'd1;\n  end\nendmodule`,
          note: 'Maps cleanly to 4 D Flip-Flops + 4-bit Adder logic in synthesis.',
        },
        {
          id: 'tb',
          name: 'counter_tb.v',
          badge: 'Testbench (DO NOT SYNTHESIZE)',
          accepted: false,
          code: `module counter_tb;\n  reg clk = 0;\n  always #5 clk = ~clk; // #5 delay NOT hardware!\n  initial begin\n    $monitor("t=%0t count=%d", $time, count);\n    #100 $finish;\n  end\nendmodule`,
          note: 'Contains #5 time delays, initial blocks, and $monitor/$finish—used only in simulator!',
        },
        {
          id: 'flist',
          name: 'filelist.f',
          badge: 'RTL Manifest File',
          accepted: true,
          code: `+incdir+./rtl/include\n./rtl/alu_core.sv\n./rtl/reg_bank.sv\n./rtl/counter_top.v`,
          note: 'Lists include directories and RTL files in dependency order so synthesis reads the whole design.',
        },
      ],
    },
    labData: {
      type: 'rtl_sanitizer',
      instructions: 'A junior engineer mixed simulation lines into `design_input.v`. Click to remove/comment out ALL 3 non-synthesizable lines so the synthesis parser compiles cleanly.',
      targetGoal: 'Flag all 3 simulation-only constructs (`initial`, `#10`, `$display`) while keeping real hardware lines enabled.',
    },
    quizData: [
      {
        question: 'Why must a Verilog testbench (`*_tb.v`) NEVER be included in the synthesis `read_verilog` input list?',
        options: [
          'Testbenches contain proprietary foundry DRC rules',
          'Testbenches are written in C++ instead of Verilog',
          'Testbenches contain non-synthesizable simulation constructs like `#delay`, `initial`, and `$finish` that cannot be built from physical silicon gates',
          'Synthesis tools erase all signals inside a testbench automatically',
        ],
        correctIndex: 2,
        explanation: 'Constructs like `#5`, `initial`, and `$monitor` are simulator commands for creating stimuli and printing logs—no physical logic gate can implement `#5ns` delay reliably.',
      },
      {
        question: 'What is the purpose of a `filelist.f` file in an ASIC synthesis project?',
        options: [
          'It provides an organized list of RTL file paths and `+incdir+` include folders for the synthesis tool to read',
          'It stores the final routed metal polygons of the chip',
          'It replaces the foundry Liberty (.lib) timing library',
          'It measures static leakage power on the fabricated wafer',
        ],
        correctIndex: 0,
        explanation: 'Large chips contain hundreds of `.v`/`.sv` files. A `filelist.f` manifest lists include paths and RTL files cleanly for both simulation and synthesis scripts.',
      },
    ],
  },

  // ─── LEVEL 4: FOUNDRY DEVICE PHYSICS — SPICE MODELS & PVT CORNERS ──────────
  {
    id: 'syn-4',
    order: 4,
    title: 'SPICE Models & PVT Corners',
    topic: 'Transistor Models (.sp / .mod / .scs) & Process-Voltage-Temperature Corners',
    description:
      'Explore the lowest-level physics files inside a PDK: SPICE compact models (.sp/.mod/.scs). Learn how PVT corners work and why SPICE creates .lib files instead of running in synthesis.',
    xpReward: 40,
    starThresholds: [15, 28, 40],
    pointsRequired: 100,
    duration: '~10 min',
    conceptExplanation: {
      summary:
        'At the heart of every PDK sit **SPICE Device Model files** (`.sp`, `.mod`, `.scs` for Cadence Spectre, or `.pm`). These contain complex BSIM4 or BSIM-CMG physics equations describing how electrons flow through a single NMOS or PMOS transistor across changing **PVT Corners**: **Process** (`SS` Slow-Slow, `TT` Typical, `FF` Fast-Fast wafer variation), **Voltage** (supply droop or overshoot), and **Temperature** (`-40°C` freezing cold to `+125°C` hot chip). Solving SPICE differential equations is extraordinarily accurate but way too slow for a chip with 10 million gates. So foundry characterization teams run SPICE on each standard cell one time across each PVT corner to generate fast **Liberty (`.lib`)** tables for synthesis!',
      keyConcepts: [
        'SPICE Models (`.sp` / `.mod` / `.scs`): Analog transistor equations (BSIM4/FinFET) inside the PDK modeling exact current, capacitance, and threshold voltage.',
        'Why Synthesis Ignores `.sp`: Running SPICE on millions of gates would take months per run. Synthesis reads pre-characterized `.lib` tables instead.',
        'PVT Corners (Process, Voltage, Temperature): Chips must work across wafer manufacturing spread (`SS`/`TT`/`FF`), voltage drop, and heat.',
        'Worst-Case Setup Corner (`SS` + Low Voltage + High Temp): Transistors switch slowest here—used to verify maximum clock speed!',
        'Worst-Case Hold Corner (`FF` + High Voltage + Low Temp): Transistors switch fastest here—used to verify signals don’t race too fast!',
      ],
      whyItMatters:
        'Choosing the wrong PVT corner `.lib` during synthesis can ship a chip that passes tests in your cool lab at `TT 25°C` but crashes inside a customer’s hot phone at `SS 125°C`.',
      beginnerAnalogy:
        'Think of SPICE models like crash-test physics simulations for a single car tire in a laboratory. Once the tire lab finishes testing in snow, rain, and desert heat (PVT corners), they publish a simple 1-page Speed & Braking Rating Chart (`.lib`) so car designers don’t have to re-run physics fluid equations for every single vehicle!',
      beginnerTip:
        'Remember Setup = Slowest (`SS`, low V, hot T); Hold = Fastest (`FF`, high V, cold T, where FinFET/modern nodes also check cold temperature inversion!).',
    },
    explorerData: {
      type: 'pvt_spice_explorer',
      title: 'SPICE-to-Liberty PVT Corner Characterization Simulator',
      spiceSnippet: `.model nmos_svt nmos level=54 version=4.8\n+ vth0=0.42  u0=380  tox=2.1e-9\n+ cj=9.5e-4  cgso=1.8e-10`,
    },
    labData: {
      type: 'pvt_corner_challenge',
      instructions: 'Configure the worst-case Setup Timing Corner (slowest possible transistor switching) so synthesis guarantees your chip meets frequency in worst-case silicon.',
      targetGoal: 'Set Process = SS (Slow-Slow), Voltage = 0.90V (Low), and Temperature = 125°C (Hot).',
    },
    quizData: [
      {
        question: 'How are PDK SPICE model files (`.sp` / `.mod`) related to Liberty (`.lib`) files in ASIC synthesis?',
        options: [
          'SPICE files are converted from .lib files after routing finishes',
          'Library characterization tools simulate standard cells using SPICE models across PVT corners to generate the .lib lookup tables read by synthesis',
          'SPICE models define only metal wire colors for GUI layout viewers',
          'Synthesis reads .sp files directly during RTL elaboration and deletes .lib files',
        ],
        correctIndex: 1,
        explanation: 'SPICE is too slow for full-chip logic synthesis. Instead, foundry characterization tools run SPICE once per cell across PVT corners to build fast `.lib` lookup tables.',
      },
      {
        question: 'Which PVT corner combination produces the SLOWEST gate delays for worst-case Setup timing verification in standard planar CMOS?',
        options: [
          'Fast-Slow process (FS), Zero voltage (0V), Room temperature',
          'Fast-Fast process (FF), Maximum supply voltage (high V), Minimum temperature (cold T)',
          'Typical-Typical process (TT), Nominal voltage, Room temperature (25°C)',
          'Slow-Slow process (SS), Minimum supply voltage (low V), Maximum junction temperature (hot T)',
        ],
        correctIndex: 3,
        explanation: 'Weak transistors (`SS`), reduced supply voltage (lower drive current), and high temperature (increased lattice scattering resistance) make gates switch slowest—the hardest condition for Setup timing.',
      },
    ],
  },

  // ─── LEVEL 5: STANDARD-CELL LIBRARIES & MULTI-VIEW FILES ───────────────────
  {
    id: 'syn-5',
    order: 5,
    title: 'Standard-Cell Libraries & Views',
    topic: 'PDK vs. Standard-Cell Library, Naming Conventions & All Cell File Views',
    description:
      'Separate the PDK from the Standard-Cell Library! Inspect how one single gate (like NAND2_X1) is represented across 5 different file views, drive strengths, and Vt flavors.',
    xpReward: 40,
    starThresholds: [15, 28, 40],
    pointsRequired: 140,
    duration: '~10 min',
    conceptExplanation: {
      summary:
        'Beginners often confuse the **PDK** with the **Standard-Cell Library**, so let’s make it crystal clear: the **PDK** defines bare silicon transistors and metal rules, while a **Standard-Cell Library** (e.g., `sky130_fd_sc_hd` or `tsmc28_9t`) is a catalog of pre-designed logic gates (`INV`, `NAND2`, `NOR2`, `AOI21`, `MUX2`, `DFF`) drawn to a uniform row height (e.g., 7-track or 9-track) so they snap into neat rows. Every cell in that library is delivered as a synchronized **5-file bundle**: `.lib` (timing/power for synthesis), `.lef` (box & pins for P&R), `.v` (functional Verilog for Gate-Level Simulation), `.cdl` (transistor schematic for LVS), and `.gds` (full mask layout for tapeout). Cells also come in **Drive Strengths** (`_X1`, `_X2`, `_X4`, `_X8`) and **Threshold Voltages** (`HVT` low leakage, `SVT` balanced, `LVT` fastest).',
      keyConcepts: [
        'PDK vs. Cell Library: PDK = raw silicon process & transistors; Cell Library = finished logic bricks (NAND, DFF) built using that PDK.',
        'The 5 Views of One Cell: `.lib` (timing), `.lef` (outline/pins), `.v` (behavioral model), `.cdl` (transistor netlist), `.gds` (full layout).',
        'Uniform Row Height (e.g., 7T / 9T): Every cell shares the same height and top/bottom VDD/VSS rails so place-and-route tiles them seamlessly.',
        'Drive Strength (`_X1`, `_X2`, `_X4`, `_X8`): Scales transistor width—higher X drives heavy capacitive loads faster at the cost of area and input cap.',
        'Multi-Vt Flavors (`_HVT`, `_SVT`, `_LVT`): Identical footprint (`LEF`), different transistor doping—`LVT` is fast/leaky; `HVT` is slower/ultra-low-power.',
      ],
      whyItMatters:
        'Synthesis can only map your RTL to gates that actually exist in the Standard-Cell Library, and knowing all 5 file views prevents missing-file errors across synthesis, simulation, and layout.',
      beginnerAnalogy:
        'If the PDK is a woodworking factory’s wood types, saws, and safety laws, the Standard-Cell Library is an IKEA catalog of finished cabinets (`NAND2_X1`, `DFF_X2`). Each cabinet comes with 5 documents: Weight/Load Specs (`.lib`), Outer Dimensions (`.lef`), User Manual (`.v`), Screw Blueprint (`.cdl`), and Factory Mold (`.gds`)!',
      beginnerTip:
        'Notice that `NAND2_X1_HVT` and `NAND2_X1_LVT` have the exact same `.lef` dimensions, so synthesis/P&R can swap them in-place to save leakage power without moving anything!',
    },
    explorerData: {
      type: 'cell_five_views',
      title: 'One Standard Cell (NAND2_X1), Five Synchronized Library Files',
      views: [
        {
          id: 'lib',
          ext: '.lib (Liberty)',
          consumer: 'Synthesis & STA',
          snippet: `cell (NAND2_X1) {\n  area : 2.12;\n  pin(A) { capacitance : 0.0018; }\n  pin(Y) { timing() { cell_rise(...) } }\n}`,
          role: 'Gives synthesis exact cell area, pin capacitance, delay tables, and power numbers.',
        },
        {
          id: 'lef',
          ext: '.lef (Cell LEF)',
          consumer: 'Physical Synthesis & P&R',
          snippet: `MACRO NAND2_X1\n  SIZE 1.38 BY 2.72 ;\n  PIN A { PORT LAYER metal1 ; RECT ... }\n  OBS LAYER metal1 ; RECT ... END\nEND NAND2_X1`,
          role: 'Gives placement/routing tools the cell outline, pin locations, and metal keep-out zones.',
        },
        {
          id: 'v',
          ext: '.v (Cell Verilog)',
          consumer: 'Gate-Level Simulation (GLS)',
          snippet: `module NAND2_X1 (input A, B, output Y);\n  nand (Y, A, B);\n  specify (A => Y) = (0.04, 0.04); endspecify\nendmodule`,
          role: 'Lets Verilog simulators run the synthesized gate-level netlist and annotate `.sdf` delays.',
        },
        {
          id: 'cdl',
          ext: '.cdl (Circuit Netlist)',
          consumer: 'LVS Signoff Verification',
          snippet: `.SUBCKT NAND2_X1 A B Y VDD VSS\nMP1 Y A VDD VDD pmos W=0.6u L=0.13u\nMN1 Y A N1  VSS nmos W=0.3u L=0.13u\n.ENDS`,
          role: 'Transistor-level schematic checked by LVS against the extracted GDSII layout before tapeout.',
        },
        {
          id: 'gds',
          ext: '.gds (GDSII Layout)',
          consumer: 'Tapeout / Photomasks',
          snippet: `[Binary Polygon Stream]\nLayer 64/20: Diffusion | Layer 66/20: Poly\nLayer 68/20: Metal1    | Layer 67/44: Contact`,
          role: 'The complete microscopic silicon polygon blueprint merged at final chip tapeout.',
        },
      ],
    },
    labData: {
      type: 'stdlib_cell_selector',
      instructions: 'Select the optimal standard-cell drive strength & Vt flavor driving a 35 fF load: achieve delay <= 30 ps while keeping cell area <= 5.0 µm² and leakage <= 50 nW.',
      targetGoal: 'Pick the exact cell variant (`INV_X4` with `SVT` or `HVT`) meeting speed, area, and power limits simultaneously.',
    },
    quizData: [
      {
        question: 'Which standard-cell library file is used by Gate-Level Simulation (GLS) tools to simulate the functionality of synthesized gates?',
        options: [
          'The physical Cell LEF file (.lef)',
          'The binary GDSII polygon layout (.gds)',
          'The behavioral/structural cell Verilog file (.v)',
          'The DRC runset script (.drc)',
        ],
        correctIndex: 2,
        explanation: 'The standard-cell library provides `.v` functional models (with `specify` timing blocks) so simulators like VCS, Xcelium, or Icarus Verilog can simulate the post-synthesis netlist.',
      },
      {
        question: 'What is the key difference between the base PDK and a Standard-Cell Library?',
        options: [
          'Standard-Cell Libraries are only used for analog resistors and capacitors',
          'The PDK describes the fab’s transistor physics and metal stack rules; the Standard-Cell Library is a catalog of pre-designed logic gates built using that PDK',
          'There is no difference; both terms refer exclusively to GDSII layout masks',
          'The PDK is written in Verilog RTL while the Standard-Cell Library is written in Python',
        ],
        correctIndex: 1,
        explanation: 'You can even use multiple Standard-Cell Libraries (e.g., High-Density 7-track vs High-Speed 12-track) built on top of the exact same underlying foundry PDK.',
      },
    ],
  },

  // ─── LEVEL 6: LIBERTY TIMING & POWER FILES (.LIB / .DB) ────────────────────
  {
    id: 'syn-6',
    order: 6,
    title: 'Liberty Files (.lib & .db)',
    topic: 'Inside Liberty (.lib), Compiled .db, NLDM 2D Tables & Power',
    description:
      'Open up a real `.lib` (Liberty) file! Learn what `.db` is, how pin capacitance works, and how NLDM 2D tables calculate propagation delay from Input Slew and Load Capacitance.',
    xpReward: 40,
    starThresholds: [15, 28, 40],
    pointsRequired: 180,
    duration: '~11 min',
    conceptExplanation: {
      summary:
        'The **Liberty format (`.lib`)** is the single most important library file read by logic synthesis. It is a human-readable ASCII database containing every gate’s logic function (`function : "!(A & B)"`), silicon area, input pin capacitances, setup/hold constraints for flip-flops, and **2D Non-Linear Delay Model (NLDM)** lookup tables. Each NLDM table calculates gate propagation delay and output slew based on two inputs: **Input Transition Time (Slew)** and **Output Load Capacitance (C_load)** using bilinear interpolation. Note: commercial Synopsys tools compile `.lib` into a fast binary format called **`.db`** (using Library Compiler) before loading it into Design Compiler.',
      keyConcepts: [
        '`.lib` vs. `.db`: `.lib` is human-readable ASCII Liberty syntax (used by OpenROAD/Yosys/Genus); `.db` is Synopsys’s compiled binary version for faster loading.',
        'Units & Operating Conditions: Header declares time (`1ns`), capacitance (`1pF` or `1fF`), voltage, and PVT corner.',
        'Pin Capacitance (`capacitance : ...`): Every input pin adds capacitive load to whichever gate drives it.',
        'NLDM 2D Lookup Table: Indexed by `index_1` (Input Slew) and `index_2` (Output Capacitance) to return `cell_rise`, `cell_fall`, `rise_transition`, and `fall_transition`.',
        'Power Attributes: `.lib` also stores `cell_leakage_power` (static idle power) and `internal_power` tables (short-circuit switching energy).',
      ],
      whyItMatters:
        'Without `.lib` (or `.db`), synthesis cannot calculate a single nanosecond of delay, know which cells consume less power, or even know what logic gates exist in the foundry.',
      beginnerAnalogy:
        'Think of a `.lib` file like a delivery courier’s shipping rate table, and `.db` as the barcode-scanned database version on their tablet. Look up the package weight (`Output Capacitance`) on one axis and traffic slowdown (`Input Slew`) on the other axis to find the exact delivery time!',
      beginnerTip:
        'Watch the units at the top of every `.lib` file! Some foundries write capacitance in picofarads (`0.002 pF`) while others write femtofarads (`2.0 fF`).',
    },
    explorerData: {
      type: 'nldm_lib_inspector',
      title: 'Live Liberty (.lib) Syntax & 2D NLDM Interpolator',
      libSnippet: `library (sky130_tt_1v80_25c) {\n  time_unit : "1ns";\n  capacitive_load_unit (1, pf);\n  cell (NAND2_X1) {\n    area : 2.12;\n    pin (A) { direction : input; capacitance : 0.0018; }\n    pin (Y) {\n      direction : output; function : "!(A & B)";\n      timing () {\n        related_pin : "A";\n        cell_rise (delay_template_4x4) {\n          index_1 ("0.02, 0.05, 0.10, 0.20"); /* Slew (ns) */\n          index_2 ("0.005, 0.015, 0.030, 0.060"); /* Cload (pF) */\n          values ("0.028, 0.041, 0.062, 0.104", ...);\n        }\n      }\n    }\n  }\n}`,
    },
    labData: {
      type: 'lib_nldm_lab',
      instructions: 'Inspect the 2D NLDM model: tune Input Slew to 100 ps and Output Load Capacitance to 30 fF, and confirm the correct compiled file format used by Synopsys Design Compiler.',
      targetGoal: 'Set Slew = 100 ps, Cload = 30 fF, and select `.db` as the compiled Synopsys Liberty binary.',
    },
    quizData: [
      {
        question: 'In a Liberty (`.lib`) NLDM timing table, what are the two axes (`index_1` and `index_2`) used to look up gate propagation delay?',
        options: [
          'Clock frequency and Verilog line count',
          'Transistor poly length and wafer diameter',
          'Die aspect ratio and number of metal layers',
          'Input transition time (slew) and total output load capacitance (Cload)',
        ],
        correctIndex: 3,
        explanation: 'NLDM tables tabulate `cell_rise` and `cell_fall` delays across input signal transition slew (`index_1`) and total output capacitive load (`index_2`).',
      },
      {
        question: 'What is the relationship between a `.lib` file and a `.db` file in ASIC synthesis?',
        options: [
          '`.lib` holds combinational gates and `.db` holds only sequential flip-flops',
          '`.db` is the final mask layout sent to the silicon foundry',
          '`.lib` is the human-readable ASCII Liberty file, while `.db` is its compiled binary format used by Synopsys tools for fast loading',
          '`.lib` stores timing while `.db` stores DRC layout spacing rules',
        ],
        correctIndex: 2,
        explanation: 'Synopsys Library Compiler (`lc_shell`) reads ASCII `.lib` files and compiles them into binary `.db` databases so synthesis (`dc_shell`) loads huge cell libraries instantaneously.',
      },
    ],
  },

  // ─── LEVEL 7: PHYSICAL LIBRARY FILES — TECH LEF & CELL LEF (.LEF) ──────────
  {
    id: 'syn-7',
    order: 7,
    title: 'Physical Library Files: LEF',
    topic: 'Technology LEF (`tech.lef`) vs. Cell LEF (`cells.lef`) Abstracts',
    description:
      'Learn why LEF splits into two distinct files (`tech.lef` + `cells.lef`). Inspect metal layer stacks, cell bounding boxes, pins, and obstructions (OBS) used in Physical Synthesis.',
    xpReward: 40,
    starThresholds: [15, 28, 40],
    pointsRequired: 220,
    duration: '~10 min',
    conceptExplanation: {
      summary:
        'While Liberty (`.lib`) describes electrical timing, **LEF (Library Exchange Format)** describes physical geometry in an ASCII abstract format. Critically, there are **two separate LEF files**: (1) **Technology LEF (`tech.lef`)**, supplied in the PDK, which defines the wafer’s metal stack (`M1` through `M10`), minimum wire `WIDTH`, `PITCH` (track spacing), `DIRECTION` (Horizontal vs. Vertical), `VIA` cuts, and placement `SITE` rows; and (2) **Cell/Macro LEF (`cells.lef`)**, supplied with the Standard-Cell Library, which provides a "black-box" physical outline of each gate: outer `SIZE` (bounding box), `PIN` metal access shapes, and `OBS` (obstructions where internal cell wiring sits). Notice that `tech.lef` MUST always be loaded BEFORE `cells.lef`! Physical-Aware Synthesis reads both LEF files to estimate wirelengths and prevent congestion early.',
      keyConcepts: [
        'Tech LEF (`tech.lef`): Part of the PDK—defines manufacturing metal layers, routing directions, track pitches, via rules, and row SITEs.',
        'Cell LEF (`cells.lef`): Part of the Cell Library—defines each gate’s `SIZE`, `SYMMETRY`, external `PIN` polygons, and `OBS` keep-out zones.',
        'Mandatory Load Order: Always load `tech.lef` first so the tool knows what `metal1` means before reading `cells.lef`!',
        'Why Black-Box Abstracts?: Hides proprietary internal transistor shapes (protecting foundry IP) and reduces file sizes by 1,000x compared to GDSII.',
        'Obstructions (`OBS`): Marks internal Metal 1 wiring inside a cell so external signal routers never cause short circuits.',
      ],
      whyItMatters:
        'Without `tech.lef` and `cells.lef`, physical synthesis and Floorplanning/P&R cannot know how wide cells are, where pins sit on the routing grid, or which metal layers go horizontally vs. vertically.',
      beginnerAnalogy:
        'Think of `tech.lef` as the city highway zoning map (lane widths, vertical/horizontal one-way streets, bridge heights), and `cells.lef` as an architectural footprint diagram of each building showing its outer dimensions, front door (`PIN`), and restricted utility zones (`OBS`)—without exposing the private interior rooms!',
      beginnerTip:
        'If an EDA tool yells `"Layer metal1 not defined"` while reading your library, it means you forgot to load `tech.lef` BEFORE `cells.lef`!',
    },
    explorerData: {
      type: 'lef_dual_inspector',
      title: 'Tech LEF (`tech.lef`) vs. Cell LEF (`cells.lef`) File Viewer',
      techLef: `LAYER metal1\n  TYPE ROUTING ;\n  DIRECTION HORIZONTAL ;\n  PITCH 0.34 ;\n  WIDTH 0.14 ;\n  SPACING 0.14 ;\nEND metal1\n\nSITE unit_row\n  CLASS CORE ;\n  SIZE 0.46 BY 2.72 ;\nEND unit_row`,
      cellLef: `MACRO NAND2_X1\n  CLASS CORE ;\n  SIZE 1.38 BY 2.72 ;\n  SITE unit_row ;\n  PIN A\n    DIRECTION INPUT ;\n    PORT LAYER metal1 ; RECT 0.24 0.80 0.42 1.20 ; END\n  END A\n  OBS LAYER metal1 ; RECT 0.60 0.50 0.85 2.10 ; END\nEND NAND2_X1`,
    },
    labData: {
      type: 'lef_pin_repair',
      instructions: 'Inspect `NAND2_X1` in `cells.lef`: Pin A has an illegal off-grid offset (`0.08 µm`). Drag the grid slider to snap Pin A onto `0.00 µm` legal Metal 1 routing pitch and confirm the correct LEF load order.',
      targetGoal: 'Align Pin A to 0.00 µm routing pitch and set load order: Tech LEF first, then Cell LEF.',
    },
    quizData: [
      {
        question: 'What is the difference between a Technology LEF (`tech.lef`) and a Cell LEF (`cells.lef`)?',
        options: [
          'Tech LEF is only for digital circuits and Cell LEF is only for PCBs',
          'Tech LEF defines the process metal stack, routing pitches, and via rules; Cell LEF defines individual gate boundaries, pin shapes, and obstructions',
          'Cell LEF must always be read before Tech LEF during initialization',
          'Tech LEF stores transistor timing delays while Cell LEF stores clock constraints',
        ],
        correctIndex: 1,
        explanation: 'Tech LEF captures foundry interconnect stack definitions (`LAYER`, `VIA`, `SITE`), while Cell LEF captures `MACRO` dimensions, `PIN` locations, and `OBS` blockages.',
      },
      {
        question: 'What does an `OBS` (Obstruction) block inside a Cell LEF file communicate to EDA tools?',
        options: [
          'Internal metal regions inside the standard cell that external routers must avoid so they do not short-circuit internal cell wires',
          'Regions where transistors must be deleted during synthesis',
          'Timing paths that should be ignored during Static Timing Analysis',
          'The boundary of the entire packaged silicon chip',
        ],
        correctIndex: 0,
        explanation: 'Obstructions declare metal geometries used internally within the standard cell layout so automated routers route around or over them on higher metal layers without creating shorts.',
      },
    ],
  },

  // ─── LEVEL 8: INTERCONNECT & PARASITIC FILES ───────────────────────────────
  {
    id: 'syn-8',
    order: 8,
    title: 'Wire & Parasitic Files',
    topic: 'Wireload Models (WLM), ITF, TLUPlus (.tlup), CapTables & SPEF (.spef)',
    description:
      'In modern chips, wire delay often exceeds gate delay! Learn every parasitic RC file type—from `.lib` Wireload Models to PDK `.tlup`/`.captable` files and post-route `.spef`.',
    xpReward: 45,
    starThresholds: [18, 32, 45],
    pointsRequired: 260,
    duration: '~11 min',
    conceptExplanation: {
      summary:
        'Logic gates connect via microscopic metal wires that carry real **Resistance (R)** and **Capacitance (C)** parasitics. Because actual routed wires do not exist yet during early synthesis, EDA flows progress through three stages of parasitic files: (1) **Wireload Models (WLM)** embedded inside `.lib`, which statistically guess wire R and C solely from fanout count (used in legacy non-physical synthesis); (2) **Interconnect Tech Files (`.itf`)**, compiled into **TLUPlus (`.tlup`)** (Synopsys) or **CapTables / QRC Techfiles** (Cadence) inside the PDK, which model exact 3D metal height, spacing, and oxide dielectric thickness for Physical-Aware Synthesis & Place-and-Route; and (3) **SPEF (`.spef` — Standard Parasitic Exchange Format)**, which captures the true net-by-net extracted R and C values after routing finishes for signoff STA and ECO synthesis.',
      keyConcepts: [
        'Wireload Model (WLM in `.lib`): Early statistical lookup estimating wire length/R/C based only on how many pins a net drives (fanout).',
        'Interconnect Technology File (`.itf` / `.ict`): PDK master 3D cross-section file listing metal thicknesses, resistivities, and dielectric permittivity (ε_r).',
        'TLUPlus (`.tlup`) / CapTable (`.captable`): Fast pre-compiled RC lookup tables generated from `.itf`, read by Physical Synthesis and P&R.',
        'SPEF (`.spef`): Standard Parasitic Exchange Format—actual extracted per-net resistance & coupling capacitance file generated AFTER routing.',
        'Elmore RC Delay Effect: Long thin Metal 1 wires have high R × C, causing severe slew degradation unless promoted or buffered.',
      ],
      whyItMatters:
        'At 28nm and below, wire RC delay dominates circuit timing. Relying purely on outdated Wireload Models causes huge timing mismatches between Synthesis and Layout.',
      beginnerAnalogy:
        'Estimating wire delay is like estimating commute traffic: Wireload Models (`.lib`) guess travel time just from how many passengers are in the car (fanout). TLUPlus/CapTables (`.tlup`) use a 3D map of highway widths and speed limits. SPEF (`.spef`) is the real-time GPS sensor measurement after the road is actually built!',
      beginnerTip:
        'Keep the parasitic progression straight: WLM (`.lib`, pre-layout guess) → `.itf` compiled to `.tlup`/`.captable` (physical synthesis & P&R) → `.spef` (post-route signoff).',
    },
    explorerData: {
      type: 'parasitic_file_explorer',
      title: 'Parasitic & Wire RC File Progression Explorer',
      files: [
        {
          id: 'wlm',
          name: 'Wireload Model (inside .lib)',
          stage: 'Logical Synthesis',
          snippet: `wire_load ("10x10") {\n  resistance : 0.0008;\n  capacitance : 0.0012;\n  fanout_length (1, 1.5); fanout_length (4, 6.8);\n}`,
          accuracy: 'Low (Statistical Fanout Guess)',
        },
        {
          id: 'tlup',
          name: 'ITF → TLUPlus (.tlup) / CapTable',
          stage: 'Physical Synthesis & P&R',
          snippet: `/* From PDK .itf -> compiled .tlup */\nCONDUCTOR M1 { THICKNESS=0.18 RHO=0.045 }\nDIELECTRIC OXIDE1 { THICKNESS=0.22 ER=3.9 }`,
          accuracy: 'High (3D Metal Stack Cross-Section)',
        },
        {
          id: 'spef',
          name: 'SPEF (.spef)',
          stage: 'Post-Route STA / ECO',
          snippet: `*D_NET net_clk_buf 0.042\n*CONN *I U1:Y O *I U2:A I\n*CAP 1 U1:Y 0.018\n*RES 1 U1:Y U2:A 14.2`,
          accuracy: 'Exact (Extracted Routed Wire RC)',
        },
      ],
    },
    labData: {
      type: 'parasitic_matching_lab',
      instructions: 'Match the 3 parasitic file types (`WLM`, `.tlup`/`.captable`, `.spef`) to their design stages and adjust the wire fanout/layer estimator so wire RC delay stays <= 60 ps.',
      targetGoal: 'Correctly assign all 3 parasitic formats and keep estimated wire RC delay <= 60 ps.',
    },
    quizData: [
      {
        question: 'Which PDK-derived parasitic lookup format is used by Physical-Aware Synthesis and Place-and-Route tools to compute accurate wire R and C from 3D metal geometry?',
        options: [
          'Testbench VCD waveform files (`.vcd`)',
          'Standard-Cell Verilog functional models (`.v`)',
          'TLUPlus (`.tlup`) or CapTable / QRC techfiles (compiled from `.itf` / `.ict`)',
          'DRC lithography mask files (`.gds`)',
        ],
        correctIndex: 2,
        explanation: 'Foundry `.itf`/`.ict` files describe 3D metal thicknesses and dielectrics, which are compiled into `.tlup` (Synopsys) or `.captable`/QRC files for fast, accurate physical RC estimation.',
      },
      {
        question: 'What is a `.spef` (Standard Parasitic Exchange Format) file, and when does it exist?',
        options: [
          'A power-domain intent script specifying isolation cells',
          'A list of standard cell pin names in LEF format',
          'A behavioral Verilog file written by the RTL designer before synthesis begins',
          'An exact per-net resistance and capacitance file extracted AFTER physical routing for signoff STA and ECO synthesis',
        ],
        correctIndex: 3,
        explanation: 'SPEF stores the real extracted R and C parasitics of every routed wire on the chip. It is produced after Place & Route and fed into Static Timing Analysis (STA).',
      },
    ],
  },

  // ─── LEVEL 9: DESIGN CONSTRAINT FILES (.SDC) ───────────────────────────────
  {
    id: 'syn-9',
    order: 9,
    title: 'Design Constraint Files (.sdc)',
    topic: 'Synopsys Design Constraints (.sdc): Clocks, I/O Delays, Exceptions & DRCs',
    description:
      'Learn the industry-standard `.sdc` file format! Write and inspect `create_clock`, `set_clock_uncertainty`, `set_input_delay`, `set_output_delay`, and DRC rules.',
    xpReward: 45,
    starThresholds: [18, 32, 45],
    pointsRequired: 300,
    duration: '~11 min',
    conceptExplanation: {
      summary:
        'Without constraints, a synthesis compiler has no idea how fast your chip needs to run—it will synthesize the tiniest, slowest possible gates! **SDC (Synopsys Design Constraints, `.sdc`)** is the universal Tcl-based file format that specifies your timing and electrical environment. Every `.sdc` file contains four key sections: (1) **Clock Definitions** (`create_clock`, `set_clock_uncertainty` for jitter/skew, `set_clock_latency`); (2) **Chip I/O Boundary Timing** (`set_input_delay` and `set_output_delay` modeling external PCB/chip delays, plus `set_driving_cell` & `set_load`); (3) **Timing Exceptions** (`set_false_path` for asynchronous crossings, `set_multicycle_path`); and (4) **Electrical DRC Constraints** (`set_max_transition`, `set_max_capacitance`, `set_max_fanout`).',
      keyConcepts: [
        '`create_clock -period <T> [get_ports clk]`: Defines the target clock period (e.g. `2.0 ns` = 500 MHz).',
        '`set_clock_uncertainty <margin>`: Reserves safety budget for clock jitter and anticipated post-layout skew.',
        '`set_input_delay` & `set_output_delay`: Tell synthesis how much time external chips outside your block consume before/after the clock edge.',
        'Timing Exceptions (`set_false_path`, `set_multicycle_path`): Prevent the tool from wasting area optimizing static or asynchronous signals.',
        'Electrical DRC Limits (`set_max_transition`, `set_max_fanout`): Hard foundry signal-integrity limits that override area optimization.',
      ],
      whyItMatters:
        'A missing or buggy `.sdc` file is the #1 cause of synthesis failures: missing `create_clock` produces a slow broken chip; missing I/O delays cause PCB interface crashes.',
      beginnerAnalogy:
        'Think of `.sdc` like a strict flight schedule for an airline. `create_clock` sets the total flight time between takeoff and landing; `set_clock_uncertainty` reserves extra buffer minutes for headwinds; and `set_input_delay` accounts for how long passengers spent stuck in airport security before boarding!',
      beginnerTip:
        'Always verify every clock port in your design is covered by `create_clock` (or `create_generated_clock`) and every I/O port has input/output delays in your `.sdc` file.',
    },
    explorerData: {
      type: 'sdc_live_builder',
      title: 'Interactive `.sdc` Constraint File Builder & Timing Budget',
      defaultPeriod: 4.0,
      defaultUncertainty: 0.25,
      defaultInputDelay: 1.2,
      defaultOutputDelay: 1.0,
    },
    labData: {
      type: 'sdc_budget_solver',
      instructions: 'Author a valid `.sdc` timing budget for a 250 MHz clock (`4.0 ns` period) with `0.25 ns` uncertainty and `1.5 ns` external input delay. Ensure the remaining internal combinational window is at least `2.00 ns`.',
      targetGoal: 'Set Period <= 4.0 ns, Uncertainty >= 0.20 ns, Input Delay <= 1.5 ns, achieving >= 2.00 ns internal logic budget.',
    },
    quizData: [
      {
        question: 'What happens if you run ASIC synthesis on a sequential circuit WITHOUT providing a `create_clock` command in the `.sdc` file?',
        options: [
          'The PDK Liberty (.lib) file automatically injects clock speeds',
          'The synthesis tool treats register paths as unconstrained and optimizes purely for minimum area, yielding a slow circuit',
          'The tool automatically defaults all clocks to 2 GHz',
          'All flip-flops are deleted and replaced with wires',
        ],
        correctIndex: 1,
        explanation: '`.lib` has no idea what frequency your design runs at—only `.sdc` supplies target timing. Without `create_clock`, paths have no timing pressure and the tool picks minimum-size slowest gates.',
      },
      {
        question: 'Which `.sdc` command informs synthesis about external chip propagation delay before a signal arrives at your chip’s input pin?',
        options: [
          '`set_clock_uncertainty`',
          '`set_max_fanout`',
          '`set_input_delay`',
          '`set_false_path`',
        ],
        correctIndex: 2,
        explanation: '`set_input_delay` subtracts external launch-to-pin delay from the clock period so synthesis knows how much internal time remains before the first capture flip-flop.',
      },
    ],
  },

  // ─── LEVEL 10: POWER INTENT FILES (.UPF / .CPF) ────────────────────────────
  {
    id: 'syn-10',
    order: 10,
    title: 'Power Intent Files (.upf / .cpf)',
    topic: 'Unified Power Format (.upf), Multi-Voltage Domains, Isolation & Level Shifters',
    description:
      'Modern SoCs save battery by powering off idle cores and scaling voltages. Learn how `.upf` files tell synthesis to insert Isolation cells, Level Shifters, and Retention flops.',
    xpReward: 45,
    starThresholds: [18, 32, 45],
    pointsRequired: 345,
    duration: '~11 min',
    conceptExplanation: {
      summary:
        'Verilog RTL only describes `0` and `1` logic—it has NO syntax for power supplies (`0.8V` vs `1.2V`) or turning a processor core off during sleep mode! To capture low-power architecture, synthesis reads a **Unified Power Format (`.upf`, IEEE 1801)** or **Common Power Format (`.cpf`)** file alongside RTL. The `.upf` file defines Power Domains, supply nets, and power-state tables. Guided by `.upf`, synthesis automatically pulls special low-power cells from the PDK Standard-Cell Library (`ISO` Isolation cells to clamp floating outputs of sleeping blocks, `LS` Level Shifters to convert `0.8V` signals cleanly to `1.2V`, and Retention Flip-Flops to save state during power-off).',
      keyConcepts: [
        'UPF (`.upf`) / CPF (`.cpf`): Sideband constraint scripts defining Power Domains, supply voltages, and shutdown rules without cluttering RTL code.',
        'Isolation Cell (`ISO`): Placed at the boundary of a switchable domain; clamps its output to a safe `0` or `1` when that block powers down (preventing floating `X` states!).',
        'Level Shifter (`LS`): Placed between two domains running at different voltages (e.g., `0.8V` core talking to `1.2V` always-on I/O) to prevent short-circuit currents.',
        'Retention Flip-Flop (`RDFF`): Saves critical register state onto an always-on shadow latch while main logic shuts off.',
        'Special Low-Power `.lib` / `.lef` Cells: The foundry library must contain characterized `ISO`, `LS`, `AON` (Always-On), and Power Switch cells.',
      ],
      whyItMatters:
        'Every modern smartphone, laptop, and AI accelerator uses `.upf` power domains. Omitting an isolation cell or level shifter in synthesis causes lethal floating-gate short circuits on real silicon!',
      beginnerAnalogy:
        'Think of `.upf` like your home’s electrical breaker & voltage transformer plan. An **Isolation Cell** is a safety shutoff valve that prevents leaks when one bathroom’s water is shut off for repairs; a **Level Shifter** is a voltage adapter converting 110V appliances safely to a 220V outlet!',
      beginnerTip:
        'Remember the rule of thumb for power crossings: Sleeping Block → Always-On Block needs an **Isolation Cell**; Low-Voltage Block ↔ High-Voltage Block needs a **Level Shifter**!',
    },
    explorerData: {
      type: 'upf_power_explorer',
      title: 'Unified Power Format (.upf) Domain Crossing Inspector',
      upfSnippet: `create_power_domain PD_TOP -include_scope\ncreate_power_domain PD_CORE -elements {u_dsp_core}\ncreate_supply_net VDD_AON -domain PD_TOP\ncreate_supply_net VDD_0P8 -domain PD_CORE\n\nset_isolation iso_core -domain PD_CORE -clamp_value 0\nset_level_shifter ls_core -domain PD_CORE -rule low_to_high`,
    },
    labData: {
      type: 'upf_crossing_fix',
      instructions: 'Your switchable 0.8V DSP Core (`PD_CORE`) sends signals to an Always-On 1.2V Controller (`PD_TOP`). Enable BOTH the Isolation Cell and Level Shifter in `.upf` to prevent floating X propagation and voltage mismatch.',
      targetGoal: 'Activate both Isolation (`set_isolation`) and Level Shifter (`set_level_shifter`) protections.',
    },
    quizData: [
      {
        question: 'Why does an ASIC synthesis flow need a `.upf` (Unified Power Format) file in addition to Verilog RTL?',
        options: [
          'UPF converts RTL code directly into binary GDSII polygons',
          'UPF specifies clock period and setup uncertainty constraints',
          'UPF replaces the Liberty (.lib) delay lookup tables',
          'Verilog RTL does not describe power domains, supply voltages, or shutdown behavior; `.upf` instructs synthesis where to insert Isolation, Level Shifter, and Retention cells',
        ],
        correctIndex: 3,
        explanation: 'IEEE 1801 UPF separates logical behavior (RTL) from power architecture (domains, voltage rails, isolation, level shifting), enabling low-power synthesis automation.',
      },
      {
        question: 'What happens if a powered-off block (`0V`) drives an un-isolated input of an Always-On block (`1.2V`)?',
        options: [
          'The synthesis tool replaces the wire with a clock buffer',
          'The floating signal causes undefined `X` states and massive short-circuit crowbar current in the receiving Always-On gates',
          'The powered-off block automatically turns back on',
          'The chip runs twice as fast with zero leakage power',
        ],
        correctIndex: 1,
        explanation: 'A floating/0V wire feeding a 1.2V CMOS gate can leave both PMOS and NMOS partially conducting, burning huge short-circuit current and corrupting downstream logic. An Isolation Cell clamps it safely!',
      },
    ],
  },

  // ─── LEVEL 11: BACKEND PDK & PHYSICAL SIGNOFF FILES ────────────────────────
  {
    id: 'syn-11',
    order: 11,
    title: 'Backend PDK & Signoff Files',
    topic: 'GDSII (.gds), OASIS (.oas), CDL (.cdl), DRC/LVS Ruledecks & Layer Maps',
    description:
      'Complete your mastery of every file inside a PDK! Learn what `.gds`, `.oas`, `.cdl`, DRC/LVS ruledecks, and `.map` files do—and why synthesis leaves them to Backend Signoff.',
    xpReward: 45,
    starThresholds: [18, 32, 45],
    pointsRequired: 390,
    duration: '~11 min',
    conceptExplanation: {
      summary:
        'When you open a foundry PDK directory, you will see several big physical files that **Synthesis never reads directly**, yet every ASIC engineer must recognize them! These are the **Backend & Signoff PDK files**: (1) **GDSII (`.gds`)** and **OASIS (`.oas`)** store complete binary polygon shapes (diffusion, poly, contacts, metals) used to print silicon wafers; (2) **CDL (`.cdl`) / LVS SPICE Netlists** list the transistor-level schematic of every standard cell; (3) **DRC Ruledecks (`.drc` / SVRF)** verify minimum spacing, width, metal density, and antenna rules; (4) **LVS Ruledecks (`.lvs`)** prove the final `.gds` layout matches the synthesized netlist + `.cdl` schematics; and (5) **Layer Map (`.map` / `.layermap`)** translates EDA layer names (`metal1`) into numeric GDSII layer/datatype pairs (`68/20`).',
      keyConcepts: [
        'GDSII (`.gds`) & OASIS (`.oas`): Binary polygon layout streams sent to the semiconductor foundry for photomask fabrication (`OASIS` is newer and ~10x more compact).',
        'CDL (`.cdl`) Schematic Netlist: Transistor-level connectivity of standard cells & macros, used during LVS (Layout vs. Schematic) comparison.',
        'DRC Ruledeck (`.drc` / SVRF): Checks physical manufacturing limits (min width, spacing, via enclosure, density) after routing.',
        'LVS Ruledeck (`.lvs`): Extracts transistors from the final `.gds` layout and compares them 1-to-1 against the gate netlist + `.cdl` schematics.',
        'Layer Map (`.map` / `.layermap`): Dictionary mapping human-readable LEF layer names (`M1`, `VIA1`) to foundry GDSII stream numbers (`68:20`).',
      ],
      whyItMatters:
        'Understanding the complete PDK file map ensures you never feed a `.gds` or DRC ruledeck into Synthesis, while knowing exactly which files Floorplanning and Tapeout teams need downstream.',
      beginnerAnalogy:
        'Think of Synthesis as creating the architectural wiring blueprint. Once builders finish constructing the actual chip (Placement & Routing), **DRC** is the building inspector checking wire spacing codes, **LVS** compares the finished building against the `.cdl` electrical schematic, and **GDSII/OASIS** is the final 3D blueprint sent to the printing factory!',
      beginnerTip:
        'Rule of thumb: Synthesis consumes `.lib`/`.db` (and optionally `.lef`/`.tlup` in physical synthesis). Synthesis NEVER consumes `.gds`, `.oas`, `.cdl`, or `.drc` ruledecks!',
    },
    explorerData: {
      type: 'backend_pdk_matrix',
      title: 'Backend PDK & Signoff File Inspector (.gds, .oas, .cdl, .drc, .map)',
      files: [
        {
          id: 'gds',
          ext: '.gds / .oas',
          format: 'Binary Polygon Stream',
          consumer: 'P&R Export & Foundry Photomasks',
          snippet: 'HEADER 600 | BGNLIB | STRNAME "NAND2_X1"\nBOUNDARY LAYER 68 DATATYPE 20 XY (0,0)...\n/* OASIS (.oas) = 10x smaller modern replacement */',
          synthesisUses: 'NO — Too detailed; LEF is used instead.',
        },
        {
          id: 'cdl',
          ext: '.cdl (Circuit Description)',
          format: 'ASCII Transistor Netlist',
          consumer: 'LVS Signoff (Calibre/Netgen)',
          snippet: '.SUBCKT INV_X1 A Y VDD VSS\nMP0 Y A VDD VDD pfet W=0.8u L=0.13u\nMN0 Y A VSS VSS nfet W=0.4u L=0.13u\n.ENDS',
          synthesisUses: 'NO — Synthesis uses gate-level .lib/.v.',
        },
        {
          id: 'drc_lvs',
          ext: '.drc / .lvs (SVRF Ruledecks)',
          format: 'Foundry Verification Rules',
          consumer: 'Physical Verification Signoff',
          snippet: 'RULE M1_MIN_WIDTH {\n  @ "Metal 1 width must be >= 0.14 um"\n  INT metal1 < 0.14 ABUT < 90\n}',
          synthesisUses: 'NO — Checked after Place & Route.',
        },
        {
          id: 'map',
          ext: '.map / .layermap',
          format: 'ASCII Translation Table',
          consumer: 'GDSII Stream-Out / Stream-In',
          snippet: '# EDA_Layer   Purpose    GDS_Layer  Datatype\nmet1          drawing    68         20\nmet1          pin        68         16\nvia1          drawing    68         44',
          synthesisUses: 'NO — Used when exporting P&R DB to GDSII.',
        },
      ],
    },
    labData: {
      type: 'file_stage_audit',
      instructions: 'Audit this mixed folder of 6 foundry & design files: check ONLY the files belonging to Backend Physical Signoff (`.gds`, `.cdl`, `.drc`, `.map`) and keep Synthesis files unchecked.',
      targetGoal: 'Separate the 4 Backend/Signoff-only files from `.lib` and `.sdc` with 100% accuracy.',
    },
    quizData: [
      {
        question: 'Which two PDK files are paired together during LVS (Layout vs. Schematic) signoff to verify the fabricated mask matches the circuit?',
        options: [
          'The `.sdc` timing constraints compared against the `.upf` power intent file',
          'The `.lib` timing tables compared against `filelist.f`',
          'The chip’s routed GDSII/OASIS layout (`.gds`) compared against the synthesized netlist + standard-cell `.cdl` schematics',
          'The `.tlup` parasitic file compared against the RTL testbench',
        ],
        correctIndex: 2,
        explanation: 'LVS extracts transistors and wires from the final `.gds`/`.oas` layout and checks 1-to-1 connectivity against the synthesized gate netlist expanded with standard-cell `.cdl` transistor schematics.',
      },
      {
        question: 'Why does the foundry supply a Layer Map (`.map` / `.layermap`) file inside the PDK?',
        options: [
          'To translate named EDA layers like `met1 drawing` into numerical GDSII stream layer/datatype IDs (like `68/20`)',
          'To map Verilog variable names into binary truth tables',
          'To calculate setup timing slack across clock domains',
          'To convert SPICE models into UPF power switches',
        ],
        correctIndex: 0,
        explanation: 'GDSII files store shapes strictly by integer layer and datatype numbers (e.g., `68/20`), not string names. The `.layermap` tells P&R tools how to map `M1`/`VIA1` to GDS numbers.',
      },
    ],
  },

  // ─── LEVEL 12: SYNTHESIS EXECUTION (.TCL SCRIPTS, GTECH & MAPPING) ──────────
  {
    id: 'syn-12',
    order: 12,
    title: 'Synthesis Scripts (.tcl) & Flow',
    topic: 'Tcl Control Scripts (run_synth.tcl), target_library, GTECH & Tech Mapping',
    description:
      'See how engineers tie every file together in a real `run_synth.tcl` script! Step through library linking, GTECH elaboration, Boolean optimization, and standard-cell mapping.',
    xpReward: 50,
    starThresholds: [20, 38, 50],
    pointsRequired: 440,
    duration: '~12 min',
    conceptExplanation: {
      summary:
        'A synthesis tool (Synopsys Design Compiler, Cadence Genus, or Yosys) is controlled by an automated **Tcl Run Script (`run_synth.tcl` or `synth.ys`)**. Understanding the exact Tcl file variables and command order is essential: First, set `search_path`, `target_library` (the `.db`/`.lib` gates synthesis is allowed to choose), and `link_library` (all `.db`/`.lib` macros needed to resolve references). Next, run `analyze`/`read_verilog` and `elaborate` to turn RTL into a generic **GTECH** netlist. Then load constraints (`read_sdc`, `load_upf`) and physical files (`tech.lef`, `cells.lef`, `.tlup` if topographical). Finally, execute `compile_ultra` (or `syn_generic` + `syn_map` + `syn_opt`) to minimize Boolean logic and map gates onto compact CMOS cells like `NAND2_X1` and `AOI21_X1`!',
      keyConcepts: [
        '`target_library` vs. `link_library`: `target_library` contains standard cells synthesis can map new logic onto; `link_library` adds pre-built black-box macros (SRAMs, I/O pads) so references resolve.',
        '`read_verilog` + `elaborate`: Parses `.v` RTL, evaluates `parameter` widths, and creates unmapped generic **GTECH** gates.',
        '`read_sdc` & `read_upf`: Applies clock targets, I/O budgets, and power domain rules BEFORE optimization starts.',
        'Optimization & Mapping (`compile_ultra`): Minimizes Boolean expressions and covers logic trees with real `.lib` cells (including fast single-stage `AOI21`/`OAI22` cells).',
        'Why Complex Cells (`AOI21`) Matter: Mapping `Y = ~((A & B) | C)` to one `AOI21` cell uses 6 transistors instead of 10 discrete transistors.',
      ],
      whyItMatters:
        'A single wrong variable in `run_synth.tcl`—like forgetting `target_library` or reading `.sdc` after `compile`—leaves you with unmapped GTECH gates or severe timing failures.',
      beginnerAnalogy:
        'Think of `run_synth.tcl` as the factory foreman’s checklist script. First it unlocks the warehouse (`target_library`), reads the blueprint (`read_verilog`), sketches rough generic parts (`elaborate` GTECH), sets the delivery deadline (`read_sdc`), and then runs the assembly machines (`compile_ultra`) to build real parts!',
      beginnerTip:
        'Always verify `target_library` points to your standard cells (`.db`/`.lib`), and remember: load `.sdc` BEFORE `compile`, never after!',
    },
    explorerData: {
      type: 'tcl_pipeline_stepper',
      title: 'Interactive `run_synth.tcl` Command & Compilation Stepper',
      steps: [
        {
          cmd: 'set target_library "sc_hd_ss.db"\nset link_library "* $target_library sram_macro.db"',
          phase: '1. Library Setup',
          filesLoaded: 'Liberty .db/.lib + Macro .db',
          effect: 'Tells synthesis which standard cells it can pick (`target`) and resolves memory/IO macros (`link`).',
        },
        {
          cmd: 'read_verilog -f filelist.f\nelaborate chip_top\ncurrent_design chip_top',
          phase: '2. RTL Elaboration',
          filesLoaded: 'RTL (.v / .sv)',
          effect: 'Parses RTL AST, unrolls generate loops, checks bit-widths, and produces generic GTECH gates.',
        },
        {
          cmd: 'read_sdc ./constraints/chip_top.sdc\nload_upf ./power/chip_top.upf',
          phase: '3. Load Constraints',
          filesLoaded: 'Constraints (.sdc) & Power (.upf)',
          effect: 'Applies clock frequency targets, I/O budgets, DRC max transition/fanout, and power domains.',
        },
        {
          cmd: 'compile_ultra -gate_clock -scan',
          phase: '4. Opt & Tech Mapping',
          filesLoaded: 'Internal Optimization + Mapping',
          effect: 'Folds constants, balances Multi-Vt/drive strengths, maps trees into AOI/NAND/SDFF cells.',
        },
      ],
    },
    labData: {
      type: 'tcl_and_mapping_lab',
      instructions: 'Complete the synthesis script configuration (`target_library` + `read_sdc` before `compile_ultra`) and trigger Technology Mapping to pack discrete `AND2+NOR2` gates into an integrated `AOI21` cell.',
      targetGoal: 'Configure valid Tcl sequence and map logic to `AOI21_X1` (50% area reduction).',
    },
    quizData: [
      {
        question: 'In a synthesis Tcl script, what is the difference between `target_library` and `link_library`?',
        options: [
          '`link_library` deletes unused gates during elaboration',
          '`target_library` holds `.sdc` clocks while `link_library` holds `.gds` polygons',
          '`target_library` is only for Verilog testbenches',
          '`target_library` lists the standard cells synthesis can map RTL logic onto; `link_library` includes `target_library` plus pre-built macros (SRAMs, I/O pads) already instantiated in RTL',
        ],
        correctIndex: 3,
        explanation: 'Synthesis chooses new gates (NAND, NOR, DFF) strictly from `target_library`, while `link_library` resolves every cell or hard IP macro (like SRAM) referenced in the design.',
      },
      {
        question: 'Why does technology mapping prefer complex standard cells like `AOI21` (`Y = ~((A · B) + C)`) over cascading discrete `AND2` + `NOR2` gates?',
        options: [
          'AOI21 cells skip DRC and LVS signoff checks',
          'An integrated `AOI21` cell executes the function in one transistor stage with fewer transistors and zero intermediate wire capacitance',
          'AOI21 cells automatically add DFT scan chains',
          'Discrete AND2 gates cannot drive flip-flops',
        ],
        correctIndex: 1,
        explanation: 'CMOS naturally builds inverting complex structures (`AOI`/`OAI`) in a single pull-up/pull-down stage (6 transistors for AOI21 vs 10 for AND+NOR), saving both silicon area and propagation delay.',
      },
    ],
  },

  // ─── LEVEL 13: SYNTHESIS OUTPUT FILES & SIGNOFF REPORTS ────────────────────
  {
    id: 'syn-13',
    order: 13,
    title: 'Synthesis Output Files & Reports',
    topic: 'Gate Netlist (_synth.v), SDF (.sdf), Mapped SDC, DDC & QoR Reports (.rpt)',
    description:
      'Inspect every single file produced BY synthesis! Read real gate-level netlists, `.sdf` delay files, `.ddc` checkpoints, and `timing.rpt` / `check_design.rpt` signoff reports.',
    xpReward: 50,
    starThresholds: [20, 38, 50],
    pointsRequired: 490,
    duration: '~13 min',
    conceptExplanation: {
      summary:
        'When `compile_ultra` finishes, your synthesis script writes out a formal **Deliverables Bundle** used by multiple engineering teams: (1) **Gate-Level Netlist (`design_synth.v`)**: Structural Verilog containing *only* instantiated library cells (`NAND2_X1 U1 (...)`), with zero behavioral `always` blocks—handed to Floorplanning & GLS Verification; (2) **Mapped Constraints (`design_mapped.sdc`)**: Clean SDC constraints propagated for downstream P&R; (3) **Standard Delay Format (`design.sdf`)**: Estimated cell & wire timing delays exported for **Gate-Level Simulation (GLS)**; (4) **Binary Design Database (`design.ddc` / `.db`)**: Tool checkpoint saving the full synthesized netlist + constraints in memory; and (5) **Quality of Results Reports (`timing.rpt`, `area.rpt`, `power.rpt`, `check_design.rpt`)**: Proving **WNS >= 0** (positive setup slack), zero unintended latches, and zero unmapped GTECH gates.',
      keyConcepts: [
        'Gate-Level Netlist (`_synth.v`): Pure structural Verilog instantiating physical PDK library gates (`DFF_X1`, `INV_X2`, `AOI21_X1`).',
        'SDF (`design.sdf`): Standard Delay Format—ASCII file containing min/typ/max cell propagation & interconnect delays for Gate-Level Simulation.',
        'Mapped SDC (`_mapped.sdc`): Updated timing constraints passed together with `_synth.v` into Floorplanning.',
        'Design Database (`.ddc` / `.db`): Saved internal synthesis session database allowing instant reload without re-synthesizing.',
        'QoR & Sanity Reports (`.rpt`): `report_timing` (WNS/TNS), `report_area`, `report_power`, and `check_design` (catches floating pins, latches, unmapped GTECH).',
      ],
      whyItMatters:
        'Handing off a netlist with `WNS < 0` (setup violation) or missing `.sdf`/`.sdc` files causes downstream Place & Route teams to waste weeks chasing impossible timing closure.',
      beginnerAnalogy:
        'Think of Synthesis Outputs like graduating from a construction architect to the site builders: `_synth.v` is the final brick-by-brick assembly manual, `.sdf` is the timing stop-watch sheet for quality testers, `_mapped.sdc` is the speed contract, and `.rpt` reports are the signed safety inspection certificates!',
      beginnerTip:
        'Before signing off synthesis, ALWAYS check three numbers in your `.rpt` files: `WNS >= 0.00 ns`, `Unmapped Cells = 0`, and `Inferred Latches = 0`!',
    },
    explorerData: {
      type: 'output_bundle_inspector',
      title: 'Synthesis Output Deliverables Inspector (`syn_out/`)',
      outputs: [
        {
          id: 'gate_v',
          file: 'chip_synth.v',
          consumer: 'Floorplanning (P&R) + GLS Verification',
          snippet: `module chip_top (clk, rst_n, a, b, y);\n  wire n1;\n  NAND2_X1 U1 (.A(a), .B(b), .Y(n1));\n  DFF_X1   U2 (.D(n1), .CK(clk), .Q(y));\nendmodule`,
          desc: 'Pure structural Verilog—every single behavioral operator has been replaced with real library cells.',
        },
        {
          id: 'sdf',
          file: 'chip_synth.sdf',
          consumer: 'Gate-Level Simulation (GLS)',
          snippet: `(CELL (CELLTYPE "NAND2_X1") (INSTANCE U1)\n  (DELAY (ABSOLUTE\n    (IOPATH A Y (0.041:0.041:0.041) (0.038:0.038:0.038))))\n)`,
          desc: 'Standard Delay Format annotating realistic gate delays onto `chip_synth.v` during simulation.',
        },
        {
          id: 'timing_rpt',
          file: 'reports/timing.rpt',
          consumer: 'Synthesis Engineer Signoff',
          snippet: `Startpoint: U_REG1/CK | Endpoint: U_REG2/D\nData Required Time :  1.75 ns\nData Arrival Time  :  1.63 ns\nSlack (MET)        : +0.12 ns  (WNS >= 0!)`,
          desc: 'Proves Worst Negative Slack (WNS) >= 0 so every path meets target clock frequency.',
        },
        {
          id: 'sdc_ddc',
          file: 'chip_mapped.sdc + chip.ddc',
          consumer: 'Floorplanning & Session Reload',
          snippet: `# chip_mapped.sdc passed to Floorplan/Innovus/ICC2\n# chip.ddc stores compiled binary session for ECO`,
          desc: 'Propagates clock/IO constraints to Floorplanning and saves an instant binary checkpoint.',
        },
      ],
    },
    labData: {
      type: 'qor_output_audit',
      instructions: 'Inspect the synthesis timing path (`Slack = -0.05 ns` with `BUF_X1`). Upsize the buffer (`BUF_X2` or `BUF_X4`) to achieve `Slack >= 0.00 ns`, and check off the required `.sdf` + `_synth.v` handoff files.',
      targetGoal: 'Achieve positive setup slack (`WNS >= 0.00 ns`) and certify the output file bundle.',
    },
    quizData: [
      {
        question: 'Which synthesis output file exports calculated gate and wire timing delays for Gate-Level Simulation (GLS)?',
        options: [
          'Unified Power Format (`.upf`)',
          'Standard Delay Format (`.sdf`)',
          'GDSII Polygon Stream (`.gds`)',
          'Library Exchange Format (`.lef`)',
        ],
        correctIndex: 1,
        explanation: '`.sdf` (Standard Delay Format) stores exact rise/fall propagation delays and timing checks (`setup`/`hold`) so Verilog simulators can verify post-synthesis timing behavior.',
      },
      {
        question: 'How does a post-synthesis Gate-Level Netlist (`_synth.v`) differ structurally from the input RTL Verilog file?',
        options: [
          'The gate-level netlist contains SPICE transistor differential equations',
          'The gate-level netlist is written in binary GDSII format',
          'The gate-level netlist adds testbench `$display` statements for debugging',
          'The gate-level netlist contains only instantiated foundry standard-cell gates (`NAND2_X1`, `DFF_X1`) and wires, with no behavioral `always` blocks or `+` operators',
        ],
        correctIndex: 3,
        explanation: 'Synthesis converts all behavioral RTL expressions (`always`, `if-else`, `+`) into structural standard-cell module instantiations interconnected by wires.',
      },
    ],
  },

  // ─── LEVEL 14: SILICON FOUNDRY CAPSTONE ────────────────────────────────────
  {
    id: 'syn-14',
    order: 14,
    title: 'The Silicon Foundry Capstone',
    topic: 'Complete PDK, File Architecture, DFT Scan & Floorplan Handoff',
    description:
      'Master the complete Synthesis file map! Verify every input, PDK file, DFT scan output, and QoR signoff report to hand off a clean gate-level netlist to Floorplanning.',
    xpReward: 60,
    starThresholds: [24, 45, 60],
    pointsRequired: 540,
    duration: '~15 min',
    conceptExplanation: {
      summary:
        'Congratulations on reaching the Silicon Foundry Capstone! Before your gate-level netlist enters Kingdom 3 (Floorplanning), synthesis performs one final essential step: **DFT (Design for Testability) Scan Insertion**. Standard flip-flops (`DFF`) are replaced with Scan Flip-Flops (`SDFF`) connected into a serial shift chain (`Scan-In` → `Scan-Out`) so factory test machines can verify manufactured silicon chips for physical defects. As a Lead Synthesis Architect, you now understand the entire ASIC Synthesis & PDK file pipeline from end to end: Input RTL (`.v`, `filelist.f`) + Constraints (`.sdc`, `.upf`) + PDK & Cell Libraries (`.lib`/`.db`, `tech.lef`, `cells.lef`, `.tlup`) driven by `run_synth.tcl` produce certified Outputs (`_synth.v`, `_mapped.sdc`, `.sdf`, `.ddc`, `.rpt`)—while leaving `.gds`, `.cdl`, and `.drc`/`.lvs` for Physical Signoff.',
      keyConcepts: [
        'Complete Input Bundle: RTL (`.v`/`.sv`), Liberty (`.lib`/`.db`), Constraints (`.sdc`), Power Intent (`.upf`), and Physical LEF/RC (`tech.lef`, `cells.lef`, `.tlup`).',
        'What Synthesis Does NOT Read: `.gds`/`.oas`, `.drc`/`.lvs` ruledecks, `.cdl` schematics, and `_tb.v` testbenches.',
        'DFT Scan Insertion: Converts DFFs into `SDFF` Scan Flip-Flops (controlled by `SE` Scan Enable) and exports a `.scandef` file for P&R scan reordering.',
        'Final QoR Certification: `WNS >= 0 ps`, `Unmapped GTECH = 0`, `Unintended Latches = 0`, and `DFT Scan Coverage > 99%`.',
        'Handoff to Floorplanning (Kingdom 3): Delivers `design_synth.v` + `design_mapped.sdc` + `design.scandef` + PDK LEF/Tech files.',
      ],
      whyItMatters:
        'Mastering the exact inputs, outputs, and PDK boundaries of Logic Synthesis is the cornerstone skill of every ASIC Synthesis, Physical Design, and STA engineer.',
      beginnerAnalogy:
        'You have now mastered every passport, blueprint, ingredient chart, and inspection certificate in the Silicon Foundry! Checking DFT Scan Chains is like plugging in the car’s OBD factory scanner before rolling your finished blueprint out to the Floorplanning construction site.',
      beginnerTip:
        'Bookmark this file map in your mind: **Input** = `.v + .lib/.db + .sdc (+ .upf/.lef/.tlup)`; **Output** = `_synth.v + _mapped.sdc + .sdf + .rpt`!',
    },
    explorerData: {
      type: 'capstone_file_ecosystem',
      title: 'Complete ASIC Synthesis & PDK Master Reference Matrix',
      categories: [
        {
          name: 'Designer Inputs',
          color: '#818cf8',
          files: ['.v / .sv (Synthesizable RTL)', 'filelist.f (RTL Manifest)', '.sdc (Timing Constraints)', '.upf / .cpf (Power Intent)'],
        },
        {
          name: 'PDK & Cell Library (Used in Synthesis)',
          color: '#f59e0b',
          files: ['.lib / .db (Liberty Timing & Power)', 'tech.lef + cells.lef (Physical Synthesis)', '.tlup / .captable (Wire RC Tables)', '.v (Cell Sim) via GLS'],
        },
        {
          name: 'PDK Files (Other Stages Only)',
          color: '#94a3b8',
          files: ['.sp / .mod (SPICE -> builds .lib)', '.gds / .oas (Final Mask Layout)', '.cdl (Transistor Netlist -> LVS)', '.drc / .lvs / .map (Signoff)'],
        },
        {
          name: 'Synthesis Outputs -> Next Stages',
          color: '#10b981',
          files: ['_synth.v (Gate Netlist -> Floorplan)', '_mapped.sdc (Constraints -> Floorplan)', '.sdf (Delays -> Gate-Level Sim)', '.ddc + .rpt + .scandef (DB & Signoff)'],
        },
      ],
    },
    labData: {
      type: 'capstone_signoff_lab',
      instructions: 'Complete the 3-part Foundry Capstone Signoff: (1) Confirm the valid Synthesis Input File bundle, (2) Enable DFT Scan Chain insertion (`SDFF`), and (3) Review & certify QoR (`WNS >= 0`, `0` unmapped cells) to export the Floorplanning handoff package.',
      targetGoal: 'Complete all 3 capstone verification checks to earn the Synthesizer achievement and unlock Floorplanning.',
    },
    quizData: [
      {
        question: 'Which complete file package is handed off from Synthesis to the Floorplanning & Place-and-Route team?',
        options: [
          'Only the raw behavioral RTL testbench (`_tb.v`) and `.sp` SPICE models',
          'Only the final `.gds` mask layout and `.drc` ruledeck',
          'The synthesized gate-level netlist (`_synth.v`), mapped `.sdc` constraints, optional `.scandef`, plus PDK/Library `.lib` & `.lef`/`.tlup` files',
          'Only the `.sdf` simulation delay file',
        ],
        correctIndex: 2,
        explanation: 'Floorplanning and Place & Route require the synthesized structural netlist (`_synth.v`), timing constraints (`_mapped.sdc`), scan chain definition (`.scandef`), and PDK physical/timing libraries (`.lef`, `.lib`, `.tlup`).',
      },
      {
        question: 'Which PDK file is NEVER loaded as an input to a standard digital logic synthesis run?',
        options: [
          'Technology & Cell LEF files (`tech.lef`, `cells.lef`) during physical synthesis',
          'Foundry DRC ruledecks (`.drc`) and full GDSII mask layouts (`.gds`)',
          'Design Constraint files (`.sdc`)',
          'Standard-Cell Liberty timing files (`.lib` / `.db`)',
        ],
        correctIndex: 1,
        explanation: 'DRC ruledecks and raw GDSII polygon layouts are strictly for post-routing physical verification and tapeout—logic synthesis works at the cell abstraction level (`.lib`, `.lef`, `.tlup`).',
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
