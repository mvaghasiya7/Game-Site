/**
 * CTSExpandedLessonChallenge.jsx
 * ================================
 * Interactive Hands-On Curriculum Activity Component for CTS Expanded Lessons
 * (cts-6 through cts-12).
 *
 * Integrates:
 * - In-depth CAD theoretical concepts and KaTeX formulas.
 * - Deep link into CTS Studio 1.0 with assignment preset.
 * - Live inspection of student's active saved clock tree design.
 * - Conceptual comprehension questions.
 * - Fail-closed multi-gate verification and design artifact generation.
 */

import React, { useState, useMemo, useEffect } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { CTS_EXPANDED_CURRICULUM } from './ctsCurriculumData.js';
import { loadCTSProjectFromStorage } from '../../../engine/ctsProjectModel.js';
import { solveClockTreeElmore } from '../../../engine/ctsEngine.js';
import { validateCTSExpandedLesson } from '../validators/validateCTSExpandedLesson.js';

export default function CTSExpandedLessonChallenge({
  level,
  kingdom,
  onVerify,
  alreadyCompleted,
}) {
  const lessonId = level?.id || 'cts-6';
  const lesson = CTS_EXPANDED_CURRICULUM[lessonId] || CTS_EXPANDED_CURRICULUM['cts-6'];
  const location = useLocation();
  const isExplore = Boolean(location.pathname.startsWith('/explore'));

  const studioUrl = `${isExplore ? '/explore/studio/cts' : '/studio/cts'}?assignment=${lesson.assignment.scenarioId}&from=lesson&lessonId=${lessonId}`;

  // Read student's active project from browser storage (strictly isolated per mode)
  const [storedProject, setStoredProject] = useState(() => loadCTSProjectFromStorage('active', isExplore));

  // Re-read storage on window focus or mount
  useEffect(() => {
    const handleFocus = () => {
      setStoredProject(loadCTSProjectFromStorage('active', isExplore));
    };
    window.addEventListener('focus', handleFocus);
    return () => window.removeEventListener('focus', handleFocus);
  }, [isExplore]);

  // Compute live solution on the student's project
  const solution = useMemo(() => {
    if (!storedProject) return null;
    return solveClockTreeElmore(storedProject);
  }, [storedProject]);

  // Selected answer state
  const [selectedAnswer, setSelectedAnswer] = useState('');
  const [feedback, setFeedback] = useState(null);

  useEffect(() => {
    setSelectedAnswer('');
    setFeedback(null);
    setStoredProject(loadCTSProjectFromStorage('active', isExplore));
  }, [lessonId, isExplore]);

  const handleSubmit = (e) => {
    e.preventDefault();

    const freshProject = loadCTSProjectFromStorage('active', isExplore) || storedProject;
    const submission = {
      lessonId,
      answer: selectedAnswer,
      project: freshProject,
      isExplore,
    };

    const result = validateCTSExpandedLesson(submission);
    setFeedback(result);

    if (result && result.passed && onVerify) {
      onVerify(result);
    }
  };

  return (
    <div className="activity-container" style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
      {/* Lesson Header */}
      <div className="combseq-concept-box">
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', flexWrap: 'wrap', marginBottom: '0.45rem' }}>
          <span className="badge badge--available" style={{ background: '#e0f2fe', color: '#0369a1', border: '1px solid #bae6fd' }}>
            {lesson.id.toUpperCase()}
          </span>
          <span style={{ fontSize: '0.82rem', fontWeight: 700, color: '#b45309' }}>
            ⭐ +{lesson.xpReward} XP
          </span>
        </div>
        <h2 className="combseq-heading" style={{ margin: '0 0 0.35rem 0', fontSize: '1.3rem', color: '#0f172a', fontWeight: 800 }}>
          🌲 {lesson.title}
        </h2>
        <div className="combseq-desc" style={{ margin: 0 }}>{lesson.subtitle}</div>
      </div>

      {/* Theory & Foundation */}
      <section className="card combseq-card" style={{ padding: '1.25rem' }}>
        <h3 className="dff-challenge__section-title" style={{ margin: '0 0 0.75rem 0', color: '#0369a1', fontSize: '1rem' }}>
          📖 Engineering Foundation &amp; Theory
        </h3>
        <div
          style={{ fontSize: '0.9rem', lineHeight: '1.65', color: '#334155' }}
          dangerouslySetInnerHTML={{
            __html: lesson.theory
              .replace(/\n\n/g, '<br/><br/>')
              .replace(/### (.*?)\n/g, '<h4 style="color:#0f172a;margin:1rem 0 0.45rem 0;font-size:0.96rem;">$1</h4>')
              .replace(/\*\*(.*?)\*\*/g, '<strong style="color:#0f172a;">$1</strong>')
              .replace(/`(.*?)`/g, '<code style="background:#f1f5f9;border:1px solid #e2e8f0;padding:0.1rem 0.35rem;border-radius:4px;color:#0f172a;font-size:0.84em;">$1</code>'),
          }}
        />
      </section>

      {/* Hands-On Studio Assignment Banner */}
      <section
        className="card combseq-card"
        style={{
          borderLeft: '4px solid #0284c7',
          background: '#f8fafc',
          padding: '1.25rem',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.75rem', marginBottom: '0.85rem' }}>
          <div style={{ flex: 1, minWidth: '240px' }}>
            <h3 style={{ margin: 0, color: '#0369a1', fontSize: '1.05rem', fontWeight: 800 }}>
              🛠️ {lesson.assignment.title}
            </h3>
            <p style={{ margin: '0.35rem 0 0 0', fontSize: '0.88rem', color: '#334155' }}>
              {lesson.assignment.instructions}
            </p>
          </div>
          <Link
            to={studioUrl}
            className="btn btn--primary"
            style={{
              padding: '0.55rem 1.05rem',
              fontWeight: 700,
              fontSize: '0.86rem',
              whiteSpace: 'nowrap',
            }}
          >
            ⚡ Open in CTS Studio →
          </Link>
        </div>

        {/* Target Criteria Checklist */}
        <div style={{ background: '#ffffff', padding: '0.85rem 1rem', borderRadius: '8px', border: '1px solid #e2e8f0' }}>
          <div style={{ fontSize: '0.75rem', fontWeight: 800, color: '#0369a1', textTransform: 'uppercase', letterSpacing: '0.04em', marginBottom: '0.45rem' }}>
            Target Acceptance Criteria:
          </div>
          <ul style={{ margin: 0, paddingLeft: '1.2rem', fontSize: '0.84rem', color: '#334155', lineHeight: '1.5' }}>
            {lesson.assignment.targetCriteria.map((crit, idx) => (
              <li key={idx} style={{ marginBottom: '0.25rem' }}>{crit}</li>
            ))}
          </ul>
        </div>

        {/* Live Status of Saved Project */}
        <div style={{ marginTop: '0.8rem', display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.6rem', fontSize: '0.82rem', color: '#475569' }}>
          <div>
            <span>Active Saved Project: </span>
            <strong style={{ color: storedProject ? '#0369a1' : '#dc2626' }}>
              {storedProject ? (storedProject.name || storedProject.id) : 'No design saved yet in Studio'}
            </strong>
          </div>
          {solution && (
            <div style={{ display: 'flex', gap: '0.9rem', flexWrap: 'wrap' }}>
              <span>Skew: <strong style={{ color: solution.skewPs <= 50 ? '#059669' : '#dc2626' }}>{solution.skewPs} ps</strong></span>
              <span>Max Latency: <strong style={{ color: '#0369a1' }}>{solution.maxArrivalPs} ps</strong></span>
              <span>Violations: <strong style={{ color: solution.diagnostics?.violations?.length === 0 ? '#059669' : '#dc2626' }}>{solution.diagnostics?.violations?.length || 0}</strong></span>
            </div>
          )}
        </div>
      </section>

      {/* Conceptual Question & Verification Form */}
      <form onSubmit={handleSubmit} className="dff-challenge__concept-section card" style={{ padding: '1.25rem' }}>
        <h3 className="dff-challenge__section-title" style={{ margin: '0 0 0.65rem 0', fontSize: '1rem' }}>
          ❓ Engineering Verification Question
        </h3>
        <div className="mux-quiz-prompt" style={{ marginBottom: '0.85rem' }}>
          {lesson.question.prompt}
        </div>

        <div className="mux-quiz-options-group" style={{ marginBottom: '1.25rem' }}>
          {lesson.question.options.map((opt, i) => (
            <label
              key={opt.value}
              className={`mux-quiz-option ${selectedAnswer === opt.value ? 'selected' : ''}`}
            >
              <input
                type="radio"
                name={`question-${lesson.id}`}
                value={opt.value}
                checked={selectedAnswer === opt.value}
                onChange={() => setSelectedAnswer(opt.value)}
              />
              <span className="mux-quiz-letter">{String.fromCharCode(65 + i)}</span>
              <span className="mux-quiz-text">{opt.label}</span>
            </label>
          ))}
        </div>

        {/* Verification Result Feedback */}
        {feedback && (
          <div
            className={`level-page__feedback ${feedback.passed ? 'level-page__feedback--success' : 'level-page__feedback--error'}`}
            style={{
              padding: '0.85rem 1rem',
              borderRadius: '8px',
              marginBottom: '1rem',
              background: feedback.passed ? '#ecfdf5' : '#fef2f2',
              border: feedback.passed ? '1px solid #6ee7b7' : '1px solid #fca5a5',
              color: feedback.passed ? '#065f46' : '#991b1b',
            }}
          >
            <div style={{ fontWeight: 800, fontSize: '0.92rem', marginBottom: '0.25rem' }}>
              {feedback.passed ? `🎉 Passed! (+${feedback.score} XP, ${feedback.stars} Stars)` : '❌ Verification Failed'}
            </div>
            <div style={{ fontSize: '0.85rem', lineHeight: '1.5' }}>
              {feedback.feedback}
            </div>
          </div>
        )}

        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.75rem' }}>
          <span style={{ fontSize: '0.8rem', color: '#64748b' }}>
            Requires both CAD criteria satisfaction and correct engineering concept understanding.
          </span>
          <button
            type="submit"
            className="btn btn--primary"
            style={{ padding: '0.6rem 1.35rem', fontWeight: 700, fontSize: '0.9rem' }}
          >
            Verify &amp; Sign Off →
          </button>
        </div>
      </form>
    </div>
  );
}
