/**
 * PDKExplorationChallenge.jsx
 * ============================
 * Interactive PDK Exploration Challenge for Level 1 (syn-1).
 *
 * Implements a virtual semiconductor PDK Vault where students categorize
 * process design rules, technology information, SPICE models, standard cell libraries,
 * Liberty timing files, and LEF physical abstracts into their functional slots.
 *
 * Features:
 * - HTML5 Drag-and-Drop + Click-to-assign accessibility for mobile/touch
 * - Instant educational feedback and misconception callouts
 * - Synthesis tool flow conceptual checkpoint
 * - Deterministic validation through validatePDKChallenge
 */

import React, { useState } from 'react';
import {
  PDK_VAULT_ITEMS,
  VAULT_SLOTS,
  CONCEPT_QUESTION,
  validatePDKChallenge,
} from './validators/validatePDKChallenge.js';
import './PDKExplorationChallenge.css';

export default function PDKExplorationChallenge({ onVerify, alreadyCompleted, level }) {
  // Slot assignments: { [slotId]: itemId }
  const [slotAssignments, setSlotAssignments] = useState({});
  // Selected item for click-to-slot mode (touch/mobile friendly)
  const [selectedItemId, setSelectedItemId] = useState(null);
  // Conceptual question answer
  const [conceptAnswer, setConceptAnswer] = useState('');
  // Validation outcome
  const [validationResult, setValidationResult] = useState(null);
  // Inspected item details drawer
  const [inspectedItem, setInspectedItem] = useState(PDK_VAULT_ITEMS[0]);

  // Which items are currently placed in slots
  const assignedItemIds = new Set(Object.values(slotAssignments).filter(Boolean));

  // Drag and drop handlers
  const handleDragStart = (e, item) => {
    e.dataTransfer.setData('text/plain', item.id);
    setSelectedItemId(item.id);
  };

  const handleDragOver = (e) => {
    e.preventDefault();
  };

  const handleDropOnSlot = (e, slotId) => {
    e.preventDefault();
    const itemId = e.dataTransfer.getData('text/plain') || selectedItemId;
    if (!itemId) return;

    assignItemToSlot(itemId, slotId);
  };

  // Click-to-assign handler (works everywhere, including touch)
  const handleItemClick = (item) => {
    setInspectedItem(item);
    if (selectedItemId === item.id) {
      setSelectedItemId(null);
    } else {
      setSelectedItemId(item.id);
    }
  };

  const handleSlotClick = (slotId) => {
    if (selectedItemId) {
      assignItemToSlot(selectedItemId, slotId);
      setSelectedItemId(null);
    }
  };

  const assignItemToSlot = (itemId, slotId) => {
    setSlotAssignments((prev) => {
      const next = { ...prev };
      // If item was already in another slot, remove it from that slot
      Object.keys(next).forEach((key) => {
        if (next[key] === itemId) {
          delete next[key];
        }
      });
      next[slotId] = itemId;
      return next;
    });
    // Find item to update inspector
    const item = PDK_VAULT_ITEMS.find((it) => it.id === itemId);
    if (item) setInspectedItem(item);
  };

  const handleRemoveFromSlot = (slotId, e) => {
    e.stopPropagation();
    setSlotAssignments((prev) => {
      const next = { ...prev };
      delete next[slotId];
      return next;
    });
  };

  const handleResetAll = () => {
    setSlotAssignments({});
    setSelectedItemId(null);
    setValidationResult(null);
  };

  // Validate student submission
  const handleValidate = () => {
    const result = validatePDKChallenge({
      slotAssignments,
      conceptAnswer,
    });
    setValidationResult(result);
    if (onVerify) {
      onVerify(result);
    }
  };

  return (
    <div className="pdk-challenge">
      {/* ─── 1. Educational Briefing ───────────────────────────────────────── */}
      <div className="pdk-briefing">
        <div className="pdk-briefing__header">
          <span className="pdk-briefing__badge">🏭 Semiconductor PDK Architecture</span>
          <span className="pdk-briefing__level-tag">Level 1: Enter the Foundry</span>
        </div>
        <h3 className="pdk-briefing__title">
          Deconstructing the Process Design Kit (PDK)
        </h3>
        <p className="pdk-briefing__text">
          When semiconductor foundries (such as TSMC, GlobalFoundries, or SkyWater) open a fabrication
          node, they deliver a <strong>Process Design Kit (PDK)</strong>. A PDK translates microscopic
          quantum physics and chemical manufacturing limits into computer-readable configuration files
          for Electronic Design Automation (EDA) software.
        </p>

        <div className="pdk-callout-grid">
          <div className="pdk-callout-card">
            <span className="pdk-callout-icon">📘</span>
            <div>
              <strong>What is a PDK?</strong>
              <p>A comprehensive collection of technology files, design rules, and transistor models provided by the silicon fab for a specific process node.</p>
            </div>
          </div>
          <div className="pdk-callout-card">
            <span className="pdk-callout-icon">🧱</span>
            <div>
              <strong>PDK vs Standard-Cell Library:</strong>
              <p>The PDK defines the foundry wafer process. Standard-cell libraries are pre-designed logic gates built on top of that process.</p>
            </div>
          </div>
          <div className="pdk-callout-card">
            <span className="pdk-callout-icon">⚡</span>
            <div>
              <strong>Synthesis File Pipeline:</strong>
              <p>Synthesis engines do NOT consume raw SPICE models or DRC ruledecks. Synthesis primarily reads <strong>Liberty (.lib)</strong> timing tables and tech summaries.</p>
            </div>
          </div>
        </div>
      </div>

      {/* ─── 2. Interactive PDK Vault Interface ────────────────────────────── */}
      <div className="pdk-workspace">
        <div className="pdk-workspace__main">
          {/* Top Bar: Vault Inventory & Instructions */}
          <div className="pdk-vault-inventory">
            <div className="pdk-vault-inventory__header">
              <div>
                <h4 className="pdk-vault-title">🗄️ PDK Technology Vault (Unassigned Artifacts)</h4>
                <p className="pdk-vault-subtitle">
                  Drag each artifact to its corresponding vault classification slot below, or click an item then click a slot.
                </p>
              </div>
              <button
                className="btn btn--ghost btn--sm"
                onClick={handleResetAll}
                title="Reset all assigned slots"
              >
                🔄 Reset Vault
              </button>
            </div>

            <div className="pdk-items-rack">
              {PDK_VAULT_ITEMS.map((item) => {
                const isAssigned = assignedItemIds.has(item.id);
                const isSelected = selectedItemId === item.id;
                return (
                  <div
                    key={item.id}
                    className={`pdk-item-chip ${isAssigned ? 'pdk-item-chip--assigned' : ''} ${isSelected ? 'pdk-item-chip--selected' : ''}`}
                    draggable={!isAssigned}
                    onDragStart={(e) => handleDragStart(e, item)}
                    onClick={() => handleItemClick(item)}
                  >
                    <span className="pdk-item-chip__icon">{item.icon}</span>
                    <div className="pdk-item-chip__details">
                      <span className="pdk-item-chip__name">{item.name}</span>
                      <span className="pdk-item-chip__code">{item.shortCode}</span>
                    </div>
                    {isAssigned && <span className="pdk-item-chip__slotted-badge">Slotted ✓</span>}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Slots Matrix: 6 Target Vault Slots */}
          <div className="pdk-slots-grid">
            {VAULT_SLOTS.map((slot, index) => {
              const assignedItemId = slotAssignments[slot.id];
              const assignedItem = PDK_VAULT_ITEMS.find((it) => it.id === assignedItemId);
              const isFilled = Boolean(assignedItem);

              return (
                <div
                  key={slot.id}
                  className={`pdk-vault-slot ${isFilled ? 'pdk-vault-slot--filled' : ''} ${selectedItemId ? 'pdk-vault-slot--droppable' : ''}`}
                  onDragOver={handleDragOver}
                  onDrop={(e) => handleDropOnSlot(e, slot.id)}
                  onClick={() => handleSlotClick(slot.id)}
                >
                  <div className="pdk-vault-slot__header">
                    <span className="pdk-vault-slot__number">Slot 0{index + 1}</span>
                    <span className="pdk-vault-slot__badge">{slot.badge}</span>
                  </div>

                  <h5 className="pdk-vault-slot__title">{slot.title}</h5>
                  <p className="pdk-vault-slot__hint">{slot.hint}</p>

                  <div className="pdk-vault-slot__dropzone">
                    {assignedItem ? (
                      <div
                        className="pdk-slotted-card"
                        onClick={(e) => {
                          e.stopPropagation();
                          setInspectedItem(assignedItem);
                        }}
                      >
                        <span className="pdk-slotted-card__icon">{assignedItem.icon}</span>
                        <div className="pdk-slotted-card__info">
                          <strong className="pdk-slotted-card__name">{assignedItem.name}</strong>
                          <span className="pdk-slotted-card__format">{assignedItem.format}</span>
                        </div>
                        <button
                          className="pdk-slotted-card__remove"
                          onClick={(e) => handleRemoveFromSlot(slot.id, e)}
                          title="Remove item from slot"
                        >
                          ✕
                        </button>
                      </div>
                    ) : (
                      <div className="pdk-vault-slot__placeholder">
                        <span className="pdk-vault-slot__placeholder-icon">⬇</span>
                        <span>{selectedItemId ? 'Click to assign selected item' : 'Drag artifact here'}</span>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* ─── 3. Side Inspector Drawer ────────────────────────────────────── */}
        <div className="pdk-inspector">
          <div className="pdk-inspector__header">
            <span className="pdk-inspector__tag">PDK File Dossier</span>
            <h4 className="pdk-inspector__title">
              {inspectedItem ? inspectedItem.name : 'Select a File to Inspect'}
            </h4>
          </div>

          {inspectedItem ? (
            <div className="pdk-inspector__body">
              <div className="pdk-inspector__badge-row">
                <span className="pdk-badge pdk-badge--format">{inspectedItem.format}</span>
                <span className="pdk-badge pdk-badge--cat">{inspectedItem.category}</span>
              </div>

              <div className="pdk-inspector__section">
                <label className="pdk-inspector__label">Architectural Purpose:</label>
                <p className="pdk-inspector__val">{inspectedItem.purpose}</p>
              </div>

              <div className="pdk-inspector__section">
                <label className="pdk-inspector__label">Synthesis & EDA Role:</label>
                <p className="pdk-inspector__val pdk-inspector__val--role">
                  {inspectedItem.synthesisRole}
                </p>
              </div>

              <div className="pdk-inspector__section pdk-inspector__section--warn">
                <label className="pdk-inspector__label">Common Misconception:</label>
                <p className="pdk-inspector__val">{inspectedItem.commonMisconception}</p>
              </div>
            </div>
          ) : (
            <div className="pdk-inspector__empty">
              Click on any PDK file chip or assigned slot to inspect its technical specification.
            </div>
          )}
        </div>
      </div>

      {/* ─── 4. Conceptual Checkpoint Question ────────────────────────────── */}
      <div className="pdk-concept-card">
        <div className="pdk-concept-card__header">
          <span className="pdk-concept-card__badge">💡 Synthesis File Pipeline Checkpoint</span>
          <h4 className="pdk-concept-card__title">{CONCEPT_QUESTION.prompt}</h4>
        </div>

        <div className="pdk-concept-options">
          {CONCEPT_QUESTION.options.map((opt) => {
            const isSelected = conceptAnswer === opt.id;
            return (
              <label
                key={opt.id}
                className={`pdk-concept-option ${isSelected ? 'pdk-concept-option--selected' : ''}`}
              >
                <input
                  type="radio"
                  name="synthesis_concept_file"
                  value={opt.id}
                  checked={isSelected}
                  onChange={() => setConceptAnswer(opt.id)}
                />
                <div className="pdk-concept-option__content">
                  <span className="pdk-concept-option__label">{opt.label}</span>
                  {validationResult && (
                    <p className={`pdk-concept-option__feedback ${opt.id === 'opt-liberty-primary' ? 'pdk-concept-option__feedback--correct' : 'pdk-concept-option__feedback--incorrect'}`}>
                      {opt.explanation}
                    </p>
                  )}
                </div>
              </label>
            );
          })}
        </div>
      </div>

      {/* ─── 5. Submission & Formative Feedback Banner ─────────────────────── */}
      <div className="pdk-actions">
        <button
          className="btn btn--primary btn--lg"
          onClick={handleValidate}
        >
          🔍 Verify PDK Vault & Submit Clearance
        </button>

        {validationResult && (
          <div
            className={`pdk-feedback-card ${validationResult.passed ? 'pdk-feedback-card--passed' : 'pdk-feedback-card--failed'}`}
          >
            <div className="pdk-feedback-card__header">
              <span className="pdk-feedback-card__icon">
                {validationResult.passed ? '🎉' : '⚠️'}
              </span>
              <div>
                <h4 className="pdk-feedback-card__title">
                  {validationResult.passed
                    ? 'Foundry Clearance Certified: 30 / 30 XP Earned!'
                    : 'Foundry Classification Discrepancies Detected'}
                </h4>
                <p className="pdk-feedback-card__summary">{validationResult.feedback}</p>
              </div>
            </div>

            <div className="pdk-feedback-breakdown">
              {validationResult.breakdown.map((item, idx) => (
                <div
                  key={idx}
                  className={`pdk-breakdown-row ${item.passed ? 'pdk-breakdown-row--pass' : 'pdk-breakdown-row--fail'}`}
                >
                  <span className="pdk-breakdown-row__status">
                    {item.passed ? '✓ PASSED' : '✕ ACTION REQUIRED'}
                  </span>
                  <div className="pdk-breakdown-row__info">
                    <strong>{item.label}</strong>
                    <p>{item.explanation}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

