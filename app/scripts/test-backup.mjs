// Regression suite for the Studio backup (src/studioBackup): export, import,
// merge / replace, refusal of bad files and rollback when storage fills up.
// Same tiny ok()/eq() harness and esbuild bundling as test.mjs. Everything
// runs in memory against MemoryStudioStorage; no browser, no network, no
// file is written outside the temp folder esbuild's output goes to.
//
// The fixtures follow the real shapes in the code: the settings blob App.tsx
// writes, Draft (drafts.ts), MediaItem / MediaSet (mediaBank.ts), Post
// (posts.ts), the engine's overlays, and decks from presets.ts.
//
// Run: node scripts/test-backup.mjs   (exit 1 on any failure)

import { writeFileSync, mkdtempSync, readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import esbuild from 'esbuild';

const dir = mkdtempSync(join(tmpdir(), 'iro-backup-test-'));
const rawStub = {
  name: 'raw-stub',
  setup(build) {
    build.onResolve({ filter: /\?raw$/ }, (a) => ({ path: a.path, namespace: 'raw-stub' }));
    build.onLoad({ filter: /.*/, namespace: 'raw-stub' }, () => ({ contents: 'export default ""', loader: 'js' }));
  },
};
async function load(rel) {
  const out = await esbuild.build({
    entryPoints: [new URL(`../src/${rel}`, import.meta.url).pathname],
    bundle: true, platform: 'node', format: 'esm', write: false, plugins: [rawStub],
  });
  const file = join(dir, rel.replace(/[\/.]/g, '_') + '.mjs');
  writeFileSync(file, out.outputFiles[0].text);
  return import(pathToFileURL(file).href);
}
const src = (rel) => readFileSync(new URL(`../src/${rel}`, import.meta.url), 'utf8');

let pass = 0, fail = 0;
const ok = (n, c) => { if (c) pass++; else { fail++; console.log(`✗ ${n}`); } };
const eq = (n, a, b) => ok(n + ` (got ${JSON.stringify(a)})`, JSON.stringify(a) === JSON.stringify(b));
// Resolves to the thrown error's code, or 'no error'.
const codeOf = async (fn) => { try { await fn(); return 'no error'; } catch (e) { return e && e.code ? e.code : `threw ${e && e.name}: ${e && e.message}`; } };

const B = await load('studioBackup/index.ts');
const { PRESETS } = await load('presets.ts');
const {
  BACKUP_FORMAT, MemoryStudioStorage, studioSchema, STUDIO_DATABASES, STATE_KEY,
  exportStudioBackup, openStudioBackup, compareWithTarget, planRestore, restoreStudioBackup,
  buildZip, readZipIndex, zipEntryBytes, encodeValue, decodeValue, canonicalJson, splitStateSecrets,
  isSecretKeyName, isSecretFieldName, formatVersion, sha256Hex,
  openBackupForRestore, convertLegacyBackup, legacyNote, dataUrlToBlobOrNull,
} = B;

// ---------------------------------------------------------------- fixtures

// Made-up credentials, only ever compared inside this file.
const SECRETS = {
  anthropicKey: 'sk-ant-FAKE-0001-not-a-real-key-aaaaaaaaaaaaaaaa',
  openaiKey: 'sk-FAKE-0002-not-a-real-key-bbbbbbbbbbbbbbbbbbbb',
  pexelsKey: 'pexels-FAKE-0003-cccccccccccccccccccc',
  unsplashKey: 'unsplash-FAKE-0004-dddddddddddddddd',
  pixabayKey: 'pixabay-FAKE-0005-eeeeeeeeeeeeeeee',
  tiktok: 'act.FAKE-0006-tiktok-access-token-ffffffffffff',
  panel: 'panel-password-FAKE-0007-gggggggg',
};
const ALL_SECRETS = Object.values(SECRETS);

// Deterministic pseudo-random bytes that start like a real image file.
function imageBytes(size, seed, magic = [0xff, 0xd8, 0xff, 0xe0]) {
  const out = new Uint8Array(size);
  let x = (seed * 2654435761) >>> 0 || 1;
  for (let i = 0; i < size; i++) { x ^= x << 13; x >>>= 0; x ^= x >>> 17; x ^= x << 5; x >>>= 0; out[i] = x & 0xff; }
  out.set(magic.slice(0, Math.min(magic.length, size)));
  return out;
}
const PNG = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
const dataUrl = (bytes, mime = 'image/jpeg') => `data:${mime};base64,${Buffer.from(bytes).toString('base64')}`;

const DEFAULT_DESIGN = { aspect: '9:16', accent: '#00E5FF', bg: '#000000', watermark: '', watermarkPos: 'br' };
const DEFAULT_ATTR = { prompt_pack: false };
// What App.tsx writes on first load, before the user touches anything.
const STATE_DEFAULTS = {
  mascot: 'platinum', variant: 'base', platform: 'claude', jsonText: PRESETS.prompt_pack.defaultJson,
  slideBgs: {}, slideBgAdjust: {}, caption: '', preset: 'prompt_pack',
  pexelsKey: '', pixabayKey: '', unsplashKey: '', anthropicKey: '', claudeModel: 'model-default', openaiKey: '',
  design: DEFAULT_DESIGN, nativeTextOverlay: false, attribution: '', attrPresets: DEFAULT_ATTR,
};
const schema = studioSchema({ stateDefaults: STATE_DEFAULTS });
const [DRAFTS_DB, MEDIA_DB] = STUDIO_DATABASES;

// The settings blob in the field order App.tsx writes it.
function stateBlob({ withSecrets = true, over = {} } = {}) {
  return {
    mascot: 'gold', variant: 'waving', platform: 'chatgpt',
    jsonText: PRESETS.hot_take.defaultJson,
    slideBgs: { hook: { type: 'media', mediaId: 'media-0002' }, 'item:0': { type: 'url', url: 'https://images.unsplash.com/photo-1?w=1080' } },
    slideBgAdjust: { hook: { pos: '50% 30%', zoom: 1.2, darken: 0.4 } },
    caption: 'the model was never your bottleneck 👇\n\n#ai #claude #chatgpt',
    preset: 'hot_take',
    pexelsKey: withSecrets ? SECRETS.pexelsKey : '',
    pixabayKey: withSecrets ? SECRETS.pixabayKey : '',
    unsplashKey: withSecrets ? SECRETS.unsplashKey : '',
    anthropicKey: withSecrets ? SECRETS.anthropicKey : '',
    claudeModel: 'model-chosen',
    openaiKey: withSecrets ? SECRETS.openaiKey : '',
    design: { aspect: '4:5', accent: '#FF7A1A', bg: '#0A0E1A', watermark: dataUrl(imageBytes(9000, 71, PNG), 'image/png'), watermarkPos: 'tl' },
    nativeTextOverlay: true,
    attribution: '@tryiro',
    attrPresets: { prompt_pack: true, hot_take: false },
    ...over,
  };
}

function draft(i, presetKey, extra = {}) {
  return {
    id: `d0000000-0000-4000-8000-00000000000${i}`,
    name: `Draft ${i} · ${PRESETS[presetKey].label}`,
    savedAt: 1765000000000 + i * 3600_000,
    state: {
      jsonText: PRESETS[presetKey].defaultJson,
      caption: PRESETS[presetKey].defaultCaption,
      preset: presetKey,
      slideBgs: { hook: { type: 'media', mediaId: 'media-0001' }, cta: { type: 'url', url: 'https://example.com/bg.jpg' } },
      slideBgAdjust: { hook: { pos: '40% 60%', zoom: 1.35 } },
      attribution: '@tryiro',
      attrPresets: { [presetKey]: true },
      audioNote: i % 2 ? 'trending: sped-up piano' : '',
      ...(extra.state || {}),
    },
    ...(extra.top || {}),
  };
}

function buildSource({ withSecrets = true } = {}) {
  const s = new MemoryStudioStorage();
  // ---- localStorage, as the app and the engine write it ----
  s.ls.set(STATE_KEY, JSON.stringify(stateBlob({ withSecrets })));
  s.ls.set('kiro_pref_theme', 'light');
  s.ls.set('kiro_pref_safeZone', '1');
  s.ls.set('kiro_pref_captionTone', 'Funny');
  s.ls.set('kiro_pref_videoPace', '3.5');
  s.ls.set('kiro_pref_remixTarget', 'countdown');
  s.ls.set('kiro_pref_batchSmart', '1');
  s.ls.set('kiro_pref_audioNote', 'original sound - tryiro');
  s.ls.set('kiro_pref_scheduleHour', '9');
  s.ls.set('kiro_pref_ideaNiche', 'AI for small business owners');
  s.ls.set('kiro_swipe_hint', '1');
  s.ls.set('kiro_fav_formats', JSON.stringify(['prompt_pack', 'hot_take', 'skill_list']));
  s.ls.set('kiro_hashtag_sets', JSON.stringify([
    { id: 'h1765000000000ab12', name: 'AI core', tags: ['ai', 'aitools', 'claude', 'chatgpt'] },
    { id: 'h1765000001000cd34', name: 'Study', tags: ['studytok', 'learnai'] },
  ]));
  s.ls.set('kiro_brand_brain', JSON.stringify({ niche: 'AI skills', audience: 'students', voice: 'direct, lowercase', product: 'Iro AI', notes: 'no em dashes' }));
  s.ls.set('kiro_trends_csv', 'Date,Video Views,Profile Views,Likes,Comments,Shares\n' + Array.from({ length: 120 }, (_, i) => `2026-0${1 + (i % 9)}-${String(1 + (i % 28)).padStart(2, '0')},${1000 + i * 37},${40 + i},${90 + i * 3},${i % 11},${i % 7}`).join('\n'));
  s.ls.set('iro_onboarded_v1', '1');
  s.ls.set('kiro_text_overlays', JSON.stringify({
    0: [{ id: 't1765000000000aaaa', text: 'wait for slide 3 😳', xPct: 50, yPct: 18, fontSize: 96, color: '#ffffff', font: "'Inter', sans-serif", weight: 800, align: 'center', stroke: { on: true, color: '#000000' }, bg: { on: false, color: '#000000' }, rotation: -4 }],
    2: [{ id: 't1765000000001bbbb', type: 'image', src: dataUrl(imageBytes(150_000, 91)), xPct: 30, yPct: 60, widthPct: 46, rotation: 3 }],
  }));
  s.ls.set('kiro_slides_json', PRESETS.checklist.defaultJson);
  if (withSecrets) {
    s.ls.set('kiro_tiktok_token', SECRETS.tiktok);
    s.ls.set('kiro_fastlane_panel_token', SECRETS.panel);
  }
  // Keys that belong to other things at the same address: never exported.
  s.ls.set('other_tool_setting', 'not ours');
  s.ls.set('growthos_session', 'not ours either');

  // ---- drafts (kiro_drafts_db / drafts) ----
  const thumb = dataUrl(imageBytes(11_000, 5));
  const drafts = [
    draft(1, 'prompt_pack', { top: { thumb } }),
    draft(2, 'hot_take', { top: { thumb, scheduledFor: 1765500000000 } }),
    draft(3, 'skill_list', { top: { thumb, posted: true } }),
    // saveDraft() writes `thumb: undefined` when no cover was captured.
    draft(4, 'app_stack', { top: { thumb: undefined } }),
    // A draft with on-slide overlays: a pasted photo travels as a data URL.
    draft(5, 'pain_story', { top: { thumb }, state: { overlays: { 1: [{ id: 't1', type: 'image', src: dataUrl(imageBytes(420_000, 33)), xPct: 50, yPct: 40, widthPct: 60, rotation: 0 }], 0: [{ id: 't2', text: 'pov: it finally clicks', xPct: 50, yPct: 14, fontSize: 88, color: '#ffd60a' }] } } }),
    draft(6, 'tier_list', { top: { thumb } }),
  ];
  for (const d of drafts) s.idb.set('kiro_drafts_db/drafts', (s.idb.get('kiro_drafts_db/drafts') || new Map()).set(d.id, d));

  // ---- library (kiro_media_bank / items + sets) ----
  const sets = [
    { id: 'set-0001', name: 'Dark academia', createdAt: 1764000000000 },
    { id: 'set-0002', name: 'Desk shots', createdAt: 1764000500000 },
  ];
  const items = [
    // An upload is stored as the File the user picked.
    { id: 'media-0001', blob: new File([imageBytes(12_345, 1)], 'IMG_0412.jpeg', { type: 'image/jpeg', lastModified: 1763900000000 }), mimeType: 'image/jpeg', name: 'IMG_0412.jpeg', addedAt: 1764100000000, setIds: ['set-0002'], source: { provider: 'upload' } },
    { id: 'media-0002', blob: new Blob([imageBytes(183_000, 2)], { type: 'image/jpeg' }), mimeType: 'image/jpeg', name: 'unsplash-desk.jpg', addedAt: 1764100100000, setIds: ['set-0001', 'set-0002'], source: { provider: 'unsplash', photographer: 'Ada Example', photographerUrl: 'https://unsplash.com/@ada', photoUrl: 'https://unsplash.com/photos/abc' } },
    { id: 'media-0003', blob: new Blob([imageBytes(907_113, 3, PNG)], { type: 'image/png' }), mimeType: 'image/png', name: 'pexels-library.png', addedAt: 1764100200000, setIds: [], source: { provider: 'pexels', photographer: 'Bo Example', photoUrl: 'https://www.pexels.com/photo/1' } },
    // Multi-megabyte photos.
    { id: 'media-0004', blob: new Blob([imageBytes(3_400_017, 4)], { type: 'image/jpeg' }), mimeType: 'image/jpeg', name: 'openverse-city.jpg', addedAt: 1764100300000, setIds: ['set-0001'], source: { provider: 'openverse', photographer: 'Cy Example' } },
    { id: 'media-0005', blob: new File([imageBytes(6_700_001, 5, [0x52, 0x49, 0x46, 0x46])], 'camera roll 5.webp', { type: 'image/webp', lastModified: 1763800000000 }), mimeType: 'image/webp', name: 'camera roll 5.webp', addedAt: 1764100400000, setIds: [], source: { provider: 'upload' } },
    // Predates the `source` field; and the same bytes as media-0002 again.
    { id: 'media-0006', blob: new Blob([imageBytes(183_000, 2)], { type: 'image/jpeg' }), mimeType: 'image/jpeg', name: 'duplicate.jpg', addedAt: 1764100500000, setIds: [] },
  ];
  const put = (id, arr) => { const m = new Map(); for (const v of arr) m.set(v.id, v); s.idb.set(id, m); };
  put('kiro_media_bank/sets', sets);
  put('kiro_media_bank/items', items);

  // ---- post history (kiro_media_bank / posts) ----
  const stats = (v) => ({ views: v, likes: Math.round(v * 0.08), comments: Math.round(v * 0.004), shares: Math.round(v * 0.01), saves: Math.round(v * 0.03), photoViews: v * 4 });
  const posts = [
    { id: 'post-0001', postedAt: 1764200000000, caption: 'the model was never your bottleneck', tiktokUrl: 'https://www.tiktok.com/@tryiro/photo/1', jsonSnapshot: PRESETS.hot_take.defaultJson, mascot: 'gold-waving', platform: 'claude', thumbnailBlob: new Blob([imageBytes(48_000, 11, PNG)], { type: 'image/png' }), stats: stats(18400), preset: 'hot_take', sourceTikTokUrl: undefined, cloneAnalysis: null, niche: undefined, origin: 'manual', prediction: { score: 71, confidence: 'medium', rationale: 'strong hook, proven format', strengths: ['hook'], risks: ['long slide 3'], suggestions: ['trim slide 3'], predictedAt: 1764199000000, source: 'api', model: 'model-chosen' }, selfAnalysis: null },
    { id: 'post-0002', postedAt: 1764300000000, caption: '7 prompts', tiktokUrl: '', jsonSnapshot: PRESETS.prompt_pack.defaultJson, mascot: 'platinum', platform: 'claude', thumbnailBlob: null, stats: stats(0), preset: 'prompt_pack', sourceTikTokUrl: 'https://www.tiktok.com/@someone/photo/9', cloneAnalysis: { structuralFingerprint: 'hook → 7 prompts → cta', hookStyle: 'stat', density: 'medium', ctaShape: 'search', niche: 'ai', voiceTone: 'direct' }, niche: 'ai', origin: 'clone', prediction: null, selfAnalysis: null },
    { id: 'post-0003', postedAt: 1764400000000, caption: 'my own post', tiktokUrl: 'https://www.tiktok.com/@tryiro/photo/3', jsonSnapshot: '', mascot: 'platinum', platform: 'claude', thumbnailBlob: new Blob([imageBytes(51_200, 13)], { type: 'image/jpeg' }), stats: stats(92000), origin: 'self', selfAnalysis: { slideTexts: ['10/10 skills', 'prompting'], hookText: '10/10 skills you can learn', hookStyle: 'list', niche: 'ai', voiceTone: 'hype', contentSummary: 'a ranked list', analyzedAt: 1764400100000, source: 'api' } },
    // An older post from before photoViews / origin existed.
    { id: 'post-0004', postedAt: 1763000000000, caption: 'old one', tiktokUrl: '', jsonSnapshot: PRESETS.checklist.defaultJson, mascot: 'bronze', platform: 'chatgpt', thumbnailBlob: null, stats: { views: 300, likes: 12, comments: 0, shares: 1, saves: 2 } },
  ];
  put('kiro_media_bank/posts', posts);
  return s;
}

// A stable description of everything in a storage: text as-is, images by
// content hash + type (+ name and date for Files), `undefined` kept visible.
const nodeSha = (bytes) => createHash('sha256').update(bytes).digest('hex');
async function describe(v) {
  if (v === undefined) return { $undefined: true };
  if (v === null || typeof v !== 'object') return v;
  if (v instanceof Blob) {
    const bytes = new Uint8Array(await v.arrayBuffer());
    return { $blob: nodeSha(bytes), size: bytes.length, type: v.type, ...(v instanceof File ? { $file: v.name, lastModified: v.lastModified } : {}) };
  }
  if (Array.isArray(v)) return Promise.all(v.map(describe));
  const out = {};
  for (const k of Object.keys(v)) out[k] = await describe(v[k]);
  return out;
}
async function snapshot(storage, { onlyStudio = false } = {}) {
  const ls = Array.from(storage.ls.entries()).filter(([k]) => !onlyStudio || schema.includeKey(k)).sort((a, b) => (a[0] < b[0] ? -1 : 1));
  const idb = {};
  for (const id of Array.from(storage.idb.keys()).sort()) {
    const recs = Array.from(storage.idb.get(id).entries()).sort((a, b) => (a[0] < b[0] ? -1 : 1));
    if (!recs.length) continue;
    idb[id] = [];
    for (const [, v] of recs) idb[id].push(await describe(v));
  }
  return JSON.stringify({ ls, idb });
}
// The source's non-secret state: tokens gone, key fields absent from the blob.
async function snapshotWithoutSecrets(storage) {
  const copy = new MemoryStudioStorage();
  for (const [k, v] of storage.ls) {
    if (!schema.includeKey(k) || k === 'kiro_tiktok_token' || k === 'kiro_fastlane_panel_token') continue;
    if (k === STATE_KEY) {
      const o = JSON.parse(v);
      for (const f of ['pexelsKey', 'pixabayKey', 'unsplashKey', 'anthropicKey', 'openaiKey']) if (o[f] !== '') delete o[f];
      copy.ls.set(k, JSON.stringify(o));
    } else copy.ls.set(k, v);
  }
  copy.idb = storage.idb;
  return snapshot(copy);
}
const bytesOf = async (blob) => new Uint8Array(await blob.arrayBuffer());
const includesBytes = (hay, needle) => Buffer.from(hay.buffer, hay.byteOffset, hay.byteLength).includes(Buffer.from(needle, 'utf8'));
const NOW = new Date('2026-12-09T06:30:00Z');
const exportOpts = { origin: 'https://kiro-slideshow-generator.vercel.app', app: { version: '0.0.1', commit: 'abc1234' }, now: NOW };

async function importInto(file, target, mode, extra = {}) {
  const loaded = await openStudioBackup(file, extra.open || {});
  return restoreStudioBackup(loaded, target, extra.schema || schema, { mode, ...extra });
}
// Rebuild a backup with a changed manifest (and optionally changed entries),
// re-signed so that only the change under test is wrong.
async function repack(file, mutate, { comment } = {}) {
  const index = await readZipIndex(file, 65534);
  const manifest = JSON.parse(Buffer.from(await zipEntryBytes(file, index.entries.get('manifest.json'))).toString('utf8'));
  const entries = new Map();
  for (const [name, e] of index.entries) if (name !== 'manifest.json') entries.set(name, await zipEntryBytes(file, e));
  await mutate(manifest, entries);
  const mBytes = new TextEncoder().encode(JSON.stringify(manifest, null, 2));
  const { crc32 } = await load('zip.ts');
  const parts = [{ name: 'manifest.json', data: mBytes, size: mBytes.length, crc32: crc32(mBytes) }];
  for (const [name, data] of entries) parts.push({ name, data, size: data.length, crc32: crc32(data) });
  return buildZip(parts, comment ?? `${manifest.format} manifest-sha256=${nodeSha(mBytes)}`, NOW, 'application/zip');
}

// --------------------------------------------------------------- the tests

// ---- ZIP container ----
{
  const { crc32 } = await load('zip.ts');
  const a = new TextEncoder().encode('hello'), b = imageBytes(70_000, 9);
  const zip = buildZip([
    { name: 'a.txt', data: a, size: a.length, crc32: crc32(a) },
    { name: 'media/b.jpg', data: new Blob([b], { type: 'image/jpeg' }), size: b.length, crc32: crc32(b) },
  ], 'note', NOW, 'application/zip');
  const idx = await readZipIndex(zip, 100);
  eq('zip lists both entries', Array.from(idx.entries.keys()), ['a.txt', 'media/b.jpg']);
  eq('zip comment round-trips', idx.comment, 'note');
  eq('zip entry bytes round-trip', nodeSha(await zipEntryBytes(zip, idx.entries.get('media/b.jpg'))), nodeSha(b));
  eq('zip entry CRC recorded', idx.entries.get('a.txt').crc32, crc32(a));
  eq('zip slice keeps the content type', (await B.zipEntryBlob(zip, idx.entries.get('media/b.jpg'), 'image/jpeg')).type, 'image/jpeg');
  eq('zip refuses more entries than allowed', await codeOf(() => readZipIndex(zip, 1)), 'too_large');
  eq('zip refuses a non-ZIP', await codeOf(() => readZipIndex(new Blob(['just some text, long enough to read']), 100)), 'not_a_backup');
  eq('zip refuses an empty file', await codeOf(() => readZipIndex(new Blob([]), 100)), 'not_a_backup');
  const whole = await bytesOf(zip);
  for (const cut of [whole.length - 1, whole.length - 22, whole.length - 60, 40]) {
    eq(`zip refuses a file cut at ${cut - whole.length}`, await codeOf(() => readZipIndex(new Blob([whole.subarray(0, cut)]), 100)), 'truncated');
  }
  eq('zip writer refuses >65,534 entries', await codeOf(async () => buildZip(Array.from({ length: 65535 }, (_, i) => ({ name: `f${i}`, data: a, size: 5, crc32: 0 })), '', NOW, 'application/zip')), 'too_large');
  eq('zip writer refuses an entry over 4 GB', await codeOf(async () => buildZip([{ name: 'big', data: a, size: 0xffffffff, crc32: 0 }], '', NOW, 'application/zip')), 'too_large');
}

// ---- value codec ----
{
  const sunk = [];
  const sink = async (blob) => { sunk.push(blob); return `media/${sunk.length}`; };
  const blobs = (p, type) => { const b = sunk[Number(p.split('/')[1]) - 1]; return b.slice(0, b.size, type); };
  const bin = new Map();
  const value = {
    id: 'x', n: 1.5, neg0: -0, nan: NaN, inf: -Infinity, big: 12345678901234567890n, u: undefined, nul: null,
    when: new Date(1764000000000), badDate: new Date(NaN),
    file: new File([imageBytes(300, 1)], 'a b.jpg', { type: 'image/jpeg', lastModified: 123456 }),
    blob: new Blob([imageBytes(200, 2)], { type: 'image/png' }),
    buf: imageBytes(64, 3).buffer, f32: new Float32Array([1.5, -2.25]),
    map: new Map([['k', { deep: [1, undefined, 'x'] }]]), set: new Set([1, 'two']),
    tagged: { $studio: 'blob', path: 'not/a/real/tag' },
    nested: [{ a: [] }, {}],
  };
  const enc = await encodeValue(value, sink);
  const text = JSON.stringify(enc);
  for (let i = 0; i < sunk.length; i++) bin.set(`media/${i + 1}`, await bytesOf(sunk[i]));
  const dec = decodeValue(JSON.parse(text), blobs, (p) => bin.get(p));
  eq('codec: plain values survive', [dec.id, dec.n, dec.nul, dec.nested], ['x', 1.5, null, [{ a: [] }, {}]]);
  ok('codec: -0, NaN, -Infinity, bigint survive', Object.is(dec.neg0, -0) && Number.isNaN(dec.nan) && dec.inf === -Infinity && dec.big === 12345678901234567890n);
  ok('codec: an undefined property stays a property', 'u' in dec && dec.u === undefined);
  ok('codec: dates survive (also an invalid one)', dec.when instanceof Date && dec.when.getTime() === 1764000000000 && Number.isNaN(dec.badDate.getTime()));
  ok('codec: a File stays a File with name, type and date', dec.file instanceof File && dec.file.name === 'a b.jpg' && dec.file.type === 'image/jpeg' && dec.file.lastModified === 123456);
  eq('codec: File bytes identical', nodeSha(await bytesOf(dec.file)), nodeSha(imageBytes(300, 1)));
  ok('codec: a Blob stays a Blob (not a File) with its type', dec.blob instanceof Blob && !(dec.blob instanceof File) && dec.blob.type === 'image/png');
  eq('codec: Blob bytes identical', nodeSha(await bytesOf(dec.blob)), nodeSha(imageBytes(200, 2)));
  ok('codec: ArrayBuffer + typed array survive', dec.buf instanceof ArrayBuffer && nodeSha(new Uint8Array(dec.buf)) === nodeSha(imageBytes(64, 3)) && dec.f32 instanceof Float32Array && dec.f32[1] === -2.25);
  ok('codec: Map and Set survive', dec.map instanceof Map && dec.map.get('k').deep.length === 3 && dec.map.get('k').deep[1] === undefined && dec.set instanceof Set && dec.set.has('two'));
  eq('codec: a saved object that looks like a tag is not mistaken for one', dec.tagged, { $studio: 'blob', path: 'not/a/real/tag' });
  ok('codec: images are referenced, never inlined', !text.includes('base64') && text.length < 2000);
  eq('codec: refuses a function', await codeOf(() => encodeValue({ f() {} }, sink)), 'unsupported_value');
  eq('codec: refuses a class instance', await codeOf(() => encodeValue({ r: /x/ }, sink)), 'unsupported_value');
  eq('codec: refuses an unknown tag', await codeOf(async () => decodeValue({ $studio: 'wormhole' }, blobs, () => new Uint8Array())), 'corrupt');
  ok('codec: canonical JSON ignores field order', canonicalJson({ a: 1, b: { d: 2, c: 3 } }) === canonicalJson({ b: { c: 3, d: 2 }, a: 1 }) && canonicalJson([1, 2]) !== canonicalJson([2, 1]));
}

// ---- what counts as a secret ----
{
  ok('secret keys: both tokens', isSecretKeyName('kiro_tiktok_token') && isSecretKeyName('kiro_fastlane_panel_token'));
  ok('secret keys: a future credential key is caught by its name', ['kiro_openai_api_key', 'kiro_postbridge_apikey', 'kiro_panel_password', 'kiro_client_secret', 'kiro_auth'].every(isSecretKeyName));
  const plain = [STATE_KEY, 'kiro_pref_theme', 'kiro_pref_audioNote', 'kiro_swipe_hint', 'kiro_fav_formats', 'kiro_hashtag_sets', 'kiro_brand_brain', 'kiro_trends_csv', 'iro_onboarded_v1', 'kiro_drafts', 'kiro_text_overlays', 'kiro_slides_json', 'kiro_growthos_ledger'];
  ok('secret keys: saved work is not mistaken for a secret', plain.every((k) => !isSecretKeyName(k)));
  ok('secret fields: the five API keys', ['anthropicKey', 'openaiKey', 'pexelsKey', 'unsplashKey', 'pixabayKey'].every(isSecretFieldName));
  ok('secret fields: a future key field is caught by its name', ['geminiKey', 'sumeApiKey', 'panelToken', 'clientSecret', 'password'].every(isSecretFieldName));
  ok('secret fields: no setting is mistaken for a secret', Object.keys(STATE_DEFAULTS).filter((k) => !/Key$/.test(k)).every((k) => !isSecretFieldName(k)));
  const raw = JSON.stringify(stateBlob());
  const split = splitStateSecrets(raw, isSecretFieldName);
  eq('split: removes exactly the filled-in key fields', split.removed.slice().sort(), ['anthropicKey', 'openaiKey', 'pexelsKey', 'pixabayKey', 'unsplashKey']);
  ok('split: no secret value left in the kept part', ALL_SECRETS.every((s) => !split.value.includes(s)));
  eq('split: records the original field order', split.fieldOrder, Object.keys(stateBlob()));
  const noKeys = JSON.stringify(stateBlob({ withSecrets: false }));
  ok('split: a blob with empty key fields is kept byte for byte', splitStateSecrets(noKeys, isSecretFieldName).value === noKeys && splitStateSecrets(noKeys, isSecretFieldName).removed.length === 0);
  eq('split: an unreadable blob cannot be split (treated as secret)', splitStateSecrets('{nope', isSecretFieldName), null);
  ok('schema: only the Studio\'s own keys are exported', schema.includeKey('kiro_pref_theme') && schema.includeKey('iro_onboarded_v1') && !schema.includeKey('other_tool_setting') && !schema.includeKey('growthos_session'));
}

// ---- the schema matches the app's own storage code ----
{
  const drafts = src('drafts.ts'), bank = src('mediaBank.ts'), posts = src('posts.ts'), app = src('App.tsx');
  const dbOf = (text) => [/DB_NAME = '([^']+)'/.exec(text)[1], Number(/DB_VERSION = (\d+)/.exec(text)[1])];
  eq('schema: drafts database name + version match drafts.ts', [DRAFTS_DB.name, DRAFTS_DB.version], dbOf(drafts));
  eq('schema: media database name + version match mediaBank.ts', [MEDIA_DB.name, MEDIA_DB.version], dbOf(bank));
  eq('schema: posts.ts opens the same database + version', dbOf(posts), dbOf(bank));
  eq('schema: drafts store name', DRAFTS_DB.stores.map((s) => s.name), [/const STORE = '([^']+)'/.exec(drafts)[1]]);
  eq('schema: media stores', MEDIA_DB.stores.map((s) => s.name), ['ITEMS_STORE', 'SETS_STORE', 'POSTS_STORE'].map((c) => new RegExp(`${c} = '([^']+)'`).exec(bank)[1]));
  ok('schema: every store is keyed by "id", as the app creates them', [...DRAFTS_DB.stores, ...MEDIA_DB.stores].every((s) => s.keyPath === 'id') && !/createObjectStore\([^)]*keyPath: '(?!id')/.test(drafts + bank + posts));
  eq('schema: drafts soft limit matches drafts.ts MAX', DRAFTS_DB.stores[0].softLimit, Number(/const MAX = (\d+)/.exec(drafts)[1]));
  eq('schema: settings key matches App.tsx STORAGE_KEY', STATE_KEY, /const STORAGE_KEY = '([^']+)'/.exec(app)[1]);
  eq('schema: panel password key matches fastlane.ts', B.PANEL_TOKEN_KEY, /PANEL_TOKEN_KEY = '([^']+)'/.exec(src('fastlane.ts'))[1]);
  // Every localStorage key literal in the app and the engine is one we carry.
  const engine = readFileSync(new URL('../../kiro_slideshow_engine_v3.html', import.meta.url), 'utf8');
  const literals = new Set();
  const files = ['App.tsx', 'Onboarding.tsx', 'Trends.tsx', 'brandBrain.ts', 'hashtagSets.ts', 'drafts.ts', 'fastlane.ts', 'growthos/ledger.ts'];
  for (const text of [engine, ...files.map(src)]) {
    for (const m of text.matchAll(/'((?:kiro|iro)_[a-z0-9_]+)'/gi)) literals.add(m[1]);
  }
  const notCarried = Array.from(literals).filter((k) => !/_db$|^kiro_media_bank$/.test(k) && !schema.includeKey(k));
  eq('schema: no storage key in the code falls outside the backup', notCarried, []);
  ok('schema: the scan saw the known keys', ['kiro_text_overlays', 'kiro_slides_json', 'kiro_tiktok_token', 'kiro_brand_brain', 'kiro_trends_csv', 'iro_onboarded_v1', 'kiro_pref_', 'kiro_growthos_ledger'].every((k) => literals.has(k)));
  ok('schema: no sessionStorage, Cache Storage, cookie or service worker in the app', !/sessionStorage|caches\.(open|match)|document\.cookie|serviceWorker/.test(files.map(src).join('\n') + engine));
}

