/**
 * SanityChecksPage.jsx
 * =====================
 * Dedicated standalone page for the 5 Core Sign-Off Sanity Check Challenges:
 * 1. Congestion
 * 2. DRC (Design Rule Checking)
 * 3. Connectivity
 * 4. LVS (Layout Versus Schematic)
 * 5. Timing (Static Timing Analysis)
 *
 * Provides authentic, game-inspired interactive verification simulations
 * allowing students to test design sign-off criteria and earn XP.
 */

import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { usePlayer } from '../../context/PlayerContext.jsx';
import { STANDALONE_SANITY_CHECKS } from '../../data/kingdomsData.js';
import './SanityChecksPage.css';

export default function SanityChecksPage() {
  const { player, passSanityCheck } = usePlayer();
  const [activeCheck, setActiveCheck] = useState(null);
  const [runningSimulation, setRunningSimulation] = useState(false);
  const [simulationDone, setSimulationDone] = useState(false);

  const isCheckPassed = (checkId) => {
    return Boolean(player.sanityChecksProgress?.[checkId]?.passed);
  };

  const handleOpenCheck = (check) => {
    setActiveCheck(check);
    setRunningSimulation(false);
    setSimulationDone(isCheckPassed(check.id));
  };

  const handleCloseCheck = () => {
    setActiveCheck(null);
    setRunningSimulation(false);
    setSimulationDone(false);
  };

  const handleRunSimulation = () => {
    if (runningSimulation) return;
    setRunningSimulation(true);
    setSimulationDone(false);

    setTimeout(() => {
      setRunningSimulation(false);
      setSimulationDone(true);
    }, 1200);
  };

  const handleSignOff = () => {
    if (!activeCheck) return;
    passSanityCheck('signoff', activeCheck, activeCheck.xpReward || 35);
    handleCloseCheck();
  };

  const passedCount = STANDALONE_SANITY_CHECKS.filter((c) => isCheckPassed(c.id)).length;

  return (
    <div className="sanity-page">
      <div className="container">
        {/* Back link */}
        <div className="sanity-back" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <Link to="/world-map" className="btn btn--ghost btn--sm">
            ← Back to World Map
          </Link>
          <span style={{ fontSize: '0.85rem', fontWeight: 700, color: '#16a34a' }}>
            Passed: {passedCount} / {STANDALONE_SANITY_CHECKS.length} Certified
          </span>
        </div>

        {/* Header */}
        <div className="sanity-page__header">
          <span className="sanity-page__emoji">🔬</span>
          <h1 className="section-title">Sanity Check Challenges</h1>
          <p className="section-subtitle">
            Sign-off verification challenges — test your understanding of critical physical design checks before tape-out!
          </p>
        </div>

        {/* Info box */}
        <div className="sanity-page__intro">
          <strong>What are ASIC Sanity Checks?</strong>
          <br /><br />
          Before a chip layout can proceed to fabrication, physical design engineers run rigorous automated
          verification checks to confirm manufacturability, topological correctness, electrical continuity, and timing closure.
          <br /><br />
          These five core challenge categories cover the foundational pillars of sign-off:
          <strong> Congestion, DRC, Connectivity, LVS, and Timing</strong>.
          Click on any check below to launch the simulated EDA sign-off verification console!
        </div>

        {/* Challenge grid */}
        <div className="sanity-page__grid">
          {STANDALONE_SANITY_CHECKS.map((check) => {
            const passed = isCheckPassed(check.id);
            return (
              <div
                key={check.id}
                className={`sanity-card ${passed ? 'sanity-card--passed' : 'sanity-card--unlocked'}`}
                onClick={() => handleOpenCheck(check)}
                style={{ cursor: 'pointer' }}
              >
                {/* Gradient top bar */}
                <div
                  className="sanity-card__gradient-bar"
                  style={{ background: check.gradient }}
                />

                <span className="sanity-card__icon">{check.emoji}</span>
                <h2 className="sanity-card__name">{check.name}</h2>
                <div style={{ fontSize: '0.82rem', fontWeight: 700, color: '#64748b', marginBottom: '0.4rem' }}>
                  {check.fullName}
                </div>
                <p className="sanity-card__desc">{check.description}</p>

                <div className="sanity-card__status" style={{ marginTop: 'auto', paddingTop: '0.75rem' }}>
                  {passed ? (
                    <span className="badge badge--available" style={{ background: '#dcfce7', color: '#166534', border: '1px solid #bbf7d0' }}>
                      ✅ Passed (+{check.xpReward} XP)
                    </span>
                  ) : (
                    <span className="badge badge--available">
                      ⚡ Run Check (+{check.xpReward} XP)
                    </span>
                  )}
                  <span style={{ fontSize: '0.78rem', color: 'var(--color-text-muted)' }}>
                    Sign-Off Gate #{check.order}
                  </span>
                </div>
              </div>
            );
          })}
        </div>

        {/* Phase 2 note */}
        <div className="sanity-card__placeholder-note" style={{ marginTop: '2rem' }}>
          <p>
            💡 <strong>Interactive Ruledeck Simulation:</strong> Each category tests critical ASIC sign-off criteria.
            Launch any check to inspect the exact EDA command lines, analyze verification output logs, and certify zero-defect sign-off.
          </p>
        </div>
      </div>

      {/* ─── EDA Verification Terminal Modal ────────────────── */}
      {activeCheck && (
        <div className="sanity-modal-overlay" onClick={handleCloseCheck}>
          <div className="sanity-modal" onClick={(e) => e.stopPropagation()} style={{ maxWidth: '640px' }}>
            <div className="sanity-modal__header">
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
                <span style={{ fontSize: '1.8rem' }}>{activeCheck.emoji}</span>
                <div>
                  <h2 style={{ fontSize: '1.25rem', margin: 0 }}>
                    Sanity Check #{activeCheck.order}: {activeCheck.name}
                  </h2>
                  <span style={{ fontSize: '0.8rem', color: 'var(--color-text-muted)' }}>
                    {activeCheck.fullName}
                  </span>
                </div>
              </div>
              <button
                className="sanity-modal__close"
                onClick={handleCloseCheck}
                aria-label="Close modal"
              >
                ✕
              </button>
            </div>

            <div className="sanity-modal__body">
              <p style={{ color: '#475569', fontSize: '0.92rem', marginBottom: '1rem', lineHeight: 1.6 }}>
                {activeCheck.description}
              </p>

              {/* Simulated EDA Terminal */}
              <div
                className="sanity-terminal"
                style={{
                  background: '#0f172a',
                  color: '#f8fafc',
                  borderRadius: '8px',
                  padding: '1rem',
                  fontFamily: 'Consolas, monospace',
                  fontSize: '0.85rem',
                  marginBottom: '1.25rem',
                  border: '1px solid #334155',
                }}
              >
                <div style={{ borderBottom: '1px solid #334155', paddingBottom: '0.5rem', marginBottom: '0.75rem', color: '#94a3b8', fontSize: '0.75rem' }}>
                  EDA Sign-Off Terminal — {activeCheck.command}
                </div>
                <div style={{ color: '#38bdf8', marginBottom: '0.35rem' }}>
                  $ {activeCheck.command}
                </div>

                {runningSimulation && (
                  <div style={{ color: '#fbbf24', marginTop: '0.5rem' }}>
                    [EXEC] Running physical verification engine on design database... please wait...
                  </div>
                )}

                {simulationDone && (
                  <div style={{ marginTop: '0.5rem' }}>
                    <div style={{ color: '#94a3b8' }}>
                      [INIT] Loading technology rules and layout layer map... [OK]
                    </div>
                    <div style={{ color: '#94a3b8' }}>
                      [SCAN] Inspecting geometries, nets, and design constraints... [DONE]
                    </div>
                    <div style={{ color: '#4ade80', margin: '0.4rem 0' }}>
                      [CRITERIA] {activeCheck.criteria}
                    </div>
                    <div style={{ color: '#22c55e', fontWeight: 'bold' }}>
                      [VERIFY] PASSED — 0 violations identified. Design certified clean!
                    </div>
                  </div>
                )}
              </div>

              {/* Action buttons */}
              <div className="sanity-modal__actions" style={{ display: 'flex', gap: '0.75rem', justifyContent: 'flex-end' }}>
                {isCheckPassed(activeCheck.id) ? (
                  <div style={{ color: '#16a34a', fontWeight: 700, fontSize: '0.9rem', alignSelf: 'center', marginRight: 'auto' }}>
                    ✅ Already Certified (+{activeCheck.xpReward} XP earned)
                  </div>
                ) : null}

                {!simulationDone ? (
                  <button
                    className="btn btn--primary"
                    onClick={handleRunSimulation}
                    disabled={runningSimulation}
                  >
                    {runningSimulation ? '⏳ Running Check...' : '⚡ Run Verification Check'}
                  </button>
                ) : (
                  <button
                    className="btn btn--primary"
                    style={{ background: '#16a34a', borderColor: '#16a34a' }}
                    onClick={handleSignOff}
                  >
                    ✅ Sign-Off &amp; Claim +{activeCheck.xpReward} XP
                  </button>
                )}

                <button className="btn btn--ghost" onClick={handleCloseCheck}>
                  Close
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
