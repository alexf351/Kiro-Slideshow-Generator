// Export: everything the Studio saved in this browser, in one ZIP file.
//
// Saved keys and passwords are left out unless the caller passes
// includeSecrets: true, and then they go to one clearly named file
// (secrets/saved-keys-and-passwords.json) and nowhere else. Nothing here
// logs a value.

import {
  BACKUP_EXTENSION, BACKUP_FORMAT, BACKUP_MIME, BackupError, MANIFEST_PATH, SECRETS_PATH, SECRETS_WARNING,
  blobBytes, fromUtf8, sha256Hex, utf8,
  type BackupManifest, type ManifestDatabase, type ManifestItem, type ManifestLocalStorageItem, type ManifestMedia, type SecretsFile,
} from './format';
import { buildZip, crc32, type ZipPart } from './zipContainer';
import { encodeValue } from './valueCodec';
import type { StudioStorage } from './storage';
import type { StudioSchema } from './studioSchema';

export type ExportProgress = (done: number, total: number, label: string) => void;

export type ExportOptions = {
  includeSecrets?: boolean;
  origin?: string | null;
  app?: { version?: string | null; commit?: string | null };
  now?: Date;
  onProgress?: ExportProgress;
};

export type ExportResult = { blob: Blob; manifest: BackupManifest; fileName: string };

const MIME_EXT: Record<string, string> = {
  'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'image/gif': 'gif', 'image/avif': 'avif',
  'image/svg+xml': 'svg', 'video/mp4': 'mp4', 'video/webm': 'webm',
};

// Media files are named by their content, so the same photo saved twice is
// stored once and the same photo always gets the same path.
export function mediaPath(sha256: string, mime: string): string {
  return `media/${sha256}.${MIME_EXT[mime.toLowerCase().split(';')[0].trim()] || 'bin'}`;
}

function safeName(key: string): string {
  return key.replace(/[^A-Za-z0-9._-]/g, '_').slice(0, 80) || 'key';
}

function pad(n: number, width: number): string {
  return String(n).padStart(width, '0');
}

// True when the string survives UTF-8 (no lone surrogates).
function isWellFormed(value: string): boolean {
  try { return fromUtf8(utf8(value)) === value; } catch { return false; }
}

// Split a settings blob into its non-secret part and its secret fields.
// Returns null when the blob is not a JSON object: then nobody can say which
// part is a key, and the whole value is treated as secret.
export function splitStateSecrets(
  raw: string,
  isSecretField: (name: string) => boolean,
): { value: string; removed: string[]; fieldOrder: string[]; secrets: Record<string, unknown> } | null {
  let parsed: unknown;
  try { parsed = JSON.parse(raw); } catch { return null; }
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return null;
  const obj = parsed as Record<string, unknown>;
  const fieldOrder = Object.keys(obj);
  const secrets: Record<string, unknown> = {};
  const rest: Record<string, unknown> = {};
  for (const k of fieldOrder) {
    // An empty key field is not a secret; keeping it keeps the blob identical.
    if (isSecretField(k) && obj[k] !== '' && obj[k] !== null && obj[k] !== undefined) secrets[k] = obj[k];
    else rest[k] = obj[k];
  }
  const removed = Object.keys(secrets);
  return { value: removed.length ? JSON.stringify(rest) : raw, removed, fieldOrder, secrets };
}

export function backupFileName(now: Date): string {
  const p = (n: number) => pad(n, 2);
  return `iro-studio-${now.getFullYear()}${p(now.getMonth() + 1)}${p(now.getDate())}-${p(now.getHours())}${p(now.getMinutes())}${BACKUP_EXTENSION}`;
}

