/**
 * gdsStreamBinary.js
 * ==================
 * Bounded pure-JavaScript GDSII Stream Format (v6.0.0) binary encoder & decoder.
 * Enables authentic `.gds` file export and import directly in the browser without
 * external binaries, while rejecting/flagging unsupported GDSII record types safely.
 *
 * Supported GDSII Records:
 * - Library/Header: HEADER, BGNLIB, LIBNAME, UNITS, ENDLIB
 * - Structures: BGNSTR, STRNAME, ENDSTR
 * - Elements: BOUNDARY, PATH, SREF, AREF, TEXT, LAYER, DATATYPE, TEXTTYPE,
 *             PATHTYPE, WIDTH, XY, SNAME, COLROW, STRANS, MAG, ANGLE, STRING, ENDEL
 *
 * Scope Disclosure:
 * - Does not implement OASIS binary encoding in browser JS (use tools/gds_klayout_cli.py + KLayout for .oas).
 * - Rejects BOX (0x2D), NODE (0x15), or corrupt/truncated streams cleanly instead of dropping shapes silently.
 */

import {
  GDS_LAYOUT_FORMAT_ID,
  GDS_LAYOUT_SCHEMA_VERSION,
  LAYOUT_LIMITS,
  createLayoutDatabase,
  resolveShapeLayerInfo,
  validateLayoutDatabase,
} from './gdsLayoutDb.js';
import { DEFAULT_UNITS, resolveLayerSpec } from './gdsTechnology.js';
import { polygonAreaDbu2 } from './gdsGeometry.js';

const REC = Object.freeze({
  HEADER: 0x00,
  BGNLIB: 0x01,
  LIBNAME: 0x02,
  UNITS: 0x03,
  ENDLIB: 0x04,
  BGNSTR: 0x05,
  STRNAME: 0x06,
  ENDSTR: 0x07,
  BOUNDARY: 0x08,
  PATH: 0x09,
  SREF: 0x0a,
  AREF: 0x0b,
  TEXT: 0x0c,
  LAYER: 0x0d,
  DATATYPE: 0x0e,
  WIDTH: 0x0f,
  XY: 0x10,
  ENDEL: 0x11,
  SNAME: 0x12,
  COLROW: 0x13,
  NODE: 0x15,
  TEXTTYPE: 0x16,
  PRESENTATION: 0x17,
  STRING: 0x19,
  STRANS: 0x1a,
  MAG: 0x1b,
  ANGLE: 0x1c,
  PATHTYPE: 0x21,
  PROPATTR: 0x2b,
  PROPVALUE: 0x2c,
  BOX: 0x2d,
  BOXTYPE: 0x2e,
  BGNEXTN: 0x30,
  ENDEXTN: 0x31,
  PLEX: 0x2f,
});

const DTYPE = Object.freeze({
  NONE: 0x00,
  BIT_ARRAY: 0x01,
  INT2: 0x02,
  INT4: 0x03,
  REAL8: 0x05,
  ASCII: 0x06,
});

/**
 * Encode JS IEEE-754 double into GDSII 8-byte Excess-64 IBM base-16 floating point.
 */
export function ieeeToGdsReal8(value) {
  const buf = new Uint8Array(8);
  if (!Number.isFinite(value) || value === 0) return buf;

  const negative = value < 0;
  let mant = Math.abs(value);
  let exp16 = 0;

  while (mant >= 1) {
    mant /= 16;
    exp16 += 1;
  }
  while (mant < 1 / 16) {
    mant *= 16;
    exp16 -= 1;
  }

  let biasedExp = exp16 + 64;
  if (biasedExp < 0 || biasedExp > 127) {
    throw new Error(`Value ${value} out of GDSII REAL8 exponent range.`);
  }

  const bytes = new Array(7).fill(0);
  for (let i = 0; i < 7; i++) {
    mant *= 256;
    const b = Math.floor(mant);
    bytes[i] = b;
    mant -= b;
  }
  // Round nearest on LSB with carry
  if (mant >= 0.5) {
    let idx = 6;
    while (idx >= 0) {
      bytes[idx] += 1;
      if (bytes[idx] < 256) break;
      bytes[idx] = 0;
      idx -= 1;
    }
    if (idx < 0) {
      // Overflow into exponent
      bytes[0] = 0x10;
      biasedExp += 1;
      if (biasedExp > 127) {
        throw new Error(`Value ${value} overflows GDSII REAL8 exponent after rounding.`);
      }
    }
  }

  buf[0] = (negative ? 0x80 : 0x00) | (biasedExp & 0x7f);
  for (let i = 0; i < 7; i++) {
    buf[i + 1] = bytes[i];
  }
  return buf;
}

