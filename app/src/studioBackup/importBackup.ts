// Import: read a Studio backup, check all of it, say what it would change,
// and only then write.
//
//   openStudioBackup   reads and verifies the file (format, version, sizes,
//                      every checksum). Writes nothing. Refuses a file from a
//                      newer format, a cut-off file, a damaged file.
//   compareWithTarget  looks at what this browser already has.
//   planRestore        turns that into "add / already here / keep / replace"
//                      for one of the two modes.
//   restoreStudioBackup  writes, keeping an undo log; if any write fails
//                      (for example the browser runs out of room) it puts
//                      back every value it touched and reports the failure.
//
// Modes
//   merge    keep what is here, add what is missing.
//   replace  where both sides have the same item, the backup's version wins.
//            Items that exist only here are never deleted by either mode.
//
// Running the same import twice changes nothing the second time.

import {
  BACKUP_FAMILY, BACKUP_VERSION, BackupError, DEFAULT_LIMITS, MANIFEST_PATH, SECRETS_PATH,
  fromUtf8, sha256Hex,
  type BackupLimits, type BackupManifest, type ManifestItem, type ManifestLocalStorageItem, type ManifestMedia,
  type ManifestRecord, type SecretsFile,
} from './format';
import { crc32, readZipIndex, zipEntryBlob, zipEntryBytes, type ZipIndex } from './zipContainer';
import { canonicalJson, collectBinaryPaths, collectBlobPaths, decodeValue, encodeValue } from './valueCodec';
import { mediaPath } from './exportBackup';
import { blobBytes } from './format';
import type { StudioStorage } from './storage';
import type { DbSchema, StateSchema, StudioSchema } from './studioSchema';

export type Progress = (done: number, total: number, label: string) => void;

export type LoadedBackup = {
  file: Blob;
  index: ZipIndex;
  manifest: BackupManifest;
  // Decoded localStorage values, by key (small: bounded by the limits).
  localStorage: Map<string, string>;
  secrets: SecretsFile | null;
  media: Map<string, ManifestMedia>;
};

// ---------------------------------------------------------------- reading

function corrupt(why: string): never {
  throw new BackupError('corrupt', `This backup file is damaged (${why}). Nothing was changed.`);
}

const isObj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v);
const isStr = (v: unknown): v is string => typeof v === 'string';
const isSize = (v: unknown): v is number => typeof v === 'number' && Number.isInteger(v) && v >= 0;
const isSha = (v: unknown): v is string => typeof v === 'string' && /^[0-9a-f]{64}$/.test(v);

function checkItem(v: unknown, what: string): ManifestItem {
  if (!isObj(v) || !isStr(v.path) || !isSize(v.bytes) || !isSha(v.sha256)) corrupt(`bad ${what} entry in the manifest`);
  return v as unknown as ManifestItem;
}

// "growth-os.studio-backup/v3" -> 3; anything else -> null.
export function formatVersion(format: unknown): number | null {
  if (typeof format !== 'string') return null;
  const m = new RegExp(`^${BACKUP_FAMILY.replace(/[.]/g, '\\.')}/v(\\d+)$`).exec(format);
  return m ? Number(m[1]) : null;
}

function refuseNewer(version: number): never {
  throw new BackupError(
    'newer_version',
    `This backup was made by a newer Studio (backup format v${version}). This Studio reads v${BACKUP_VERSION}. ` +
    'Open the newest version of the Studio and restore it there. Nothing was changed.',
  );
}

