/**
 * KingdomStudioPage.jsx
 * =====================
 * Reusable container page for each Kingdom's dedicated hands-on Studio.
 * Accessible at `/kingdom/:kingdomId/studio`.
 *
 * Provides:
 * - Return navigation: "← Back to [Kingdom Name]" and "🗺️ World Map"
 * - Studio header: name, emoji, subtitle, badge
 * - Kingdom-specific CAD tool mounting:
 *   - RTL Understanding: RTL Logic Studio (gates, datapaths, ALUs, FSM, waveforms)
 *   - Synthesis: Silicon Foundry Studio (pre-layout STA, SDC constraints, technology mapping)
 *   - Floorplanning: Floorplan Studio 3.0 (2D CAD canvas, PDN, MNA IR drop, macros)
 *   - Placement: Placement Studio (row snapping, HPWL, congestion hotspots)
 *   - CTS: Clock Tree Studio (clock skew analyzer, buffer trees, propagated latency)
 *   - Routing: Routing Studio (multi-metal routing, SPEF parasitics, Elmore delay)
 *   - Filler Cells: Physical Sign-Off Studio (decap budgeting, CMP dummy metal fill, DRC)
 *   - GDS: GDS Tape-Out Studio (GDSII/OASIS streamout, golden DRC/LVS, tape-out sign-off)
 */

import React, { useState, useMemo } from 'react';
import { useParams, Link, Navigate, useSearchParams, useLocation } from 'react-router-dom';
import { usePlayer } from '../../context/PlayerContext.jsx';
import { KINGDOMS } from '../../data/kingdomsData.js';
import { getStudioForKingdom } from '../../data/studiosData.js';
import { isStudioUnlocked } from '../../logic/progressionEngine.js';
import FloorplanStudioPage from '../FloorplanStudioPage/FloorplanStudioPage.jsx';
import CTSStudioPage from '../CTSStudioPage/CTSStudioPage.jsx';
import RoutingStudioPage from '../RoutingStudioPage/RoutingStudioPage.jsx';
import './KingdomStudioPage.css';

