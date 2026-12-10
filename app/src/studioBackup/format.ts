// Studio backup file: names, shapes and limits.
//
// A backup is one ZIP file (STORE method, no compression) holding
//   manifest.json                        what is inside, with a sha256 per item
//   local-storage/NNNN-<key>.txt         one file per saved localStorage key
//   indexeddb/<db>/<store>/NNNNNN.json   one file per IndexedDB record
//   media/<sha256>.<ext>                 every image (Blob) a record points at
//   secrets/saved-keys-and-passwords.json   only when the user opted in
//
// Everything in this folder is framework-free: no React, no Vite, no app
// imports besides the CRC helper in ../zip. The same code can run at another
// address (inside Growth OS) or in Node (the test suite does exactly that).

export const BACKUP_FAMILY = 'growth-os.studio-backup';
export const BACKUP_VERSION = 1;
export const BACKUP_FORMAT = `${BACKUP_FAMILY}/v${BACKUP_VERSION}`;

export const MANIFEST_PATH = 'manifest.json';
export const SECRETS_PATH = 'secrets/saved-keys-and-passwords.json';
export const BACKUP_MIME = 'application/zip';
export const BACKUP_EXTENSION = '.studio-backup.zip';

export type BackupErrorCode =
  | 'not_a_backup'      // not a ZIP, or a ZIP that is not ours
  | 'legacy_backup'     // the older "Export backup" JSON file
  | 'truncated'         // the end of the file is missing
  | 'corrupt'           // structure or checksum does not hold
  | 'newer_version'     // made by a Studio that writes a format we do not know
  | 'too_large'         // over a size limit
  | 'unsupported_value' // a saved value the format cannot carry
  | 'no_space'          // the browser does not have room
  | 'write_failed'      // writing failed and was rolled back
  | 'unavailable';      // the browser lacks something we need (crypto, IndexedDB)

export class BackupError extends Error {
  code: BackupErrorCode;
  constructor(code: BackupErrorCode, message: string) {
    super(message);
    this.name = 'BackupError';
    this.code = code;
  }
}

// Size limits checked before anything is written. A plain ZIP cannot hold
// more than 4 GiB or 65,535 files; the others keep a broken or hostile file
// from exhausting memory.
export type BackupLimits = {
  maxFileBytes: number;        // the whole backup file
  maxEntries: number;          // files inside it
  maxManifestBytes: number;
  maxTextEntryBytes: number;   // one localStorage value or one record's JSON
  maxLocalStorageBytes: number; // all localStorage values together (UTF-8)
};

export const DEFAULT_LIMITS: BackupLimits = {
  maxFileBytes: 0xffffffff - 1,
  maxEntries: 0xffff - 1,
  maxManifestBytes: 64 * 1024 * 1024,
  maxTextEntryBytes: 256 * 1024 * 1024,
  // Browsers give localStorage about 5 million characters per address. A
  // backup that claims more than this could never have come from one.
  maxLocalStorageBytes: 32 * 1024 * 1024,
};

export type ManifestItem = { path: string; bytes: number; sha256: string };

export type ManifestLocalStorageItem = ManifestItem & {
  key: string;
  // 'utf8': the file is the value. 'json-string': the file is JSON.stringify
  // of the value (used only when the value is not well-formed Unicode).
  encoding: 'utf8' | 'json-string';
  // For the settings blob: names of the fields moved to the secrets section
  // (or left out), and the original field order so they can be put back.
  secret_fields_removed?: string[];
  field_order?: string[];
};

export type ManifestRecord = ManifestItem & { key: string; media: string[] };

export type ManifestStore = { name: string; key_path: string; records: ManifestRecord[] };

export type ManifestDatabase = { database: string; version: number; stores: ManifestStore[] };

export type ManifestMedia = ManifestItem & { mime: string };

export type BackupManifest = {
  format: string;
  created_at: string;
  origin: string | null;
  app: { name: string; version: string | null; commit: string | null };
  includes_secrets: boolean;
  counts: {
    local_storage: number;
    records: Record<string, number>; // "<database>/<store>" -> records
    media: number;
    secrets: number;
    entries: number; // files in the ZIP besides the manifest
    bytes: number;   // their total size
  };
  local_storage: ManifestLocalStorageItem[];
  indexeddb: ManifestDatabase[];
  media: ManifestMedia[];
  secrets: (ManifestItem & { count: number }) | null;
  // Keys this Studio keeps but left out on purpose (names only, never values).
  excluded: { local_storage_secret_keys: string[]; state_secret_fields: string[] };
};

// What sits in secrets/saved-keys-and-passwords.json.
export type SecretsFile = {
  warning: string;
  local_storage: Record<string, string>;
  state_fields: Record<string, Record<string, unknown>>; // localStorage key -> field -> value
};

export const SECRETS_WARNING =
  'This file holds saved API keys, the panel password and the TikTok login in readable form. ' +
  'Anyone who has it can use them. Keep the backup private and delete it once it is restored.';

const HEX = '0123456789abcdef';

export function toHex(bytes: Uint8Array): string {
  let out = '';
  for (let i = 0; i < bytes.length; i++) out += HEX[bytes[i] >> 4] + HEX[bytes[i] & 15];
  return out;
}

// sha256 through Web Crypto (browsers on https or localhost, and Node 20+).
export async function sha256Hex(bytes: Uint8Array): Promise<string> {
  const subtle = (globalThis as { crypto?: Crypto }).crypto?.subtle;
  if (!subtle) {
    throw new BackupError('unavailable', 'This browser cannot compute checksums here (it needs https or localhost).');
  }
  // Copy into a plain ArrayBuffer view: digest() does not take a view over a
  // SharedArrayBuffer, and the DOM types say so.
  const view = new Uint8Array(bytes.byteLength);
  view.set(bytes);
  return toHex(new Uint8Array(await subtle.digest('SHA-256', view)));
}

export async function blobBytes(blob: Blob): Promise<Uint8Array> {
  return new Uint8Array(await blob.arrayBuffer());
}

const encoder = new TextEncoder();
export function utf8(text: string): Uint8Array {
  return encoder.encode(text);
}

// Strict UTF-8 decode: a damaged text entry is an error, not a "?".
export function fromUtf8(bytes: Uint8Array): string {
  return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
}