// ---- export ----
const source = buildSource();
const sourceBefore = await snapshot(source);
const plain = await exportStudioBackup(source, schema, exportOpts);
const plainBytes = await bytesOf(plain.blob);
{
  const m = plain.manifest;
  eq('export: format name and version', m.format, 'growth-os.studio-backup/v1');
  eq('export: BACKUP_FORMAT constant', BACKUP_FORMAT, 'growth-os.studio-backup/v1');
  eq('export: created-at, origin, app version and commit', [m.created_at, m.origin, m.app], ['2026-12-09T06:30:00.000Z', 'https://kiro-slideshow-generator.vercel.app', { name: 'slideshow-studio', version: '0.0.1', commit: 'abc1234' }]);
  eq('export: file name', plain.fileName, `iro-studio-${NOW.getFullYear()}${String(NOW.getMonth() + 1).padStart(2, '0')}${String(NOW.getDate()).padStart(2, '0')}-${String(NOW.getHours()).padStart(2, '0')}${String(NOW.getMinutes()).padStart(2, '0')}.studio-backup.zip`);
  eq('export: reading does not change the source', await snapshot(source), sourceBefore);
  eq('export: counts per store', m.counts.records, { 'kiro_drafts_db/drafts': 6, 'kiro_media_bank/items': 6, 'kiro_media_bank/sets': 2, 'kiro_media_bank/posts': 4 });
  // 6 library blobs (2 identical -> 5 files) + 2 post thumbnails = 7 media files.
  eq('export: identical photos are stored once', m.counts.media, 7);
  eq('export: localStorage keys carried (no tokens, no foreign keys)', m.local_storage.map((i) => i.key), [
    'iro_onboarded_v1', 'kiro_brand_brain', 'kiro_fav_formats', 'kiro_hashtag_sets', 'kiro_pref_audioNote', 'kiro_pref_batchSmart', 'kiro_pref_captionTone',
    'kiro_pref_ideaNiche', 'kiro_pref_remixTarget', 'kiro_pref_safeZone', 'kiro_pref_scheduleHour', 'kiro_pref_theme', 'kiro_pref_videoPace',
    'kiro_slides_json', STATE_KEY, 'kiro_swipe_hint', 'kiro_text_overlays', 'kiro_trends_csv',
  ]);
  eq('export: secrets excluded by default', [m.includes_secrets, m.secrets, m.counts.secrets], [false, null, 0]);
  eq('export: names (not values) of what was left out', m.excluded, {
    local_storage_secret_keys: ['kiro_fastlane_panel_token', 'kiro_tiktok_token'],
    state_secret_fields: ['pexelsKey', 'pixabayKey', 'unsplashKey', 'anthropicKey', 'openaiKey'].map((f) => `${STATE_KEY}.${f}`),
  });
  // STORE = no compression, so a secret anywhere in the file would be visible.
  ok('export: no secret value anywhere in the file', ALL_SECRETS.every((s) => !includesBytes(plainBytes, s)));
  ok('export: foreign keys are not in the file', !includesBytes(plainBytes, 'not ours'));

  // Per-item checksums, recomputed here with node:crypto.
  const idx = await readZipIndex(plain.blob, 65534);
  const items = [...m.local_storage, ...m.media, ...m.indexeddb.flatMap((d) => d.stores.flatMap((s) => s.records))];
  let good = 0, sizeSum = 0;
  for (const it of items) {
    const bytes = await zipEntryBytes(plain.blob, idx.entries.get(it.path));
    if (nodeSha(bytes) === it.sha256 && bytes.length === it.bytes) good++;
    sizeSum += bytes.length;
  }
  eq('export: every item has a correct sha256 and size', good, items.length);
  eq('export: entry count and byte total', [m.counts.entries, m.counts.bytes], [items.length, sizeSum]);
  eq('export: ZIP holds the manifest plus exactly the listed items', idx.entries.size, items.length + 1);
  eq('export: ZIP comment names the format and the manifest checksum', idx.comment, `growth-os.studio-backup/v1 manifest-sha256=${nodeSha(await zipEntryBytes(plain.blob, idx.entries.get('manifest.json')))}`);
  const big = m.media.find((x) => x.bytes === 6_700_001);
  ok('export: the 6.7 MB photo is one media file with its type', !!big && big.mime === 'image/webp' && big.path.endsWith('.webp') && big.path === `media/${nodeSha(imageBytes(6_700_001, 5, [0x52, 0x49, 0x46, 0x46]))}.webp`);
  const itemRecs = m.indexeddb[1].stores[0].records;
  ok('export: a library record is small JSON pointing at its media file', itemRecs.every((r) => r.bytes < 1000 && r.media.length === 1));
  ok('export: media stay out of JSON (file is about the size of the media)', plainBytes.length < m.media.reduce((n, x) => n + x.bytes, 0) + 1_600_000);
  ok('export: sha256Hex agrees with node:crypto', (await sha256Hex(imageBytes(5000, 8))) === nodeSha(imageBytes(5000, 8)));
}

