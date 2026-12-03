/**
 * SynthesisDiagrams.jsx
 * =====================
 * High-contrast, clean SVG conceptual schematics for Synthesis Kingdom levels.
 * Illustrates architecture, signal flow, and physical geometry visually
 * WITHOUT revealing lab or quiz answers.
 */

import React from 'react';

export function SynthesisDiagram({ levelId, state = {} }) {
  switch (levelId) {
    case 'syn-1':
      return <SynthesisFileEcosystemDiagram />;
    case 'syn-2':
      return <PDKArchitectureDiagram />;
    case 'syn-3':
      return <RTLSynthesizableDiagram />;
    case 'syn-4':
      return <SPICEToLibPVTDiagram pvt={state.pvtCorner} />;
    case 'syn-5':
      return <StandardCellMultiViewDiagram selectedDrive={state.selectedDrive || 'INV_X2'} selectedVt={state.selectedVt || 'LVT'} />;
    case 'syn-6':
      return <LibertyNLDMDiagram slew={state.selectedSlew || 50} cap={state.selectedCap || 15} />;
    case 'syn-7':
      return <LEFDualDiagram pinOffset={state.pinOffset ?? 0.08} />;
    case 'syn-8':
      return <ParasiticCrossSectionDiagram wireLayer={state.wireLayer || 'M1'} />;
    case 'syn-9':
      return <SDCConstraintDiagram period={state.clockPeriod || 4.0} uncertainty={state.clockUncertainty || 0.25} inputDelay={state.inputDelay || 1.2} />;
    case 'syn-10':
      return <UPFPowerDomainDiagram />;
    case 'syn-11':
      return <BackendFlowDiagram />;
    case 'syn-12':
      return <TclCompilationDiagram />;
    case 'syn-13':
      return <TimingPathDiagram bufferSize={state.bufferSize || 'BUF_X1'} />;
    case 'syn-14':
      return <CapstoneArchitectureDiagram />;
    default:
      return <SynthesisFileEcosystemDiagram />;
  }
}

// ─── Level 1: Conceptual Synthesis Flow ───────────────────────────────────────
function SynthesisFileEcosystemDiagram() {
  return (
    <div className="syn-diagram-card">
      <div className="syn-diagram-title">📐 Figure 1: Conceptual Flow of Logic Synthesis</div>
      <svg viewBox="0 0 760 140" className="syn-svg">
        <rect x="20" y="25" width="165" height="90" rx="8" fill="#1e1b4b" stroke="#818cf8" strokeWidth="2" />
        <text x="102" y="55" textAnchor="middle" fill="#e0e7ff" fontSize="12" fontWeight="800">Project Files</text>
        <text x="102" y="75" textAnchor="middle" fill="#a5b4fc" fontSize="10">Behavior, Timing &amp;</text>
        <text x="102" y="92" textAnchor="middle" fill="#a5b4fc" fontSize="10">Target Cell Rules</text>

        <path d="M 190 70 L 250 70" stroke="#94a3b8" strokeWidth="2.5" />

        <rect x="255" y="20" width="230" height="100" rx="10" fill="#0f172a" stroke="#f59e0b" strokeWidth="2.5" />
        <text x="370" y="48" textAnchor="middle" fill="#fbbf24" fontSize="12.5" fontWeight="800">SYNTHESIS ENGINE</text>
        <text x="370" y="72" textAnchor="middle" fill="#cbd5e1" fontSize="10.5">1. Translate → Generic Logic</text>
        <text x="370" y="90" textAnchor="middle" fill="#cbd5e1" fontSize="10.5">2. Optimize → 3. Map to Cells</text>

        <path d="M 490 70 L 550 70" stroke="#10b981" strokeWidth="2.5" />

        <rect x="555" y="25" width="185" height="90" rx="8" fill="#064e3b" stroke="#34d399" strokeWidth="2" />
        <text x="647" y="55" textAnchor="middle" fill="#a7f3d0" fontSize="12" fontWeight="800">Foundry Handoff</text>
        <text x="647" y="75" textAnchor="middle" fill="#ffffff" fontSize="10.5">Mapped Netlist &amp;</text>
        <text x="647" y="92" textAnchor="middle" fill="#ffffff" fontSize="10.5">Verification Reports</text>
      </svg>
    </div>
  );
}

