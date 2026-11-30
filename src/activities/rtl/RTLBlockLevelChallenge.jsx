/**
 * RTLBlockLevelChallenge.jsx
 * ==========================
 * Reusable activity component for all 14 Block Programming levels
 * in the RTL Understanding Kingdom.
 */

import React, { useState } from 'react';
import RTLBlockWorkspace from '../../components/RTLBlockWorkspace/RTLBlockWorkspace.jsx';
import { getRTLBlockLevelData } from './rtlBlockLevelsData.js';

export default function RTLBlockLevelChallenge({
  level,
  kingdom,
  onVerify,
  alreadyCompleted = false,
}) {
  const challenge = getRTLBlockLevelData(level?.id || 'rtl-1');
  const [completedState, setCompletedState] = useState(alreadyCompleted);

  const handleVerifyResult = (res) => {
    if (res?.passed) {
      setCompletedState(true);
      if (onVerify) {
        onVerify({
          passed: true,
          score: res.score || challenge.xpReward,
          stars: res.stars || 3,
          feedback: res.feedback,
          designData: res.designData,
        });
      }
    }
  };

  return (
    <div className="rtl-block-challenge" style={{ width: '100%' }}>
      {/* Challenge Goal & Instructions Banner */}
      <div
        style={{
          background: '#1e293b',
          border: '1px solid #334155',
          borderRadius: '10px',
          padding: '1rem 1.25rem',
          marginBottom: '1.25rem',
          color: '#f8fafc',
          display: 'flex',
          flexDirection: 'column',
          gap: '0.45rem',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.5rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <span style={{ fontSize: '1.3rem' }}>🎯</span>
            <strong style={{ fontSize: '1rem', color: '#38bdf8' }}>Challenge Objective:</strong>
          </div>
          <span style={{ fontSize: '0.82rem', color: '#94a3b8', background: '#0f172a', padding: '0.2rem 0.55rem', borderRadius: '4px' }}>
            ⭐ Reward: {challenge.xpReward} XP
          </span>
        </div>
        <p style={{ margin: 0, fontSize: '0.92rem', lineHeight: 1.55, color: '#e2e8f0' }}>
          {challenge.challengeInstructions}
        </p>
      </div>

      {/* Interactive Circuit Workspace */}
      <RTLBlockWorkspace
        challenge={challenge}
        onVerifyResult={handleVerifyResult}
        alreadyCompleted={completedState}
      />
    </div>
  );
}
