/**
 * GDSIntroChallenge.jsx
 * =====================
 * Interactive Level 1 (gds-1): What is GDSII & OASIS?
 * Combines live GDSCanvas hierarchy/transform inspection, live binary GDSII record
 * stream disassembly from pure JS `exportLayoutToGdsBinary`, coordinate/AREF
 * calculations, and format scope questions validated by `validateGDSIntro`.
 */

import React, { useMemo, useState } from 'react';
import {
  validateGDSIntro,
  CORRECT_GDS_CONTENTS_ID,
  CORRECT_OASIS_ID,
} from './validators/validateGDSIntro.js';
import { EDU_LAYER_STACK, dbuToUm } from '../../engine/gds/gdsTechnology.js';
import { flattenLayout } from '../../engine/gds/gdsHierarchy.js';
import { exportLayoutToGdsBinary, importGdsBinaryToLayout } from '../../engine/gds/gdsStreamBinary.js';
import { createBasicHierarchyPreset } from '../../engine/gds/gdsPresets.js';
import GDSCanvas from '../../pages/GDSStudioPage/components/GDSCanvas.jsx';
import '../../pages/GDSStudioPage/GDSStudioPage.css';
import '../rtl/RTLCombSeqChallenge.css';
import '../rtl/RTLDFFChallenge.css';
import '../rtl/RTLMuxChallenge.css';
import './GDSIntroChallenge.css';

const GDS_RECORD_NAMES = {
  0x00: 'HEADER',
  0x01: 'BGNLIB',
  0x02: 'LIBNAME',
  0x03: 'UNITS',
  0x04: 'ENDLIB',
  0x05: 'BGNSTR',
  0x06: 'STRNAME',
  0x07: 'ENDSTR',
  0x08: 'BOUNDARY',
  0x09: 'PATH',
  0x0a: 'SREF',
  0x0b: 'AREF',
  0x0c: 'TEXT',
  0x0d: 'LAYER',
  0x0e: 'DATATYPE',
  0x0f: 'WIDTH',
  0x10: 'XY',
  0x11: 'ENDEL',
  0x12: 'SNAME',
  0x13: 'COLROW',
  0x16: 'TEXTTYPE',
  0x19: 'STRING',
  0x1a: 'STRANS',
  0x1c: 'ANGLE',
  0x21: 'PATHTYPE',
};

function disassembleGdsHeaderRecords(bytes, limit = 28) {
  if (!bytes || bytes.length < 4) return [];
  const dv = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const rows = [];
  let offset = 0;
  let count = 0;
  while (offset + 4 <= bytes.length && count < limit) {
    const recLen = dv.getUint16(offset, false);
    const recType = bytes[offset + 2];
    const dataType = bytes[offset + 3];
    if (recLen < 4 || offset + recLen > bytes.length) break;
    const name = GDS_RECORD_NAMES[recType] || `REC_0x${recType.toString(16)}`;
    let summary = `${recLen}B`;
    if (dataType === 0x06 && recLen > 4) {
      let str = '';
      for (let i = offset + 4; i < offset + recLen; i++) {
        if (bytes[i] !== 0) str += String.fromCharCode(bytes[i]);
      }
      summary = `"${str}"`;
    } else if (recType === 0x00 && recLen >= 6) {
      summary = `Version v${dv.getInt16(offset + 4, false)}`;
    } else if (recType === 0x0d && recLen >= 6) {
      summary = `Layer ${dv.getInt16(offset + 4, false)}`;
    } else if (recType === 0x0e && recLen >= 6) {
      summary = `Datatype ${dv.getInt16(offset + 4, false)}`;
    } else if (recType === 0x13 && recLen >= 8) {
      summary = `Cols=${dv.getInt16(offset + 4, false)}, Rows=${dv.getInt16(offset + 6, false)}`;
    } else if (recType === 0x10) {
      summary = `${Math.floor((recLen - 4) / 8)} XY pair(s)`;
    }
    rows.push({
      offset: `0x${offset.toString(16).padStart(4, '0')}`,
      name,
      summary,
    });
    offset += recLen;
    count++;
  }
  return rows;
}

