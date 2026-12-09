// The older "Export backup" file, read by "Restore…".
//
// That button (backup.ts) writes one JSON file: the settings without the API
// keys, the post history with its thumbnails, the drafts, the saved hashtag
// sets and the favourite formats. It never held library photos or library
// sets, nor the other small settings (brand brain, theme, trends CSV, text
// placed on slides).
//
// convertLegacyBackup() lays such a file out the way the Studio lays out a
// browser, in memory, and exports that as a Studio backup. Restore then treats
// it like any other backup: every item is checked, compared with what is
// already here, shown in the summary, and merged. Nothing is written by this
// file.

import { BackupError, DEFAULT_LIMITS, blobBytes } from './format';
import { exportStudioBackup } from './exportBackup';
import { openStudioBackup, type LoadedBackup, type Progress } from './importBackup';
import { MemoryStudioStorage } from './storage';
import { STATE_KEY, type StudioSchema } from './studioSchema';

export const LEGACY_APP_NAME = 'iro-slideshow-generator';

export type LegacyInfo = {
  // When the older file was made (its own exportedAt), if it says.
  exportedAt: number | null;
  settings: boolean;
  drafts: number;
  posts: number;
  hashtagSets: number;
  favFormats: number;
  // Slide backgrounds in the file that point at a library photo. The photos
  // are not in the file, so those slides come back without their picture
  // unless the photo is already in this browser.
  libraryPhotoRefs: number;
  // Items left out because they were not usable (no id, wrong shape).
  skipped: number;
};

