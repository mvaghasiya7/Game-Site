/**
 * KingdomStudioCard.jsx
 * =====================
 * Reusable card rendered at the end of every Kingdom Page after its regular levels.
 * Represents that kingdom's dedicated hands-on Studio / Trial CAD Experience.
 */

import React from 'react';
import { Link } from 'react-router-dom';
import { usePlayer } from '../../context/PlayerContext.jsx';
import { getStudioForKingdom } from '../../data/studiosData.js';
import { isStudioUnlocked } from '../../logic/progressionEngine.js';
import './KingdomStudioCard.css';

export default function KingdomStudioCard({ kingdom }) {
  const { player } = usePlayer();
  const studio = getStudioForKingdom(kingdom.id);

  if (!studio) return null;

  const unlocked = isStudioUnlocked(player, kingdom.id);
  const completedCount = (kingdom.levels || []).filter(
    (l) => player?.levelProgress?.[l.id]?.completed
  ).length;
  const totalCount = kingdom.levels?.length || 0;

  return (
    <div
      className={`kingdom-studio-card ${unlocked ? 'kingdom-studio-card--unlocked' : 'kingdom-studio-card--locked'}`}
      style={{
        '--studio-accent': studio.color || '#2563eb',
      }}
      data-testid={`studio-card-${kingdom.id}`}
    >
      <div className="kingdom-studio-card__header">
        <div className="kingdom-studio-card__identity">
          <span className="kingdom-studio-card__emoji" role="img" aria-label={studio.name}>
            {studio.emoji}
          </span>
          <div>
            <div className="kingdom-studio-card__badges">
              <span className="badge kingdom-studio-badge">
                🛠️ {studio.badge || 'CAD Studio'}
              </span>
              {unlocked ? (
                <span className="badge badge--completed">
                  ✓ Studio Unlocked
                </span>
              ) : (
                <span className="badge badge--locked">
                  🔒 Complete All Levels ({completedCount}/{totalCount})
                </span>
              )}
            </div>
            <h2 className="kingdom-studio-card__title">{studio.name}</h2>
            <div className="kingdom-studio-card__subtitle">{studio.subtitle}</div>
          </div>
        </div>

        <div className="kingdom-studio-card__cta-top">
          {unlocked ? (
            <Link
              to={`/kingdom/${kingdom.id}/studio`}
              className="btn btn--primary btn--lg kingdom-studio-card__btn"
              style={{ background: studio.color, borderColor: studio.color }}
            >
              🚀 Enter {studio.name} →
            </Link>
          ) : (
            <button
              disabled
              className="btn btn--secondary btn--lg kingdom-studio-card__btn kingdom-studio-card__btn--disabled"
              title={`Complete all ${totalCount} levels in this kingdom to unlock the studio`}
            >
              🔒 Complete Levels ({completedCount}/{totalCount})
            </button>
          )}
        </div>
      </div>

      <p className="kingdom-studio-card__desc">{studio.description}</p>

      <div className="kingdom-studio-card__body">
        {studio.objectives && studio.objectives.length > 0 && (
          <div className="kingdom-studio-card__section">
            <h4 className="kingdom-studio-card__section-title">
              🎯 Learning & Practice Objectives:
            </h4>
            <ul className="kingdom-studio-card__list">
              {studio.objectives.map((obj, idx) => (
                <li key={idx} className="kingdom-studio-card__list-item">
                  <span className="kingdom-studio-card__bullet">✓</span>
                  <span>{obj}</span>
                </li>
              ))}
            </ul>
          </div>
        )}

        {studio.features && studio.features.length > 0 && (
          <div className="kingdom-studio-card__section">
            <h4 className="kingdom-studio-card__section-title">
              ⚡ Studio Capabilities & Tools:
            </h4>
            <ul className="kingdom-studio-card__list">
              {studio.features.map((feat, idx) => (
                <li key={idx} className="kingdom-studio-card__list-item">
                  <span className="kingdom-studio-card__bullet" style={{ color: studio.color }}>◈</span>
                  <span>{feat}</span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>

      <div className="kingdom-studio-card__footer">
        <div className="kingdom-studio-card__info-note">
          💡 <strong>Hands-on CAD Experience:</strong> Students practice open-ended ASIC engineering in this sandbox after completing the foundational kingdom levels.
        </div>
        {unlocked && (
          <Link
            to={`/kingdom/${kingdom.id}/studio`}
            className="btn btn--secondary btn--sm"
          >
            Open Dedicated Studio ↗
          </Link>
        )}
      </div>
    </div>
  );
}
