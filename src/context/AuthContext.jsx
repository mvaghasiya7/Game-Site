/**
 * AuthContext.jsx
 * ===============
 * React Context provider for user authentication, registration, session management,
 * and profile state across the application.
 */

import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import {
  getCurrentUser,
  registerUser,
  loginUser,
  logoutUser,
  resetPassword as resetUserPassword,
  updateUserProfile,
} from '../services/authService.js';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [currentUser, setCurrentUser] = useState(null);
  const [authLoading, setAuthLoading] = useState(true);

  // Check active session on mount
  useEffect(() => {
    try {
      const activeUser = getCurrentUser();
      if (activeUser) {
        setCurrentUser(activeUser);
      }
    } catch (e) {
      console.error('Error hydrating active user session:', e);
    } finally {
      setAuthLoading(false);
    }
  }, []);

  const signup = useCallback(async ({ username, email, password, avatarEmoji }) => {
    const { user } = await registerUser({ username, email, password, avatarEmoji });
    setCurrentUser(user);
    return user;
  }, []);

  const login = useCallback(async ({ email, password }) => {
    const { user } = await loginUser({ email, password });
    setCurrentUser(user);
    return user;
  }, []);

  const logout = useCallback(() => {
    logoutUser();
    setCurrentUser(null);
  }, []);

  const resetPassword = useCallback(async ({ email, newPassword }) => {
    return await resetUserPassword({ email, newPassword });
  }, []);

  const updateProfile = useCallback((updates) => {
    if (!currentUser) return null;
    const updated = updateUserProfile(currentUser.id, updates);
    if (updated) {
      setCurrentUser(updated);
    }
    return updated;
  }, [currentUser]);

  return (
    <AuthContext.Provider
      value={{
        currentUser,
        isAuthenticated: Boolean(currentUser),
        authLoading,
        signup,
        login,
        logout,
        resetPassword,
        updateProfile,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return ctx;
}
