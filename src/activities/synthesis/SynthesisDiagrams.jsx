/**
 * SynthesisDiagrams.jsx
 * =====================
 * High-contrast, clean SVG figures and circuit schematics for Synthesis Kingdom levels.
 * Provides intuitive visual schematics for interactive labs.
 */

import React from 'react';

export function SynthesisDiagram({ levelId, state = {} }) {
  switch (levelId) {
    case 'syn-1':
      return <SynthesisPipelineDiagram />;
    case 'syn-2':
      return <PDKVaultDiagram />;
    case 'syn-3':
      return <StandardCellAnatomyDiagram selectedDrive={state.selectedDrive || 'INV_X2'} />;
    case 'syn-4':
      return <NLDMGridDiagram slew={state.selectedSlew || 50} cap={state.selectedCap || 15} />;
    case 'syn-5':
      return <LEFAbstractDiagram pinOffset={state.pinOffset ?? 0.08} />;
    case 'syn-6':
      return <SDCWaveformDiagram period={state.clockPeriod || 2.5} uncertainty={state.clockUncertainty || 0.2} />;
    case 'syn-7':
      return <IODelayDiagram inputDelay={state.inputDelay || 3.5} outputDelay={state.outputDelay || 3.0} />;
    case 'syn-8':
      return <GTECHElaborationDiagram />;
    case 'syn-9':
      return <BooleanOptimizationDiagram />;
    case 'syn-10':
      return <LatchHazardSchematic latchFixed={state.latchFixed} />;
    case 'syn-11':
      return <AOI21Schematic mapped={state.mappedComplexCell} />;
    case 'syn-12':
      return <MultiVtPipelineDiagram stages={state.stageVt || ['HVT', 'SVT', 'LVT', 'HVT']} />;
    case 'syn-13':
      return <STASlackDiagram bufferSize={state.bufferSize || 'BUF_X1'} />;
    case 'syn-14':
      return <DFTScanChainDiagram scanEnabled={state.scanEnabled} />;
    default:
      return <GenericSynthesisDiagram />;
  }
}

// ─── Level 1: Synthesis Pipeline Flowchart ────────────────────────────────────
function SynthesisPipelineDiagram() {
  return (
    <div className="syn-diagram-card">
      <div className="syn-diagram-title">📐 Figure 1: The ASIC Logic Synthesis Transformation Flow</div>
      <svg viewBox="0 0 760 140" className="syn-svg">
        <defs>
          <linearGradient id="gradRTL" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor="#7c3aed" />
            <stop offset="100%" stopColor="#4f46e5" />
          </linearGradient>
          <linearGradient id="gradGTECH" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor="#0284c7" />
            <stop offset="100%" stopColor="#0ea5e9" />
          </linearGradient>
          <linearGradient id="gradOPT" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor="#d97706" />
            <stop offset="100%" stopColor="#f59e0b" />
          </linearGradient>
          <linearGradient id="gradNET" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor="#059669" />
            <stop offset="100%" stopColor="#10b981" />
          </linearGradient>
        </defs>

        {/* Stage 1: RTL */}
        <rect x="20" y="35" width="130" height="70" rx="8" fill="url(#gradRTL)" stroke="#a78bfa" strokeWidth="2" />
        <text x="85" y="65" textAnchor="middle" fill="#ffffff" fontWeight="800" fontSize="13">RTL Source</text>
        <text x="85" y="85" textAnchor="middle" fill="#e0e7ff" fontSize="11">Verilog (.v)</text>

        <path d="M 155 70 L 195 70" stroke="#94a3b8" strokeWidth="2.5" markerEnd="url(#arrow)" />

        {/* Stage 2: Translation/GTECH */}
        <rect x="200" y="35" width="140" height="70" rx="8" fill="url(#gradGTECH)" stroke="#38bdf8" strokeWidth="2" />
        <text x="270" y="65" textAnchor="middle" fill="#ffffff" fontWeight="800" fontSize="13">1. Translation</text>
        <text x="270" y="85" textAnchor="middle" fill="#e0f2fe" fontSize="11">Generic (GTECH)</text>

        <path d="M 345 70 L 385 70" stroke="#94a3b8" strokeWidth="2.5" />

        {/* Stage 3: Optimization */}
        <rect x="390" y="35" width="140" height="70" rx="8" fill="url(#gradOPT)" stroke="#fcd34d" strokeWidth="2" />
        <text x="460" y="65" textAnchor="middle" fill="#ffffff" fontWeight="800" fontSize="13">2. Boolean Opt</text>
        <text x="460" y="85" textAnchor="middle" fill="#fef3c7" fontSize="11">Constant &amp; Factors</text>

        <path d="M 535 70 L 575 70" stroke="#94a3b8" strokeWidth="2.5" />

        {/* Stage 4: Gate Netlist */}
        <rect x="580" y="35" width="155" height="70" rx="8" fill="url(#gradNET)" stroke="#6ee7b7" strokeWidth="2" />
        <text x="657" y="65" textAnchor="middle" fill="#ffffff" fontWeight="800" fontSize="13">3. Tech Mapping</text>
        <text x="657" y="85" textAnchor="middle" fill="#ecfdf5" fontSize="11">Silicon Gates (.v)</text>

        {/* Inputs coming from top */}
        <path d="M 270 5 L 270 30" stroke="#38bdf8" strokeWidth="1.5" strokeDasharray="3 3" />
        <text x="270" y="2" textAnchor="middle" fill="#38bdf8" fontSize="10" fontWeight="700">AST Parser</text>

        <path d="M 657 5 L 657 30" stroke="#10b981" strokeWidth="1.5" strokeDasharray="3 3" />
        <text x="657" y="2" textAnchor="middle" fill="#10b981" fontSize="10" fontWeight="700">Target .lib + SDC</text>
      </svg>
    </div>
  );
}

