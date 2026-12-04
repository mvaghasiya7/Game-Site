/**
 * gdsImportExport.js
 * ==================
 * Unified educational JSON (`pd-gds-layout/v1`), binary `.gds`, and readiness report
 * serialization & validation adapters.
 *
 * Strictly enforces honest file typing:
 * - JSON layout data uses explicit `.gds-edu.json` schema with metadata (`pd-gds-layout/v1`).
 * - Binary `.gds` uses genuine GDSII v6.0 stream encoding (`gdsStreamBinary.js`).
 */

import { GDS_LAYOUT_FORMAT_ID, GDS_LAYOUT_SCHEMA_VERSION, validateLayoutDatabase } from './gdsLayoutDb.js';
import { exportLayoutToGdsBinary, importGdsBinaryToLayout } from './gdsStreamBinary.js';
import { generateReadinessReportText, runUnifiedVerificationSuite } from './gdsSignoffEngine.js';

export function exportLayoutToEducationalJson(db) {
  const val = validateLayoutDatabase(db);
  if (!val.isValid) {
    throw new Error(`Cannot export invalid educational layout JSON: ${val.errors.join('; ')}`);
  }
  return JSON.stringify({
    ...db,
    formatId: GDS_LAYOUT_FORMAT_ID,
    schemaVersion: GDS_LAYOUT_SCHEMA_VERSION,
    exportedAt: new Date().toISOString(),
    educationalDisclaimer: 'Educational layout JSON representation (not binary GDSII mask stream).',
  }, null, 2);
}

export function importLayoutFromEducationalJson(jsonText) {
  if (typeof jsonText !== 'string' || !jsonText.trim()) {
    throw new Error('Layout JSON input is empty.');
  }
  // Guard against binary GDSII bytes accidentally passed as JSON
  if (jsonText.charCodeAt(0) === 0x00 && jsonText.includes('BGN')) {
    throw new Error('Input appears to be binary data rather than JSON.');
  }
  let parsed;
  try {
    parsed = JSON.parse(jsonText);
  } catch (err) {
    throw new Error(`Malformed JSON layout: ${err.message}`);
  }
  if (parsed.formatId && parsed.formatId !== GDS_LAYOUT_FORMAT_ID) {
    throw new Error(`Unsupported layout JSON format "${parsed.formatId}" (expected "${GDS_LAYOUT_FORMAT_ID}").`);
  }
  const val = validateLayoutDatabase(parsed);
  if (!val.isValid) {
    throw new Error(`Invalid layout database: ${val.errors.join('; ')}`);
  }
  return { db: parsed, warnings: val.warnings };
}

export {
  exportLayoutToGdsBinary,
  importGdsBinaryToLayout,
  runUnifiedVerificationSuite,
  generateReadinessReportText,
};