// ---- round trip into an empty profile ----
{
  const target = new MemoryStudioStorage();
  const r = await importInto(plain.blob, target, 'merge');
  eq('round trip: non-secret state is reproduced exactly', await snapshot(target), await snapshotWithoutSecrets(source));
  eq('round trip: everything was "add", nothing overwritten', [r.plan.totals.keep, r.plan.totals.overwrite, r.plan.totals.same], [0, 0, 0]);
  eq('round trip: records written', r.recordsWritten, 18);
  ok('round trip: no token arrived', !target.ls.has('kiro_tiktok_token') && !target.ls.has('kiro_fastlane_panel_token'));
  ok('round trip: no API key arrived', ALL_SECRETS.every((s) => !(target.ls.get(STATE_KEY) || '').includes(s)));
  const big = target.idb.get('kiro_media_bank/items').get('media-0005');
  ok('round trip: the 6.7 MB upload is a File again, byte for byte', big.blob instanceof File && big.blob.name === 'camera roll 5.webp' && big.blob.type === 'image/webp' && big.blob.lastModified === 1763800000000 && nodeSha(await bytesOf(big.blob)) === nodeSha(imageBytes(6_700_001, 5, [0x52, 0x49, 0x46, 0x46])));
  const d4 = target.idb.get('kiro_drafts_db/drafts').get('d0000000-0000-4000-8000-000000000004');
  ok('round trip: `thumb: undefined` is still a property', 'thumb' in d4 && d4.thumb === undefined);
  ok('round trip: a post without a thumbnail keeps null', target.idb.get('kiro_media_bank/posts').get('post-0002').thumbnailBlob === null);
  eq('round trip: the source is untouched', await snapshot(source), sourceBefore);

  // ---- import twice ----
  const once = await snapshot(target);
  const writes = [target.lsWrites, target.idbWrites];
  const again = await importInto(plain.blob, target, 'merge');
  eq('twice (merge): same state', await snapshot(target), once);
  eq('twice (merge): second run writes nothing', [target.lsWrites, target.idbWrites], writes);
  eq('twice (merge): second summary is all "already here"', [again.plan.totals.add, again.plan.totals.keep, again.plan.totals.overwrite], [0, 0, 0]);
  const third = await importInto(plain.blob, target, 'replace');
  eq('twice (replace): same state', await snapshot(target), once);
  eq('twice (replace): writes nothing', [target.lsWrites, target.idbWrites, third.plan.totals.overwrite], [...writes, 0]);

  // A second export of the restored profile carries the same items.
  const reexport = await exportStudioBackup(target, schema, exportOpts);
  const sig = (m) => JSON.stringify([m.local_storage.map((i) => [i.key, i.sha256]), m.media.map((i) => i.sha256), m.indexeddb.flatMap((d) => d.stores.flatMap((s) => s.records.map((x) => [x.key, x.sha256])))]);
  ok('re-export of a restored profile carries the same items, checksum for checksum', sig(reexport.manifest) === sig(plain.manifest) && reexport.manifest.counts.bytes === plain.manifest.counts.bytes);
  eq('re-export of a restored profile has nothing secret left to exclude', reexport.manifest.excluded, { local_storage_secret_keys: [], state_secret_fields: [] });
}

