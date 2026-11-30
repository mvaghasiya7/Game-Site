/**
 * RoutingStudioPage.jsx
 * =====================
 * Lightweight Interactive ASIC Routing Workbench Studio.
 * Reuses routingEngine.js algorithms (Lee BFS Maze Router, Metal Layer RC/Elmore Delay,
 * DRC Short/Preferred-Direction Audit, and Wire/Via Pin Connectivity Verification).
 */

import React, { useState, useMemo } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  METAL_LAYERS,
  LAYER_VIA_MAP,
  solveMaze2D,
  verifyConnectivity,
  runDRCChecks,
  computeRouteMetrics,
  EDUCATIONAL_APPROXIMATIONS_DISCLOSURE,
} from '../../engine/routingEngine.js';
import './RoutingStudioPage.css';
import '../../activities/routing/RoutingShared.css';

const GRID_COLS = 10;
const GRID_ROWS = 8;
const SCALE_UM_PER_GRID = 10; // 1 grid hop = 10 µm

const LAYER_COLORS = {
  M1: '#38bdf8',
  M2: '#ec4899',
  M3: '#fbbf24',
  M4: '#a78bfa',
  M5: '#34d399',
  M6: '#fb923c',
};

const VIA_PAIRS = [
  { id: 'VIA1', fromLayer: 'M1', toLayer: 'M2', label: 'VIA1 (M1 ↔ M2)' },
  { id: 'VIA2', fromLayer: 'M2', toLayer: 'M3', label: 'VIA2 (M2 ↔ M3)' },
  { id: 'VIA3', fromLayer: 'M3', toLayer: 'M4', label: 'VIA3 (M3 ↔ M4)' },
  { id: 'VIA4', fromLayer: 'M4', toLayer: 'M5', label: 'VIA4 (M4 ↔ M5)' },
  { id: 'VIA5', fromLayer: 'M5', toLayer: 'M6', label: 'VIA5 (M5 ↔ M6)' },
];

export const ROUTING_PRESETS = {
  crossing: {
    id: 'crossing',
    name: 'Crossing Dual Nets',
    description: 'Route NET_1 and NET_2 across each other without shorting on the same metal layer.',
    nets: [
      { netId: 'NET_1', color: '#38bdf8', pins: [{ x: 1, y: 3, layer: 'M1' }, { x: 8, y: 3, layer: 'M1' }] },
      { netId: 'NET_2', color: '#ec4899', pins: [{ x: 4, y: 1, layer: 'M1' }, { x: 4, y: 6, layer: 'M1' }] },
    ],
    obstacles: [{ x: 6, y: 1 }, { x: 6, y: 2 }],
    segments: [
      { netId: 'NET_1', layer: 'M1', x1: 1, y1: 3, x2: 8, y2: 3 },
      { netId: 'NET_2', layer: 'M1', x1: 4, y1: 1, x2: 4, y2: 6 }, // Starts with intentional short + wrong dir!
    ],
    vias: [],
  },
  detour: {
    id: 'detour',
    name: 'Macro Blockage Detour',
    description: 'Route NET_CLK around an SRAM macro blockage manually or via Auto-Route (Lee BFS).',
    nets: [
      { netId: 'NET_CLK', color: '#38bdf8', pins: [{ x: 1, y: 4, layer: 'M1' }, { x: 8, y: 4, layer: 'M1' }] },
    ],
    obstacles: [
      { x: 4, y: 2 }, { x: 5, y: 2 },
      { x: 4, y: 3 }, { x: 5, y: 3 },
      { x: 4, y: 4 }, { x: 5, y: 4 },
      { x: 4, y: 5 }, { x: 5, y: 5 },
    ],
    segments: [],
    vias: [],
  },
  bus: {
    id: 'bus',
    name: 'Multi-Net Congestion Channel',
    description: 'Route 3 parallel signals cleanly through narrow macro gaps using M1–M4 and vias.',
    nets: [
      { netId: 'NET_A', color: '#38bdf8', pins: [{ x: 1, y: 2, layer: 'M1' }, { x: 8, y: 2, layer: 'M1' }] },
      { netId: 'NET_B', color: '#ec4899', pins: [{ x: 1, y: 5, layer: 'M1' }, { x: 8, y: 5, layer: 'M1' }] },
      { netId: 'NET_C', color: '#fbbf24', pins: [{ x: 5, y: 1, layer: 'M1' }, { x: 5, y: 6, layer: 'M2' }] },
    ],
    obstacles: [{ x: 3, y: 3 }, { x: 3, y: 4 }, { x: 7, y: 3 }, { x: 7, y: 4 }],
    segments: [],
    vias: [],
  },
};

