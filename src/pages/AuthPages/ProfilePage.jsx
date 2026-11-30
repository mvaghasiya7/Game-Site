/**
 * ProfilePage.jsx
 * ===============
 * User Profile view displaying authenticated player account identity,
 * player level, XP, kingdom progression, completed levels, achievements,
 * avatar editing, and session logout.
 */

import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext.jsx';
import { usePlayer } from '../../context/PlayerContext.jsx';
import XPBar from '../../components/XPBar/XPBar.jsx';
import {
  computePlayerLevel,
  computeOverallProgress,
  countKingdomsUnlocked,
  countLevelsCompleted,
  getKingdomStatus,
  getKingdomXP,
} from '../../logic/progressionEngine.js';
import { KINGDOMS } from '../../data/kingdomsData.js';
import { ACHIEVEMENTS } from '../../data/playerDefaults.js';
import './AuthPages.css';

const AVATAR_OPTIONS = ['🚀', '🧙‍♂️', '🤖', '⚡', '👑', '🛠️', '🎮', '🌟', '🔬', '💡'];

export default function ProfilePage() {
  const navigate = useNavigate();
  const { currentUser, logout, updateProfile } = useAuth();
  const { player, setPlayerName } = usePlayer();

  const [isEditing, setIsEditing] = useState(false);
  const [editUsername, setEditUsername] = useState(currentUser?.username || player.name);
  const [editAvatar, setEditAvatar] = useState(currentUser?.avatarEmoji || player.avatarEmoji || '🚀');
  const [editMsg, setEditMsg] = useState('');

  // If not authenticated, prompt to login or register
  if (!currentUser) {
    return (
      <div className="auth-page">
        <div className="auth-card" style={{ textAlign: 'center' }}>
          <span style={{ fontSize: '3.5rem' }}>🔒</span>
          <h2 className="auth-card__title">Guest Session</h2>
          <p className="auth-card__subtitle" style={{ maxWidth: 420, margin: '0.5rem auto 1.5rem' }}>
            You are currently playing as a Guest. Create an account or log in to secure your personalized progress, level completions, and achievements.
          </p>
          <div style={{ display: 'flex', gap: '0.75rem', justifyContent: 'center', flexWrap: 'wrap' }}>
            <Link to="/login" className="btn btn--secondary">
              Log In
            </Link>
            <Link to="/signup" className="btn btn--primary">
              Create Account
            </Link>
          </div>
          <div style={{ marginTop: '1.5rem' }}>
            <Link to="/world-map" className="auth-link--muted">
              ← Return to World Map
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const playerLevel = computePlayerLevel(player.totalXP);
  const overallProgress = computeOverallProgress(player);
  const kingdomsUnlocked = countKingdomsUnlocked(player);
  const levelsCompleted = countLevelsCompleted(player);
  const totalLevels = KINGDOMS.reduce((sum, k) => sum + k.levels.length, 0);

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const handleSaveProfile = (e) => {
    e.preventDefault();
    setEditMsg('');
    try {
      const updated = updateProfile({
        username: editUsername,
        avatarEmoji: editAvatar,
      });
      if (updated) {
        setPlayerName(updated.username);
        setEditMsg('✓ Profile updated successfully!');
        setTimeout(() => {
          setIsEditing(false);
          setEditMsg('');
        }, 1200);
      }
    } catch (err) {
      setEditMsg(`⚠️ ${err.message}`);
    }
  };

  return (
    <div className="profile-page">
      <div className="container">
        {/* Profile Hero Card */}
        <div className="profile-hero">
          <div className="profile-hero__left">
            <div className="profile-avatar-circle">
              <span className="profile-avatar-emoji">{currentUser.avatarEmoji || player.avatarEmoji || '🚀'}</span>
            </div>
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
                <h1 className="profile-username">{currentUser.username}</h1>
                <span className="profile-level-badge">Level {playerLevel}</span>
              </div>
              <p className="profile-email">
                📧 {currentUser.email} · Member since {new Date(currentUser.createdAt || player.createdAt).toLocaleDateString()}
              </p>
            </div>
          </div>

          <div className="profile-hero__actions">
            <button
              type="button"
              className="btn btn--secondary btn--sm"
              onClick={() => setIsEditing(!isEditing)}
            >
              {isEditing ? 'Cancel Edit' : '✏️ Edit Profile'}
            </button>
            <button
              type="button"
              className="btn btn--ghost btn--sm profile-logout-btn"
              onClick={handleLogout}
            >
              🚪 Log Out
            </button>
          </div>
        </div>

        {/* Edit Profile Drawer */}
        {isEditing && (
          <div className="profile-edit-drawer">
            <h3>✏️ Edit Account Profile</h3>
            {editMsg && (
              <div style={{ fontSize: '0.86rem', color: editMsg.startsWith('✓') ? '#10b981' : '#ef4444', marginBottom: '0.75rem' }}>
                {editMsg}
              </div>
            )}
            <form onSubmit={handleSaveProfile} className="auth-form">
              <div className="auth-field">
                <label className="auth-label">Choose Avatar</label>
                <div className="auth-avatar-grid">
                  {AVATAR_OPTIONS.map((emoji) => (
                    <button
                      key={emoji}
                      type="button"
                      className={`auth-avatar-btn ${editAvatar === emoji ? 'auth-avatar-btn--selected' : ''}`}
                      onClick={() => setEditAvatar(emoji)}
                    >
                      {emoji}
                    </button>
                  ))}
                </div>
              </div>

              <div className="auth-field">
                <label className="auth-label">Username</label>
                <input
                  type="text"
                  className="auth-input"
                  value={editUsername}
                  onChange={(e) => setEditUsername(e.target.value)}
                  required
                />
              </div>

              <div style={{ display: 'flex', gap: '0.75rem' }}>
                <button type="submit" className="btn btn--primary btn--sm">
                  Save Changes
                </button>
                <button
                  type="button"
                  className="btn btn--secondary btn--sm"
                  onClick={() => setIsEditing(false)}
                >
                  Cancel
                </button>
              </div>
            </form>
          </div>
        )}

        {/* XP Progress Bar */}
        <div style={{ margin: '1.5rem 0' }}>
          <XPBar />
        </div>

        {/* Stats Grid */}
        <div className="profile-stats-grid">
          <div className="profile-stat-card">
            <span className="profile-stat-emoji">⭐</span>
            <div className="profile-stat-val">{player.totalXP}</div>
            <div className="profile-stat-lbl">Total Verified XP</div>
          </div>
          <div className="profile-stat-card">
            <span className="profile-stat-emoji">🎖️</span>
            <div className="profile-stat-val">{playerLevel}</div>
            <div className="profile-stat-lbl">Player Level</div>
          </div>
          <div className="profile-stat-card">
            <span className="profile-stat-emoji">🏰</span>
            <div className="profile-stat-val">{kingdomsUnlocked} / 8</div>
            <div className="profile-stat-lbl">Kingdoms Unlocked</div>
          </div>
          <div className="profile-stat-card">
            <span className="profile-stat-emoji">✅</span>
            <div className="profile-stat-val">{levelsCompleted} / {totalLevels}</div>
            <div className="profile-stat-lbl">Levels Completed ({overallProgress}%)</div>
          </div>
        </div>

        {/* Kingdom Progress Section */}
        <div className="profile-section">
          <h2 className="profile-section-title">🏰 Kingdom Journey &amp; Progress</h2>
          <div className="profile-kingdoms-list">
            {KINGDOMS.map((k) => {
              const status = getKingdomStatus(player, k.id);
              const kXP = getKingdomXP(player, k.id);
              const doneLevels = k.levels.filter((l) => player.levelProgress?.[l.id]?.completed).length;

              return (
                <div key={k.id} className="profile-kingdom-card">
                  <div className="profile-kingdom-card__header">
                    <span style={{ fontSize: '1.5rem' }}>{k.emoji}</span>
                    <div style={{ flex: 1 }}>
                      <strong>{k.name}</strong>
                      <div style={{ fontSize: '0.78rem', color: '#94a3b8' }}>{k.subtitle}</div>
                    </div>
                    <span className={`badge badge--${status}`}>
                      {status === 'completed' ? '✓ Certified' : status === 'available' ? '▶ In Progress' : '🔒 Locked'}
                    </span>
                  </div>

                  <div className="profile-kingdom-card__meta">
                    <span>{doneLevels} / {k.levels.length} Levels Done</span>
                    <span>⭐ {kXP} XP</span>
                  </div>

                  <div className="progress-bar" style={{ height: '6px', marginTop: '0.4rem' }}>
                    <div
                      className={`progress-bar__fill ${status === 'completed' ? 'progress-bar__fill--green' : ''}`}
                      style={{ width: `${k.levels.length > 0 ? (doneLevels / k.levels.length) * 100 : 0}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Achievements Section */}
        <div className="profile-section">
          <h2 className="profile-section-title">
            🏆 Achievements ({player.achievements.length} / {ACHIEVEMENTS.length})
          </h2>
          <div className="profile-achievements-grid">
            {ACHIEVEMENTS.map((ach) => {
              const unlocked = player.achievements.includes(ach.id);
              return (
                <div
                  key={ach.id}
                  className={`profile-achievement-card ${unlocked ? 'profile-achievement-card--unlocked' : 'profile-achievement-card--locked'}`}
                >
                  <span className="profile-achievement-icon">{ach.icon}</span>
                  <div>
                    <strong style={{ display: 'block', fontSize: '0.9rem', color: unlocked ? '#f8fafc' : '#64748b' }}>
                      {ach.title}
                    </strong>
                    <p style={{ fontSize: '0.78rem', color: unlocked ? '#cbd5e1' : '#475569', margin: '0.2rem 0 0' }}>
                      {ach.description}
                    </p>
                  </div>
                  {unlocked && (
                    <span className="profile-ach-badge">✓ Unlocked</span>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