// ---- a freshly opened Studio (the app already wrote its defaults) ----
function freshProfile() {
  const t = new MemoryStudioStorage();
  t.ls.set(STATE_KEY, JSON.stringify(STATE_DEFAULTS));
  for (const [k, v] of Object.entries({ kiro_pref_theme: 'dark', kiro_pref_safeZone: '0', kiro_pref_captionTone: 'Auto', kiro_pref_videoPace: '2.5', kiro_pref_remixTarget: 'tier_list', kiro_pref_batchSmart: '0', kiro_pref_audioNote: '', kiro_pref_scheduleHour: '0' })) t.ls.set(k, v);
  t.ls.set('kiro_brand_brain', JSON.stringify({ niche: '', audience: '', voice: '', product: '', notes: '' }));
  t.ls.set('iro_onboarded_v1', '1');
  return t;
}
{
  const target = freshProfile();
  const loaded = await openStudioBackup(plain.blob);
  const plan = planRestore(loaded, await compareWithTarget(loaded, target, schema), 'merge');
  eq('fresh profile: merge sees nothing to keep', [plan.totals.keep, plan.totals.overwrite], [0, 0]);
  await restoreStudioBackup(loaded, target, schema, { mode: 'merge' });
  const st = JSON.parse(target.ls.get(STATE_KEY));
  const want = stateBlob({ withSecrets: false });
  eq('fresh profile: merge restores the open deck', [st.jsonText, st.caption, st.preset, st.mascot, st.slideBgs], [want.jsonText, want.caption, want.preset, want.mascot, want.slideBgs]);
  eq('fresh profile: merge restores brand kit and settings', [st.design, st.attribution, st.nativeTextOverlay, st.claudeModel], [want.design, want.attribution, want.nativeTextOverlay, want.claudeModel]);
  eq('fresh profile: merge restores preferences still at their default', [target.ls.get('kiro_pref_theme'), target.ls.get('kiro_pref_videoPace'), target.ls.get('kiro_pref_audioNote'), target.ls.get('kiro_pref_scheduleHour')], ['light', '3.5', 'original sound - tryiro', '9']);
  // The values a first load really writes (seen in a real browser): every
  // one of them must count as "not set here yet".
  const firstLoad = { kiro_pref_videoPace: '2.5', kiro_pref_theme: 'dark', kiro_pref_audioNote: '', kiro_pref_remixTarget: 'tier_list', kiro_pref_safeZone: '0', kiro_pref_scheduleHour: '0', kiro_pref_batchSmart: '0', kiro_pref_captionTone: 'Auto', kiro_brand_brain: '{"niche":"","audience":"","voice":"","product":"","notes":""}' };
  eq('fresh profile: every first-load value counts as unset', Object.entries(firstLoad).filter(([k, v]) => !schema.isUnset(k, v)).map(([k]) => k), []);
  ok('a chosen value does not count as unset', !schema.isUnset('kiro_pref_theme', 'light') && !schema.isUnset('kiro_pref_scheduleHour', '18') && !schema.isUnset('kiro_brand_brain', '{"niche":"x","audience":"","voice":"","product":"","notes":""}'));
  eq('fresh profile: the empty brand brain is filled in', JSON.parse(target.ls.get('kiro_brand_brain')).niche, 'AI skills');
  // Without the app's defaults nothing counts as untouched: merge keeps it.
  const blind = freshProfile();
  await importInto(plain.blob, blind, 'merge', { schema: studioSchema() });
  eq('no defaults given: merge keeps the target deck (the safe direction)', JSON.parse(blind.ls.get(STATE_KEY)).jsonText, STATE_DEFAULTS.jsonText);
}