// ─── Level 2: PDK Vault Files ────────────────────────────────────────────────
function PDKVaultDiagram() {
  return (
    <div className="syn-diagram-card">
      <div className="syn-diagram-title">📐 Figure 2: Frontend vs Backend PDK Artifact Hierarchy</div>
      <svg viewBox="0 0 740 130" className="syn-svg">
        {/* Frontend Box */}
        <rect x="20" y="20" width="330" height="90" rx="8" fill="#1e1b4b" stroke="#6366f1" strokeWidth="2" />
        <text x="185" y="42" textAnchor="middle" fill="#c7d2fe" fontWeight="800" fontSize="12">
          FRONTEND PDK (Consumed by Synthesis)
        </text>
        <rect x="35" y="55" width="140" height="42" rx="6" fill="#312e81" stroke="#818cf8" />
        <text x="105" y="80" textAnchor="middle" fill="#ffffff" fontSize="11">Liberty (.lib) Tables</text>

        <rect x="190" y="55" width="145" height="42" rx="6" fill="#312e81" stroke="#818cf8" />
        <text x="262" y="80" textAnchor="middle" fill="#ffffff" fontSize="11">Verilog Sim Models</text>

        {/* Backend Box */}
        <rect x="390" y="20" width="330" height="90" rx="8" fill="#064e3b" stroke="#10b981" strokeWidth="2" />
        <text x="555" y="42" textAnchor="middle" fill="#a7f3d0" fontWeight="800" fontSize="12">
          BACKEND PDK (Floorplanning &amp; Routing)
        </text>
        <rect x="405" y="55" width="140" height="42" rx="6" fill="#065f46" stroke="#34d399" />
        <text x="475" y="80" textAnchor="middle" fill="#ffffff" fontSize="11">Cell &amp; Tech LEF</text>

        <rect x="560" y="55" width="145" height="42" rx="6" fill="#065f46" stroke="#34d399" />
        <text x="632" y="80" textAnchor="middle" fill="#ffffff" fontSize="11">DRC &amp; GDSII Rules</text>
      </svg>
    </div>
  );
}

