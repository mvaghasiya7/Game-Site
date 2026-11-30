/**
 * studiosData.js
 * ==============
 * Central metadata configuration for all 8 Kingdom Studios.
 *
 * Each kingdom has an individual Studio located at the end of its kingdom page
 * as a dedicated hands-on practice area after completing the regular levels.
 */

export const STUDIOS = {
  'rtl-understanding': {
    id: 'rtl-studio',
    kingdomId: 'rtl-understanding',
    name: 'RTL Logic Studio',
    subtitle: 'Digital Logic Simulator & HDL Workbench',
    emoji: '⚡',
    color: '#7c3aed',
    badge: 'Digital CAD Lab',
    tagline: 'Design, simulate, and export synthesizable Verilog circuits',
    description:
      'A hands-on digital logic design playground. Wire interactive gates, build multi-bit datapaths and ALUs, simulate real-time clock waveforms, design finite state machines (FSM), and export synthesizable IEEE 1364 Verilog.',
    objectives: [
      'Wire schematic gates and verify Boolean truth tables with live logic probes',
      'Design sequential flip-flops, registers, counters, and 8-bit ALUs',
      'Model Moore and Mealy finite state machines with live state transitions',
      'Inspect real-time timing waveforms and export clean synthesizable Verilog',
    ],
    features: [
      'Interactive Schematic Canvas with drag-and-drop logic gates',
      'Multi-channel real-time logic analyzer and waveform visualizer',
      'Datapath laboratory with full adder, multiplexer, and ALU synthesis',
      'FSM Studio with interactive state transition graph & Verilog generation',
    ],
    componentType: 'rtl',
    iframeUrl: '/studios/rtl/index.html',
    externalIframeUrl: '/studios/rtl/index.html',
  },

  'synthesis': {
    id: 'synthesis-studio',
    kingdomId: 'synthesis',
    name: 'Silicon Foundry Studio',
    subtitle: 'Logic Synthesis, Technology Mapping & Pre-Layout Timing',
    emoji: '⚗️',
    color: '#2563eb',
    badge: 'Synthesis Foundry',
    tagline: 'Transform behavioral RTL into optimized standard-cell gate netlists',
    description:
      'Translate behavioral RTL descriptions into optimized standard-cell gate netlists. Characterize Liberty (.lib) lookup tables, constrain clocks via Synopsys Design Constraints (SDC), and optimize pre-layout Worst Negative Slack (WNS).',
    objectives: [
      'Analyze standard-cell library timing arcs, transition times, and output load capacitance',
      'Apply clock periods, input/output delays, and setup uncertainty via SDC constraints',
      'Evaluate gate-level technology mapping trade-offs between Area, Delay, and Dynamic Power',
      'Diagnose pre-layout setup violations before physical placement commits cells to rows',
    ],
    features: [
      'Synopsys Design Constraints (SDC) interactive editor and rule validator',
      'Liberty (.lib) Non-Linear Delay Model (NLDM) lookup table visualizer',
      'Pre-layout timing path tracer and slack histogram analyzer',
      'Gate-level area vs. frequency optimization trade-off explorer',
    ],
    componentType: 'sta',
    stage: 'synthesis',
    iframeUrl: '/studios/sta/index.html',
  },

  'floorplanning': {
    id: 'floorplan-studio',
    kingdomId: 'floorplanning',
    name: 'Floorplan Studio 3.0',
    subtitle: 'Professional ASIC Floorplanning CAD Suite',
    emoji: '📐',
    color: '#0284c7',
    badge: 'Physical CAD 3.0',
    tagline: 'Interactive multi-macro placement, PDN mesh synthesis & nodal IR drop',
    description:
      'Full-featured physical layout CAD environment. Interactively place RAM/ROM macros, configure core boundaries and aspect ratios, synthesize PDN power meshes (VDD/VSS straps & rings), solve nodal static IR drop, and export sign-off LEF/DEF files.',
    objectives: [
      'Adjust die aspect ratio, core margins, and target row site utilization',
      'Position SRAM macros with legal spacing halos and optimal pin access channels',
      'Synthesize robust power delivery networks (PDN) and solve nodal matrix IR drop',
      'Analyze 2D routing congestion maps and export industry-standard LEF/DEF sign-off artifacts',
    ],
    features: [
      'Full 2D interactive layout canvas with pan, zoom, grid-snapping, and distance ruler',
      'Automated EDA design assistants: Macro Legalizer, Pin Legalizer, and PDN Grid Generator',
      'Finite difference nodal matrix MNA static IR drop solver & hot-spot viewer',
      'Full export pipeline: LEF, DEF, JSON snapshots, and ASCII sign-off handoff reports',
    ],
    componentType: 'floorplanning',
  },

  'placement': {
    id: 'placement-studio',
    kingdomId: 'placement',
    name: 'Placement Studio',
    subtitle: 'Standard Cell Snapping, Congestion & Wirelength Optimization',
    emoji: '📍',
    color: '#10b981',
    badge: 'Placement Lab',
    tagline: 'Legalize cell rows, minimize wirelength, and alleviate routing congestion',
    description:
      'Snap millions of standard cells to legal row sites while minimizing Half-Perimeter Wirelength (HPWL) and eliminating local routing congestion hotspots. Experience timing-driven placement clustering and buffer tree insertion.',
    objectives: [
      'Balance global placement density and eliminate standard-cell overlap',
      'Evaluate Half-Perimeter Wirelength (HPWL) and Steiner tree routing estimations',
      'Identify and alleviate local pin density bottlenecks and cell congestion',
      'Perform timing-driven placement optimizations on high-fanout nets',
    ],
    features: [
      'Row-site legalization engine with dynamic standard-cell snapping',
      'Flute-based Steiner tree and Half-Perimeter Wirelength (HPWL) calculator',
      'Global routing congestion heatmap with overflow threshold filtering',
      'Placement-stage timing estimator with wireload and Elmore delay models',
    ],
    componentType: 'sta',
    stage: 'placement',
    iframeUrl: '/studios/sta/index.html',
  },

  'cts': {
    id: 'cts-studio',
    kingdomId: 'cts',
    name: 'Clock Tree Studio',
    subtitle: 'Clock Network Synthesis, Latency Balancing & Skew Analyzer',
    emoji: '⏱️',
    color: '#f59e0b',
    badge: 'Clock Tree Lab',
    tagline: 'Balance clock buffer trees, minimize skew, and analyze propagated latency',
    description:
      'Synthesize symmetric H-tree and fishbone clock distribution networks. Balance insertion delay across sequential registers, minimize clock skew, manage clock power with dynamic clock gating, and analyze propagated clock timing.',
    objectives: [
      'Build balanced clock buffer distribution trees to synchronous registers',
      'Analyze clock skew (launch vs. capture latency) across all PVT corners',
      'Validate setup and hold margins with propagated clock delay networks',
      'Implement dynamic clock gating cells to reduce synchronous switching power',
    ],
    features: [
      'Interactive H-tree and mesh clock distribution topology builder',
      'Clock skew histogram analyzer across PVT corners (SS, TT, FF)',
      'Launch vs. capture path propagated delay visualizer with buffer insertion',
      'Dynamic power dissipation and clock tree capacitance reports',
    ],
    componentType: 'cts',
    stage: 'cts',
    iframeUrl: '/studios/sta/index.html',
  },

  'routing': {
    id: 'routing-studio',
    kingdomId: 'routing',
    name: 'Routing Studio',
    subtitle: 'Global & Detailed Routing, SPEF Parasitic Sign-Off',
    emoji: '🛣️',
    color: '#ec4899',
    badge: 'Routing Suite',
    tagline: 'Multi-layer metal routing, DRC violation repair & SPEF parasitic extraction',
    description:
      'Connect all standard cell pins and macros using multi-metal layer routing. Resolve global tile congestion, execute detailed grid routing, avoid DRC design rule violations, extract 3D parasitic RC into SPEF, and sign off signal integrity.',
    objectives: [
      'Plan multi-layer metal assignments (horizontal vs. vertical routing tracks)',
      'Perform rip-up and reroute iterations to resolve short and open DRC violations',
      'Extract distributed resistance and capacitance networks into standard SPEF files',
      'Validate crosstalk glitch noise and Elmore wire delay on high-speed nets',
    ],
    features: [
      'Multi-layer metal stack visualizer (Metal 1 through Metal 8 tracks & vias)',
      'Maze router with rip-up, reroute, and automated DRC error resolution',
      'SPEF (Standard Parasitic Exchange Format) extraction generator',
      'Coupling capacitance crosstalk glitch and signal integrity checker',
    ],
    componentType: 'routing',
    stage: 'routing',
    iframeUrl: '/studios/sta/index.html',
  },

  'filler-cells': {
    id: 'filler-studio',
    kingdomId: 'filler-cells',
    name: 'Physical Sign-Off Studio',
    subtitle: 'DRC, Well Continuity, Metal Density & Antenna Sign-Off',
    emoji: '🧱',
    color: '#8b5cf6',
    badge: 'Sign-Off Lab',
    tagline: 'Insert decap/filler cells, ensure well continuity, and verify metal density',
    description:
      'Fill every empty row space with non-functional capacitor and diode filler cells to maintain continuous N-well and P-well implants. Verify foundry metal density rules with chemical-mechanical polishing (CMP) dummy metal fill.',
    objectives: [
      'Insert standard filler cells to ensure N-well continuity and substrate tap connections',
      'Perform de-coupling capacitor (decap) cell insertion to mitigate dynamic voltage droop',
      'Verify metal layer density rules and generate dummy CMP fill patterns',
      'Run antenna rule checks and insert protection diodes on long gate routing nets',
    ],
    features: [
      'Automatic filler cell sizing and gap-filling optimization engine',
      'De-coupling capacitor (decap) budgeting tool for power rail stability',
      'Foundry metal density gradient analyzer with CMP dummy fill synthesis',
      'Antenna ratio verification and diode protection clamp placement',
    ],
    componentType: 'signoff',
    stage: 'filler-cells',
  },

  'gds': {
    id: 'gds-studio',
    kingdomId: 'gds',
    name: 'GDS Tape-Out Studio',
    subtitle: 'Streamout Generation, Mask Layout & Tape-Out Sign-Off',
    emoji: '💾',
    color: '#06b6d4',
    badge: 'Tape-Out Studio',
    tagline: 'Generate binary GDSII/OASIS, sign off Golden DRC/LVS, and freeze fabrication',
    description:
      'The final destination of the ASIC physical design flow. Convert the verified DEF database into stream format (GDSII / OASIS), perform full-chip Hierarchical DRC and Layout Versus Schematic (LVS) comparison, and sign off the tape-out package.',
    objectives: [
      'Generate production-grade GDSII and OASIS binary streamout files',
      'Execute Golden DRC and LVS checks against the synthesized transistor netlist',
      'Verify seal ring, scribe lines, alignment marks, and optical proximity corrections (OPC)',
      'Sign off the tape-out documentation package for semiconductor foundry fabrication',
    ],
    features: [
      'Full DEF-to-GDSII / OASIS binary streamout compiler and layer map verification',
      'Hierarchical DRC engine with multi-patterning and design rule clearance',
      'Layout Versus Schematic (LVS) device extraction and netlist equivalence proof',
      'Final Foundry Handoff Sign-off checklist, MD5 checksum, and release package generator',
    ],
    componentType: 'signoff',
    stage: 'gds',
  },
};

/**
 * Get Studio metadata for a given kingdomId.
 */
export function getStudioForKingdom(kingdomId) {
  return STUDIOS[kingdomId] || null;
}
