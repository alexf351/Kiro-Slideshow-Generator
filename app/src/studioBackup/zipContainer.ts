// ZIP container for the Studio backup: a writer that never copies media into
// one big buffer, and a reader that never loads the whole file.
//
// Writer: the archive is a Blob assembled from small header buffers and the
// entries' own Blobs. In a browser a Blob from IndexedDB stays on disk, so a
// library of several hundred megabytes is written without holding it in
// memory. Each entry is read once, on its own, for its CRC and sha256.
//
// Reader: it reads the last few kilobytes (the end record), then the central
// directory, and hands out each entry as a slice of the file. A slice of a
// File is again backed by the disk.
//
// STORE method only (no compression): slide photos are already compressed,
// and stored entries are what make slicing possible. Plain ZIP (no ZIP64), so
// at most 4 GiB and 65,535 files; the writer refuses anything larger.

import { crc32 } from '../zip';
import { BackupError, blobBytes, fromUtf8, utf8 } from './format';

export type ZipPart = { name: string; data: Blob | Uint8Array; size: number; crc32: number };

const SIG_LOCAL = 0x04034b50;
const SIG_CENTRAL = 0x02014b50;
const SIG_END = 0x06054b50;
const MAX_U32 = 0xffffffff;
const MAX_U16 = 0xffff;

function dosDateTime(d: Date): { time: number; date: number } {
  const year = Math.min(2107, Math.max(1980, d.getFullYear()));
  const time = (d.getHours() << 11) | (d.getMinutes() << 5) | (Math.floor(d.getSeconds() / 2) & 0x1f);
  const date = ((year - 1980) << 9) | ((d.getMonth() + 1) << 5) | d.getDate();
  return { time, date };
}

// BlobPart wants a view over a plain ArrayBuffer; every buffer here is one.
function part(bytes: Uint8Array): BlobPart {
  return bytes as unknown as BlobPart;
}

export function buildZip(parts: ZipPart[], comment: string, now: Date, mime: string): Blob {
  if (parts.length > MAX_U16 - 1) {
    throw new BackupError('too_large', `Too many items for one backup file (${parts.length}). The limit is 65,534.`);
  }
  const commentBytes = utf8(comment);
  if (commentBytes.length > MAX_U16) throw new BackupError('too_large', 'Backup comment is too long.');
  const { time, date } = dosDateTime(now);
  const out: BlobPart[] = [];
  const central: Uint8Array[] = [];
  let offset = 0;

  for (const p of parts) {
    const name = utf8(p.name);
    if (p.size > MAX_U32 - 1 || offset > MAX_U32 - 1) {
      throw new BackupError('too_large', 'The saved work is larger than 4 GB, which one backup file cannot hold.');
    }
    const local = new DataView(new ArrayBuffer(30));
    local.setUint32(0, SIG_LOCAL, true);
    local.setUint16(4, 20, true);
    local.setUint16(6, 0x0800, true); // UTF-8 names
    local.setUint16(8, 0, true);      // store
    local.setUint16(10, time, true);
    local.setUint16(12, date, true);
    local.setUint32(14, p.crc32, true);
    local.setUint32(18, p.size, true);
    local.setUint32(22, p.size, true);
    local.setUint16(26, name.length, true);
    local.setUint16(28, 0, true);
    out.push(part(new Uint8Array(local.buffer)), part(name), p.data instanceof Uint8Array ? part(p.data) : p.data);

    const cd = new DataView(new ArrayBuffer(46));
    cd.setUint32(0, SIG_CENTRAL, true);
    cd.setUint16(4, 20, true);
    cd.setUint16(6, 20, true);
    cd.setUint16(8, 0x0800, true);
    cd.setUint16(10, 0, true);
    cd.setUint16(12, time, true);
    cd.setUint16(14, date, true);
    cd.setUint32(16, p.crc32, true);
    cd.setUint32(20, p.size, true);
    cd.setUint32(24, p.size, true);
    cd.setUint16(28, name.length, true);
    cd.setUint32(42, offset, true);
    central.push(new Uint8Array(cd.buffer), name);

    offset += 30 + name.length + p.size;
  }

  let centralSize = 0;
  for (const c of central) centralSize += c.length;
  if (offset > MAX_U32 - 1 || offset + centralSize > MAX_U32 - 1) {
    throw new BackupError('too_large', 'The saved work is larger than 4 GB, which one backup file cannot hold.');
  }
  const end = new DataView(new ArrayBuffer(22));
  end.setUint32(0, SIG_END, true);
  end.setUint16(8, parts.length, true);
  end.setUint16(10, parts.length, true);
  end.setUint32(12, centralSize, true);
  end.setUint32(16, offset, true);
  end.setUint16(20, commentBytes.length, true);

  for (const c of central) out.push(part(c));
  out.push(part(new Uint8Array(end.buffer)), part(commentBytes));
  return new Blob(out, { type: mime });
}

export type ZipEntryInfo = { name: string; size: number; crc32: number; headerOffset: number };

export type ZipIndex = { entries: Map<string, ZipEntryInfo>; comment: string; fileBytes: number };

async function readRange(file: Blob, start: number, end: number): Promise<Uint8Array> {
  return blobBytes(file.slice(start, end));
}

// Entry names we write: plain relative paths. Anything else is not ours.
const SAFE_NAME = /^[A-Za-z0-9._-]+(\/[A-Za-z0-9._%-]+)*$/;