// ─── Level 3: Standard Cell Anatomy & Drive Strength ──────────────────────────
function StandardCellAnatomyDiagram({ selectedDrive = 'INV_X2' }) {
  const multipliers = { INV_X1: 1, INV_X2: 2, INV_X4: 4, INV_X8: 8 };
  const mult = multipliers[selectedDrive] || 2;
  const polyWidth = 8 + mult * 4;

  return (
    <div className="syn-diagram-card">
      <div className="syn-diagram-title">📐 Figure 3: Silicon Standard-Cell Layout &amp; Transistor Width ({selectedDrive})</div>
      <svg viewBox="0 0 720 150" className="syn-svg">
        {/* Cell Outline */}
        <rect x="60" y="20" width={220 + mult * 20} height="110" fill="#0f172a" stroke="#38bdf8" strokeWidth="2" strokeDasharray="4 2" />
        <text x="70" y="15" fill="#38bdf8" fontSize="10" fontWeight="700">Uniform Cell Height (e.g. 7-Track: 2.8 µm)</text>

        {/* VDD Rail */}
        <rect x="50" y="20" width={240 + mult * 20} height="14" fill="#dc2626" />
        <text x="100" y="31" fill="#ffffff" fontSize="10" fontWeight="800">VDD (Power Rail)</text>

        {/* VSS Rail */}
        <rect x="50" y="116" width={240 + mult * 20} height="14" fill="#2563eb" />
        <text x="100" y="127" fill="#ffffff" fontSize="10" fontWeight="800">VSS (Ground Rail)</text>

        {/* PMOS Diffusion */}
        <rect x="90" y="42" width={160 + mult * 18} height="28" rx="4" fill="#991b1b" opacity="0.6" />
        <text x="170" y="60" textAnchor="middle" fill="#fecaca" fontSize="10">PMOS Pull-Up (Wp = {mult * 1.2} µm)</text>

        {/* NMOS Diffusion */}
        <rect x="90" y="80" width={160 + mult * 18} height="28" rx="4" fill="#1e40af" opacity="0.6" />
        <text x="170" y="98" textAnchor="middle" fill="#bfdbfe" fontSize="10">NMOS Pull-Down (Wn = {mult * 0.6} µm)</text>

        {/* Poly Gate */}
        <rect x="135" y="36" width={polyWidth} height="78" fill="#d97706" rx="2" />
        <text x={135 + polyWidth / 2} y="142" textAnchor="middle" fill="#fbbf24" fontSize="10">Gate Poly</text>

        {/* Output Load Diagram */}
        <line x1={310 + mult * 20} y1="75" x2={460} y2="75" stroke="#10b981" strokeWidth="3" />
        <circle cx={475} cy={75} r="15" fill="#047857" stroke="#34d399" strokeWidth="2" />
        <text x={475} y="79" textAnchor="middle" fill="#ffffff" fontSize="11" fontWeight="800">Cload</text>
        <text x={475} y="105" textAnchor="middle" fill="#94a3b8" fontSize="10">Wire + Fanout</text>

        {/* Formula */}
        <text x="560" y="65" fill="#f8fafc" fontSize="11" fontWeight="700">Drive Current (Id):</text>
        <text x="560" y="85" fill="#38bdf8" fontSize="13" fontWeight="800">~{mult * 1.05} mA</text>
        <text x="560" y="105" fill="#94a3b8" fontSize="10">Wider Poly = Faster Slew</text>
      </svg>
    </div>
  );
}

// ─── Level 4: NLDM 2D Delay Surface ──────────────────────────────────────────
function NLDMGridDiagram({ slew = 50, cap = 15 }) {
  return (
    <div className="syn-diagram-card">
      <div className="syn-diagram-title">📐 Figure 4: Liberty (.lib) 2D NLDM Interpolation Grid</div>
      <svg viewBox="0 0 700 130" className="syn-svg">
        {/* Axes */}
        <line x1="80" y1="100" x2="380" y2="100" stroke="#94a3b8" strokeWidth="2" />
        <line x1="80" y1="100" x2="80" y2="20" stroke="#94a3b8" strokeWidth="2" />

        <text x="230" y="122" textAnchor="middle" fill="#cbd5e1" fontSize="11">Input Transition Slew (ps)</text>
        <text x="40" y="60" textAnchor="middle" fill="#cbd5e1" fontSize="11" transform="rotate(-90 40 60)">Cload (fF)</text>

        {/* Grid lines */}
        {[140, 200, 260, 320].map((x, i) => (
          <line key={i} x1={x} y1="25" x2={x} y2="100" stroke="#334155" strokeDasharray="3 3" />
        ))}
        {[40, 60, 80].map((y, i) => (
          <line key={i} x1="80" y1={y} x2="360" y2={y} stroke="#334155" strokeDasharray="3 3" />
        ))}

        {/* Active Point */}
        <circle cx={80 + (slew / 200) * 260} cy={100 - (cap / 60) * 75} r="6" fill="#38bdf8" stroke="#ffffff" strokeWidth="2" />
        <text x={95 + (slew / 200) * 260} y={95 - (cap / 60) * 75} fill="#38bdf8" fontSize="11" fontWeight="800">
          ({slew} ps, {cap} fF)
        </text>

        {/* Info Box */}
        <rect x="420" y="25" width="260" height="80" rx="8" fill="#111827" stroke="#1f2937" />
        <text x="435" y="48" fill="#f59e0b" fontSize="11" fontWeight="700">Bilinear Delay Formula:</text>
        <text x="435" y="70" fill="#cbd5e1" fontSize="10">t_pd = f(Slew_in, C_out)</text>
        <text x="435" y="90" fill="#38bdf8" fontSize="11" fontWeight="800">Current Delay: ~{Math.round(25 + (slew / 200) * 45 + (cap / 60) * 65)} ps</text>
      </svg>
    </div>
  );
}

