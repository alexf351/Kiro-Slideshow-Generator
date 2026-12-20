// Regression suite for the Growth OS creative record ("growth-os.creative/v1"):
// the pure builder (src/growthos/creativeRecord.ts), the id ledger, the
// Studio export path (studioRecord.ts) and the deck command
// (scripts/growthos-deck.mjs). Same tiny ok()/eq() harness and esbuild
// bundling as test.mjs.
//
// Nothing here leaves the machine: the deck command runs against a throwaway
// folder in the temp directory, and the one "Growth OS" it talks to is a
// server this file starts on 127.0.0.1. The credentials are made up.
//
// Run: node scripts/test-growthos.mjs   (exit 1 on any failure)

import { writeFileSync, mkdtempSync, readFileSync, mkdirSync, existsSync, readdirSync, statSync, copyFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { execFile } from 'node:child_process';
import http from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import esbuild from 'esbuild';

const dir = mkdtempSync(join(tmpdir(), 'iro-growthos-test-'));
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
const throws = (fn) => { try { fn(); return false; } catch { return true; } };
const sha = (bytes) => createHash('sha256').update(bytes).digest('hex');
const shaAsync = async (bytes) => sha(bytes);

const C = await load('growthos/creativeRecord.ts');
const L = await load('growthos/ledger.ts');
const S = await load('growthos/studioRecord.ts');
const { PRESETS } = await load('presets.ts');

// Made-up credentials and personal details, only ever compared in this file.
const FAKE = {
  key: 'sk-ant-FAKE-0001-not-a-real-key-aaaaaaaaaaaaaaaa',
  bearer: 'Bearer FAKEFAKEFAKEFAKEFAKEFAKE0002',
  jwt: 'eyJhbGciOiJGQUtFIn0.eyJzdWIiOiJmYWtlLTAwMDMifQ.c2lnbmF0dXJlLWZha2U',
  tiktok: 'act.FAKE0004tiktokaccesstokenffffffff',
  email: 'someone.fake@example.com',
  home: '/home/fakeuser/projects/decks/out.jpg',
  mac: '/Users/fakeuser/Desktop/slides',
  win: 'C:\\Users\\fakeuser\\Pictures\\a.png',
};
const NEVER = [FAKE.key, 'FAKEFAKEFAKEFAKEFAKEFAKE0002', FAKE.jwt, FAKE.tiktok, FAKE.email, 'fakeuser'];
const cleanText = (text) => NEVER.every((s) => !text.includes(s));

// The record's keys, in the order the contract gives them.
const TOP_KEYS = ['schema', 'production_id', 'revision', 'tool', 'tool_version', 'kind', 'workspace', 'created_at', 'title', 'agent', 'variables', 'cost', 'source', 'intended', 'outputs', 'flags', 'tool_data'];
const VARIABLE_KEYS = ['hook_text', 'hook_type', 'format', 'template_id', 'persona', 'voice', 'gameplay_footage', 'app_clips', 'audio', 'caption_style', 'caption', 'duration_seconds', 'slide_count', 'aspect_ratio', 'language'];

const NOW = new Date('2026-12-09T06:30:00.123Z');
const deckFixture = () => ({
  preset: 'prompt_pack', platform: 'claude', mascot: 'platinum',
  hook: { headline: '<strong>7</strong> AI Prompts<br/>That Make You Look<br><strong>10 Years</strong> More&nbsp;Senior &amp; Calm', sub: 'save this' },
  prompts: [
    { title: '1. Lead', prompt: 'p', bg: 'https://images.example/photo-1.jpg?w=1080' },
    { title: '2. Fail', prompt: 'p', bg: './local-photo.jpg' },
    { title: '3. Inline', prompt: 'p', bg: 'data:image/png;base64,AAAA' },
    { title: '4. None', prompt: 'p' },
  ],
  cta: { headline: 'follow for more' },
});
const base = (extra = {}) => ({ productionId: 'slideshow-2026-12-09-fixture-7f3a2c', revision: 1, createdAt: NOW, deck: deckFixture(), ...extra });

// ---- the text a viewer reads ----
{
  eq('rendered text: <br> is a line break, tags vanish, entities decode', C.renderedText('<strong>7</strong> AI Prompts<br/>That Make You Look<BR>10&nbsp;Years &amp; &#39;more&#39; &#x1F600;'), "7 AI Prompts\nThat Make You Look\n10 Years & 'more' 😀");
  eq('rendered text: case, punctuation and emoji are untouched', C.renderedText('stop watching them WIN… 🔥'), 'stop watching them WIN… 🔥');
  eq('rendered text: an unknown entity is left as written', C.renderedText('a &bogus; b'), 'a &bogus; b');
  eq('hook: a headline string', C.hookTextOf({ hook: { headline: 'top 5 <strong>AI skills</strong><br/>that actually pay' } }), 'top 5 AI skills\nthat actually pay');
  eq('hook: a headline given as lines', C.hookTextOf({ hook: { headline: ['10/10', '<b>skills</b>', 'at work'] } }), '10/10\nskills\nat work');
  eq('hook: Pain Story keeps its opening in "text"', C.hookTextOf({ hook: { text: 'i used to dread waking up.' } }), 'i used to dread waking up.');
  eq('hook: no hook object -> null', [C.hookTextOf({ panels: [{ caption: 'x' }] }), C.hookTextOf({ hook: {} }), C.hookTextOf({ hook: { headline: '' } }), C.hookTextOf(null), C.hookTextOf('x')], [null, null, null, null, null]);
  // Every format's example deck: the hook is its own headline, or null for
  // the two formats that open without a hook slide.
  const noHook = [];
  let wrong = 0;
  for (const [key, p] of Object.entries(PRESETS)) {
    const deck = JSON.parse(p.defaultJson);
    const text = C.hookTextOf(deck);
    if (text === null) { noHook.push(key); continue; }
    const raw = deck.hook.headline ?? deck.hook.text;
    const expected = (Array.isArray(raw) ? raw : [raw]).map(C.renderedText).join('\n');
    if (text !== expected || /<|&nbsp;/.test(text)) wrong++;
  }
  eq('hook: every format\'s example deck gives its own headline', wrong, 0);
  eq('hook: only the formats without a hook slide give null', noHook.sort(), ['app_rating', 'meme_pov']);
}

// ---- the record from a fixture ----
{
  const outputs = [
    { path: 'slide-01.jpg', sha256: sha('a'), bytes: 1200, mime: 'image/jpeg' },
    { path: './out\\deck\\slide-02.jpg', sha256: sha('b'), bytes: 1300, mime: 'image/jpeg' },
  ];
  const r = C.buildSlideshowRecord(base({
    toolVersion: '254f2f5', title: 'Monday prompt pack', caption: 'cap #ai #claude', aspectRatio: '9:16', slideCount: 6,
    hookType: 'list', language: 'en', findingId: 'f_1', conceptId: 'c_2', referenceUrls: ['https://www.tiktok.com/@someone/video/1', 'not a url'],
    platform: 'tiktok', account: 'tryiro', agent: 'duet', workspace: 'other', outputs,
    imageSources: C.deckImageSources(deckFixture(), 'decks'), flags: ['zeta', 'alpha'],
  }));
  eq('record: top-level keys in the contract\'s order', Object.keys(r), TOP_KEYS);
  eq('record: variables keys in the contract\'s order', Object.keys(r.variables), VARIABLE_KEYS);
  eq('record: identity', [r.schema, r.production_id, r.revision, r.tool, r.kind, r.tool_version, r.workspace, r.agent, r.title], ['growth-os.creative/v1', 'slideshow-2026-12-09-fixture-7f3a2c', 1, 'slideshow', 'slideshow', '254f2f5', 'other', 'duet', 'Monday prompt pack']);
  eq('record: created_at is UTC to the second', r.created_at, '2026-12-09T06:30:00Z');
  eq('record: hook text is the first slide\'s headline as a viewer reads it', r.variables.hook_text, '7 AI Prompts\nThat Make You Look\n10 Years More Senior & Calm');
  eq('record: format and template are the preset key', [r.variables.format, r.variables.template_id], ['prompt_pack', 'prompt_pack']);
  eq('record: what the caller stated', [r.variables.hook_type, r.variables.language, r.variables.caption, r.variables.slide_count, r.variables.aspect_ratio], ['list', 'en', 'cap #ai #claude', 6, '9:16']);
  eq('record: source and intended', [r.source, r.intended], [{ finding_id: 'f_1', concept_id: 'c_2', reference_urls: ['https://www.tiktok.com/@someone/video/1'] }, { platform: 'tiktok', account: 'tryiro' }]);
  eq('record: output paths are relative with forward slashes', r.outputs.map((o) => o.path), ['slide-01.jpg', 'out/deck/slide-02.jpg']);
  eq('record: outputs keep their checksum, size and type', r.outputs.map((o) => [o.sha256, o.bytes, o.mime]), outputs.map((o) => [o.sha256, o.bytes, o.mime]));
  eq('record: flags are sorted', r.flags, ['alpha', 'zeta']);
  eq('record: the chat look is tool data, never the intended platform', [r.tool_data.chat_style, r.tool_data.mascot, r.tool_data.deck_slide_objects], ['claude', 'platinum', 6]);
  eq('record: photos named in the deck', r.tool_data.image_sources.map((s) => [s.slide, s.kind, s.photo_url, s.path]), [
    ['prompts[0]', 'url', 'https://images.example/photo-1.jpg?w=1080', null],
    ['prompts[1]', 'file', null, 'decks/local-photo.jpg'],
    ['prompts[2]', 'inline', null, null],
  ]);
  ok('record: no provider or licence is read off a web address', r.tool_data.image_sources.every((s) => s.provider === null && s.licence === null && s.photographer === null));
  ok('record: an inline photo\'s bytes are not copied in', !C.serializeRecord(r).includes('base64'));
  const text = C.serializeRecord(r);
  ok('record: the file text is 2-space JSON ending in a newline', text === JSON.stringify(r, null, 2) + '\n' && text.startsWith('{\n  "schema": "growth-os.creative/v1",\n  "production_id"'));
  eq('record: building twice from the same input gives the same text', C.serializeRecord(C.buildSlideshowRecord(base({ title: 'x' }))), C.serializeRecord(C.buildSlideshowRecord(base({ title: 'x' }))));
}

// ---- unknown stays null ----
{
  const r = C.buildSlideshowRecord({ productionId: 'slideshow-2026-12-09-bare-000000', revision: 1, createdAt: NOW, deck: null });
  eq('unknown: every variable is null when nothing is known', Object.values(r.variables), VARIABLE_KEYS.map(() => null));
  eq('unknown: title, agent, tool version', [r.title, r.agent, r.tool_version], [null, null, null]);
  eq('unknown: workspace falls back to "iro"', r.workspace, 'iro');
  eq('unknown: cost, source, intended, outputs, flags', [r.cost, r.source, r.intended, r.outputs, r.flags], [{ estimated_usd: null, items: [] }, { finding_id: null, concept_id: null, reference_urls: [] }, { platform: null, account: null }, [], []]);
  eq('unknown: photo sources not looked at -> null, not an empty list', [r.tool_data.image_sources, r.tool_data.chat_style, r.tool_data.mascot, r.tool_data.deck_slide_objects], [null, null, null, null]);
  const d = C.buildSlideshowRecord(base({ caption: '   ', title: '', aspectRatio: '', slideCount: 0, hookType: '', platform: '' }));
  eq('unknown: blank strings and a zero count are null', [d.title, d.variables.caption, d.variables.aspect_ratio, d.variables.slide_count, d.variables.hook_type, d.intended.platform], [null, null, null, null, null, null]);
  eq('unknown: the Studio records no persona, voice, clips, music, text preset, duration or cost', [d.variables.persona, d.variables.voice, d.variables.gameplay_footage, d.variables.app_clips, d.variables.audio, d.variables.caption_style, d.variables.duration_seconds, d.cost.estimated_usd], [null, null, null, null, null, null, null, null]);
  eq('unknown: the language is not guessed from the text', d.variables.language, null);
  eq('unknown: a fractional or negative slide count is null', [C.buildSlideshowRecord(base({ slideCount: 2.5 })).variables.slide_count, C.buildSlideshowRecord(base({ slideCount: -1 })).variables.slide_count], [null, null]);
  const noPreset = C.buildSlideshowRecord(base({ deck: { hook: { headline: 'x' } } }));
  eq('unknown: no preset stated anywhere -> format null', [noPreset.variables.format, noPreset.variables.template_id], [null, null]);
  const native = C.buildSlideshowRecord(base({ hookTextNotRendered: true }));
  eq('unknown: hook rendered without its text -> hook_text null and flagged', [native.variables.hook_text, native.flags, native.tool_data.hook_text_rendered], [null, ['hook_text_not_rendered'], false]);
  const panels = C.buildSlideshowRecord(base({ deck: { preset: 'meme_pov', panels: [{ caption: 'pov' }] } }));
  eq('unknown: a format with no hook slide -> hook_text null and flagged', [panels.variables.hook_text, panels.flags], [null, ['no_hook_slide']]);
}

// ---- no secrets, no personal data, no absolute paths ----
{
  const r = C.buildSlideshowRecord(base({
    title: `Deck for ${FAKE.email}`,
    caption: `key ${FAKE.key} and ${FAKE.bearer} saved in ${FAKE.home} or ${FAKE.win} #ai`,
    deck: { ...deckFixture(), hook: { headline: `token ${FAKE.jwt}<br/>${FAKE.tiktok}` } },
    referenceUrls: ['https://www.tiktok.com/@creator/video/7', `https://x.example/share?to=${FAKE.email}`],
    imageSources: [
      { slide: 'hook', kind: 'library', provider: 'unsplash', photographer: `Jane ${FAKE.email}`, photographer_url: 'https://unsplash.com/@jane', photo_url: `https://cdn.example/p.jpg?token=${FAKE.jwt}`, path: null, licence: null },
      { slide: 'cta', kind: 'url', provider: null, photographer: null, photographer_url: null, photo_url: 'https://images.example/ok.jpg', path: null, licence: null },
    ],
  }));
  const text = C.serializeRecord(r);
  ok('secrets: no key, token, e-mail address or home folder anywhere in the file', cleanText(text));
  eq('secrets: the cut is flagged', r.flags, ['image_link_removed', 'reference_url_removed', 'text_scrubbed']);
  ok('secrets: the rest of the text survives', r.variables.caption.includes('#ai') && r.variables.caption.includes('[removed]') && r.title === 'Deck for [removed]');
  eq('secrets: a link with a token in it is dropped, clean links stay', [r.tool_data.image_sources[0].photo_url, r.tool_data.image_sources[0].photographer_url, r.tool_data.image_sources[1].photo_url, r.source.reference_urls], [null, 'https://unsplash.com/@jane', 'https://images.example/ok.jpg', ['https://www.tiktok.com/@creator/video/7']]);
  ok('secrets: a creator handle or a web address is not mistaken for one', !C.scrubText('follow @tryiro at https://example.com/home/page #ai').scrubbed);
  eq('secrets: home folders on every system are cut', [FAKE.home, FAKE.mac, FAKE.win, '~/decks/a.json', 'see /root/x'].map((p) => C.scrubText(p).scrubbed), [true, true, true, true, true]);
  const out = (path) => base({ outputs: [{ path, sha256: sha('x'), bytes: 1, mime: 'image/jpeg' }] });
  eq('paths: an absolute, home, drive or parent path is refused', ['/tmp/slide.jpg', FAKE.home, '~/slide.jpg', 'C:\\slides\\a.jpg', '../outside/a.jpg', 'a/../../b.jpg', ''].map((p) => throws(() => C.buildSlideshowRecord(out(p)))), [true, true, true, true, true, true, true]);
  ok('paths: an output without a real checksum is refused', throws(() => C.buildSlideshowRecord(base({ outputs: [{ path: 'a.jpg', sha256: 'abc', bytes: 1, mime: 'image/jpeg' }] }))));
  ok('paths: a photo path outside the repository is refused', throws(() => C.buildSlideshowRecord(base({ imageSources: [{ slide: 'hook', kind: 'file', provider: null, photographer: null, photographer_url: null, photo_url: null, path: '/etc/passwd', licence: null }] }))));
  ok('secrets: extra tool data is checked too', throws(() => C.buildSlideshowRecord(base({ toolData: { note: FAKE.key } }))));
  let msg = '';
  try { C.buildSlideshowRecord(base({ toolData: { note: FAKE.key } })); } catch (e) { msg = e.message; }
  ok('secrets: the refusal names the field, not the value', msg.includes('tool_data.note') && cleanText(msg));
}

// ---- ids ----
{
  const id = C.newProductionId(NOW, '7 AI Prompts — That Make You Look', '7F3A2C');
  eq('id: tool, day, label, random suffix', id, 'slideshow-2026-12-09-7-ai-prompts-that-make-you-look-7f3a2c');
  eq('id: a dated deck slug does not repeat its date', C.newProductionId(NOW, '2026-11-08-prompts-more-senior', 'a95a12'), 'slideshow-2026-12-09-prompts-more-senior-a95a12');
  const long = C.newProductionId(NOW, 'x'.repeat(40) + ' ' + 'y'.repeat(200), 'abcdef');
  ok('id: always 8-120 characters of a-z, 0-9 and "-"', [id, long, C.newProductionId(NOW, '', ''), C.newProductionId(NOW, '日本語のタイトル', 'zz')].every((x) => /^[a-z0-9-]{8,120}$/.test(x) && C.isProductionId(x)));
  eq('id: nothing secret-shaped in the label reaches the id', [C.newProductionId(NOW, `notes for ${FAKE.email} in ${FAKE.mac}`, 'abcdef'), C.newProductionId(NOW, FAKE.key, 'abcdef')], ['slideshow-2026-12-09-notes-for-in-abcdef', 'slideshow-2026-12-09-abcdef']);
  ok('id: a different suffix is a different id', C.newProductionId(NOW, 'same', 'aaaaaa') !== C.newProductionId(NOW, 'same', 'bbbbbb'));
  eq('id: bad ids and revisions are refused', [
    throws(() => C.buildSlideshowRecord(base({ productionId: 'Short' }))), throws(() => C.buildSlideshowRecord(base({ productionId: 'has spaces in it' }))),
    throws(() => C.buildSlideshowRecord(base({ revision: 0 }))), throws(() => C.buildSlideshowRecord(base({ revision: 1.5 }))), throws(() => C.buildSlideshowRecord(base({ createdAt: 'not a date' }))),
  ], [true, true, true, true, true]);
}

// ---- the id ledger ----
{
  let n = 0;
  const makeId = () => `slideshow-2026-12-09-piece-${String(++n).padStart(6, '0')}`;
  const a1 = L.nextProduction({}, 'draft:d1', makeId, NOW);
  const a2 = L.nextProduction(a1.ledger, 'draft:d1', makeId, new Date(NOW.getTime() + 1000));
  const b1 = L.nextProduction(a2.ledger, 'draft:d2', makeId, NOW);
  eq('ledger: a new piece starts at revision 1', [a1.production_id, a1.revision], ['slideshow-2026-12-09-piece-000001', 1]);
  eq('ledger: the same piece keeps its id and the revision goes up', [a2.production_id, a2.revision], [a1.production_id, 2]);
  eq('ledger: another piece gets its own id', [b1.production_id, b1.revision], ['slideshow-2026-12-09-piece-000002', 1]);
  eq('ledger: the input is not changed', Object.keys(a1.ledger), ['draft:d1']);
  const store = new Map();
  const kv = { getItem: (k) => (store.has(k) ? store.get(k) : null), setItem: (k, v) => { store.set(k, v); } };
  ok('ledger: saved under its own key and read back', L.saveLedger(kv, b1.ledger) && JSON.stringify(L.loadLedger(kv)) === JSON.stringify(b1.ledger) && store.has(L.LEDGER_KEY));
  eq('ledger: junk in storage reads as empty', [L.parseLedger('{nope'), L.parseLedger('[1]'), L.parseLedger(null), L.parseLedger('{"a":{"production_id":1}}')], [{}, {}, {}, {}]);
  ok('ledger: a refused write is reported, not thrown', L.saveLedger({ getItem: () => null, setItem: () => { throw new Error('quota'); } }, b1.ledger) === false);
  let big = {};
  for (let i = 0; i < 305; i++) big = L.nextProduction(big, `deck:p:${i}`, makeId, new Date(NOW.getTime() + i * 1000)).ledger;
  ok('ledger: keeps the 300 most recent pieces', Object.keys(big).length === 300 && !('deck:p:0' in big) && 'deck:p:304' in big);
  const text = JSON.stringify(b1.ledger);
  ok('ledger: holds ids and counters only', Object.values(b1.ledger).every((e) => Object.keys(e).sort().join() === 'production_id,revision,updated_at') && cleanText(text));
}

// ---- export from the Studio page ----
const studioInput = (extra = {}) => ({
  jsonText: JSON.stringify(deckFixture()),
  preset: 'prompt_pack', caption: 'cap #ai', aspect: '9:16',
  draft: null, nativeTextOverlay: false, referenceUrl: '',
  slides: [
    { name: 'slide-01.jpg', bytes: new Uint8Array([0xff, 0xd8, 1, 2, 3]), mime: 'image/jpeg' },
    { name: 'slide-02.jpg', bytes: new Uint8Array([0xff, 0xd8, 4, 5]), mime: 'image/jpeg' },
    { name: 'slide-03.jpg', bytes: new Uint8Array([0xff, 0xd8, 6]), mime: 'image/jpeg' },
  ],
  slideBgs: {}, librarySources: {},
  chatStyle: 'chatgpt', mascot: 'bronze-waving',
  brand: { accent: '#00E5FF', background: '#000000', hasWatermark: false },
  audioNote: '', toolVersion: null, ledger: {}, now: NOW, randomHex: '7f3a2c', sha256: shaAsync,
  ...extra,
});
{
  const first = await S.buildStudioExportRecord(studioInput({
    draft: { id: 'd-abc', name: 'Monday prompt pack' }, referenceUrl: 'https://www.tiktok.com/@someone/video/9', toolVersion: '254f2f5', audioNote: 'use the trending sound',
    slideBgs: { hook: { type: 'media', mediaId: 'm1' }, 'prompt:0': { type: 'media', mediaId: 'm-gone' }, 'prompt:1': { type: 'url', url: 'https://images.example/own.jpg' }, cta: { type: 'url', url: 'data:image/png;base64,AAAA' } },
    librarySources: { m1: { provider: 'pexels', photographer: 'Jane Doe', photographerUrl: 'https://www.pexels.com/@jane', photoUrl: 'https://www.pexels.com/photo/1' } },
  }));
  const r = first.record;
  eq('studio: a saved draft names the piece', [first.pieceKey, r.title, r.production_id, r.revision], ['draft:d-abc', 'Monday prompt pack', 'slideshow-2026-12-09-monday-prompt-pack-7f3a2c', 1]);
  eq('studio: format, hook, caption, count, shape', [r.variables.format, r.variables.hook_text, r.variables.caption, r.variables.slide_count, r.variables.aspect_ratio], ['prompt_pack', '7 AI Prompts\nThat Make You Look\n10 Years More Senior & Calm', 'cap #ai', 3, '9:16']);
  eq('studio: every slide image with its checksum and size', r.outputs, studioInput().slides.map((s) => ({ path: s.name, sha256: sha(s.bytes), bytes: s.bytes.length, mime: 'image/jpeg' })));
  eq('studio: the clone source is the reference', r.source.reference_urls, ['https://www.tiktok.com/@someone/video/9']);
  eq('studio: build commit when the build knows it', r.tool_version, '254f2f5');
  eq('studio: sidebar choices win over the deck JSON', [r.tool_data.chat_style, r.tool_data.mascot], ['chatgpt', 'bronze-waving']);
  const by = Object.fromEntries(r.tool_data.image_sources.map((s) => [s.slide, s]));
  eq('studio: a library photo carries the origin the library stored', by.hook, { slide: 'hook', kind: 'library', provider: 'pexels', photographer: 'Jane Doe', photographer_url: 'https://www.pexels.com/@jane', photo_url: 'https://www.pexels.com/photo/1', path: null, licence: null });
  eq('studio: a photo no longer in the library has an unknown origin', by['prompt:0'], { slide: 'prompt:0', kind: 'library', provider: null, photographer: null, photographer_url: null, photo_url: null, path: null, licence: null });
  eq('studio: a pasted address and an inline image', [by['prompt:1'].kind, by['prompt:1'].photo_url, by.cta.kind, by.cta.photo_url], ['url', 'https://images.example/own.jpg', 'inline', null]);
  ok('studio: the licence is never filled in (the Studio does not store one)', r.tool_data.image_sources.every((s) => s.licence === null));
  ok('studio: the sound note is recorded as present, its words are not', r.tool_data.audio_note_present === true && !first.text.includes('trending sound') && r.variables.audio === null);
  eq('studio: nobody is named as the agent, nothing intended is assumed', [r.agent, r.intended, r.variables.language, r.variables.hook_type], [null, { platform: null, account: null }, null, null]);
  ok('studio: the text is the serialized record', first.text === C.serializeRecord(r) && JSON.parse(first.text).schema === 'growth-os.creative/v1');
  ok('studio: no absolute path in the record', !/"(\/|[A-Za-z]:\\\\|~)/.test(first.text));

  // Export the same draft again: same id, next revision, whatever changed.
  const again = await S.buildStudioExportRecord(studioInput({ draft: { id: 'd-abc', name: 'Renamed since' }, ledger: first.ledger, randomHex: 'ffffff', now: new Date(NOW.getTime() + 60000), jsonText: JSON.stringify({ ...deckFixture(), hook: { headline: 'a new hook' } }) }));
  eq('studio: re-export keeps the production id and raises the revision', [again.record.production_id, again.record.revision], [r.production_id, 2]);
  const third = await S.buildStudioExportRecord(studioInput({ draft: { id: 'd-abc', name: 'Renamed since' }, ledger: again.ledger, randomHex: '000000' }));
  eq('studio: and again', [third.record.production_id, third.record.revision], [r.production_id, 3]);
  eq('studio: created_at is the time of this revision', again.record.created_at, '2026-12-09T06:31:00Z');
  const other = await S.buildStudioExportRecord(studioInput({ draft: { id: 'd-other', name: 'Another' }, ledger: third.ledger, randomHex: 'abc123' }));
  ok('studio: another draft is another production', other.record.production_id !== r.production_id && other.record.revision === 1);

  // No draft: the piece is the format plus the opening slide.
  const loose1 = await S.buildStudioExportRecord(studioInput());
  const edited = deckFixture(); edited.prompts[0].title = '1. Edited body'; edited.cta.headline = 'changed';
  const loose2 = await S.buildStudioExportRecord(studioInput({ jsonText: JSON.stringify(edited), ledger: loose1.ledger, randomHex: 'bbbbbb' }));
  const newHook = await S.buildStudioExportRecord(studioInput({ jsonText: JSON.stringify({ ...deckFixture(), hook: { headline: 'something else' } }), ledger: loose2.ledger, randomHex: 'cccccc' }));
  const newFormat = await S.buildStudioExportRecord(studioInput({ preset: 'countdown', ledger: loose2.ledger, randomHex: 'dddddd' }));
  ok('studio: without a draft the title is null', loose1.record.title === null && /^deck:prompt_pack:[0-9a-f]{16}$/.test(loose1.pieceKey));
  eq('studio: without a draft, editing the body is the next revision of the same piece', [loose2.record.production_id, loose2.record.revision], [loose1.record.production_id, 2]);
  ok('studio: a different opening slide or format is a new production', newHook.record.production_id !== loose1.record.production_id && newHook.record.revision === 1 && newFormat.record.production_id !== loose1.record.production_id);
  eq('studio: a new id is named after the opening line', loose1.record.production_id, 'slideshow-2026-12-09-7-ai-prompts-that-make-you-look-10-years-more-senior-calm-7f3a2c');

  const native = await S.buildStudioExportRecord(studioInput({ nativeTextOverlay: true }));
  eq('studio: native text overlay -> hook_text null, flagged', [native.record.variables.hook_text, native.record.flags, native.record.tool_data.native_text_overlay], [null, ['hook_text_not_rendered'], true]);
  const broken = await S.buildStudioExportRecord(studioInput({ jsonText: '{ not json' }));
  eq('studio: an unreadable editor box still gives a record, with the deck fields null', [broken.record.variables.hook_text, broken.record.variables.format, broken.record.variables.slide_count, broken.record.tool_data.deck_json_valid, broken.record.tool_data.deck_slide_objects], [null, 'prompt_pack', 3, false, null]);
  const leaky = await S.buildStudioExportRecord(studioInput({
    caption: `mail ${FAKE.email} ${FAKE.key}`, draft: { id: 'd-x', name: `at ${FAKE.mac}` }, referenceUrl: `https://x.example/?t=${FAKE.jwt}`,
    slideBgs: { hook: { type: 'url', url: `https://cdn.example/a.jpg?sig=${FAKE.jwt}` } },
  }));
  ok('studio: nothing secret-shaped reaches the file or the id', cleanText(leaky.text) && leaky.record.production_id === 'slideshow-2026-12-09-at-7f3a2c' && leaky.record.flags.includes('text_scrubbed') && leaky.record.flags.includes('image_link_removed'));
}

// ---- the Studio page wiring (source checks; the page itself needs a browser) ----
{
  const app = src('App.tsx');
  const fn = app.slice(app.indexOf('async function handleDownloadImages()'), app.indexOf('// Fill the current template\'s JSON'));
  ok('page: the slide ZIP keeps its slide names, posting.txt and its file name', fn.includes('name: `slide-${pad(i + 1)}.jpg`') && fn.includes("name: 'posting.txt'") && fn.includes('downloadBlob(blob, `iro_${preset}_${timestampSlug()}.zip`)'));
  ok('page: the record is one extra file, added only when it could be built', /if \(record\) entries\.push\(\{ name: 'growthos\.json'/.test(fn));
  const helper = app.slice(app.indexOf('async function growthOsRecordFor('), app.indexOf('async function handleDownloadGrowthOsRecord()'));
  ok('page: a failed record is one warning and null, never an exception', /try \{[\s\S]*\} catch \(e\) \{\s*console\.warn\([^\n]*\);\s*return null;\s*\}/.test(helper));
  ok('page: no key or token state is handed to the record', !/anthropicKey|openaiKey|pexelsKey|unsplashKey|pixabayKey|ttToken|panelToken/i.test(helper));
  ok('page: the record modules make no network call and read no key', ['growthos/creativeRecord.ts', 'growthos/studioRecord.ts', 'growthos/ledger.ts'].every((f) => !/fetch\(|XMLHttpRequest|sendBeacon|GROWTH_OS_TOKEN|import\.meta\.env/.test(src(f))));
  // The ledger travels with a Studio backup and is not a secret.
  const B = await load('studioBackup/index.ts');
  const schema = B.studioSchema({ stateDefaults: {} });
  ok('page: the id ledger is carried by the Studio backup', schema.includeKey(L.LEDGER_KEY) && !schema.isSecretKey(L.LEDGER_KEY) && schema.strategy(L.LEDGER_KEY) === 'object-by-key');
}

// ---- a record next to a deck is not a deck ----
{
  const { buildReadyDecks } = await load('readyDecks.ts');
  const deck = JSON.stringify({ title: 'Real deck', ...deckFixture() });
  const record = C.serializeRecord(C.buildSlideshowRecord(base({ title: 'Real deck' })));
  const listed = buildReadyDecks({ '../../decks/2026-01-01-a.json': deck, '../../decks/2026-01-01-a.json.growthos.json': record, '../../decks/growthos.json': deck }, {});
  eq('decks: a .growthos.json record is not listed as a ready deck', listed.map((d) => d.slug), ['growthos', '2026-01-01-a']);
  ok('decks: the page does not bundle records', src('App.tsx').includes("import.meta.glob(['../../decks/*.json', '!../../decks/*.growthos.json']"));
  // Nothing was back-filled: the repository's decks folder holds no record.
  const folder = fileURLToPath(new URL('../../decks/', import.meta.url));
  eq('decks: no record has been generated for the existing decks', readdirSync(folder).filter((f) => f.endsWith('.growthos.json')), []);
}

// ---- the deck command ----
const SCRIPT = fileURLToPath(new URL('./growthos-deck.mjs', import.meta.url));
const TOKEN = 'gos_FAKE_agent_token_0005_hhhhhhhhhhhhhhhh';
function run(args, env = {}) {
  const clean = Object.fromEntries(Object.entries(process.env).filter(([k]) => !k.startsWith('GROWTH_OS_')));
  return new Promise((resolve) => {
    execFile(process.execPath, [SCRIPT, ...args], { env: { ...clean, ...env }, timeout: 60000 }, (err, stdout, stderr) => {
      resolve({ code: err ? (typeof err.code === 'number' ? err.code : 1) : 0, stdout, stderr });
    });
  });
}
// A stand-in Growth OS on 127.0.0.1 that answers with the given statuses in turn.
async function fakeGrowthOs(statuses) {
  const seen = [];
  const server = http.createServer((req, res) => {
    let body = '';
    req.on('data', (c) => { body += c; });
    req.on('end', () => {
      seen.push({ method: req.method, url: req.url, auth: req.headers.authorization, type: req.headers['content-type'], body });
      const status = statuses[Math.min(seen.length - 1, statuses.length - 1)];
      if (status === 302) { res.writeHead(302, { Location: 'http://127.0.0.1:1/elsewhere' }); res.end(); return; }
      res.writeHead(status, { 'Content-Type': 'application/json' });
      res.end(status === 200 ? JSON.stringify({ status: seen.length === 1 ? 'created' : 'unchanged', id: 'x' }) : '{}');
    });
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  return { seen, url: `http://127.0.0.1:${server.address().port}`, close: () => new Promise((r) => server.close(r)) };
}
{
  const root = mkdtempSync(join(tmpdir(), 'iro-growthos-repo-'));
  mkdirSync(join(root, 'decks'));
  const realDecks = fileURLToPath(new URL('../../decks/', import.meta.url));
  const realDeck = readdirSync(realDecks).filter((f) => f.endsWith('.json') && !f.endsWith('.growthos.json')).sort()[0];
  const slug = realDeck.replace(/\.json$/, '');
  for (const f of readdirSync(realDecks).filter((f) => f.startsWith(slug + '.'))) copyFileSync(join(realDecks, f), join(root, 'decks', f));
  const deckPath = join(root, 'decks', realDeck);
  const deckBytes = readFileSync(deckPath);
  const deck = JSON.parse(deckBytes);
  const recordPath = `${deckPath}.growthos.json`;
  const R = ['--root', root];

  const dry = await run([deckPath, ...R, '--dry-run']);
  ok('command: --dry-run prints the record and writes nothing', dry.code === 0 && JSON.parse(dry.stdout).schema === 'growth-os.creative/v1' && !existsSync(recordPath));

  const made = await run([deckPath, ...R]);
  const text1 = existsSync(recordPath) ? readFileSync(recordPath, 'utf8') : '{}';
  const rec1 = JSON.parse(text1);
  ok('command: writes <deck>.json.growthos.json next to the deck', made.code === 0 && /^created: decks\//.test(made.stdout) && rec1.schema === 'growth-os.creative/v1');
  eq('command: keys in the contract\'s order', [Object.keys(rec1), Object.keys(rec1.variables)], [TOP_KEYS, VARIABLE_KEYS]);
  eq('command: title, format, hook and caption come from the deck itself', [rec1.title, rec1.variables.format, rec1.variables.hook_text, rec1.variables.caption], [deck.title, deck.preset, C.hookTextOf(deck), deck.caption]);
  ok('command: the hook is the committed deck\'s real headline, tags removed', typeof rec1.variables.hook_text === 'string' && rec1.variables.hook_text.length > 10 && !/[<>]/.test(rec1.variables.hook_text));
  eq('command: a deck file was not rendered -> no slide count, no shape', [rec1.variables.slide_count, rec1.variables.aspect_ratio, rec1.tool_data.rendered], [null, null, false]);
  eq('command: nothing is assumed about who, where or what kind', [rec1.agent, rec1.workspace, rec1.variables.hook_type, rec1.variables.language, rec1.intended, rec1.source], [null, 'iro', null, null, { platform: null, account: null }, { finding_id: null, concept_id: null, reference_urls: [] }]);
  ok('command: the outputs are the deck and its cover, by repo-relative path and checksum', rec1.outputs.length === 2 && rec1.outputs[0].path === `decks/${realDeck}` && rec1.outputs[0].sha256 === sha(deckBytes) && rec1.outputs[0].bytes === deckBytes.length && /^decks\/.+\.cover\.(jpg|png|webp)$/.test(rec1.outputs[1].path));
  ok('command: no absolute path, temp folder or home folder in the file', !text1.includes(root) && !text1.includes(tmpdir()) && !/"(\/|~|[A-Za-z]:\\\\)/.test(text1));
  ok('command: outside a git checkout the tool version is null, not guessed', rec1.tool_version === null);
  ok('command: the id is named after the deck file', /^slideshow-\d{4}-\d{2}-\d{2}-[a-z0-9-]+-[0-9a-f]{6}$/.test(rec1.production_id) && rec1.revision === 1);

  const mtime = statSync(recordPath).mtimeMs;
  const same = await run([deckPath, ...R]);
  ok('command: run again with nothing changed -> file left alone', same.code === 0 && /^unchanged: /.test(same.stdout) && readFileSync(recordPath, 'utf8') === text1 && statSync(recordPath).mtimeMs === mtime);

  const told = await run([deckPath, ...R, '--aspect', '9:16', '--hook-type', 'list', '--language', 'en', '--finding', 'f_12', '--concept', 'c_34', '--reference', 'https://www.tiktok.com/@a/video/1', '--reference', 'https://www.tiktok.com/@b/video/2', '--platform', 'tiktok', '--account', 'tryiro'], { GROWTH_OS_AGENT: 'duet', GROWTH_OS_WORKSPACE: 'iro-test' });
  const rec2 = JSON.parse(readFileSync(recordPath, 'utf8'));
  eq('command: what it is told is recorded; same id, revision 2', [told.code, rec2.production_id, rec2.revision, rec2.agent, rec2.workspace, rec2.variables.aspect_ratio, rec2.variables.hook_type, rec2.variables.language, rec2.source, rec2.intended],
    [0, rec1.production_id, 2, 'duet', 'iro-test', '9:16', 'list', 'en', { finding_id: 'f_12', concept_id: 'c_34', reference_urls: ['https://www.tiktok.com/@a/video/1', 'https://www.tiktok.com/@b/video/2'] }, { platform: 'tiktok', account: 'tryiro' }]);

  // The deck changes: same production, next revision.
  const changed = { ...deck, caption: `${deck.caption || ''} #edited` };
  writeFileSync(deckPath, JSON.stringify(changed, null, 2));
  const upd = await run([deckPath, ...R]);
  const rec3 = JSON.parse(readFileSync(recordPath, 'utf8'));
  eq('command: an edited deck keeps the production id and raises the revision', [upd.code, /^updated: /.test(upd.stdout), rec3.production_id, rec3.revision, rec3.variables.caption, rec3.outputs[0].sha256], [0, true, rec1.production_id, 3, changed.caption, sha(readFileSync(deckPath))]);
  ok('command: the deck file itself is never rewritten', readFileSync(deckPath, 'utf8') === JSON.stringify(changed, null, 2));
  eq('command: only the record was added to the folder', readdirSync(join(root, 'decks')).sort(), [...readdirSync(realDecks).filter((f) => f.startsWith(slug + '.')), `${realDeck}.growthos.json`].sort());

  // Rendered slides in a folder: growthos.json goes inside it.
  const slidesIn = join(root, 'out', 'monday');
  mkdirSync(slidesIn, { recursive: true });
  const names = ['slide-01.jpg', 'slide-02.jpg', 'slide-10.jpg', 'notes.txt'];
  names.forEach((n, i) => writeFileSync(join(slidesIn, n), Buffer.from([0xff, 0xd8, i, i + 1, i + 2])));
  const sl = await run([deckPath, ...R, '--slides', slidesIn, '--aspect', '9:16']);
  const recS = existsSync(join(slidesIn, 'growthos.json')) ? JSON.parse(readFileSync(join(slidesIn, 'growthos.json'), 'utf8')) : { variables: {}, outputs: [], tool_data: {} };
  eq('command: --slides writes growthos.json inside the slide folder', [sl.code, /^created: out\/monday\/growthos\.json/.test(sl.stdout), recS.variables.slide_count, recS.tool_data.rendered], [0, true, 3, true]);
  eq('command: the slide images, in order, with checksums', recS.outputs, names.slice(0, 3).map((n) => ({ path: `out/monday/${n}`, sha256: sha(readFileSync(join(slidesIn, n))), bytes: 5, mime: 'image/jpeg' })));
  const sl2 = await run([deckPath, ...R, '--slides', slidesIn, '--aspect', '9:16']);
  writeFileSync(join(slidesIn, 'slide-02.jpg'), Buffer.from([0xff, 0xd8, 9, 9, 9, 9]));
  const sl3 = await run([deckPath, ...R, '--slides', slidesIn, '--aspect', '9:16']);
  const recS3 = JSON.parse(readFileSync(join(slidesIn, 'growthos.json'), 'utf8'));
  eq('command: slides rendered again -> same id, revision 2', [/^unchanged: /.test(sl2.stdout), sl3.code, recS3.production_id, recS3.revision, recS3.outputs[1].bytes], [true, 0, recS.production_id, 2, 6]);
  const outside = mkdtempSync(join(tmpdir(), 'iro-growthos-slides-'));
  writeFileSync(join(outside, 'slide-01.png'), Buffer.from([0x89, 0x50, 1]));
  const so = await run([deckPath, ...R, '--slides', outside]);
  const recO = JSON.parse(readFileSync(join(outside, 'growthos.json'), 'utf8'));
  ok('command: a slide folder outside the repository is listed by file name only', so.code === 0 && recO.outputs[0].path === 'slide-01.png' && recO.outputs[0].mime === 'image/png' && !JSON.stringify(recO).includes(outside));

  // Refusals: exit 1, nothing written.
  const before = readFileSync(recordPath, 'utf8');
  writeFileSync(join(root, 'decks', 'broken.json'), '{ nope');
  const elsewhere = mkdtempSync(join(tmpdir(), 'iro-growthos-else-'));
  writeFileSync(join(elsewhere, 'x.json'), JSON.stringify(deckFixture()));
  writeFileSync(join(root, 'decks', 'junk.json'), JSON.stringify(deckFixture()));
  writeFileSync(join(root, 'decks', 'junk.json.growthos.json'), 'not a record');
  const refusals = [
    await run([join(root, 'decks', 'broken.json'), ...R]),
    await run([join(root, 'decks', 'missing.json'), ...R]),
    await run([join(elsewhere, 'x.json'), ...R]),
    await run([recordPath, ...R]),
    await run([join(root, 'decks', 'junk.json'), ...R]),
    await run([deckPath, ...R, '--slides', join(root, 'no-such-folder')]),
    await run([deckPath, ...R, '--bogus']),
    await run([deckPath, ...R, '--aspect']),
    await run([]),
  ];
  eq('command: bad deck, deck outside the repository, a record passed as a deck, an unreadable existing record, bad arguments -> exit 1', refusals.map((r) => r.code), refusals.map(() => 1));
  ok('command: a refusal writes nothing', !existsSync(join(root, 'decks', 'broken.json.growthos.json')) && !existsSync(join(elsewhere, 'x.json.growthos.json')) && !existsSync(`${recordPath}.growthos.json`) && readFileSync(join(root, 'decks', 'junk.json.growthos.json'), 'utf8') === 'not a record' && readFileSync(recordPath, 'utf8') === before);
  ok('command: a refusal says why in one line', refusals.slice(0, 8).every((r) => /^growthos-deck: .+\n$/.test(r.stderr)));

  // Sending is off unless both variables are set.
  const quiet = await fakeGrowthOs([200]);
  const onlyUrl = await run([deckPath, ...R], { GROWTH_OS_URL: quiet.url });
  const onlyToken = await run([deckPath, ...R], { GROWTH_OS_TOKEN: TOKEN });
  const noSend = await run([deckPath, ...R, '--no-send'], { GROWTH_OS_URL: quiet.url, GROWTH_OS_TOKEN: TOKEN });
  const dryRun = await run([deckPath, ...R, '--dry-run'], { GROWTH_OS_URL: quiet.url, GROWTH_OS_TOKEN: TOKEN });
  eq('command: nothing is sent with only one variable, with --no-send, or on a dry run', [quiet.seen.length, onlyUrl.code, onlyToken.code, noSend.code, dryRun.code], [0, 0, 0, 0, 0]);

  const sent = await run([deckPath, ...R], { GROWTH_OS_URL: quiet.url + '/', GROWTH_OS_TOKEN: TOKEN });
  const onDisk = readFileSync(recordPath, 'utf8');
  eq('command: with both set, one POST to /api/v1/productions with the bearer token', quiet.seen.map((q) => [q.method, q.url, q.auth, q.type]), [['POST', '/api/v1/productions', `Bearer ${TOKEN}`, 'application/json']]);
  ok('command: the body is exactly the file', quiet.seen[0] && quiet.seen[0].body === onDisk && /sent to Growth OS: created/.test(sent.stdout));
  ok('command: the token is never printed or written', ![sent.stdout, sent.stderr, onDisk, noSend.stdout, dryRun.stdout].some((t) => t.includes(TOKEN)) && !onDisk.includes('gos_'));
  await quiet.close();

  const flaky = await fakeGrowthOs([503, 200]);
  const retried = await run([deckPath, ...R], { GROWTH_OS_URL: flaky.url, GROWTH_OS_TOKEN: TOKEN });
  eq('command: a 5xx is retried once', [flaky.seen.length, retried.code, /sent to Growth OS/.test(retried.stdout)], [2, 0, true]);
  await flaky.close();

  const down = await fakeGrowthOs([500]);
  const failed = await run([deckPath, ...R], { GROWTH_OS_URL: down.url, GROWTH_OS_TOKEN: TOKEN });
  eq('command: two failures -> one warning line, exit 0, file intact', [down.seen.length, failed.code, failed.stderr.trim().split('\n').length, /^warning: record not sent/.test(failed.stderr), readFileSync(recordPath, 'utf8') === onDisk], [2, 0, 1, true, true]);
  await down.close();

  const denied = await fakeGrowthOs([401]);
  const refused = await run([deckPath, ...R], { GROWTH_OS_URL: denied.url, GROWTH_OS_TOKEN: TOKEN });
  eq('command: a 4xx is not retried; warning, exit 0', [denied.seen.length, refused.code, /answered 401/.test(refused.stderr), refused.stderr.includes(TOKEN)], [1, 0, true, false]);
  await denied.close();

  const bounce = await fakeGrowthOs([302]);
  const bounced = await run([deckPath, ...R], { GROWTH_OS_URL: bounce.url, GROWTH_OS_TOKEN: TOKEN, GROWTH_OS_TIMEOUT_MS: '2000' });
  ok('command: a redirect is not followed with the token', bounced.code === 0 && /^warning: record not sent/.test(bounced.stderr) && bounce.seen.every((q) => q.url === '/api/v1/productions'));
  await bounce.close();

  const gone = await run([deckPath, ...R], { GROWTH_OS_URL: 'http://127.0.0.1:9', GROWTH_OS_TOKEN: TOKEN, GROWTH_OS_TIMEOUT_MS: '2000' });
  ok('command: Growth OS unreachable -> warning, exit 0', gone.code === 0 && /could not be reached|did not answer/.test(gone.stderr));
  const plain = await run([deckPath, ...R], { GROWTH_OS_URL: 'http://growth-os.invalid', GROWTH_OS_TOKEN: TOKEN });
  ok('command: the token is not sent over plain http to another machine', plain.code === 0 && /must be an https address/.test(plain.stderr) && !plain.stderr.includes(TOKEN));
}

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