// ---- merge keeps, replace replaces, neither deletes ----
function busyTarget() {
  const t = new MemoryStudioStorage();
  // Its own deck + brand kit + its own API key.
  t.ls.set(STATE_KEY, JSON.stringify({ ...STATE_DEFAULTS, jsonText: PRESETS.countdown.defaultJson, preset: 'countdown', caption: 'target caption', anthropicKey: 'sk-ant-TARGET-OWN-KEY', design: { ...DEFAULT_DESIGN, accent: '#123456' }, attribution: '@target' }));
  t.ls.set('kiro_pref_theme', 'dark');          // default -> counts as not set
  t.ls.set('kiro_pref_captionTone', 'Hype');    // chosen here
  t.ls.set('kiro_fav_formats', JSON.stringify(['countdown', 'hot_take']));
  t.ls.set('kiro_hashtag_sets', JSON.stringify([{ id: 'h1765000000000ab12', name: 'AI core (edited here)', tags: ['ai'] }, { id: 'h-target-only', name: 'Target only', tags: ['x'] }]));
  t.ls.set('kiro_brand_brain', JSON.stringify({ niche: 'target niche', audience: '', voice: '', product: '', notes: '' }));
  t.ls.set('kiro_tiktok_token', 'act.TARGET-OWN-TOKEN');
  t.ls.set('other_tool_setting', 'target foreign');
  const put = (id, arr) => { const m = new Map(); for (const v of arr) m.set(v.id, v); t.idb.set(id, m); };
  // Same id as a backup draft, different content; plus one that is only here.
  put('kiro_drafts_db/drafts', [
    { ...draft(2, 'hot_take'), name: 'Draft 2 edited in target', savedAt: 1766000000000 },
    { id: 'd-target-only', name: 'Only in target', savedAt: 1766000000001, state: draft(1, 'checklist').state },
  ]);
  // Same id + same content as the backup (identical), and a changed photo.
  put('kiro_media_bank/items', [
    { id: 'media-0001', blob: new File([imageBytes(12_345, 1)], 'IMG_0412.jpeg', { type: 'image/jpeg', lastModified: 1763900000000 }), mimeType: 'image/jpeg', name: 'IMG_0412.jpeg', addedAt: 1764100000000, setIds: ['set-0002'], source: { provider: 'upload' } },
    { id: 'media-0003', blob: new Blob([imageBytes(5_000, 77, PNG)], { type: 'image/png' }), mimeType: 'image/png', name: 'different bytes.png', addedAt: 1, setIds: [] },
    { id: 'media-target-only', blob: new Blob([imageBytes(2_000, 78)], { type: 'image/jpeg' }), mimeType: 'image/jpeg', name: 'target.jpg', addedAt: 2, setIds: [] },
  ]);
  return t;
}
{
  const loaded = await openStudioBackup(plain.blob);
  const target = busyTarget();
  const before = await snapshot(target);
  const cmp = await compareWithTarget(loaded, target, schema);
  const merge = planRestore(loaded, cmp, 'merge');
  const replace = planRestore(loaded, cmp, 'replace');
  eq('summary: comparing and planning write nothing', await snapshot(target), before);
  const g = (plan, id) => { const x = plan.groups.find((y) => y.id === id); return x ? [x.inBackup, x.add, x.same, x.keep, x.overwrite] : null; };
  eq('summary (merge): drafts 6 in backup, 5 new, 1 kept', g(merge, 'kiro_drafts_db/drafts'), [6, 5, 0, 1, 0]);
  eq('summary (replace): drafts 5 new, 1 overwritten', g(replace, 'kiro_drafts_db/drafts'), [6, 5, 0, 0, 1]);
  eq('summary (merge): photos 4 new, 1 identical, 1 kept', g(merge, 'kiro_media_bank/items'), [6, 4, 1, 1, 0]);
  eq('summary (replace): photos 4 new, 1 identical, 1 overwritten', g(replace, 'kiro_media_bank/items'), [6, 4, 1, 0, 1]);
  eq('summary: post history all new', g(merge, 'kiro_media_bank/posts'), [4, 4, 0, 0, 0]);
  eq('summary (merge): the open deck is kept', g(merge, 'open-deck'), [1, 0, 0, 1, 0]);
  eq('summary (replace): the open deck is overwritten', g(replace, 'open-deck'), [1, 0, 0, 0, 1]);
  eq('summary (merge): hashtag sets 1 new, 1 kept', g(merge, 'hashtag-sets'), [2, 1, 0, 1, 0]);
  eq('summary: favourite formats 2 new, 1 already here', g(merge, 'fav-formats'), [3, 2, 1, 0, 0]);
  ok('summary: no secrets line when the backup has none', !merge.groups.some((x) => x.secret));
  ok('summary: bytes to write is counted (replace needs more)', merge.bytesToWrite > 10_000_000 && replace.bytesToWrite > merge.bytesToWrite);

  // merge
  await restoreStudioBackup(loaded, target, schema, { mode: 'merge' });
  const st = JSON.parse(target.ls.get(STATE_KEY));
  eq('merge: the deck open here is kept', [st.jsonText, st.preset, st.caption], [PRESETS.countdown.defaultJson, 'countdown', 'target caption']);
  eq('merge: settings chosen here are kept', [st.design.accent, st.attribution], ['#123456', '@target']);
  eq('merge: settings still at their default are filled in', [st.nativeTextOverlay, st.claudeModel], [true, 'model-chosen']);
  eq('merge: this browser\'s own API key is untouched', st.anthropicKey, 'sk-ant-TARGET-OWN-KEY');
  eq('merge: the existing draft is kept as it is', target.idb.get('kiro_drafts_db/drafts').get('d0000000-0000-4000-8000-000000000002').name, 'Draft 2 edited in target');
  eq('merge: missing drafts are added', target.idb.get('kiro_drafts_db/drafts').size, 7);
  eq('merge: the changed photo is kept', target.idb.get('kiro_media_bank/items').get('media-0003').name, 'different bytes.png');
  eq('merge: hashtag sets: existing kept, missing added, target-only kept', JSON.parse(target.ls.get('kiro_hashtag_sets')).map((x) => x.name), ['AI core (edited here)', 'Target only', 'Study']);
  eq('merge: favourite formats are the union', JSON.parse(target.ls.get('kiro_fav_formats')), ['countdown', 'hot_take', 'prompt_pack', 'skill_list']);
  eq('merge: a preference chosen here is kept, a default one is filled in', [target.ls.get('kiro_pref_captionTone'), target.ls.get('kiro_pref_theme')], ['Hype', 'light']);
  eq('merge: brand brain written here is kept', JSON.parse(target.ls.get('kiro_brand_brain')).niche, 'target niche');
  eq('merge: token and foreign key untouched', [target.ls.get('kiro_tiktok_token'), target.ls.get('other_tool_setting')], ['act.TARGET-OWN-TOKEN', 'target foreign']);
  const afterMerge = await snapshot(target);
  await restoreStudioBackup(loaded, target, schema, { mode: 'merge' });
  eq('merge twice: same state', await snapshot(target), afterMerge);

  // replace
  const t2 = busyTarget();
  await restoreStudioBackup(loaded, t2, schema, { mode: 'replace' });
  const s2 = JSON.parse(t2.ls.get(STATE_KEY));
  const want = stateBlob({ withSecrets: false });
  eq('replace: the backup\'s deck replaces the open one', [s2.jsonText, s2.preset, s2.caption, s2.slideBgs], [want.jsonText, want.preset, want.caption, want.slideBgs]);
  eq('replace: the backup\'s settings win', [s2.design, s2.attribution], [want.design, want.attribution]);
  eq('replace: this browser\'s own API key is still untouched', s2.anthropicKey, 'sk-ant-TARGET-OWN-KEY');
  eq('replace: the draft is the backup\'s version', t2.idb.get('kiro_drafts_db/drafts').get('d0000000-0000-4000-8000-000000000002').name, 'Draft 2 · Hot Take');
  eq('replace: the photo is the backup\'s version', nodeSha(await bytesOf(t2.idb.get('kiro_media_bank/items').get('media-0003').blob)), nodeSha(imageBytes(907_113, 3, PNG)));
  ok('replace: items that exist only here are not deleted', t2.idb.get('kiro_drafts_db/drafts').has('d-target-only') && t2.idb.get('kiro_media_bank/items').has('media-target-only'));
  eq('replace: hashtag sets: backup wins on the same id, target-only kept', JSON.parse(t2.ls.get('kiro_hashtag_sets')).map((x) => x.name), ['AI core', 'Target only', 'Study']);
  eq('replace: preferences are the backup\'s', [t2.ls.get('kiro_pref_captionTone'), JSON.parse(t2.ls.get('kiro_brand_brain')).niche], ['Funny', 'AI skills']);
  eq('replace: token and foreign key untouched', [t2.ls.get('kiro_tiktok_token'), t2.ls.get('other_tool_setting')], ['act.TARGET-OWN-TOKEN', 'target foreign']);
  const afterReplace = await snapshot(t2);
  const w = [t2.lsWrites, t2.idbWrites];
  await restoreStudioBackup(loaded, t2, schema, { mode: 'replace' });
  eq('replace twice: same state, no writes', [await snapshot(t2) === afterReplace, t2.lsWrites, t2.idbWrites], [true, ...w]);
  ok('replace differs from merge on the same target', afterReplace !== afterMerge);
}

