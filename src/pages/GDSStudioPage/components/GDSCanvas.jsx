/**
 * GDSCanvas.jsx
 * ==============
 * Interactive SVG 2D Layout Viewport for the GDS Layout & Verification Studio.
 * Supports zoom/pan (wheel around cursor), fit-to-layout, grid overlay, cursor readout (um + DBU),
 * layer visibility, click-to-select, pointer shape move with single drag-end undo commit,
 * add rect/via tools, calibrated distance ruler, and violation highlight markers.
 */

import React, { useEffect, useRef, useState } from 'react';
import { EDU_LAYER_STACK, dbuToUm, snapDbuToGrid } from '../../../engine/gds/gdsTechnology.js';
import { pointInPolygon } from '../../../engine/gds/gdsGeometry.js';

export default function GDSCanvas({
  flatLayout,
  visibleLayers,
  showGrid = true,
  showInstances = true,
  showTexts = true,
  showHudFit = true,
  activeTool = 'select', // 'select' | 'pan' | 'ruler' | 'rect' | 'via'
  activeLayerKey = 'M1',
  gridDbu = 5,
  dbuPerUm = 1000,
  selectedShapeId = null,
  focusedViolation = null,
  violations = [],
  onSelectShape,
  onAddRect,
  onAddVia,
  onMoveShapeDelta,
  onCommitDrag,
  fitTrigger = 0,
}) {
  const containerRef = useRef(null);
  const svgWrapRef = useRef(null);
  const [viewBox, setViewBox] = useState({ x: -300, y: -300, w: 6600, h: 5200 });
  const [cursorDbu, setCursorDbu] = useState({ x: 0, y: 0 });
  const [isPanning, setIsPanning] = useState(false);
  const [panStartScreen, setPanStartScreen] = useState(null);
  const [panStartBox, setPanStartBox] = useState(null);
  const [draggingShape, setDraggingShape] = useState(null);
  const [drawStartDbu, setDrawStartDbu] = useState(null);
  const [drawCurrentDbu, setDrawCurrentDbu] = useState(null);
  const [rulerStart, setRulerStart] = useState(null);
  const [rulerEnd, setRulerEnd] = useState(null);

  const bbox = flatLayout?.bbox || { x1: 0, y1: 0, x2: 4000, y2: 3000, width: 4000, height: 3000 };

  const fitToLayout = () => {
    const padX = Math.max(300, Math.round(bbox.width * 0.14));
    const padY = Math.max(300, Math.round(bbox.height * 0.14));
    setViewBox({
      x: bbox.x1 - padX,
      y: -(bbox.y2 + padY),
      w: Math.max(800, bbox.width + padX * 2),
      h: Math.max(800, bbox.height + padY * 2),
    });
  };

  useEffect(() => {
    fitToLayout();
  }, [flatLayout?.topCell, fitTrigger]);

  // Center on focused violation when user clicks a violation item
  useEffect(() => {
    if (!focusedViolation?.location) return;
    const rawX = focusedViolation.location.xUm ?? focusedViolation.location.x;
    const rawY = focusedViolation.location.yUm ?? focusedViolation.location.y;
    if (!Number.isFinite(rawX) || !Number.isFinite(rawY)) return;
    const cx = Math.round(rawX * dbuPerUm);
    const cy = Math.round(rawY * dbuPerUm);
    setViewBox((prev) => {
      const spanW = Math.min(prev.w, 1600);
      const spanH = Math.min(prev.h, 1200);
      return {
        x: cx - spanW / 2,
        y: -(cy + spanH / 2),
        w: spanW,
        h: spanH,
      };
    });
  }, [focusedViolation, dbuPerUm]);

  const screenToDbu = (clientX, clientY) => {
    const rect = svgWrapRef.current?.getBoundingClientRect();
    if (!rect || rect.width <= 0 || rect.height <= 0) return { x: 0, y: 0 };
    const nx = (clientX - rect.left) / rect.width;
    const ny = (clientY - rect.top) / rect.height;
    const svgX = viewBox.x + nx * viewBox.w;
    const svgY = viewBox.y + ny * viewBox.h;
    // Note: world Y is inverted (`svgY = -worldY`) so standard layout coordinates grow UPWARD cleanly
    return {
      x: snapDbuToGrid(svgX, gridDbu),
      y: snapDbuToGrid(-svgY, gridDbu),
    };
  };

  const handleZoom = (factor, anchorClientX = null, anchorClientY = null) => {
    const rect = svgWrapRef.current?.getBoundingClientRect();
    setViewBox((prev) => {
      const nw = Math.max(250, Math.min(40000, prev.w * factor));
      const nh = Math.max(250, Math.min(40000, prev.h * factor));
      if (rect && anchorClientX !== null && anchorClientY !== null && rect.width > 0 && rect.height > 0) {
        const nx = Math.max(0, Math.min(1, (anchorClientX - rect.left) / rect.width));
        const ny = Math.max(0, Math.min(1, (anchorClientY - rect.top) / rect.height));
        return {
          x: prev.x + nx * (prev.w - nw),
          y: prev.y + ny * (prev.h - nh),
          w: nw,
          h: nh,
        };
      }
      return {
        x: prev.x + (prev.w - nw) / 2,
        y: prev.y + (prev.h - nh) / 2,
        w: nw,
        h: nh,
      };
    });
  };

  // Non-passive wheel listener avoids browser warnings and zooms smoothly around cursor
  useEffect(() => {
    const el = svgWrapRef.current;
    if (!el) return undefined;
    const onWheel = (e) => {
      e.preventDefault();
      handleZoom(e.deltaY < 0 ? 0.85 : 1.18, e.clientX, e.clientY);
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, []);

  const handleMouseDown = (e) => {
    const dbuPt = screenToDbu(e.clientX, e.clientY);

    if (activeTool === 'pan' || e.button === 1 || (e.button === 0 && e.shiftKey)) {
      setIsPanning(true);
      setPanStartScreen({ x: e.clientX, y: e.clientY });
      setPanStartBox(viewBox);
      return;
    }

    if (activeTool === 'via') {
      if (onAddVia) onAddVia(dbuPt.x, dbuPt.y);
      return;
    }

    if (activeTool === 'rect') {
      setDrawStartDbu(dbuPt);
      setDrawCurrentDbu(dbuPt);
      return;
    }

    if (activeTool === 'ruler') {
      if (!rulerStart || (rulerStart && rulerEnd)) {
        setRulerStart(dbuPt);
        setRulerEnd(null);
      } else {
        setRulerEnd(dbuPt);
      }
      return;
    }

    if (activeTool === 'select') {
      // Top-most visible shape under cursor (prefer higher zOrder)
      const candidates = (flatLayout?.shapes || [])
        .filter((s) => visibleLayers[s.layerKey] !== false && pointInPolygon(dbuPt, s.points, true))
        .sort((a, b) => (EDU_LAYER_STACK[b.layerKey]?.zOrder || 0) - (EDU_LAYER_STACK[a.layerKey]?.zOrder || 0));

      if (candidates.length > 0) {
        const hit = candidates[0];
        if (onSelectShape) onSelectShape(hit);
        if (hit.isTopLevel && onMoveShapeDelta) {
          setDraggingShape({ sourceShapeId: hit.sourceShapeId, startPt: dbuPt, moved: false });
        }
      } else {
        if (onSelectShape) onSelectShape(null);
        // Empty space click-drag pans cleanly
        setIsPanning(true);
        setPanStartScreen({ x: e.clientX, y: e.clientY });
        setPanStartBox(viewBox);
      }
    }
  };

  const handleMouseMove = (e) => {
    const dbuPt = screenToDbu(e.clientX, e.clientY);
    setCursorDbu(dbuPt);

    if (isPanning && panStartScreen && panStartBox && svgWrapRef.current) {
      const rect = svgWrapRef.current.getBoundingClientRect();
      const dxPx = e.clientX - panStartScreen.x;
      const dyPx = e.clientY - panStartScreen.y;
      setViewBox({
        ...panStartBox,
        x: panStartBox.x - (dxPx / Math.max(1, rect.width)) * panStartBox.w,
        y: panStartBox.y - (dyPx / Math.max(1, rect.height)) * panStartBox.h,
      });
      return;
    }

    if (activeTool === 'rect' && drawStartDbu) {
      setDrawCurrentDbu(dbuPt);
    }

    if (activeTool === 'ruler' && rulerStart && !rulerEnd) {
      setRulerEnd(null);
    }

    if (draggingShape && onMoveShapeDelta) {
      const dx = dbuPt.x - draggingShape.startPt.x;
      const dy = dbuPt.y - draggingShape.startPt.y;
      if (dx !== 0 || dy !== 0) {
        onMoveShapeDelta(draggingShape.sourceShapeId, dx, dy);
        setDraggingShape({ ...draggingShape, startPt: dbuPt, moved: true });
      }
    }
  };

  const handleMouseUp = () => {
    if (isPanning) {
      setIsPanning(false);
      setPanStartScreen(null);
      setPanStartBox(null);
    }
    if (draggingShape) {
      if (draggingShape.moved && onCommitDrag) {
        onCommitDrag();
      }
      setDraggingShape(null);
    }
    if (activeTool === 'rect' && drawStartDbu && drawCurrentDbu) {
      const x1 = Math.min(drawStartDbu.x, drawCurrentDbu.x);
      const y1 = Math.min(drawStartDbu.y, drawCurrentDbu.y);
      const x2 = Math.max(drawStartDbu.x, drawCurrentDbu.x);
      const y2 = Math.max(drawStartDbu.y, drawCurrentDbu.y);
      if (x2 - x1 >= 20 && y2 - y1 >= 20 && onAddRect) {
        onAddRect(activeLayerKey, x1, y1, x2, y2);
      }
      setDrawStartDbu(null);
      setDrawCurrentDbu(null);
    }
  };

  const sortedShapes = [...(flatLayout?.shapes || [])]
    .filter((s) => visibleLayers[s.layerKey] !== false)
    .sort((a, b) => (EDU_LAYER_STACK[a.layerKey]?.zOrder || 0) - (EDU_LAYER_STACK[b.layerKey]?.zOrder || 0));

  const rulerP2 = rulerEnd || (activeTool === 'ruler' && rulerStart ? cursorDbu : null);
  const rulerDistUm = rulerStart && rulerP2
    ? dbuToUm(Math.hypot(rulerP2.x - rulerStart.x, rulerP2.y - rulerStart.y), dbuPerUm)
    : 0;
  const rulerDxUm = rulerStart && rulerP2 ? dbuToUm(Math.abs(rulerP2.x - rulerStart.x), dbuPerUm) : 0;
  const rulerDyUm = rulerStart && rulerP2 ? dbuToUm(Math.abs(rulerP2.y - rulerStart.y), dbuPerUm) : 0;

  const gridStepDbu = viewBox.w > 8000 ? 500 : viewBox.w > 3000 ? 200 : 100;
  const fitSpanW = Math.max(800, bbox.width + Math.max(300, Math.round(bbox.width * 0.14)) * 2);
  const zoomPct = Math.round((fitSpanW / Math.max(1, viewBox.w)) * 100);
  const cursorStyle = isPanning
    ? 'grabbing'
    : draggingShape
    ? 'move'
    : activeTool === 'pan'
    ? 'grab'
    : (activeTool === 'rect' || activeTool === 'via' || activeTool === 'ruler')
    ? 'crosshair'
    : 'default';

  return (
    <div className="gds-canvas-wrap" ref={containerRef} role="region" aria-label="GDS 2D mask layout canvas" data-testid="gds-canvas">
      <div
        className="gds-svg-stage"
        ref={svgWrapRef}
        style={{ cursor: cursorStyle }}
        onMouseDown={handleMouseDown}
        onMouseMove={handleMouseMove}
        onMouseUp={handleMouseUp}
        onMouseLeave={handleMouseUp}
      >
        <svg
          className="gds-svg-viewport"
          viewBox={`${viewBox.x} ${viewBox.y} ${viewBox.w} ${viewBox.h}`}
          preserveAspectRatio="xMidYMid meet"
        >
          <defs>
            <pattern id="gds-minor-grid" width={gridStepDbu} height={gridStepDbu} patternUnits="userSpaceOnUse">
              <path d={`M ${gridStepDbu} 0 L 0 0 0 ${gridStepDbu}`} fill="none" stroke="#1e293b" strokeWidth={viewBox.w / 900} />
            </pattern>
          </defs>

          {/* Grid Background */}
          {showGrid && (
            <rect
              x={viewBox.x - viewBox.w}
              y={viewBox.y - viewBox.h}
              width={viewBox.w * 3}
              height={viewBox.h * 3}
              fill="url(#gds-minor-grid)"
            />
          )}

          {/* Origin Axis within view extents */}
          <line x1={viewBox.x - viewBox.w} y1={0} x2={viewBox.x + viewBox.w * 2} y2={0} stroke="#334155" strokeWidth={viewBox.w / 700} strokeDasharray="30 30" />
          <line x1={0} y1={viewBox.y - viewBox.h} x2={0} y2={viewBox.y + viewBox.h * 2} stroke="#334155" strokeWidth={viewBox.w / 700} strokeDasharray="30 30" />

          {/* Cell Boundary Frame */}
          <rect
            x={bbox.x1}
            y={-bbox.y2}
            width={Math.max(1, bbox.width)}
            height={Math.max(1, bbox.height)}
            fill="none"
            stroke="#38bdf8"
            strokeOpacity="0.32"
            strokeWidth={Math.max(4, viewBox.w / 500)}
            strokeDasharray="35 20"
          />

          {/* Instance Reference Markers */}
          {showInstances && (flatLayout?.instances || []).map((inst) => (
            <g key={inst.id}>
              <circle cx={inst.origin.x} cy={-inst.origin.y} r={Math.max(18, viewBox.w / 220)} fill="#38bdf8" opacity="0.85" />
              <text
                x={inst.origin.x + 25}
                y={-inst.origin.y + 15}
                fill="#7dd3fc"
                fontSize={Math.max(36, viewBox.w / 75)}
                fontFamily="monospace"
              >
                {inst.id} ({inst.cellName})
              </text>
            </g>
          ))}

          {/* Flattened Layout Polygons (SVG Y inverted to match Cartesian Y-up chip coordinates) */}
          {sortedShapes.map((s) => {
            const spec = EDU_LAYER_STACK[s.layerKey];
            const isPinDatatype = s.datatype === 20;
            const isSelected = Boolean(selectedShapeId && (selectedShapeId === s.id || selectedShapeId === s.sourceShapeId));
            const isViolating = focusedViolation?.geometryIds?.includes(s.id) || focusedViolation?.geometryIds?.includes(s.sourceShapeId);
            const ptsAttr = s.points.map((p) => `${p.x},${-p.y}`).join(' ');

            return (
              <polygon
                key={s.id}
                points={ptsAttr}
                fill={isPinDatatype ? 'rgba(250, 204, 21, 0.22)' : (spec?.fill || 'rgba(148, 163, 184, 0.3)')}
                stroke={isViolating ? '#ef4444' : isSelected ? '#ffffff' : isPinDatatype ? '#facc15' : (spec?.stroke || '#94a3b8')}
                strokeWidth={isViolating || isSelected ? Math.max(8, viewBox.w / 260) : Math.max(4, viewBox.w / 520)}
                strokeDasharray={isPinDatatype ? '24 14' : undefined}
                data-shape-id={s.sourceShapeId}
                className={`gds-poly ${isSelected ? 'gds-poly--selected' : ''} ${isViolating ? 'gds-poly--violation' : ''}`}
              />
            );
          })}

          {/* Text / Pin Labels (Datatype 20) */}
          {showTexts && (flatLayout?.texts || []).map((t) => (
            <g key={t.id} pointerEvents="none">
              <rect
                x={t.x - 16}
                y={-t.y - 16}
                width={32}
                height={32}
                fill="#fbbf24"
                stroke="#0f172a"
                strokeWidth={4}
                transform={`rotate(45 ${t.x} ${-t.y})`}
              />
              <text
                x={t.x + 28}
                y={-t.y - 12}
                fill="#fef08a"
                fontSize={Math.max(46, viewBox.w / 60)}
                fontWeight="700"
                fontFamily="monospace"
              >
                {t.text}
              </text>
            </g>
          ))}

          {/* Active DRC/Antenna Violation Markers & Focused Caliper */}
          {violations.map((v, i) => {
            const rawVx = v.location?.xUm ?? v.location?.x ?? 0;
            const rawVy = v.location?.yUm ?? v.location?.y ?? 0;
            const vx = Math.round((Number.isFinite(rawVx) ? rawVx : 0) * dbuPerUm);
            const vy = Math.round((Number.isFinite(rawVy) ? rawVy : 0) * dbuPerUm);
            const isFocused = focusedViolation === v;
            return (
              <g key={`${v.ruleId}-${i}`} pointerEvents="none">
                <circle
                  cx={vx}
                  cy={-vy}
                  r={isFocused ? Math.max(55, viewBox.w / 80) : Math.max(28, viewBox.w / 140)}
                  fill="none"
                  stroke="#ef4444"
                  strokeWidth={Math.max(8, viewBox.w / 300)}
                  strokeDasharray="18 10"
                />
                {v.witnessSegment?.a && v.witnessSegment?.b && (
                  <line
                    x1={v.witnessSegment.a.x}
                    y1={-v.witnessSegment.a.y}
                    x2={v.witnessSegment.b.x}
                    y2={-v.witnessSegment.b.y}
                    stroke="#f87171"
                    strokeWidth={Math.max(10, viewBox.w / 240)}
                  />
                )}
              </g>
            );
          })}

          {/* Draft Rectangle Preview while drawing */}
          {drawStartDbu && drawCurrentDbu && (
            <rect
              x={Math.min(drawStartDbu.x, drawCurrentDbu.x)}
              y={-Math.max(drawStartDbu.y, drawCurrentDbu.y)}
              width={Math.abs(drawCurrentDbu.x - drawStartDbu.x)}
              height={Math.abs(drawCurrentDbu.y - drawStartDbu.y)}
              fill="rgba(56, 189, 248, 0.25)"
              stroke="#38bdf8"
              strokeWidth={Math.max(6, viewBox.w / 320)}
              strokeDasharray="20 12"
            />
          )}

          {/* Interactive Measurement Caliper Line */}
          {rulerStart && rulerP2 && (
            <g pointerEvents="none">
              <line
                x1={rulerStart.x}
                y1={-rulerStart.y}
                x2={rulerP2.x}
                y2={-rulerP2.y}
                stroke="#22d3ee"
                strokeWidth={Math.max(8, viewBox.w / 300)}
              />
              <circle cx={rulerStart.x} cy={-rulerStart.y} r={Math.max(16, viewBox.w / 220)} fill="#22d3ee" />
              <circle cx={rulerP2.x} cy={-rulerP2.y} r={Math.max(16, viewBox.w / 220)} fill="#22d3ee" />
            </g>
          )}
        </svg>
      </div>

      {/* Non-overlapping Bottom Canvas Status & Controls Footer */}
      <div className="gds-canvas-footer" onMouseDown={(e) => e.stopPropagation()}>
        <div className="gds-canvas-footer__controls">
          <button type="button" className="gds-mini-btn" onClick={() => handleZoom(0.8)} title="Zoom In">+</button>
          <button type="button" className="gds-mini-btn" onClick={() => handleZoom(1.25)} title="Zoom Out">-</button>
          {showHudFit && (
            <button type="button" className="gds-mini-btn" onClick={fitToLayout} title="Fit Layout to View">⊡ Fit</button>
          )}
          <span className="gds-coord-pill">{zoomPct}%</span>
        </div>
        <div className="gds-canvas-footer__telemetry">
          <span className="gds-coord-pill" data-testid="gds-cursor-readout">
            XY: {dbuToUm(cursorDbu.x, dbuPerUm).toFixed(3)}, {dbuToUm(cursorDbu.y, dbuPerUm).toFixed(3)} µm ({cursorDbu.x}, {cursorDbu.y} DBU)
          </span>
          {rulerStart && rulerP2 && (
            <span className="gds-coord-pill gds-coord-pill--ruler" data-testid="gds-ruler-readout">
              Ruler: {rulerDistUm} µm (dx={rulerDxUm}, dy={rulerDyUm} µm)
            </span>
          )}
        </div>
      </div>
    </div>
  );
}
