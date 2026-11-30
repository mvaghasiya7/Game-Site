/**
 * LoginPage.jsx
 * =============
 * User login page with credentials validation, forgot password modal,
 * clear feedback, and session hydration.
 */

import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext.jsx';
import { usePlayer } from '../../context/PlayerContext.jsx';
import './AuthPages.css';

export default function LoginPage() {
  const navigate = useNavigate();
  const { login, resetPassword } = useAuth();
  const { setPlayerName } = usePlayer();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // Forgot password modal state
  const [showForgotModal, setShowForgotModal] = useState(false);
  const [resetEmail, setResetEmail] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [resetError, setResetError] = useState('');
  const [resetSuccess, setResetSuccess] = useState('');

  const handleLogin = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');

    if (!email.trim()) {
      setError('Please enter your email address.');
      return;
    }
    if (!password) {
      setError('Please enter your password.');
      return;
    }

    try {
      setSubmitting(true);
      const user = await login({ email: email.trim(), password });
      if (user?.username) {
        setPlayerName(user.username);
      }
      navigate('/world-map');
    } catch (err) {
      setError(err.message || 'Login failed. Please check your credentials.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleResetPassword = async (e) => {
    e.preventDefault();
    setResetError('');
    setResetSuccess('');

    if (!resetEmail.trim()) {
      setResetError('Please enter your account email.');
      return;
    }
    if (!newPassword || newPassword.length < 6) {
      setResetError('New password must be at least 6 characters long.');
      return;
    }

    try {
      await resetPassword({ email: resetEmail.trim(), newPassword });
      setResetSuccess('Password reset successfully! You can now log in with your new password.');
      setTimeout(() => {
        setShowForgotModal(false);
        setResetSuccess('');
        setEmail(resetEmail);
      }, 1500);
    } catch (err) {
      setResetError(err.message || 'Password reset failed.');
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
          <h1 className="auth-card__title">Welcome Back</h1>
          <p className="auth-card__subtitle">
            Log in to access your personal progress, achievements, and ASIC kingdoms.
          </p>
        </div>

        {error && (
          <div className="auth-alert auth-alert--error" role="alert">
            <span className="auth-alert__icon">⚠️</span>
            <span>{error}</span>
          </div>
        )}

        {success && (
          <div className="auth-alert auth-alert--success" role="alert">
            <span className="auth-alert__icon">✓</span>
            <span>{success}</span>
          </div>
        )}

        <form onSubmit={handleLogin} className="auth-form" noValidate>
          {/* Email */}
          <div className="auth-field">
            <label className="auth-label" htmlFor="login-email">Email Address</label>
            <input
              id="login-email"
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
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <label className="auth-label" htmlFor="login-password">Password</label>
              <button
                type="button"
                className="auth-forgot-link"
                onClick={() => {
                  setResetEmail(email);
                  setResetError('');
                  setResetSuccess('');
                  setShowForgotModal(true);
                }}
              >
                Forgot Password?
              </button>
            </div>
            <input
              id="login-password"
              type="password"
              className="auth-input"
              placeholder="••••••••"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete="current-password"
              required
            />
          </div>

          {/* Submit */}
          <button
            type="submit"
            className="btn btn--primary auth-submit-btn"
            disabled={submitting}
          >
            {submitting ? 'Logging In...' : '🔑 Log In to Account'}
          </button>
        </form>

        <div className="auth-card__footer">
          <p>
            Don't have an account yet?{' '}
            <Link to="/signup" className="auth-link">
              Create an account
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

      {/* Forgot Password Modal */}
      {showForgotModal && (
        <div className="auth-modal-overlay" onClick={() => setShowForgotModal(false)}>
          <div className="auth-modal" onClick={(e) => e.stopPropagation()}>
            <div className="auth-modal__header">
              <h3>🔒 Reset Your Password</h3>
              <button
                type="button"
                className="auth-modal__close"
                onClick={() => setShowForgotModal(false)}
              >
                ✕
              </button>
            </div>

            {resetError && (
              <div className="auth-alert auth-alert--error" style={{ margin: '0.75rem 0' }}>
                <span>⚠️ {resetError}</span>
              </div>
            )}

            {resetSuccess && (
              <div className="auth-alert auth-alert--success" style={{ margin: '0.75rem 0' }}>
                <span>✓ {resetSuccess}</span>
              </div>
            )}

            <form onSubmit={handleResetPassword} className="auth-form" style={{ marginTop: '0.75rem' }}>
              <div className="auth-field">
                <label className="auth-label">Account Email</label>
                <input
                  type="email"
                  className="auth-input"
                  placeholder="name@example.com"
                  value={resetEmail}
                  onChange={(e) => setResetEmail(e.target.value)}
                  required
                />
              </div>

              <div className="auth-field">
                <label className="auth-label">New Password (min 6 chars)</label>
                <input
                  type="password"
                  className="auth-input"
                  placeholder="••••••••"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  required
                />
              </div>

              <div style={{ display: 'flex', gap: '0.75rem', marginTop: '1rem' }}>
                <button
                  type="button"
                  className="btn btn--secondary btn--sm"
                  style={{ flex: 1 }}
                  onClick={() => setShowForgotModal(false)}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="btn btn--primary btn--sm"
                  style={{ flex: 1 }}
                >
                  Save New Password
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