/**
 * Decode GDSII 8-byte Excess-64 IBM REAL8 into JS IEEE-754 number.
 */
export function gdsReal8ToIeee(bytes, offset = 0) {
  if (!bytes || offset < 0 || offset + 8 > bytes.length) {
    throw new Error('Truncated GDSII REAL8 field (requires 8 bytes).');
  }
  const b0 = bytes[offset];
  const negative = (b0 & 0x80) !== 0;
  const biasedExp = b0 & 0x7f;
  let mant = 0;
  let factor = 1 / 256;
  for (let i = 1; i <= 7; i++) {
    mant += bytes[offset + i] * factor;
    factor /= 256;
  }
  if (mant === 0) return 0;
  const val = mant * Math.pow(16, biasedExp - 64);
  return negative ? -val : val;
}

function encodeAsciiEven(str) {
  const clean = String(str || '');
  if (/[^\x20-\x7e]/.test(clean)) throw new Error('GDSII names and labels require printable ASCII.');
  const raw = new Uint8Array(clean.length + (clean.length % 2));
  for (let i = 0; i < clean.length; i++) {
    raw[i] = clean.charCodeAt(i);
  }
  return raw;
}

function decodeAscii(bytes) {
  let out = '';
  for (let i = 0; i < bytes.length; i++) {
    if (bytes[i] === 0 && i === bytes.length - 1) break;
    if (bytes[i] < 32 || bytes[i] > 126) throw new Error('Invalid printable ASCII in GDSII string.');
    out += String.fromCharCode(bytes[i]);
  }
  return out;
}

class BinaryWriter {
  constructor() {
    this.chunks = [];
    this.byteLength = 0;
  }

  writeRecord(recType, dataType, payloadBytes = null) {
    const pLen = payloadBytes ? payloadBytes.length : 0;
    const totalLen = 4 + pLen;
    if (totalLen > 65535) {
      throw new Error(`GDSII record exceeds 65535-byte limit (${totalLen} bytes).`);
    }
    const rec = new Uint8Array(totalLen);
    const dv = new DataView(rec.buffer);
    dv.setUint16(0, totalLen, false);
    rec[2] = recType;
    rec[3] = dataType;
    if (payloadBytes && pLen > 0) {
      rec.set(payloadBytes, 4);
    }
    this.chunks.push(rec);
    this.byteLength += totalLen;
  }

  writeInt2(recType, values) {
    const buf = new Uint8Array(values.length * 2);
    const dv = new DataView(buf.buffer);
    values.forEach((v, i) => dv.setInt16(i * 2, Math.round(v), false));
    this.writeRecord(recType, DTYPE.INT2, buf);
  }

  writeBitArray(recType, uint16Val) {
    const buf = new Uint8Array(2);
    const dv = new DataView(buf.buffer);
    dv.setUint16(0, uint16Val & 0xffff, false);
    this.writeRecord(recType, DTYPE.BIT_ARRAY, buf);
  }

  writeInt4(recType, values) {
    const buf = new Uint8Array(values.length * 4);
    const dv = new DataView(buf.buffer);
    values.forEach((v, i) => {
      if (!Number.isInteger(v) || v < -2147483648 || v > 2147483647) throw new Error('GDSII INT4 out of range.');
      dv.setInt32(i * 4, v, false);
    });
    this.writeRecord(recType, DTYPE.INT4, buf);
  }

  writeReal8(recType, values) {
    const buf = new Uint8Array(values.length * 8);
    values.forEach((v, i) => buf.set(ieeeToGdsReal8(v), i * 8));
    this.writeRecord(recType, DTYPE.REAL8, buf);
  }

  writeAscii(recType, str) {
    this.writeRecord(recType, DTYPE.ASCII, encodeAsciiEven(str));
  }

  toUint8Array() {
    const out = new Uint8Array(this.byteLength);
    let offset = 0;
    for (const c of this.chunks) {
      out.set(c, offset);
      offset += c.length;
    }
    return out;
  }
}