// ─── Level 2: Conceptual PDK Split (No file-to-stage answer key!) ────────────
function PDKArchitectureDiagram() {
  return (
    <div className="syn-diagram-card">
      <div className="syn-diagram-title">📐 Figure 2: How a Foundry PDK Bridges Silicon Physics &amp; EDA Software</div>
      <svg viewBox="0 0 740 135" className="syn-svg">
        <rect x="20" y="20" width="185" height="95" rx="8" fill="#1e293b" stroke="#f59e0b" strokeWidth="2" />
        <text x="112" y="52" textAnchor="middle" fill="#fbbf24" fontSize="12" fontWeight="800">Foundry Silicon Fab</text>
        <text x="112" y="74" textAnchor="middle" fill="#cbd5e1" fontSize="10">Transistors, Metal Layers</text>
        <text x="112" y="92" textAnchor="middle" fill="#cbd5e1" fontSize="10">&amp; Lithography Limits</text>

        <path d="M 210 67 L 260 67" stroke="#f59e0b" strokeWidth="2.5" />

        <rect x="265" y="18" width="190" height="98" rx="8" fill="#0f172a" stroke="#38bdf8" strokeWidth="2" />
        <text x="360" y="48" textAnchor="middle" fill="#38bdf8" fontSize="12" fontWeight="800">Process Design Kit</text>
        <text x="360" y="68" textAnchor="middle" fill="#ffffff" fontSize="10.5">Tech Stack + Rules</text>
        <text x="360" y="88" textAnchor="middle" fill="#94a3b8" fontSize="10">+ Cell Views</text>

        <path d="M 460 50 L 520 38" stroke="#818cf8" strokeWidth="2" />
        <path d="M 460 85 L 520 97" stroke="#10b981" strokeWidth="2" />

        <rect x="525" y="16" width="195" height="44" rx="6" fill="#1e1b4b" stroke="#818cf8" />
        <text x="622" y="36" textAnchor="middle" fill="#c7d2fe" fontSize="11" fontWeight="800">Frontend EDA Tools</text>
        <text x="622" y="51" textAnchor="middle" fill="#a5b4fc" fontSize="9.5">Logic &amp; Electrical Modeling</text>

        <rect x="525" y="75" width="195" height="44" rx="6" fill="#064e3b" stroke="#10b981" />
        <text x="622" y="95" textAnchor="middle" fill="#a7f3d0" fontSize="11" fontWeight="800">Backend EDA Tools</text>
        <text x="622" y="110" textAnchor="middle" fill="#6ee7b7" fontSize="9.5">Physical Geometry &amp; Rules</text>
      </svg>
    </div>
  );
}

// ─── Level 3: Hardware RTL vs Simulation Conceptual Boundary ──────────────────
function RTLSynthesizableDiagram() {
  return (
    <div className="syn-diagram-card">
      <div className="syn-diagram-title">📐 Figure 3: Synthesizable Hardware Logic vs. Testbench Simulation Environment</div>
      <svg viewBox="0 0 720 130" className="syn-svg">
        <rect x="25" y="22" width="305" height="86" rx="8" fill="#064e3b" stroke="#10b981" strokeWidth="2" />
        <text x="177" y="48" textAnchor="middle" fill="#6ee7b7" fontSize="11.5" fontWeight="800">Design Under Test (Hardware RTL)</text>
        <text x="177" y="70" textAnchor="middle" fill="#ffffff" fontSize="10.5">Registers, Combinational Gates &amp; Wires</text>
        <text x="177" y="88" textAnchor="middle" fill="#a7f3d0" fontSize="10">Translated into physical silicon cells</text>

        <rect x="370" y="22" width="325" height="86" rx="8" fill="#1e293b" stroke="#94a3b8" strokeWidth="2" />
        <text x="532" y="48" textAnchor="middle" fill="#e2e8f0" fontSize="11.5" fontWeight="800">Verification Harness (Simulator Only)</text>
        <text x="532" y="70" textAnchor="middle" fill="#cbd5e1" fontSize="10.5">Virtual Clocks, Time Waits &amp; Log Printing</text>
        <text x="532" y="88" textAnchor="middle" fill="#94a3b8" fontSize="10">Runs on CPU simulator; not fabricated on wafer</text>
      </svg>
    </div>
  );
}

