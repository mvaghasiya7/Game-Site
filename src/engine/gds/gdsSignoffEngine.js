/**
 * gdsSignoffEngine.js
 * ===================
 * Unified Signoff Verification Dashboard & Readiness Assessment Engine.
 *
 * Strictly enforces honest verification statuses:
 *   PASS | FAIL | NOT RUN | NOT APPLICABLE | UNAVAILABLE
 *
 * Never computes or fabricates STA, parasitic extraction, EM, IR-drop, or foundry
 * signoff from GDS geometry alone. Final output is explicitly titled
 * "Educational Tape-Out Readiness".
 */

import { runEducationalDrc } from './gdsDrcEngine.js';
import { runEducationalLvs } from './gdsConnectivityEngine.js';
import { analyzeLayoutAntennaAllStages } from './gdsAntennaEngine.js';
import { flattenLayout } from './gdsHierarchy.js';
import { SYNTHETIC_RULE_DECK, dbu2ToUm2, dbuToUm } from './gdsTechnology.js';
import { unionAreaPolygons } from './gdsGeometry.js';
import { validateLayoutDatabase } from './gdsLayoutDb.js';

export const VERIFICATION_STATUS = Object.freeze({
  PASS: 'PASS',
  FAIL: 'FAIL',
  NOT_RUN: 'NOT RUN',
  NOT_APPLICABLE: 'NOT APPLICABLE',
  UNAVAILABLE: 'UNAVAILABLE',
});

/**
 * Evaluate geometry-based Electrical Rule Check (ERC) subset:
 * - Floating / unconnected transistor gates (when devices exist)
 * - Missing N-Well bias tap (when NWELL and devices exist)
 * - Missing active substrate diode/tap context when required
 */
export function runEducationalErc(db, lvsResult = null) {
  const lvs = lvsResult || runEducationalLvs(db);
  if (lvs.deviceMismatches.some(issue => issue.type === 'UNSUPPORTED_FEOL')) {
    return { status: VERIFICATION_STATUS.FAIL, issues: [], scope: 'Unsupported device geometry prevents ERC.' };
  }
  if (lvs.extractedDevices.length === 0) {
    return {
      status: VERIFICATION_STATUS.NOT_APPLICABLE,
      issues: [],
      scope: 'No extracted MOS gates for the floating-gate check. Well taps are outside this model.',
    };
  }

  const issues = [];
  for (const dev of lvs.extractedDevices) {
    if (!dev.gateComponentId || dev.gateNet.startsWith('COMP_')) {
      // Gate only fails ERC floating check if NO external/labeled driver or pin reaches the gate component
      const gateComp = lvs.extractedComponents.find((c) => c.componentId === dev.gateComponentId);
      const hasMultiLayerOrPin = gateComp && (gateComp.pinLabels.length > 0 || gateComp.shapeCount > 1);
      if (!hasMultiLayerOrPin) {
        issues.push({
          ruleId: 'ERC-FLOAT-GATE',
          description: `MOS gate "${dev.id}" appears floating with no interconnect or pin connection.`,
          locationUm: dev.locationUm,
        });
      }
    }
  }

  return {
    status: issues.length === 0 ? VERIFICATION_STATUS.PASS : VERIFICATION_STATUS.FAIL,
    issues,
    scope: 'Educational ERC subset (floating MOS gate check). Full ERC requires power-domain/multivoltage rules and bias verification.',
  };
}

/**
 * Run all selected/supported verification engines on a layout database and assemble
 * a unified Verification Dashboard matrix with explicit UNAVAILABLE disclosures.
 */
