import { describe, it, expect } from 'vitest';
import {
  validateGDSIntro,
  CORRECT_GDS_CONTENTS_ID,
  CORRECT_OASIS_ID,
} from '../../activities/gds/validators/validateGDSIntro.js';
import {
  validateGDSSignoffChecks,
  CORRECT_SIGNOFF_GATE_ID,
  CORRECT_LVS_ERROR_ID,
} from '../../activities/gds/validators/validateGDSSignoffChecks.js';
import {
  validateGDSLayerStack,
  CORRECT_FEOL_ID,
  CORRECT_DATATYPE_ID,
  CORRECT_M1_LAYER_ID,
} from '../../activities/gds/validators/validateGDSLayerStack.js';
import {
  validateGDSTapeoutPrep,
  CORRECT_ANTENNA_DIODE_ID,
  CORRECT_OPC_ID,
  CORRECT_CMP_CONCEPT_ID,
  buildSolvedCmpLabLayoutForVerification,
} from '../../activities/gds/validators/validateGDSTapeoutPrep.js';
import {
  validateGDSFinalCapstone,
  CORRECT_FLOW_SUMMARY_ID,
} from '../../activities/gds/validators/validateGDSFinalCapstone.js';
import { createLayoutDatabase, cloneLayoutDatabase, makeRect, makeText } from '../../engine/gds/gdsLayoutDb.js';
import {
  createCmpDensityLabPreset,
  createTapeoutCapstonePreset,
  buildSolvedTapeoutCapstoneForVerification,
} from '../../engine/gds/gdsPresets.js';

function buildGds2LabDb({ narrowWidthNm = 80, spBY1Nm = 1170, addVia = false } = {}) {
  const shapes = [
    makeRect('M1_A_SRC', 'M1', 200, 400, 1200, 620),
    makeRect('M2_A_DST', 'M2', 950, 380, 2200, 640),
    makeRect('W_NARROW', 'M1', 200, 1000, 1400, 1000 + narrowWidthNm),
    makeRect('W_SP_B', 'M1', 200, spBY1Nm, 1400, spBY1Nm + 160),
  ];
  if (addVia) {
    shapes.push(makeRect('V1_NET_A', 'VIA1', 1020, 460, 1120, 560));
  }
  return createLayoutDatabase({
    id: 'verify-lab-test',
    title: 'DRC & LVS Lab',
    topCell: 'CHIP_VERIFY_LAB',
    cells: {
      CHIP_VERIFY_LAB: {
        name: 'CHIP_VERIFY_LAB',
        shapes,
        instances: [],
        texts: [
          makeText('T_A_1', 'M1', 350, 510, 'NET_A'),
          makeText('T_A_2', 'M2', 1900, 510, 'NET_A'),
          makeText('T_B', 'M1', 350, 1040, 'NET_B'),
          makeText('T_C', 'M1', 350, spBY1Nm + 80, 'NET_C'),
        ],
      },
    },
    referenceNetlist: {
      expectedNets: [
        { netName: 'NET_A', pins: ['NET_A'] },
        { netName: 'NET_B', pins: ['NET_B'] },
        { netName: 'NET_C', pins: ['NET_C'] },
      ],
    },
  });
}

