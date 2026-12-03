/**
 * LevelPage.jsx
 * ==============
 * Reusable level learning template.
 * Streamlined single-view structure with registered activity hosting.
 *
 * Data-driven: reads kingdom + level from URL params and kingdomsData.js.
 * Supports both Normal Game progression mode (locks, stars, XP mutation)
 * and Explore Everything Mode (instant open access, no XP mutation, ephemeral feedback).
 */

import React, { useState, useEffect } from 'react';
import { useParams, Link, Navigate, useLocation } from 'react-router-dom';
import { usePlayer } from '../../context/PlayerContext.jsx';
import {
  isLevelUnlocked,
} from '../../logic/progressionEngine.js';
import { KINGDOMS } from '../../data/kingdomsData.js';
import { EXPANDED_LESSONS } from '../../activities/floorplanning/expanded/fpExpandedCurriculumData.js';
import { CTS_EXPANDED_CURRICULUM } from '../../activities/cts/expanded/ctsCurriculumData.js';
import { RT_EXPANDED_CURRICULUM } from '../../activities/routing/expanded/rtExpandedCurriculumData.js';
import ActivityHost from '../../components/ActivityHost/ActivityHost.jsx';
import { hasActivity } from '../../activities/activityRegistry.js';
import { getRTLBlockLevelData } from '../../activities/rtl/rtlBlockLevelsData.js';
import FormattedText from '../../components/FormattedText/FormattedText.jsx';
import './LevelPage.css';

// ─── Stars display ────────────────────────────────────────────────────────────
function StarDisplay({ stars }) {
  return (
    <div className="level-page__complete-stars">
      {[1, 2, 3].map((i) => (
        <span key={i} style={{ opacity: i <= stars ? 1 : 0.25 }}>⭐</span>
      ))}
    </div>
  );
}