// ─── Level 4: SPICE to Liberty PVT Flow (Neutral, No Corner Spoilers) ─────────
function SPICEToLibPVTDiagram({ pvt = { process: 'TT', voltage: '1.08', temp: '25' } }) {
  return (
    <div className="syn-diagram-card">
      <div className="syn-diagram-title">📐 Figure 4: Transistor Physics Characterization Across Process, Voltage &amp; Temperature</div>
      <svg viewBox="0 0 740 132" className="syn-svg">
        <rect x="20" y="22" width="190" height="88" rx="8" fill="#1e1b4b" stroke="#818cf8" strokeWidth="2" />
        <text x="115" y="48" textAnchor="middle" fill="#c7d2fe" fontSize="11.5" fontWeight="800">Transistor Models</text>
        <text x="115" y="69" textAnchor="middle" fill="#ffffff" fontSize="10">BSIM / FinFET Equations</text>
        <text x="115" y="88" textAnchor="middle" fill="#a5b4fc" fontSize="9.5">Non-linear I-V &amp; C-V curves</text>

        <path d="M 215 66 L 265 66" stroke="#f59e0b" strokeWidth="2.5" />
        <text x="240" y="54" textAnchor="middle" fill="#fbbf24" fontSize="9" fontWeight="700">Sim</text>

        <rect x="270" y="22" width="210" height="88" rx="8" fill="#111827" stroke="#f59e0b" strokeWidth="2" />
        <text x="375" y="46" textAnchor="middle" fill="#fbbf24" fontSize="11" fontWeight="800">Active Operating Point</text>
        <text x="375" y="70" textAnchor="middle" fill="#ffffff" fontSize="13" fontWeight="800">
          {pvt.process} · {pvt.voltage}V · {pvt.temp}°C
        </text>
        <text x="375" y="91" textAnchor="middle" fill="#94a3b8" fontSize="9.5">Process · Supply · Junction Temp</text>

        <path d="M 485 66 L 535 66" stroke="#38bdf8" strokeWidth="2.5" />

        <rect x="540" y="22" width="180" height="88" rx="8" fill="#082f49" stroke="#38bdf8" strokeWidth="2" />
        <text x="630" y="48" textAnchor="middle" fill="#bae6fd" fontSize="11.5" fontWeight="800">Corner Timing Table</text>
        <text x="630" y="70" textAnchor="middle" fill="#ffffff" fontSize="10" fontFamily="monospace">
          {pvt.process.toLowerCase()}_{pvt.voltage}v_{pvt.temp}c
        </text>
        <text x="630" y="88" textAnchor="middle" fill="#38bdf8" fontSize="9.5">Pre-computed gate delays</text>
      </svg>
    </div>
  );
}

// ─── Level 5: Physical Standard Cell Anatomy (No 5-File Answer List!) ─────────
function StandardCellMultiViewDiagram({ selectedDrive = 'INV_X2', selectedVt = 'LVT' }) {
  const mult = { INV_X1: 1, INV_X2: 2, INV_X4: 4, INV_X8: 8 }[selectedDrive] || 2;
  return (
    <div className="syn-diagram-card">
      <div className="syn-diagram-title">📐 Figure 5: Standard-Cell Silicon Row Geometry &amp; Drive Scaling ({selectedDrive}_{selectedVt})</div>
      <svg viewBox="0 0 740 138" className="syn-svg">
        <rect x="35" y="20" width={140 + mult * 22} height="98" fill="#0f172a" stroke="#38bdf8" strokeWidth="2" />
        <rect x="30" y="20" width={150 + mult * 22} height="13" fill="#dc2626" />
        <text x="90" y="30" fill="#ffffff" fontSize="9" fontWeight="800">VDD Rail (Abuts Neighbors)</text>
        <rect x="30" y="105" width={150 + mult * 22} height="13" fill="#2563eb" />
        <text x="90" y="115" fill="#ffffff" fontSize="9" fontWeight="800">VSS Rail (Abuts Neighbors)</text>

        <rect x="55" y="42" width={100 + mult * 18} height="24" rx="4" fill="#7f1d1d" opacity="0.65" />
        <text x={105 + mult * 9} y="58" textAnchor="middle" fill="#fecaca" fontSize="9.5">PMOS Pull-Up Network</text>

        <rect x="55" y="72" width={100 + mult * 18} height="24" rx="4" fill="#1e3a8a" opacity="0.65" />
        <text x={105 + mult * 9} y="88" textAnchor="middle" fill="#bfdbfe" fontSize="9.5">NMOS Pull-Down Network</text>

        <rect x="420" y="22" width="295" height="94" rx="8" fill="#111827" stroke="#334155" />
        <text x="567" y="44" textAnchor="middle" fill="#f59e0b" fontSize="11" fontWeight="800">Active Selection Profile</text>
        <text x="567" y="66" textAnchor="middle" fill="#ffffff" fontSize="12" fontWeight="800">{selectedDrive} · {selectedVt}</text>
        <text x="567" y="87" textAnchor="middle" fill="#94a3b8" fontSize="10">Uniform row height · Width scales with drive</text>
        <text x="567" y="104" textAnchor="middle" fill="#38bdf8" fontSize="9.5">Same footprint shared across Vt flavors</text>
      </svg>
    </div>
  );
}