// ─── Level 5: Physical LEF Abstract ──────────────────────────────────────────
function LEFAbstractDiagram({ pinOffset = 0.08 }) {
  const isAligned = Math.abs(pinOffset) < 0.01;
  const pinX = 160 + pinOffset * 200;

  return (
    <div className="syn-diagram-card">
      <div className="syn-diagram-title">📐 Figure 5: Physical LEF Macro Geometry &amp; Metal Track Grid</div>
      <svg viewBox="0 0 700 130" className="syn-svg">
        {/* Cell PR Boundary */}
        <rect x="80" y="20" width="340" height="90" fill="#090d16" stroke="#38bdf8" strokeWidth="2" />
        <text x="90" y="35" fill="#38bdf8" fontSize="10" fontWeight="700">PR Boundary (SIZE 3.4 µm by 2.8 µm)</text>

        {/* Vertical Routing Grid Tracks */}
        {[120, 160, 200, 240, 280, 320, 360, 400].map((x) => (
          <line key={x} x1={x} y1="15" x2={x} y2="115" stroke="#1e293b" strokeDasharray="2 2" />
        ))}

        {/* Obstruction */}
        <rect x="230" y="40" width="120" height="50" fill="#ef4444" opacity="0.3" stroke="#ef4444" strokeDasharray="3 2" />
        <text x="290" y="68" textAnchor="middle" fill="#fca5a5" fontSize="10" fontWeight="700">OBS (M1 Obstruction)</text>

        {/* Pin A */}
        <rect x={pinX} y="55" width="24" height="24" fill={isAligned ? '#10b981' : '#f59e0b'} stroke="#ffffff" strokeWidth="1.5" />
        <text x={pinX + 12} y="71" textAnchor="middle" fill="#ffffff" fontSize="11" fontWeight="800">A</text>

        {/* Output Pin Y */}
        <rect x="385" y="55" width="24" height="24" fill="#10b981" stroke="#ffffff" strokeWidth="1.5" />
        <text x="397" y="71" textAnchor="middle" fill="#ffffff" fontSize="11" fontWeight="800">Y</text>

        {/* Status Callout */}
        <rect x="450" y="30" width="230" height="70" rx="6" fill="#111827" stroke={isAligned ? '#10b981' : '#f59e0b'} />
        <text x="465" y="55" fill={isAligned ? '#10b981' : '#f59e0b'} fontWeight="800" fontSize="11">
          {isAligned ? '✓ Legal Grid Alignment' : '⚠️ Off-Grid Violation!'}
        </text>
        <text x="465" y="75" fill="#cbd5e1" fontSize="10">
          Pin Pitch: {isAligned ? 'On M1 Grid (160 nm)' : 'Off by ' + pinOffset.toFixed(2) + ' µm'}
        </text>
      </svg>
    </div>
  );
}

// ─── Level 6: SDC Clock Waveform ─────────────────────────────────────────────
function SDCWaveformDiagram({ period = 2.5, uncertainty = 0.2 }) {
  const windowNs = (period - uncertainty - 0.15).toFixed(2);

  return (
    <div className="syn-diagram-card">
      <div className="syn-diagram-title">📐 Figure 6: SDC Clock Period &amp; Uncertainty Timing Budget</div>
      <svg viewBox="0 0 720 130" className="syn-svg">
        {/* Clock Waveform */}
        <path d="M 60 85 L 120 85 L 120 35 L 240 35 L 240 85 L 360 85 L 360 35 L 480 35 L 480 85" stroke="#38bdf8" strokeWidth="3" fill="none" />
        <text x="80" y="25" fill="#38bdf8" fontSize="11" fontWeight="800">Launch Clock Edge</text>
        <text x="360" y="25" fill="#f59e0b" fontSize="11" fontWeight="800">Capture Clock Edge</text>

        {/* Period Dimension */}
        <line x1="120" y1="105" x2="360" y2="105" stroke="#cbd5e1" strokeWidth="2" />
        <text x="240" y="122" textAnchor="middle" fill="#ffffff" fontWeight="800" fontSize="12">Clock Period (T = {period} ns)</text>

        {/* Uncertainty Zone */}
        <rect x="330" y="32" width="30" height="56" fill="#f43f5e" opacity="0.4" />
        <text x="345" y="65" textAnchor="middle" fill="#fca5a5" fontSize="9" fontWeight="700">Jitter/Skew</text>

        {/* Combinational Window */}
        <rect x="495" y="30" width="205" height="75" rx="6" fill="#111827" stroke="#10b981" />
        <text x="510" y="52" fill="#10b981" fontSize="11" fontWeight="800">Combinational Window:</text>
        <text x="510" y="72" fill="#ffffff" fontSize="13" fontWeight="800">{windowNs} ns</text>
        <text x="510" y="92" fill="#94a3b8" fontSize="10">T_period - T_unc - T_setup</text>
      </svg>
    </div>
  );
}