// ---- secrets: only when opted in, only in their own section ----
{
  const withSecrets = await exportStudioBackup(source, schema, { ...exportOpts, includeSecrets: true });
  const bytes = await bytesOf(withSecrets.blob);
  const m = withSecrets.manifest;
  eq('opt-in: manifest says so', [m.includes_secrets, m.secrets.path, m.secrets.count, m.counts.secrets], [true, 'secrets/saved-keys-and-passwords.json', 7, 7]);
  const idx = await readZipIndex(withSecrets.blob, 65534);
  const secretsEntry = Buffer.from(await zipEntryBytes(withSecrets.blob, idx.entries.get(m.secrets.path))).toString('utf8');
  ok('opt-in: all seven secrets are in the secrets file', ALL_SECRETS.every((s) => secretsEntry.includes(s)));
  ok('opt-in: the secrets file carries a warning', /Anyone who has it can use them/.test(JSON.parse(secretsEntry).warning));
  // Each secret appears exactly once in the whole file: inside that entry.
  const count = (needle) => { let n = 0, at = -1; const hay = Buffer.from(bytes.buffer, bytes.byteOffset, bytes.byteLength); while ((at = hay.indexOf(needle, at + 1)) !== -1) n++; return n; };
  eq('opt-in: no secret appears anywhere else in the file', ALL_SECRETS.map(count), ALL_SECRETS.map(() => 1));
  const keptState = B.fromUtf8(await zipEntryBytes(withSecrets.blob, idx.entries.get(m.local_storage.find((i) => i.key === STATE_KEY).path)));
  ok('opt-in: the non-secret settings blob still has no key in it', ALL_SECRETS.every((s) => !keptState.includes(s)));

  const loaded = await openStudioBackup(withSecrets.blob);
  const t1 = new MemoryStudioStorage();
  await restoreStudioBackup(loaded, t1, schema, { mode: 'merge', restoreSecrets: true });
  eq('opt-in + restore secrets: the whole profile is reproduced exactly, keys included', await snapshot(t1), await snapshot(source, { onlyStudio: true }));
  const t2 = new MemoryStudioStorage();
  const r2 = await restoreStudioBackup(loaded, t2, schema, { mode: 'merge' });
  eq('opt-in file, secrets not ticked on restore: none is written', await snapshot(t2), await snapshotWithoutSecrets(source));
  ok('opt-in file: the summary has a secrets line', r2.plan.groups.some((x) => x.secret && x.inBackup === 7 && x.add === 0));
  // An existing key is kept by merge and replaced by replace.
  const t3 = busyTarget();
  await restoreStudioBackup(loaded, t3, schema, { mode: 'merge', restoreSecrets: true });
  eq('merge + secrets: existing key and token kept, missing ones added', [JSON.parse(t3.ls.get(STATE_KEY)).anthropicKey, JSON.parse(t3.ls.get(STATE_KEY)).openaiKey, t3.ls.get('kiro_tiktok_token'), t3.ls.get('kiro_fastlane_panel_token')], ['sk-ant-TARGET-OWN-KEY', SECRETS.openaiKey, 'act.TARGET-OWN-TOKEN', SECRETS.panel]);
  const t4 = busyTarget();
  await restoreStudioBackup(loaded, t4, schema, { mode: 'replace', restoreSecrets: true });
  eq('replace + secrets: the backup\'s key and token win', [JSON.parse(t4.ls.get(STATE_KEY)).anthropicKey, t4.ls.get('kiro_tiktok_token')], [SECRETS.anthropicKey, SECRETS.tiktok]);

  // A crafted file cannot slip a credential in through the ordinary sections.
  const crafted = await repack(plain.blob, async (man, entries) => {
    const st = man.local_storage.find((i) => i.key === STATE_KEY);
    const obj = JSON.parse(Buffer.from(entries.get(st.path)).toString('utf8'));
    obj.anthropicKey = 'sk-ant-PLANTED';
    const data = new TextEncoder().encode(JSON.stringify(obj));
    entries.set(st.path, data);
    Object.assign(st, { bytes: data.length, sha256: nodeSha(data) });
    const tok = new TextEncoder().encode('act.PLANTED');
    entries.set('local-storage/9999-kiro_tiktok_token.txt', tok);
    man.local_storage.push({ path: 'local-storage/9999-kiro_tiktok_token.txt', bytes: tok.length, sha256: nodeSha(tok), key: 'kiro_tiktok_token', encoding: 'utf8' });
    const foreign = new TextEncoder().encode('planted');
    entries.set('local-storage/9998-growthos_session.txt', foreign);
    man.local_storage.push({ path: 'local-storage/9998-growthos_session.txt', bytes: foreign.length, sha256: nodeSha(foreign), key: 'growthos_session', encoding: 'utf8' });
    man.counts.local_storage += 2; man.counts.entries += 2;
    man.counts.bytes = [...entries.values()].reduce((n, e) => n + e.length, 0);
  });
  for (const mode of ['merge', 'replace']) {
    const t = mode === 'merge' ? new MemoryStudioStorage() : busyTarget();
    await importInto(crafted, t, mode);
    ok(`crafted file (${mode}): no planted key, token or foreign key is written`, !(t.ls.get(STATE_KEY) || '').includes('PLANTED') && t.ls.get('kiro_tiktok_token') !== 'act.PLANTED' && !t.ls.has('growthos_session'));
  }
}

// ---- refused files: nothing is written ----
{
  const target = busyTarget();
  const before = await snapshot(target);
  const refuse = async (name, file, code, open = {}) => {
    const got = await codeOf(() => importInto(file, target, 'replace', { open }));
    eq(`refused: ${name}`, got, code);
    ok(`refused: ${name} -> nothing written`, (await snapshot(target)) === before && target.lsWrites === 0 && target.idbWrites === 0);
  };
  const m = plain.manifest;
  const idx = await readZipIndex(plain.blob, 65534);
  const flipAt = (offset) => { const c = plainBytes.slice(); c[offset] ^= 0x55; return new Blob([c]); };
  const dataStart = (path) => { const e = idx.entries.get(path); return e.headerOffset + 30 + new TextEncoder().encode(path).length; };

  // corrupt: one flipped byte in a photo, in a draft, in a setting, in the manifest
  await refuse('one flipped byte in a 3.4 MB photo', flipAt(dataStart(m.media.find((x) => x.bytes === 3_400_017).path) + 1_000_000), 'corrupt');
  await refuse('one flipped byte in a draft', flipAt(dataStart(m.indexeddb[0].stores[0].records[2].path) + 40), 'corrupt');
  await refuse('one flipped byte in a setting', flipAt(dataStart(m.local_storage[1].path) + 3), 'corrupt');
  await refuse('one flipped byte in the manifest', flipAt(dataStart('manifest.json') + 200), 'corrupt');
  await refuse('one flipped byte in the ZIP index', flipAt(plainBytes.length - 60), 'corrupt');

  // truncated: cut anywhere
  for (const keep of [plainBytes.length - 1, Math.floor(plainBytes.length * 0.9), Math.floor(plainBytes.length / 2), 5000, 10]) {
    await refuse(`file cut off after ${keep} bytes`, new Blob([plainBytes.subarray(0, keep)]), 'truncated');
  }

  // wrong checksum: the file is intact but the manifest's sha256 for one item is not its own
  await refuse('wrong checksum for a photo', await repack(plain.blob, (man) => { man.media[2].sha256 = 'a'.repeat(64); }), 'corrupt');
  await refuse('wrong checksum for a record', await repack(plain.blob, (man) => { man.indexeddb[1].stores[2].records[0].sha256 = nodeSha(Buffer.from('other')); }), 'corrupt');
  await refuse('wrong manifest checksum in the ZIP comment', await repack(plain.blob, () => {}, { comment: `${BACKUP_FORMAT} manifest-sha256=${'0'.repeat(64)}` }), 'corrupt');
  await refuse('checksum line missing (re-saved by another program)', await repack(plain.blob, () => {}, { comment: '' }), 'corrupt');
  await refuse('wrong size for an item', await repack(plain.blob, (man) => { man.media[0].bytes += 1; man.counts.bytes += 1; }), 'corrupt');
  await refuse('a file inside that the manifest does not list', await repack(plain.blob, (_man, entries) => { entries.set('media/extra.bin', new Uint8Array(10)); }), 'corrupt');
  await refuse('a listed file that is missing', await repack(plain.blob, (man, entries) => { entries.delete(man.media[0].path); }), 'corrupt');
  await refuse('a record whose key is not the one listed', await repack(plain.blob, (man) => { man.indexeddb[0].stores[0].records[0].key = 'someone-else'; }), 'corrupt');
  await refuse('counts that do not add up', await repack(plain.blob, (man) => { man.counts.records['kiro_drafts_db/drafts'] = 99; }), 'corrupt');
  await refuse('a record pointing at an image that is not there', await repack(plain.blob, (man, entries) => {
    const rec = man.indexeddb[1].stores[0].records[0];
    const data = new TextEncoder().encode(Buffer.from(entries.get(rec.path)).toString('utf8').replace(/media\/[0-9a-f]{64}/, 'media/' + 'b'.repeat(64)));
    entries.set(rec.path, data);
    Object.assign(rec, { bytes: data.length, sha256: nodeSha(data), media: ['media/' + 'b'.repeat(64) + '.jpg'] });
  }), 'corrupt');

  // newer version
  const v2 = await repack(plain.blob, (man) => { man.format = 'growth-os.studio-backup/v2'; });
  await refuse('a backup in a newer format (v2)', v2, 'newer_version');
  let msg = '';
  try { await openStudioBackup(v2); } catch (e) { msg = e.message; }
  ok('newer version: the message says what to do', /newer Studio/.test(msg) && /format v2/.test(msg) && /reads v1/.test(msg) && /Nothing was changed/.test(msg));
  await refuse('newer format named only in the ZIP comment', await repack(plain.blob, () => {}, { comment: 'growth-os.studio-backup/v7 something-new=1' }), 'newer_version');
  await refuse('newer format with a manifest laid out differently', await repack(plain.blob, (man) => { man.format = 'growth-os.studio-backup/v3'; delete man.local_storage; man.items = []; }), 'newer_version');
  eq('formatVersion parses the family name only', [formatVersion('growth-os.studio-backup/v1'), formatVersion('growth-os.studio-backup/v12'), formatVersion('growth-os.creative/v1'), formatVersion('growth-os.studio-backup/v1x'), formatVersion(null)], [1, 12, null, null, null]);
  await refuse('another tool\'s ZIP', await repack(plain.blob, (man) => { man.format = 'growth-os.creative/v1'; }), 'not_a_backup');

  // oversize
  await refuse('a file over the size limit', plain.blob, 'too_large', { limits: { maxFileBytes: plainBytes.length - 1 } });
  await refuse('more files inside than allowed', plain.blob, 'too_large', { limits: { maxEntries: 10 } });
  await refuse('a manifest over its limit', plain.blob, 'too_large', { limits: { maxManifestBytes: 500 } });
  await refuse('one saved item over its limit', plain.blob, 'too_large', { limits: { maxTextEntryBytes: 100_000 } });
  await refuse('more settings than a browser can hold', plain.blob, 'too_large', { limits: { maxLocalStorageBytes: 50_000 } });
  ok('the same file passes with the default limits', !!(await openStudioBackup(plain.blob)));

  // not ours at all
  await refuse('a text file', new Blob(['hello, this is definitely not a backup file at all']), 'not_a_backup');
  await refuse('an empty file', new Blob([]), 'not_a_backup');
  await refuse('some other JSON', new Blob([JSON.stringify({ hello: 'world' })]), 'not_a_backup');
  await refuse('the older Export backup JSON (points to the old button)', new Blob([JSON.stringify({ app: 'iro-slideshow-generator', version: 1, exportedAt: 1, settings: null, posts: [] })]), 'legacy_backup');
}

