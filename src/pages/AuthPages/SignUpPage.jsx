/**
 * SignUpPage.jsx
 * ==============
 * User registration page with comprehensive client validation,
 * avatar selection, clear error handling, and visual game styling.
 */

import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext.jsx';
import { usePlayer } from '../../context/PlayerContext.jsx';
import './AuthPages.css';

const AVATARS = ['🚀', '🧙‍♂️', '🤖', '⚡', '👑', '🛠️', '🎮', '🌟'];

export default function SignUpPage() {
  const navigate = useNavigate();
  const { signup } = useAuth();
  const { setPlayerName } = usePlayer();

  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [avatarEmoji, setAvatarEmoji] = useState('🚀');

  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    // Form validations
    if (!username.trim()) {
      setError('Username is required.');
      return;
    }
    if (username.trim().length < 3) {
      setError('Username must be at least 3 characters long.');
      return;
    }
    if (!email.trim()) {
      setError('Email address is required.');
      return;
    }
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email.trim())) {
      setError('Please enter a valid email address (e.g. user@domain.com).');
      return;
    }
    if (!password) {
      setError('Password is required.');
      return;
    }
    if (password.length < 6) {
      setError('Password must be at least 6 characters long.');
      return;
    }
    if (!/[a-zA-Z]/.test(password) || !/[0-9]/.test(password)) {
      setError('Password must contain at least one letter and one number.');
      return;
    }
    if (password !== confirmPassword) {
      setError('Passwords do not match. Please re-enter your password.');
      return;
    }

    try {
      setSubmitting(true);
      await signup({
        username: username.trim(),
        email: email.trim(),
        password,
        avatarEmoji,
      });
      setPlayerName(username.trim());
      navigate('/world-map');
    } catch (err) {
      setError(err.message || 'Failed to create account. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="auth-page">
      <div className="auth-card">
        <div className="auth-card__header">
          <Link to="/" className="auth-card__logo">
            <span style={{ fontSize: '2rem' }}>🎮</span>
            <span>PD <span className="text-gradient">Playground</span></span>
          </Link>
          <h1 className="auth-card__title">Create Your Account</h1>
          <p className="auth-card__subtitle">
            Save your progress, earn verified XP, and master ASIC design across all 8 kingdoms!
          </p>
        </div>

        {error && (
          <div className="auth-alert auth-alert--error" role="alert">
            <span className="auth-alert__icon">⚠️</span>
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="auth-form" noValidate>
          {/* Avatar selector */}
          <div className="auth-field">
            <label className="auth-label">Choose Your Avatar</label>
            <div className="auth-avatar-grid">
              {AVATARS.map((emoji) => (
                <button
                  key={emoji}
                  type="button"
                  className={`auth-avatar-btn ${avatarEmoji === emoji ? 'auth-avatar-btn--selected' : ''}`}
                  onClick={() => setAvatarEmoji(emoji)}
                >
                  {emoji}
                </button>
              ))}
            </div>
          </div>

          {/* Username */}
          <div className="auth-field">
            <label className="auth-label" htmlFor="signup-username">Username</label>
            <input
              id="signup-username"
              type="text"
              className="auth-input"
              placeholder="e.g. SiliconArchitect"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              autoComplete="username"
              required
            />
          </div>

          {/* Email */}
          <div className="auth-field">
            <label className="auth-label" htmlFor="signup-email">Email Address</label>
            <input
              id="signup-email"
              type="email"
              className="auth-input"
              placeholder="name@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              autoComplete="email"
              required
            />
          </div>

          {/* Password */}
          <div className="auth-field">
            <label className="auth-label" htmlFor="signup-password">
              Password <span className="auth-hint">(min 6 chars, letters &amp; numbers)</span>
            </label>
            <input
              id="signup-password"
              type="password"
              className="auth-input"
              placeholder="••••••••"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete="new-password"
              required
            />
          </div>

          {/* Confirm Password */}
          <div className="auth-field">
            <label className="auth-label" htmlFor="signup-confirm-password">Confirm Password</label>
            <input
              id="signup-confirm-password"
              type="password"
              className="auth-input"
              placeholder="••••••••"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              autoComplete="new-password"
              required
            />
          </div>

          {/* Submit */}
          <button
            type="submit"
            className="btn btn--primary auth-submit-btn"
            disabled={submitting}
          >
            {submitting ? 'Creating Account...' : '🚀 Create Account & Start Learning'}
          </button>
        </form>

        <div className="auth-card__footer">
          <p>
            Already have an account?{' '}
            <Link to="/login" className="auth-link">
              Log in here
            </Link>
          </p>
          <div className="auth-divider">
            <span>or</span>
          </div>
          <p>
            <Link to="/world-map" className="auth-link--muted">
              Continue as Guest (Explore without an account)
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