function validateManifest(raw: unknown): BackupManifest {
  if (!isObj(raw)) corrupt('the manifest is not an object');
  const version = formatVersion(raw.format);
  if (version === null) {
    throw new BackupError('not_a_backup', 'This ZIP is not a Studio backup (unknown format name). Nothing was changed.');
  }
  if (version > BACKUP_VERSION) refuseNewer(version);
  if (version < 1) corrupt('bad format version');
  if (!isStr(raw.created_at) || Number.isNaN(Date.parse(raw.created_at))) corrupt('bad created_at');
  if (raw.origin !== null && !isStr(raw.origin)) corrupt('bad origin');
  if (!isObj(raw.app) || !isStr(raw.app.name)) corrupt('bad app block');
  if (typeof raw.includes_secrets !== 'boolean') corrupt('bad includes_secrets');
  if (!isObj(raw.counts) || !isObj(raw.counts.records)) corrupt('bad counts');
  if (!Array.isArray(raw.local_storage) || !Array.isArray(raw.indexeddb) || !Array.isArray(raw.media)) corrupt('missing sections');

  const seenKeys = new Set<string>();
  for (const v of raw.local_storage) {
    const it = checkItem(v, 'localStorage') as ManifestLocalStorageItem;
    if (!isStr(it.key) || seenKeys.has(it.key)) corrupt('bad or repeated localStorage key');
    seenKeys.add(it.key);
    if (it.encoding !== 'utf8' && it.encoding !== 'json-string') corrupt('bad text encoding');
    for (const f of ['secret_fields_removed', 'field_order'] as const) {
      if (it[f] !== undefined && !(Array.isArray(it[f]) && (it[f] as unknown[]).every(isStr))) corrupt(`bad ${f}`);
    }
  }
  for (const v of raw.media) {
    const it = checkItem(v, 'media') as ManifestMedia;
    if (!isStr(it.mime)) corrupt('bad media type');
  }
  for (const d of raw.indexeddb) {
    if (!isObj(d) || !isStr(d.database) || !isSize(d.version) || !Array.isArray(d.stores)) corrupt('bad database entry');
    for (const s of d.stores as unknown[]) {
      if (!isObj(s) || !isStr(s.name) || !isStr(s.key_path) || !Array.isArray(s.records)) corrupt('bad store entry');
      const keys = new Set<string>();
      for (const r of s.records as unknown[]) {
        const rec = checkItem(r, 'record') as ManifestRecord;
        if (!isStr(rec.key) || keys.has(rec.key)) corrupt('bad or repeated record key');
        keys.add(rec.key);
        if (!Array.isArray(rec.media) || !rec.media.every(isStr)) corrupt('bad record media list');
      }
    }
  }
  if (raw.secrets !== null) {
    const s = checkItem(raw.secrets, 'secrets');
    if (s.path !== SECRETS_PATH || !isSize((raw.secrets as Record<string, unknown>).count)) corrupt('bad secrets entry');
  }
  if (raw.includes_secrets !== (raw.secrets !== null)) corrupt('the secrets flag does not match the contents');
  return raw as unknown as BackupManifest;
}

function allItems(m: BackupManifest): ManifestItem[] {
  const out: ManifestItem[] = [...m.local_storage, ...m.media];
  for (const d of m.indexeddb) for (const s of d.stores) out.push(...s.records);
  if (m.secrets) out.push(m.secrets);
  return out;
}

function validateSecrets(raw: unknown): SecretsFile {
  if (!isObj(raw) || !isObj(raw.local_storage) || !isObj(raw.state_fields)) corrupt('bad secrets file');
  if (!Object.values(raw.local_storage).every(isStr)) corrupt('bad secrets file');
  if (!Object.values(raw.state_fields).every(isObj)) corrupt('bad secrets file');
  return raw as unknown as SecretsFile;
}

const COMMENT = new RegExp(`^(${BACKUP_FAMILY.replace(/[.]/g, '\\.')}/v(\\d+))(?: manifest-sha256=([0-9a-f]{64}))?`);

