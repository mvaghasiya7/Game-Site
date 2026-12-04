/**
 * GDSVerificationPanel.jsx
 * ========================
 * Signoff Verification Dashboard displaying honest statuses:
 * PASS | FAIL | NOT RUN | NOT APPLICABLE | UNAVAILABLE.
 * Provides click-to-locate violations and genuine local export/report controls.
 */

import React from 'react';

function StatusBadge({ status }) {
  const map = {
    'PASS': 'gds-status--pass',
    'FAIL': 'gds-status--fail',
    'NOT RUN': 'gds-status--notrun',
    'NOT APPLICABLE': 'gds-status--na',
    'UNAVAILABLE': 'gds-status--unavailable',
  };
  return <span className={`gds-status-pill ${map[status] || ''}`}>{status}</span>;
}

export default function GDSVerificationPanel({
  suiteResult,
  focusedViolation,
  onFocusViolation,
  onRunVerification,
  checkDensity,
  densityRequired = false,
  onToggleDensity,
  onInsertCmpFill,
  onClearCmpFill,
  onExportGdsBinary,
  onExportEduJson,
  onShowReadinessReport,
}) {
  const checks = suiteResult?.checks ? Object.entries(suiteResult.checks).map(([id, check]) => ({ id, name: id, scope: check.summary, ...check })) : [];
  const drcViolations = suiteResult?.drcResult?.violations || [];
  const antViolations = suiteResult?.antennaResult?.violations || [];
  const shorts = suiteResult?.lvsResult?.shorts || [];
  const opens = suiteResult?.lvsResult?.opens || [];
  const devMismatches = suiteResult?.lvsResult?.deviceMismatches || [];

  const toLocationUm = (loc) => {
    if (!loc || typeof loc !== 'object') return { xUm: 0, yUm: 0 };
    const x = Number(loc.xUm ?? loc.x ?? 0);
    const y = Number(loc.yUm ?? loc.y ?? 0);
    return {
      xUm: Number.isFinite(x) ? x : 0,
      yUm: Number.isFinite(y) ? y : 0,
    };
  };

  const allViolations = [
    ...(suiteResult?.errors || []).map(description => ({ ruleId: 'SCHEMA', description, geometryIds: [] })),
    ...(suiteResult?.ercResult?.issues || []).map(issue => ({
      ...issue, layer: 'FEOL', location: toLocationUm(issue.locationUm), geometryIds: [],
    })),
    ...(suiteResult?.lvsResult?.danglingVias || []).map(via => ({
      ruleId: 'DANGLING VIA', layer: via.layerKey, description: via.viaId + ' lacks a landing connection.',
      location: toLocationUm(via.locationUm), geometryIds: [via.viaId],
    })),
    ...drcViolations.map((v) => ({
      ...v,
      location: toLocationUm(v.location),
    })),
    ...antViolations.map((v) => ({
      ...v,
      location: toLocationUm(v.location),
    })),
    ...shorts.map((s) => ({
      ruleId: s.type,
      layer: 'M1/NET',
      description: s.reason,
      location: toLocationUm(s.locationUm),
      geometryIds: [],
      suggestedCorrection: s.suggestedCorrection,
    })),
    ...opens.map((o) => ({
      ruleId: o.type,
      layer: 'VIA/PIN',
      description: o.reason,
      location: toLocationUm(o.locationUm),
      geometryIds: o.pin ? [o.pin] : [],
      suggestedCorrection: o.suggestedCorrection,
    })),
    ...devMismatches.map((d) => ({
      ruleId: d.type,
      layer: 'FEOL',
      description: d.reason,
      location: toLocationUm(d.locationUm),
      geometryIds: [],
      suggestedCorrection: d.suggestedCorrection,
    })),
  ];

  return (
    <div className="gds-verify-panel" data-testid="gds-verification-panel">
      {/* Header & Controls */}
      <div className="gds-verify-controls">
        <button
          type="button"
          className="btn btn--primary btn--sm"
          onClick={onRunVerification}
          data-testid="gds-run-verify-btn"
        >
          Run Supported Verification
        </button>
        <label className="gds-checkbox-label">
          <input
            type="checkbox"
            checked={checkDensity}
            disabled={densityRequired}
            title={densityRequired ? 'This layout requires windowed CMP density; it always runs.' : undefined}
            onChange={(e) => onToggleDensity(e.target.checked)}
          />
          <span>Windowed Density{densityRequired ? ' (required)' : ''}</span>
        </label>
      </div>

      {/* Overall Educational Readiness Banner */}
      {suiteResult && (
        <div
          className={`gds-readiness-box ${suiteResult.isEducationallyReady ? 'gds-readiness-box--pass' : 'gds-readiness-box--fail'}`}
          data-testid="gds-readiness-banner"
        >
          <div style={{ fontWeight: 800, fontSize: '0.88rem' }}>{suiteResult.readinessTitle}</div>
          <div style={{ fontSize: '0.73rem', opacity: 0.9, marginTop: '0.25rem' }}>
            Rule Deck: <code>{suiteResult.ruleDeckId}</code> · Active Issues: <strong>{allViolations.length}</strong>
          </div>
          <div style={{ fontSize: '0.7rem', opacity: 0.85, marginTop: '0.2rem' }}>
            {suiteResult.readinessDisclaimer}
          </div>
        </div>
      )}

      {/* Honest Verification Status Table */}
      <div className="gds-checks-list">
        {checks.map((chk) => (
          <div key={chk.id} className="gds-check-row">
            <div className="gds-check-row__top">
              <strong>{chk.name}</strong>
              <StatusBadge status={chk.status} />
            </div>
            <div className="gds-check-row__scope">{chk.scope}</div>
          </div>
        ))}
      </div>

      {/* CMP Density & DRC-Aware Dummy Fill Control Card */}
      {checkDensity && suiteResult?.checks?.DENSITY?.densityReport && (
        <div className="gds-cmp-card" data-testid="gds-cmp-density-box">
          <div className="gds-cmp-card__hdr">
            <strong>CMP Windowed Density (2×2 µm)</strong>
            <StatusBadge status={suiteResult.checks.DENSITY.status} />
          </div>
          {Object.values(suiteResult.checks.DENSITY.densityReport).map((rep) => (
            <div key={rep.layerKey} className="gds-cmp-row">
              <span>
                <strong>{rep.layerKey}</strong> ({rep.minPct}–{rep.maxPct}%):{' '}
                <strong>{rep.minObservedPct}%–{rep.maxObservedPct}%</strong> ({rep.windowCount - rep.failedWindowCount}/{rep.windowCount} win)
              </span>
              <span className={`gds-cmp-tag ${rep.passed ? 'pass' : 'fail'}`}>
                {rep.passed ? 'OK' : 'FIX'}
              </span>
            </div>
          ))}
          {onInsertCmpFill && (
            <div className="gds-cmp-actions">
              <button
                type="button"
                className="gds-mini-btn"
                data-testid="gds-cmp-autofill-btn"
                onClick={() => onInsertCmpFill()}
              >
                + DRC-Clean Dummy Fill
              </button>
              <button
                type="button"
                className="gds-mini-btn"
                data-testid="gds-cmp-clear-btn"
                onClick={onClearCmpFill}
              >
                Clear Fill
              </button>
            </div>
          )}
        </div>
      )}

      {/* Click-to-Locate Violations List */}
      <div className="gds-violations-header">
        <strong>Detected Issues ({allViolations.length})</strong>
        <span>Click an item to locate</span>
      </div>

      <div className="gds-violations-list">
        {allViolations.length === 0 ? (
          <div className="gds-empty-note">
            No listed issues in executed checks. Review coverage above.
          </div>
        ) : (
          allViolations.map((v, idx) => (
            <button
              key={`${v.ruleId}-${idx}`}
              type="button"
              data-testid="gds-violation-card"
              onClick={() => onFocusViolation && onFocusViolation(v)}
              className={`gds-violation-item ${focusedViolation === v ? 'gds-violation-item--active' : ''}`}
            >
              <div className="gds-violation-item__head">
                <span className="gds-rule-chip">{v.ruleId}</span>
                <span className="gds-layer-chip">{v.layer}</span>
              </div>
              <div className="gds-violation-item__desc">{v.description}</div>
              {v.measuredValue !== undefined && (
                <div className="gds-violation-item__meas">
                  Measured: <strong>{v.measuredValue}</strong> vs Required: <strong>{v.requiredValue}</strong> {v.units}
                </div>
              )}
              {v.suggestedCorrection && (
                <div className="gds-violation-item__fix">Fix: {v.suggestedCorrection}</div>
              )}
            </button>
          ))
        )}
      </div>

      {/* Extracted Devices (CMOS Verification Evidence) */}
      {suiteResult?.lvsResult?.extractedDevices?.length > 0 && (
        <div className="gds-devices-box">
          <strong>Extracted Devices ({suiteResult.lvsResult.extractedDevices.length})</strong>
          {suiteResult.lvsResult.extractedDevices.map((dev) => (
            <div key={dev.id} className="gds-device-row">
              <code>{dev.type}</code> · Gate=<strong>{dev.gateNet}</strong> · S/D=[{dev.terminalNets.join(', ')}] ({dev.gateAreaUm2} µm²)
            </div>
          ))}
        </div>
      )}

      {/* Local Exports */}
      <div className="gds-export-actions">
        <button type="button" className="gds-btn" onClick={onExportGdsBinary} data-testid="gds-export-binary-btn">
          Export Binary .gds
        </button>
        <button type="button" className="gds-btn" onClick={onExportEduJson} data-testid="gds-export-json-btn">
          Export Edu JSON
        </button>
        <button type="button" className="gds-btn" onClick={onShowReadinessReport} data-testid="gds-export-report-btn">
          Readiness Report
        </button>
      </div>
    </div>
  );
}