function clonePreset(presetKey) {
  const base = ROUTING_PRESETS[presetKey] || ROUTING_PRESETS.crossing;
  return JSON.parse(JSON.stringify(base));
}

export default function RoutingStudioPage({ isExploreMode = false }) {
  const location = useLocation();
  const navigate = useNavigate();
  const queryParams = new URLSearchParams(location.search);
  const fromParam = queryParams.get('from');
  const isExplore = Boolean(isExploreMode || location.pathname.startsWith('/explore') || fromParam === 'explore');

  const storageKey = isExplore ? 'pdplayground_explore_routing_studio_v1' : 'pdplayground_routing_studio_v1';

  const [workspace, setWorkspace] = useState(() => {
    try {
      const store = isExplore ? window.sessionStorage : window.localStorage;
      const raw = store.getItem(storageKey);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && Array.isArray(parsed.nets) && Array.isArray(parsed.segments)) {
          return parsed;
        }
      }
    } catch {
      // Ignore corrupt saved workspace
    }
    return clonePreset('crossing');
  });

  const [tool, setTool] = useState('route'); // 'route' | 'via' | 'obstacle'
  const [activeNetId, setActiveNetId] = useState(() => workspace.nets[0]?.netId || 'NET_1');
  const [selectedLayer, setSelectedLayer] = useState('M1');
  const [selectedViaPairId, setSelectedViaPairId] = useState('VIA1');
  const [doubleVia, setDoubleVia] = useState(false);
  const [anchorCell, setAnchorCell] = useState(null);
  const [statusBanner, setStatusBanner] = useState('');

  const netlist = workspace.nets;
  const activeNet = netlist.find((n) => n.netId === activeNetId) || netlist[0];

  const metrics = useMemo(
    () =>
      computeRouteMetrics(workspace.segments, workspace.vias, {
        scaleUmPerUnit: SCALE_UM_PER_GRID,
        cLoadFf: 5.0,
        rDriverOhm: 100,
      }),
    [workspace.segments, workspace.vias]
  );

  const drcResult = useMemo(
    () =>
      runDRCChecks(workspace.segments, {
        minSpacing: 0,
        checkPreferredDirection: true,
        bounds: { width: GRID_COLS, height: GRID_ROWS },
      }),
    [workspace.segments]
  );

  const connResult = useMemo(
    () =>
      verifyConnectivity(netlist, workspace.segments, workspace.vias, {
        width: GRID_COLS,
        height: GRID_ROWS,
      }),
    [netlist, workspace.segments, workspace.vias]
  );

  const handleLoadPreset = (presetKey) => {
    const fresh = clonePreset(presetKey);
    setWorkspace(fresh);
    setActiveNetId(fresh.nets[0]?.netId || 'NET_1');
    setAnchorCell(null);
    setStatusBanner(`Loaded scenario: ${fresh.name}`);
  };

  const handleReset = () => {
    handleLoadPreset(workspace.id || 'crossing');
    setStatusBanner('Workspace reset to scenario defaults.');
  };

  const handleSaveWorkspace = () => {
    try {
      const store = isExplore ? window.sessionStorage : window.localStorage;
      store.setItem(storageKey, JSON.stringify(workspace));
      setStatusBanner(
        isExplore
          ? 'Saved to temporary Explore Session storage (normal game state untouched).'
          : 'Saved routing workspace to browser localStorage.'
      );
    } catch (err) {
      setStatusBanner(`Save failed: ${err.message}`);
    }
  };

  const handleLoadWorkspace = () => {
    try {
      const store = isExplore ? window.sessionStorage : window.localStorage;
      const raw = store.getItem(storageKey);
      if (!raw) {
        setStatusBanner('No saved workspace found yet.');
        return;
      }
      const parsed = JSON.parse(raw);
      setWorkspace(parsed);
      setActiveNetId(parsed.nets[0]?.netId || 'NET_1');
      setAnchorCell(null);
      setStatusBanner('Loaded saved routing workspace.');
    } catch (err) {
      setStatusBanner(`Load failed: ${err.message}`);
    }
  };

  const handleCellClick = (x, y) => {
    const isObstacle = workspace.obstacles.some((o) => o.x === x && o.y === y);
    const hasPin = netlist.some((n) => n.pins.some((p) => p.x === x && p.y === y));

    if (tool === 'obstacle') {
      if (hasPin) {
        setStatusBanner(`Cannot place obstacle over a net pin at (${x},${y}).`);
        return;
      }
      setWorkspace((prev) => ({
        ...prev,
        obstacles: isObstacle
          ? prev.obstacles.filter((o) => !(o.x === x && o.y === y))
          : [...prev.obstacles, { x, y }],
      }));
      setStatusBanner(isObstacle ? `Removed obstacle at (${x},${y}).` : `Added blockage at (${x},${y}).`);
      return;
    }

    if (tool === 'via') {
      if (isObstacle) {
        setStatusBanner(`Cannot place via on blocked cell (${x},${y}).`);
        return;
      }
      const vp = VIA_PAIRS.find((v) => v.id === selectedViaPairId) || VIA_PAIRS[0];
      const existingIdx = workspace.vias.findIndex(
        (v) => v.netId === activeNetId && v.x === x && v.y === y && v.fromLayer === vp.fromLayer && v.toLayer === vp.toLayer
      );
      setWorkspace((prev) => ({
        ...prev,
        vias:
          existingIdx >= 0
            ? prev.vias.filter((_, idx) => idx !== existingIdx)
            : [...prev.vias, { netId: activeNetId, x, y, fromLayer: vp.fromLayer, toLayer: vp.toLayer, doubleVia }],
      }));
      setStatusBanner(
        existingIdx >= 0
          ? `Removed ${vp.id} on ${activeNetId} at (${x},${y}).`
          : `Placed ${doubleVia ? 'Double ' : ''}${vp.id} on ${activeNetId} at (${x},${y}).`
      );
      return;
    }

    // tool === 'route'
    if (isObstacle) {
      setStatusBanner(`Cell (${x},${y}) is blocked by an obstacle — cannot route here.`);
      return;
    }

    if (!anchorCell) {
      setAnchorCell({ x, y });
      setStatusBanner(`Route start anchored at (${x},${y}) on ${selectedLayer}. Click an orthogonal endpoint.`);
      return;
    }

    if (anchorCell.x === x && anchorCell.y === y) {
      setAnchorCell(null);
      setStatusBanner('Cancelled segment start point.');
      return;
    }

    const isOrthogonal = anchorCell.x === x || anchorCell.y === y;
    if (!isOrthogonal) {
      setStatusBanner(`Manhattan DRC requires orthogonal H/V segments! (${anchorCell.x},${anchorCell.y}) → (${x},${y}) is diagonal.`);
      return;
    }

    const newSeg = {
      netId: activeNetId,
      layer: selectedLayer,
      x1: anchorCell.x,
      y1: anchorCell.y,
      x2: x,
      y2: y,
    };

    setWorkspace((prev) => ({
      ...prev,
      segments: [...prev.segments, newSeg],
    }));
    setAnchorCell({ x, y }); // Chain smoothly to continue routing multi-segment path!
    setStatusBanner(`Added ${selectedLayer} segment (${anchorCell.x},${anchorCell.y})→(${x},${y}) for ${activeNetId}.`);
  };

  const handleAutoRouteNet = () => {
    if (!activeNet || activeNet.pins.length < 2) return;
    const p0 = activeNet.pins[0];
    const p1 = activeNet.pins[1];

    // Pick H-layer and V-layer from selectedLayer or pair (e.g., if user selected M3, pair with M4; M1 -> M2)
    const metal = METAL_LAYERS[selectedLayer] || METAL_LAYERS.M1;
    const hLayer = metal.direction === 'H' ? metal.name : `M${Math.max(1, metal.level - 1)}`;
    const vLayer = metal.direction === 'V' ? metal.name : `M${Math.min(6, metal.level + 1)}`;

    const mazeRes = solveMaze2D(p0, p1, workspace.obstacles, GRID_COLS, GRID_ROWS);
    if (!mazeRes.success || !mazeRes.path) {
      setStatusBanner(`Auto-Route failed: ${mazeRes.error}`);
      return;
    }

    // Compress collinear points into maximal H/V segments using orthogonal layers
    const path = mazeRes.path;
    const autoSegments = [];
    const autoVias = [];

    const addViasBetween = (x, y, layerA, layerB) => {
      if (layerA === layerB) return;
      const lvA = METAL_LAYERS[layerA].level;
      const lvB = METAL_LAYERS[layerB].level;
      const step = lvA < lvB ? 1 : -1;
      for (let lv = lvA; lv !== lvB; lv += step) {
        const fromL = `M${lv}`;
        const toL = `M${lv + step}`;
        if (LAYER_VIA_MAP[`${fromL}-${toL}`]) {
          autoVias.push({ netId: activeNetId, x, y, fromLayer: fromL, toLayer: toL, doubleVia });
        }
      }
    };

    let segStart = path[0];
    let prevDir = path[1].x !== path[0].x ? 'H' : 'V';

    for (let i = 1; i < path.length; i++) {
      const curr = path[i];
      const prev = path[i - 1];
      const stepDir = curr.x !== prev.x ? 'H' : 'V';
      const isLast = i === path.length - 1;

      if (stepDir !== prevDir) {
        const segLayer = prevDir === 'H' ? hLayer : vLayer;
        autoSegments.push({ netId: activeNetId, layer: segLayer, x1: segStart.x, y1: segStart.y, x2: prev.x, y2: prev.y });
        addViasBetween(prev.x, prev.y, hLayer, vLayer);
        segStart = prev;
        prevDir = stepDir;
      }

      if (isLast) {
        const segLayer = stepDir === 'H' ? hLayer : vLayer;
        autoSegments.push({ netId: activeNetId, layer: segLayer, x1: segStart.x, y1: segStart.y, x2: curr.x, y2: curr.y });
      }
    }

    // Connect pin layers if pin starts/ends on a different layer than first/last segment
    if (autoSegments.length > 0) {
      addViasBetween(p0.x, p0.y, p0.layer, autoSegments[0].layer);
      addViasBetween(p1.x, p1.y, p1.layer, autoSegments[autoSegments.length - 1].layer);
    }

    setWorkspace((prev) => ({
      ...prev,
      segments: [...prev.segments.filter((s) => s.netId !== activeNetId), ...autoSegments],
      vias: [...prev.vias.filter((v) => v.netId !== activeNetId), ...autoVias],
    }));
    setAnchorCell(null);
    setStatusBanner(`Auto-Routed ${activeNetId} via Lee BFS: ${mazeRes.length} grid hops (${mazeRes.length * SCALE_UM_PER_GRID} µm) using ${hLayer}/${vLayer}.`);
  };

  const handleClearActiveNet = () => {
    setWorkspace((prev) => ({
      ...prev,
      segments: prev.segments.filter((s) => s.netId !== activeNetId),
      vias: prev.vias.filter((v) => v.netId !== activeNetId),
    }));
    setAnchorCell(null);
    setStatusBanner(`Cleared wires and vias for ${activeNetId}.`);
  };

  const handleUndoSegment = () => {
    setWorkspace((prev) => ({
      ...prev,
      segments: prev.segments.slice(0, -1),
    }));
    setAnchorCell(null);
  };

  const gx = (x) => 36 + x * 52;
  const gy = (y) => 32 + y * 50;

  return (
    <div className="rt-studio-page">
      {/* Top Toolbar */}
      <header className="rt-studio-topbar">
        <div className="rt-studio-topbar__left">
          <button
            type="button"
            className="btn btn--secondary btn--sm"
            onClick={() => navigate(isExplore ? '/explore/kingdom/routing' : '/kingdom/routing')}
          >
            &larr; Back to Routing Kingdom
          </button>
          <span style={{ fontWeight: 800, fontSize: '1.05rem', marginLeft: '0.4rem' }}>
            🛣️ Lightweight Routing Workbench {isExplore ? '(Explore Sandbox)' : ''}
          </span>
        </div>

        <div className="rt-studio-topbar__right">
          {Object.values(ROUTING_PRESETS).map((p) => (
            <button
              key={p.id}
              type="button"
              className={`btn btn--sm ${workspace.id === p.id ? 'btn--primary' : 'btn--ghost'}`}
              style={workspace.id !== p.id ? { color: '#e2e8f0', borderColor: '#334155' } : undefined}
              onClick={() => handleLoadPreset(p.id)}
            >
              {p.name}
            </button>
          ))}
          <button type="button" className="btn btn--secondary btn--sm" onClick={handleSaveWorkspace}>
            💾 Save
          </button>
          <button type="button" className="btn btn--secondary btn--sm" onClick={handleLoadWorkspace}>
            📂 Load
          </button>
          <button type="button" className="btn btn--secondary btn--sm" onClick={handleReset}>
            ↺ Reset
          </button>
        </div>
      </header>

      <div className="rt-studio-layout">
        {/* Left Sidebar: Tools, Layers & Nets */}
        <aside className="rt-studio-panel">
          <h3 className="rt-studio-panel__title">1. Routing Tools</h3>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.4rem' }}>
            <button
              type="button"
              className={`rt-studio-tool-btn ${tool === 'route' ? 'active' : ''}`}
              onClick={() => { setTool('route'); setAnchorCell(null); }}
            >
              ✏️ Draw Orthogonal Wire Segment
            </button>
            <button
              type="button"
              className={`rt-studio-tool-btn ${tool === 'via' ? 'active' : ''}`}
              onClick={() => { setTool('via'); setAnchorCell(null); }}
            >
              🕳️ Place / Remove Via Cut
            </button>
            <button
              type="button"
              className={`rt-studio-tool-btn ${tool === 'obstacle' ? 'active' : ''}`}
              onClick={() => { setTool('obstacle'); setAnchorCell(null); }}
            >
              🧱 Toggle Macro Obstacle Blockage
            </button>
          </div>

          <h3 className="rt-studio-panel__title">2. Active Net</h3>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem' }}>
            {netlist.map((net) => {
              const det = connResult.details.find((d) => d.netId === net.netId);
              return (
                <button
                  key={net.netId}
                  type="button"
                  className={`rt-studio-tool-btn ${activeNetId === net.netId ? 'active' : ''}`}
                  onClick={() => { setActiveNetId(net.netId); setAnchorCell(null); }}
                >
                  <span>{net.netId}</span>{' '}
                  <span style={{ fontSize: '0.74rem', opacity: 0.9 }}>
                    ({det?.connected ? '✓ Connected' : '✗ Open'})
                  </span>
                </button>
              );
            })}
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.45rem' }}>
            <button type="button" className="btn btn--primary btn--sm" onClick={handleAutoRouteNet}>
              🤖 Auto-Route {activeNetId} (Lee BFS)
            </button>
            <div style={{ display: 'flex', gap: '0.4rem' }}>
              <button type="button" className="btn btn--ghost btn--sm" style={{ flex: 1 }} onClick={handleUndoSegment}>
                ↩ Undo Seg
              </button>
              <button type="button" className="btn btn--ghost btn--sm" style={{ flex: 1 }} onClick={handleClearActiveNet}>
                🗑 Clear Net
              </button>
            </div>
          </div>

          <h3 className="rt-studio-panel__title">3. Metal Layer &amp; Via Config</h3>
          <div>
            <label className="accum-port-label">Selected Metal Layer (Dir / R_sheet):</label>
            <select className="syn-opt-select" value={selectedLayer} onChange={(e) => setSelectedLayer(e.target.value)}>
              {Object.values(METAL_LAYERS).map((lyr) => (
                <option key={lyr.name} value={lyr.name}>
                  {lyr.name} ({lyr.direction === 'H' ? 'Horizontal' : 'Vertical'} · {lyr.rSheetOhm} Ω/□)
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="accum-port-label">Via Transition Type:</label>
            <select className="syn-opt-select" value={selectedViaPairId} onChange={(e) => setSelectedViaPairId(e.target.value)}>
              {VIA_PAIRS.map((vp) => (
                <option key={vp.id} value={vp.id}>{vp.label}</option>
              ))}
            </select>
          </div>
          <label style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', fontSize: '0.82rem', fontWeight: 700, cursor: 'pointer' }}>
            <input type="checkbox" checked={doubleVia} onChange={(e) => setDoubleVia(e.target.checked)} />
            Use Double-Cut Redundant Vias (0.5&times; R_via)
          </label>
        </aside>

        {/* Center Interactive Routing Grid */}
        <main className="rt-studio-canvas-card">
          <div className="rt-workbench-bar" style={{ width: '100%' }}>
            <div>
              <strong>{workspace.name}</strong>
              <div style={{ fontSize: '0.8rem', color: '#475569' }}>{workspace.description}</div>
            </div>
            <span className={`rt-stat-pill ${drcResult.clean && connResult.allConnected ? 'rt-stat-pill--pass' : 'rt-stat-pill--warn'}`}>
              Scale: 1 hop = {SCALE_UM_PER_GRID} µm | {drcResult.clean && connResult.allConnected ? '✓ Clean & Connected' : 'Check Diagnostics'}
            </span>
          </div>

          <svg viewBox="0 0 540 420" style={{ width: '100%', maxWidth: '580px' }} role="img" aria-label="Interactive routing grid canvas">
            <rect x="0" y="0" width="540" height="420" fill="#0f172a" rx="8" />

            {/* Grid Lines & Coordinates */}
            {Array.from({ length: GRID_ROWS }).map((_, y) => (
              <g key={`row-${y}`}>
                <line x1={gx(0)} y1={gy(y)} x2={gx(GRID_COLS - 1)} y2={gy(y)} stroke="#1e293b" strokeWidth="1" />
                <text x="14" y={gy(y) + 4} fill="#64748b" fontSize="9">{y}</text>
              </g>
            ))}
            {Array.from({ length: GRID_COLS }).map((_, x) => (
              <g key={`col-${x}`}>
                <line x1={gx(x)} y1={gy(0)} x2={gx(x)} y2={gy(GRID_ROWS - 1)} stroke="#1e293b" strokeWidth="1" />
                <text x={gx(x)} y="18" fill="#64748b" fontSize="9" textAnchor="middle">{x}</text>
              </g>
            ))}

            {/* Obstacles */}
            {workspace.obstacles.map((obs, idx) => (
              <rect
                key={`obs-${idx}`}
                x={gx(obs.x) - 20}
                y={gy(obs.y) - 18}
                width="40"
                height="36"
                fill="#7f1d1d"
                stroke="#ef4444"
                strokeWidth="1.5"
                rx="4"
              />
            ))}

            {/* Routed Wire Segments */}
            {workspace.segments.map((seg, idx) => (
              <line
                key={`seg-${idx}`}
                x1={gx(seg.x1)}
                y1={gy(seg.y1)}
                x2={gx(seg.x2)}
                y2={gy(seg.y2)}
                stroke={LAYER_COLORS[seg.layer] || '#38bdf8'}
                strokeWidth="7"
                strokeLinecap="round"
                opacity="0.9"
              />
            ))}

            {/* Vias */}
            {workspace.vias.map((v, idx) => (
              <g key={`via-${idx}`}>
                <rect
                  x={gx(v.x) - 7}
                  y={gy(v.y) - 7}
                  width="14"
                  height="14"
                  fill={v.doubleVia ? '#10b981' : '#f59e0b'}
                  stroke="#ffffff"
                  strokeWidth="1.5"
                  rx="2"
                />
                <text x={gx(v.x)} y={gy(v.y) + 3} fill="#0f172a" fontSize="7" fontWeight="900" textAnchor="middle">
                  {v.doubleVia ? '2V' : 'V'}
                </text>
              </g>
            ))}

            {/* Anchor indicator when drawing manually */}
            {anchorCell && (
              <circle
                cx={gx(anchorCell.x)}
                cy={gy(anchorCell.y)}
                r="13"
                fill="none"
                stroke="#facc15"
                strokeWidth="2.5"
                strokeDasharray="3 2"
              />
            )}

            {/* Pins */}
            {netlist.map((net) =>
              net.pins.map((p, idx) => (
                <g key={`${net.netId}-pin-${idx}`}>
                  <circle cx={gx(p.x)} cy={gy(p.y)} r="9" fill={net.color} stroke="#ffffff" strokeWidth="2" />
                  <text x={gx(p.x)} y={gy(p.y) - 12} fill="#e2e8f0" fontSize="8" fontWeight="700" textAnchor="middle">
                    {net.netId}[{p.layer}]
                  </text>
                </g>
              ))
            )}

            {/* Interactive Hit Grid Cells */}
            {Array.from({ length: GRID_ROWS }).map((_, y) =>
              Array.from({ length: GRID_COLS }).map((__, x) => (
                <rect
                  key={`hit-${x}-${y}`}
                  x={gx(x) - 22}
                  y={gy(y) - 20}
                  width="44"
                  height="40"
                  fill="transparent"
                  style={{ cursor: 'pointer' }}
                  onClick={() => handleCellClick(x, y)}
                >
                  <title>{`(${x}, ${y}) — Click to ${tool}`}</title>
                </rect>
              ))
            )}
          </svg>

          <div className="rt-guide__disclosure" style={{ width: '100%' }}>
            <strong>Status:</strong> {statusBanner || 'Click two orthogonal grid cells to draw wires, switch metal layers, place vias, or click Auto-Route.'}
          </div>
        </main>

        {/* Right Sidebar: Live Electrical Metrics, DRC & Connectivity */}
        <aside className="rt-studio-panel">
          <h3 className="rt-studio-panel__title">Live RC &amp; Delay Telemetry</h3>
          <div className="rt-studio-metrics-grid">
            <div className="rt-studio-metric-box">
              <div className="rt-studio-metric-label">Total Wirelength</div>
              <div className="rt-studio-metric-val">{metrics.totalWirelengthUm} µm</div>
            </div>
            <div className="rt-studio-metric-box">
              <div className="rt-studio-metric-label">Wire Resistance</div>
              <div className="rt-studio-metric-val">{metrics.wireResistanceOhm} &Omega;</div>
            </div>
            <div className="rt-studio-metric-box">
              <div className="rt-studio-metric-label">Via Resistance ({metrics.viaCount})</div>
              <div className="rt-studio-metric-val">{metrics.viaResistanceOhm} &Omega;</div>
            </div>
            <div className="rt-studio-metric-box">
              <div className="rt-studio-metric-label">Wire Capacitance</div>
              <div className="rt-studio-metric-val">{metrics.wireCapFf} fF</div>
            </div>
            <div className="rt-studio-metric-box" style={{ gridColumn: '1 / -1' }}>
              <div className="rt-studio-metric-label">Worst Net Elmore Delay (R_drv=100 Ω, C_load=5 fF)</div>
              <div className="rt-studio-metric-val">{metrics.elmoreDelayPs.toFixed(3)} ps</div>
            </div>
          </div>

          <h3 className="rt-studio-panel__title">DRC Verification</h3>
          {drcResult.clean ? (
            <div className="rt-stat-pill rt-stat-pill--pass">✓ 0 Shorts · Valid Layer Directions</div>
          ) : (
            <ul className="rt-mistake-list" style={{ fontSize: '0.8rem', color: '#b91c1c' }}>
              {drcResult.errors.map((err, i) => (
                <li key={i}>{err.message}</li>
              ))}
            </ul>
          )}

          <h3 className="rt-studio-panel__title">Connectivity Audit (Wire/Via Graph)</h3>
          <ul className="rt-mistake-list" style={{ fontSize: '0.8rem' }}>
            {connResult.details.map((d, i) => (
              <li key={i} style={{ color: d.connected ? '#047857' : '#b45309' }}>
                <strong>{d.netId}:</strong> {d.reason}
              </li>
            ))}
          </ul>

          <div className="rt-guide__disclosure">
            {EDUCATIONAL_APPROXIMATIONS_DISCLOSURE}
          </div>
        </aside>
      </div>
    </div>
  );
}