describe('Kingdom 8: GDS & Tape-Out Validators', () => {
  describe('gds-1: validateGDSIntro', () => {
    it('rejects empty submission', () => {
      const res = validateGDSIntro(null);
      expect(res.passed).toBe(false);
      expect(res.score).toBe(0);
    });

    it('rejects wrong transformed coordinate even if concepts are selected', () => {
      const res = validateGDSIntro({
        transformedX1Um: 2.5,
        arefCount: 4,
        gdsContentsConcept: CORRECT_GDS_CONTENTS_ID,
        oasisConcept: CORRECT_OASIS_ID,
      });
      expect(res.passed).toBe(false);
      expect(res.coordOk).toBe(false);
    });

    it('validates transformed coordinate (1.38 um), AREF 2x2 count (4), GDSII contents, and OASIS', () => {
      const res = validateGDSIntro({
        transformedX1Um: 1.38,
        arefCount: 4,
        gdsContentsConcept: CORRECT_GDS_CONTENTS_ID,
        oasisConcept: CORRECT_OASIS_ID,
      });
      expect(res.passed).toBe(true);
      expect(res.score).toBe(30);
      expect(res.stars).toBe(3);
    });
  });

  describe('gds-2: validateGDSSignoffChecks', () => {
    it('never certifies a broken layout with DRC or LVS violations even when concepts match', () => {
      const brokenDb = buildGds2LabDb({ narrowWidthNm: 80, spBY1Nm: 1170, addVia: false });
      const res = validateGDSSignoffChecks({
        layoutDb: brokenDb,
        signoffGateConcept: CORRECT_SIGNOFF_GATE_ID,
        lvsErrorConcept: CORRECT_LVS_ERROR_ID,
      });
      expect(res.passed).toBe(false);
      expect(res.drcClean).toBe(false);
      expect(res.lvsClean).toBe(false);
    });

    it('certifies only after real DRC width/spacing repairs AND VIA1 LVS connection', () => {
      const cleanDb = buildGds2LabDb({ narrowWidthNm: 140, spBY1Nm: 1280, addVia: true });
      const res = validateGDSSignoffChecks({
        layoutDb: cleanDb,
        signoffGateConcept: CORRECT_SIGNOFF_GATE_ID,
        lvsErrorConcept: CORRECT_LVS_ERROR_ID,
      });
      expect(res.passed).toBe(true);
      expect(res.drcClean).toBe(true);
      expect(res.lvsClean).toBe(true);
      expect(res.score).toBe(35);
      expect(res.stars).toBe(3);
    });
  });

  describe('gds-3: validateGDSLayerStack', () => {
    it('validates FEOL, Datatype 0 vs 20, Layer 30 (M1), CONTACT MOL answer, and INV_X1 MOSFET count (2)', () => {
      const res = validateGDSLayerStack({
        feolConcept: CORRECT_FEOL_ID,
        datatypeConcept: CORRECT_DATATYPE_ID,
        m1LayerChoice: CORRECT_M1_LAYER_ID,
        molLayerAnswer: 'CONTACT',
        extractedDeviceCount: 2,
      });
      expect(res.passed).toBe(true);
      expect(res.molOk).toBe(true);
      expect(res.devOk).toBe(true);
      expect(res.score).toBe(40);
      expect(res.stars).toBe(3);
    });

    it('rejects wrong manufacturing phases or wrong layer assignments', () => {
      const res = validateGDSLayerStack({
        feolConcept: 'opt-feol-packaging',
        datatypeConcept: 'opt-datatype-speed',
        m1LayerChoice: 'opt-layer-1-m1',
        molLayerAnswer: 'M3',
        extractedDeviceCount: 0,
      });
      expect(res.passed).toBe(false);
    });
  });

  describe('gds-4: validateGDSTapeoutPrep (Antenna, OPC & CMP Dummy Metal Fill)', () => {
    it('rejects M3 diode for M2 etch antenna mitigation because M3 is built AFTER M2 etch', () => {
      const res = validateGDSTapeoutPrep({
        antennaRatioAns: 400,
        mitigationMode: 'm3-diode-too-late',
        diodeStage: 'M3',
        diodeDecision: CORRECT_ANTENNA_DIODE_ID,
        opcConcept: CORRECT_OPC_ID,
        cmpConcept: CORRECT_CMP_CONCEPT_ID,
        cmpLayoutDb: buildSolvedCmpLabLayoutForVerification(),
      });
      expect(res.passed).toBe(false);
      expect(res.mitigationOk).toBe(false);
    });

    it('rejects missing, insufficient, DRC-violating, and excessive (>75%) CMP dummy metal fill', () => {
      const sparse = createCmpDensityLabPreset();
      const resUnfilled = validateGDSTapeoutPrep({
        antennaRatioAns: 400,
        mitigationMode: 'm1-diode',
        diodeStage: 'M1',
        diodeDecision: CORRECT_ANTENNA_DIODE_ID,
        opcConcept: CORRECT_OPC_ID,
        cmpConcept: CORRECT_CMP_CONCEPT_ID,
        cmpLayoutDb: sparse,
      });
      expect(resUnfilled.passed).toBe(false);
      expect(resUnfilled.cmpOk).toBe(false);
      expect(resUnfilled.cmpDensityPassed).toBe(false);

      // Insufficient fill: only 1 small tile added -> sparse right windows remain < 15%
      const insufficient = cloneLayoutDatabase(sparse);
      insufficient.cells.CMP_COUPON_TOP.shapes.push(
        makeRect('SINGLE_FILL', 'M2', 2600, 1200, 3000, 1600, { purpose: 'dummy-fill' })
      );
      const resInsuff = validateGDSTapeoutPrep({
        antennaRatioAns: 400,
        mitigationMode: 'm1-diode',
        diodeStage: 'M1',
        diodeDecision: CORRECT_ANTENNA_DIODE_ID,
        opcConcept: CORRECT_OPC_ID,
        cmpConcept: CORRECT_CMP_CONCEPT_ID,
        cmpLayoutDb: insufficient,
      });
      expect(resInsuff.passed).toBe(false);
      expect(resInsuff.cmpDensityPassed).toBe(false);

      // DRC-violating fill: take clean filled coupon and inject spacing hazard tile 80 nm from CMP_TRK_M2_A
      const badDrc = buildSolvedCmpLabLayoutForVerification();
      badDrc.cells.CMP_COUPON_TOP.shapes.push(
        makeRect('HAZARD_DRC_CLOSE', 'M2', 1880, 400, 2240, 760, { purpose: 'dummy-fill' })
      );
      const resDrcBad = validateGDSTapeoutPrep({
        antennaRatioAns: 400,
        mitigationMode: 'm1-diode',
        diodeStage: 'M1',
        diodeDecision: CORRECT_ANTENNA_DIODE_ID,
        opcConcept: CORRECT_OPC_ID,
        cmpConcept: CORRECT_CMP_CONCEPT_ID,
        cmpLayoutDb: badDrc,
      });
      expect(resDrcBad.passed).toBe(false);
      expect(resDrcBad.cmpDrcClean).toBe(false);

      // Excessive fill: fill M1 & M3 cleanly, then add giant DRC-clean M2 flood plate pushing M2 > 75% (erosion fail)
      const overfill = buildSolvedCmpLabLayoutForVerification(['M1', 'M3']);
      overfill.cells.CMP_COUPON_TOP.shapes.push(
        makeRect('HAZARD_OVERFILL', 'M2', 2200, 500, 4800, 3100, { purpose: 'dummy-fill' })
      );
      const resOver = validateGDSTapeoutPrep({
        antennaRatioAns: 400,
        mitigationMode: 'm1-diode',
        diodeStage: 'M1',
        diodeDecision: CORRECT_ANTENNA_DIODE_ID,
        opcConcept: CORRECT_OPC_ID,
        cmpConcept: CORRECT_CMP_CONCEPT_ID,
        cmpLayoutDb: overfill,
      });
      expect(resOver.passed).toBe(false);
      expect(resOver.cmpDrcClean).toBe(true);
      expect(resOver.cmpDensityPassed).toBe(false);
      expect(resOver.cmpReport.layers.M2.highWindowCount).toBeGreaterThan(0);
      expect(resOver.feedback).toMatch(/outside \[15%, 75%\]|erosion/i);
    });

    it('passes with AR=400, M1 diode or M3 jumper split >= 2, DRC-clean uniform CMP fill, and all concepts', () => {
      const cleanCmp = buildSolvedCmpLabLayoutForVerification();
      const resDiode = validateGDSTapeoutPrep({
        antennaRatioAns: 400,
        mitigationMode: 'm1-diode',
        diodeStage: 'M1',
        diodeDecision: CORRECT_ANTENNA_DIODE_ID,
        opcConcept: CORRECT_OPC_ID,
        cmpConcept: CORRECT_CMP_CONCEPT_ID,
        cmpLayoutDb: cleanCmp,
      });
      expect(resDiode.passed).toBe(true);
      expect(resDiode.cmpOk).toBe(true);
      expect(resDiode.cmpDrcClean).toBe(true);
      expect(resDiode.score).toBe(45);
      expect(resDiode.stars).toBe(3);

      const resJumper = validateGDSTapeoutPrep({
        antennaRatioAns: 400,
        mitigationMode: 'm3-jumper',
        jumperSplitFactor: 2,
        diodeStage: 'none',
        diodeDecision: CORRECT_ANTENNA_DIODE_ID,
        opcConcept: CORRECT_OPC_ID,
        cmpConcept: CORRECT_CMP_CONCEPT_ID,
        cmpLayoutDb: cleanCmp,
      });
      expect(resJumper.passed).toBe(true);
      expect(resJumper.evaluatedRatio).toBe(200);
    });
  });

  describe('gds-5: validateGDSFinalCapstone', () => {
    it('fails closed on unfixed initial 8-bug CHIP_TAPEOUT_TOP layout and rejects circuit-only repair missing CMP fill', () => {
      const broken = createTapeoutCapstonePreset();
      const res = validateGDSFinalCapstone({
        layoutDb: broken,
        exportedGdsVerified: true,
        flowSummaryConcept: CORRECT_FLOW_SUMMARY_ID,
      });
      expect(res.passed).toBe(false);
      expect(res.drcClean).toBe(false);

      // Strip only CMP dummy fill -> circuit fixes pass LVS/antenna/base DRC, yet CMP gate still blocks!
      const noFill = buildSolvedTapeoutCapstoneForVerification();
      noFill.cells.CHIP_TAPEOUT_TOP.shapes = noFill.cells.CHIP_TAPEOUT_TOP.shapes.filter(
        (s) => s.purpose !== 'dummy-fill' && !String(s.id).startsWith('FILL_')
      );
      const resNoFill = validateGDSFinalCapstone({
        layoutDb: noFill,
        exportedGdsVerified: true,
        flowSummaryConcept: CORRECT_FLOW_SUMMARY_ID,
      });
      expect(resNoFill.passed).toBe(false);
      expect(resNoFill.densityClean).toBe(false);
      expect(resNoFill.lvsClean).toBe(true);
      expect(resNoFill.antClean).toBe(true);

      // Excessive >75% fill on solved capstone must ALSO fail CMP max density
      const tooDense = buildSolvedTapeoutCapstoneForVerification();
      tooDense.cells.CHIP_TAPEOUT_TOP.shapes.push(
        makeRect('FILL_OVER_M2', 'M2', 2600, 2100, 5400, 4400, { purpose: 'dummy-fill' })
      );
      const resOver = validateGDSFinalCapstone({
        layoutDb: tooDense,
        exportedGdsVerified: true,
        flowSummaryConcept: CORRECT_FLOW_SUMMARY_ID,
      });
      expect(resOver.passed).toBe(false);
      expect(resOver.densityClean).toBe(false);
    });

    it('awards Educational Tape-Out Readiness and gds.mask_stream artifact only on genuinely repaired capstone', () => {
      const solved = buildSolvedTapeoutCapstoneForVerification();
      const res = validateGDSFinalCapstone({
        layoutDb: solved,
        exportedGdsVerified: true,
        flowSummaryConcept: CORRECT_FLOW_SUMMARY_ID,
      });
      expect(res.passed).toBe(true);
      expect(res.score).toBe(50);
      expect(res.stars).toBe(3);
      expect(res.drcClean).toBe(true);
      expect(res.densityClean).toBe(true);
      expect(res.lvsClean).toBe(true);
      expect(res.antClean).toBe(true);
      expect(res.exportOk).toBe(true);
      expect(res.artifacts?.kind).toBe('gds.mask_stream');
      expect(res.artifacts?.measurements?.cmpFailedWindows).toBe(0);
    });
  });
});