// ─── Level 6: 2D NLDM Lookup Curve (No Quiz Axis Keyword Spoilers!) ───────────
function LibertyNLDMDiagram({ slew = 50, cap = 15 }) {
  return (
    <div className="syn-diagram-card">
      <div className="syn-diagram-title">📐 Figure 6: 2D Non-Linear Delay Lookup Interpolation Surface</div>
      <svg viewBox="0 0 700 130" className="syn-svg">
        <line x1="80" y1="100" x2="380" y2="100" stroke="#94a3b8" strokeWidth="2" />
        <line x1="80" y1="100" x2="80" y2="20" stroke="#94a3b8" strokeWidth="2" />
        <text x="230" y="122" textAnchor="middle" fill="#cbd5e1" fontSize="11">Horizontal Table Variable (ps)</text>
        <text x="36" y="60" textAnchor="middle" fill="#cbd5e1" fontSize="11" transform="rotate(-90 36 60)">Vertical Table Variable (fF)</text>

        {[140, 200, 260, 320].map((x, i) => (
          <line key={i} x1={x} y1="25" x2={x} y2="100" stroke="#334155" strokeDasharray="3 3" />
        ))}
        {[40, 60, 80].map((y, i) => (
          <line key={i} x1="80" y1={y} x2="360" y2={y} stroke="#334155" strokeDasharray="3 3" />
        ))}

        <circle cx={80 + (slew / 200) * 260} cy={100 - (cap / 60) * 75} r="6" fill="#38bdf8" stroke="#ffffff" strokeWidth="2" />
        <text x={95 + (slew / 200) * 260} y={95 - (cap / 60) * 75} fill="#38bdf8" fontSize="11" fontWeight="800">
          ({slew} ps, {cap} fF)
        </text>

        <rect x="425" y="24" width="250" height="80" rx="8" fill="#111827" stroke="#1f2937" />
        <text x="550" y="48" textAnchor="middle" fill="#f59e0b" fontSize="11" fontWeight="700">Bilinear Interpolation</text>
        <text x="550" y="70" textAnchor="middle" fill="#cbd5e1" fontSize="10">Computes cell delay between</text>
        <text x="550" y="88" textAnchor="middle" fill="#94a3b8" fontSize="10">4 surrounding table entries</text>
      </svg>
    </div>
  );
}

// ─── Level 7: Physical Cell Abstract & Routing Grid (No Target/Order Spoilers) ─
function LEFDualDiagram({ pinOffset = 0.08 }) {
  const pinX = 160 + pinOffset * 200;

  return (
    <div className="syn-diagram-card">
      <div className="syn-diagram-title">📐 Figure 7: Standard-Cell Physical Boundary, Pin Polygon &amp; Internal Obstruction</div>
      <svg viewBox="0 0 720 132" className="syn-svg">
        <rect x="55" y="20" width="350" height="92" fill="#090d16" stroke="#38bdf8" strokeWidth="2" />
        <text x="65" y="34" fill="#38bdf8" fontSize="10" fontWeight="700">Cell Bounding Box + Metal Routing Tracks</text>

        {[120, 160, 200, 240, 280, 320, 360].map((x) => (
          <line key={x} x1={x} y1="15" x2={x} y2="115" stroke="#334155" strokeDasharray="2 2" />
        ))}

        <rect x="230" y="42" width="110" height="50" fill="#ef4444" opacity="0.3" stroke="#ef4444" strokeDasharray="3 2" />
        <text x="285" y="70" textAnchor="middle" fill="#fca5a5" fontSize="10" fontWeight="700">Internal Keep-Out (OBS)</text>

        <rect x={pinX} y="55" width="24" height="24" fill="#38bdf8" stroke="#ffffff" strokeWidth="1.5" />
        <text x={pinX + 12} y="71" textAnchor="middle" fill="#ffffff" fontSize="11" fontWeight="800">A</text>

        <rect x="358" y="55" width="24" height="24" fill="#10b981" stroke="#ffffff" strokeWidth="1.5" />
        <text x="370" y="71" textAnchor="middle" fill="#ffffff" fontSize="11" fontWeight="800">Y</text>

        <rect x="435" y="24" width="255" height="84" rx="8" fill="#111827" stroke="#334155" />
        <text x="562" y="48" textAnchor="middle" fill="#f59e0b" fontWeight="800" fontSize="11">Pin A Position on Track Grid</text>
        <text x="562" y="72" textAnchor="middle" fill="#ffffff" fontSize="12" fontWeight="700">
          Current Offset: {pinOffset.toFixed(2)} µm
        </text>
        <text x="562" y="92" textAnchor="middle" fill="#94a3b8" fontSize="9.5">Dotted vertical lines = M1 routing tracks</text>
      </svg>
    </div>
  );
}

