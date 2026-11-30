/**
 * LandingPage.jsx
 * ================
 * Welcome / entry point of PD Playground.
 * Original colorful, adventure-style educational gaming landing page.
 * Shows the platform introduction, 8-kingdom ASIC flow, and Start Learning CTA.
 * On first visit, prompts for player name.
 */

import React, { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { usePlayer } from '../../context/PlayerContext.jsx';
import { useAuth } from '../../context/AuthContext.jsx';
import './LandingPage.css';

// Decorative star positions (static so they don't re-randomize)
const STARS = Array.from({ length: 60 }, (_, i) => ({
  id: i,
  left: `${(i * 17 + 3) % 100}%`,
  top: `${(i * 23 + 7) % 100}%`,
  size: (i % 3) + 1,
  delay: `${(i * 0.37) % 3}s`,
}));

const FLOW_ITEMS = [
  { emoji: '🧩', label: 'RTL' },
  { emoji: '🏭', label: 'Synthesis' },
  { emoji: '🗺️', label: 'Floorplan' },
  { emoji: '📌', label: 'Placement' },
  { emoji: '🕐', label: 'CTS' },
  { emoji: '🔗', label: 'Routing' },
  { emoji: '🧱', label: 'Filler' },
  { emoji: '💾', label: 'GDS' },
];

const FEATURES = [
  {
    emoji: '🗺️',
    title: 'Epic World Map',
    desc: 'Navigate through all 8 ASIC kingdoms on an interactive adventure journey map.',
  },
  {
    emoji: '🏆',
    title: 'Level Progression',
    desc: 'Unlock levels and kingdoms by earning XP and mastering hands-on challenges.',
  },
  {
    emoji: '⭐',
    title: 'Stars & Achievements',
    desc: 'Earn up to 3 stars per level, pass sign-off sanity checks, and unlock achievement badges.',
  },
  {
    emoji: '💾',
    title: 'Progress Saved',
    desc: 'Your journey is saved automatically in your browser — pick up right where you left off.',
  },
  {
    emoji: '🛠️',
    title: 'Integrated EDA Studios',
    desc: 'Includes deep CAD companion environments: RTL Logic Studio, Floorplanning CAD 3.0, and STA Lab.',
  },
];

export default function LandingPage() {
  const navigate = useNavigate();
  const { player, setPlayerName } = usePlayer();
  const { currentUser } = useAuth();
  const [showModal, setShowModal] = useState(false);
  const [nameInput, setNameInput] = useState('');

  const handleStartLearning = () => {
    // If player hasn't set a personalized name, prompt them
    if (player.name === 'Student Explorer') {
      setShowModal(true);
    } else {
      navigate('/world-map');
    }
  };

  const handleGuestMode = () => {
    navigate('/world-map');
  };

  const handleNameSubmit = (e) => {
    e.preventDefault();
    const trimmed = nameInput.trim();
    if (trimmed) setPlayerName(trimmed);
    setShowModal(false);
    navigate('/world-map');
  };

  const handleSkipName = () => {
    setShowModal(false);
    navigate('/world-map');
  };

  return (
    <div className="landing">
      {/* Background ambient glow */}
      <div className="landing__bg" />

      {/* Twinkling stars */}
      <div className="landing__stars">
        {STARS.map((s) => (
          <div
            key={s.id}
            className="landing__star"
            style={{
              left: s.left,
              top: s.top,
              width: `${s.size}px`,
              height: `${s.size}px`,
              animationDelay: s.delay,
              animationDuration: `${2 + (s.id % 3)}s`,
            }}
          />
        ))}
      </div>

      {/* Top Header with Auth navigation */}
      <header className="landing__top-header">
        <div className="container landing__top-header-inner">
          <div className="landing__brand">
            <span>🎮</span> <strong>PD Playground</strong>
          </div>
          <div className="landing__auth-actions">
            {currentUser ? (
              <Link to="/profile" className="btn btn--secondary btn--sm">
                <span>{currentUser.avatarEmoji || '🚀'}</span> {currentUser.username}
              </Link>
            ) : (
              <>
                <Link to="/login" className="btn btn--secondary btn--sm">
                  Log In
                </Link>
                <Link to="/signup" className="btn btn--primary btn--sm">
                  Create Account
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      {/* Hero */}
      <section className="landing__hero">
        <div className="landing__badge">
          🎓 Gamified ASIC Design Learning Adventure
        </div>

        <span className="landing__logo-emoji">🎮</span>

        <h1 className="landing__title">
          PD <span className="landing__title-highlight">Playground</span>
        </h1>

        <p className="landing__tagline">
          Master ASIC Digital &amp; Physical Design through an epic gamified
          learning adventure. Level up from RTL all the way to Tape-Out!
        </p>

        {/* ASIC 8-Stage Flow preview */}
        <div className="landing__flow">
          {FLOW_ITEMS.map((item, i) => (
            <React.Fragment key={item.label}>
              <div className="landing__flow-item">
                {item.emoji} {item.label}
              </div>
              {i < FLOW_ITEMS.length - 1 && (
                <span className="landing__flow-arrow">→</span>
              )}
            </React.Fragment>
          ))}
        </div>

        {/* CTA buttons */}
        <div className="landing__cta">
          <button className="btn btn--primary btn--lg" onClick={handleStartLearning}>
            🚀 Start Learning
          </button>
          <button className="btn btn--secondary btn--lg" onClick={handleGuestMode}>
            👤 Continue as Guest
          </button>
          <Link to="/explore" className="btn btn--ghost btn--lg">
            🧭 Explore Sandbox
          </Link>
        </div>

        <p className="landing__cta-sub">
          No account required · Progress saved automatically in your browser
        </p>
      </section>

      {/* Feature highlights */}
      <div className="landing__features">
        {FEATURES.map((f) => (
          <div key={f.title} className="landing__feature-card">
            <span className="landing__feature-emoji">{f.emoji}</span>
            <h3 className="landing__feature-title">{f.title}</h3>
            <p className="landing__feature-desc">{f.desc}</p>
          </div>
        ))}
      </div>

      {/* Name modal */}
      {showModal && (
        <div className="landing__modal-overlay" onClick={handleSkipName}>
          <div className="landing__modal" onClick={(e) => e.stopPropagation()}>
            <span style={{ fontSize: '3rem' }}>🧑‍💻</span>
            <h2>What's your name?</h2>
            <p>Personalise your learning adventure — or skip to jump right in.</p>
            <form onSubmit={handleNameSubmit}>
              <input
                className="landing__input"
                type="text"
                placeholder="Enter your name..."
                value={nameInput}
                onChange={(e) => setNameInput(e.target.value)}
                maxLength={30}
                autoFocus
              />
              <div className="landing__modal-buttons">
                <button type="submit" className="btn btn--primary">
                  Let's Go! 🚀
                </button>
                <button type="button" className="btn btn--ghost" onClick={handleSkipName}>
                  Skip
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