export async function readZipIndex(file: Blob, maxEntries: number): Promise<ZipIndex> {
  const size = file.size;
  if (size < 4) throw new BackupError('not_a_backup', 'This file is empty or too short to be a Studio backup.');
  const head = await readRange(file, 0, 4);
  const headSig = new DataView(head.buffer).getUint32(0, true);
  if (headSig !== SIG_LOCAL && headSig !== SIG_END) {
    throw new BackupError('not_a_backup', 'This is not a Studio backup file (it is not a ZIP).');
  }
  if (size < 22) throw new BackupError('truncated', 'This backup file is incomplete: its end is missing. Export it again.');

  // The end record sits in the last 22 bytes plus an optional comment.
  const tailStart = Math.max(0, size - (22 + MAX_U16));
  const tail = await readRange(file, tailStart, size);
  const tv = new DataView(tail.buffer);
  let endAt = -1;
  for (let i = tail.length - 22; i >= 0; i--) {
    if (tv.getUint32(i, true) === SIG_END && i + 22 + tv.getUint16(i + 20, true) === tail.length) { endAt = i; break; }
  }
  if (endAt < 0) {
    throw new BackupError('truncated', 'This backup file is incomplete: its end is missing. The download may have been cut off. Export it again.');
  }
  const count = tv.getUint16(endAt + 10, true);
  const centralSize = tv.getUint32(endAt + 12, true);
  const centralStart = tv.getUint32(endAt + 16, true);
  const comment = fromUtf8Safe(tail.subarray(endAt + 22));
  if (tv.getUint16(endAt + 8, true) !== count || centralStart + centralSize !== tailStart + endAt) {
    throw new BackupError('corrupt', 'This backup file is damaged (its index does not line up).');
  }
  if (count > maxEntries) {
    throw new BackupError('too_large', `This backup lists ${count} files, more than the ${maxEntries} allowed.`);
  }

  const cd = await readRange(file, centralStart, centralStart + centralSize);
  const cv = new DataView(cd.buffer);
  const entries = new Map<string, ZipEntryInfo>();
  let pos = 0;
  for (let i = 0; i < count; i++) {
    if (pos + 46 > cd.length || cv.getUint32(pos, true) !== SIG_CENTRAL) {
      throw new BackupError('corrupt', 'This backup file is damaged (its index is broken).');
    }
    const flags = cv.getUint16(pos + 8, true);
    const method = cv.getUint16(pos + 10, true);
    const crc = cv.getUint32(pos + 16, true);
    const compressed = cv.getUint32(pos + 20, true);
    const uncompressed = cv.getUint32(pos + 24, true);
    const nameLen = cv.getUint16(pos + 28, true);
    const extraLen = cv.getUint16(pos + 30, true);
    const commentLen = cv.getUint16(pos + 32, true);
    const headerOffset = cv.getUint32(pos + 42, true);
    if (pos + 46 + nameLen + extraLen + commentLen > cd.length) {
      throw new BackupError('corrupt', 'This backup file is damaged (its index is broken).');
    }
    const name = fromUtf8Safe(cd.subarray(pos + 46, pos + 46 + nameLen));
    pos += 46 + nameLen + extraLen + commentLen;
    if (method !== 0 || compressed !== uncompressed || (flags & 0x0001) || (flags & 0x0008)) {
      throw new BackupError('not_a_backup', 'This ZIP was not written by the Studio (it is compressed or encrypted). Use the file exactly as it was downloaded.');
    }
    if (!SAFE_NAME.test(name) || name.includes('..') || entries.has(name)) {
      throw new BackupError('corrupt', 'This backup file is damaged (unexpected file names inside).');
    }
    if (headerOffset + 30 + nameLen + uncompressed > centralStart) {
      throw new BackupError('corrupt', 'This backup file is damaged (a file inside runs past the end).');
    }
    entries.set(name, { name, size: uncompressed, crc32: crc, headerOffset });
  }
  if (pos !== cd.length) throw new BackupError('corrupt', 'This backup file is damaged (its index is broken).');
  return { entries, comment, fileBytes: size };
}

function fromUtf8Safe(bytes: Uint8Array): string {
  try { return fromUtf8(bytes); } catch { throw new BackupError('corrupt', 'This backup file is damaged (unreadable text in its index).'); }
}

// The entry's bytes as a slice of the file (no copy). `mime` types the slice,
// so a restored image keeps its content type.
export async function zipEntryBlob(file: Blob, entry: ZipEntryInfo, mime = ''): Promise<Blob> {
  const header = await readRange(file, entry.headerOffset, entry.headerOffset + 30);
  const hv = new DataView(header.buffer);
  if (header.length < 30 || hv.getUint32(0, true) !== SIG_LOCAL) {
    throw new BackupError('corrupt', `This backup file is damaged (cannot find "${entry.name}").`);
  }
  const start = entry.headerOffset + 30 + hv.getUint16(26, true) + hv.getUint16(28, true);
  if (start + entry.size > file.size) {
    throw new BackupError('corrupt', `This backup file is damaged ("${entry.name}" runs past the end).`);
  }
  return file.slice(start, start + entry.size, mime);
}

export async function zipEntryBytes(file: Blob, entry: ZipEntryInfo): Promise<Uint8Array> {
  return blobBytes(await zipEntryBlob(file, entry));
}

export { crc32 };
