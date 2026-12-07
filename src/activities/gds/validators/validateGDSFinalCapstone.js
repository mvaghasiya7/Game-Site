/**
 * validateGDSFinalCapstone.js
 * ===========================
 * Deterministic validator for Level 5 (gds-5): Final Tape-Out Capstone (`CHIP_TAPEOUT_TOP`).
 * Evaluates the ACTUAL repaired capstone layout using `runUnifiedVerificationSuite`,
 * checks binary GDSII stream / readiness report generation, and builds a versioned
 * `gds.mask_stream` artifact envelope (`Educational Tape-Out Readiness`).
 */

import { flattenLayout } from '../../../engine/gds/gdsHierarchy.js';
import { createTapeoutCapstonePreset } from '../../../engine/gds/gdsPresets.js';
import { runUnifiedVerificationSuite } from '../../../engine/gds/gdsSignoffEngine.js';
import { exportLayoutToGdsBinary, importGdsBinaryToLayout } from '../../../engine/gds/gdsStreamBinary.js';
import { ARTIFACT_KINDS, createDesignArtifact } from '../../../logic/designArtifactContracts.js';

export const CORRECT_FLOW_SUMMARY_ID = 'opt-full-flow-summary';

export function withCapstoneSpecification(layoutDb, preset = createTapeoutCapstonePreset()) {
  return {
    ...layoutDb,
    referenceNetlist: preset.referenceNetlist,
    metadata: { ...layoutDb.metadata, requireCmpDensity: true, cmpTargetLayers: ['M1', 'M2'],
      cmpRegionRect: preset.metadata.cmpRegionRect },
  };
}

export function inspectCapstone(layoutDb) {
  // The exercise owns its specification. Only the student's geometry is evidence.
  const preset = createTapeoutCapstonePreset();
  const correctLayout = layoutDb.topCell === preset.topCell && layoutDb.units?.dbuPerUm === preset.units.dbuPerUm;
  const cmpRegionRect = preset.metadata.cmpRegionRect;
  const gradedLayout = withCapstoneSpecification(layoutDb, preset);
  const checks = {
    checkDensity: true,
    densityLayers: ['M1', 'M2'],
    densityRegionRect: cmpRegionRect,
  };
  const suite = runUnifiedVerificationSuite(gradedLayout, checks);
  // Preserve both ends of repeated pin names. Dropping one OUT label hides an open.
  const top = layoutDb.cells?.[layoutDb.topCell];
  const missingPins = preset.cells[preset.topCell].texts.filter(pin => !suite.schemaValid || !top.texts?.some(t => t.text === pin.text && t.layerKey === pin.layerKey &&
      t.x === pin.x && t.y === pin.y && [0, 20].includes(t.datatype)));
  const pinsPresent = missingPins.length === 0;

  // The two unlabelled bus tracks must still span the original horizontal extent on
  // separate components. Allow moved or segmented wires and regenerated IDs.
  const tracks = new Map();
  if (suite.schemaValid) {
    for (const shape of flattenLayout(layoutDb).shapes) {
      const b = shape.bbox;
      if (shape.layerKey === 'M1' && shape.datatype === 0)
        tracks.set(shape.id, b);
    }
  }
  const buses = (suite.lvsResult?.extractedComponents || []).filter(component => {
    if (component.pinLabels.length) return false;
    const spans = component.nodeIds.map(id => tracks.get(id)).filter(Boolean);
    return spans.some(b => b.x1 <= 400) && spans.some(b => b.x2 >= 1600);
  });
  // The GATE_SIG route must actually reach the gate of the load transistor. The reference
  // has no device list, so check the extracted MOS gate net directly; otherwise deleting the
  // via that joins W_ANT_M2 to the gate would leave a floating gate that LVS cannot see.
  const gateLoadDriven = (suite.lvsResult?.extractedDevices || []).some(
    (device) => device.gateNet === 'GATE_SIG' && !device.sourceDrainShorted,
  );
  return { suite, preset, checks, correctLayout, pinsPresent, missingPins, buses, busesPresent: buses.length >= 2, gateLoadDriven };
}

