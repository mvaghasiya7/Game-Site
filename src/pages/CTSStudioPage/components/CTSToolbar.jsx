/**
 * CTSToolbar.jsx
 * ===============
 * Beginner-first command toolbar for CTS Studio.
 * Advanced actions are exposed only when Advanced Editing is enabled.
 */

import React from 'react';
import { useNavigate } from 'react-router-dom';

export default function CTSToolbar({
  project,
  onSelectScenario,
  onNewDesign,
  onSave,
  onAutoBalance,
  onOpenCompare,
  onExportReport,
  onExportJSON,
  onImportJSON,
  canUndo,
  canRedo,
  onUndo,
  onRedo,
  isExploreMode = false,
  advancedEditing = false,
  embedded = false,
  fromLesson = null,
}) {
  const navigate = useNavigate();

  return (
    <header className="cts-toolbar" role="toolbar" aria-label="CTS Studio Commands">
      <div className="cts-toolbar__brand">
        <span>⚡ CTS Studio</span>
        <span className="cts-toolbar__brand-tag">Learning CAD</span>
      </div>

      <div className="cts-toolbar__sep" />

      <div className="cts-toolbar__preset">
        <label htmlFor="cts-preset-select">START FROM</label>
        <select
          id="cts-preset-select"
          className="cts-toolbar__select"
          value={project.scenarioId || 'custom'}
          onChange={(e) => onSelectScenario(e.target.value)}
          aria-label="Clock Tree Example Design"
        >
          <option value="custom">Custom design</option>
          <option value="scenario-beginner-2">Starter 2-Sink Tree · Tutorial</option>
          <option value="scenario-balanced-4">Symmetric 4-Sink H-Tree · Beginner</option>
          <option value="scenario-asymmetric-6">Asymmetric 6-Sink · Intermediate</option>
          <option value="scenario-blockage-8">Obstruction-Aware · 8 Sinks</option>
          <option value="scenario-flawed-starter">Flawed Starter · Repair Exercise</option>
          <option value="scenario-capstone-soc">SoC Capstone · 10 Sinks</option>
        </select>
      </div>

      <button
        className="cts-btn cts-btn--primary"
        onClick={onAutoBalance}
        title="Run the educational balancing heuristic, then inspect the reported results"
      >
        <span>⚡ Auto-Balance Tree</span>
      </button>

      <button className="cts-btn" onClick={onSave} title="Save this CTS project in this browser">
        <span>💾 Save</span>
      </button>

      <button className="cts-btn" onClick={onUndo} disabled={!canUndo} title="Undo the last edit">
        <span>↩ Undo</span>
      </button>
      <button className="cts-btn" onClick={onRedo} disabled={!canRedo} title="Redo the last undone edit">
        <span>↪ Redo</span>
      </button>

      {advancedEditing && (
        <>
          <div className="cts-toolbar__sep" />
          <button className="cts-btn" onClick={onOpenCompare} title="Compare alternative clock-tree candidates">
            <span>⚖️ Compare Candidates</span>
          </button>
          <button className="cts-btn" onClick={onExportReport} title="Generate an educational model evaluation report">
            <span>📄 CTS Evaluation Report</span>
          </button>
          <button className="cts-btn" onClick={onExportJSON} title="Export the project configuration as JSON">
            <span>⬇️ Export JSON</span>
          </button>
          <label className="cts-btn" style={{ cursor: 'pointer' }} title="Import a CTS project JSON file">
            <span>⬆️ Import JSON</span>
            <input type="file" accept=".json" style={{ display: 'none' }} onChange={onImportJSON} />
          </label>
          <button className="cts-btn cts-btn--outline" onClick={onNewDesign} title="Clear the current design and start a blank clock tree">
            <span>🔄 New / Clear</span>
          </button>
        </>
      )}

      {!embedded && (
        <>
          <div className="cts-toolbar__sep" style={{ marginLeft: 'auto' }} />
          {fromLesson && (
            <button
              className="cts-btn cts-btn--primary"
              onClick={() => navigate(isExploreMode ? `/explore/kingdom/cts/level/${fromLesson}` : `/kingdom/cts/level/${fromLesson}`)}
              title={`Return directly to ${fromLesson.toUpperCase()} to verify and submit`}
            >
              <span>&larr; Back to Lesson</span>
            </button>
          )}
          <button
            className="cts-btn cts-btn--outline"
            onClick={() => navigate(isExploreMode ? '/explore/kingdom/cts' : '/kingdom/cts')}
            title="Return to the CTS curriculum"
          >
            <span>🏰 CTS Kingdom</span>
          </button>
          <button className="cts-btn cts-btn--outline" onClick={() => navigate('/world-map')} title="Return to the studio hub">
            <span>🏠 Home</span>
          </button>
        </>
      )}
    </header>
  );
}