function nowGdsTimestamps() {
  const d = new Date();
  const y = d.getUTCFullYear();
  const m = d.getUTCMonth() + 1;
  const day = d.getUTCDate();
  const h = d.getUTCHours();
  const min = d.getUTCMinutes();
  const sec = d.getUTCSeconds();
  return [y, m, day, h, min, sec, y, m, day, h, min, sec];
}

/**
 * Encode an internal educational layout DB into a genuine binary GDSII v6.0 stream (`Uint8Array`).
 */
export function exportLayoutToGdsBinary(db) {
  const val = validateLayoutDatabase(db);
  if (!val.isValid) {
    throw new Error(`Cannot export invalid layout database to GDSII: ${val.errors.join('; ')}`);
  }

  const w = new BinaryWriter();
  const ts = nowGdsTimestamps();
  const dbuInMeters = db.units?.dbuInMeters ?? DEFAULT_UNITS.dbuInMeters;
  const userUnitInMeters = db.units?.userUnitInMeters ?? DEFAULT_UNITS.userUnitInMeters;
  const dbuInUserUnits = dbuInMeters / userUnitInMeters;

  w.writeInt2(REC.HEADER, [600]);
  w.writeInt2(REC.BGNLIB, ts);
  w.writeAscii(REC.LIBNAME, db.libraryName || 'PD_EDU_LIB');
  w.writeReal8(REC.UNITS, [dbuInUserUnits, dbuInMeters]);

  for (const [cellName, cell] of Object.entries(db.cells)) {
    w.writeInt2(REC.BGNSTR, ts);
    w.writeAscii(REC.STRNAME, cellName);

    for (const shape of cell.shapes || []) {
      const { gdsLayer, datatype } = resolveShapeLayerInfo(shape);
      if (shape.type === 'rect') {
        w.writeRecord(REC.BOUNDARY, DTYPE.NONE);
        w.writeInt2(REC.LAYER, [gdsLayer]);
        w.writeInt2(REC.DATATYPE, [datatype]);
        w.writeInt4(REC.XY, [
          shape.x1, shape.y1,
          shape.x2, shape.y1,
          shape.x2, shape.y2,
          shape.x1, shape.y2,
          shape.x1, shape.y1,
        ]);
        w.writeRecord(REC.ENDEL, DTYPE.NONE);
      } else if (shape.type === 'polygon') {
        const pts = [...(shape.points || [])];
        if (pts.length >= 3) {
          const first = pts[0];
          const last = pts[pts.length - 1];
          if (first.x !== last.x || first.y !== last.y) pts.push({ x: first.x, y: first.y });
          w.writeRecord(REC.BOUNDARY, DTYPE.NONE);
          w.writeInt2(REC.LAYER, [gdsLayer]);
          w.writeInt2(REC.DATATYPE, [datatype]);
          w.writeInt4(REC.XY, pts.flatMap((p) => [p.x, p.y]));
          w.writeRecord(REC.ENDEL, DTYPE.NONE);
        }
      } else if (shape.type === 'path') {
        w.writeRecord(REC.PATH, DTYPE.NONE);
        w.writeInt2(REC.LAYER, [gdsLayer]);
        w.writeInt2(REC.DATATYPE, [datatype]);
        w.writeInt2(REC.PATHTYPE, [shape.pathType ?? 0]);
        w.writeInt4(REC.WIDTH, [shape.width]);
        w.writeInt4(REC.XY, (shape.points || []).flatMap((p) => [p.x, p.y]));
        w.writeRecord(REC.ENDEL, DTYPE.NONE);
      }
    }

    for (const txt of cell.texts || []) {
      const { gdsLayer, datatype } = resolveShapeLayerInfo(txt);
      w.writeRecord(REC.TEXT, DTYPE.NONE);
      w.writeInt2(REC.LAYER, [gdsLayer]);
      w.writeInt2(REC.TEXTTYPE, [datatype]);
      w.writeInt4(REC.XY, [txt.x, txt.y]);
      w.writeAscii(REC.STRING, txt.text);
      w.writeRecord(REC.ENDEL, DTYPE.NONE);
    }

    for (const inst of cell.instances || []) {
      const isAref = inst.type === 'aref';
      w.writeRecord(isAref ? REC.AREF : REC.SREF, DTYPE.NONE);
      w.writeAscii(REC.SNAME, inst.cellName);
      const strans = inst.reflectX ? 0x8000 : 0x0000;
      const mag = inst.mag ?? 1;
      const angle = inst.angle ?? 0;
      if (strans !== 0 || mag !== 1 || angle !== 0) {
        w.writeBitArray(REC.STRANS, strans);
        if (mag !== 1) w.writeReal8(REC.MAG, [mag]);
        if (angle !== 0) w.writeReal8(REC.ANGLE, [angle]);
      }
      if (isAref) {
        const cols = inst.cols ?? 1;
        const rows = inst.rows ?? 1;
        w.writeInt2(REC.COLROW, [cols, rows]);
        const colEnd = { x: inst.x + cols * (inst.colStepX ?? 0), y: inst.y + cols * (inst.colStepY ?? 0) };
        const rowEnd = { x: inst.x + rows * (inst.rowStepX ?? 0), y: inst.y + rows * (inst.rowStepY ?? 0) };
        w.writeInt4(REC.XY, [inst.x, inst.y, colEnd.x, colEnd.y, rowEnd.x, rowEnd.y]);
      } else {
        w.writeInt4(REC.XY, [inst.x, inst.y]);
      }
      w.writeRecord(REC.ENDEL, DTYPE.NONE);
    }

    w.writeRecord(REC.ENDSTR, DTYPE.NONE);
  }

  w.writeRecord(REC.ENDLIB, DTYPE.NONE);
  return w.toUint8Array();
}