export function validateGDSFinalCapstone(submission) {
  if (!submission || typeof submission !== 'object') {
    return {
      passed: false,
      score: 0,
      stars: 0,
      feedback: 'Please inspect CHIP_TAPEOUT_TOP, repair all 8 seeded violations (7 layout/LVS/antenna bugs + CMP density fill), verify binary .gds export, and complete the ASIC flow summary.',
    };
  }

  const {
    layoutDb,
    exportedGdsVerified = false,
    flowSummaryConcept,
  } = submission;

  if (!layoutDb || typeof layoutDb !== 'object') {
    return {
      passed: false,
      score: 0,
      stars: 0,
      feedback: 'Missing Capstone layout database: edit CHIP_TAPEOUT_TOP in the interactive Studio to resolve all 8 violations.',
    };
  }

  const { suite, preset, checks, correctLayout, pinsPresent, busesPresent, gateLoadDriven } = inspectCapstone(layoutDb);
  if (!correctLayout) {
    return { passed: false, score: 0, stars: 0, feedback: 'Restore the capstone top cell and database units.' };
  }
  const drcViolations = suite.drcResult?.violations || [];
  const geomDrcViolations = drcViolations.filter((v) => !String(v.ruleId || '').startsWith('DRC-DEN-'));
  const cmpDensityViolations = drcViolations.filter((v) => String(v.ruleId || '').startsWith('DRC-DEN-'));
  const drcNonDensityClean = suite.schemaValid && geomDrcViolations.length === 0;
  const densityClean = suite.checks.DENSITY?.status === 'PASS' && cmpDensityViolations.length === 0;
  const drcClean = suite.checks.DRC?.status === 'PASS';
  const connClean = suite.checks.CONNECTIVITY?.status === 'PASS';
  const lvsClean = pinsPresent && busesPresent && gateLoadDriven && suite.checks.LVS?.status === 'PASS';
  const antClean = suite.checks.ANTENNA?.status === 'PASS';
  const ercClean = suite.checks.ERC?.status === 'PASS' || suite.checks.ERC?.status === 'NOT APPLICABLE';
  const allChecksClean = Boolean(suite.isEducationallyReady) && densityClean && lvsClean && connClean && drcClean && antClean && ercClean;

  let binarySize = 0;
  let exportOk = false;
  if (exportedGdsVerified === true && suite.schemaValid) {
    try {
      const bin = exportLayoutToGdsBinary(layoutDb);
      binarySize = bin.length;
      const restored = importGdsBinaryToLayout(bin, { topCell: preset.topCell }).db;
      const replay = runUnifiedVerificationSuite({ ...restored, referenceNetlist: preset.referenceNetlist }, checks);
      exportOk = binarySize > 0 && restored.topCell === preset.topCell && replay.isEducationallyReady &&
        replay.checks.LVS.status === 'PASS' && replay.checks.ANTENNA.status === 'PASS';
    } catch {
      exportOk = false;
    }
  }

  const summaryOk = flowSummaryConcept === CORRECT_FLOW_SUMMARY_ID;

  let score = 0;
  if (drcNonDensityClean) score += 12;
  if (connClean && lvsClean) score += 12;
  if (antClean && ercClean) score += 8;
  if (densityClean) score += 8;
  if (summaryOk) score += 5;
  if (exportOk) score += 5;
  score = Math.min(50, score);

  let stars = 0;
  if (score >= 50) stars = 3;
  else if (score >= 38) stars = 2;
  else if (score >= 20) stars = 1;

  // Fail closed unless ALL supported engineering verification checks including CMP density pass cleanly
  const passed = allChecksClean && exportOk && summaryOk && score >= 38;

  let feedback = '';
  if (!drcNonDensityClean) {
    const first = geomDrcViolations[0];
    feedback = `Capstone DRC failed (${geomDrcViolations.length} violation(s)): ${first ? `[${first.ruleId}] ${first.description}` : 'resolve width, spacing, and enclosure bugs'}.`;
  } else if (!pinsPresent) {
    feedback = 'Restore the original capstone pin labels at their assigned layers and coordinates.';
  } else if (!busesPresent) {
    feedback = 'Keep two separate M1 bus tracks spanning x = 400 to 1600 DBU and isolated from labelled nets.';
  } else if (!gateLoadDriven) {
    feedback = 'GATE_SIG no longer reaches the gate of the load transistor. Keep the VIA1 that joins W_ANT_M2 to the gate pad so the gate is driven.';
  } else if (!connClean || !lvsClean) {
    const shCount = suite.lvsResult?.shorts?.length || 0;
    const opCount = suite.lvsResult?.opens?.length || 0;
    feedback = `Capstone Connectivity/LVS failed (${shCount} short(s), ${opCount} open(s)): check SHORT_BRIDGE_M1, missing OUT VIA1, BIAS_EN datatype 20 -> 0, and ensure dummy fill does not short signal nets.`;
  } else if (suite.checks.ANTENNA.status === 'NOT APPLICABLE') {
    feedback = 'Restore the metal connection to the capstone gate load so its antenna ratio can be measured.';
  } else if (!antClean) {
    const firstAnt = suite.antennaResult?.violations?.[0];
    feedback = `Capstone Antenna check failed (${suite.antennaResult?.violations?.length || 0} violation(s)${firstAnt ? `, first at ${firstAnt.layer} etch: ratio ${firstAnt.measuredValue} > ${firstAnt.requiredValue}` : ''}): shorten the exposed metal on the gate net, split it with a jumper on a later layer, or add a diffusion diode connected at or below that stage.`;
  } else if (!densityClean) {
    const firstDen = cmpDensityViolations[0];
    feedback = `Capstone CMP Density check failed (${cmpDensityViolations.length} window violation(s)): ${firstDen ? firstDen.description : 'insert DRC-clean M1/M2 dummy metal fill without exceeding 75%'}.`;
  } else if (!allChecksClean) {
    feedback = 'Resolve all remaining verification errors before submitting.';
  } else if (!summaryOk) {
    feedback = 'Select the accurate end-to-end ASIC flow & GDSII responsibility summary.';
  } else if (!exportOk) {
    feedback = 'Generate and verify the binary GDSII stream for this layout before submitting.';
  } else {
    feedback = '🏆 Educational Tape-Out Readiness ACHIEVED! All 8 seeded violations (DRC, LVS, Antenna, Datatype, CMP Density) fixed, binary GDSII exported, and supported verification checks passed in model scope (not foundry signoff).';
  }

  const densityReport = suite.checks.DENSITY?.densityReport || {};
  const layerReports = Object.values(densityReport);
  const cmpMinDensityPct = layerReports.length ? Math.min(...layerReports.map((r) => r.minObservedPct ?? 0)) : 0;
  const cmpMaxDensityPct = layerReports.length ? Math.max(...layerReports.map((r) => r.maxObservedPct ?? 0)) : 0;
  const cmpFailedWindows = layerReports.reduce((acc, r) => acc + (r.failedWindowCount ?? 0), 0);

  const artifacts = passed
    ? createDesignArtifact({
        kind: ARTIFACT_KINDS.GDS_MASK_STREAM,
        sourceLevelId: 'gds-5',
        inputs: {
          topCell: layoutDb.topCell,
          ruleDeckId: suite.ruleDeckId,
          technologyId: suite.technologyId,
        },
        measurements: {
          drcViolations: suite.drcResult?.violationCount ?? 0,
          shorts: suite.lvsResult?.shorts?.length ?? 0,
          opens: suite.lvsResult?.opens?.length ?? 0,
          antennaViolations: suite.antennaResult?.violations?.length ?? 0,
          cmpMinDensityPct,
          cmpMaxDensityPct,
          cmpFailedWindows,
          isEducationallyReady: true,
          gdsBinaryBytes: binarySize,
        },
        units: {
          coords: 'DBU (1nm)',
          area: 'um^2',
          density: '%',
        },
      })
    : undefined;

  return {
    passed,
    score,
    stars,
    feedback,
    drcClean,
    densityClean,
    lvsClean,
    antClean,
    exportOk,
    summaryOk,
    isEducationallyReady: allChecksClean,
    artifacts,
  };
}