// ─── Level 8: 3D Metal Stack Cross-Section (No File-to-Stage Spoilers!) ───────
function ParasiticCrossSectionDiagram({ wireLayer = 'M1' }) {
  return (
    <div className="syn-diagram-card">
      <div className="syn-diagram-title">📐 Figure 8: 3D Metal Interconnect Cross-Section (Resistance R &amp; Capacitance C)</div>
      <svg viewBox="0 0 740 135" className="syn-svg">
        {/* Oxide substrate */}
        <rect x="40" y="102" width="420" height="20" fill="#1e293b" stroke="#475569" />
        <text x="250" y="116" textAnchor="middle" fill="#94a3b8" fontSize="10" fontWeight="700">Silicon Substrate</text>

        {/* M1 */}
        <rect x="90" y="76" width="90" height="14" fill={wireLayer === 'M1' ? '#f59e0b' : '#475569'} stroke="#ffffff" strokeWidth={wireLayer === 'M1' ? 1.5 : 0.5} />
        <rect x="260" y="76" width="90" height="14" fill={wireLayer === 'M1' ? '#f59e0b' : '#475569'} />
        <text x="58" y="87" fill="#cbd5e1" fontSize="10" fontWeight="700">M1 (Thin)</text>

        {/* M2 */}
        <rect x="130" y="48" width="160" height="16" fill={wireLayer === 'M2' ? '#38bdf8' : '#475569'} stroke="#ffffff" strokeWidth={wireLayer === 'M2' ? 1.5 : 0.5} />
        <text x="58" y="60" fill="#cbd5e1" fontSize="10" fontWeight="700">M2 (Mid)</text>

        {/* M4 */}
        <rect x="110" y="16" width="240" height="20" fill={wireLayer === 'M4' ? '#10b981' : '#475569'} stroke="#ffffff" strokeWidth={wireLayer === 'M4' ? 1.5 : 0.5} />
        <text x="58" y="30" fill="#cbd5e1" fontSize="10" fontWeight="700">M4 (Thick)</text>

        {/* Coupling Cap arrow */}
        <path d="M 185 83 L 255 83" stroke="#38bdf8" strokeDasharray="3 2" strokeWidth="1.5" />
        <text x="220" y="79" textAnchor="middle" fill="#38bdf8" fontSize="9">C_couple</text>

        {/* Summary box */}
        <rect x="485" y="20" width="235" height="96" rx="8" fill="#111827" stroke="#334155" />
        <text x="602" y="45" textAnchor="middle" fill="#f59e0b" fontSize="11" fontWeight="800">Selected Layer: {wireLayer}</text>
        <text x="602" y="68" textAnchor="middle" fill="#ffffff" fontSize="10">Wider upper metals have lower R</text>
        <text x="602" y="88" textAnchor="middle" fill="#94a3b8" fontSize="9.5">Wire RC delay ≈ R_wire × C_wire</text>
      </svg>
    </div>
  );
}