// ---- the browser runs out of room part-way: the previous state stays ----
{
  const loaded = await openStudioBackup(plain.blob);
  // Fail each possible IndexedDB transaction in turn, then each localStorage write.
  let intact = 0, tried = 0, codes = new Set();
  for (const mode of ['merge', 'replace']) {
    const probe = busyTarget();
    await restoreStudioBackup(loaded, probe, schema, { mode, chunkRecords: 2 });
    const idbCalls = Math.ceil(probe.idbWrites / 2) + 3, lsCalls = probe.lsWrites;
    for (let n = 1; n <= idbCalls + lsCalls; n++) {
      const t = busyTarget();
      const before = await snapshot(t);
      if (n <= idbCalls) t.failIdbPutAt = n; else t.failLsSetAt = n - idbCalls;
      const code = await codeOf(() => restoreStudioBackup(loaded, t, schema, { mode, chunkRecords: 2 }));
      if (code === 'no error') continue; // n was past the last write
      tried++;
      codes.add(code);
      if ((await snapshot(t)) === before) intact++;
    }
  }
  ok('quota: a failure was injected at many different points', tried >= 30);
  eq('quota: the previous state is intact after every one of them', intact, tried);
  eq('quota: reported as "no space"', Array.from(codes), ['no_space']);

  // A real size limit instead of an injected failure.
  const small = busyTarget();
  small.opts.indexedDbQuota = 4_000_000; // the 6.7 MB photo cannot fit
  const beforeSmall = await snapshot(small);
  eq('quota: IndexedDB too small -> refused', await codeOf(() => restoreStudioBackup(loaded, small, schema, { mode: 'merge', chunkRecords: 1 })), 'no_space');
  eq('quota: IndexedDB too small -> previous state intact (earlier chunks rolled back)', await snapshot(small), beforeSmall);
  const tight = busyTarget();
  tight.opts.localStorageQuota = 60_000; // the settings blob alone is larger
  const beforeTight = await snapshot(tight);
  let message = '';
  try { await restoreStudioBackup(loaded, tight, schema, { mode: 'replace' }); } catch (e) { message = e.message; }
  ok('quota: localStorage full -> message says nothing changed', /ran out of storage space/.test(message) && /nothing was changed/.test(message));
  eq('quota: localStorage full -> IndexedDB writes are rolled back too', await snapshot(tight), beforeTight);
  // The space check up front, when the browser reports its quota.
  const known = busyTarget();
  known.opts.indexedDbQuota = 5_000_000; known.opts.reportEstimate = true;
  eq('quota: refused before the first write when the browser reports too little room', [await codeOf(() => restoreStudioBackup(loaded, known, schema, { mode: 'merge' })), known.idbWrites, known.lsWrites], ['no_space', 0, 0]);
  // With room, the same restore goes through, in small chunks as well as one.
  const a = busyTarget(), b = busyTarget();
  await restoreStudioBackup(loaded, a, schema, { mode: 'replace', chunkRecords: 1 });
  await restoreStudioBackup(loaded, b, schema, { mode: 'replace' });
  eq('chunked restore equals a single-pass restore', await snapshot(a), await snapshot(b));
  // A failure that cannot be undone is reported as such, never as "nothing changed".
  const stuck = busyTarget();
  stuck.failLsSetAt = 2;
  stuck.idbDeleteMany = async () => { throw new Error('disk gone'); };
  let stuckMsg = '';
  try { await restoreStudioBackup(loaded, stuck, schema, { mode: 'merge' }); } catch (e) { stuckMsg = `${e.code}: ${e.message}`; }
  ok('rollback failure is reported honestly', /^write_failed/.test(stuckMsg) && /not every change could be undone/.test(stuckMsg) && !/nothing was changed/.test(stuckMsg));
}

// ---- odd but possible saved values ----
{
  const s = new MemoryStudioStorage();
  s.ls.set('kiro_pref_audioNote', 'lone surrogate \ud83d here');   // not valid UTF-16
  s.ls.set('kiro_trends_csv', 'a,b\r\n1,2\r\n\u0000 nul and emoji 🎵');
  s.ls.set(STATE_KEY, '{not json');                                 // unreadable settings blob
  s.ls.set('kiro_pref_empty', '');
  s.idb.set('kiro_drafts_db/drafts', new Map([['d-odd', { id: 'd-odd', name: 'emoji 🎬 “quotes”   line sep', savedAt: 1, state: { jsonText: '{"hook":{"headline":"<strong>a</strong>"}}', caption: '', preset: 'prompt_pack', slideBgs: {}, slideBgAdjust: {}, attribution: '', attrPresets: {}, $studio: 'a field with the tag name' } }]]));
  const exp = await exportStudioBackup(s, schema, exportOpts);
  eq('odd values: a non-UTF-16 string uses the JSON encoding', exp.manifest.local_storage.find((i) => i.key === 'kiro_pref_audioNote').encoding, 'json-string');
  ok('odd values: an unreadable settings blob is treated as secret and left out', !exp.manifest.local_storage.some((i) => i.key === STATE_KEY) && exp.manifest.excluded.local_storage_secret_keys.includes(STATE_KEY));
  const t = new MemoryStudioStorage();
  await importInto(exp.blob, t, 'merge');
  s.ls.delete(STATE_KEY);
  eq('odd values: reproduced exactly', await snapshot(t), await snapshot(s));
  // An empty profile exports and restores as nothing.
  const empty = await exportStudioBackup(new MemoryStudioStorage(), schema, exportOpts);
  const t0 = new MemoryStudioStorage();
  const r0 = await importInto(empty.blob, t0, 'replace');
  eq('empty profile: valid backup, nothing to restore', [empty.manifest.counts.entries, r0.recordsWritten, r0.keysWritten, t0.ls.size], [0, 0, 0, 0]);
  // The drafts store's own cap is surfaced as a warning.
  const many = new MemoryStudioStorage();
  many.idb.set('kiro_drafts_db/drafts', new Map(Array.from({ length: 298 }, (_, i) => [`t${i}`, { id: `t${i}`, name: `t${i}`, savedAt: i, state: {} }])));
  const loaded = await openStudioBackup(plain.blob);
  const plan = planRestore(loaded, await compareWithTarget(loaded, many, schema), 'merge');
  ok('warning when drafts would pass the Studio\'s 300 cap', plan.warnings.length === 1 && /304/.test(plan.warnings[0]) && /newest 300/.test(plan.warnings[0]));
}

