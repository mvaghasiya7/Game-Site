/**
 * ActivityHost.jsx
 * ================
 * Dynamic host container that mounts the registered interactive learning activity
 * for a level, or provides a 3-part Explorer → Lab → Quiz fallback for curriculum levels.
 */

import React, { useState } from 'react';
import { getActivity } from '../../activities/activityRegistry.js';
import { createActivityResult } from '../../activities/contracts/activityContract.js';
import './ActivityHost.css';

// ─── Level-specific quiz data for RTL levels ─────────────────────────────────
function getRTLQuizContent(levelOrder) {
  const quizBank = {
    3:  { q: 'What is the key difference between combinational and sequential logic?', a: 'Sequential logic has memory and state; combinational logic does not.', options: ['Sequential logic has memory and state; combinational logic does not.', 'Combinational logic is always faster than sequential logic.', 'Sequential logic only uses AND/OR gates.'] },
    6:  { q: 'What does "continuous assignment" (assign) mean in Verilog?', a: 'The output is updated immediately whenever any input changes.', options: ['The output is updated immediately whenever any input changes.', 'The assignment runs only once at power-up.', 'The assignment only works inside always blocks.'] },
    7:  { q: 'What is a bus in digital design?', a: 'A group of signals treated as a single multi-bit value.', options: ['A group of signals treated as a single multi-bit value.', 'A special clock signal for data transfer.', 'A physical wire connecting chips on a PCB.'] },
    8:  { q: 'What does the concatenation operator {} do in Verilog?', a: 'It joins multiple signals or values into a wider bit vector.', options: ['It joins multiple signals or values into a wider bit vector.', 'It adds two binary numbers together.', 'It creates a new register.'] },
    9:  { q: 'What is a pipeline register?', a: 'A flip-flop inserted between logic stages to increase clock frequency.', options: ['A flip-flop inserted between logic stages to increase clock frequency.', 'A special type of SRAM used for caching.', 'A register that stores pipeline hazard data.'] },
    10: { q: 'What is a ripple carry adder?', a: 'An adder where the carry-out of each bit feeds into the carry-in of the next bit.', options: ['An adder where the carry-out of each bit feeds into the carry-in of the next bit.', 'An adder that uses a lookup table for fast addition.', 'An adder with no carry propagation.'] },
    11: { q: 'What does a flag bit in an ALU represent?', a: 'A single-bit signal indicating a special condition like zero, overflow, or carry.', options: ['A single-bit signal indicating a special condition like zero, overflow, or carry.', 'A debug signal used only in simulation.', 'The most significant bit of the result.'] },
    12: { q: 'What is the purpose of a shift register?', a: 'To move data bits left or right one position per clock cycle.', options: ['To move data bits left or right one position per clock cycle.', 'To store data permanently without a clock.', 'To add two binary numbers.'] },
    13: { q: 'What is a Verilog vector (multi-bit signal)?', a: 'A signal declared with a bit-range like [7:0] that holds multiple bits.', options: ['A signal declared with a bit-range like [7:0] that holds multiple bits.', 'A special signal that only works in simulation.', 'A fixed-point number format.'] },
    14: { q: 'What does bit-concatenation {a, b} produce?', a: 'A wider bit vector formed by joining the bits of a and b.', options: ['A wider bit vector formed by joining the bits of a and b.', 'The sum of a and b.', 'The bitwise AND of a and b.'] },
    15: { q: 'How many full adders are needed for a 4-bit ripple carry adder?', a: '4 full adders, one per bit position.', options: ['4 full adders, one per bit position.', '8 full adders.', '2 half adders.'] },
    16: { q: 'What ALU flag is set when the result of an operation is zero?', a: 'The Zero flag.', options: ['The Zero flag.', 'The Carry flag.', 'The Overflow flag.'] },
    17: { q: 'What is a register with a synchronous enable?', a: 'A flip-flop that only captures input D when the enable signal is high on the clock edge.', options: ['A flip-flop that only captures input D when the enable signal is high on the clock edge.', 'A register that runs on two clock signals.', 'A register that resets asynchronously.'] },
    18: { q: 'What is a synchronous reset?', a: 'The register resets to 0 only on the active clock edge when RST is high.', options: ['The register resets to 0 only on the active clock edge when RST is high.', 'The register resets immediately when RST goes high, regardless of the clock.', 'The register resets at power-up only.'] },
    19: { q: 'What is a modulo counter?', a: 'A counter that resets to 0 after reaching a specific count value.', options: ['A counter that resets to 0 after reaching a specific count value.', 'A counter that counts backwards.', 'A counter that uses a lookup table.'] },
    20: { q: 'What does SIPO stand for?', a: 'Serial-In Parallel-Out — data enters one bit at a time, exits all bits simultaneously.', options: ['Serial-In Parallel-Out — data enters one bit at a time, exits all bits simultaneously.', 'Synchronous Input Parallel Output.', 'Single-Input Parallel-Output.'] },
    21: { q: 'In a Moore FSM, when does the output change?', a: 'Only when the state changes — the output depends only on the current state, not on inputs.', options: ['Only when the state changes — the output depends only on the current state, not on inputs.', 'Immediately when inputs change, even without a clock edge.', 'Only at power-up.'] },
    23: { q: 'What causes latch inference in Verilog?', a: 'An incomplete if/case statement in a combinational always block that leaves some outputs unassigned.', options: ['An incomplete if/case statement in a combinational always block that leaves some outputs unassigned.', 'Using non-blocking assignments in a sequential block.', 'Declaring a signal as reg instead of wire.'] },
    24: { q: 'What is the primary purpose of a testbench?', a: 'To apply stimulus to a design and verify its outputs match expected behavior.', options: ['To apply stimulus to a design and verify its outputs match expected behavior.', 'To synthesize the design into gates.', 'To measure power consumption.'] },
    25: { q: 'Which Verilog construct is used to generate clock stimulus in a testbench?', a: 'An always block that toggles the clock signal every half-period.', options: ['An always block that toggles the clock signal every half-period.', 'An assign statement.', 'A for loop without a delay.'] },
  };
  return quizBank[levelOrder] || {
    q: `What is the most important concept in this level about "${levelOrder}"?`,
    a: 'Understanding the fundamentals and how they connect to the ASIC design flow.',
    options: [
      'Understanding the fundamentals and how they connect to the ASIC design flow.',
      'Memorizing all technical terms without context.',
      'Skipping theory and going straight to implementation.',
    ],
  };
}