// ─── Level 9: Clock Waveform & Margins (No Pass/Fail or Command Spoilers!) ─────
function SDCConstraintDiagram({ period = 4.0, uncertainty = 0.25, inputDelay = 1.2 }) {
  return (
    <div className="syn-diagram-card">
      <div className="syn-diagram-title">📐 Figure 9: Synchronous Clock Cycle &amp; Boundary Timing Margins</div>
      <svg viewBox="0 0 720 130" className="syn-svg">
        <path d="M 40 85 L 100 85 L 100 35 L 220 35 L 220 85 L 340 85 L 340 35 L 450 35 L 450 85" stroke="#38bdf8" strokeWidth="3" fill="none" />
        <text x="100" y="24" fill="#38bdf8" fontSize="10.5" fontWeight="800">Launch Edge (0 ns)</text>
        <text x="340" y="24" fill="#f59e0b" fontSize="10.5" fontWeight="800">Capture Edge ({period.toFixed(1)} ns)</text>

        <rect x="310" y="32" width="30" height="56" fill="#f43f5e" opacity="0.35" />
        <text x="325" y="65" textAnchor="middle" fill="#fca5a5" fontSize="8.5" fontWeight="700">Unc</text>

        <rect x="105" y="92" width="110" height="22" rx="4" fill="#1e1b4b" stroke="#818cf8" />
        <text x="160" y="107" textAnchor="middle" fill="#c7d2fe" fontSize="9.5">External In: {inputDelay.toFixed(1)} ns</text>

        <rect x="480" y="25" width="215" height="82" rx="8" fill="#111827" stroke="#334155" />
        <text x="587" y="48" textAnchor="middle" fill="#38bdf8" fontSize="11" fontWeight="800">Constraint Parameters</text>
        <text x="587" y="70" textAnchor="middle" fill="#ffffff" fontSize="10.5">Period: {period.toFixed(1)} ns · Unc: {uncertainty.toFixed(2)} ns</text>
        <text x="587" y="90" textAnchor="middle" fill="#94a3b8" fontSize="9.5">Setup + Margin deducted from cycle</text>
      </svg>
    </div>
  );
}

// ─── Level 10: Multi-Voltage Domain Crossing (No Checkbox Answer Spoilers!) ────
function UPFPowerDomainDiagram() {
  return (
    <div className="syn-diagram-card">
      <div className="syn-diagram-title">📐 Figure 10: Multi-Voltage &amp; Switchable Power Domain Boundary</div>
      <svg viewBox="0 0 720 130" className="syn-svg">
        <rect x="30" y="20" width="220" height="90" rx="8" fill="#1e1b4b" stroke="#818cf8" strokeWidth="2" />
        <text x="140" y="46" textAnchor="middle" fill="#c7d2fe" fontSize="11.5" fontWeight="800">Domain A: PD_CORE</text>
        <text x="140" y="68" textAnchor="middle" fill="#ffffff" fontSize="10.5">0.8V · Can Power Off (Sleep)</text>
        <text x="140" y="88" textAnchor="middle" fill="#a5b4fc" fontSize="9.5">Signal originates here</text>

        <path d="M 255 65 L 315 65" stroke="#f59e0b" strokeWidth="2.5" strokeDasharray="4 2" />

        <rect x="315" y="28" width="115" height="74" rx="8" fill="#111827" stroke="#f59e0b" strokeWidth="2" />
        <text x="372" y="58" textAnchor="middle" fill="#fbbf24" fontSize="11" fontWeight="800">Domain</text>
        <text x="372" y="76" textAnchor="middle" fill="#fbbf24" fontSize="11" fontWeight="800">Crossing</text>

        <path d="M 430 65 L 490 65" stroke="#38bdf8" strokeWidth="2.5" strokeDasharray="4 2" />

        <rect x="490" y="20" width="200" height="90" rx="8" fill="#082f49" stroke="#38bdf8" strokeWidth="2" />
        <text x="590" y="46" textAnchor="middle" fill="#bae6fd" fontSize="11.5" fontWeight="800">Domain B: PD_TOP</text>
        <text x="590" y="68" textAnchor="middle" fill="#ffffff" fontSize="10.5">1.2V · Always-On Supply</text>
        <text x="590" y="88" textAnchor="middle" fill="#7dd3fc" fontSize="9.5">Receives cross-domain signal</text>
      </svg>
    </div>
  );
}