// ---- the older "Export backup" JSON goes through Restore ----
// Built the way src/backup.ts exportBackup() builds it: settings without the
// five API key fields, posts with the thumbnail as a data URL, and
// local.{drafts, hashtagSets, favFormats}. JSON.stringify drops `undefined`.
async function legacyFileOf(storage, { exportedAt = 1765200000000 } = {}) {
  const settings = JSON.parse(storage.ls.get(STATE_KEY) || 'null');
  if (settings) for (const f of ['anthropicKey', 'openaiKey', 'pexelsKey', 'unsplashKey', 'pixabayKey']) delete settings[f];
  const posts = [];
  for (const p of (storage.idb.get('kiro_media_bank/posts') || new Map()).values()) {
    const { thumbnailBlob, ...rest } = p;
    posts.push({ ...rest, thumbnailDataUrl: thumbnailBlob ? dataUrl(await bytesOf(thumbnailBlob), thumbnailBlob.type) : null });
  }
  const arr = (k) => { try { const v = JSON.parse(storage.ls.get(k) || '[]'); return Array.isArray(v) ? v : []; } catch { return []; } };
  return {
    app: 'iro-slideshow-generator', version: 1, exportedAt, settings, posts,
    local: {
      drafts: Array.from((storage.idb.get('kiro_drafts_db/drafts') || new Map()).values()).sort((a, b) => b.savedAt - a.savedAt),
      hashtagSets: arr('kiro_hashtag_sets'), favFormats: arr('kiro_fav_formats'),
    },
  };
}
const jsonBlob = (o) => new Blob([typeof o === 'string' ? o : JSON.stringify(o)], { type: 'application/json' });
{
  const source = buildSource();
  const legacy = await legacyFileOf(source);
  const file = jsonBlob(legacy);
  const fileText = JSON.stringify(legacy);
  ok('legacy fixture: no API key is in the older file', !ALL_SECRETS.some((x) => fileText.includes(x)));

  eq('legacy: openStudioBackup alone still refuses the older file', await codeOf(() => openStudioBackup(file)), 'legacy_backup');
  const { loaded, legacy: info } = await openBackupForRestore(file, schema);
  eq('legacy: what the older file holds is counted', [info.settings, info.drafts, info.posts, info.hashtagSets, info.favFormats, info.skipped], [true, 6, 4, 2, 3, 0]);
  eq('legacy: slide backgrounds that point at a library photo are counted (1 in the open deck + 1 per draft)', info.libraryPhotoRefs, 7);
  eq('legacy: the converted backup lists drafts and posts and no library', [loaded.manifest.counts.records['kiro_drafts_db/drafts'], loaded.manifest.counts.records['kiro_media_bank/posts'], loaded.manifest.counts.records['kiro_media_bank/items'] || 0, loaded.manifest.counts.records['kiro_media_bank/sets'] || 0], [6, 4, 0, 0]);
  eq('legacy: only the three settings the older file carries', loaded.manifest.local_storage.map((i) => i.key).sort(), ['kiro_fav_formats', 'kiro_hashtag_sets', STATE_KEY].sort());
  eq('legacy: the converted backup keeps the older file\'s date and has no secrets', [loaded.manifest.created_at, loaded.manifest.includes_secrets, loaded.manifest.origin], [new Date(1765200000000).toISOString(), false, null]);
  const note = legacyNote(info);
  ok('legacy: the note says library photos were never in the file and how many slides point at one', /Library photos, library sets/.test(note) && /7 slide backgrounds/.test(note) && /never part of that file/.test(note));

  // Into an empty browser: exactly what the older file held, nothing else.
  const empty = new MemoryStudioStorage();
  const r = await restoreStudioBackup(loaded, empty, schema, { mode: 'merge' });
  const want = new MemoryStudioStorage();
  want.ls.set(STATE_KEY, JSON.stringify(legacy.settings));
  want.ls.set('kiro_hashtag_sets', source.ls.get('kiro_hashtag_sets'));
  want.ls.set('kiro_fav_formats', source.ls.get('kiro_fav_formats'));
  // Drafts and posts as they are after a trip through JSON (undefined fields gone).
  want.idb.set('kiro_drafts_db/drafts', new Map(Array.from(source.idb.get('kiro_drafts_db/drafts').values()).map((d) => [d.id, JSON.parse(JSON.stringify(d))])));
  want.idb.set('kiro_media_bank/posts', new Map(Array.from(source.idb.get('kiro_media_bank/posts').values()).map((p) => { const { thumbnailBlob, ...rest } = p; return [p.id, { ...JSON.parse(JSON.stringify(rest)), thumbnailBlob }]; })));
  eq('legacy into an empty browser: drafts, posts (thumbnails byte for byte), settings, hashtag sets, favourites', await snapshot(empty), await snapshot(want));
  eq('legacy into an empty browser: written counts', [r.recordsWritten, r.keysWritten], [10, 3]);
  ok('legacy: library photos, sets and the other settings are not created', !empty.idb.get('kiro_media_bank/items')?.size && !empty.idb.get('kiro_media_bank/sets')?.size && !empty.ls.has('kiro_brand_brain') && !empty.ls.has('kiro_trends_csv') && !empty.ls.has('kiro_pref_theme') && !empty.ls.has('kiro_tiktok_token'));
  // A second time: nothing left to write.
  const again = await openBackupForRestore(file, schema);
  const plan2 = planRestore(again.loaded, await compareWithTarget(again.loaded, empty, schema), 'replace');
  eq('legacy: restoring the same file again changes nothing', [plan2.totals.add, plan2.totals.overwrite, plan2.lsWrites.length, plan2.idbWrites.length], [0, 0, 0, 0]);

  // Into a freshly opened Studio: the open deck and brand kit are filled in.
  const fresh = freshProfile();
  await restoreStudioBackup(loaded, fresh, schema, { mode: 'merge' });
  const st = JSON.parse(fresh.ls.get(STATE_KEY));
  eq('legacy into a fresh Studio: the open deck and brand kit arrive', [st.jsonText, st.caption, st.preset, st.design.accent, st.attribution], [legacy.settings.jsonText, legacy.settings.caption, 'hot_take', '#FF7A1A', '@tryiro']);
  eq('legacy into a fresh Studio: the empty key fields stay as they were', [st.anthropicKey, st.openaiKey], ['', '']);

  // Into a Studio that already has work: merge changes nothing that exists.
  const busy = busyTarget();
  const before = await snapshot(busy);
  const cmp = await compareWithTarget(loaded, busy, schema);
  const mergePlan = planRestore(loaded, cmp, 'merge');
  ok('legacy into a busy Studio: the summary shows items that differ and would be kept', mergePlan.totals.keep > 0 && mergePlan.totals.overwrite === 0);
  await restoreStudioBackup(loaded, busy, schema, { mode: 'merge' });
  const bst = JSON.parse(busy.ls.get(STATE_KEY));
  const bd = busy.idb.get('kiro_drafts_db/drafts');
  eq('legacy merge: the deck open here, its caption and its own key stay', [bst.preset, bst.caption, bst.anthropicKey, bst.attribution], ['countdown', 'target caption', 'sk-ant-TARGET-OWN-KEY', '@target']);
  eq('legacy merge: a draft edited here is kept, the one only here stays, missing ones are added', [bd.get('d0000000-0000-4000-8000-000000000002').name, bd.has('d-target-only'), bd.size], ['Draft 2 edited in target', true, 7]);
  eq('legacy merge: library, token and other tools\' keys untouched', [busy.idb.get('kiro_media_bank/items').size, busy.ls.get('kiro_tiktok_token'), busy.ls.get('other_tool_setting')], [3, 'act.TARGET-OWN-TOKEN', 'target foreign']);
  ok('legacy merge: something was added (so the comparison above is not vacuous)', (await snapshot(busy)) !== before);
  // Replace: the backup wins where both have the item; keys and target-only items stay.
  const busy2 = busyTarget();
  const replacePlan = planRestore(loaded, await compareWithTarget(loaded, busy2, schema), 'replace');
  ok('legacy replace: the plan counts what would be replaced (this is what the confirm shows)', replacePlan.totals.overwrite > 0);
  await restoreStudioBackup(loaded, busy2, schema, { mode: 'replace' });
  const rst = JSON.parse(busy2.ls.get(STATE_KEY));
  eq('legacy replace: the deck comes from the file, the key saved here stays', [rst.preset, rst.anthropicKey], ['hot_take', 'sk-ant-TARGET-OWN-KEY']);
  eq('legacy replace: nothing that exists only here is deleted', [busy2.idb.get('kiro_drafts_db/drafts').has('d-target-only'), busy2.idb.get('kiro_media_bank/items').has('media-target-only'), JSON.parse(busy2.ls.get('kiro_hashtag_sets')).some((h) => h.id === 'h-target-only')], [true, true, true]);

  // Damaged or hand-edited older files.
  eq('legacy: not JSON after all', await codeOf(() => openBackupForRestore(jsonBlob('{"app":"iro-slideshow-generator", oops'), schema)), 'not_a_backup');
  eq('legacy: another app\'s JSON that only mentions the name', await codeOf(() => openBackupForRestore(jsonBlob({ app: 'something-else', note: 'iro-slideshow-generator' }), schema)), 'not_a_backup');
  eq('some other JSON is still refused', await codeOf(() => openBackupForRestore(jsonBlob({ hello: 'world' }), schema)), 'not_a_backup');
  const odd = await openBackupForRestore(jsonBlob({
    app: 'iro-slideshow-generator', version: 1, exportedAt: 'yesterday',
    settings: { ...legacy.settings, anthropicKey: SECRETS.anthropicKey },
    posts: [{ ...legacy.posts[0], thumbnailDataUrl: 'data:image/png;base64,***not base64***' }, { postedAt: 1 }, legacy.posts[1], legacy.posts[1]],
    local: { drafts: [legacy.local.drafts[0], null, { name: 'no id' }, legacy.local.drafts[0]], hashtagSets: 'nope', favFormats: ['hot_take', 7, 'hot_take'] },
  }), schema);
  eq('legacy: unusable items are left out and counted, good ones kept', [odd.legacy.drafts, odd.legacy.posts, odd.legacy.favFormats, odd.legacy.hashtagSets, odd.legacy.skipped], [1, 2, 1, 0, 7]);
  ok('legacy: a key somebody put into the file by hand does not travel', !includesBytes(await bytesOf(odd.loaded.file), SECRETS.anthropicKey));
  const oddTarget = new MemoryStudioStorage();
  await restoreStudioBackup(odd.loaded, oddTarget, schema, { mode: 'replace', restoreSecrets: true });
  ok('legacy: nor is it restored', !('anthropicKey' in JSON.parse(oddTarget.ls.get(STATE_KEY))));
  eq('legacy: a broken thumbnail keeps the post without a picture', oddTarget.idb.get('kiro_media_bank/posts').get('post-0001').thumbnailBlob, null);
  const emptyLegacy = await openBackupForRestore(jsonBlob({ app: 'iro-slideshow-generator', version: 1, exportedAt: 1, settings: null, posts: [] }), schema);
  eq('legacy: an empty older file is a valid, empty backup', [emptyLegacy.loaded.manifest.counts.entries, emptyLegacy.legacy.drafts, emptyLegacy.legacy.settings], [0, 0, false]);
  ok('legacy: a short note for an empty file', !/slide background/.test(legacyNote(emptyLegacy.legacy)));

  // The older "Import backup" button says what it replaces before it does.
  {
    const backupSrc = src('backup.ts'), appSrc = src('App.tsx');
    const warning = /IMPORT_BACKUP_WARNING =([\s\S]*?);\n/.exec(backupSrc)?.[1] || '';
    ok('older Import: the confirm names what is replaced, what is kept, and points to Restore', /replaced by the ones in the file/.test(warning) && /Posts with the same id are replaced/.test(warning) && /API keys are kept/.test(warning) && /Restore…/.test(warning));
    ok('older Import: the button shows that text as a danger confirm', /message: IMPORT_BACKUP_WARNING,[^\n]*danger: true/.test(appSrc) && !/This merges saved posts \+ settings/.test(appSrc));
    // The claim matches the code it describes: non-key settings from the file win.
    ok('older Import: (the code it describes) non-key settings from the file overwrite the current ones', /if \(!API_KEY_FIELDS\.includes\(k\)\) merged\[k\] = v;/.test(backupSrc));
  }

  // A real Studio backup goes the usual way.
  const zip = await openBackupForRestore(plain.blob, schema);
  eq('a .zip Studio backup is opened as before', [zip.legacy, zip.loaded.manifest.format], [null, BACKUP_FORMAT]);
  // Data URL decoding.
  const png = dataUrlToBlobOrNull(dataUrl(imageBytes(64, 3, PNG), 'image/png'));
  eq('data URL -> image with its type and bytes', [png.type, png.size, nodeSha(await bytesOf(png))], ['image/png', 64, nodeSha(imageBytes(64, 3, PNG))]);
  eq('not a data URL -> no picture', [dataUrlToBlobOrNull('https://example.com/a.png'), dataUrlToBlobOrNull(null), dataUrlToBlobOrNull('data:image/png,plain')], [null, null, null]);
}

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