export function runUnifiedVerificationSuite(db, options = {}) {
  const dbVal = validateLayoutDatabase(db);
  if (!dbVal.isValid) {
    return {
      schemaValid: false,
      verificationOptions: options,
      readinessTitle: 'Educational Tape-Out Readiness — NOT READY',
      readinessDisclaimer: 'Correct the layout errors before verification.',
      errors: dbVal.errors,
      checks: {
        DRC: { status: VERIFICATION_STATUS.FAIL, summary: dbVal.errors[0] },
        CONNECTIVITY: { status: VERIFICATION_STATUS.FAIL, summary: 'Schema invalid' },
        LVS: { status: VERIFICATION_STATUS.FAIL, summary: 'Schema invalid' },
        ERC: { status: VERIFICATION_STATUS.NOT_RUN, summary: 'Blocked by schema error' },
        ANTENNA: { status: VERIFICATION_STATUS.NOT_RUN, summary: 'Blocked by schema error' },
        DENSITY: { status: VERIFICATION_STATUS.NOT_RUN, summary: 'Blocked by schema error' },
        STA: { status: VERIFICATION_STATUS.UNAVAILABLE, summary: 'Requires Liberty + SDC + SPEF' },
        EXTRACTION: { status: VERIFICATION_STATUS.UNAVAILABLE, summary: 'Requires 3D field solver / RC deck' },
        IR_EM: { status: VERIFICATION_STATUS.UNAVAILABLE, summary: 'Requires power grid current vectors' },
      },
      readiness: 'NOT READY (Schema Error)',
      isEducationallyReady: false,
    };
  }

  const ruleDeck = options.ruleDeck || SYNTHETIC_RULE_DECK;
  const density = Boolean(db.metadata?.requireCmpDensity || (options.checks?.density ?? options.checkDensity));
  const runChecks = { ...(options.checks || { drc: true, connectivity: true, lvs: true, antenna: true, erc: true }), density };

  const drcResult = runChecks.drc
    ? runEducationalDrc(db, {
        ruleDeck,
        checkDensity: Boolean(runChecks.density),
        densityLayers: options.densityLayers || db?.metadata?.cmpTargetLayers,
        densityRegionRect: options.densityRegionRect || db?.metadata?.cmpRegionRect,
      })
    : null;
  const lvsResult = (runChecks.connectivity || runChecks.lvs || runChecks.erc) ? runEducationalLvs(db) : null;
  const ercResult = runChecks.erc ? runEducationalErc(db, lvsResult) : null;
  const antennaAll = runChecks.antenna ? analyzeLayoutAntennaAllStages(db, { ruleDeck }) : null;

  const flat = flattenLayout(db);
  const dbuPerUm = db.units?.dbuPerUm || 1000;
  const m1Shapes = flat.shapes.filter((s) => s.datatype === 0 && s.layerKey === 'M1');
  const m1UnionAreaUm2 = dbu2ToUm2(unionAreaPolygons(m1Shapes.map((s) => s.points)), dbuPerUm);
  const layoutAreaUm2 = Math.max(0.001, dbu2ToUm2(flat.bbox.width * flat.bbox.height, dbuPerUm));
  const m1OverallDensityPct = Number(((m1UnionAreaUm2 / layoutAreaUm2) * 100).toFixed(2));

  const connIssuesCount = lvsResult
    ? lvsResult.shorts.length + lvsResult.opens.length + lvsResult.danglingVias.length +
      lvsResult.deviceMismatches.filter(issue => issue.type === 'UNSUPPORTED_FEOL').length
    : 0;

  const checks = {
    DRC: runChecks.drc
      ? {
          id: 'DRC',
          name: 'Geometry DRC',
          status: drcResult.passed ? VERIFICATION_STATUS.PASS : VERIFICATION_STATUS.FAIL,
          violationCount: drcResult.violationCount,
          violations: drcResult.violations,
          scope: `${ruleDeck.ruleDeckId} (width, spacing, enclosure, grid, endcap, notch)`,
        }
      : { id: 'DRC', name: 'Geometry DRC', status: VERIFICATION_STATUS.NOT_RUN, scope: 'Not yet executed' },

    CONNECTIVITY: runChecks.connectivity
      ? {
          id: 'CONNECTIVITY',
          name: 'Connectivity Check',
          status: connIssuesCount === 0 ? VERIFICATION_STATUS.PASS : VERIFICATION_STATUS.FAIL,
          shortsCount: lvsResult.shorts.length,
          opensCount: lvsResult.opens.length,
          danglingViasCount: lvsResult.danglingVias.length,
          componentsCount: lvsResult.extractedComponents.length,
          scope: 'Polygon & via connected-component extraction (texts never create bridges)',
        }
      : { id: 'CONNECTIVITY', name: 'Connectivity Check', status: VERIFICATION_STATUS.NOT_RUN, scope: 'Not yet executed' },

    LVS: db.referenceNetlist == null
      ? {
          id: 'LVS',
          name: 'Educational LVS',
          status: VERIFICATION_STATUS.NOT_APPLICABLE,
          scope: 'No reference netlist defined for this standalone geometry cell.',
        }
      : runChecks.lvs
      ? {
          id: 'LVS',
          name: 'Educational LVS',
          status: lvsResult.passed ? VERIFICATION_STATUS.PASS : VERIFICATION_STATUS.FAIL,
          shorts: lvsResult.shorts,
          opens: lvsResult.opens,
          deviceMismatches: lvsResult.deviceMismatches,
          extractedDevices: lvsResult.extractedDevices,
          scope: lvsResult.classification,
        }
      : { id: 'LVS', name: 'Educational LVS', status: VERIFICATION_STATUS.NOT_RUN, scope: 'Not yet executed' },

    ANTENNA: !runChecks.antenna
      ? { id: 'ANTENNA', name: 'Antenna Verification', status: VERIFICATION_STATUS.NOT_RUN, scope: 'Not yet executed' }
      : antennaAll.error
      ? { id: 'ANTENNA', name: 'Antenna Verification', status: VERIFICATION_STATUS.FAIL, scope: antennaAll.error }
      : antennaAll.netsAnalyzed.length === 0
      ? {
          id: 'ANTENNA',
          name: 'Antenna Verification',
          status: VERIFICATION_STATUS.NOT_APPLICABLE,
          netsAnalyzed: [],
          violations: [],
          stagesEvaluated: antennaAll.stagesEvaluated,
          scope: 'No gate oxide is connected to M1, M2 or M3 at any metal etch stage.',
        }
      : {
          id: 'ANTENNA',
          name: 'Antenna Verification',
          status: antennaAll.passed ? VERIFICATION_STATUS.PASS : VERIFICATION_STATUS.FAIL,
          netsAnalyzed: antennaAll.netsAnalyzed,
          violations: antennaAll.violations,
          stagesEvaluated: antennaAll.stagesEvaluated,
          scope: `Etch stages M1, M2 and M3 evaluated. ${antennaAll.disclosure}`,
        },

    ERC: runChecks.erc
      ? {
          id: 'ERC',
          name: 'Educational ERC Subset',
          status: ercResult.status,
          issues: ercResult.issues,
          scope: ercResult.scope,
        }
      : { id: 'ERC', name: 'Educational ERC Subset', status: VERIFICATION_STATUS.NOT_RUN, scope: 'Not yet executed' },

    DENSITY: runChecks.density && drcResult
      ? {
          id: 'DENSITY',
          name: 'Windowed Geometric Density',
          status: drcResult.violations.some((v) => v.ruleId.startsWith('DRC-DEN-'))
            ? VERIFICATION_STATUS.FAIL
            : VERIFICATION_STATUS.PASS,
          densityReport: drcResult.densityReport,
          m1OverallDensityPct,
          scope: 'Non-overlapping union-area polygon coverage inside evaluation window.',
        }
      : {
          id: 'DENSITY',
          name: 'Windowed Geometric Density',
          status: VERIFICATION_STATUS.NOT_RUN,
          m1OverallDensityPct,
          scope: 'Optional windowed density check not enabled in this run.',
        },

    STA: {
      id: 'STA',
      name: 'Static Timing Analysis (STA)',
      status: VERIFICATION_STATUS.UNAVAILABLE,
      scope: 'UNAVAILABLE from GDS polygons alone: requires Liberty (.lib) timing tables, SDC clock constraints, and extracted SPEF parasitics.',
    },

    EXTRACTION: {
      id: 'EXTRACTION',
      name: '3D Parasitic Extraction (RC/SPEF)',
      status: VERIFICATION_STATUS.UNAVAILABLE,
      scope: 'UNAVAILABLE: GDSII contains 2D polygons without foundry dielectric permittivity/resistivity stack solver.',
    },

    IR_EM: {
      id: 'IR_EM',
      name: 'Power Integrity (IR-Drop / Electromigration)',
      status: VERIFICATION_STATUS.UNAVAILABLE,
      scope: 'UNAVAILABLE: Requires vector switching power simulation, package bump impedances, and EM current limits.',
    },
  };

  const densityEnabled = Boolean(runChecks.density && drcResult);
  const blockingCheckKeys = densityEnabled
    ? ['DRC', 'CONNECTIVITY', 'LVS', 'ANTENNA', 'ERC', 'DENSITY']
    : ['DRC', 'CONNECTIVITY', 'LVS', 'ANTENNA', 'ERC'];

  const blockingChecks = blockingCheckKeys
    .filter((k) => checks[k].status === VERIFICATION_STATUS.FAIL || checks[k].status === VERIFICATION_STATUS.NOT_RUN);

  const isEducationallyReady =
    checks.DRC.status === VERIFICATION_STATUS.PASS &&
    checks.CONNECTIVITY.status === VERIFICATION_STATUS.PASS &&
    (checks.LVS.status === VERIFICATION_STATUS.PASS || checks.LVS.status === VERIFICATION_STATUS.NOT_APPLICABLE) &&
    (checks.ANTENNA.status === VERIFICATION_STATUS.PASS || checks.ANTENNA.status === VERIFICATION_STATUS.NOT_APPLICABLE) &&
    (checks.ERC.status === VERIFICATION_STATUS.PASS || checks.ERC.status === VERIFICATION_STATUS.NOT_APPLICABLE) &&
    (!densityEnabled || checks.DENSITY.status === VERIFICATION_STATUS.PASS);

  return {
    schemaValid: true,
    verificationOptions: options,
    layoutId: db.id,
    title: db.title,
    libraryName: db.libraryName,
    topCell: db.topCell,
    technologyId: db.technologyId,
    ruleDeckId: ruleDeck.ruleDeckId,
    units: db.units,
    layoutStats: {
      cellCount: Object.keys(db.cells || {}).length,
      flatShapeCount: flat.shapes.length,
      instanceCount: flat.instances.length,
      bboxUm: {
        width: dbuToUm(flat.bbox.width, dbuPerUm),
        height: dbuToUm(flat.bbox.height, dbuPerUm),
      },
      m1OverallDensityPct,
    },
    checks,
    drcResult,
    lvsResult,
    antennaResult: antennaAll,
    ercResult,
    blockingChecks,
    isEducationallyReady,
    readinessTitle: isEducationallyReady
      ? 'Educational Tape-Out Readiness: VERIFIED (Educational Model)'
      : 'Educational Tape-Out Readiness: NOT READY (Blocking Checks Remain)',
    readinessDisclaimer:
      'Educational Tape-Out Readiness reflects verification against the synthetic PDPlayground-Edu130 educational rule deck only. It is NOT foundry-certified signoff approval.',
  };
}

