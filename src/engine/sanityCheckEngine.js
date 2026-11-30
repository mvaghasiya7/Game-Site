/**
 * sanityCheckEngine.js
 * ====================
 * Engineering verification engine for Physical Design Stage Sanity Checks.
 * Supports Floorplanning (3 checks), Clock Tree Synthesis (4 checks),
 * and Routing (5 checks) using ctsEngine.js and routingEngine.js models,
 * while safely handling postponed stages without importing unintegrated modules.
 */

import { computeClockTreeMetrics, calculateSkewImpact } from './ctsEngine.js';
import { checkRoutingShorts, verifyConnectivity } from './routingEngine.js';
import { SANITY_CHECK_REQUIREMENTS } from '../logic/studentDesignContext.js';
import { CHECK_CLASSIFICATION } from '../logic/designArtifactContracts.js';

/**
 * Execute engineering evaluation for a given sanity check.
 *
 * @param {string} checkId - e.g. 'fp-drc', 'cts-clock-tree-report', 'rt-lvs'
 * @param {Object} [arg2={}] - Context or designData
 * @param {Object} [arg3=null] - Options when called with (checkId, data, options)
 * @returns {{ checkId: string, passed: boolean, canCertify: boolean, isDemonstration: boolean, certificationAllowed: boolean, metrics: Object, logOutput: Array<string>, logs: Array<string> }}
 */