// ─── Level 7: I/O Delay Budget ───────────────────────────────────────────────
function IODelayDiagram({ inputDelay = 3.5, outputDelay = 3.0 }) {
  const internalBudget = (10.0 - inputDelay - 0.3).toFixed(2);

  return (
    <div className="syn-diagram-card">
      <div className="syn-diagram-title">📐 Figure 7: Chip Boundary I/O Delay Timing Partitioning</div>
      <svg viewBox="0 0 720 130" className="syn-svg">
        {/* Chip Outline */}
        <rect x="180" y="15" width="340" height="95" rx="10" fill="#0b1329" stroke="#3b82f6" strokeWidth="2" />
        <text x="350" y="35" textAnchor="middle" fill="#93c5fd" fontSize="12" fontWeight="800">ASIC SILICON DIE BOUNDARY</text>

        {/* Input Delay Pad */}
        <rect x="80" y="45" width="85" height="40" rx="6" fill="#1e1b4b" stroke="#818cf8" />
        <text x="122" y="65" textAnchor="middle" fill="#ffffff" fontSize="10" fontWeight="700">External Chip</text>
        <text x="122" y="78" textAnchor="middle" fill="#a5b4fc" fontSize="9">{inputDelay} ns delay</text>

        <path d="M 165 65 L 180 65" stroke="#38bdf8" strokeWidth="2.5" />

        {/* Internal Logic */}
        <rect x="230" y="45" width="130" height="40" rx="6" fill="#064e3b" stroke="#34d399" />
        <text x="295" y="65" textAnchor="middle" fill="#ffffff" fontSize="10" fontWeight="700">Internal Combinational</text>
        <text x="295" y="78" textAnchor="middle" fill="#6ee7b7" fontSize="9">Max: {internalBudget} ns</text>

        {/* Internal DFF */}
        <rect x="400" y="45" width="70" height="40" rx="6" fill="#1e293b" stroke="#cbd5e1" />
        <text x="435" y="68" textAnchor="middle" fill="#ffffff" fontSize="11" fontWeight="800">DFF</text>

        {/* Output Delay Bar */}
        <rect x="545" y="30" width="160" height="75" rx="6" fill="#111827" stroke="#1e293b" />
        <text x="560" y="52" fill="#f59e0b" fontSize="11" fontWeight="700">100 MHz Period (10.0 ns):</text>
        <text x="560" y="72" fill="#cbd5e1" fontSize="10">External In: {inputDelay} ns</text>
        <text x="560" y="88" fill="#cbd5e1" fontSize="10">Internal Left: {internalBudget} ns</text>
      </svg>
    </div>
  );
}

// ─── Level 8: GTECH Elaboration ──────────────────────────────────────────────
function GTECHElaborationDiagram() {
  return (
    <div className="syn-diagram-card">
      <div className="syn-diagram-title">📐 Figure 8: Verilog Behavioral Syntax to GTECH Generic Gates</div>
      <svg viewBox="0 0 700 130" className="syn-svg">
        <rect x="40" y="25" width="220" height="80" rx="6" fill="#000000" stroke="#334155" />
        <text x="55" y="50" fill="#34d399" fontSize="11" fontFamily="monospace">assign y = sel ?</text>
        <text x="75" y="70" fill="#34d399" fontSize="11" fontFamily="monospace">(a + b) :</text>
        <text x="75" y="90" fill="#34d399" fontSize="11" fontFamily="monospace">(a &amp; b);</text>

        <path d="M 270 65 L 320 65" stroke="#94a3b8" strokeWidth="2" strokeDasharray="3 3" />
        <text x="295" y="55" textAnchor="middle" fill="#94a3b8" fontSize="10">Elaboration</text>

        {/* Inferred GTECH */}
        <rect x="330" y="20" width="100" height="35" rx="6" fill="#1e1b4b" stroke="#818cf8" />
        <text x="380" y="42" textAnchor="middle" fill="#ffffff" fontSize="11">GTECH_ADD</text>

        <rect x="330" y="75" width="100" height="35" rx="6" fill="#1e1b4b" stroke="#818cf8" />
        <text x="380" y="97" textAnchor="middle" fill="#ffffff" fontSize="11">GTECH_AND</text>

        <path d="M 430 37 L 480 55" stroke="#38bdf8" strokeWidth="2" />
        <path d="M 430 92 L 480 75" stroke="#38bdf8" strokeWidth="2" />

        <rect x="480" y="45" width="110" height="40" rx="6" fill="#065f46" stroke="#34d399" />
        <text x="535" y="69" textAnchor="middle" fill="#ffffff" fontSize="11">GTECH_MUX2</text>

        <path d="M 590 65 L 640 65" stroke="#10b981" strokeWidth="2.5" />
        <text x="660" y="69" fill="#10b981" fontWeight="800" fontSize="12">out_y</text>
      </svg>
    </div>
  );
}