function tryNormalizeAxisAlignedRect(points) {
  if (!Array.isArray(points) || points.length < 4 || points.length > 5) return null;
  const open = points.slice(0, 4);
  const xs = new Set(open.map((p) => p.x));
  const ys = new Set(open.map((p) => p.y));
  if (xs.size !== 2 || ys.size !== 2) return null;
  const xMin = Math.min(...xs);
  const xMax = Math.max(...xs);
  const yMin = Math.min(...ys);
  const yMax = Math.max(...ys);
  const area = polygonAreaDbu2(open);
  if (area !== (xMax - xMin) * (yMax - yMin) || area <= 0) return null;
  return { x1: xMin, y1: yMin, x2: xMax, y2: yMax };
}

/**
 * Decode a binary GDSII stream (`Uint8Array` or `ArrayBuffer`) into internal `pd-gds-layout/v1` DB.
 * Rejects malformed, truncated, or unsupported geometry streams without silently dropping elements.
 */
export function importGdsBinaryToLayout(inputBytes, options = {}) {
  const bytes = inputBytes instanceof Uint8Array
    ? inputBytes
    : inputBytes instanceof ArrayBuffer
    ? new Uint8Array(inputBytes)
    : null;

  if (!bytes || bytes.length < 12) {
    throw new Error('Invalid GDSII binary stream: buffer too short.');
  }

  const dv = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let offset = 0;
  let sawHeader = false;
  let sawLibrary = false;
  let sawName = false;
  let sawEndlib = false;
  let libraryName = 'IMPORTED_LIB';
  let units = null;

  const cells = {};
  let currentCell = null;
  let currentElement = null;
  let shapeCounter = 0;
  let textCounter = 0;
  let instCounter = 0;
  const warnings = [];

  const readInt2Arr = (start, len) => {
    if (len % 2 !== 0) throw new Error('Corrupt GDSII INT2 record length.');
    const arr = [];
    for (let i = 0; i < len; i += 2) arr.push(dv.getInt16(start + i, false));
    return arr;
  };
  const readInt4Arr = (start, len) => {
    if (len % 4 !== 0) throw new Error('Corrupt GDSII INT4 record length.');
    const arr = [];
    for (let i = 0; i < len; i += 4) arr.push(dv.getInt32(start + i, false));
    return arr;
  };

  const transform = [REC.STRANS, REC.MAG, REC.ANGLE];
  const fields = new Map([
    [REC.BOUNDARY, [REC.LAYER, REC.DATATYPE, REC.XY]],
    [REC.PATH, [REC.LAYER, REC.DATATYPE, REC.XY, REC.WIDTH, REC.PATHTYPE]],
    [REC.TEXT, [REC.LAYER, REC.TEXTTYPE, REC.XY, REC.STRING, REC.PRESENTATION, ...transform]],
    [REC.SREF, [REC.SNAME, REC.XY, ...transform]],
    [REC.AREF, [REC.SNAME, REC.XY, REC.COLROW, ...transform]],
  ]);
  const formats = new Map([
    ...[...fields.keys(), REC.ENDEL, REC.ENDSTR, REC.ENDLIB].map(t => [t, [DTYPE.NONE, 0]]),
    ...[REC.HEADER, REC.LAYER, REC.DATATYPE, REC.TEXTTYPE, REC.PATHTYPE].map(t => [t, [DTYPE.INT2, 2]]),
    ...[REC.LIBNAME, REC.STRNAME, REC.STRING, REC.SNAME].map(t => [t, [DTYPE.ASCII]]),
    [REC.COLROW, [DTYPE.INT2, 4]], [REC.WIDTH, [DTYPE.INT4, 4]], [REC.XY, [DTYPE.INT4]],
    [REC.STRANS, [DTYPE.BIT_ARRAY, 2]], [REC.UNITS, [DTYPE.REAL8, 16]],
    [REC.MAG, [DTYPE.REAL8, 8]], [REC.ANGLE, [DTYPE.REAL8, 8]],
  ]);
  const elementFields = new Set([...fields.values()].flat());
  while (offset < bytes.length) {
    if (sawEndlib) {
      if (bytes.subarray(offset).some(b => b !== 0)) throw new Error('Unexpected data after ENDLIB.');
      break;
    }
    if (offset + 4 > bytes.length) {
      throw new Error(`Truncated GDSII record header at byte offset ${offset}.`);
    }
    const recLen = dv.getUint16(offset, false);
    const recType = bytes[offset + 2];
    const dataType = bytes[offset + 3];

    if (recLen < 4 || recLen % 2 !== 0 || offset + recLen > bytes.length) {
      throw new Error(`Corrupt GDSII record length (${recLen}) at byte offset ${offset}.`);
    }

    const pStart = offset + 4;
    const pLen = recLen - 4;

    const format = formats.get(recType);
    if (format && (dataType !== format[0] || (format.length > 1 && pLen !== format[1]))) {
      throw new Error('Invalid record type or length at byte ' + offset);
    }
    if (recType === REC.XY && (!pLen || pLen % 8)) throw new Error('Invalid XY coordinate pairs.');
    if (fields.has(recType) && currentElement) throw new Error('Nested GDSII element.');
    if (elementFields.has(recType)) {
      if (!currentElement || !fields.get(currentElement.kind).includes(recType) || currentElement.seen.has(recType))
        throw new Error('Misplaced or duplicate element field at byte ' + offset);
      currentElement.seen.add(recType);
    }
    switch (recType) {
      case REC.HEADER:
        if (offset !== 0) throw new Error('Misplaced HEADER.');
        sawHeader = true;
        break;
      case REC.BGNLIB:
        if (!sawHeader || sawLibrary) throw new Error('Misplaced BGNLIB.');
        sawLibrary = dataType === DTYPE.INT2 && pLen === 24;
        break;
      case REC.LIBNAME:
        if (sawName || currentCell) throw new Error('Misplaced LIBNAME.');
        sawName = true;
        libraryName = decodeAscii(bytes.subarray(pStart, pStart + pLen)) || 'IMPORTED_LIB';
        break;
      case REC.UNITS: {
        if (units || currentCell) throw new Error('Duplicate or misplaced UNITS.');
        if (pLen !== 16) throw new Error('Invalid UNITS record length.');
        const dbuInUser = gdsReal8ToIeee(bytes, pStart);
        const dbuInM = gdsReal8ToIeee(bytes, pStart + 8);
        if (!(dbuInUser > 0) || !(dbuInM > 0) || dbuInM > 1e-5) {
          throw new Error(`Invalid UNITS scale in GDSII file (dbuInUser=${dbuInUser}, dbuInM=${dbuInM}).`);
        }
        const userInM = dbuInM / dbuInUser;
        const rawDbuPerUm = 1e-6 / dbuInM;
        const dbuPerUm = Math.abs(rawDbuPerUm - Math.round(rawDbuPerUm)) < 1e-6
          ? Math.round(rawDbuPerUm)
          : rawDbuPerUm;
        if (!(dbuPerUm > 0)) {
          throw new Error(`Unsupported GDSII DBU-per-um scale (${rawDbuPerUm}).`);
        }
        units = {
          userUnitName: 'um',
          userUnitInMeters: userInM,
          dbuPerUm,
          dbuInMeters: dbuInM,
          gridDbu: Math.max(1, Math.round(0.005 * dbuPerUm)),
        };
        break;
      }
      case REC.ENDLIB:
        if (currentCell) {
          throw new Error(`Malformed GDSII stream: ENDLIB reached while structure "${currentCell.name || 'unnamed'}" is still unclosed.`);
        }
        sawEndlib = true;
        break;
      case REC.BGNSTR:
        if (currentCell) {
          throw new Error(`Malformed GDSII stream: nested BGNSTR inside unclosed structure "${currentCell.name || 'unnamed'}".`);
        }
        currentCell = { name: '', shapes: [], instances: [], texts: [] };
        break;
      case REC.STRNAME: {
        const sname = decodeAscii(bytes.subarray(pStart, pStart + pLen));
        if (!currentCell || currentCell.name || !sname) throw new Error('STRNAME outside BGNSTR or empty.');
        if (cells[sname]) throw new Error(`Duplicate GDSII structure definition "${sname}".`);
        currentCell.name = sname;
        if (Object.keys(cells).length >= LAYOUT_LIMITS.MAX_CELLS) {
          throw new Error(`Cell count exceeds supported browser limit (${LAYOUT_LIMITS.MAX_CELLS}).`);
        }
        cells[sname] = currentCell;
        break;
      }
      case REC.ENDSTR:
        if (!currentCell?.name || currentElement) {
          throw new Error('Malformed GDSII stream: unexpected ENDSTR before structure opened or element closed.');
        }
        currentCell = null;
        break;
      case REC.BOUNDARY:
      case REC.PATH:
      case REC.SREF:
      case REC.AREF:
      case REC.TEXT: {
        if (!currentCell) throw new Error('GDSII element encountered outside structure (BGNSTR).');
        currentElement = {
          seen: new Set(),
          kind: recType,
          gdsLayer: 0,
          datatype: 0,
          texttype: 0,
          pathType: 0,
          width: 0,
          xy: [],
          sname: '',
          string: '',
          cols: 1,
          rows: 1,
          strans: 0,
          mag: 1,
          angle: 0,
        };
        break;
      }
      case REC.BOX:
      case REC.NODE:
      case REC.BGNEXTN:
      case REC.ENDEXTN:
        throw new Error(`Unsupported GDSII geometry record type 0x${recType.toString(16)}; rejected rather than silently misinterpreting or dropping shapes.`);
      case REC.LAYER:
        if (currentElement) currentElement.gdsLayer = dv.getUint16(pStart, false);
        break;
      case REC.DATATYPE:
        if (currentElement) currentElement.datatype = dv.getUint16(pStart, false);
        break;
      case REC.TEXTTYPE:
        if (currentElement) currentElement.texttype = dv.getUint16(pStart, false);
        break;
      case REC.PATHTYPE: {
        const pt = readInt2Arr(pStart, pLen)[0];
        if (![0, 1, 2].includes(pt)) {
          throw new Error(`Unsupported GDSII PATHTYPE ${pt} (supported: 0, 1, 2); rejected rather than misinterpreting endcaps.`);
        }
        if (currentElement) currentElement.pathType = pt;
        break;
      }
      case REC.WIDTH:
        if (currentElement) currentElement.width = readInt4Arr(pStart, pLen)[0];
        break;
      case REC.XY:
        if (currentElement) {
          const coords = readInt4Arr(pStart, pLen);
          for (let i = 0; i + 1 < coords.length; i += 2) {
            currentElement.xy.push({ x: coords[i], y: coords[i + 1] });
          }
        }
        break;
      case REC.SNAME:
        if (currentElement) currentElement.sname = decodeAscii(bytes.subarray(pStart, pStart + pLen));
        break;
      case REC.STRING:
        if (currentElement) currentElement.string = decodeAscii(bytes.subarray(pStart, pStart + pLen));
        break;
      case REC.COLROW:
        if (currentElement) {
          const cr = readInt2Arr(pStart, pLen);
          currentElement.cols = cr[0];
          currentElement.rows = cr[1];
        }
        break;
      case REC.STRANS:
        if (currentElement && pLen >= 2) {
          const st = dv.getUint16(pStart, false);
          if ((st & ~0x8000) !== 0) {
            throw new Error(`Unsupported GDSII STRANS flags 0x${st.toString(16)} (only bit 0x8000 X-reflection is supported).`);
          }
          currentElement.strans = st;
        }
        break;
      case REC.MAG:
        if (currentElement && pLen >= 8) {
          currentElement.mag = gdsReal8ToIeee(bytes, pStart);
        }
        break;
      case REC.ANGLE:
        if (currentElement && pLen >= 8) {
          currentElement.angle = gdsReal8ToIeee(bytes, pStart);
        }
        break;
      case REC.PROPATTR:
      case REC.PROPVALUE:
      case REC.PRESENTATION:
        // Safe non-geometric metadata
        break;
      case REC.ENDEL: {
        if (!currentElement || !currentCell) {
          throw new Error('Malformed GDSII stream: ENDEL without an active element.');
        }
        const { kind, seen, xy } = currentElement;
        const required = fields.get(kind).filter(t => !transform.includes(t) && t !== REC.PATHTYPE && t !== REC.PRESENTATION);
        if (!required.every(t => seen.has(t))) throw new Error('Missing required GDSII element field (layer, datatype, coordinates, name or COLROW).');
        if ((kind === REC.SREF || kind === REC.TEXT) && xy.length !== 1) throw new Error('Expected exactly one XY point.');
        if (kind === REC.BOUNDARY && (xy.length < 4 || xy[0].x !== xy.at(-1).x || xy[0].y !== xy.at(-1).y))
          throw new Error('GDSII BOUNDARY must be closed.');
        const spec = resolveLayerSpec(currentElement.gdsLayer);
        const layerKey = spec?.key || `L${currentElement.gdsLayer}`;

        if (currentElement.kind === REC.BOUNDARY) {
          // Repeated consecutive vertices are legal in GDSII (gdstk writes them for round
          // path ends); drop them instead of rejecting the whole stream.
          const unique = currentElement.xy.filter((pt, i, arr) => i === 0 || pt.x !== arr[i - 1].x || pt.y !== arr[i - 1].y);
          if (unique.length !== currentElement.xy.length) {
            warnings.push(`Removed ${currentElement.xy.length - unique.length} repeated vertex(es) from a BOUNDARY on layer ${currentElement.gdsLayer}.`);
            currentElement.xy = unique;
          }
          if (currentElement.xy.length < 4) {
            throw new Error(`Malformed degenerate GDSII BOUNDARY on layer ${currentElement.gdsLayer}: fewer than 3 distinct vertices.`);
          }
          if (currentElement.xy.length < 3) {
            throw new Error(`Malformed GDSII BOUNDARY on layer ${currentElement.gdsLayer}: expected >= 4 vertices.`);
          }
          const box = tryNormalizeAxisAlignedRect(currentElement.xy);
          if (box) {
            currentCell.shapes.push({
              id: `IMP_R_${++shapeCounter}`,
              type: 'rect',
              layerKey,
              gdsLayer: currentElement.gdsLayer,
              datatype: currentElement.datatype,
              ...box,
            });
          } else {
            const openPts = currentElement.xy.length > 3 &&
              currentElement.xy[0].x === currentElement.xy[currentElement.xy.length - 1].x &&
              currentElement.xy[0].y === currentElement.xy[currentElement.xy.length - 1].y
              ? currentElement.xy.slice(0, -1)
              : currentElement.xy;
            if (openPts.length < 3 || polygonAreaDbu2(openPts) <= 0) {
              throw new Error(`Malformed degenerate GDSII BOUNDARY on layer ${currentElement.gdsLayer}.`);
            }
            currentCell.shapes.push({
              id: `IMP_P_${++shapeCounter}`,
              type: 'polygon',
              layerKey,
              gdsLayer: currentElement.gdsLayer,
              datatype: currentElement.datatype,
              points: openPts,
            });
          }
        } else if (currentElement.kind === REC.PATH) {
          if (currentElement.xy.length < 2 || !(currentElement.width > 0)) {
            throw new Error(`Malformed GDSII PATH on layer ${currentElement.gdsLayer}: requires >= 2 XY vertices and positive WIDTH.`);
          }
          currentCell.shapes.push({
            id: `IMP_W_${++shapeCounter}`,
            type: 'path',
            layerKey,
            gdsLayer: currentElement.gdsLayer,
            datatype: currentElement.datatype,
            width: currentElement.width,
            pathType: currentElement.pathType ?? 0,
            points: currentElement.xy,
          });
        } else if (currentElement.kind === REC.TEXT) {
          if (currentElement.xy.length < 1 || !currentElement.string.trim()) {
            throw new Error(`Malformed GDSII TEXT on layer ${currentElement.gdsLayer}: requires XY coordinate and non-empty STRING.`);
          }
          const pt = currentElement.xy[0];
          currentCell.texts.push({
            id: `IMP_T_${++textCounter}`,
            layerKey,
            gdsLayer: currentElement.gdsLayer,
            datatype: currentElement.texttype,
            x: pt.x,
            y: pt.y,
            text: currentElement.string,
            purpose: currentElement.texttype === 20 ? 'pin' : 'label',
          });
        } else if (currentElement.kind === REC.SREF) {
          if (!currentElement.sname || currentElement.xy.length < 1) {
            throw new Error('Malformed GDSII SREF: missing SNAME or XY placement coordinate.');
          }
          const pt = currentElement.xy[0];
          currentCell.instances.push({
            id: `IMP_I_${++instCounter}`,
            type: 'sref',
            cellName: currentElement.sname,
            x: pt.x,
            y: pt.y,
            angle: currentElement.angle,
            reflectX: (currentElement.strans & 0x8000) !== 0,
            mag: currentElement.mag,
          });
        } else if (currentElement.kind === REC.AREF) {
          const [p0, p1, p2] = currentElement.xy;
          if (!currentElement.sname || !p0 || !p1 || !p2 || currentElement.xy.length !== 3) {
            throw new Error(`Malformed GDSII AREF "${currentElement.sname}": requires SNAME and 3 XY displacement points.`);
          }
          const cols = currentElement.cols;
          const rows = currentElement.rows;
          if ((p1.x - p0.x) % cols || (p1.y - p0.y) % cols ||
              (p2.x - p0.x) % rows || (p2.y - p0.y) % rows)
            throw new Error('Fractional AREF pitch cannot be represented in integer DBU.');
          if (!Number.isInteger(cols) || cols < 1 || !Number.isInteger(rows) || rows < 1) {
            throw new Error(`Invalid GDSII AREF COLROW (${cols}x${rows}) for "${currentElement.sname}".`);
          }
          currentCell.instances.push({
            id: `IMP_A_${++instCounter}`,
            type: 'aref',
            cellName: currentElement.sname,
            x: p0.x,
            y: p0.y,
            cols,
            rows,
            colStepX: Math.round((p1.x - p0.x) / cols),
            colStepY: Math.round((p1.y - p0.y) / cols),
            rowStepX: Math.round((p2.x - p0.x) / rows),
            rowStepY: Math.round((p2.y - p0.y) / rows),
            angle: currentElement.angle,
            reflectX: (currentElement.strans & 0x8000) !== 0,
            mag: currentElement.mag,
          });
        }
        currentElement = null;
        break;
      }
      default:
        throw new Error('Unsupported GDSII record 0x' + recType.toString(16));
    }

    offset += recLen;
  }

  if (!sawHeader || !sawEndlib) {
    throw new Error('Malformed GDSII file: missing HEADER or ENDLIB trailer.');
  }

  if (!units) throw new Error('Missing GDSII UNITS.');
  if (!sawLibrary || !sawName) throw new Error('Missing or invalid BGNLIB or LIBNAME.');
  // Infer top cell cleanly as cell not instantiated by any other cell
  const cellNames = Object.keys(cells);
  if (cellNames.length === 0) {
    throw new Error('GDSII file contains zero structures (BGNSTR).');
  }
  const referenced = new Set();
  for (const c of Object.values(cells)) {
    for (const inst of c.instances || []) {
      referenced.add(inst.cellName);
    }
  }
  const roots = cellNames.filter((n) => !referenced.has(n));
  const topCell = options.topCell && cells[options.topCell]
    ? options.topCell
    : roots[0] || cellNames[0];

  const db = createLayoutDatabase({
    id: `gds-import-${Date.now()}`,
    title: options.title || `Imported GDSII (${libraryName})`,
    libraryName,
    topCell,
    units,
    cells,
    educationalNotes: [
      `Imported binary GDSII Stream (${bytes.length} bytes). formatId=${GDS_LAYOUT_FORMAT_ID}/v${GDS_LAYOUT_SCHEMA_VERSION}.`,
    ],
  });

  const dbVal = validateLayoutDatabase(db);
  if (!dbVal.isValid) {
    throw new Error(`Imported GDSII failed validation: ${dbVal.errors.join('; ')}`);
  }

  return {
    db,
    warnings: [...warnings, ...dbVal.warnings],
    byteLength: bytes.length,
  };
}