export default function LevelPage({ isExploreMode = false }) {
  const { kingdomId, levelId } = useParams();
  const location = useLocation();
  const { player, completeLevel } = usePlayer();

  const isExplore = Boolean(isExploreMode || location.pathname.startsWith('/explore'));

  // Find kingdom and level
  const kingdom = KINGDOMS.find((k) => k.id === kingdomId);
  let level = kingdom?.levels.find((l) => l.id === levelId);
  const rtlLevelData = kingdomId === 'rtl-understanding' && level ? getRTLBlockLevelData(level.id) : null;
  const conceptExp = rtlLevelData?.conceptExplanation || level?.conceptExplanation;

  // Fallback for expanded lessons (Floorplanning, CTS, and Routing)
  const expandedIds = kingdomId === 'floorplanning'
    ? Object.keys(EXPANDED_LESSONS)
    : kingdomId === 'cts'
    ? Object.keys(CTS_EXPANDED_CURRICULUM)
    : kingdomId === 'routing'
    ? Object.keys(RT_EXPANDED_CURRICULUM)
    : [];
  const coreLevelCount = kingdom?.levels.length || 0;
  const toExpandedLevel = (id) => {
    if (kingdomId === 'floorplanning') {
      const exp = EXPANDED_LESSONS[id];
      if (!exp) return null;
      return {
        id: exp.id,
        name: exp.title,
        title: exp.title,
        description: exp.description,
        xpReward: exp.xpReward || 35,
        starThresholds: exp.starThresholds,
        duration: exp.duration || '~10 min',
        module: exp.module,
        order: coreLevelCount + expandedIds.indexOf(id) + 1,
        isExpanded: true,
      };
    }
    if (kingdomId === 'cts') {
      const exp = CTS_EXPANDED_CURRICULUM[id];
      if (!exp) return null;
      return {
        id: exp.id,
        name: exp.title,
        title: exp.title,
        description: exp.subtitle || exp.objective,
        xpReward: exp.xpReward || 55,
        starThresholds: exp.starThresholds,
        duration: exp.duration || '~15 min',
        module: exp.module || 2,
        order: coreLevelCount + expandedIds.indexOf(id) + 1,
        isExpanded: true,
      };
    }
    if (kingdomId === 'routing') {
      const exp = RT_EXPANDED_CURRICULUM[id];
      if (!exp) return null;
      return {
        id: exp.id,
        name: exp.title,
        title: exp.title,
        description: exp.description || exp.subtitle,
        xpReward: exp.xpReward || 45,
        starThresholds: exp.starThresholds,
        duration: exp.duration || '~15 min',
        module: exp.module || 2,
        order: coreLevelCount + expandedIds.indexOf(id) + 1,
        isExpanded: true,
      };
    }
    return null;
  };
  if (!level && (
    (kingdomId === 'floorplanning' && EXPANDED_LESSONS[levelId]) ||
    (kingdomId === 'cts' && CTS_EXPANDED_CURRICULUM[levelId]) ||
    (kingdomId === 'routing' && RT_EXPANDED_CURRICULUM[levelId])
  )) {
    level = toExpandedLevel(levelId);
  }

  // States
  const [showHint, setShowHint] = useState(false);
  const [completionData, setCompletionData] = useState(null);

  useEffect(() => {
    setCompletionData(null);
    setShowHint(false);
  }, [kingdomId, levelId]);

  if (!kingdom || !level) {
    return <Navigate to={isExplore ? "/explore" : "/world-map"} replace />;
  }

  const isUnlocked =
    isExplore ||
    (kingdom?.id === 'cts' || kingdom?.id === 'routing'
      ? isLevelUnlocked(player, kingdom, level)
      : (level.isExpanded || isLevelUnlocked(player, kingdom, level)));
  const isCompleted = player.levelProgress?.[level.id]?.completed ?? false;
  const currentLevelXP = player.levelProgress?.[level.id]?.xpEarned ?? 0;
  const currentLevelStars = player.levelProgress?.[level.id]?.stars ?? 0;

  // Enforce access control in Normal Game mode
  if (!isUnlocked && !isExplore) {
    return (
      <div className="level-page">
        <div className="container" style={{ paddingTop: '4rem' }}>
          <div className="level-page__locked-banner">
            <span style={{ fontSize: '3rem' }}>🔒</span>
            <h2>Level Locked</h2>
            <p>
              Complete the previous level in <strong>{kingdom.name}</strong> to unlock this challenge.
            </p>
            <Link to={`/kingdom/${kingdom.id}`} className="btn btn--primary">
              Return to {kingdom.name}
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const alreadyCompleted = !isExplore && isCompleted;

  // Called when student passes an activity via ActivityHost
  const handleActivityVerify = (result) => {
    if (!result || !result.passed) {
      return;
    }

    if (isExplore) {
      // Explore Mode: Ephemeral simulation feedback ONLY. NEVER mutate PlayerContext or award XP!
      setCompletionData({
        score: result.score,
        stars: result.stars,
        xpEarned: 0,
        feedback: result.feedback || 'Simulation Completed — Explore Mode (Practice Result — No XP Awarded)',
        isExplore: true,
      });
      return;
    }

    // Normal Game: Persist verified progress and XP delta
    const verifiedScore = Math.min(result.score, level.xpReward);
    const xpDelta = Math.max(0, verifiedScore - currentLevelXP);

    const artifactToPersist = result.artifacts || result.designData || {};
    completeLevel(kingdom.id, level, verifiedScore, artifactToPersist);

    setCompletionData({
      score: verifiedScore,
      stars: result.stars,
      xpEarned: xpDelta,
      feedback: result.feedback,
      isExplore: false,
    });
  };

  // Find adjacent levels for navigation
  // Expanded lessons continue the sequence after the core levels.
  let prevLevel = kingdom.levels.find((l) => l.order === level.order - 1);
  let nextLevel = kingdom.levels.find((l) => l.order === level.order + 1);
  if (level.isExpanded) {
    const idx = expandedIds.indexOf(level.id);
    prevLevel = idx > 0 ? toExpandedLevel(expandedIds[idx - 1]) : kingdom.levels[kingdom.levels.length - 1];
    nextLevel = idx < expandedIds.length - 1 ? toExpandedLevel(expandedIds[idx + 1]) : null;
  } else if ((kingdom.id === 'cts' || kingdom.id === 'routing') && !nextLevel && expandedIds.length > 0 && level.order === coreLevelCount) {
    nextLevel = toExpandedLevel(expandedIds[0]);
  }
  const totalLessons = (kingdom.id === 'floorplanning' || kingdom.id === 'cts' || kingdom.id === 'routing')
    ? coreLevelCount + expandedIds.length
    : coreLevelCount;
  const nextKingdom = KINGDOMS.find((k) => k.order === kingdom.order + 1);

  // Show full completion overlay when completed
  if (completionData) {
    return (
      <div className="level-page">
        <div className="container" style={{ paddingTop: '4rem' }}>
          <div className="level-page__complete-banner">
            <span className="level-page__complete-emoji">{isExplore ? '🧭' : '🎉'}</span>
            <h2 className="level-page__complete-title">
              {isExplore ? 'Simulation Completed — Explore Mode' : 'Level Complete!'}
            </h2>
            <p className="level-page__complete-xp">
              {isExplore
                ? `Score: ${completionData.score}/${level.xpReward} · Practice Result — No XP Awarded (Normal Game progress unchanged)`
                : completionData.xpEarned > 0
                ? `+${completionData.xpEarned} XP Verified & Earned`
                : `Score Verified: ${completionData.score}/${level.xpReward} XP (Already Earned)`}
            </p>
            <StarDisplay stars={completionData.stars} />

            <p style={{ color: 'var(--color-text-muted)', maxWidth: 500, margin: '1rem auto' }}>
              {completionData.feedback}
            </p>

            <div className="level-page__complete-buttons">
              {nextLevel && (
                <Link
                  to={isExplore ? `/explore/kingdom/${kingdom.id}/level/${nextLevel.id}` : `/kingdom/${kingdom.id}/level/${nextLevel.id}`}
                  className="btn btn--primary btn--lg"
                  onClick={() => setCompletionData(null)}
                >
                  ▶ Next Level: {nextLevel.title}
                </Link>
              )}
              <Link
                to={isExplore ? `/explore/kingdom/${kingdom.id}` : `/kingdom/${kingdom.id}`}
                className="btn btn--secondary btn--lg"
              >
                🏰 Return to {kingdom.name}
              </Link>
              {isExplore && (
                <Link to="/explore" className="btn btn--ghost">
                  🧭 Full Explore Catalog
                </Link>
              )}
              {!isExplore && !nextLevel && nextKingdom && (
                <Link
                  to={`/kingdom/${nextKingdom.id}`}
                  className="btn btn--secondary btn--lg"
                  onClick={() => setCompletionData(null)}
                >
                  👑 Next Kingdom: {nextKingdom.name} →
                </Link>
              )}
              {!isExplore && !nextLevel && !nextKingdom && (
                <Link to="/world-map" className="btn btn--primary btn--lg">
                  🏆 View World Map Completion
                </Link>
              )}
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div
      className="level-page"
      style={{
        '--kingdom-gradient': kingdom.gradient,
        '--kingdom-color': kingdom.borderColor,
      }}
    >
      {/* Top Banner / Breadcrumb */}
      <div className="level-page__header">
        <div className="container level-page__header-inner">
          <Link
            to={isExplore ? `/explore/kingdom/${kingdom.id}` : `/kingdom/${kingdom.id}`}
            className="level-page__back"
          >
            ← Back to {kingdom.name}
          </Link>

          <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
            {/* Level badge */}
            <div className="level-page__badge">
              <span style={{ fontSize: '1.25rem' }}>{kingdom.emoji}</span>
              <span>
                {(kingdom.id === 'floorplanning' || kingdom.id === 'cts' || kingdom.id === 'routing')
                  ? `Lesson ${level.order} of ${totalLessons} · Module ${level.module || 1}`
                  : `Level ${level.order} of ${kingdom.levels.length}`}
              </span>
            </div>

            {/* Stars if completed in normal mode */}
            {!isExplore && alreadyCompleted && (
              <div className="level-page__stars">
                {[1, 2, 3].map((i) => (
                  <span
                    key={i}
                    className={`star ${i <= currentLevelStars ? 'star--filled' : ''}`}
                    style={{ fontSize: '1.5rem' }}
                  >★</span>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      <div className="container">
        {/* Explore Mode Notification Banner */}
        {isExplore && (
          <div
            style={{
              background: '#eff6ff',
              border: '1px solid #bfdbfe',
              color: '#1e40af',
              padding: '10px 14px',
              borderRadius: '8px',
              marginBottom: '1.5rem',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              flexWrap: 'wrap',
              gap: '0.6rem',
              fontSize: '0.86rem',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              <span style={{ fontSize: '1.2rem' }}>🧭</span>
              <div>
                <strong>Explore Mode Active:</strong> Free practice sandbox. Interactive simulations run ephemerally. Normal Game progress and XP are not modified.
              </div>
            </div>
            <Link to="/explore" className="btn btn--ghost btn--sm" style={{ color: '#1d4ed8' }}>
              Full Catalog ›
            </Link>
          </div>
        )}

        {!isExplore && alreadyCompleted && (
          <div className="level-page__feedback level-page__feedback--info" style={{ marginBottom: '1.5rem' }}>
            ✅ You have certified completion on this level ({currentLevelXP} XP, {currentLevelStars} Stars)! You can practice again to improve your score.
          </div>
        )}

        {/* ─── A. Level Title ───────────────────────────── */}
        <div className="level-page__title-card">
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', marginBottom: '0.45rem' }}>
            <span className="badge" style={{ background: '#f1f5f9', color: '#1e293b', fontWeight: 700 }}>
              {kingdom.name} · Level {level.order}
            </span>
            <span className="badge" style={{ background: '#eff6ff', color: '#2563eb', fontWeight: 700 }}>
              ⭐ {level.xpReward} XP Reward
            </span>
            {level.duration && (
              <span style={{ fontSize: '0.8rem', color: '#64748b' }}>
                ⏱️ {level.duration}
              </span>
            )}
          </div>
          <h1 className="level-page__heading">{level.title}</h1>
        </div>

        {/* ─── B. Concept Explanation (Integrated directly into level page) ───── */}
        <div className="card level-page__concept-card" style={{ marginBottom: '1.5rem' }}>
          <div className="level-page__explanation-body">
            <p className="level-page__explanation-summary">
              <FormattedText text={conceptExp?.summary || level.description} />
            </p>

            {conceptExp?.beginnerAnalogy && (
              <div
                className="level-page__analogy-box"
                style={{
                  background: 'linear-gradient(135deg, rgba(245, 158, 11, 0.1), rgba(217, 119, 6, 0.05))',
                  borderLeft: '4px solid #f59e0b',
                  padding: '0.75rem 1rem',
                  borderRadius: '0 8px 8px 0',
                  margin: '0.85rem 0',
                  fontSize: '0.88rem',
                  lineHeight: 1.55,
                  color: '#78350f',
                }}
              >
                <strong style={{ color: '#b45309', display: 'flex', alignItems: 'center', gap: '0.35rem', marginBottom: '0.25rem' }}>
                  <span>💡</span> Everyday Beginner Analogy:
                </strong>
                <div><FormattedText text={conceptExp.beginnerAnalogy} /></div>
                {conceptExp.beginnerTip && (
                  <div style={{ marginTop: '0.45rem', fontSize: '0.85rem', color: '#78350f', fontWeight: 400 }}>
                    <strong>✨ Beginner Tip:</strong> <FormattedText text={conceptExp.beginnerTip} />
                  </div>
                )}
              </div>
            )}

            {conceptExp?.keyConcepts && conceptExp.keyConcepts.length > 0 && (
              <div className="level-page__concepts-list-wrap">
                <strong style={{ color: '#0f172a', fontSize: '0.9rem', display: 'block', marginBottom: '0.45rem' }}>
                  🔑 Key Concepts to Understand:
                </strong>
                <ul className="level-page__concepts-list">
                  {conceptExp.keyConcepts.map((concept, i) => (
                    <li key={i}><FormattedText text={concept} /></li>
                  ))}
                </ul>
              </div>
            )}

            <div className="level-page__why-it-matters">
              <strong>🔍 Why This Matters in Digital Design:</strong>{' '}
              <FormattedText
                text={
                  conceptExp?.whyItMatters ||
                  (kingdom.id === 'rtl-understanding'
                    ? `RTL is the foundation of every chip. Mastering "${level.title}" gives you the fundamental mental models that every digital ASIC engineer uses daily — from writing synthesizable Verilog to achieving timing closure.`
                    : kingdom.id === 'synthesis'
                    ? `Synthesis converts human-readable RTL into real hardware gates. Understanding "${level.title}" teaches you how EDA tools optimize logic to meet timing, area, and power budgets.`
                    : kingdom.id === 'floorplanning'
                    ? `Floorplanning shapes the silicon die. The principles in "${level.title}" directly determine macro placement, power grid robustness, and routing feasibility.`
                    : `Understanding "${level.title}" in ${kingdom.name} is essential for creating high-performance, error-free silicon hardware.`)
                }
              />
            </div>
          </div>
        </div>

        {/* ─── C. Interactive Challenge (Primary Activity) ─────────────────── */}
        <div className="card level-page__activity-card">
          <div className="level-page__activity-header">
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
              <span className="level-page__activity-badge">⚔️ Interactive Challenge</span>
            </div>
            <span style={{ fontSize: '0.85rem', color: 'var(--color-text-muted)' }}>
              {isExplore
                ? `Explore Sandbox Exercise (${level.xpReward} XP nominal value)`
                : `Complete challenge to earn up to ${level.xpReward} XP`}
            </span>
          </div>

          <ActivityHost
            level={level}
            kingdom={kingdom}
            onVerify={handleActivityVerify}
            alreadyCompleted={alreadyCompleted}
          />
        </div>

        {/* Previous / Next Level Navigation Controls */}
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            marginTop: '1.5rem',
            paddingTop: '1.25rem',
            borderTop: '1px solid var(--color-border)',
            flexWrap: 'wrap',
            gap: '0.75rem',
          }}
        >
          {prevLevel ? (
            <Link
              to={isExplore ? `/explore/kingdom/${kingdom.id}/level/${prevLevel.id}` : `/kingdom/${kingdom.id}/level/${prevLevel.id}`}
              className="btn btn--secondary btn--sm"
            >
              ‹ Previous: {prevLevel.title}
            </Link>
          ) : (
            <Link
              to={isExplore ? `/explore/kingdom/${kingdom.id}` : `/kingdom/${kingdom.id}`}
              className="btn btn--ghost btn--sm"
            >
              ← {kingdom.name} Overview
            </Link>
          )}

          {nextLevel ? (
            <Link
              to={isExplore ? `/explore/kingdom/${kingdom.id}/level/${nextLevel.id}` : `/kingdom/${kingdom.id}/level/${nextLevel.id}`}
              className="btn btn--primary btn--sm"
            >
              Next: {nextLevel.title} ›
            </Link>
          ) : (
            <Link
              to={isExplore ? `/explore/kingdom/${kingdom.id}` : `/kingdom/${kingdom.id}`}
              className="btn btn--primary btn--sm"
            >
              🏰 Finish {kingdom.name} ›
            </Link>
          )}
        </div>
      </div>

      {/* ─── Floating Persistent Hint (Fixed at bottom-right corner while scrolling, level solving only) ─── */}
      <div
        className="level-page__floating-hint-anchor"
        style={{
          position: 'fixed',
          bottom: '24px',
          right: '24px',
          zIndex: 9999,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'flex-end',
          gap: '0.65rem',
          maxWidth: '360px',
        }}
      >
        {showHint && (
          <div
            className="card"
            style={{
              background: '#fffbeb',
              border: '2px solid #fde68a',
              borderRadius: '12px',
              padding: '1rem 1.15rem',
              boxShadow: '0 10px 25px -5px rgba(0, 0, 0, 0.25), 0 8px 10px -6px rgba(0, 0, 0, 0.1)',
              color: '#78350f',
              fontSize: '0.88rem',
              lineHeight: 1.55,
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.45rem' }}>
              <strong style={{ color: '#92400e', display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                💡 Level Hint: {level.title}
              </strong>
              <button
                type="button"
                onClick={() => setShowHint(false)}
                style={{
                  background: 'transparent',
                  border: 'none',
                  cursor: 'pointer',
                  fontSize: '0.95rem',
                  color: '#92400e',
                  fontWeight: 800,
                  padding: '0 4px',
                }}
                aria-label="Close Hint"
              >
                ✕
              </button>
            </div>
            {rtlLevelData?.hints && rtlLevelData.hints.length > 0 ? (
              <ul style={{ margin: 0, paddingLeft: '1.2rem', display: 'flex', flexDirection: 'column', gap: '0.35rem' }}>
                {rtlLevelData.hints.map((h, i) => (
                  <li key={i}>{h}</li>
                ))}
              </ul>
            ) : (
              <p style={{ margin: 0 }}>
                Focus on the fundamental principles of <em>"{level.title}"</em>. In {kingdom.name}, verify inputs, transitions, and logic states carefully before confirming your solution!
              </p>
            )}
          </div>
        )}

        <button
          type="button"
          onClick={() => setShowHint(!showHint)}
          style={{
            background: showHint ? '#d97706' : '#f59e0b',
            color: '#ffffff',
            border: '2px solid #b45309',
            borderRadius: '9999px',
            padding: '0.65rem 1.25rem',
            fontSize: '0.92rem',
            fontWeight: 800,
            boxShadow: '0 4px 16px rgba(0, 0, 0, 0.25)',
            display: 'flex',
            alignItems: 'center',
            gap: '0.5rem',
            cursor: 'pointer',
          }}
          title={showHint ? 'Hide Hint' : 'Click to reveal level hint'}
        >
          <span style={{ fontSize: '1.2rem' }}>💡</span>
          <span>{showHint ? 'Hide Hint' : 'Hint'}</span>
        </button>
      </div>
    </div>
  );
}