export async function exportStudioBackup(
  storage: StudioStorage,
  schema: StudioSchema,
  opts: ExportOptions = {},
): Promise<ExportResult> {
  const now = opts.now || new Date();
  const includeSecrets = opts.includeSecrets === true;
  const parts: ZipPart[] = [];
  const used = new Set<string>();
  let totalBytes = 0;

  // Hash one item (read on its own, then released) and queue it for the ZIP.
  // A Blob is queued as the Blob itself, not as the bytes just read.
  async function add(path: string, data: Uint8Array | Blob): Promise<ManifestItem> {
    const bytes = data instanceof Uint8Array ? data : await blobBytes(data);
    const item = { path, bytes: bytes.length, sha256: await sha256Hex(bytes) };
    if (used.has(path)) throw new BackupError('corrupt', `Internal error: two items want the path ${path}.`);
    used.add(path);
    parts.push({ name: path, data, size: bytes.length, crc32: crc32(bytes) });
    totalBytes += bytes.length;
    return item;
  }

  const secrets: SecretsFile = { warning: SECRETS_WARNING, local_storage: {}, state_fields: {} };
  const excludedKeys: string[] = [];
  const excludedFields: string[] = [];
  let secretCount = 0;

  // ---- localStorage ----
  const localStorageItems: ManifestLocalStorageItem[] = [];
  const keys = storage.lsKeys().filter((k) => schema.includeKey(k)).sort();
  let n = 0;
  for (const key of keys) {
    const raw = storage.lsGet(key);
    if (raw === null) continue;
    let value = raw;
    let removed: string[] | undefined;
    let fieldOrder: string[] | undefined;
    const state = schema.stateKeys[key];
    const split = state ? splitStateSecrets(raw, state.isSecretField) : null;
    if (schema.isSecretKey(key) || (state && !split)) {
      excludedKeys.push(key);
      if (includeSecrets && raw !== '') { secrets.local_storage[key] = raw; secretCount++; }
      continue;
    }
    if (split) {
      value = split.value;
      if (split.removed.length) {
        removed = split.removed;
        fieldOrder = split.fieldOrder;
        for (const f of split.removed) excludedFields.push(`${key}.${f}`);
        if (includeSecrets) { secrets.state_fields[key] = split.secrets; secretCount += split.removed.length; }
      }
    }
    n++;
    const wellFormed = isWellFormed(value);
    const item = await add(
      `local-storage/${pad(n, 4)}-${safeName(key)}.${wellFormed ? 'txt' : 'json'}`,
      utf8(wellFormed ? value : JSON.stringify(value)),
    );
    localStorageItems.push({
      ...item, key, encoding: wellFormed ? 'utf8' : 'json-string',
      ...(removed ? { secret_fields_removed: removed, field_order: fieldOrder } : {}),
    });
  }

  // ---- IndexedDB ----
  const media = new Map<string, ManifestMedia>();
  const sink = (referenced: Set<string>) => async (blob: Blob): Promise<string> => {
    const bytes = await blobBytes(blob);
    const sha = await sha256Hex(bytes);
    const path = mediaPath(sha, blob.type);
    referenced.add(path);
    if (!media.has(path)) {
      used.add(path);
      parts.push({ name: path, data: blob, size: bytes.length, crc32: crc32(bytes) });
      totalBytes += bytes.length;
      media.set(path, { path, bytes: bytes.length, sha256: sha, mime: blob.type });
    }
    return path;
  };

  // Count first so progress has a total.
  const plan: { dbIndex: number; store: string; keys: string[] }[] = [];
  let totalRecords = 0;
  for (let d = 0; d < schema.databases.length; d++) {
    for (const store of schema.databases[d].stores) {
      const storeKeys = (await storage.idbKeys(schema.databases[d], store.name)).slice().sort();
      plan.push({ dbIndex: d, store: store.name, keys: storeKeys });
      totalRecords += storeKeys.length;
    }
  }

  const databases: ManifestDatabase[] = schema.databases.map((db) => ({
    database: db.name, version: db.version,
    stores: db.stores.map((s) => ({ name: s.name, key_path: s.keyPath, records: [] })),
  }));
  const recordCounts: Record<string, number> = {};
  let done = 0;
  for (const step of plan) {
    const db = schema.databases[step.dbIndex];
    const outStore = databases[step.dbIndex].stores.find((s) => s.name === step.store)!;
    let i = 0;
    for (const key of step.keys) {
      const value = await storage.idbGet(db, step.store, key);
      done++;
      if (value === undefined) continue; // deleted while we were reading
      const referenced = new Set<string>();
      const encoded = await encodeValue(value, sink(referenced), `${db.name}/${step.store}/${key}`);
      i++;
      const item = await add(`indexeddb/${safeName(db.name)}/${safeName(step.store)}/${pad(i, 6)}.json`, utf8(JSON.stringify(encoded)));
      outStore.records.push({ ...item, key, media: Array.from(referenced).sort() });
      opts.onProgress?.(done, totalRecords, outStore.name);
    }
    recordCounts[`${db.name}/${step.store}`] = outStore.records.length;
  }

  // ---- secrets (opt-in only) ----
  let secretsItem: BackupManifest['secrets'] = null;
  if (includeSecrets && secretCount > 0) {
    const item = await add(SECRETS_PATH, utf8(JSON.stringify(secrets, null, 2)));
    secretsItem = { ...item, count: secretCount };
  }

  const manifest: BackupManifest = {
    format: BACKUP_FORMAT,
    created_at: now.toISOString(),
    origin: opts.origin ?? null,
    app: { name: schema.appName, version: opts.app?.version ?? null, commit: opts.app?.commit ?? null },
    includes_secrets: secretsItem !== null,
    counts: {
      local_storage: localStorageItems.length,
      records: recordCounts,
      media: media.size,
      secrets: secretsItem ? secretCount : 0,
      entries: parts.length,
      bytes: totalBytes,
    },
    local_storage: localStorageItems,
    indexeddb: databases,
    media: Array.from(media.values()).sort((a, b) => (a.path < b.path ? -1 : 1)),
    secrets: secretsItem,
    excluded: { local_storage_secret_keys: excludedKeys, state_secret_fields: excludedFields },
  };
  const manifestBytes = utf8(JSON.stringify(manifest, null, 2));
  const manifestSha = await sha256Hex(manifestBytes);
  const all: ZipPart[] = [
    { name: MANIFEST_PATH, data: manifestBytes, size: manifestBytes.length, crc32: crc32(manifestBytes) },
    ...parts,
  ];
  // The ZIP comment carries the format name and the manifest's checksum, so a
  // reader can tell version and integrity before it trusts the manifest.
  const blob = buildZip(all, `${BACKUP_FORMAT} manifest-sha256=${manifestSha}`, now, BACKUP_MIME);
  return { blob, manifest, fileName: backupFileName(now) };
}
