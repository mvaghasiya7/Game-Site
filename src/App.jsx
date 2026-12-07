/**
 * App.jsx
 * ========
 * Root application component.
 * Defines all client-side routes using React Router v6.
 *
 * Core Route Architecture:
 * - / : Landing Page
 * - /dashboard : Player Dashboard
 * - /world-map : Main progression World Map (8 kingdoms)
 * - /kingdom/:kingdomId : Kingdom Page (Levels + Studio at end)
 * - /kingdom/:kingdomId/level/:levelId : Interactive Level Challenge
 * - /kingdom/:kingdomId/studio : Dedicated Kingdom Studio (CAD Workbench)
 */

import React from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import Navbar from './components/Navbar/Navbar.jsx';
import LandingPage from './pages/LandingPage/LandingPage.jsx';
import SignUpPage from './pages/AuthPages/SignUpPage.jsx';
import LoginPage from './pages/AuthPages/LoginPage.jsx';
import ProfilePage from './pages/AuthPages/ProfilePage.jsx';
import DashboardPage from './pages/DashboardPage/DashboardPage.jsx';
import WorldMapPage from './pages/WorldMapPage/WorldMapPage.jsx';
import KingdomPage from './pages/KingdomPage/KingdomPage.jsx';
import LevelPage from './pages/LevelPage/LevelPage.jsx';
import KingdomStudioPage from './pages/KingdomStudioPage/KingdomStudioPage.jsx';
import CTSStudioPage from './pages/CTSStudioPage/CTSStudioPage.jsx';
import RoutingStudioPage from './pages/RoutingStudioPage/RoutingStudioPage.jsx';
import GDSStudioPage from './pages/GDSStudioPage/GDSStudioPage.jsx';
import SanityChecksPage from './pages/SanityChecksPage/SanityChecksPage.jsx';
import ExplorePage from './pages/ExplorePage/ExplorePage.jsx';

export default function App() {
  return (
    <div className="app-shell">
      <Routes>
        {/* Landing page — no navbar */}
        <Route path="/" element={<LandingPage />} />

        {/* Main app routes — with persistent navbar */}
        <Route
          path="/*"
          element={
            <>
              <Navbar />
              <main className="page-content">
                <Routes>
                  {/* Authentication & Profile Routes */}
                  <Route path="/login" element={<LoginPage />} />
                  <Route path="/signup" element={<SignUpPage />} />
                  <Route path="/profile" element={<ProfilePage />} />

                  {/* Core Gamified Progression Routes */}
                  <Route path="/dashboard" element={<DashboardPage />} />
                  <Route path="/world-map" element={<WorldMapPage />} />
                  <Route path="/kingdom/:kingdomId" element={<KingdomPage />} />
                  <Route path="/kingdom/:kingdomId/level/:levelId" element={<LevelPage />} />
                  
                  {/* Dedicated CTS, Routing & GDS Interactive Workbenches */}
                  <Route path="/studio/cts" element={<CTSStudioPage />} />
                  <Route path="/cts-studio" element={<Navigate to="/studio/cts" replace />} />
                  <Route path="/studio/routing" element={<RoutingStudioPage />} />
                  <Route path="/routing-studio" element={<Navigate to="/studio/routing" replace />} />
                  <Route path="/studio/gds" element={<GDSStudioPage />} />
                  <Route path="/gds-studio" element={<Navigate to="/studio/gds" replace />} />

                  {/* Dedicated Kingdom Studios (positioned at the end of each Kingdom) */}
                  <Route path="/kingdom/:kingdomId/studio" element={<KingdomStudioPage />} />

                  {/* Backward-Compatibility Studio Aliases */}
                  <Route path="/studio/rtl" element={<Navigate to="/kingdom/rtl-understanding/studio" replace />} />
                  <Route path="/rtl-studio" element={<Navigate to="/kingdom/rtl-understanding/studio" replace />} />
                  <Route path="/studio/floorplanning" element={<Navigate to="/kingdom/floorplanning/studio" replace />} />
                  <Route path="/floorplan-studio" element={<Navigate to="/kingdom/floorplanning/studio" replace />} />
                  <Route path="/studio/sta" element={<Navigate to="/kingdom/placement/studio" replace />} />
                  <Route path="/sta-studio" element={<Navigate to="/kingdom/placement/studio" replace />} />

                  {/* Stage Sanity Checks Sign-Off Quests */}
                  <Route path="/sanity-checks" element={<SanityChecksPage />} />

                  {/* Maintainer / Sandbox Exploration Routes */}
                  <Route path="/explore" element={<ExplorePage />} />
                  <Route path="/explore/kingdom/:kingdomId" element={<KingdomPage isExploreMode={true} />} />
                  <Route path="/explore/kingdom/:kingdomId/level/:levelId" element={<LevelPage isExploreMode={true} />} />
                  <Route path="/explore/kingdom/:kingdomId/studio" element={<KingdomStudioPage />} />
                  <Route path="/explore/studio/cts" element={<CTSStudioPage isExploreMode={true} />} />
                  <Route path="/explore/studio/routing" element={<RoutingStudioPage isExploreMode={true} />} />
                  <Route path="/explore/studio/gds" element={<GDSStudioPage isExploreMode={true} />} />
                  <Route path="/explore/studio/rtl" element={<Navigate to="/kingdom/rtl-understanding/studio" replace />} />
                  <Route path="/explore/studio/sta" element={<Navigate to="/kingdom/placement/studio" replace />} />
                  <Route path="/explore/studio/floorplanning" element={<Navigate to="/kingdom/floorplanning/studio" replace />} />

                  {/* Catch-all fallback */}
                  <Route path="*" element={<Navigate to="/world-map" replace />} />
                </Routes>
              </main>
            </>
          }
        />
      </Routes>
    </div>
  );
}