export async function openStudioBackup(
  file: Blob,
  opts: { limits?: Partial<BackupLimits>; onProgress?: Progress } = {},
): Promise<LoadedBackup> {
  const limits = { ...DEFAULT_LIMITS, ...(opts.limits || {}) };
  if (file.size > limits.maxFileBytes) {
    throw new BackupError('too_large', `This file is ${file.size} bytes, over the ${limits.maxFileBytes}-byte limit for a Studio backup. Nothing was changed.`);
  }
  // The older "Export backup" button writes a JSON file. Say so plainly.
  const head = fromUtf8Loose(await blobBytes(file.slice(0, 256)));
  if (/^\s*[{[]/.test(head)) {
    if (head.includes('iro-slideshow-generator')) {
      throw new BackupError('legacy_backup', 'This is a file from the older "Export backup" button. Use "Import backup" for it. Nothing was changed.');
    }
    throw new BackupError('not_a_backup', 'This is not a Studio backup file. Nothing was changed.');
  }

  const index = await readZipIndex(file, limits.maxEntries);
  const tag = COMMENT.exec(index.comment);
  if (tag && Number(tag[2]) > BACKUP_VERSION) refuseNewer(Number(tag[2]));

  const manifestEntry = index.entries.get(MANIFEST_PATH);
  if (!manifestEntry) {
    throw new BackupError('not_a_backup', 'This ZIP is not a Studio backup (it has no manifest). Nothing was changed.');
  }
  if (manifestEntry.size > limits.maxManifestBytes) {
    throw new BackupError('too_large', 'The manifest of this backup is larger than allowed. Nothing was changed.');
  }
  const manifestBytes = await zipEntryBytes(file, manifestEntry);
  let manifestJson: unknown;
  try { manifestJson = JSON.parse(fromUtf8(manifestBytes)); } catch { corrupt('the manifest cannot be read'); }
  // Version first: a newer format may lay its manifest out differently, and
  // "made by a newer Studio" is a more useful answer than "damaged".
  const manifest = validateManifest(manifestJson);
  if (crc32(manifestBytes) !== manifestEntry.crc32) corrupt('the manifest fails its CRC');
  if (!tag || !tag[3]) corrupt('the file was re-saved by another program and lost its checksum');
  if ((await sha256Hex(manifestBytes)) !== tag[3]) corrupt('the manifest fails its checksum');

  // Every file in the ZIP must be listed, every listed file must be there,
  // and the sizes must agree, before a single byte of content is trusted.
  const items = allItems(manifest);
  const paths = new Set<string>();
  let total = 0;
  for (const it of items) {
    if (paths.has(it.path) || it.path === MANIFEST_PATH) corrupt('a file is listed twice');
    paths.add(it.path);
    const e = index.entries.get(it.path);
    if (!e) corrupt(`"${it.path}" is listed but missing`);
    if (e.size !== it.bytes) corrupt(`"${it.path}" has the wrong size`);
    total += it.bytes;
  }
  if (index.entries.size !== items.length + 1) corrupt('it contains files the manifest does not list');
  if (manifest.counts.entries !== items.length || manifest.counts.bytes !== total) corrupt('the counts do not add up');
  if (manifest.counts.local_storage !== manifest.local_storage.length || manifest.counts.media !== manifest.media.length) corrupt('the counts do not add up');
  for (const d of manifest.indexeddb) for (const s of d.stores) {
    if (manifest.counts.records[`${d.database}/${s.name}`] !== s.records.length) corrupt('the counts do not add up');
    for (const r of s.records) if (r.bytes > limits.maxTextEntryBytes) {
      throw new BackupError('too_large', `A saved item in this backup is larger than allowed (${r.bytes} bytes). Nothing was changed.`);
    }
  }
  let lsBytes = 0;
  for (const it of manifest.local_storage) lsBytes += it.bytes;
  if (lsBytes > limits.maxLocalStorageBytes) {
    throw new BackupError('too_large', `This backup holds ${lsBytes} bytes of settings, more than any browser stores (${limits.maxLocalStorageBytes}). Nothing was changed.`);
  }

  const media = new Map<string, ManifestMedia>();
  for (const m of manifest.media) media.set(m.path, m);

  // Checksums, one file at a time.
  let done = 0;
  const verify = async (it: ManifestItem): Promise<Uint8Array> => {
    const bytes = await zipEntryBytes(file, index.entries.get(it.path)!);
    if (bytes.length !== it.bytes || (await sha256Hex(bytes)) !== it.sha256) corrupt(`"${it.path}" fails its checksum`);
    opts.onProgress?.(++done, items.length, 'Checking');
    return bytes;
  };

  for (const m of manifest.media) await verify(m);

  const localStorage = new Map<string, string>();
  for (const it of manifest.local_storage) {
    const bytes = await verify(it);
    let value: unknown;
    try { value = it.encoding === 'utf8' ? fromUtf8(bytes) : JSON.parse(fromUtf8(bytes)); } catch { corrupt(`"${it.path}" is not readable text`); }
    if (!isStr(value)) corrupt(`"${it.path}" is not text`);
    if (it.field_order) {
      let parsed: unknown;
      try { parsed = JSON.parse(value); } catch { corrupt(`"${it.path}" should be a JSON object`); }
      if (!isObj(parsed)) corrupt(`"${it.path}" should be a JSON object`);
    }
    localStorage.set(it.key, value);
  }

  for (const d of manifest.indexeddb) for (const s of d.stores) for (const r of s.records) {
    const bytes = await verify(r);
    let json: unknown;
    try { json = JSON.parse(fromUtf8(bytes)); } catch { corrupt(`"${r.path}" is not valid JSON`); }
    const refs = Array.from(new Set(collectBlobPaths(json))).sort();
    if (refs.length !== r.media.length || refs.some((p, i) => p !== r.media[i])) corrupt(`"${r.path}" does not match its media list`);
    for (const p of refs) if (!media.has(p)) corrupt(`"${r.path}" points at a missing image`);
    // Decode once with empty stand-ins: proves the record is well-formed
    // and that its key is the one the manifest promises.
    const binary = new Map<string, Uint8Array>();
    for (const p of collectBinaryPaths(json)) binary.set(p, await zipEntryBytes(file, index.entries.get(p)!));
    const value = decodeValue(json, (_p, type) => new Blob([], { type }), (p) => binary.get(p)!);
    if (!isObj(value) || value[s.key_path] !== r.key) corrupt(`"${r.path}" does not carry its key`);
  }

  let secrets: SecretsFile | null = null;
  if (manifest.secrets) {
    const bytes = await verify(manifest.secrets);
    let json: unknown;
    try { json = JSON.parse(fromUtf8(bytes)); } catch { corrupt('the secrets file cannot be read'); }
    secrets = validateSecrets(json);
  }

  return { file, index, manifest, localStorage, secrets, media };
}

function fromUtf8Loose(bytes: Uint8Array): string {
  return new TextDecoder('utf-8').decode(bytes);
}

// ------------------------------------------------------------- comparing

export type RestoreMode = 'merge' | 'replace';
type Status = 'missing' | 'same' | 'different';
type Tally = { missing: number; same: number; different: number };
const tally = (): Tally => ({ missing: 0, same: 0, different: 0 });

type LsPlan = {
  key: string;
  // Summary lines this key contributes to.
  groups: { id: string; label: string; tally: Tally; secret?: boolean }[];
  // The value to write for a mode, or null when nothing needs writing.
  resolve(mode: RestoreMode, restoreSecrets: boolean): string | null;
};

type StorePlan = {
  db: DbSchema;
  store: string;
  label: string;
  softLimit?: number;
  targetCount: number;
  records: { record: ManifestRecord; status: Status }[];
};

export type Comparison = { ls: LsPlan[]; stores: StorePlan[]; hasSecrets: boolean };

const jsonEq = (a: unknown, b: unknown) => canonicalJson(a) === canonicalJson(b);
const isEmptySecret = (v: unknown) => v === undefined || v === null || v === '';

function parseObj(raw: string | null): Record<string, unknown> | null {
  if (raw === null) return null;
  try { const v = JSON.parse(raw) as unknown; return isObj(v) ? v : null; } catch { return null; }
}

function parseArr(raw: string | null): unknown[] | null {
  if (raw === null) return null;
  try { const v = JSON.parse(raw) as unknown; return Array.isArray(v) ? v : null; } catch { return null; }
}

function planWhole(key: string, group: { id: string; label: string }, backup: string, target: string | null, unset: boolean): LsPlan {
  const status: Status = target === backup ? 'same' : target === null || unset ? 'missing' : 'different';
  const t = tally();
  t[status]++;
  return {
    key, groups: [{ ...group, tally: t }],
    resolve: (mode) => (status === 'missing' || (status === 'different' && mode === 'replace') ? backup : null),
  };
}

function planArrayById(key: string, group: { id: string; label: string }, backup: unknown[], target: unknown[], targetRaw: string | null): LsPlan {
  const idOf = (x: unknown) => (isObj(x) && isStr(x.id) ? x.id : null);
  const byId = new Map<string, unknown>();
  for (const x of target) { const id = idOf(x); if (id !== null) byId.set(id, x); }
  const t = tally();
  const missing: unknown[] = [];
  const changed = new Map<string, unknown>();
  for (const x of backup) {
    const id = idOf(x);
    if (id === null) {
      if (target.some((y) => jsonEq(x, y))) t.same++; else { t.missing++; missing.push(x); }
    } else if (!byId.has(id)) { t.missing++; missing.push(x); }
    else if (jsonEq(byId.get(id), x)) t.same++;
    else { t.different++; changed.set(id, x); }
  }
  return {
    key, groups: [{ ...group, tally: t }],
    resolve: (mode) => {
      const base = mode === 'replace' ? target.map((x) => { const id = idOf(x); return id !== null && changed.has(id) ? changed.get(id) : x; }) : target;
      if (!missing.length && (mode === 'merge' || !changed.size)) return null;
      const value = JSON.stringify([...base, ...missing]);
      return value === targetRaw ? null : value;
    },
  };
}

function planArrayUnion(key: string, group: { id: string; label: string }, backup: unknown[], target: unknown[]): LsPlan {
  const have = new Set(target.map((x) => canonicalJson(x)));
  const t = tally();
  const missing: unknown[] = [];
  for (const x of backup) {
    const c = canonicalJson(x);
    if (have.has(c)) t.same++; else { t.missing++; missing.push(x); have.add(c); }
  }
  return { key, groups: [{ ...group, tally: t }], resolve: () => (missing.length ? JSON.stringify([...target, ...missing]) : null) };
}

function planObjectByKey(key: string, group: { id: string; label: string }, backup: Record<string, unknown>, target: Record<string, unknown>): LsPlan {
  const t = tally();
  const missing: string[] = [];
  const changed: string[] = [];
  for (const k of Object.keys(backup)) {
    if (!(k in target)) { t.missing++; missing.push(k); }
    else if (jsonEq(target[k], backup[k])) t.same++;
    else { t.different++; changed.push(k); }
  }
  return {
    key, groups: [{ ...group, tally: t }],
    resolve: (mode) => {
      const take = mode === 'replace' ? [...missing, ...changed] : missing;
      if (!take.length) return null;
      const out = { ...target };
      for (const k of take) out[k] = backup[k];
      return JSON.stringify(out);
    },
  };
}

function planState(
  key: string, item: ManifestLocalStorageItem, state: StateSchema,
  backupRaw: string, targetRaw: string | null, secretFields: Record<string, unknown> | undefined,
): LsPlan {
  const B = parseObj(backupRaw) || {};
  const T = parseObj(targetRaw);
  const S = secretFields || {};
  const deck = tally();
  const settings = tally();
  const secrets = tally();
  const deckInBackup = state.deckFields.filter((k) => k in B);
  const others = Object.keys(B).filter((k) => !state.deckFields.includes(k) && !state.isSecretField(k));
  const atDefault = (k: string) => !T || !(k in T) || (k in state.defaults && jsonEq(T[k], state.defaults[k]));

  let deckStatus: Status = 'missing';
  if (T && deckInBackup.length) {
    deckStatus = deckInBackup.every((k) => k in T && jsonEq(T[k], B[k])) ? 'same' : state.deckFields.every(atDefault) ? 'missing' : 'different';
  }
  if (deckInBackup.length) deck[deckStatus]++;
  const fieldStatus = new Map<string, Status>();
  for (const k of others) {
    const st: Status = T && k in T && jsonEq(T[k], B[k]) ? 'same' : atDefault(k) ? 'missing' : 'different';
    fieldStatus.set(k, st);
    settings[st]++;
  }
  const secretStatus = new Map<string, Status>();
  for (const k of Object.keys(S)) {
    const st: Status = !T || isEmptySecret(T[k]) ? 'missing' : jsonEq(T[k], S[k]) ? 'same' : 'different';
    secretStatus.set(k, st);
    secrets[st]++;
  }

  return {
    key,
    groups: [
      { id: 'open-deck', label: 'Deck open in the editor', tally: deck },
      { id: 'settings', label: 'Brand kit and editor settings', tally: settings },
      ...(Object.keys(S).length ? [{ id: 'secrets', label: 'Saved keys and passwords', tally: secrets, secret: true }] : []),
    ],
    resolve: (mode, restoreSecrets) => {
      const takes = (st: Status | undefined) => st === 'missing' || (st === 'different' && mode === 'replace');
      let out: Record<string, unknown>;
      if (!T) {
        // Nothing usable here: rebuild the blob in its original field order.
        out = {};
        const order = item.field_order || Object.keys(B);
        for (const k of [...order, ...Object.keys(B)]) {
          if (k in out) continue;
          // A filled-in key field outside the secrets section is not
          // something the export writes; it is never restored from there.
          if (k in B && !(state.isSecretField(k) && !isEmptySecret(B[k]))) out[k] = B[k];
          else if (restoreSecrets && k in S) out[k] = S[k];
        }
        if (restoreSecrets) for (const k of Object.keys(S)) if (!(k in out)) out[k] = S[k];
      } else {
        out = { ...T };
        if (deckInBackup.length && takes(deckStatus)) {
          // The deck moves as a unit: drop deck fields the backup does not
          // have, so no leftover photo assignment clings to the new deck.
          for (const k of state.deckFields) { if (k in B) out[k] = B[k]; else delete out[k]; }
        }
        for (const k of others) if (takes(fieldStatus.get(k))) out[k] = B[k];
        if (restoreSecrets) for (const k of Object.keys(S)) if (takes(secretStatus.get(k))) out[k] = S[k];
      }
      const value = JSON.stringify(out);
      return value === targetRaw ? null : value;
    },
  };
}

// Encode a record that is already in the target the same way the export
// does, so "is it identical?" compares like with like (images by content).
async function fingerprint(value: unknown): Promise<string> {
  const encoded = await encodeValue(value, async (blob) => mediaPath(await sha256Hex(await blobBytes(blob)), blob.type));
  return canonicalJson(encoded);
}

async function readRecordJson(loaded: LoadedBackup, record: ManifestRecord): Promise<unknown> {
  return JSON.parse(fromUtf8(await zipEntryBytes(loaded.file, loaded.index.entries.get(record.path)!)));
}

export async function compareWithTarget(
  loaded: LoadedBackup, storage: StudioStorage, schema: StudioSchema, onProgress?: Progress,
): Promise<Comparison> {
  const { manifest } = loaded;
  const ls: LsPlan[] = [];
  const S = loaded.secrets;

  for (const item of manifest.local_storage) {
    const key = item.key;
    // A backup is data from somewhere else: only keys this Studio owns, and
    // never a credential outside the secrets section, are written.
    if (!schema.includeKey(key) || schema.isSecretKey(key)) continue;
    const backup = loaded.localStorage.get(key)!;
    const target = storage.lsGet(key);
    const group = schema.groupOf(key);
    const strategy = schema.strategy(key);
    const state = schema.stateKeys[key];
    if (strategy === 'state' && state && parseObj(backup)) {
      ls.push(planState(key, item, state, backup, target, S?.state_fields[key]));
      continue;
    }
    const bArr = parseArr(backup);
    const bObj = parseObj(backup);
    if (strategy === 'array-by-id' && bArr) ls.push(planArrayById(key, group, bArr, parseArr(target) || [], target));
    else if (strategy === 'array-union' && bArr) ls.push(planArrayUnion(key, group, bArr, parseArr(target) || []));
    else if (strategy === 'object-by-key' && bObj) ls.push(planObjectByKey(key, group, bObj, parseObj(target) || {}));
    else ls.push(planWhole(key, group, backup, target, target !== null && schema.isUnset(key, target)));
  }

  // Secret localStorage keys (tokens), only present when the export opted in.
  if (S) {
    for (const [key, value] of Object.entries(S.local_storage)) {
      if (!schema.includeKey(key)) continue;
      const target = storage.lsGet(key);
      const status: Status = isEmptySecret(target) ? 'missing' : target === value ? 'same' : 'different';
      const t = tally();
      t[status]++;
      ls.push({
        key, groups: [{ id: 'secrets', label: 'Saved keys and passwords', tally: t, secret: true }],
        resolve: (mode, restoreSecrets) => (restoreSecrets && (status === 'missing' || (status === 'different' && mode === 'replace')) ? value : null),
      });
    }
  }

  const stores: StorePlan[] = [];
  let total = 0;
  for (const d of manifest.indexeddb) for (const s of d.stores) total += s.records.length;
  let done = 0;
  for (const d of manifest.indexeddb) {
    const db = schema.databases.find((x) => x.name === d.database);
    for (const s of d.stores) {
      const store = db?.stores.find((x) => x.name === s.name);
      // A database or store this Studio does not have is skipped, not created.
      if (!db || !store || store.keyPath !== s.key_path) { done += s.records.length; continue; }
      const targetKeys = new Set(await storage.idbKeys(db, s.name));
      const records: StorePlan['records'] = [];
      for (const record of s.records) {
        let status: Status = 'missing';
        if (targetKeys.has(record.key)) {
          const existing = await storage.idbGet(db, s.name, record.key);
          if (existing !== undefined) {
            status = (await fingerprint(existing)) === canonicalJson(await readRecordJson(loaded, record)) ? 'same' : 'different';
          }
        }
        records.push({ record, status });
        onProgress?.(++done, total, 'Comparing');
      }
      stores.push({ db, store: s.name, label: store.label, softLimit: store.softLimit, targetCount: targetKeys.size, records });
    }
  }
  return { ls, stores, hasSecrets: !!S };
}

// --------------------------------------------------------------- planning

export type SummaryGroup = {
  id: string;
  label: string;
  inBackup: number;
  add: number;        // not here yet: will be added
  same: number;       // already here, identical: untouched
  keep: number;       // here but different: kept (merge)
  overwrite: number;  // here but different: replaced by the backup's (replace)
  secret?: boolean;
};

export type RestorePlan = {
  mode: RestoreMode;
  restoreSecrets: boolean;
  groups: SummaryGroup[];
  totals: { add: number; same: number; keep: number; overwrite: number };
  warnings: string[];
  bytesToWrite: number;
  lsWrites: { key: string; value: string }[];
  idbWrites: { db: DbSchema; store: string; add: ManifestRecord[]; overwrite: ManifestRecord[] }[];
};

export function planRestore(
  loaded: LoadedBackup, cmp: Comparison, mode: RestoreMode, restoreSecrets = false,
): RestorePlan {
  const groups = new Map<string, SummaryGroup>();
  const bump = (id: string, label: string, t: Tally, secret?: boolean) => {
    let g = groups.get(id);
    if (!g) { g = { id, label, inBackup: 0, add: 0, same: 0, keep: 0, overwrite: 0, ...(secret ? { secret: true } : {}) }; groups.set(id, g); }
    const skip = secret && !restoreSecrets;
    g.inBackup += t.missing + t.same + t.different;
    if (skip) { g.keep += t.missing + t.different; g.same += t.same; return; }
    g.add += t.missing;
    g.same += t.same;
    if (mode === 'replace') g.overwrite += t.different; else g.keep += t.different;
  };

  const warnings: string[] = [];
  const idbWrites: RestorePlan['idbWrites'] = [];
  const mediaToWrite = new Set<string>();
  let bytes = 0;
  // Stores first, so the summary reads work-first (drafts, library, history).
  for (const s of cmp.stores) {
    const t = tally();
    const add: ManifestRecord[] = [];
    const overwrite: ManifestRecord[] = [];
    for (const { record, status } of s.records) {
      t[status]++;
      if (status === 'missing') add.push(record);
      else if (status === 'different' && mode === 'replace') overwrite.push(record);
    }
    bump(`${s.db.name}/${s.store}`, s.label, t);
    for (const r of [...add, ...overwrite]) { bytes += r.bytes; for (const p of r.media) mediaToWrite.add(p); }
    if (add.length || overwrite.length) idbWrites.push({ db: s.db, store: s.store, add, overwrite });
    if (s.softLimit && s.targetCount + add.length > s.softLimit) {
      warnings.push(`${s.label}: there will be ${s.targetCount + add.length}, and the Studio keeps only the newest ${s.softLimit}. The oldest are dropped the next time one is saved.`);
    }
  }
  for (const p of mediaToWrite) bytes += loaded.media.get(p)?.bytes || 0;

  const lsWrites: RestorePlan['lsWrites'] = [];
  for (const item of cmp.ls) {
    for (const g of item.groups) bump(g.id, g.label, g.tally, g.secret);
    const value = item.resolve(mode, restoreSecrets);
    if (value !== null) { lsWrites.push({ key: item.key, value }); bytes += value.length * 2; }
  }

  const list = Array.from(groups.values()).filter((g) => g.inBackup > 0);
  const totals = { add: 0, same: 0, keep: 0, overwrite: 0 };
  for (const g of list) { totals.add += g.add; totals.same += g.same; totals.keep += g.keep; totals.overwrite += g.overwrite; }
  return { mode, restoreSecrets, groups: list, totals, warnings, bytesToWrite: bytes, lsWrites, idbWrites };
}

// ---------------------------------------------------------------- writing

export type RestoreOptions = {
  mode: RestoreMode;
  restoreSecrets?: boolean;
  onProgress?: Progress;
  // Records per IndexedDB transaction, and a cap on their JSON size.
  chunkRecords?: number;
  chunkBytes?: number;
};

export type RestoreResult = { plan: RestorePlan; recordsWritten: number; keysWritten: number };

async function decodeRecord(loaded: LoadedBackup, record: ManifestRecord): Promise<unknown> {
  const json = await readRecordJson(loaded, record);
  const slices = new Map<string, Blob>();
  for (const p of collectBlobPaths(json)) {
    if (!slices.has(p)) slices.set(p, await zipEntryBlob(loaded.file, loaded.index.entries.get(p)!));
  }
  const binary = new Map<string, Uint8Array>();
  for (const p of collectBinaryPaths(json)) binary.set(p, await blobBytes(slices.get(p)!));
  return decodeValue(
    json,
    (p, type) => { const b = slices.get(p)!; return b.slice(0, b.size, type); },
    (p) => binary.get(p)!,
  );
}

function isQuota(e: unknown): boolean {
  const name = (e as { name?: string } | null)?.name || '';
  return /quota/i.test(name) || /quota/i.test(String((e as Error | null)?.message || ''));
}

export async function restoreStudioBackup(
  loaded: LoadedBackup, storage: StudioStorage, schema: StudioSchema, opts: RestoreOptions,
): Promise<RestoreResult> {
  // Compare again right before writing: the summary the user saw may be a
  // few minutes old.
  const cmp = await compareWithTarget(loaded, storage, schema);
  const plan = planRestore(loaded, cmp, opts.mode, opts.restoreSecrets === true);

  const est = await storage.estimate().catch(() => null);
  if (est && est.quota > 0 && plan.bytesToWrite > est.quota - est.usage) {
    throw new BackupError('no_space', `This browser does not have room for the backup: it needs about ${plan.bytesToWrite} bytes and ${Math.max(0, est.quota - est.usage)} are free. Nothing was changed.`);
  }

  const chunkRecords = opts.chunkRecords || 200;
  const chunkBytes = opts.chunkBytes || 48 * 1024 * 1024;
  let total = plan.lsWrites.length;
  for (const w of plan.idbWrites) total += w.add.length + w.overwrite.length;
  let done = 0;

  // Undo log: what to delete and what to put back if a later write fails.
  const undoIdb: { db: DbSchema; store: string; added: string[]; previous: unknown[] }[] = [];
  const undoLs: { key: string; previous: string | null }[] = [];
  let recordsWritten = 0;

  try {
    for (const w of plan.idbWrites) {
      const overwriting = new Set(w.overwrite.map((r) => r.key));
      const queue = [...w.add, ...w.overwrite];
      for (let i = 0; i < queue.length;) {
        const chunk: ManifestRecord[] = [];
        let size = 0;
        while (i < queue.length && chunk.length < chunkRecords && (chunk.length === 0 || size + queue[i].bytes <= chunkBytes)) {
          size += queue[i].bytes;
          chunk.push(queue[i++]);
        }
        const values: unknown[] = [];
        const added: string[] = [];
        const previous: unknown[] = [];
        for (const r of chunk) {
          values.push(await decodeRecord(loaded, r));
          if (overwriting.has(r.key)) {
            const old = await storage.idbGet(w.db, w.store, r.key);
            if (old !== undefined) previous.push(old); else added.push(r.key);
          } else added.push(r.key);
        }
        // Log before writing: if the put fails half-way in a storage that is
        // not transactional, the rollback still knows about these keys.
        undoIdb.push({ db: w.db, store: w.store, added, previous });
        await storage.idbPutMany(w.db, w.store, values);
        recordsWritten += chunk.length;
        done += chunk.length;
        opts.onProgress?.(done, total, 'Restoring');
      }
    }
    for (const w of plan.lsWrites) {
      undoLs.push({ key: w.key, previous: storage.lsGet(w.key) });
      storage.lsSet(w.key, w.value);
      opts.onProgress?.(++done, total, 'Restoring');
    }
  } catch (e) {
    let undone = true;
    for (const u of undoLs.reverse()) {
      try { if (u.previous === null) storage.lsRemove(u.key); else storage.lsSet(u.key, u.previous); } catch { undone = false; }
    }
    for (const u of undoIdb.reverse()) {
      try {
        if (u.added.length) await storage.idbDeleteMany(u.db, u.store, u.added);
        if (u.previous.length) await storage.idbPutMany(u.db, u.store, u.previous);
      } catch { undone = false; }
    }
    const why = isQuota(e) ? 'the browser ran out of storage space' : `a write failed (${(e as Error)?.name || 'error'})`;
    if (!undone) {
      throw new BackupError('write_failed', `Restore stopped: ${why}, and not every change could be undone. Free some space and run the same restore again; it picks up where it stopped.`);
    }
    throw new BackupError(isQuota(e) ? 'no_space' : 'write_failed', `Restore stopped: ${why}. Everything was put back as it was; nothing was changed.`);
  }
  return { plan, recordsWritten, keysWritten: plan.lsWrites.length };
}