// ─── Level 9: Boolean Optimization ───────────────────────────────────────────
function BooleanOptimizationDiagram() {
  return (
    <div className="syn-diagram-card">
      <div className="syn-diagram-title">📐 Figure 9: Multi-Level Boolean Logic Factorization</div>
      <svg viewBox="0 0 700 130" className="syn-svg">
        <rect x="40" y="25" width="260" height="80" rx="8" fill="#1e293b" stroke="#ef4444" />
        <text x="170" y="48" textAnchor="middle" fill="#fca5a5" fontWeight="700" fontSize="11">Raw Unoptimized Expression</text>
        <text x="170" y="70" textAnchor="middle" fill="#ffffff" fontSize="11" fontFamily="monospace">Y = (A &amp; B) | (A &amp; ~B) | 0</text>
        <text x="170" y="90" textAnchor="middle" fill="#94a3b8" fontSize="10">12 Literals · 3 Gate Stages</text>

        <path d="M 315 65 L 365 65" stroke="#f59e0b" strokeWidth="3" />
        <text x="340" y="55" textAnchor="middle" fill="#f59e0b" fontSize="10" fontWeight="700">Espresso Opt</text>

        <rect x="380" y="25" width="280" height="80" rx="8" fill="#064e3b" stroke="#10b981" />
        <text x="520" y="48" textAnchor="middle" fill="#6ee7b7" fontWeight="700" fontSize="11">Optimized Minimal Form</text>
        <text x="520" y="70" textAnchor="middle" fill="#ffffff" fontSize="13" fontWeight="800" fontFamily="monospace">Y = A</text>
        <text x="520" y="90" textAnchor="middle" fill="#a7f3d0" fontSize="10">✓ 1 Literal · 0 Delay Stages (Direct Wire)</text>
      </svg>
    </div>
  );
}

// ─── Level 10: Inferred Latch Hazard Schematic ───────────────────────────────
function LatchHazardSchematic({ latchFixed = false }) {
  return (
    <div className="syn-diagram-card">
      <div className="syn-diagram-title">📐 Figure 10: The Unintended Transparent Latch Hazard</div>
      <svg viewBox="0 0 700 130" className="syn-svg">
        {/* Flawed Latch */}
        <rect x="40" y="20" width="280" height="90" rx="8" fill={latchFixed ? '#0b1329' : '#450a0a'} stroke={latchFixed ? '#334155' : '#ef4444'} strokeWidth="2" />
        <text x="180" y="42" textAnchor="middle" fill={latchFixed ? '#64748b' : '#fca5a5'} fontWeight="800" fontSize="11">
          {latchFixed ? 'Previous State (Defect Resolved)' : '⚠️ Inferred Transparent Latch (Hazard)'}
        </text>
        <rect x="60" y="52" width="70" height="42" rx="4" fill="#1e293b" />
        <text x="95" y="76" textAnchor="middle" fill="#ffffff" fontSize="10">Latch (LD)</text>
        <text x="180" y="76" fill={latchFixed ? '#64748b' : '#f87171'} fontSize="10">Level-sensitive loop causes race conditions!</text>

        {/* Clean Combinational Gate */}
        <rect x="360" y="20" width="300" height="90" rx="8" fill={latchFixed ? '#064e3b' : '#0f172a'} stroke={latchFixed ? '#10b981' : '#334155'} strokeWidth="2" />
        <text x="510" y="42" textAnchor="middle" fill={latchFixed ? '#6ee7b7' : '#94a3b8'} fontWeight="800" fontSize="11">
          ✓ Clean Combinational Multiplexer
        </text>
        <polygon points="390,55 430,65 430,85 390,95" fill="#10b981" />
        <text x="410" y="78" textAnchor="middle" fill="#ffffff" fontSize="10">MUX</text>
        <text x="450" y="76" fill="#cbd5e1" fontSize="10">Default assignment ensures pure combinational logic!</text>
      </svg>
    </div>
  );
}