export default function KingdomStudioPage() {
  const { kingdomId } = useParams();
  const location = useLocation();
  const [searchParams, setSearchParams] = useSearchParams();
  const { player } = usePlayer();
  const isExplore = Boolean(location.pathname.startsWith('/explore'));

  const kingdom = KINGDOMS.find((k) => k.id === kingdomId);
  const studio = getStudioForKingdom(kingdomId);

  // Active sub-tab for RTL studio
  const currentRtlTab = searchParams.get('tab') || 'fundamentals';
  const [isFullscreen, setIsFullscreen] = useState(false);

  // Physical Sign-Off state (for filler-cells and gds studios)
  const [signoffRunning, setSignoffRunning] = useState(false);
  const [signoffCompleted, setSignoffCompleted] = useState(false);
  const [signoffLogs, setSignoffLogs] = useState([]);
  const [activeChecklist, setActiveChecklist] = useState({
    rule1: true,
    rule2: true,
    rule3: true,
    rule4: true,
  });

  if (kingdomId === 'synthesis') {
    return <Navigate to={isExplore ? '/explore/kingdom/synthesis' : '/kingdom/synthesis'} replace />;
  }

  if (!kingdom || !studio) {
    return <Navigate to="/world-map" replace />;
  }

  const unlocked = isExplore || isStudioUnlocked(player, kingdomId);

  // RTL tabs definition
  const rtlTabs = [
    { id: 'fundamentals', label: 'Logic Fundamentals', emoji: '🔌' },
    { id: 'datapath', label: 'Datapaths & 8-Bit ALU', emoji: '🧮' },
    { id: 'sequential', label: 'Registers & Counters', emoji: '⏱️' },
    { id: 'fsm', label: 'FSM Studio', emoji: '🔄' },
    { id: 'lessons', label: '24-Lesson Curriculum', emoji: '📚' },
  ];

  const getRtlIframeSrc = () => {
    switch (currentRtlTab) {
      case 'datapath':
        return '/studios/rtl/advanced-lab/index.html?tab=datapath';
      case 'sequential':
        return '/studios/rtl/advanced-lab/index.html?tab=sequential';
      case 'fsm':
        return '/studios/rtl/advanced-lab/index.html?tab=fsm';
      case 'lessons':
        return '/studios/rtl/advanced-lab/index.html?tab=lessons';
      case 'fundamentals':
      default:
        return '/studios/rtl/index.html';
    }
  };

  // Run sign-off simulation for filler-cells or gds
  const handleRunSignoff = () => {
    setSignoffRunning(true);
    setSignoffCompleted(false);
    setSignoffLogs([
      `[CAD ENGINE] Initializing ${studio.name} verification engine...`,
      `[CAD ENGINE] Loading design database for kingdom: ${kingdom.name}...`,
    ]);

    const steps =
      kingdomId === 'gds'
        ? [
            'Compiling DEF/LEF physical layout into OASIS streamout hierarchy...',
            'Validating GDSII layer map and polygon boundaries across 8 metal layers...',
            'Executing Golden DRC (Design Rule Check) clearance rules... PASS (0 violations)',
            'Running Golden LVS (Layout vs Schematic) device extraction... PASS (Netlist matched)',
            'Generating MD5 fabrication checksum and Tape-Out Release Package... READY!',
          ]
        : [
            'Scanning empty placement sites across core rows...',
            'Inserting non-functional standard filler cells (FILL1, FILL2, FILL4, FILL8)...',
            'Ensuring continuous N-well and P-well tap substrate continuity... PASS',
            'Budgeting decoupling capacitor (DECAP) cells for transient IR drop stability...',
            'Synthesizing chemical-mechanical polishing (CMP) dummy metal fill patterns... PASS (Density 42%)',
            'Running antenna ratio verification and diode protection clamp analysis... PASS (0 violations)',
          ];

    steps.forEach((step, idx) => {
      setTimeout(() => {
        setSignoffLogs((prev) => [...prev, `[CAD ENGINE] ${step}`]);
        if (idx === steps.length - 1) {
          setSignoffRunning(false);
          setSignoffCompleted(true);
        }
      }, (idx + 1) * 600);
    });
  };

  return (
    <div className={`kingdom-studio-page ${isFullscreen ? 'kingdom-studio-page--fullscreen' : ''}`}>
      {/* Top Navigation & Header Bar */}
      <header className="kingdom-studio-page__header" style={{ borderBottomColor: studio.color }}>
        <div className="container kingdom-studio-page__header-inner">
          <div className="kingdom-studio-page__nav-actions">
            <Link
              to={`/kingdom/${kingdomId}`}
              className="kingdom-studio-page__back-link"
              title={`Return to ${kingdom.name} levels`}
            >
              ← Back to {kingdom.name}
            </Link>
            <span className="kingdom-studio-page__divider">|</span>
            <Link to="/world-map" className="kingdom-studio-page__world-link">
              🗺️ World Map
            </Link>
          </div>

          <div className="kingdom-studio-page__title-row">
            <div className="kingdom-studio-page__title-group">
              <span className="kingdom-studio-page__emoji" role="img" aria-label={studio.name}>
                {studio.emoji}
              </span>
              <div>
                <div className="kingdom-studio-page__badge-row">
                  <span className="badge" style={{ background: '#f1f5f9', color: '#1e293b' }}>
                    {kingdom.name}
                  </span>
                  <span
                    className="badge"
                    style={{ background: `${studio.color}18`, color: studio.color, fontWeight: 700 }}
                  >
                    🛠️ {studio.badge}
                  </span>
                </div>
                <h1 className="kingdom-studio-page__title">{studio.name}</h1>
                <p className="kingdom-studio-page__subtitle">{studio.subtitle}</p>
              </div>
            </div>

            <div className="kingdom-studio-page__controls">
              <button
                type="button"
                className="btn btn--secondary btn--sm"
                onClick={() => setIsFullscreen(!isFullscreen)}
                title={isFullscreen ? 'Exit Fullscreen' : 'Enter Fullscreen View'}
              >
                {isFullscreen ? '⤓ Normal View' : '⤢ Fullscreen'}
              </button>
            </div>
          </div>

          {/* RTL Sub-Tabs */}
          {studio.componentType === 'rtl' && (
            <div className="kingdom-studio-page__tabs">
              {rtlTabs.map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  className={`kingdom-studio-tab ${currentRtlTab === tab.id ? 'kingdom-studio-tab--active' : ''}`}
                  onClick={() => setSearchParams({ tab: tab.id })}
                >
                  <span>{tab.emoji}</span>
                  {tab.label}
                </button>
              ))}
            </div>
          )}
        </div>
      </header>

      {/* Main Studio Body */}
      <main className="kingdom-studio-page__content">
        {!unlocked ? (
          <div className="container" style={{ padding: '4rem 1rem', textAlign: 'center' }}>
            <div className="kingdom-studio-locked-card">
              <span style={{ fontSize: '3.5rem' }}>🔒</span>
              <h2>{studio.name} is Locked</h2>
              <p>
                Complete all {kingdom.levels?.length || 0} regular levels in{' '}
                <strong>{kingdom.name}</strong> to unlock this hands-on engineering studio.
              </p>
              <Link to={`/kingdom/${kingdomId}`} className="btn btn--primary btn--lg">
                ← Return to {kingdom.name} Levels
              </Link>
            </div>
          </div>
        ) : (
          <>
            {/* 1. Floorplanning Studio 3.0 */}
            {studio.componentType === 'floorplanning' && (
              <div className="kingdom-studio-fullscreen-mount">
                <FloorplanStudioPage />
              </div>
            )}

            {/* 1b. Clock Tree Synthesis (CTS) Studio */}
            {studio.componentType === 'cts' && (
              <div className="kingdom-studio-fullscreen-mount">
                <CTSStudioPage embedded={true} isExploreMode={isExplore} />
              </div>
            )}

            {/* 1c. Routing Workbench Studio */}
            {studio.componentType === 'routing' && (
              <div className="kingdom-studio-fullscreen-mount">
                <RoutingStudioPage isExploreMode={isExplore} />
              </div>
            )}

            {/* 2. RTL Digital Logic Studio */}
            {studio.componentType === 'rtl' && (
              <div className="kingdom-studio-iframe-wrap">
                <iframe
                  src={getRtlIframeSrc()}
                  title="RTL Logic Studio Workspace"
                  className="kingdom-studio-iframe"
                  sandbox="allow-scripts allow-same-origin allow-forms allow-modals"
                />
              </div>
            )}

            {/* 3. STA-Based Studios (Synthesis, Placement, CTS, Routing) */}
            {studio.componentType === 'sta' && (
              <div className="kingdom-studio-sta-wrap">
                <div className="kingdom-studio-sta-banner">
                  <div className="container kingdom-studio-sta-banner-inner">
                    <div className="kingdom-studio-sta-guide">
                      <span style={{ fontSize: '1.8rem' }}>{studio.emoji}</span>
                      <div>
                        <strong>Stage Focus:</strong> {studio.tagline}
                        <div style={{ fontSize: '0.86rem', color: '#64748b', marginTop: '0.2rem' }}>
                          {studio.description}
                        </div>
                      </div>
                    </div>
                  </div>
                </div>

                <div className="kingdom-studio-iframe-wrap">
                  <iframe
                    src={`/studios/sta/index.html?stage=${studio.stage || kingdomId}`}
                    title={`${studio.name} Laboratory`}
                    className="kingdom-studio-iframe"
                    sandbox="allow-scripts allow-same-origin allow-forms allow-modals"
                  />
                </div>
              </div>
            )}

            {/* 4. Physical Sign-Off & Tape-Out Studios (Filler Cells, GDS) */}
            {studio.componentType === 'signoff' && (
              <div className="container" style={{ padding: '2rem 1rem' }}>
                <div className="kingdom-studio-signoff-card">
                  <div className="kingdom-studio-signoff-header">
                    <div>
                      <span className="badge badge--completed">Golden Sign-Off Suite</span>
                      <h2 style={{ margin: '0.4rem 0 0.2rem' }}>{studio.name} CAD Workbench</h2>
                      <p style={{ color: '#64748b', margin: 0 }}>{studio.tagline}</p>
                    </div>
                    <button
                      type="button"
                      className="btn btn--primary btn--lg"
                      style={{ background: studio.color, borderColor: studio.color }}
                      onClick={handleRunSignoff}
                      disabled={signoffRunning}
                    >
                      {signoffRunning ? '⏳ Running Sign-Off...' : `🚀 Execute Full ${studio.name} Sign-Off`}
                    </button>
                  </div>

                  <div className="kingdom-studio-signoff-grid">
                    <div className="kingdom-studio-signoff-panel">
                      <h3 style={{ fontSize: '1rem', marginBottom: '0.75rem' }}>
                        📋 Foundry Rule Checklist
                      </h3>
                      <div className="kingdom-studio-checklist">
                        {studio.objectives.map((obj, i) => (
                          <label key={i} className="kingdom-studio-checklist-item">
                            <input
                              type="checkbox"
                              checked={activeChecklist[`rule${i + 1}`] ?? true}
                              onChange={(e) =>
                                setActiveChecklist((prev) => ({
                                  ...prev,
                                  [`rule${i + 1}`]: e.target.checked,
                                }))
                              }
                            />
                            <span>{obj}</span>
                          </label>
                        ))}
                      </div>
                    </div>

                    <div className="kingdom-studio-signoff-panel">
                      <h3 style={{ fontSize: '1rem', marginBottom: '0.75rem' }}>
                        💻 CAD Verification Engine Terminal
                      </h3>
                      <div className="kingdom-studio-terminal">
                        {signoffLogs.length === 0 ? (
                          <div style={{ color: '#64748b', fontStyle: 'italic' }}>
                            Click &quot;Execute Full {studio.name} Sign-Off&quot; to run design rule checks and generate release artifacts.
                          </div>
                        ) : (
                          signoffLogs.map((log, idx) => (
                            <div key={idx} className="kingdom-studio-terminal-line">
                              {log}
                            </div>
                          ))
                        )}
                        {signoffCompleted && (
                          <div
                            style={{
                              marginTop: '0.75rem',
                              padding: '0.5rem',
                              background: 'rgba(16, 185, 129, 0.1)',
                              border: '1px solid #10b981',
                              borderRadius: '6px',
                              color: '#10b981',
                              fontWeight: 700,
                            }}
                          >
                            ✓ SIGN-OFF COMPLETED SUCCESSFULLY: Design is tape-out ready.
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            )}
          </>
        )}
      </main>
    </div>
  );
}