// The first bytes of a file: is it the older JSON backup?
export function looksLikeLegacyBackup(head: string): boolean {
  return /^\s*\{/.test(head) && head.includes(LEGACY_APP_NAME);
}

function isObj(v: unknown): v is Record<string, unknown> {
  return !!v && typeof v === 'object' && !Array.isArray(v);
}

// "data:image/jpeg;base64,...." -> Blob. Anything else -> null, as the older
// importer did (a bad thumbnail must not lose the post).
export function dataUrlToBlobOrNull(dataUrl: unknown): Blob | null {
  if (typeof dataUrl !== 'string') return null;
  const m = /^data:([^;,]*)(?:;[^;,]+)*;base64,([A-Za-z0-9+/=\s]*)$/.exec(dataUrl);
  if (!m) return null;
  try {
    const bin = atob(m[2].replace(/\s+/g, ''));
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return new Blob([bytes], { type: m[1].toLowerCase() });
  } catch {
    return null;
  }
}

function countLibraryRefs(slideBgs: unknown): number {
  if (!isObj(slideBgs)) return 0;
  let n = 0;
  for (const bg of Object.values(slideBgs)) if (isObj(bg) && bg.type === 'media' && typeof bg.mediaId === 'string') n++;
  return n;
}

export type LegacyConversion = { blob: Blob; info: LegacyInfo };

export async function convertLegacyBackup(text: string, schema: StudioSchema): Promise<LegacyConversion> {
  let parsed: unknown;
  try { parsed = JSON.parse(text); } catch {
    throw new BackupError('not_a_backup', 'This file is not valid JSON, so it is not an "Export backup" file. Nothing was changed.');
  }
  if (!isObj(parsed) || parsed.app !== LEGACY_APP_NAME) {
    throw new BackupError('not_a_backup', 'This is not a Studio backup file. Nothing was changed.');
  }
  const [draftsDb, mediaDb] = schema.databases;
  if (!draftsDb || !mediaDb) throw new BackupError('unavailable', 'This Studio does not know where drafts and posts are kept. Nothing was changed.');

  const mem = new MemoryStudioStorage();
  const info: LegacyInfo = {
    exportedAt: typeof parsed.exportedAt === 'number' && Number.isFinite(parsed.exportedAt) ? parsed.exportedAt : null,
    settings: false, drafts: 0, posts: 0, hashtagSets: 0, favFormats: 0, libraryPhotoRefs: 0, skipped: 0,
  };

  if (isObj(parsed.settings)) {
    // The older export already leaves the API keys out. A hand-edited file
    // that carries one loses it in the export below (secrets are not included).
    mem.ls.set(STATE_KEY, JSON.stringify(parsed.settings));
    info.settings = true;
    info.libraryPhotoRefs += countLibraryRefs(parsed.settings.slideBgs);
  }

  const local = isObj(parsed.local) ? parsed.local : {};
  if (Array.isArray(local.hashtagSets) && local.hashtagSets.length) {
    const sets = local.hashtagSets.filter((s) => isObj(s) && typeof s.id === 'string');
    info.skipped += local.hashtagSets.length - sets.length;
    if (sets.length) mem.ls.set('kiro_hashtag_sets', JSON.stringify(sets));
    info.hashtagSets = sets.length;
  }
  if (Array.isArray(local.favFormats) && local.favFormats.length) {
    const favs = Array.from(new Set(local.favFormats.filter((f) => typeof f === 'string')));
    info.skipped += local.favFormats.length - favs.length;
    if (favs.length) mem.ls.set('kiro_fav_formats', JSON.stringify(favs));
    info.favFormats = favs.length;
  }

  const drafts: unknown[] = [];
  const seenDrafts = new Set<string>();
  for (const d of Array.isArray(local.drafts) ? local.drafts : []) {
    if (!isObj(d) || typeof d.id !== 'string' || !d.id || seenDrafts.has(d.id)) { info.skipped++; continue; }
    seenDrafts.add(d.id);
    drafts.push(d);
    if (isObj(d.state)) info.libraryPhotoRefs += countLibraryRefs(d.state.slideBgs);
  }
  if (drafts.length) await mem.idbPutMany(draftsDb, 'drafts', drafts);
  info.drafts = drafts.length;

  const posts: unknown[] = [];
  const seenPosts = new Set<string>();
  for (const p of Array.isArray(parsed.posts) ? parsed.posts : []) {
    if (!isObj(p) || typeof p.id !== 'string' || !p.id || seenPosts.has(p.id)) { info.skipped++; continue; }
    seenPosts.add(p.id);
    const { thumbnailDataUrl, ...rest } = p;
    posts.push({ ...rest, thumbnailBlob: dataUrlToBlobOrNull(thumbnailDataUrl) });
  }
  if (posts.length) await mem.idbPutMany(mediaDb, 'posts', posts);
  info.posts = posts.length;

  const out = await exportStudioBackup(mem, schema, {
    includeSecrets: false,
    origin: null,
    app: { version: 'older Export backup file', commit: null },
    now: info.exportedAt ? new Date(info.exportedAt) : new Date(),
  });
  return { blob: out.blob, info };
}

export type OpenedBackup = { loaded: LoadedBackup; legacy: LegacyInfo | null };

// Open either kind of file for Restore: a Studio backup (.zip), or the older
// "Export backup" JSON, which is converted first.
export async function openBackupForRestore(
  file: Blob,
  schema: StudioSchema,
  opts: { onProgress?: Progress } = {},
): Promise<OpenedBackup> {
  const head = new TextDecoder('utf-8', { fatal: false }).decode(await blobBytes(file.slice(0, 256)));
  if (!looksLikeLegacyBackup(head)) return { loaded: await openStudioBackup(file, opts), legacy: null };
  if (file.size > DEFAULT_LIMITS.maxTextEntryBytes) {
    throw new BackupError('too_large', `This file is ${file.size} bytes, larger than an "Export backup" file can be. Nothing was changed.`);
  }
  const text = new TextDecoder('utf-8', { fatal: false }).decode(await blobBytes(file));
  const { blob, info } = await convertLegacyBackup(text, schema);
  return { loaded: await openStudioBackup(blob, opts), legacy: info };
}

// One plain sentence for the Restore summary.
export function legacyNote(info: LegacyInfo): string {
  const refs = info.libraryPhotoRefs > 0
    ? ` ${info.libraryPhotoRefs} slide background${info.libraryPhotoRefs === 1 ? '' : 's'} in it point${info.libraryPhotoRefs === 1 ? 's' : ''} at a library photo, so ${info.libraryPhotoRefs === 1 ? 'that slide comes' : 'those slides come'} back without ${info.libraryPhotoRefs === 1 ? 'its' : 'their'} picture unless the photo is already in this browser.`
    : '';
  const skipped = info.skipped > 0 ? ` ${info.skipped} unreadable item${info.skipped === 1 ? ' was' : 's were'} left out.` : '';
  return 'This file comes from the older "Export backup" button. It holds drafts, post history, the open deck and settings, hashtag sets and favourite formats. ' +
    'Library photos, library sets, the brand brain, the trends CSV and the theme were never part of that file.' + refs + skipped;
}