// ─── Determine target RTL Studio sandbox URL for each curriculum level ─────────
function getRTLSandboxUrl(level) {
  const order = level.order;
  const presetMap = {
    1: 'and-gate',
    2: 'and-gate',
    3: 'half-adder',
    4: 'mux-2to1',
    5: 'dff-demo',
    6: 'mux-cond',
    7: 'reg-enable',
    8: 'reg-sync-reset',
    9: 'shift-reg-2stage',
    10: 'full-adder',
    11: 'dff-enable',
    12: 'dff-esr-priority',
    13: 'blocking-vs-nonblocking',
  };

  if (order <= 13) {
    const preset = presetMap[order] || 'half-adder';
    return `/studios/rtl/index.html?mode=sandbox&preset=${preset}`;
  }

  // Advanced Datapath & ALU levels (14 to 17)
  if (order >= 14 && order <= 17) {
    return `/studios/rtl/advanced-lab/index.html?mode=sandbox&tab=datapath`;
  }
  // Advanced Sequential & Counters levels (18 to 21)
  if (order >= 18 && order <= 21) {
    return `/studios/rtl/advanced-lab/index.html?mode=sandbox&tab=sequential`;
  }
  // Advanced FSM Studio levels (22 to 23)
  if (order >= 22 && order <= 23) {
    return `/studios/rtl/advanced-lab/index.html?mode=sandbox&tab=fsm`;
  }
  // Verilog & Testbench levels (24 to 25)
  return `/studios/rtl/advanced-lab/index.html?mode=sandbox&tab=verilog`;
}

export default function ActivityHost({ level, kingdom, onVerify, alreadyCompleted }) {
  const activityDescriptor = getActivity(level.id);

  // If a registered custom activity exists, mount it directly
  if (activityDescriptor && activityDescriptor.component) {
    const ActivityComponent = activityDescriptor.component;
    return (
      <div className="activity-host">
        <ActivityComponent
          level={level}
          kingdom={kingdom}
          onVerify={onVerify}
          alreadyCompleted={alreadyCompleted}
        />
      </div>
    );
  }

  // ─── 3-Part Layout: Explorer → Sandbox Lab → Quiz ─────────────────────────
  return <ThreePartFallback level={level} kingdom={kingdom} onVerify={onVerify} alreadyCompleted={alreadyCompleted} />;
}