// ─── Level 11: Complex AOI21 Schematic ───────────────────────────────────────
function AOI21Schematic({ mapped = false }) {
  return (
    <div className="syn-diagram-card">
      <div className="syn-diagram-title">📐 Figure 11: Discrete Gates vs Integrated AOI21 Standard Cell</div>
      <svg viewBox="0 0 700 130" className="syn-svg">
        <rect x="30" y="20" width="300" height="90" rx="8" fill="#1e1b4b" stroke={mapped ? '#4338ca' : '#818cf8'} />
        <text x="180" y="40" textAnchor="middle" fill="#c7d2fe" fontWeight="700" fontSize="11">Discrete Cascade (AND + NOR)</text>
        <rect x="50" y="50" width="60" height="35" rx="4" fill="#312e81" />
        <text x="80" y="72" textAnchor="middle" fill="#ffffff" fontSize="10">AND2</text>
        <path d="M 110 67 L 150 67" stroke="#38bdf8" strokeWidth="2" />
        <rect x="150" y="50" width="60" height="35" rx="4" fill="#312e81" />
        <text x="180" y="72" textAnchor="middle" fill="#ffffff" fontSize="10">NOR2</text>
        <text x="250" y="72" fill="#fca5a5" fontSize="10">10 Transistors · 95 ps</text>

        {/* Integrated AOI21 */}
        <rect x="360" y="20" width="310" height="90" rx="8" fill={mapped ? '#064e3b' : '#0f172a'} stroke={mapped ? '#10b981' : '#334155'} strokeWidth="2" />
        <text x="515" y="40" textAnchor="middle" fill={mapped ? '#6ee7b7' : '#94a3b8'} fontWeight="800" fontSize="11">
          {mapped ? '✓ Integrated AOI21 Standard Cell' : 'Target: Integrated AOI21'}
        </text>
        <rect x="390" y="50" width="90" height="38" rx="6" fill="#047857" stroke="#34d399" />
        <text x="435" y="73" textAnchor="middle" fill="#ffffff" fontWeight="800" fontSize="11">AOI21_X1</text>
        <text x="500" y="73" fill="#6ee7b7" fontSize="11" fontWeight="700">6 Transistors · 42 ps Delay (-53 ps!)</text>
      </svg>
    </div>
  );
}

// ─── Level 12: Multi-Vt Pipeline Diagram ─────────────────────────────────────
function MultiVtPipelineDiagram({ stages = ['HVT', 'SVT', 'LVT', 'HVT'] }) {
  const colorMap = { LVT: '#f43f5e', SVT: '#38bdf8', HVT: '#10b981' };

  return (
    <div className="syn-diagram-card">
      <div className="syn-diagram-title">📐 Figure 12: Multi-Vt Leakage vs Speed Strategy Across Pipeline</div>
      <svg viewBox="0 0 720 130" className="syn-svg">
        {stages.map((vt, idx) => (
          <g key={idx}>
            <rect x={40 + idx * 165} y="30" width="135" height="70" rx="8" fill="#111827" stroke={colorMap[vt] || '#38bdf8'} strokeWidth="2" />
            <text x={107 + idx * 165} y="52" textAnchor="middle" fill="#94a3b8" fontSize="10">Stage {idx + 1}</text>
            <text x={107 + idx * 165} y="75" textAnchor="middle" fill={colorMap[vt]} fontSize="14" fontWeight="800">{vt}</text>
            <text x={107 + idx * 165} y="92" textAnchor="middle" fill="#cbd5e1" fontSize="9">
              {vt === 'LVT' ? 'Fast / High Leak' : vt === 'HVT' ? 'Slow / Near-0 Leak' : 'Balanced'}
            </text>
            {idx < 3 && <path d={`M ${180 + idx * 165} 65 L ${200 + idx * 165} 65`} stroke="#94a3b8" strokeWidth="2" />}
          </g>
        ))}
      </svg>
    </div>
  );
}

// ─── Level 13: STA Timing Path & Slack ───────────────────────────────────────
function STASlackDiagram({ bufferSize = 'BUF_X1' }) {
  const isPass = bufferSize === 'BUF_X2' || bufferSize === 'BUF_X4';

  return (
    <div className="syn-diagram-card">
      <div className="syn-diagram-title">📐 Figure 13: Register-to-Register Setup Timing Path &amp; Slack</div>
      <svg viewBox="0 0 720 130" className="syn-svg">
        {/* Launch DFF */}
        <rect x="30" y="35" width="80" height="60" rx="6" fill="#1e293b" stroke="#38bdf8" />
        <text x="70" y="65" textAnchor="middle" fill="#ffffff" fontSize="11" fontWeight="800">Launch DFF</text>

        <path d="M 110 65 L 150 65" stroke="#38bdf8" strokeWidth="2.5" />

        {/* Combinational Path */}
        <rect x="150" y="35" width="150" height="60" rx="6" fill="#1e1b4b" stroke="#818cf8" />
        <text x="225" y="60" textAnchor="middle" fill="#ffffff" fontSize="10">Combinational Logic</text>
        <text x="225" y="78" textAnchor="middle" fill="#a5b4fc" fontSize="9">T_comb = 1.20 ns</text>

        <path d="M 300 65 L 340 65" stroke="#38bdf8" strokeWidth="2.5" />

        {/* Sized Buffer */}
        <polygon points="340,45 385,65 340,85" fill={isPass ? '#059669' : '#dc2626'} stroke="#ffffff" />
        <text x="355" y="68" fill="#ffffff" fontSize="9" fontWeight="800">{bufferSize}</text>

        <path d="M 385 65 L 430 65" stroke="#38bdf8" strokeWidth="2.5" />

        {/* Capture DFF */}
        <rect x="430" y="35" width="80" height="60" rx="6" fill="#1e293b" stroke="#f59e0b" />
        <text x="470" y="65" textAnchor="middle" fill="#ffffff" fontSize="11" fontWeight="800">Capture DFF</text>

        {/* Slack Bar */}
        <rect x="530" y="25" width="170" height="80" rx="8" fill="#111827" stroke={isPass ? '#10b981' : '#ef4444'} />
        <text x="545" y="48" fill={isPass ? '#10b981' : '#f87171'} fontSize="11" fontWeight="800">
          {isPass ? '✓ Setup Met (WNS >= 0)' : '⚠️ Setup Violation!'}
        </text>
        <text x="545" y="70" fill="#ffffff" fontSize="12" fontWeight="800">
          Slack: {isPass ? '+0.12 ns' : '-0.05 ns'}
        </text>
        <text x="545" y="90" fill="#94a3b8" fontSize="10">Required - Arrival</text>
      </svg>
    </div>
  );
}