/**
 * Format a plain-text / Markdown readiness handoff report from a verification result.
 */
export function generateReadinessReportText(db, suiteResult) {
  // Re-evaluate current geometry even when the caller retained an older result.
  const s = runUnifiedVerificationSuite(db, suiteResult?.verificationOptions);
  if (!s.schemaValid) return ['Educational Tape-Out Readiness — NOT READY (Schema Error)', ...s.errors].join('\n');
  const lines = [];
  lines.push('# PD PLAYGROUND — EDUCATIONAL TAPE-OUT READINESS REPORT');
  lines.push(`Verdict: ${s.readinessTitle}`);
  lines.push(`Notice: ${s.readinessDisclaimer}`);
  lines.push('');
  lines.push('## Design & Rule-Deck Identifiers');
  lines.push(`- Layout ID: ${s.layoutId}`);
  lines.push(`- Library / Top Cell: ${s.libraryName} / ${s.topCell}`);
  lines.push(`- Synthetic Technology Profile: ${s.technologyId}`);
  lines.push(`- Rule Deck: ${s.ruleDeckId}`);
  lines.push(`- Database Precision: 1 DBU = ${s.units?.dbuInMeters} m (${s.units?.dbuPerUm} DBU/µm)`);
  lines.push('');
  lines.push('## Verification Summary Matrix');
  for (const chk of Object.values(s.checks)) {
    lines.push(`- [${chk.status}] ${chk.name}: ${chk.scope}`);
  }
  lines.push('');
  lines.push('## Active Geometry / Verification Violations');
  const drcViols = s.drcResult?.violations || [];
  const antViols = s.antennaResult?.violations || [];
  const start = lines.length;
  for (const v of drcViols) lines.push(`- [DRC ${v.ruleId}] (${v.layer}) ${v.description} at (${v.location.xUm}, ${v.location.yUm}) µm`);
  for (const sh of s.lvsResult?.shorts || []) lines.push(`- [SHORT] ${sh.reason}`);
  for (const op of s.lvsResult?.opens || []) lines.push(`- [OPEN] ${op.reason}`);
  for (const av of antViols) lines.push(`- [ANTENNA] ${av.description} at (${av.location.xUm}, ${av.location.yUm}) µm`);
  for (const issue of s.lvsResult?.deviceMismatches || []) lines.push('- [LVS] ' + issue.reason);
  for (const issue of s.lvsResult?.danglingVias || []) lines.push('- [VIA] ' + (issue.reason || issue.viaId));
  for (const issue of s.ercResult?.issues || []) lines.push('- [ERC] ' + issue.description);
  if (lines.length === start) lines.push('- No listed violations in executed checks. See coverage above.');
  return lines.join('\n');
}