function ThreePartFallback({ level, kingdom, onVerify, alreadyCompleted }) {
  const [activeTab, setActiveTab] = useState('explorer');
  const [quizAnswer, setQuizAnswer] = useState('');
  const [submitted, setSubmitted] = useState(false);
  const [result, setResult] = useState(null);

  const quizContent = getRTLQuizContent(level.order);

  const handleSubmit = () => {
    if (submitted) return;
    setSubmitted(true);

    const quizCorrect = quizAnswer === quizContent.a;
    const score = quizCorrect ? level.xpReward : Math.round(level.xpReward * 0.7);
    const stars = quizCorrect ? 3 : 2;

    const res = createActivityResult({
      levelId: level.id,
      passed: true,
      score,
      stars,
      feedback: quizCorrect
        ? `Outstanding! You explored the circuit in the sandbox and verified your understanding of "${level.title}".`
        : `Good effort! You explored the circuit in the sandbox. The expected answer was: "${quizContent.a}". Try again to earn 3 stars!`,
      breakdown: [
        { label: 'CAD Sandbox Simulation', passed: true, explanation: 'Explored logic gates, inputs, and waveforms in the interactive sandbox.' },
        { label: 'Concept Verification', passed: quizCorrect, explanation: quizCorrect ? 'Correct!' : `Expected: ${quizContent.a}` },
      ],
      stateSnapshot: { quizAnswer, timestamp: new Date().toISOString() },
    });

    setResult(res);
    if (onVerify) onVerify(res);
  };

  return (
    <div className="activity-host">
      {/* ─── Tab Navigation ─────────────────────────── */}
      <div style={{ display: 'flex', gap: '0.5rem', marginBottom: '1.25rem', borderBottom: '2px solid #e2e8f0', paddingBottom: '0.5rem', flexWrap: 'wrap' }}>
        {[
          { id: 'explorer', label: '🔍 Part A: Explorer', color: '#7c3aed' },
          { id: 'lab',      label: '🧪 Part B: Sandbox Lab', color: '#059669' },
          { id: 'quiz',     label: '🧠 Part C: Quiz',     color: '#d97706' },
        ].map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setActiveTab(tab.id)}
            style={{
              padding: '0.45rem 1rem',
              borderRadius: '20px',
              border: activeTab === tab.id ? `2px solid ${tab.color}` : '2px solid #e2e8f0',
              background: activeTab === tab.id ? tab.color : '#ffffff',
              color: activeTab === tab.id ? '#ffffff' : '#475569',
              fontWeight: 700,
              fontSize: '0.85rem',
              cursor: 'pointer',
              transition: 'all 0.15s',
            }}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* ─── Part A: Explorer ───────────────────────── */}
      {activeTab === 'explorer' && (
        <div style={{ background: '#faf5ff', borderRadius: '10px', padding: '1.25rem', border: '1px solid #e9d5ff' }}>
          <h4 style={{ margin: '0 0 0.75rem', color: '#5b21b6', fontSize: '1rem' }}>
            🔍 Explore: {level.title}
          </h4>
          <p style={{ color: '#374151', fontSize: '0.92rem', lineHeight: 1.65, margin: '0 0 0.75rem' }}>
            {level.description}
          </p>
          <div style={{ background: '#ede9fe', borderRadius: '8px', padding: '0.85rem 1rem', marginBottom: '0.75rem', border: '1px solid #c4b5fd' }}>
            <strong style={{ color: '#5b21b6' }}>🧠 Key Concept:</strong>
            <p style={{ margin: '0.35rem 0 0', fontSize: '0.88rem', color: '#4c1d95', lineHeight: 1.55 }}>
              {kingdom.id === 'rtl-understanding'
                ? `In RTL (Register Transfer Level) design, "${level.title}" is a fundamental building block. Every digital chip is built from concepts like this. Experiment with this circuit in the Part B Sandbox to see it live!`
                : `"${level.title}" is a critical stage in the ${kingdom.name} flow. Understanding it will help you design chips that meet timing, area, and power targets.`
              }
            </p>
          </div>
          <div style={{ background: '#f0fdf4', borderRadius: '8px', padding: '0.85rem 1rem', border: '1px solid #bbf7d0' }}>
            <strong style={{ color: '#065f46' }}>💡 Hands-On Practice:</strong>
            <p style={{ margin: '0.35rem 0 0', fontSize: '0.88rem', color: '#064e3b', lineHeight: 1.55 }}>
              Switch to <strong>Part B (Sandbox Lab)</strong> to open the circuit canvas. You can toggle inputs, add gates from the palette, and watch signals propagate across the waveform viewer!
            </p>
          </div>
          <button
            type="button"
            onClick={() => setActiveTab('lab')}
            style={{ marginTop: '1rem', padding: '0.5rem 1.25rem', background: '#7c3aed', color: '#fff', border: 'none', borderRadius: '20px', fontWeight: 700, fontSize: '0.85rem', cursor: 'pointer' }}
          >
            Launch Circuit Sandbox →
          </button>
        </div>
      )}

      {/* ─── Part B: Sandbox Lab (RTL Studio CAD Canvas) ───────────────────── */}
      {activeTab === 'lab' && (
        <div style={{ background: '#090d16', borderRadius: '12px', padding: '1rem', border: '1px solid #1e293b' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.85rem', flexWrap: 'wrap', gap: '0.5rem' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              <span className="badge badge--available" style={{ background: '#065f46', color: '#6ee7b7', borderColor: '#059669' }}>
                🧪 Circuit Sandbox
              </span>
              <span style={{ fontSize: '0.86rem', color: '#94a3b8' }}>
                Drag gates from the palette, wire circuits, and simulate waveforms live!
              </span>
            </div>
            <button
              type="button"
              className="btn btn--primary btn--sm"
              onClick={() => setActiveTab('quiz')}
              style={{ background: '#d97706', borderColor: '#b45309', color: '#ffffff', fontWeight: 700 }}
            >
              Proceed to Quiz →
            </button>
          </div>

          {/* Interactive Sandbox from RTL Studio */}
          <div style={{ width: '100%', height: '580px', borderRadius: '8px', overflow: 'hidden', border: '1px solid #1e293b' }}>
            <iframe
              src={getRTLSandboxUrl(level)}
              title={`RTL Sandbox - Level ${level.order}`}
              style={{ width: '100%', height: '100%', border: 'none', display: 'block', background: '#090d16' }}
              sandbox="allow-scripts allow-same-origin allow-forms allow-modals"
            />
          </div>
        </div>
      )}

      {/* ─── Part C: Quiz ───────────────────────────── */}
      {activeTab === 'quiz' && (
        <div style={{ background: '#fffbeb', borderRadius: '10px', padding: '1.25rem', border: '1px solid #fde68a' }}>
          <h4 style={{ margin: '0 0 0.75rem', color: '#92400e', fontSize: '1rem' }}>
            🧠 Concept Quiz
          </h4>
          <div style={{ background: '#fff', borderRadius: '8px', padding: '0.85rem 1rem', border: '1px solid #fde68a', marginBottom: '1rem' }}>
            <p style={{ fontWeight: 700, color: '#0f172a', fontSize: '0.9rem', margin: '0 0 0.65rem' }}>
              {quizContent.q}
            </p>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.4rem' }}>
              {quizContent.options.map((opt) => {
                const isSelected = quizAnswer === opt;
                const isCorrect = submitted && opt === quizContent.a;
                const isWrong = submitted && isSelected && opt !== quizContent.a;
                return (
                  <label
                    key={opt}
                    style={{
                      display: 'flex', alignItems: 'flex-start', gap: '0.5rem',
                      padding: '0.45rem 0.75rem', borderRadius: '6px', cursor: submitted ? 'default' : 'pointer',
                      background: isCorrect ? '#d1fae5' : isWrong ? '#fee2e2' : isSelected ? '#fef3c7' : '#f8fafc',
                      border: isCorrect ? '1px solid #6ee7b7' : isWrong ? '1px solid #fca5a5' : isSelected ? '1px solid #fde68a' : '1px solid #e2e8f0',
                      fontSize: '0.87rem', color: '#1e293b', lineHeight: 1.45,
                    }}
                  >
                    <input
                      type="radio"
                      name="quiz-final"
                      value={opt}
                      checked={isSelected}
                      onChange={() => !submitted && setQuizAnswer(opt)}
                      disabled={submitted}
                      style={{ marginTop: '0.1rem' }}
                    />
                    {opt}
                    {isCorrect && ' ✅'}
                    {isWrong && ' ❌'}
                  </label>
                );
              })}
            </div>
          </div>

          {/* Result feedback */}
          {result && (
            <div style={{
              background: result.passed ? '#f0fdf4' : '#fffbeb',
              border: `1px solid ${result.passed ? '#86efac' : '#fde68a'}`,
              borderRadius: '10px', padding: '1rem', marginBottom: '1rem',
            }}>
              <h4 style={{ margin: '0 0 0.5rem', color: result.passed ? '#15803d' : '#b45309', fontSize: '1rem' }}>
                {result.passed ? '🎉 Challenge Complete!' : '⚠️ Keep Trying!'}
              </h4>
              <p style={{ margin: '0 0 0.5rem', fontSize: '0.88rem', color: '#334155' }}>{result.feedback}</p>
              <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
                <span style={{ fontSize: '0.85rem', fontWeight: 700, color: '#d97706' }}>Score: {result.score}/{level.xpReward} XP</span>
                <span style={{ fontSize: '1.1rem' }}>{'★'.repeat(result.stars)}{'☆'.repeat(3 - result.stars)}</span>
              </div>
            </div>
          )}

          <button
            type="button"
            onClick={handleSubmit}
            disabled={submitted || !quizAnswer}
            style={{
              width: '100%', padding: '0.65rem', background: submitted ? '#6b7280' : '#d97706',
              color: '#fff', border: 'none', borderRadius: '8px', fontWeight: 700,
              fontSize: '0.95rem', cursor: submitted ? 'default' : 'pointer',
              opacity: !quizAnswer && !submitted ? 0.5 : 1,
            }}
          >
            {submitted ? '✓ Challenge Submitted!' : '✅ Submit Challenge & Earn XP'}
          </button>
        </div>
      )}
    </div>
  );
}