// ─── Level 14: DFT Scan DFF & Chain ──────────────────────────────────────────
function DFTScanChainDiagram({ scanEnabled = false }) {
  return (
    <div className="syn-diagram-card">
      <div className="syn-diagram-title">📐 Figure 14: Scan Flip-Flop (SDFF) Internal MUX &amp; Scan Chain</div>
      <svg viewBox="0 0 720 130" className="syn-svg">
        {/* SDFF Box */}
        <rect x="40" y="20" width="300" height="90" rx="8" fill="#0f172a" stroke="#d946ef" strokeWidth="2" />
        <text x="55" y="38" fill="#f0abfc" fontSize="11" fontWeight="800">Scan Flip-Flop (SDFF Architecture)</text>

        {/* Internal MUX */}
        <polygon points="80,50 115,60 115,85 80,95" fill={scanEnabled ? '#a855f7' : '#475569'} />
        <text x="95" y="75" textAnchor="middle" fill="#ffffff" fontSize="9">MUX</text>

        {/* D and SI inputs */}
        <text x="60" y="62" fill="#cbd5e1" fontSize="9">D</text>
        <text x="60" y="88" fill="#f0abfc" fontSize="9" fontWeight="700">SI</text>
        <text x="95" y="108" textAnchor="middle" fill={scanEnabled ? '#a855f7' : '#94a3b8'} fontSize="9" fontWeight="700">
          SE = {scanEnabled ? '1 (Shift)' : '0 (Func)'}
        </text>

        {/* DFF Core */}
        <rect x="135" y="52" width="60" height="42" rx="4" fill="#3b0764" stroke="#c084fc" />
        <text x="165" y="76" textAnchor="middle" fill="#ffffff" fontSize="10">DFF</text>
        <text x="215" y="76" fill="#c084fc" fontSize="11" fontWeight="800">Q / SO</text>

        {/* Daisy Chain */}
        <path d="M 240 73 L 370 73" stroke="#d946ef" strokeWidth="2.5" strokeDasharray="3 2" />

        {/* Scan Chain Block */}
        <rect x="370" y="20" width="320" height="90" rx="8" fill="#111827" stroke={scanEnabled ? '#10b981' : '#334155'} />
        <text x="385" y="42" fill={scanEnabled ? '#34d399' : '#94a3b8'} fontWeight="800" fontSize="11">
          {scanEnabled ? '✓ 100% Scan Chain Continuity' : 'Scan Chain Standby (SE = 0)'}
        </text>
        <text x="385" y="65" fill="#cbd5e1" fontSize="10">
          Serial Path: Scan-In (SI) ➔ SDFF1 ➔ SDFF2 ➔ SDFF3 ➔ Scan-Out (SO)
        </text>
        <text x="385" y="85" fill={scanEnabled ? '#a7f3d0' : '#64748b'} fontSize="10">
          {scanEnabled ? 'ATPG Fault Coverage: 99.4% (Tapeout Ready!)' : 'Enable Scan to activate stuck-at testing mode.'}
        </text>
      </svg>
    </div>
  );
}

// ─── Generic Fallback ────────────────────────────────────────────────────────
function GenericSynthesisDiagram() {
  return (
    <div className="syn-diagram-card">
      <div className="syn-diagram-title">📐 ASIC Synthesis Technical Model</div>
      <div style={{ textAlign: 'center', padding: '1rem', color: '#94a3b8', fontSize: '0.85rem' }}>
        Interactive CAD Model Loaded · Ready for Simulation
      </div>
    </div>
  );
}
