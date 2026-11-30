/**
 * RTLBlockWorkspace.jsx
 * =====================
 * Interactive Visual Block Programming Circuit Workspace for RTL Understanding Kingdom.
 *
 * Enables students to:
 * - Drag/place logic gates and circuit blocks
 * - Connect pins with live-simulated wires
 * - Toggle binary inputs (0/1) in real time
 * - Pulse clock edges for sequential flip-flops and counters
 * - Verify functional behavior against truth tables
 * - Preview generated IEEE 1364 synthesizable Verilog
 */

import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import {
  BLOCK_DEFINITIONS,
  simulateCircuit,
  verifyCircuit,
  generateVerilog,
} from './circuitEngine.js';
import './RTLBlockWorkspace.css';

export default function RTLBlockWorkspace({
  challenge,
  onVerifyResult,
  alreadyCompleted = false,
}) {
  // Circuit blocks and wires state
  const [blocks, setBlocks] = useState(() => challenge.initialBlocks || []);
  const [wires, setWires] = useState(() => challenge.initialWires || []);

  // Selected pin for wiring: { blockId, pinName, isOutput }
  const [wiringSource, setWiringSource] = useState(null);

  // Dragging block state: { blockId, startX, startY, origX, origY }
  const [dragging, setDragging] = useState(null);

  // Sequential circuit state (Q registers, counters)
  const [circuitState, setCircuitState] = useState({});

  // Input overrides for interactive live simulation
  const [inputOverrides, setInputOverrides] = useState({});

  // Verification results modal / drawer
  const [verificationResult, setVerificationResult] = useState(null);
  const [showVerilogModal, setShowVerilogModal] = useState(false);

  // Active block ID being edited/renamed
  const [editingBlockId, setEditingBlockId] = useState(null);

  // Rename a block label
  const handleRenameBlock = (blockId, newLabel) => {
    setBlocks((prev) =>
      prev.map((b) => (b.id === blockId ? { ...b, label: newLabel } : b))
    );
  };

  // Reset circuit to initial level state
  const handleReset = useCallback(() => {
    setBlocks(challenge.initialBlocks ? JSON.parse(JSON.stringify(challenge.initialBlocks)) : []);
    setWires(challenge.initialWires ? JSON.parse(JSON.stringify(challenge.initialWires)) : []);
    setCircuitState({});
    setInputOverrides({});
    setVerificationResult(null);
    setWiringSource(null);
  }, [challenge]);

  // When challenge changes, reset circuit
  useEffect(() => {
    handleReset();
  }, [challenge.id, handleReset]);

  // Live simulation: run whenever blocks, wires, inputOverrides, or circuitState change
  const simulation = useMemo(() => {
    return simulateCircuit(blocks, wires, inputOverrides, circuitState, false);
  }, [blocks, wires, inputOverrides, circuitState]);

  // Handle toggling an input switch
  const handleToggleInput = (blockId) => {
    setInputOverrides((prev) => {
      const currentVal = prev[blockId]?.value ?? blocks.find((b) => b.id === blockId)?.value ?? 0;
      const nextVal = currentVal === 1 ? 0 : 1;
      return {
        ...prev,
        [blockId]: { value: nextVal },
      };
    });
  };

  // Handle pulsing the clock for sequential levels
  const handlePulseClock = () => {
    // Run simulation with isClockRisingEdge = true
    const nextSim = simulateCircuit(blocks, wires, inputOverrides, circuitState, true);
    setCircuitState(nextSim.blockStates);
  };

  // Add a block to the canvas from the palette
  const handleAddBlock = (type) => {
    const def = BLOCK_DEFINITIONS[type];
    if (!def) return;

    const newId = `${type.toLowerCase()}_${Date.now().toString(36).slice(-4)}`;
    // Position near the center
    const newBlock = {
      id: newId,
      type,
      label: def.label,
      x: 320 + (blocks.length % 5) * 20,
      y: 120 + (blocks.length % 5) * 30,
      value: 0,
    };

    setBlocks((prev) => [...prev, newBlock]);
  };

  // Delete a block
  const handleDeleteBlock = (blockId, e) => {
    e?.stopPropagation();
    setBlocks((prev) => prev.filter((b) => b.id !== blockId));
    // Remove all wires connected to this block
    setWires((prev) => prev.filter((w) => w.fromBlockId !== blockId && w.toBlockId !== blockId));
    if (wiringSource?.blockId === blockId) setWiringSource(null);
  };

  // Delete a wire
  const handleDeleteWire = (wireId, e) => {
    e?.stopPropagation();
    setWires((prev) => prev.filter((w) => w.id !== wireId));
  };

  // Pin click handler (for wiring connections)
  const handlePinClick = (blockId, pinName, isOutput, e) => {
    e.stopPropagation();

    if (!wiringSource) {
      // Start connection only from an output pin
      if (!isOutput) return;
      setWiringSource({ blockId, pinName });
    } else {
      // Complete connection if clicking an input pin on a DIFFERENT block
      if (isOutput) {
        // Change source to the newly clicked output pin
        setWiringSource({ blockId, pinName });
        return;
      }

      if (wiringSource.blockId === blockId) {
        // Cannot connect block output to its own input directly
        return;
      }

      // Check if an existing wire already connects to this target input pin (replace it)
      const newWireId = `w_${Date.now().toString(36).slice(-5)}`;
      setWires((prev) => {
        const filtered = prev.filter(
          (w) => !(w.toBlockId === blockId && w.toPin === pinName)
        );
        return [
          ...filtered,
          {
            id: newWireId,
            fromBlockId: wiringSource.blockId,
            fromPin: wiringSource.pinName,
            toBlockId: blockId,
            toPin: pinName,
          },
        ];
      });

      setWiringSource(null);
    }
  };

  // Dragging logic for blocks
  const handleBlockMouseDown = (blockId, e) => {
    if (
      e.target.closest('.block-pin') ||
      e.target.closest('button') ||
      e.target.closest('input')
    ) {
      return;
    }
    const block = blocks.find((b) => b.id === blockId);
    if (!block) return;

    setDragging({
      blockId,
      startX: e.clientX,
      startY: e.clientY,
      origX: block.x,
      origY: block.y,
    });
  };

  const handleMouseMove = (e) => {
    if (!dragging) return;
    const dx = e.clientX - dragging.startX;
    const dy = e.clientY - dragging.startY;
    setBlocks((prev) =>
      prev.map((b) =>
        b.id === dragging.blockId
          ? {
              ...b,
              x: Math.max(20, Math.min(1260, dragging.origX + dx)),
              y: Math.max(20, Math.min(760, dragging.origY + dy)),
            }
          : b
      )
    );
  };

  const handleMouseUp = () => {
    if (dragging) setDragging(null);
  };

  // Cancel wiring if clicking on canvas background
  const handleCanvasClick = (e) => {
    if (!e.target.closest('.rtl-block') && !e.target.closest('.block-pin')) {
      if (wiringSource) setWiringSource(null);
    }
  };

  // Run official verification on student's circuit
  const handleVerify = () => {
    const result = verifyCircuit(blocks, wires, challenge);
    setVerificationResult(result);
    if (result.passed && onVerifyResult) {
      onVerifyResult({
        passed: true,
        score: result.score,
        stars: result.stars,
        feedback: result.feedback,
        designData: {
          blocksCount: blocks.length,
          wiresCount: wires.length,
          verilog: generateVerilog(blocks, wires, challenge.id.replace(/-/g, '_')),
        },
      });
    }
  };

  // Calculate pin coordinate on canvas for wire rendering
  const getPinPos = (blockId, pinName, isOutput) => {
    const block = blocks.find((b) => b.id === blockId);
    if (!block) return { x: 0, y: 0 };
    const def = BLOCK_DEFINITIONS[block.type] || { width: 120, height: 80 };

    if (isOutput) {
      const pinIndex = def.outputs ? def.outputs.indexOf(pinName) : 0;
      const totalOutputs = def.outputs ? def.outputs.length : 1;
      const ySpacing = def.height / (totalOutputs + 1);
      return {
        x: block.x + def.width,
        y: block.y + ySpacing * (pinIndex + 1),
      };
    } else {
      const pinIndex = def.inputs ? def.inputs.indexOf(pinName) : 0;
      const totalInputs = def.inputs ? def.inputs.length : 1;
      const ySpacing = def.height / (totalInputs + 1);
      return {
        x: block.x,
        y: block.y + ySpacing * (pinIndex + 1),
      };
    }
  };

  // Filter allowed blocks for current level palette
  const allowedTypes = challenge.allowedBlocks || Object.keys(BLOCK_DEFINITIONS);

  return (
    <div
      className="rtl-workspace"
      onMouseMove={handleMouseMove}
      onMouseUp={handleMouseUp}
      data-testid="rtl-block-workspace"
    >
      {/* Top Action Toolbar */}
      <div className="rtl-workspace__toolbar">
        <div className="rtl-workspace__toolbar-left">
          <span className="rtl-workspace__brand">⚡ Circuit Canvas</span>
          <span className="rtl-workspace__status-badge">
            {blocks.length} Blocks · {wires.length} Wires
          </span>
          {wiringSource && (
            <span className="rtl-workspace__wiring-guide">
              👉 Click any block&apos;s input pin (left side) to connect wire
            </span>
          )}
        </div>

        <div className="rtl-workspace__toolbar-right">
          {/* Sequential Clock Pulse button */}
          {(challenge.hasClock || blocks.some((b) => BLOCK_DEFINITIONS[b.type]?.isSequential)) && (
            <button
              type="button"
              className="btn btn--secondary btn--sm rtl-workspace__btn-clock"
              onClick={handlePulseClock}
              title="Pulse clock rising edge (0 -> 1 -> 0)"
            >
              ⏱️ Step Clock (↑)
            </button>
          )}

          <button
            type="button"
            className="btn btn--secondary btn--sm"
            onClick={() => setShowVerilogModal(true)}
            title="Inspect synthesizable Verilog code"
          >
            📄 View Verilog
          </button>

          <button
            type="button"
            className="btn btn--ghost btn--sm"
            onClick={handleReset}
            title="Reset circuit to starter state"
          >
            🔄 Reset
          </button>

          <button
            type="button"
            className="btn btn--primary btn--sm rtl-workspace__btn-verify"
            onClick={handleVerify}
          >
            🚀 Check Implementation
          </button>
        </div>
      </div>

      <div className="rtl-workspace__main">
        {/* Block Palette Sidebar */}
        <aside className="rtl-workspace__palette">
          <div className="rtl-workspace__palette-title">📦 Block Palette</div>
          <div className="rtl-workspace__palette-hint">
            Click to add blocks into your circuit:
          </div>

          <div className="rtl-workspace__palette-list">
            {allowedTypes.map((type) => {
              const def = BLOCK_DEFINITIONS[type];
              if (!def) return null;
              return (
                <button
                  key={type}
                  type="button"
                  className="rtl-palette-item"
                  style={{ '--item-accent': def.color }}
                  onClick={() => handleAddBlock(type)}
                  title={def.description}
                >
                  <span className="rtl-palette-item__icon">{def.icon}</span>
                  <div className="rtl-palette-item__info">
                    <span className="rtl-palette-item__label">{def.label}</span>
                    <span className="rtl-palette-item__sub">{def.category}</span>
                  </div>
                  <span className="rtl-palette-item__add">+</span>
                </button>
              );
            })}
          </div>

          {/* Quick Truth Table Reference */}
          {challenge.truthTable && challenge.truthTable.length > 0 && (
            <div className="rtl-workspace__target-table-wrap">
              <div className="rtl-workspace__table-title">🎯 Target Truth Table</div>
              <table className="rtl-target-table">
                <thead>
                  <tr>
                    {Object.keys(challenge.truthTable[0].inputs).map((inName) => (
                      <th key={inName}>{inName}</th>
                    ))}
                    {Object.keys(challenge.truthTable[0].outputs).map((outName) => (
                      <th key={outName} className="rtl-th-out">
                        {outName}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {challenge.truthTable.map((row, idx) => {
                    const rowMatch = verificationResult?.results?.[idx]?.match;
                    return (
                      <tr
                        key={idx}
                        className={
                          rowMatch === true
                            ? 'rtl-tr-pass'
                            : rowMatch === false
                            ? 'rtl-tr-fail'
                            : ''
                        }
                      >
                        {Object.values(row.inputs).map((v, i) => (
                          <td key={i}>{v}</td>
                        ))}
                        {Object.values(row.outputs).map((v, i) => (
                          <td key={i} className="rtl-td-out">
                            {v}
                          </td>
                        ))}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </aside>

        {/* Interactive Circuit Canvas (Scrollable 2D Surface) */}
        <div className="rtl-workspace__canvas-container">
          <div className="rtl-workspace__canvas" onClick={handleCanvasClick}>
            {/* SVG Connection Layer */}
            <svg
              className="rtl-workspace__svg-layer"
              width="1400"
              height="850"
              style={{ minWidth: '1400px', minHeight: '850px' }}
            >
            <defs>
              <filter id="wire-glow" x="-20%" y="-20%" width="140%" height="140%">
                <feGaussianBlur stdDeviation="3" result="blur" />
                <feComposite in="SourceGraphic" in2="blur" operator="over" />
              </filter>
            </defs>

            {/* Wires */}
            {wires.map((wire) => {
              const fromPos = getPinPos(wire.fromBlockId, wire.fromPin, true);
              const toPos = getPinPos(wire.toBlockId, wire.toPin, false);
              const val = simulation.pinValues[`${wire.fromBlockId}:${wire.fromPin}`] ?? 0;
              const isHigh = val === 1;

              // Cubic bezier control points
              const dx = Math.abs(toPos.x - fromPos.x) * 0.55;
              const pathD = `M ${fromPos.x} ${fromPos.y} C ${fromPos.x + dx} ${fromPos.y}, ${toPos.x - dx} ${toPos.y}, ${toPos.x} ${toPos.y}`;
              const midX = (fromPos.x + toPos.x) / 2;
              const midY = (fromPos.y + toPos.y) / 2;

              return (
                <g key={wire.id} className="rtl-wire-group">
                  {/* Invisible thicker hit area for easy clicking/deleting */}
                  <path
                    d={pathD}
                    className="rtl-wire-hitarea"
                    onClick={(e) => handleDeleteWire(wire.id, e)}
                  />
                  {/* Visual wire path */}
                  <path
                    d={pathD}
                    className={`rtl-wire ${isHigh ? 'rtl-wire--high' : 'rtl-wire--low'}`}
                    filter={isHigh ? 'url(#wire-glow)' : undefined}
                  />
                  {/* Delete wire tag on hover */}
                  <circle
                    cx={midX}
                    cy={midY}
                    r="8"
                    className="rtl-wire-delete-knob"
                    onClick={(e) => handleDeleteWire(wire.id, e)}
                  />
                  <text
                    x={midX}
                    y={midY + 3.5}
                    textAnchor="middle"
                    className="rtl-wire-delete-text"
                    onClick={(e) => handleDeleteWire(wire.id, e)}
                  >
                    ×
                  </text>
                </g>
              );
            })}

            {/* Active connecting wire preview */}
            {wiringSource && (
              <circle
                cx={getPinPos(wiringSource.blockId, wiringSource.pinName, true).x}
                cy={getPinPos(wiringSource.blockId, wiringSource.pinName, true).y}
                r="7"
                className="rtl-pin-pulse"
              />
            )}
          </svg>

          {/* Rendered Block Nodes */}
          {blocks.map((block) => {
            const def = BLOCK_DEFINITIONS[block.type] || { width: 120, height: 80 };
            const isInput = block.type === 'INPUT';
            const isOutput = block.type === 'OUTPUT';
            const isClock = block.type === 'CLOCK';
            const isDFF = block.type === 'DFF';
            const isCounter = block.type === 'COUNTER2';

            const currentVal =
              simulation.pinValues[`${block.id}:${def.outputs?.[0] || 'Y'}`] ??
              (isOutput ? simulation.pinValues[`${block.id}:A`] ?? 0 : block.value ?? 0);

            const isHigh = currentVal === 1;

            return (
              <div
                key={block.id}
                className={`rtl-block rtl-block--${block.type.toLowerCase()} ${
                  isHigh ? 'rtl-block--high' : ''
                }`}
                style={{
                  left: `${block.x}px`,
                  top: `${block.y}px`,
                  width: `${def.width}px`,
                  height: `${def.height}px`,
                  '--block-color': def.color,
                }}
                onMouseDown={(e) => handleBlockMouseDown(block.id, e)}
              >
                {/* Delete button (except fixed challenge inputs/outputs) */}
                {!block.isFixed && (
                  <button
                    type="button"
                    className="rtl-block__delete"
                    onClick={(e) => handleDeleteBlock(block.id, e)}
                    title="Remove block"
                  >
                    ×
                  </button>
                )}

                {/* Input Pins (Left side) */}
                <div className="rtl-block__pins rtl-block__pins--inputs">
                  {def.inputs.map((pinName) => {
                    const pinVal = simulation.pinValues[`${block.id}:${pinName}`];
                    const pinHigh = pinVal === 1;
                    return (
                      <div
                        key={pinName}
                        className={`block-pin block-pin--input ${
                          pinHigh ? 'block-pin--high' : ''
                        }`}
                        onClick={(e) => handlePinClick(block.id, pinName, false, e)}
                        title={`Input Pin: ${pinName} (Click to complete wire connection)`}
                      >
                        <span className="block-pin__dot" />
                        <span className="block-pin__label">{pinName}</span>
                      </div>
                    );
                  })}
                </div>

                {/* Block Body */}
                <div className="rtl-block__body">
                  <div className="rtl-block__header">
                    <span className="rtl-block__icon">{def.icon}</span>
                    {isInput || isOutput ? (
                      editingBlockId === block.id ? (
                        <input
                          type="text"
                          className="rtl-block__title-input"
                          autoFocus
                          defaultValue={block.label || def.label}
                          onFocus={(e) => e.target.select()}
                          onBlur={(e) => {
                            const trimmed = e.target.value.trim();
                            if (trimmed) handleRenameBlock(block.id, trimmed);
                            setEditingBlockId(null);
                          }}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              const trimmed = e.target.value.trim();
                              if (trimmed) handleRenameBlock(block.id, trimmed);
                              setEditingBlockId(null);
                            } else if (e.key === 'Escape') {
                              setEditingBlockId(null);
                            }
                          }}
                        />
                      ) : (
                        <button
                          type="button"
                          className="rtl-block__title-btn"
                          onClick={() => setEditingBlockId(block.id)}
                          title="Click to rename signal"
                        >
                          <span className="rtl-block__title rtl-block__title--editable">
                            {block.label || def.label}
                          </span>
                          <span className="rtl-block__edit-icon" aria-hidden="true">
                            ✏️
                          </span>
                        </button>
                      )
                    ) : (
                      <span className="rtl-block__title">{block.label || def.label}</span>
                    )}
                  </div>

                  {/* Interactive toggle for Input blocks */}
                  {isInput && (
                    <button
                      type="button"
                      className={`rtl-input-toggle ${isHigh ? 'rtl-input-toggle--high' : ''}`}
                      onClick={() => handleToggleInput(block.id)}
                      title="Click to toggle between 0 and 1"
                    >
                      {isHigh ? '1 (HIGH)' : '0 (LOW)'}
                    </button>
                  )}

                  {/* Output probe visual indicator */}
                  {isOutput && (
                    <div className={`rtl-output-led ${isHigh ? 'rtl-output-led--high' : ''}`}>
                      <span className="rtl-output-led__bulb">💡</span>
                      <span className="rtl-output-led__val">{isHigh ? '1' : '0'}</span>
                    </div>
                  )}

                  {/* DFF State display */}
                  {isDFF && (
                    <div className="rtl-seq-badge">
                      State Q = {circuitState[block.id]?.Q ?? 0}
                    </div>
                  )}

                  {/* Counter count display */}
                  {isCounter && (
                    <div className="rtl-seq-badge">
                      Count: {circuitState[block.id]?.count ?? 0}
                    </div>
                  )}

                  {/* Clock pulse indicator */}
                  {isClock && (
                    <div className="rtl-seq-badge">
                      CLK: {simulation.pinValues[`${block.id}:CLK`] ?? 0}
                    </div>
                  )}
                </div>

                {/* Output Pins (Right side) */}
                <div className="rtl-block__pins rtl-block__pins--outputs">
                  {def.outputs.map((pinName) => {
                    const pinVal = simulation.pinValues[`${block.id}:${pinName}`];
                    const pinHigh = pinVal === 1;
                    const isSelectedSource =
                      wiringSource?.blockId === block.id && wiringSource?.pinName === pinName;

                    return (
                      <div
                        key={pinName}
                        className={`block-pin block-pin--output ${
                          pinHigh ? 'block-pin--high' : ''
                        } ${isSelectedSource ? 'block-pin--selected' : ''}`}
                        onClick={(e) => handlePinClick(block.id, pinName, true, e)}
                        title={`Output Pin: ${pinName} (Click to start wire connection)`}
                      >
                        <span className="block-pin__label">{pinName}</span>
                        <span className="block-pin__dot" />
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
          </div>
        </div>
      </div>

      {/* Verification Feedback Banner */}
      {verificationResult && (
        <div
          className={`rtl-feedback-bar ${
            verificationResult.passed ? 'rtl-feedback-bar--pass' : 'rtl-feedback-bar--fail'
          }`}
        >
          <div className="rtl-feedback-bar__left">
            <span className="rtl-feedback-bar__icon">
              {verificationResult.passed ? '🎉' : '⚠️'}
            </span>
            <div>
              <strong>
                {verificationResult.passed
                  ? 'Verification Succeeded!'
                  : 'Verification Incomplete'}
              </strong>
              <div className="rtl-feedback-bar__msg">{verificationResult.feedback}</div>
            </div>
          </div>
          <div className="rtl-feedback-bar__right">
            {verificationResult.passed ? (
              <span className="badge badge--completed">
                ✓ +{verificationResult.score} XP Earned
              </span>
            ) : (
              <button
                type="button"
                className="btn btn--secondary btn--sm"
                onClick={() => setVerificationResult(null)}
              >
                Dismiss
              </button>
            )}
          </div>
        </div>
      )}

      {/* Synthesizable Verilog Modal */}
      {showVerilogModal && (
        <div className="rtl-modal-overlay" onClick={() => setShowVerilogModal(false)}>
          <div className="rtl-modal-dialog" onClick={(e) => e.stopPropagation()}>
            <div className="rtl-modal-header">
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <span style={{ fontSize: '1.4rem' }}>📄</span>
                <h3 style={{ margin: 0, fontSize: '1.15rem' }}>Synthesizable Verilog Preview</h3>
              </div>
              <button
                type="button"
                className="rtl-modal-close"
                onClick={() => setShowVerilogModal(false)}
              >
                ✕
              </button>
            </div>
            <div className="rtl-modal-body">
              <p style={{ fontSize: '0.86rem', color: '#64748b', margin: '0 0 0.75rem' }}>
                This is the actual IEEE 1364 synthesizable Verilog code corresponding to the visual blocks wired on your canvas:
              </p>
              <pre className="rtl-verilog-code">
                {generateVerilog(blocks, wires, challenge.id.replace(/-/g, '_'))}
              </pre>
            </div>
            <div className="rtl-modal-footer">
              <button
                type="button"
                className="btn btn--secondary btn--sm"
                onClick={() => setShowVerilogModal(false)}
              >
                Close Preview
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
