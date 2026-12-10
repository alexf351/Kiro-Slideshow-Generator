// Turns a saved IndexedDB record into JSON and back without losing anything.
//
// IndexedDB stores "structured clones": plain JSON plus things JSON cannot
// say (images as Blob/File, undefined, dates, binary buffers, Map/Set, NaN).
// Each of those becomes a small tagged object, {"$studio": "<kind>", ...}.
// Blobs are not inlined: the bytes go to their own file in the backup and the
// tag carries that file's path, so a 5 MB photo never becomes a 7 MB string.
//
// Anything the format cannot carry (a function, a RegExp, a class instance)
// stops the export with an error that names where it was found. Losing data
// quietly would be worse than refusing.

import { BackupError } from './format';

export const TAG = '$studio';

// Stores the blob's bytes in the backup and returns the path they went to.
export type BlobSink = (blob: Blob) => Promise<string>;
// Returns the bytes at `path` as a Blob of the given content type.
export type BlobSource = (path: string, type: string) => Blob;

type Json = null | boolean | number | string | Json[] | { [k: string]: Json };

function isPlainObject(v: object): boolean {
  const proto = Object.getPrototypeOf(v);
  return proto === Object.prototype || proto === null;
}

const TYPED_ARRAYS = [
  'Int8Array', 'Uint8Array', 'Uint8ClampedArray', 'Int16Array', 'Uint16Array', 'Int32Array', 'Uint32Array',
  'Float32Array', 'Float64Array', 'BigInt64Array', 'BigUint64Array', 'DataView',
] as const;

function typedArrayName(v: object): string | null {
  if (!ArrayBuffer.isView(v)) return null;
  const name = (v as { constructor?: { name?: string } }).constructor?.name || '';
  return (TYPED_ARRAYS as readonly string[]).includes(name) ? name : null;
}

export async function encodeValue(value: unknown, sink: BlobSink, where = 'record'): Promise<Json> {
  if (value === null || typeof value === 'boolean' || typeof value === 'string') return value;
  if (typeof value === 'number') {
    if (Number.isFinite(value) && !Object.is(value, -0)) return value;
    return { [TAG]: 'number', value: Object.is(value, -0) ? '-0' : String(value) };
  }
  if (value === undefined) return { [TAG]: 'undefined' };
  if (typeof value === 'bigint') return { [TAG]: 'bigint', value: value.toString() };
  if (typeof value !== 'object') {
    throw new BackupError('unsupported_value', `Cannot back up a ${typeof value} (found at ${where}).`);
  }
  if (typeof File !== 'undefined' && value instanceof File) {
    return { [TAG]: 'file', path: await sink(value), type: value.type, name: value.name, lastModified: value.lastModified };
  }
  if (typeof Blob !== 'undefined' && value instanceof Blob) {
    return { [TAG]: 'blob', path: await sink(value), type: value.type };
  }
  if (value instanceof Date) {
    const t = value.getTime();
    return { [TAG]: 'date', value: Number.isNaN(t) ? null : t };
  }
  if (value instanceof ArrayBuffer) {
    return { [TAG]: 'arraybuffer', path: await sink(new Blob([value])) };
  }
  const typed = typedArrayName(value);
  if (typed) {
    const view = value as ArrayBufferView;
    const copy = new Uint8Array(view.byteLength);
    copy.set(new Uint8Array(view.buffer, view.byteOffset, view.byteLength));
    return { [TAG]: 'typedarray', ctor: typed, path: await sink(new Blob([copy as unknown as BlobPart])) };
  }
  if (value instanceof Map) {
    const entries: Json[] = [];
    let i = 0;
    for (const [k, v] of value) {
      entries.push([await encodeValue(k, sink, `${where}<map key ${i}>`), await encodeValue(v, sink, `${where}<map value ${i}>`)]);
      i++;
    }
    return { [TAG]: 'map', entries };
  }
  if (value instanceof Set) {
    const values: Json[] = [];
    let i = 0;
    for (const v of value) values.push(await encodeValue(v, sink, `${where}<set ${i++}>`));
    return { [TAG]: 'set', values };
  }
  if (Array.isArray(value)) {
    const out: Json[] = [];
    for (let i = 0; i < value.length; i++) out.push(await encodeValue(value[i], sink, `${where}[${i}]`));
    return out;
  }
  if (!isPlainObject(value)) {
    const name = (value as { constructor?: { name?: string } }).constructor?.name || 'object';
    throw new BackupError('unsupported_value', `Cannot back up a ${name} (found at ${where}).`);
  }
  const obj = value as Record<string, unknown>;
  const keys = Object.keys(obj);
  // A saved object that itself has a "$studio" key is written as an entry
  // list, so it can never be mistaken for one of our tags.
  if (keys.includes(TAG)) {
    const entries: Json[] = [];
    for (const k of keys) entries.push([k, await encodeValue(obj[k], sink, `${where}.${k}`)]);
    return { [TAG]: 'object', entries };
  }
  const out: { [k: string]: Json } = {};
  for (const k of keys) out[k] = await encodeValue(obj[k], sink, `${where}.${k}`);
  return out;
}

function bad(why: string): never {
  throw new BackupError('corrupt', `This backup file is damaged (${why}).`);
}

function str(v: unknown, why: string): string {
  if (typeof v !== 'string') bad(why);
  return v as string;
}