export default function GDSIntroChallenge({ onVerify }) {
  const [viewTab, setViewTab] = useState('canvas'); // 'canvas' | 'records'
  const [selectedShapeId, setSelectedShapeId] = useState(null);
  const [activeTool, setActiveTool] = useState('select');
  const [fitTrigger, setFitTrigger] = useState(0);
  const [transformedX1Um, setTransformedX1Um] = useState('');
  const [arefCount, setArefCount] = useState('');
  const [gdsContentsConcept, setGdsContentsConcept] = useState('');
  const [oasisConcept, setOasisConcept] = useState('');
  const [validationResult, setValidationResult] = useState(null);

  const presetDb = useMemo(() => createBasicHierarchyPreset(), []);
  const flatLayout = useMemo(() => flattenLayout(presetDb), [presetDb]);

  const binaryInfo = useMemo(() => {
    const bytes = exportLayoutToGdsBinary(presetDb);
    const decoded = importGdsBinaryToLayout(bytes);
    const decodedFlat = flattenLayout(decoded.db);
    return {
      byteLength: bytes.length,
      records: disassembleGdsHeaderRecords(bytes, 34),
      decodedShapeCount: decodedFlat.shapes.length,
      roundTripMatch: decodedFlat.shapes.length === flatLayout.shapes.length,
    };
  }, [presetDb, flatLayout.shapes.length]);

  const visibleLayers = useMemo(() => {
    const m = {};
    Object.keys(EDU_LAYER_STACK).forEach((k) => { m[k] = true; });
    return m;
  }, []);

  const rot90M1 = useMemo(
    () => flatLayout.shapes.find((s) => s.sourceCell === 'LEAF_CELL' && s.id.includes('U_ROT90') && s.layerKey === 'M1'),
    [flatLayout]
  );

  const selectedShape = useMemo(
    () => flatLayout.shapes.find((s) => s.id === selectedShapeId) || rot90M1 || null,
    [flatLayout, selectedShapeId, rot90M1]
  );

  const handleSubmit = (e) => {
    e.preventDefault();
    const result = validateGDSIntro({
      transformedX1Um,
      arefCount,
      gdsContentsConcept,
      oasisConcept,
    });
    setValidationResult(result);
    if (result.passed && onVerify) {
      onVerify(result);
    }
  };

  return (
    <div className="gds-intro-challenge">
      {/* Engineering Context Box */}
      <div className="combseq-concept-box">
        <h3 className="combseq-heading">
          📜 GDSII &amp; OASIS: From Digital Blocks to Binary Photolithography Masks
        </h3>
        <p className="combseq-desc">
          After Floorplanning, Placement, CTS, and Routing close timing and wires, Physical Design hands off a
          <strong> 2D geometric mask stream</strong> — historically <strong>GDSII v6.0</strong> or modern compressed <strong>OASIS</strong>.
          GDSII stores integer-grid <code>BOUNDARY</code> polygons, <code>PATH</code> centerlines, <code>TEXT</code> labels,
          and hierarchical references (<code>SREF</code> single instances and <code>AREF</code> regular arrays) under explicit
          database units (here <code>1 DBU = 1 nm = 0.001 &micro;m</code> under synthetic profile <code>PDPlayground-Edu130</code>).
          It never carries Liberty timing, SDC clocks, or Verilog behavioral code.
        </p>
      </div>

      {/* Interactive Hierarchy & Binary Stream Inspector */}
      <div className="card combseq-card">
        <div className="gds-intro-header">
          <div>
            <span className="badge badge--available">Interactive GDSII Stream Inspector</span>
            <span className="gds-intro-meta">
              Library: <code>{presetDb.libraryName}</code> &middot; Top Cell: <code>{presetDb.topCell}</code> &middot;{' '}
              Flattened Shapes: <strong>{flatLayout.shapes.length}</strong> &middot; Binary Size: <strong>{binaryInfo.byteLength} bytes</strong>
            </span>
          </div>
          <div className="gds-intro-tabs" role="tablist" aria-label="GDS inspector view mode">
            <button
              type="button"
              role="tab"
              aria-selected={viewTab === 'canvas'}
              className={`gds-intro-tab ${viewTab === 'canvas' ? 'active' : ''}`}
              onClick={() => setViewTab('canvas')}
            >
              🗺️ 2D Hierarchy Canvas
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={viewTab === 'records'}
              className={`gds-intro-tab ${viewTab === 'records' ? 'active' : ''}`}
              onClick={() => setViewTab('records')}
            >
              🧾 Live Binary GDSII Records
            </button>
          </div>
        </div>

        {viewTab === 'canvas' ? (
          <div className="gds-intro-viewport-grid">
            <div className="gds-intro-canvas-frame">
              <div className="gds-intro-canvas-controls">
                <button
                  type="button"
                  className={`gds-intro-mini-btn ${activeTool === 'select' ? 'active' : ''}`}
                  onClick={() => setActiveTool('select')}
                >
                  ↖ Select
                </button>
                <button
                  type="button"
                  className={`gds-intro-mini-btn ${activeTool === 'ruler' ? 'active' : ''}`}
                  onClick={() => setActiveTool('ruler')}
                >
                  📏 Ruler
                </button>
                <button
                  type="button"
                  className="gds-intro-mini-btn"
                  onClick={() => setFitTrigger((v) => v + 1)}
                >
                  ⊡ Fit Layout
                </button>
                <span className="gds-intro-hint">Click any flattened polygon (or <code>U_ROT90</code>) to read its exact transformed DBU/&micro;m coordinates.</span>
              </div>
              <div className="gds-intro-svg-box">
                <GDSCanvas
                  flatLayout={flatLayout}
                  visibleLayers={visibleLayers}
                  showGrid={true}
                  showInstances={true}
                  showTexts={true}
                  showHudFit={false}
                  activeTool={activeTool}
                  selectedShapeId={selectedShape?.id || null}
                  onSelectShape={(sh) => setSelectedShapeId(sh ? sh.id : null)}
                  fitTrigger={fitTrigger}
                />
              </div>
            </div>

            <div className="gds-intro-inspector-side">
              <h4 className="gds-intro-side-title">Hierarchy Instances in <code>CHIP_HIER_TOP</code></h4>
              <ul className="gds-intro-inst-list">
                <li><code>U_ORIG</code> &rarr; <code>LEAF_CELL</code> at (0.30, 0.50) &micro;m, 0&deg;</li>
                <li><code>U_ROT90</code> &rarr; <code>LEAF_CELL</code> at (1.60, 0.50) &micro;m, <strong>+90&deg; CCW</strong></li>
                <li><code>U_MX</code> &rarr; <code>LEAF_CELL</code> at (1.85, 1.20) &micro;m, <strong>Mirror-X</strong></li>
                <li><code>U_ARRAY</code> &rarr; <code>AREF LEAF_CELL</code>, <code>COLROW = 2 &times; 2</code> (pitch 0.80 &micro;m)</li>
              </ul>

              {selectedShape && (
                <div className="gds-intro-selected-box" data-testid="gds1-selected-info">
                  <div className="gds-intro-selected-hdr">Selected Polygon Inspector</div>
                  <div><strong>ID:</strong> <code>{selectedShape.id}</code></div>
                  <div><strong>Layer / Purpose:</strong> {selectedShape.layerKey} (L{selectedShape.gdsLayer}/D{selectedShape.datatype})</div>
                  <div><strong>Origin Cell:</strong> <code>{selectedShape.sourceCell}</code></div>
                  <div>
                    <strong>BBox (&micro;m):</strong> ({dbuToUm(selectedShape.bbox.x1).toFixed(3)}, {dbuToUm(selectedShape.bbox.y1).toFixed(3)}) &rarr; ({dbuToUm(selectedShape.bbox.x2).toFixed(3)}, {dbuToUm(selectedShape.bbox.y2).toFixed(3)})
                  </div>
                  <div>
                    <strong>BBox (DBU):</strong> ({selectedShape.bbox.x1}, {selectedShape.bbox.y1}) &rarr; ({selectedShape.bbox.x2}, {selectedShape.bbox.y2})
                  </div>
                </div>
              )}
            </div>
          </div>
        ) : (
          <div className="gds-stream-box" data-testid="gds1-binary-disassembly">
            <div className="gds-stream-summary">
              Decoded straight from generated <code>.gds</code> binary buffer ({binaryInfo.byteLength} bytes) &middot;{' '}
              Binary round-trip match: <strong>{binaryInfo.roundTripMatch ? `VERIFIED (${binaryInfo.decodedShapeCount} shapes)` : 'MISMATCH'}</strong>
            </div>
            <div className="gds-stream-records">
              {binaryInfo.records.map((r, i) => (
                <div key={`${r.offset}-${i}`} className="gds-stream-row">
                  <span className="gds-stream-off">{r.offset}</span>
                  <span className="gds-stream-name">{r.name}</span>
                  <span className="gds-stream-val">{r.summary}</span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Step 1: Coordinate Transform & AREF Multiplicity */}
      <div className="dff-challenge__concept-section" data-testid="gds1-transform-panel">
        <h4 className="dff-challenge__section-title">
          📐 Step 1: Coordinate Transformation &amp; AREF Hierarchy Math
        </h4>
        <div className="mux-quiz-prompt">
          In <code>LEAF_CELL</code>, rectangle <code>LEAF_M1_A</code> spans <code>x = [0, 500]</code>, <code>y = [0, 220]</code> DBU
          (at <code>1 DBU = 1 nm = 0.001 &micro;m</code>). Instance <code>U_ROT90</code> places <code>LEAF_CELL</code> at origin
          <code>(1600, 500)</code> DBU with counterclockwise rotation <code>&theta; = +90&deg;</code> (<code>x' = x_0 - y</code>, <code>y' = y_0 + x</code>).
        </div>

        <div className="gds-intro-inputs-grid">
          <label className="gds-intro-input-card">
            <span className="gds-intro-input-label">
              1a. Minimum transformed <code>x1</code> of <code>U_ROT90/LEAF_M1_A</code> (in &micro;m):
            </span>
            <input
              type="number"
              step="0.01"
              className="gds-intro-number-input"
              data-testid="gds1-x1-input"
              placeholder="e.g. 1.38"
              value={transformedX1Um}
              onChange={(e) => setTransformedX1Um(e.target.value)}
            />
            <span className="gds-intro-input-help">
              Tip: Rotate <code>y_max = 220</code> by +90&deg;, add <code>x_0 = 1600</code> DBU, divide by <code>1000</code>.
            </span>
          </label>

          <label className="gds-intro-input-card">
            <span className="gds-intro-input-label">
              1b. How many copies of <code>LEAF_CELL</code> does <code>U_ARRAY</code> (<code>COLROW 2 &times; 2</code>) expand into?
            </span>
            <input
              type="number"
              step="1"
              min="1"
              className="gds-intro-number-input"
              data-testid="gds1-aref-input"
              placeholder="e.g. 4"
              value={arefCount}
              onChange={(e) => setArefCount(e.target.value)}
            />
            <span className="gds-intro-input-help">
              Check the 2D Hierarchy Canvas or binary <code>AREF</code> record above.
            </span>
          </label>
        </div>
      </div>

      {/* Step 2: GDS Contents Scope */}
      <div className="dff-challenge__concept-section">
        <h4 className="dff-challenge__section-title">
          🔬 Step 2: What Exactly Is Stored in a GDSII File?
        </h4>
        <div className="mux-quiz-prompt">
          Which physical design collateral does a binary GDSII stream strictly encode?
        </div>

        <div className="mux-quiz-options-group" role="radiogroup" aria-label="GDS contents question">
          <label className={`mux-quiz-option ${gdsContentsConcept === CORRECT_GDS_CONTENTS_ID ? 'selected' : ''}`}>
            <input
              type="radio"
              name="gdsContentQuiz"
              value={CORRECT_GDS_CONTENTS_ID}
              checked={gdsContentsConcept === CORRECT_GDS_CONTENTS_ID}
              onChange={(e) => setGdsContentsConcept(e.target.value)}
            />
            <span className="mux-quiz-letter">A</span>
            <span className="mux-quiz-text">
              <strong>Pure 2D mask geometry, layer/datatype integers, and SREF/AREF cell hierarchy:</strong> BOUNDARY polygons, PATH centerlines, and optional TEXT labels. Liberty timing (.lib), SDC constraints, and Verilog netlists live outside GDSII.
            </span>
          </label>

          <label className={`mux-quiz-option ${gdsContentsConcept === 'opt-contains-c-code' ? 'selected' : ''}`}>
            <input
              type="radio"
              name="gdsContentQuiz"
              value="opt-contains-c-code"
              checked={gdsContentsConcept === 'opt-contains-c-code'}
              onChange={(e) => setGdsContentsConcept(e.target.value)}
            />
            <span className="mux-quiz-letter">B</span>
            <span className="mux-quiz-text">
              <strong>Compiled Liberty delay tables and Verilog RTL:</strong> GDSII acts as an archive of timing libraries and behavioral code.
            </span>
          </label>
        </div>
      </div>

      {/* Step 3: OASIS Evolution */}
      <div className="dff-challenge__concept-section">
        <h4 className="dff-challenge__section-title">
          📦 Step 3: Modern Evolution — GDSII vs OASIS
        </h4>
        <div className="mux-quiz-prompt">
          Why did foundries and EDA tools largely migrate multi-billion-polygon chips from GDSII to OASIS?
        </div>

        <div className="mux-quiz-options-group" role="radiogroup" aria-label="OASIS question">
          <label className={`mux-quiz-option ${oasisConcept === CORRECT_OASIS_ID ? 'selected' : ''}`}>
            <input
              type="radio"
              name="oasisQuiz"
              value={CORRECT_OASIS_ID}
              checked={oasisConcept === CORRECT_OASIS_ID}
              onChange={(e) => setOasisConcept(e.target.value)}
            />
            <span className="mux-quiz-letter">A</span>
            <span className="mux-quiz-text">
              <strong>Lossless ~10&times; compression via modal variables, relative integer offsets, and trapezoid/rectangle primitives:</strong> Shrinks 100+ GB mask files dramatically without sacrificing geometric precision.
            </span>
          </label>

          <label className={`mux-quiz-option ${oasisConcept === 'opt-oasis-lossy' ? 'selected' : ''}`}>
            <input
              type="radio"
              name="oasisQuiz"
              value="opt-oasis-lossy"
              checked={oasisConcept === 'opt-oasis-lossy'}
              onChange={(e) => setOasisConcept(e.target.value)}
            />
            <span className="mux-quiz-letter">B</span>
            <span className="mux-quiz-text">
              <strong>Lossy approximation that drops small shapes:</strong> OASIS discards short interconnect paths below 1 &micro;m to reduce byte size.
            </span>
          </label>
        </div>
      </div>

      {validationResult && (
        <div
          className={`level-page__feedback ${validationResult.passed ? 'level-page__feedback--success' : 'level-page__feedback--error'}`}
          data-testid="gds1-feedback"
        >
          <strong>{validationResult.passed ? '✓ GDSII Format & Transform Certified!' : '⚠️ Check Calculation / Selections:'}</strong>{' '}
          {validationResult.feedback}
        </div>
      )}

      <div style={{ marginTop: '1.5rem', textAlign: 'center' }}>
        <button type="button" className="btn btn--primary btn--lg" data-testid="gds1-verify-btn" onClick={handleSubmit}>
          📜 Verify GDSII Hierarchy &amp; Coordinates
        </button>
      </div>
    </div>
  );
}