// ─── Level 11: Chip-to-Tapeout Stages (No File Extension Spoilers!) ───────────
function BackendFlowDiagram() {
  return (
    <div className="syn-diagram-card">
      <div className="syn-diagram-title">📐 Figure 11: From Logic Synthesis to Physical Verification &amp; Wafer Mask</div>
      <svg viewBox="0 0 740 130" className="syn-svg">
        <rect x="20" y="25" width="155" height="80" rx="8" fill="#1e1b4b" stroke="#818cf8" />
        <text x="97" y="56" textAnchor="middle" fill="#c7d2fe" fontSize="11.5" fontWeight="800">1. Logic Synthesis</text>
        <text x="97" y="76" textAnchor="middle" fill="#ffffff" fontSize="10">Gate-Level Netlist</text>

        <path d="M 180 65 L 205 65" stroke="#94a3b8" strokeWidth="2" />

        <rect x="205" y="25" width="155" height="80" rx="8" fill="#082f49" stroke="#38bdf8" />
        <text x="282" y="56" textAnchor="middle" fill="#bae6fd" fontSize="11.5" fontWeight="800">2. Place &amp; Route</text>
        <text x="282" y="76" textAnchor="middle" fill="#ffffff" fontSize="10">Physical Polygons</text>

        <path d="M 365 65 L 390 65" stroke="#94a3b8" strokeWidth="2" />

        <rect x="390" y="25" width="155" height="80" rx="8" fill="#064e3b" stroke="#10b981" />
        <text x="467" y="56" textAnchor="middle" fill="#a7f3d0" fontSize="11.5" fontWeight="800">3. Signoff Checks</text>
        <text x="467" y="76" textAnchor="middle" fill="#ffffff" fontSize="10">Rules &amp; Netlist Match</text>

        <path d="M 550 65 L 575 65" stroke="#94a3b8" strokeWidth="2" />

        <rect x="575" y="25" width="145" height="80" rx="8" fill="#451a03" stroke="#f59e0b" />
        <text x="647" y="56" textAnchor="middle" fill="#fde68a" fontSize="11.5" fontWeight="800">4. Foundry Fab</text>
        <text x="647" y="76" textAnchor="middle" fill="#ffffff" fontSize="10">Photomask Tapeout</text>
      </svg>
    </div>
  );
}

// ─── Level 12: Compilation Pattern Covering (No Transistor Count Spoilers!) ────
function TclCompilationDiagram() {
  return (
    <div className="syn-diagram-card">
      <div className="syn-diagram-title">📐 Figure 12: Tcl Compilation — From Generic Trees to Foundry Library Patterns</div>
      <svg viewBox="0 0 720 130" className="syn-svg">
        <rect x="30" y="22" width="215" height="85" rx="8" fill="#1e1b4b" stroke="#818cf8" />
        <text x="137" y="48" textAnchor="middle" fill="#c7d2fe" fontSize="11.5" fontWeight="800">1. Generic Logic Tree</text>
        <text x="137" y="70" textAnchor="middle" fill="#ffffff" fontSize="10">Technology-independent</text>
        <text x="137" y="88" textAnchor="middle" fill="#a5b4fc" fontSize="10">abstract Boolean operators</text>

        <path d="M 250 65 L 305 65" stroke="#f59e0b" strokeWidth="2.5" />
        <text x="277" y="54" textAnchor="middle" fill="#fbbf24" fontSize="9.5" fontWeight="700">Map</text>

        <rect x="310" y="22" width="375" height="85" rx="8" fill="#0f172a" stroke="#38bdf8" strokeWidth="2" />
        <text x="497" y="48" textAnchor="middle" fill="#38bdf8" fontSize="11.5" fontWeight="800">2. Library Tree Covering</text>
        <text x="497" y="70" textAnchor="middle" fill="#ffffff" fontSize="10.5">Pattern matcher selects optimal foundry cells</text>
        <text x="497" y="88" textAnchor="middle" fill="#94a3b8" fontSize="10">Balances cell area, stage delay &amp; drive strength</text>
      </svg>
    </div>
  );
}

