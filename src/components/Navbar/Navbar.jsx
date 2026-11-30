/**
 * Navbar.jsx
 * ===========
 * Persistent top navigation bar shown on all pages except the landing page.
 * Keeps the clean, focused navigation: Dashboard, World Map, and XP Display.
 */

import React, { useState } from 'react';
import { NavLink, Link, useNavigate } from 'react-router-dom';
import { usePlayer } from '../../context/PlayerContext.jsx';
import { useAuth } from '../../context/AuthContext.jsx';
import './Navbar.css';

export default function Navbar() {
  const navigate = useNavigate();
  const { player } = usePlayer();
  const { currentUser, logout } = useAuth();
  const [menuOpen, setMenuOpen] = useState(false);

  const navLinks = [
    { to: '/dashboard', label: 'Dashboard', emoji: '📊' },
    { to: '/world-map', label: 'World Map', emoji: '🗺️' },
  ];

  if (currentUser) {
    navLinks.push({ to: '/profile', label: 'Profile', emoji: '👤' });
  }

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  return (
    <nav className="navbar">
      <div className="container navbar__inner">
        {/* Logo */}
        <Link to="/world-map" className="navbar__logo">
          <span className="navbar__logo-emoji">🎮</span>
          <span>PD <span className="navbar__logo-text">Playground</span></span>
        </Link>

        {/* Desktop Nav */}
        <div className={`navbar__nav ${menuOpen ? 'navbar__nav--open' : ''}`}>
          {navLinks.map((link) => (
            <NavLink
              key={link.to}
              to={link.to}
              className={({ isActive }) =>
                `navbar__link ${isActive ? 'navbar__link--active' : ''}`
              }
              onClick={() => setMenuOpen(false)}
            >
              <span>{link.emoji}</span>
              {link.label}
            </NavLink>
          ))}
        </div>

        {/* Right Section: XP display + User Auth Badge + hamburger */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
          <div className="navbar__xp" title="Player Total XP">
            ⭐ {player.totalXP} XP
          </div>

          {currentUser ? (
            <div className="navbar__user-pill">
              <Link to="/profile" className="navbar__user-link" title="View Account Profile">
                <span className="navbar__user-emoji">{currentUser.avatarEmoji || player.avatarEmoji || '🚀'}</span>
                <span className="navbar__user-name">{currentUser.username}</span>
              </Link>
              <button
                type="button"
                className="navbar__logout-btn"
                onClick={handleLogout}
                title="Log out of account"
              >
                🚪
              </button>
            </div>
          ) : (
            <div className="navbar__auth-links">
              <Link to="/login" className="btn btn--secondary btn--sm">
                Log In
              </Link>
              <Link to="/signup" className="btn btn--primary btn--sm">
                Sign Up
              </Link>
            </div>
          )}

          <button
            className="navbar__hamburger"
            onClick={() => setMenuOpen(!menuOpen)}
            aria-label="Toggle menu"
          >
            {menuOpen ? '✕' : '☰'}
          </button>
        </div>
      </div>
    </nav>
  );
}
