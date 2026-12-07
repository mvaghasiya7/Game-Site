/**
 * GDSStudioPage.jsx
 * =================
 * Interactive GDSII Physical Layout & Verification Studio.
 * Supports geometry inspection, layer toggles, hierarchy browsing, interactive
 * editing (add/move/resize/delete/datatype change), Undo/Redo/Keyboard shortcuts,
 * DRC/LVS/Antenna/ERC unified verification, binary `.gds` & educational JSON
 * export/import, and illustrative fabrication cross-section viewing.
 */

import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { usePlayer } from '../../context/PlayerContext.jsx';
import {
  EDU_LAYER_STACK,
  TECH_PROFILE_ID,
  dbu2ToUm2,
  dbuToUm,
  snapDbuToGrid,
} from '../../engine/gds/gdsTechnology.js';
import { cloneLayoutDatabase, makeRect, validateLayoutDatabase } from '../../engine/gds/gdsLayoutDb.js';
import { buildHierarchyTree, flattenLayout } from '../../engine/gds/gdsHierarchy.js';
import { generateDrcAwareDummyFill } from '../../engine/gds/gdsDrcEngine.js';
import { runUnifiedVerificationSuite, generateReadinessReportText } from '../../engine/gds/gdsSignoffEngine.js';
import { exportLayoutToGdsBinary, importGdsBinaryToLayout } from '../../engine/gds/gdsStreamBinary.js';
import { exportLayoutToEducationalJson, importLayoutFromEducationalJson } from '../../engine/gds/gdsImportExport.js';
import {
  GDS_PRESETS,
  adaptUpstreamStageArtifactsToGdsLayout,
  createCmosInverterPreset,
  createTapeoutCapstonePreset,
} from '../../engine/gds/gdsPresets.js';

import GDSCanvas from './components/GDSCanvas.jsx';
import GDSCrossSectionView from './components/GDSCrossSectionView.jsx';
import GDSVerificationPanel from './components/GDSVerificationPanel.jsx';
import './GDSStudioPage.css';

const STORAGE_NORMAL = 'pdplayground_gds_studio_v1';
const STORAGE_EXPLORE = 'pdplayground_explore_gds_studio_v1';

function saveWorkspace(db, isExplore) {
  try {
    const store = isExplore ? window.sessionStorage : window.localStorage;
    store.setItem(isExplore ? STORAGE_EXPLORE : STORAGE_NORMAL, JSON.stringify(db));
  } catch {
    // Ignore storage quota errors cleanly
  }
}

function loadWorkspace(isExplore) {
  try {
    const store = isExplore ? window.sessionStorage : window.localStorage;
    const raw = store.getItem(isExplore ? STORAGE_EXPLORE : STORAGE_NORMAL);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return validateLayoutDatabase(parsed).isValid ? parsed : null;
  } catch {
    return null;
  }
}