// ─── Level 13: Register-to-Register Path (No Slack/Buffer Spoilers!) ──────────
function TimingPathDiagram({ bufferSize = 'BUF_X1' }) {
  return (
    <div className="syn-diagram-card">
      <div className="syn-diagram-title">📐 Figure 13: Register-to-Register Setup Timing Path Architecture</div>
      <svg viewBox="0 0 720 130" className="syn-svg">
        <rect x="25" y="25" width="95" height="75" rx="6" fill="#1e293b" stroke="#38bdf8" />
        <text x="72" y="60" textAnchor="middle" fill="#ffffff" fontSize="11" fontWeight="800">Launch FF</text>
        <text x="72" y="78" textAnchor="middle" fill="#94a3b8" fontSize="9">T_clk→Q</text>

        <path d="M 120 62 L 155 62" stroke="#38bdf8" strokeWidth="2.5" />
        <rect x="155" y="25" width="145" height="75" rx="6" fill="#1e1b4b" stroke="#818cf8" />
        <text x="227" y="56" textAnchor="middle" fill="#ffffff" fontSize="10.5" fontWeight="700">Combinational</text>
        <text x="227" y="75" textAnchor="middle" fill="#a5b4fc" fontSize="9.5">Logic Cloud</text>

        <path d="M 300 62 L 335 62" stroke="#38bdf8" strokeWidth="2.5" />
        <polygon points="335,40 390,62 335,84" fill="#0284c7" stroke="#ffffff" />
        <text x="355" y="66" fill="#ffffff" fontSize="9" fontWeight="800">{bufferSize}</text>

        <path d="M 390 62 L 425 62" stroke="#38bdf8" strokeWidth="2.5" />
        <rect x="425" y="25" width="95" height="75" rx="6" fill="#1e293b" stroke="#f59e0b" />
        <text x="472" y="60" textAnchor="middle" fill="#ffffff" fontSize="11" fontWeight="800">Capture FF</text>
        <text x="472" y="78" textAnchor="middle" fill="#94a3b8" fontSize="9">T_setup</text>

        <rect x="540" y="24" width="155" height="78" rx="8" fill="#111827" stroke="#334155" />
        <text x="617" y="48" textAnchor="middle" fill="#f59e0b" fontSize="10.5" fontWeight="800">Slack Formula</text>
        <text x="617" y="68" textAnchor="middle" fill="#ffffff" fontSize="10">Required − Arrival</text>
        <text x="617" y="86" textAnchor="middle" fill="#94a3b8" fontSize="9">Must be ≥ 0.00 ns</text>
      </svg>
    </div>
  );
}

// ─── Level 14: Capstone Overview (No Answer Spoilers!) ────────────────────────
function CapstoneArchitectureDiagram() {
  return (
    <div className="syn-diagram-card">
      <div className="syn-diagram-title">📐 Figure 14: End-to-End Silicon Foundry Synthesis &amp; Testability Architecture</div>
      <svg viewBox="0 0 720 130" className="syn-svg">
        <rect x="25" y="22" width="195" height="86" rx="8" fill="#0f172a" stroke="#38bdf8" strokeWidth="2" />
        <text x="122" y="50" textAnchor="middle" fill="#38bdf8" fontSize="11.5" fontWeight="800">1. Design &amp; Foundry</text>
        <text x="122" y="72" textAnchor="middle" fill="#ffffff" fontSize="10">RTL + Timing Constraints</text>
        <text x="122" y="90" textAnchor="middle" fill="#94a3b8" fontSize="9.5">+ Cell &amp; Tech Libraries</text>

        <path d="M 225 65 L 265 65" stroke="#d946ef" strokeWidth="2.5" />

        <rect x="265" y="22" width="205" height="86" rx="8" fill="#0f172a" stroke="#d946ef" strokeWidth="2" />
        <text x="367" y="50" textAnchor="middle" fill="#f0abfc" fontSize="11.5" fontWeight="800">2. Compile &amp; Testability</text>
        <text x="367" y="72" textAnchor="middle" fill="#ffffff" fontSize="10">Logic Mapping + Scan DFF</text>
        <text x="367" y="90" textAnchor="middle" fill="#94a3b8" fontSize="9.5">Timing &amp; Quality Audit</text>

        <path d="M 475 65 L 515 65" stroke="#10b981" strokeWidth="2.5" />

        <rect x="515" y="22" width="180" height="86" rx="8" fill="#064e3b" stroke="#10b981" strokeWidth="2" />
        <text x="605" y="50" textAnchor="middle" fill="#34d399" fontSize="11.5" fontWeight="800">3. Next Kingdom</text>
        <text x="605" y="72" textAnchor="middle" fill="#ffffff" fontSize="10">Certified Handoff Bundle</text>
        <text x="605" y="90" textAnchor="middle" fill="#a7f3d0" fontSize="9.5">Ready for Floorplanning</text>
      </svg>
    </div>
  );
}