// Blob paths a record refers to, without decoding it (used to validate a
// backup before anything is written).
export function collectBlobPaths(json: unknown, out: string[] = []): string[] {
  if (!json || typeof json !== 'object') return out;
  if (Array.isArray(json)) { for (const v of json) collectBlobPaths(v, out); return out; }
  const o = json as Record<string, unknown>;
  if (typeof o[TAG] === 'string') {
    if (typeof o.path === 'string') out.push(o.path);
    for (const k of ['entries', 'values'] as const) if (Array.isArray(o[k])) collectBlobPaths(o[k], out);
    return out;
  }
  for (const v of Object.values(o)) collectBlobPaths(v, out);
  return out;
}

// Decoding needs the bytes of a binary buffer up front (a Blob can stay a
// lazy slice, an ArrayBuffer cannot), so the caller passes them in.
export type BinarySource = (path: string) => Uint8Array;

export function decodeValue(json: unknown, blobs: BlobSource, binary: BinarySource): unknown {
  if (json === null || typeof json !== 'object') return json;
  if (Array.isArray(json)) return json.map((v) => decodeValue(v, blobs, binary));
  const o = json as Record<string, unknown>;
  const tag = o[TAG];
  if (tag === undefined) {
    const out: Record<string, unknown> = {};
    for (const k of Object.keys(o)) out[k] = decodeValue(o[k], blobs, binary);
    return out;
  }
  switch (tag) {
    case 'undefined': return undefined;
    case 'number': {
      const v = str(o.value, 'bad number');
      if (v === '-0') return -0;
      if (v === 'NaN') return NaN;
      if (v === 'Infinity') return Infinity;
      if (v === '-Infinity') return -Infinity;
      return bad('bad number');
    }
    case 'bigint': return BigInt(str(o.value, 'bad bigint'));
    case 'date': return new Date(o.value === null ? NaN : Number(o.value));
    case 'blob': return blobs(str(o.path, 'bad image reference'), str(o.type, 'bad image type'));
    case 'file': {
      const blob = blobs(str(o.path, 'bad image reference'), str(o.type, 'bad image type'));
      if (typeof File === 'undefined') return blob;
      return new File([blob], str(o.name, 'bad file name'), { type: blob.type, lastModified: Number(o.lastModified) || 0 });
    }
    case 'arraybuffer': {
      const bytes = binary(str(o.path, 'bad buffer reference'));
      return bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength);
    }
    case 'typedarray': {
      const bytes = binary(str(o.path, 'bad buffer reference'));
      const buf = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength);
      const name = str(o.ctor, 'bad buffer type');
      if (!(TYPED_ARRAYS as readonly string[]).includes(name)) bad('bad buffer type');
      if (name === 'DataView') return new DataView(buf);
      const Ctor = (globalThis as unknown as Record<string, { new (b: ArrayBufferLike): unknown; BYTES_PER_ELEMENT: number }>)[name];
      if (buf.byteLength % Ctor.BYTES_PER_ELEMENT !== 0) bad('bad buffer length');
      return new Ctor(buf);
    }
    case 'map': {
      if (!Array.isArray(o.entries)) bad('bad map');
      const m = new Map<unknown, unknown>();
      for (const e of o.entries as unknown[]) {
        if (!Array.isArray(e) || e.length !== 2) bad('bad map');
        m.set(decodeValue((e as unknown[])[0], blobs, binary), decodeValue((e as unknown[])[1], blobs, binary));
      }
      return m;
    }
    case 'set': {
      if (!Array.isArray(o.values)) bad('bad set');
      return new Set((o.values as unknown[]).map((v) => decodeValue(v, blobs, binary)));
    }
    case 'object': {
      if (!Array.isArray(o.entries)) bad('bad object');
      const out: Record<string, unknown> = {};
      for (const e of o.entries as unknown[]) {
        if (!Array.isArray(e) || e.length !== 2 || typeof (e as unknown[])[0] !== 'string') bad('bad object');
        out[(e as unknown[])[0] as string] = decodeValue((e as unknown[])[1], blobs, binary);
      }
      return out;
    }
    default: return bad(`unknown value kind "${String(tag)}"`);
  }
}

// Binary-buffer paths a record needs loaded before decodeValue can run.
export function collectBinaryPaths(json: unknown, out: string[] = []): string[] {
  if (!json || typeof json !== 'object') return out;
  if (Array.isArray(json)) { for (const v of json) collectBinaryPaths(v, out); return out; }
  const o = json as Record<string, unknown>;
  const tag = o[TAG];
  if (typeof tag === 'string') {
    if ((tag === 'arraybuffer' || tag === 'typedarray') && typeof o.path === 'string') out.push(o.path);
    for (const k of ['entries', 'values'] as const) if (Array.isArray(o[k])) collectBinaryPaths(o[k], out);
    return out;
  }
  for (const v of Object.values(o)) collectBinaryPaths(v, out);
  return out;
}

// JSON with object keys sorted: two records with the same content give the
// same string whatever order their fields were written in.
export function canonicalJson(json: unknown): string {
  if (json === null || typeof json !== 'object') return JSON.stringify(json);
  if (Array.isArray(json)) return '[' + json.map(canonicalJson).join(',') + ']';
  const o = json as Record<string, unknown>;
  // Tagged "object" entry lists keep their own order: sort those too.
  if (o[TAG] === 'object' && Array.isArray(o.entries)) {
    const sorted = [...(o.entries as [string, unknown][])].sort((a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0));
    return `{"${TAG}":"object","entries":${canonicalJson(sorted)}}`;
  }
  return '{' + Object.keys(o).sort().map((k) => JSON.stringify(k) + ':' + canonicalJson(o[k])).join(',') + '}';
}