function downloadBlob(content, filename, mimeType) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export default function GDSStudioPage({
  isExploreMode = false,
  embedded = false,
  initialPresetId = null,
  controlledDb = null,
  onDbChange = null,
  onSuiteUpdated = null,
}) {
  const studioRef = useRef(null);
  const dragStartSnapshotRef = useRef(null);
  const location = useLocation();
  const navigate = useNavigate();
  const { player } = usePlayer();
  const queryParams = new URLSearchParams(location.search);
  const presetParam = initialPresetId || queryParams.get('preset');
  const fromLesson = queryParams.get('lessonId');
  const isExplore = Boolean(
    isExploreMode ||
    queryParams.get('from') === 'explore' ||
    location.pathname.startsWith('/explore')
  );

  const [internalDb, setInternalDb] = useState(() => {
    if (controlledDb) return controlledDb;
    if (presetParam) {
      const found = GDS_PRESETS.find((p) => p.id === presetParam);
      if (found) return found.create();
    }
    const saved = loadWorkspace(isExplore);
    if (saved) return saved;
    return createCmosInverterPreset();
  });

  const db = controlledDb || internalDb;
  const [history, setHistory] = useState({ undo: [], redo: [] });
  const [activeCellName, setActiveCellName] = useState(() => db.topCell);
  const [visibleLayers, setVisibleLayers] = useState(() => {
    const init = {};
    Object.keys(EDU_LAYER_STACK).forEach((k) => { init[k] = true; });
    return init;
  });
  const [activeTool, setActiveTool] = useState('select');
  const [activeLayerKey, setActiveLayerKey] = useState('M1');
  const [activeViaLayer, setActiveViaLayer] = useState('VIA1');
  const [quickViaX, setQuickViaX] = useState(1500);
  const [quickViaY, setQuickViaY] = useState(1800);
  const [rightTab, setRightTab] = useState('verify'); // 'inspect' | 'verify' | 'xsec'
  const [selectedShapeId, setSelectedShapeId] = useState(null);
  const [focusedViolation, setFocusedViolation] = useState(null);
  const [checkDensity, setCheckDensity] = useState(() =>
    Boolean(controlledDb?.metadata?.requireCmpDensity || presetParam === 'preset-capstone-soc')
  );
  const [fitTrigger, setFitTrigger] = useState(0);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [toastMsg, setToastMsg] = useState('');
  const [reportOpen, setReportOpen] = useState(false);
  const reportRef = useRef(null);
  const fileInputRef = useRef(null);

  // Measure navbar bottom / container top offset dynamically (matches FloorplanStudioPage & CTSStudioPage)
  useLayoutEffect(() => {
    if (embedded || isFullscreen) return undefined;
    const updateOffset = () => {
      const el = studioRef.current;
      if (!el) return;
      const top = Math.max(0, Math.round(el.getBoundingClientRect().top));
      el.style.setProperty('--gds-studio-top', `${top}px`);
    };
    updateOffset();
    window.addEventListener('resize', updateOffset);
    return () => window.removeEventListener('resize', updateOffset);
  }, [embedded, isFullscreen]);

  // Keep active cell and selection coherent when external parent resets controlledDb
  useEffect(() => {
    if (!controlledDb) return;
    if (!controlledDb.cells?.[activeCellName]) {
      setActiveCellName(controlledDb.topCell);
    }
    setFocusedViolation(null);
  }, [controlledDb, activeCellName]);

  const notify = useCallback((msg) => {
    setToastMsg(msg);
  }, []);

  useEffect(() => {
    if (!toastMsg) return undefined;
    const timer = setTimeout(() => setToastMsg(''), 3500);
    return () => clearTimeout(timer);
  }, [toastMsg]);

  const commitDb = useCallback((nextDb, recordHistory = true) => {
    if (recordHistory) {
      setHistory((prev) => ({
        undo: [...prev.undo.slice(-24), cloneLayoutDatabase(db)],
        redo: [],
      }));
    }
    if (onDbChange) {
      onDbChange(nextDb);
    } else {
      setInternalDb(nextDb);
      if (recordHistory) {
        saveWorkspace(nextDb, isExplore);
      }
    }
  }, [db, isExplore, onDbChange]);

  const flatLayout = useMemo(() => {
    try {
      return flattenLayout(db, { topCell: activeCellName && db.cells[activeCellName] ? activeCellName : db.topCell });
    } catch {
      return { topCell: db.topCell, shapes: [], texts: [], instances: [], bbox: { x1: 0, y1: 0, x2: 4000, y2: 3000, width: 4000, height: 3000 } };
    }
  }, [db, activeCellName]);

  const hierarchyTree = useMemo(() => buildHierarchyTree(db, db.topCell), [db]);

  const effectiveCheckDensity = Boolean(checkDensity || db?.metadata?.requireCmpDensity);

  const suiteResult = useMemo(() => {
    return runUnifiedVerificationSuite(db, { checkDensity: effectiveCheckDensity });
  }, [db, effectiveCheckDensity]);

  const reportModalText = useMemo(() => reportOpen ? generateReadinessReportText(db, suiteResult) : null,
    [reportOpen, db, suiteResult]);

  useLayoutEffect(() => {
    if (!reportOpen) return undefined;
    const dialog = reportRef.current;
    const trigger = studioRef.current?.querySelector('[data-testid="gds-export-report-btn"]');
    dialog.showModal();
    return () => {
      dialog.close();
      trigger?.focus();
    };
  }, [reportOpen]);

  useEffect(() => {
    if (onSuiteUpdated) onSuiteUpdated(suiteResult, db);
  }, [suiteResult, db, onSuiteUpdated]);

  const dbuPerUm = db.units?.dbuPerUm || 1000;
  const gridDbu = db.units?.gridDbu || 5;

  const selectedShape = useMemo(() => {
    if (!selectedShapeId) return null;
    return flatLayout.shapes.find((s) => s.id === selectedShapeId || s.sourceShapeId === selectedShapeId) || null;
  }, [flatLayout.shapes, selectedShapeId]);

  const presentLayers = useMemo(() => {
    return Array.from(new Set(flatLayout.shapes.map((s) => s.layerKey)));
  }, [flatLayout.shapes]);

  const handleUndo = useCallback(() => {
    if (history.undo.length === 0) return;
    const prev = history.undo[history.undo.length - 1];
    setHistory((h) => ({ undo: h.undo.slice(0, -1), redo: [...h.redo, cloneLayoutDatabase(db)] }));
    if (onDbChange) onDbChange(prev);
    else { setInternalDb(prev); saveWorkspace(prev, isExplore); }
  }, [history.undo, db, isExplore, onDbChange]);

  const handleRedo = useCallback(() => {
    if (history.redo.length === 0) return;
    const next = history.redo[history.redo.length - 1];
    setHistory((h) => ({ undo: [...h.undo, cloneLayoutDatabase(db)], redo: h.redo.slice(0, -1) }));
    if (onDbChange) onDbChange(next);
    else { setInternalDb(next); saveWorkspace(next, isExplore); }
  }, [history.redo, db, isExplore, onDbChange]);

  const handlePresetChange = (presetId) => {
    const found = GDS_PRESETS.find((p) => p.id === presetId);
    if (!found) return;
    const fresh = found.create();
    setActiveCellName(fresh.topCell);
    setSelectedShapeId(null);
    setFocusedViolation(null);
    commitDb(fresh);
    setFitTrigger((n) => n + 1);
    notify(`Loaded preset: ${found.label}`);
  };

  const handleResetCurrent = () => {
    const fallbackPreset = initialPresetId
      ? GDS_PRESETS.find((p) => p.id === initialPresetId)?.create()
      : createCmosInverterPreset();
    const matching = GDS_PRESETS.find((p) => p.id === db.id);
    const fresh = matching ? matching.create() : (fallbackPreset || createTapeoutCapstonePreset());
    setActiveCellName(fresh.topCell);
    setSelectedShapeId(null);
    setFocusedViolation(null);
    commitDb(fresh);
    setFitTrigger((n) => n + 1);
    notify('Reset layout to baseline state (Undo available).');
  };

  const handleLoadUpstream = () => {
    const adapted = adaptUpstreamStageArtifactsToGdsLayout(player);
    if (!adapted.available) {
      notify(adapted.reason);
      return;
    }
    setActiveCellName(adapted.db.topCell);
    setSelectedShapeId(null);
    commitDb(adapted.db);
    setFitTrigger((n) => n + 1);
    notify('Loaded upstream stage handoff preview.');
  };

  const handleInsertCmpFill = (targetLayers = db?.metadata?.cmpTargetLayers || ['M1', 'M2']) => {
    let next = cloneLayoutDatabase(db);
    const regionRect = next.metadata?.cmpRegionRect || null;
    let totalAdded = 0;
    for (const lk of targetLayers) {
      const targetDensityPct = lk === 'M1' ? 30 : 26;
      let res;
      try {
        res = generateDrcAwareDummyFill(next, { layerKey: lk, targetDensityPct, regionRect });
      } catch (error) {
        notify(error.message);
        return;
      }
      next = res.db;
      totalAdded += res.addedCount;
    }
    setCheckDensity(true);
    commitDb(next);
    notify(`Inserted ${totalAdded} floating CMP dummy fill shapes (${targetLayers.join(', ')}).`);
  };

  const handleClearCmpFill = () => {
    const next = cloneLayoutDatabase(db);
    const top = next.cells?.[next.topCell];
    if (!top) return;
    const before = top.shapes.length;
    top.shapes = top.shapes.filter((s) => !(s.purpose === 'dummy-fill' || String(s.id || '').startsWith('FILL_')));
    const removed = before - top.shapes.length;
    if (removed === 0) {
      notify('No dummy fill shapes present to clear.');
      return;
    }
    setSelectedShapeId(null);
    commitDb(next);
    notify(`Cleared ${removed} dummy fill shapes.`);
  };

  const handleAddRect = (layerKey, x1, y1, x2, y2) => {
    const targetCell = activeCellName && db.cells[activeCellName] ? activeCellName : db.topCell;
    const next = cloneLayoutDatabase(db);
    const id = `NEW_${layerKey}_${Date.now().toString(36).slice(-4).toUpperCase()}`;
    next.cells[targetCell].shapes.push(
      makeRect(id, layerKey, snapDbuToGrid(x1, gridDbu), snapDbuToGrid(y1, gridDbu), snapDbuToGrid(x2, gridDbu), snapDbuToGrid(y2, gridDbu))
    );
    commitDb(next);
    setSelectedShapeId(id);
    setRightTab('inspect');
    notify(`Added ${layerKey} rectangle ${id}`);
  };

  const handleAddVia = (cx, cy) => {
    const targetCell = activeCellName && db.cells[activeCellName] ? activeCellName : db.topCell;
    const next = cloneLayoutDatabase(db);
    const size = Math.round(0.1 * dbuPerUm);
    if (size < 1 || Math.abs(size - 0.1 * dbuPerUm) > 1e-8) {
      notify('A 100 nm via cannot be represented exactly in this database.');
      return;
    }
    const sx = snapDbuToGrid(cx - size / 2, gridDbu);
    const sy = snapDbuToGrid(cy - size / 2, gridDbu);
    const id = `VIA_${activeViaLayer}_${Date.now().toString(36).slice(-4).toUpperCase()}`;
    next.cells[targetCell].shapes.push(makeRect(id, activeViaLayer, sx, sy, sx + size, sy + size));
    commitDb(next);
    setSelectedShapeId(id);
    notify(`Placed ${activeViaLayer} (${sx}, ${sy})-(${sx + size}, ${sy + size}) DBU`);
  };

  const handleMoveShapeDelta = useCallback((sourceShapeId, dx, dy) => {
    const targetCellName = activeCellName || db.topCell;
    if (!db.cells[targetCellName]) return;
    if (!dragStartSnapshotRef.current) {
      dragStartSnapshotRef.current = cloneLayoutDatabase(db);
    }
    const next = cloneLayoutDatabase(db);
    const sh = next.cells[targetCellName].shapes.find((s) => s.id === sourceShapeId);
    if (!sh) return;
    if (sh.type === 'rect') {
      sh.x1 = snapDbuToGrid(sh.x1 + dx, gridDbu);
      sh.x2 = snapDbuToGrid(sh.x2 + dx, gridDbu);
      sh.y1 = snapDbuToGrid(sh.y1 + dy, gridDbu);
      sh.y2 = snapDbuToGrid(sh.y2 + dy, gridDbu);
    } else if (Array.isArray(sh.points)) {
      sh.points = sh.points.map((p) => ({ x: snapDbuToGrid(p.x + dx, gridDbu), y: snapDbuToGrid(p.y + dy, gridDbu) }));
    }
    commitDb(next, false);
  }, [activeCellName, db, gridDbu, commitDb]);

  const handleCommitDrag = useCallback(() => {
    const beforeDrag = dragStartSnapshotRef.current;
    dragStartSnapshotRef.current = null;
    if (!beforeDrag) return;
    setHistory((prev) => ({
      undo: [...prev.undo.slice(-24), beforeDrag],
      redo: [],
    }));
    if (!onDbChange) {
      saveWorkspace(db, isExplore);
    }
  }, [db, isExplore, onDbChange]);

  const handleUpdateSelectedRect = (field, rawDbu) => {
    if (!selectedShape || !selectedShape.isTopLevel) return;
    const val = snapDbuToGrid(Number(rawDbu) || 0, gridDbu);
    const next = cloneLayoutDatabase(db);
    const cell = next.cells[selectedShape.sourceCell];
    const target = cell?.shapes?.find((s) => s.id === selectedShape.sourceShapeId);
    if (!target) return;

    if (field === 'datatype') {
      target.datatype = Number(rawDbu);
      target.purpose = target.datatype === 20 ? 'pin' : 'drawing';
    } else if (field === 'layerKey') {
      const spec = EDU_LAYER_STACK[rawDbu];
      if (spec) {
        target.layerKey = spec.key;
        target.gdsLayer = spec.gdsLayer;
      }
    } else if (target.type === 'rect' && ['x1', 'y1', 'x2', 'y2'].includes(field)) {
      target[field] = val;
      if (target.x2 <= target.x1 || target.y2 <= target.y1) {
        notify('Invalid rectangle bounds ignored (x2 must > x1 and y2 must > y1).');
        return;
      }
    }
    commitDb(next);
  };

  const handleDeleteSelected = useCallback(() => {
    if (!selectedShape || !selectedShape.isTopLevel) return;
    const next = cloneLayoutDatabase(db);
    const cell = next.cells[selectedShape.sourceCell];
    cell.shapes = cell.shapes.filter((s) => s.id !== selectedShape.sourceShapeId);
    setSelectedShapeId(null);
    commitDb(next);
    notify(`Deleted shape "${selectedShape.sourceShapeId}".`);
  }, [selectedShape, db, commitDb, notify]);

  // Keyboard shortcuts matching FloorplanStudioPage & CTSStudioPage
  useEffect(() => {
    const onKeyDown = (e) => {
      if (reportModalText) return;
      const tag = e.target?.tagName?.toLowerCase();
      const isEditingInput = tag === 'input' || tag === 'select' || tag === 'textarea';

      if (e.key === 'Escape') {
        if (isFullscreen) {
          setIsFullscreen(false);
          return;
        }
        if (activeTool !== 'select') {
          setActiveTool('select');
        }
        return;
      }

      if (isEditingInput) return;

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) handleRedo();
        else handleUndo();
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y') {
        e.preventDefault();
        handleRedo();
      } else if ((e.key === 'Delete' || e.key === 'Backspace') && selectedShape?.isTopLevel) {
        e.preventDefault();
        handleDeleteSelected();
      } else if (selectedShape?.isTopLevel && ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.key)) {
        e.preventDefault();
        const step = e.shiftKey ? gridDbu * 4 : gridDbu;
        const dx = e.key === 'ArrowLeft' ? -step : e.key === 'ArrowRight' ? step : 0;
        const dy = e.key === 'ArrowDown' ? -step : e.key === 'ArrowUp' ? step : 0;
        const next = cloneLayoutDatabase(db);
        const sh = next.cells[selectedShape.sourceCell]?.shapes?.find((s) => s.id === selectedShape.sourceShapeId);
        if (!sh) return;
        if (sh.type === 'rect') {
          sh.x1 += dx; sh.x2 += dx; sh.y1 += dy; sh.y2 += dy;
        } else if (Array.isArray(sh.points)) {
          sh.points = sh.points.map((p) => ({ x: p.x + dx, y: p.y + dy }));
        }
        commitDb(next);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [reportModalText, isFullscreen, activeTool, selectedShape, gridDbu, db, commitDb, handleUndo, handleRedo, handleDeleteSelected]);

  const handleExportGdsBinary = () => {
    const bytes = exportLayoutToGdsBinary(db);
    downloadBlob(bytes, `${db.topCell || 'layout'}.gds`, 'application/octet-stream');
    notify(`Exported binary GDSII (${bytes.length} bytes).`);
  };

  const handleExportEduJson = () => {
    const txt = exportLayoutToEducationalJson(db);
    downloadBlob(txt, `${db.topCell || 'layout'}.gds-edu.json`, 'application/json');
    notify('Exported educational JSON layout (pd-gds-layout/v1).');
  };

  const handleImportFile = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      if (file.name.toLowerCase().endsWith('.gds')) {
        const buf = await file.arrayBuffer();
        const res = importGdsBinaryToLayout(buf, { title: `Imported: ${file.name}` });
        setActiveCellName(res.db.topCell);
        setSelectedShapeId(null);
        commitDb(res.db);
        setFitTrigger((n) => n + 1);
        notify(`Imported GDSII stream "${file.name}" (${res.byteLength} bytes).`);
      } else {
        const text = await file.text();
        const res = importLayoutFromEducationalJson(text);
        setActiveCellName(res.db.topCell);
        setSelectedShapeId(null);
        commitDb(res.db);
        setFitTrigger((n) => n + 1);
        notify(`Imported educational layout JSON "${file.name}".`);
      }
    } catch (err) {
      notify(`Import rejected: ${err.message}`);
    } finally {
      e.target.value = '';
    }
  };

  const handleCopyReport = async () => {
    if (!reportModalText) return;
    try {
      await navigator.clipboard.writeText(reportModalText);
      notify('Copied Readiness Report to clipboard.');
    } catch {
      notify('Clipboard copy unavailable; use Download .md Report.');
    }
  };

  const totalIssueCount =
    (suiteResult?.drcResult?.violationCount || 0) +
    (suiteResult?.lvsResult?.opens?.length || 0) +
    (suiteResult?.lvsResult?.shorts?.length || 0) +
    (suiteResult?.lvsResult?.deviceMismatches?.length || 0) +
    (suiteResult?.errors?.length || 0) +
    (suiteResult?.lvsResult?.danglingVias?.length || 0) +
    (suiteResult?.ercResult?.issues?.length || 0) +
    (suiteResult?.antennaResult?.violations?.length || 0);

  return (
    <div
      ref={studioRef}
      className={`gds-studio${embedded ? ' gds-studio--embedded' : ''}${isFullscreen ? ' gds-studio--fullscreen' : ''}`}
      data-testid="gds-studio"
    >
      {/* Toolbar */}
      <header className="gds-toolbar" role="toolbar" aria-label="GDS Studio Commands">
        {!embedded && (
          <>
            <button
              type="button"
              className="gds-btn gds-btn--outline"
              onClick={() => navigate(isExplore ? '/explore' : '/world-map')}
              title={isExplore ? 'Return to Explore Mode catalog' : 'Return to PD Playground Home Hub'}
            >
              🏠 {isExplore ? 'Explore Hub' : 'Home Hub'}
            </button>
            <button
              type="button"
              className="gds-btn"
              onClick={() => navigate(fromLesson
                ? (isExplore ? `/explore/kingdom/gds/level/${fromLesson}` : `/kingdom/gds/level/${fromLesson}`)
                : (isExplore ? '/explore/kingdom/gds' : '/kingdom/gds')
              )}
              title={fromLesson ? `Return to ${fromLesson.toUpperCase()}` : 'Return to Kingdom 8: GDS & Signoff'}
            >
              &larr; {fromLesson ? `Back to ${fromLesson.toUpperCase()}` : 'GDS Kingdom'}
            </button>
            <div className="gds-toolbar__sep" />
          </>
        )}

        <div className="gds-toolbar__brand">
          <span>💾 GDS Studio</span>
          <span className="gds-toolbar__badge">{TECH_PROFILE_ID}</span>
          {isExplore && (
            <span className="gds-toolbar__badge gds-toolbar__badge--explore">Explore Sandbox</span>
          )}
        </div>

        <select
          aria-label="Layout preset"
          className="gds-select"
          value={GDS_PRESETS.some((p) => p.id === db.id) ? db.id : ''}
          onChange={(e) => handlePresetChange(e.target.value)}
        >
          <option value="" disabled>Custom / Imported Layout</option>
          {GDS_PRESETS.map((p) => (
            <option key={p.id} value={p.id}>{p.label}</option>
          ))}
        </select>

        <div className="gds-toolbar__sep" />

        {/* Interactive Mode Tools */}
        {[
          { id: 'select', label: 'Select/Move', hint: 'Select or drag top-level shapes' },
          { id: 'rect', label: '+ Rect', hint: `Draw rectangle on ${activeLayerKey}` },
          { id: 'via', label: `+ ${activeViaLayer}`, hint: `Place ${activeViaLayer} via cut` },
          { id: 'ruler', label: 'Ruler', hint: 'Measure Euclidean distance (um)' },
          { id: 'pan', label: 'Pan', hint: 'Pan viewport' },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            className={`gds-btn ${activeTool === t.id ? 'gds-btn--active' : ''}`}
            aria-pressed={activeTool === t.id}
            onClick={() => setActiveTool(t.id)}
            title={t.hint}
            data-testid={`gds-tool-${t.id}`}
          >
            {t.label}
          </button>
        ))}

        {activeTool === 'rect' && (
          <select
            aria-label="Active drawing layer"
            className="gds-select"
            value={activeLayerKey}
            onChange={(e) => setActiveLayerKey(e.target.value)}
          >
            {Object.values(EDU_LAYER_STACK).map((l) => (
              <option key={l.key} value={l.key}>{l.shortName} (L{l.gdsLayer})</option>
            ))}
          </select>
        )}

        {activeTool === 'via' && (
          <select
            aria-label="Via layer selector"
            className="gds-select"
            value={activeViaLayer}
            onChange={(e) => setActiveViaLayer(e.target.value)}
          >
            <option value="CONTACT">CONTACT (CO)</option>
            <option value="VIA1">VIA1 (V1)</option>
            <option value="VIA2">VIA2 (V2)</option>
          </select>
        )}

        <div className="gds-toolbar__sep" />

        <button type="button" className="gds-btn" onClick={handleUndo} disabled={history.undo.length === 0} title="Undo (Ctrl+Z)">Undo</button>
        <button type="button" className="gds-btn" onClick={handleRedo} disabled={history.redo.length === 0} title="Redo (Ctrl+Y)">Redo</button>
        <button type="button" className="gds-btn" onClick={handleResetCurrent} title="Reset current layout (can Undo)">Reset</button>
        <button type="button" className="gds-btn" onClick={() => fileInputRef.current?.click()} title="Import local binary .gds or educational .json file">Import .gds / .json</button>
        <input
          ref={fileInputRef}
          type="file"
          accept=".gds,.json"
          style={{ display: 'none' }}
          onChange={handleImportFile}
        />

        {!embedded && (
          <button
            type="button"
            className="gds-btn gds-toolbar__spacer"
            onClick={() => setIsFullscreen((f) => !f)}
            title={isFullscreen ? 'Exit Fullscreen (Esc)' : 'Toggle Fullscreen Workspace'}
            aria-pressed={isFullscreen}
            data-testid="gds-fullscreen-btn"
          >
            {isFullscreen ? 'Exit Fullscreen' : '⛶ Fullscreen'}
          </button>
        )}
      </header>

      {/* Main 3-Pane Studio Workspace */}
      <div className="gds-workspace">
        {/* Left Sidebar: Hierarchy & Layers */}
        <aside className="gds-sidebar-left" aria-label="Cell hierarchy and synthetic layer stack">
          <div className="gds-panel-section">
            <div className="gds-panel-title">
              <span>Hierarchy ({Object.keys(db.cells).length} cells)</span>
              <button type="button" className="gds-mini-btn" onClick={handleLoadUpstream} title="Import saved upstream stage geometry if present">
                Upstream
              </button>
            </div>
            <div className="gds-hier-list">
              <button
                type="button"
                className={`gds-hier-item ${(!activeCellName || activeCellName === db.topCell) ? 'gds-hier-item--active' : ''}`}
                onClick={() => { setActiveCellName(db.topCell); setFitTrigger((n) => n + 1); }}
              >
                <span>TOP: {db.topCell}</span>
                <span>{db.cells[db.topCell]?.shapes?.length || 0} sh</span>
              </button>
              {Object.keys(db.cells).filter((c) => c !== db.topCell).map((cellName) => (
                <button
                  type="button"
                  key={cellName}
                  className={`gds-hier-item gds-hier-item--sub ${activeCellName === cellName ? 'gds-hier-item--active' : ''}`}
                  onClick={() => { setActiveCellName(cellName); setFitTrigger((n) => n + 1); }}
                >
                  <span>↳ {cellName}</span>
                  <span>{db.cells[cellName]?.shapes?.length || 0} sh</span>
                </button>
              ))}
            </div>
            {hierarchyTree?.children?.length > 0 && (
              <div className="gds-hier-meta">
                Flat instances: {flatLayout.instances.length} · 1 DBU = {dbuToUm(1, dbuPerUm)} µm
              </div>
            )}
          </div>

          <div className="gds-panel-section">
            <div className="gds-panel-title">
              <span>Synthetic Layers ({TECH_PROFILE_ID})</span>
            </div>
            <div className="gds-layer-list">
              {Object.values(EDU_LAYER_STACK).map((l) => (
                <div
                  key={l.key}
                  className={`gds-layer-row ${activeLayerKey === l.key ? 'gds-layer-row--active' : ''}`}
                >
                  <label style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', cursor: 'pointer', flex: 1 }}>
                    <input
                      type="checkbox"
                      checked={visibleLayers[l.key] !== false}
                      onChange={(e) => setVisibleLayers((v) => ({ ...v, [l.key]: e.target.checked }))}
                    />
                    <span className="gds-layer-swatch" style={{ background: l.color }} />
                    <span>{l.shortName} ({l.gdsLayer}/{l.datatype})</span>
                  </label>
                  <button
                    type="button"
                    className="gds-mini-btn gds-mini-btn--compact"
                    onClick={() => setActiveLayerKey(l.key)}
                    title={`Set active draw layer to ${l.shortName}`}
                  >
                    Draw
                  </button>
                </div>
              ))}
            </div>
          </div>
        </aside>

        {/* Center Canvas */}
        <GDSCanvas
          flatLayout={flatLayout}
          visibleLayers={visibleLayers}
          activeTool={activeTool}
          activeLayerKey={activeLayerKey}
          gridDbu={gridDbu}
          dbuPerUm={dbuPerUm}
          selectedShapeId={selectedShapeId}
          focusedViolation={focusedViolation}
          violations={suiteResult?.drcResult?.violations || []}
          onSelectShape={(sh) => {
            setSelectedShapeId(sh ? sh.id : null);
            if (sh) setRightTab('inspect');
          }}
          onAddRect={handleAddRect}
          onAddVia={handleAddVia}
          onMoveShapeDelta={handleMoveShapeDelta}
          onCommitDrag={handleCommitDrag}
          fitTrigger={fitTrigger}
        />

        {/* Right Sidebar: Verification, Properties & Edit, Cross Section */}
        <aside className="gds-sidebar-right" aria-label="Verification dashboard, shape inspector, and cross section">
          <div className="gds-right-tabs" role="tablist" aria-label="GDS Studio Inspector Tabs">
            <button
              type="button"
              role="tab"
              aria-selected={rightTab === 'verify'}
              className={`gds-tab-btn ${rightTab === 'verify' ? 'gds-tab-btn--active' : ''}`}
              onClick={() => setRightTab('verify')}
            >
              Signoff ({totalIssueCount})
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={rightTab === 'inspect'}
              className={`gds-tab-btn ${rightTab === 'inspect' ? 'gds-tab-btn--active' : ''}`}
              onClick={() => setRightTab('inspect')}
            >
              Properties
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={rightTab === 'xsec'}
              className={`gds-tab-btn ${rightTab === 'xsec' ? 'gds-tab-btn--active' : ''}`}
              onClick={() => setRightTab('xsec')}
            >
              3D Stack
            </button>
          </div>

          {rightTab === 'verify' && (
            <GDSVerificationPanel
              suiteResult={suiteResult}
              focusedViolation={focusedViolation}
              onFocusViolation={(v) => setFocusedViolation(v)}
              onRunVerification={() => notify('Recomputed all supported verification checks from current layout polygons.')}
              checkDensity={effectiveCheckDensity}
              densityRequired={Boolean(db?.metadata?.requireCmpDensity)}
              onToggleDensity={setCheckDensity}
              onInsertCmpFill={handleInsertCmpFill}
              onClearCmpFill={handleClearCmpFill}
              onExportGdsBinary={handleExportGdsBinary}
              onExportEduJson={handleExportEduJson}
              onShowReadinessReport={() => setReportOpen(true)}
            />
          )}

          {rightTab === 'inspect' && (
            <div className="gds-panel-section" data-testid="gds-properties-panel">
              <div className="gds-panel-title">
                <span>{selectedShape ? `Shape: ${selectedShape.sourceShapeId}` : 'Layout Summary'}</span>
                {selectedShape?.isTopLevel && (
                  <button
                    type="button"
                    className="gds-mini-btn gds-mini-btn--danger"
                    onClick={handleDeleteSelected}
                    data-testid="gds-delete-shape-btn"
                  >
                    Delete
                  </button>
                )}
              </div>

              <label className="gds-field-label" style={{ marginBottom: '0.5rem' }}>
                <span>Inspect Cell Shape</span>
                <select
                  className="gds-field-input"
                  data-testid="gds-shape-selector"
                  value={selectedShapeId || ''}
                  onChange={(e) => setSelectedShapeId(e.target.value || null)}
                >
                  <option value="">-- Select shape in {activeCellName || db.topCell} --</option>
                  {flatLayout.shapes.map((sh) => (
                    <option key={sh.id} value={sh.id}>
                      {sh.sourceShapeId} ({sh.layerKey}/D{sh.datatype})
                    </option>
                  ))}
                </select>
              </label>

              <details className="gds-quick-via-details">
                <summary className="gds-quick-via-summary">
                  + Insert Via by Center DBU ({activeViaLayer})
                </summary>
                <div className="gds-quick-via-row">
                  <input
                    type="number"
                    step={gridDbu}
                    className="gds-field-input gds-field-input--compact"
                    value={quickViaX}
                    onChange={(e) => setQuickViaX(Number(e.target.value) || 0)}
                    data-testid="gds-quick-via-x"
                    aria-label="Via center X in DBU"
                  />
                  <input
                    type="number"
                    step={gridDbu}
                    className="gds-field-input gds-field-input--compact"
                    value={quickViaY}
                    onChange={(e) => setQuickViaY(Number(e.target.value) || 0)}
                    data-testid="gds-quick-via-y"
                    aria-label="Via center Y in DBU"
                  />
                  <button
                    type="button"
                    className="gds-mini-btn"
                    data-testid="gds-quick-via-btn"
                    onClick={() => handleAddVia(quickViaX, quickViaY)}
                  >
                    Insert {activeViaLayer}
                  </button>
                </div>
              </details>

              {selectedShape ? (
                <>
                  <div className="gds-inspector-meta">
                    Cell: <code>{selectedShape.sourceCell}</code> · Type: <code>{selectedShape.type}</code><br />
                    Width × Height: <strong>{dbuToUm(selectedShape.bbox.width, dbuPerUm)} × {dbuToUm(selectedShape.bbox.height, dbuPerUm)} µm</strong><br />
                    Exact Area: <strong>{dbu2ToUm2(selectedShape.areaDbu2, dbuPerUm)} µm²</strong> ({selectedShape.areaDbu2.toLocaleString()} DBU²)
                  </div>

                  {!selectedShape.isTopLevel ? (
                    <div style={{ fontSize: '0.73rem', color: '#fde68a' }}>
                      Read-only flattened instance shape. Switch to cell <code>{selectedShape.sourceCell}</code> in Hierarchy to edit.
                    </div>
                  ) : (
                    <>
                      <div className="gds-form-grid">
                        <label className="gds-field-label">
                          <span>Layer</span>
                          <select
                            className="gds-field-input"
                            value={selectedShape.layerKey}
                            onChange={(e) => handleUpdateSelectedRect('layerKey', e.target.value)}
                          >
                            {Object.keys(EDU_LAYER_STACK).map((k) => (
                              <option key={k} value={k}>{k}</option>
                            ))}
                          </select>
                        </label>

                        <label className="gds-field-label">
                          <span>Datatype</span>
                          <select
                            className="gds-field-input"
                            value={selectedShape.datatype}
                            onChange={(e) => handleUpdateSelectedRect('datatype', e.target.value)}
                            data-testid="gds-edit-datatype"
                          >
                            <option value={0}>0 (Drawing Mask)</option>
                            <option value={20}>20 (Pin / Non-Mask)</option>
                          </select>
                        </label>

                        {selectedShape.rawShape?.type === 'rect' && (
                          <>
                            {['x1', 'y1', 'x2', 'y2'].map((coordKey) => (
                              <label key={coordKey} className="gds-field-label">
                                <span>{coordKey} (DBU, {1000 / dbuPerUm} nm each)</span>
                                <input
                                  type="number"
                                  step={gridDbu}
                                  className="gds-field-input"
                                  value={selectedShape.rawShape[coordKey]}
                                  onChange={(e) => handleUpdateSelectedRect(coordKey, e.target.value)}
                                  data-testid={`gds-edit-${coordKey}`}
                                />
                              </label>
                            ))}
                          </>
                        )}
                      </div>
                      {selectedShape.rawShape?.type !== 'rect' && (
                        <div className="gds-hier-meta">
                          Path / Polygon vertices are inspected visually and via layer/datatype above; drag on canvas or arrow-nudge to reposition.
                        </div>
                      )}
                    </>
                  )}
                </>
              ) : (
                <div style={{ fontSize: '0.76rem', color: '#cbd5e1', lineHeight: 1.5 }}>
                  Click any shape on the canvas to inspect exact DBU/µm coordinates, polygon area, layer/datatype, or edit geometry.<br />
                  Flat shapes: <strong>{flatLayout.shapes.length}</strong> · BBox: <strong>{dbuToUm(flatLayout.bbox.width, dbuPerUm)} × {dbuToUm(flatLayout.bbox.height, dbuPerUm)} µm</strong>.
                </div>
              )}
            </div>
          )}

          {rightTab === 'xsec' && (
            <GDSCrossSectionView
              presentLayers={presentLayers}
              selectedLayerKey={selectedShape?.layerKey || activeLayerKey}
              onSelectLayer={(lk) => setActiveLayerKey(lk)}
            />
          )}
        </aside>
      </div>

      {/* Non-shifting Floating Notification Toast */}
      {toastMsg && (
        <div className="gds-toast" role="status" aria-live="polite">
          {toastMsg}
        </div>
      )}

      {/* Educational Tape-Out Readiness Report Modal */}
      {reportModalText && (
          <dialog
            ref={reportRef}
            onCancel={() => setReportOpen(false)}
            className="gds-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="gds-report-modal-title"
            onClick={(e) => {
              if (e.target !== e.currentTarget) return;
              const box = e.currentTarget.getBoundingClientRect();
              if (e.clientX < box.left || e.clientX > box.right || e.clientY < box.top || e.clientY > box.bottom)
                setReportOpen(false);
            }}
          >
            <div className="gds-modal__header">
              <h3 id="gds-report-modal-title">Educational Tape-Out Readiness Report</h3>
              <button type="button" className="gds-btn" onClick={() => setReportOpen(false)}>Close</button>
            </div>
            <div className="gds-modal__body">
              <pre tabIndex={0} className="gds-modal__pre">{reportModalText}</pre>
            </div>
            <div className="gds-modal__footer">
              <button type="button" className="gds-btn" onClick={handleCopyReport}>
                Copy Report
              </button>
              <button
                type="button"
                className="gds-btn gds-btn--primary"
                onClick={() => downloadBlob(reportModalText, `${db.topCell || 'layout'}-readiness-report.md`, 'text/markdown')}
              >
                Download .md Report
              </button>
            </div>
          </dialog>
      )}
    </div>
  );
}