export function evaluateSanityCheck(checkId, arg2 = {}, arg3 = null) {
  const logs = [];
  let passed = true;
  const metrics = {};

  let context = {};
  if (arg3 && typeof arg3 === 'object') {
    context = { ...arg3, designData: arg2 };
  } else {
    context = arg2 || {};
  }

  const isStudentDesign = Boolean(context.isStudentDesign);
  const isDefect = Boolean(context.injectDefect);
  const data = context.designData || context;

  logs.push(`[RULE-ENGINE] Initializing Educational Rule Check: ${checkId}`);

  const requirement = SANITY_CHECK_REQUIREMENTS[checkId];
  if (!requirement) {
    logs.push(`[RULE-ENGINE] ❌ Unknown sanity check identifier: "${checkId}"`);
    logs.push('[RESULT] Check rejected: Unknown ruledeck.');
    return {
      checkId,
      passed: false,
      canCertify: false,
      isDemonstration: false,
      certificationAllowed: false,
      metrics: {},
      logOutput: logs,
      logs,
    };
  }

  if (isStudentDesign && context.hasStudentDesign === false) {
    const reason =
      context.reason ||
      context.studentDesignReason ||
      'You must complete the prerequisite design levels to generate your layout geometry first.';
    logs.push(`[STUDENT-AUDIT] ❌ NO STUDENT DESIGN FOUND for check: ${checkId}`);
    logs.push(`[PREREQUISITE] ${reason}`);
    logs.push('[RESULT] Audit rejected: Incomplete student design context.');
    logs.push('[DISCLOSURE] ℹ️ Educational EDA Check: Closed-form analytical models for learning. Not foundry-qualified signoff.');
    return {
      checkId,
      passed: false,
      canCertify: false,
      isDemonstration: false,
      certificationAllowed: false,
      metrics: {},
      logOutput: logs,
      logs,
    };
  }

  if (isStudentDesign && requirement.classification === CHECK_CLASSIFICATION.PRACTICE_ONLY) {
    logs.push(`[STUDENT-AUDIT] ℹ️ Check is classified as PRACTICE_ONLY: ${checkId}`);
    logs.push('[RESULT] Audit rejected: Stage certification XP is not available for practice drills.');
    logs.push('[DISCLOSURE] ℹ️ Educational EDA Check: Closed-form analytical models for learning. Not foundry-qualified signoff.');
    return {
      checkId,
      passed: false,
      canCertify: false,
      isDemonstration: true,
      certificationAllowed: false,
      metrics: {},
      logOutput: logs,
      logs,
    };
  }

  if (isStudentDesign) {
    logs.push('[STUDENT-AUDIT] 🎓 Mode: Verifying Genuine Student Design Artifacts (Sign-Off Audit)');
  } else {
    logs.push('[DEMO-MODE] 🔬 Mode: Demonstration & Fault Drill Inspection (Stage Certification XP Disabled)');
    logs.push('[DEMO-MODE] DEMONSTRATION DRILL: Practice-only mode.');
    if (isDefect) {
      logs.push('[AUDIT-TEST] ⚠️ Intentional Defect Injection Active: Evaluating ruledeck fault tolerance...');
    }
  }

  switch (checkId) {
    // ─── Floorplanning Sanity Checks (3) ─────────────────────────
    case 'fp-drc': {
      logs.push('[DRC-FP] Initializing Macro Boundary Spacing Ruledeck...');
      logs.push('[DRC-FP] Checking Core Boundary Margin: Required >= 20.0 µm');
      let margin;
      let halo;
      if (isStudentDesign) {
        if (
          typeof data.margin !== 'number' ||
          !Number.isFinite(data.margin) ||
          typeof data.halo !== 'number' ||
          !Number.isFinite(data.halo)
        ) {
          logs.push('[STUDENT-AUDIT] ❌ INSUFFICIENT OR INVALID MEASUREMENTS: Missing margin or halo in floorplan artifact.');
          passed = false;
          break;
        }
        margin = data.margin;
        halo = data.halo;
      } else {
        margin = typeof data.margin === 'number' ? data.margin : (isDefect ? 14.0 : 20.0);
        halo = typeof data.halo === 'number' ? data.halo : (isDefect ? 8.0 : 15.0);
      }

      const marginMet = Number.isFinite(margin) && margin >= 20.0;
      const haloMet = Number.isFinite(halo) && halo >= 15.0;
      metrics.margin = margin;
      metrics.halo = halo;
      logs.push(`[DRC-FP] Core Boundary Margin: ${Number.isFinite(margin) ? margin.toFixed(1) : 'INVALID'} µm -> ${marginMet ? 'PASSED' : 'VIOLATION (< 20.0 µm)'}`);
      logs.push(`[DRC-FP] Macro-to-Macro Halo: ${Number.isFinite(halo) ? halo.toFixed(1) : 'INVALID'} µm -> ${haloMet ? 'PASSED' : 'VIOLATION (< 15.0 µm)'}`);
      passed = marginMet && haloMet;
      break;
    }
    case 'fp-connectivity': {
      logs.push('[CONN-FP] Tracing VDD/VSS Power Rings and Macro I/O Pins...');
      const floatingPins = typeof data.floatingPins === 'number' ? data.floatingPins : (isDefect ? 2 : 0);
      const ringContinuous = typeof data.ringContinuous === 'boolean' ? data.ringContinuous : (!isDefect);
      metrics.floatingPins = floatingPins;
      metrics.ringContinuous = ringContinuous;
      logs.push(`[CONN-FP] Power Rings: ${ringContinuous ? '100% Continuous (PASSED)' : 'OPEN RING SEGMENT DETECTED'}`);
      logs.push(`[CONN-FP] Floating Macro I/O Pins: ${floatingPins} -> ${floatingPins === 0 ? 'PASSED' : 'VIOLATION'}`);
      passed = ringContinuous && floatingPins === 0;
      break;
    }
    case 'fp-missing-vias': {
      logs.push('[POWER-FP] Verifying VDD/VSS Power Ring Cross-Over Via Drops...');
      const missingVias = typeof data.missingVias === 'number' ? data.missingVias : (isDefect ? 4 : 0);
      metrics.missingVias = missingVias;
      logs.push(`[POWER-FP] Power Mesh Via Intersections: ${missingVias === 0 ? '100% Validated (PASSED)' : `${missingVias} MISSING VIAS DETECTED`}`);
      passed = missingVias === 0;
      break;
    }

    // ─── Clock Tree Synthesis Sanity Checks (4) ───────────────────
    case 'cts-clock-tree-report': {
      logs.push('[CTS-REPORT] Extracting Clock Arrival Latency Across All Leaf Sinks...');
      let skew;
      let latency;
      if (isStudentDesign) {
        if (
          typeof data.skewPs !== 'number' ||
          !Number.isFinite(data.skewPs) ||
          typeof data.latencyPs !== 'number' ||
          !Number.isFinite(data.latencyPs)
        ) {
          logs.push('[STUDENT-AUDIT] ❌ INSUFFICIENT OR INVALID MEASUREMENTS: Missing skewPs or latencyPs in clock tree artifact.');
          passed = false;
          break;
        }
        skew = data.skewPs;
        latency = data.latencyPs;
        metrics.skewPs = skew;
        metrics.latencyPs = latency;
        const skewMet = Number.isFinite(skew) && skew <= 50;
        logs.push(`[CTS-REPORT] Clock Skew: ${metrics.skewPs} ps (Target: <= 50 ps) -> ${skewMet ? 'PASSED' : 'VIOLATION'}`);
        logs.push(`[CTS-REPORT] Clock Latency: ${metrics.latencyPs} ps (Limit: <= 1500 ps)`);
        passed = skewMet;
      } else if (Array.isArray(data.sinks) && data.sinks.length > 0) {
        const treeMetrics = computeClockTreeMetrics(data.sinks, 0.030);
        skew = Math.round(treeMetrics.skew * 1000);
        latency = Math.round(treeMetrics.latency * 1000);
        metrics.skewPs = skew;
        metrics.latencyPs = latency;
        const skewMet = treeMetrics.isBalanced;
        logs.push(`[CTS-REPORT] Clock Skew: ${metrics.skewPs} ps (Target: <= 30 ps) -> ${skewMet ? 'PASSED' : 'VIOLATION'}`);
        logs.push(`[CTS-REPORT] Clock Latency: ${metrics.latencyPs} ps (Limit: <= 1500 ps)`);
        passed = skewMet;
      } else {
        skew = typeof data.skewPs === 'number' ? data.skewPs : (isDefect ? 110 : 25);
        latency = typeof data.latencyPs === 'number' ? data.latencyPs : (isDefect ? 320 : 180);
        metrics.skewPs = skew;
        metrics.latencyPs = latency;
        const skewMet = Number.isFinite(skew) && skew <= 50;
        logs.push(`[CTS-REPORT] Clock Skew: ${metrics.skewPs} ps (Target: <= 50 ps) -> ${skewMet ? 'PASSED' : 'VIOLATION'}`);
        logs.push(`[CTS-REPORT] Clock Latency: ${metrics.latencyPs} ps (Limit: <= 1500 ps)`);
        passed = skewMet;
      }
      break;
    }
    case 'cts-timing-reports': {
      logs.push('[CTS-TIMING] Verifying Setup and Hold Slacks with CTS Skew Injection...');
      let setupSlack;
      let holdSlack;
      if (isStudentDesign) {
        if (
          typeof data.setupSlack !== 'number' ||
          !Number.isFinite(data.setupSlack) ||
          typeof data.holdSlack !== 'number' ||
          !Number.isFinite(data.holdSlack)
        ) {
          logs.push('[STUDENT-AUDIT] ❌ INSUFFICIENT OR INVALID MEASUREMENTS: Missing setupSlack or holdSlack in CTS timing artifact.');
          passed = false;
          break;
        }
        setupSlack = data.setupSlack;
        holdSlack = data.holdSlack;
      } else {
        const combNs = typeof data.tCombNs === 'number' ? data.tCombNs : (isDefect ? 0.88 : 0.60);
        const captureArrivalNs = typeof data.captureArrivalNs === 'number' ? data.captureArrivalNs : 0.21;
        const timing = calculateSkewImpact({
          periodNs: 1.0,
          tCqNs: 0.10,
          tCombNs: combNs,
          tSetupNs: 0.08,
          tHoldNs: 0.04,
          launchArrivalNs: 0.20,
          captureArrivalNs: captureArrivalNs,
        });
        setupSlack = typeof data.setupSlack === 'number' ? data.setupSlack : timing.setupSlack;
        holdSlack = typeof data.holdSlack === 'number' ? data.holdSlack : timing.holdSlack;
      }
      metrics.setupSlackPs = Math.round(setupSlack * 1000);
      metrics.holdSlackPs = Math.round(holdSlack * 1000);
      const setupPassed = setupSlack >= 0;
      const holdPassed = holdSlack >= 0;
      logs.push(`[CTS-TIMING] Setup Slack: ${metrics.setupSlackPs >= 0 ? '+' : ''}${metrics.setupSlackPs} ps -> ${setupPassed ? 'MET (PASSED)' : 'VIOLATION'}`);
      logs.push(`[CTS-TIMING] Hold Slack: ${metrics.holdSlackPs >= 0 ? '+' : ''}${metrics.holdSlackPs} ps -> ${holdPassed ? 'MET (PASSED)' : 'VIOLATION'}`);
      passed = setupPassed && holdPassed;
      break;
    }
    case 'cts-power': {
      logs.push('[CTS-POWER] Quantifying Clock Network Buffer Dynamic Dissipation...');
      let powerMw;
      if (isStudentDesign) {
        if (typeof data.powerMw !== 'number' || !Number.isFinite(data.powerMw)) {
          logs.push('[STUDENT-AUDIT] ❌ INSUFFICIENT OR INVALID MEASUREMENTS: Missing powerMw in CTS power artifact.');
          passed = false;
          break;
        }
        powerMw = data.powerMw;
      } else {
        powerMw = typeof data.powerMw === 'number' ? data.powerMw : (isDefect ? 8.5 : 3.0);
      }
      metrics.clockPowerMw = powerMw;
      const powerMet = Number.isFinite(powerMw) && powerMw <= 5.0;
      logs.push(`[CTS-POWER] Clock Tree Dynamic Power: ${powerMw.toFixed(1)} mW (Budget: <= 5.0 mW) -> ${powerMet ? 'PASSED' : 'OVER_BUDGET'}`);
      passed = powerMet;
      break;
    }
    case 'cts-qor': {
      logs.push('[CTS-QOR] Verifying Maximum Clock Transition Time (Slew)...');
      const maxSlewPs = typeof data.maxSlewPs === 'number' ? data.maxSlewPs : (isDefect ? 110 : 42);
      metrics.maxSlewPs = maxSlewPs;
      const slewMet = Number.isFinite(maxSlewPs) && maxSlewPs <= 80;
      logs.push(`[CTS-QOR] Max Clock Slew: ${maxSlewPs} ps (Limit: <= 80 ps) -> ${slewMet ? 'PASSED' : 'SLEW_VIOLATION'}`);
      passed = slewMet;
      break;
    }

    // ─── Routing Sanity Checks (5) ───────────────────────────────
    case 'rt-routes': {
      logs.push('[ROUTE-CHK] Inspecting Detailed Routing Track Continuity (Educational Practice Drill)...');
      const unrouted = typeof data.unroutedNets === 'number' ? data.unroutedNets : (typeof data.unrouted === 'number' ? data.unrouted : (isDefect ? 2 : 0));
      metrics.unroutedNets = unrouted;
      logs.push(`[ROUTE-CHK] Unrouted Nets (Opens): ${unrouted} -> ${unrouted === 0 ? '100% Routed (PASSED)' : 'OPEN NETS DETECTED'}`);
      passed = unrouted === 0;
      break;
    }
    case 'rt-lvs': {
      logs.push('[LVS-CHK] Running Educational Wire/Via Connectivity & Short-Circuit Audit...');
      logs.push('[LVS-CHK] Scope Disclosure: Simplified pin-to-pin wire/via graph check (real LVS compares extracted SPICE transistor netlists).');
      let hasShort;
      let hasOpen = false;
      let lvsMatch;
      let connectivityVerified = false;

      if (isStudentDesign) {
        if (typeof data.shorts !== 'number' || typeof data.lvsMatch !== 'boolean') {
          logs.push('[STUDENT-AUDIT] ❌ INSUFFICIENT OR INVALID MEASUREMENTS: Missing shorts count or lvsMatch boolean in routing artifact.');
          passed = false;
          break;
        }
        if (Array.isArray(data.netlist) && Array.isArray(data.segments)) {
          const conn = verifyConnectivity(data.netlist, data.segments, data.vias || []);
          hasShort = conn.shortedNets.length > 0;
          hasOpen = conn.openNets.length > 0;
          connectivityVerified = conn.allConnected;
          lvsMatch = conn.allConnected && data.lvsMatch;
        } else {
          hasShort = data.shorts > 0;
          hasOpen = typeof data.opens === 'number' ? data.opens > 0 : false;
          connectivityVerified = Boolean(data.connectivityVerified ?? (data.lvsMatch && !hasShort && !hasOpen));
          lvsMatch = Boolean(data.lvsMatch) && !hasShort && !hasOpen;
        }
      } else if (Array.isArray(data.netlist) && Array.isArray(data.segments)) {
        const conn = verifyConnectivity(data.netlist, data.segments, data.vias || []);
        hasShort = conn.shortedNets.length > 0;
        hasOpen = conn.openNets.length > 0;
        connectivityVerified = conn.allConnected;
        lvsMatch = conn.allConnected;
      } else if (Array.isArray(data.segments) && data.segments.length > 0) {
        const shortCheck = checkRoutingShorts(data.segments);
        hasShort = shortCheck.hasShort;
        connectivityVerified = false;
        lvsMatch = !shortCheck.hasShort;
        logs.push('[LVS-CHK] Note: Geometry short check only (no netlist pins supplied for open-circuit trace).');
      } else {
        hasShort = typeof data.shorts === 'number' ? data.shorts > 0 : (typeof data.hasShort === 'boolean' ? data.hasShort : isDefect);
        hasOpen = typeof data.opens === 'number' ? data.opens > 0 : false;
        connectivityVerified = typeof data.connectivityVerified === 'boolean' ? data.connectivityVerified : (!hasShort && !hasOpen);
        lvsMatch = typeof data.lvsMatch === 'boolean' ? (data.lvsMatch && !hasShort && !hasOpen) : (!hasShort && !hasOpen);
      }

      metrics.hasShort = hasShort;
      metrics.hasOpen = hasOpen;
      metrics.connectivityVerified = connectivityVerified;
      metrics.lvsMatch = lvsMatch;
      logs.push(`[LVS-CHK] Electrical Shorts: ${hasShort ? 'FAIL (Short detected)' : '0 Shorts (PASSED)'}`);
      logs.push(`[LVS-CHK] Open Circuits: ${hasOpen ? 'FAIL (Disconnected net detected)' : '0 Detected Opens (PASSED)'}`);
      logs.push(`[LVS-CHK] Topological Connectivity Match: ${lvsMatch ? 'MATCHED (PASSED)' : 'MISMATCH'}`);
      passed = !hasShort && !hasOpen && lvsMatch;
      break;
    }
    case 'rt-timing': {
      logs.push('[TIMING-RT] Educational Post-Route RC Parasitic Delay Drill (Practice Only)...');
      const wnsPs = typeof data.wnsPs === 'number' ? data.wnsPs : (isDefect ? -55 : 18);
      metrics.wnsPs = wnsPs;
      const timingMet = Number.isFinite(wnsPs) && wnsPs >= 0;
      logs.push(`[TIMING-RT] Simulated Post-Route Worst Negative Slack (WNS): ${wnsPs >= 0 ? '+' : ''}${wnsPs} ps -> ${timingMet ? 'MET (PASSED)' : 'TIMING_VIOLATION'}`);
      passed = timingMet;
      break;
    }
    case 'rt-design': {
      logs.push('[DRC-RT] Verifying Via Enclosure and Preferred Routing Metal Spacing...');
      let viaEnclosureUm;
      let drcErrors;
      if (isStudentDesign) {
        const enc = typeof data.viaEnclosureUm === 'number' ? data.viaEnclosureUm : data.enclosureUm;
        if (typeof enc !== 'number' || !Number.isFinite(enc) || typeof data.drcErrors !== 'number') {
          logs.push('[STUDENT-AUDIT] ❌ INSUFFICIENT OR INVALID MEASUREMENTS: Missing via enclosure or DRC error count in routing artifact.');
          passed = false;
          break;
        }
        viaEnclosureUm = enc;
        drcErrors = data.drcErrors;
      } else {
        viaEnclosureUm = typeof data.viaEnclosureUm === 'number' ? data.viaEnclosureUm : (isDefect ? 0.005 : 0.012);
        drcErrors = typeof data.drcErrors === 'number' ? data.drcErrors : (isDefect ? 3 : 0);
      }
      metrics.viaEnclosureUm = viaEnclosureUm;
      metrics.drcErrors = drcErrors;
      const encMet = Number.isFinite(viaEnclosureUm) && viaEnclosureUm >= 0.010;
      const drcMet = drcErrors === 0;
      logs.push(`[DRC-RT] Via Layer Enclosure: ${(viaEnclosureUm * 1000).toFixed(0)} nm (Rule: >= 10 nm) -> ${encMet ? 'PASSED' : 'ENCLOSURE_VIOLATION'}`);
      logs.push(`[DRC-RT] Preferred Directions & Min Pitch DRC: ${drcMet ? '0 Violations (PASSED)' : `${drcErrors} DRC VIOLATIONS DETECTED`}`);
      passed = encMet && drcMet;
      break;
    }
    case 'rt-constraints': {
      logs.push('[CONST-RT] Checking Signal Integrity and Peak Crosstalk Glitch Noise...');
      let noiseMv;
      let maxLimit = 50;
      if (isStudentDesign) {
        const val = typeof data.glitchVoltageMv === 'number' ? data.glitchVoltageMv : data.maxVictimNoiseMv;
        if (typeof val !== 'number' || !Number.isFinite(val)) {
          logs.push('[STUDENT-AUDIT] ❌ INSUFFICIENT OR INVALID MEASUREMENTS: Missing glitchVoltageMv in routing artifact.');
          passed = false;
          break;
        }
        noiseMv = val;
        maxLimit = typeof data.maxAllowedNoiseMv === 'number' ? data.maxAllowedNoiseMv : 50;
        metrics.noiseMv = noiseMv;
        const noiseMet = Number.isFinite(noiseMv) && noiseMv <= maxLimit;
        logs.push(`[CONST-RT] Peak Crosstalk Glitch Noise: ${noiseMv} mV (Budget: <= ${maxLimit} mV) -> ${noiseMet ? 'PASSED' : 'SI_NOISE_VIOLATION'}`);
        passed = noiseMet;
      } else if (typeof data.unconstrained === 'number') {
        const unconstrainedMet = data.unconstrained === 0;
        metrics.unconstrainedPaths = data.unconstrained;
        logs.push(`[CONST-RT] Unconstrained Timing Paths: ${data.unconstrained} -> ${unconstrainedMet ? 'PASSED' : 'VIOLATION'}`);
        passed = unconstrainedMet;
      } else {
        noiseMv = typeof data.glitchVoltageMv === 'number' ? data.glitchVoltageMv : (typeof data.noiseMv === 'number' ? data.noiseMv : (isDefect ? 65 : 25));
        metrics.noiseMv = noiseMv;
        const noiseMet = Number.isFinite(noiseMv) && noiseMv <= maxLimit;
        logs.push(`[CONST-RT] Peak Crosstalk Glitch Noise: ${noiseMv} mV (Budget: <= ${maxLimit} mV) -> ${noiseMet ? 'PASSED' : 'SI_NOISE_VIOLATION'}`);
        passed = noiseMet;
      }
      break;
    }

    // ─── Archived Stage Checks (Non-integrated stages) ────────────
    default: {
      logs.push(`[RULE-ENGINE] Stage check "${checkId}" belongs to an archived industrial stage (practice demonstration only).`);
      logs.push(
        isDefect
          ? '[RULE-ENGINE] ❌ Violation injected for demonstration.'
          : '[RULE-ENGINE] ✓ Reference demonstration parameters checked clean.'
      );
      passed = !isStudentDesign && !isDefect;
      break;
    }
  }

  logs.push(`[RESULT] Verification completed with status: ${passed ? 'CLEAN_PASS' : 'RULE_VIOLATION'}`);
  logs.push('[DISCLOSURE] ℹ️ Educational EDA Check: Closed-form analytical models for learning. Not foundry-qualified signoff.');

  const canCertify =
    isStudentDesign &&
    passed &&
    requirement.classification === CHECK_CLASSIFICATION.CERTIFIABLE_EDUCATIONAL_CHECK;

  return {
    checkId,
    passed,
    canCertify,
    isDemonstration: !isStudentDesign,
    certificationAllowed: canCertify,
    metrics,
    logOutput: logs,
    logs,
  };
}
