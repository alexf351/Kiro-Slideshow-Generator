#!/usr/bin/env node
// Writes the Growth OS creative record ("growth-os.creative/v1") for a deck.
//
//   node app/scripts/growthos-deck.mjs decks/<slug>.json
//       -> decks/<slug>.json.growthos.json       (the deck itself, not rendered)
//   node app/scripts/growthos-deck.mjs decks/<slug>.json --slides out/<slug>
//       -> out/<slug>/growthos.json              (the rendered slide images)
//
// It only reads the deck (and the slide folder) and writes that one file.
// It changes no deck, renders nothing and posts nothing to any social
// account. Run it for a deck you just made; it is not meant for filling in
// records for old decks.
//
// Same deck again: the record keeps its production_id. If anything in the
// record changed, revision goes up by one; if nothing changed, the file is
// left alone.
//
// Only what is known for certain is filled in. Tell it more with flags:
//   --aspect 9:16        how the slides were rendered
//   --hook-type <name>   --language <code>
//   --finding <id>       --concept <id>        Growth OS ids
//   --reference <url>    a reference post (repeatable)
//   --platform <name>    --account <name>      where it is meant to go
//   --dry-run            print the record; write nothing, send nothing
//   --no-send            never send, even when the two variables below are set
//
// Environment:
//   GROWTH_OS_WORKSPACE  workspace name (default "iro")
//   GROWTH_OS_AGENT      who ran this, e.g. "duet" (left null when unset)
//   GROWTH_OS_URL + GROWTH_OS_TOKEN
//       when BOTH are set the record is also sent to
//       {GROWTH_OS_URL}/api/v1/productions (10 s timeout, one retry). A send
//       that fails is one warning line; the file is still written and the
//       exit code stays 0. The token is never printed.
//
// Exit code: 0 when the record was written (or was already up to date),
// 1 when the deck could not be read or the arguments are wrong.

import { existsSync, mkdtempSync, readFileSync, readdirSync, renameSync, statSync, writeFileSync, rmSync } from 'node:fs';
import { createHash, randomBytes } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { basename, dirname, extname, isAbsolute, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const MIME = { '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.png': 'image/png', '.webp': 'image/webp', '.json': 'application/json' };
const IMAGE = /\.(jpe?g|png|webp)$/i;

class UsageError extends Error {}

function parseArgs(argv) {
  const opts = { references: [] };
  const values = { '--slides': 'slides', '--aspect': 'aspect', '--hook-type': 'hookType', '--language': 'language', '--finding': 'finding', '--concept': 'concept', '--platform': 'platform', '--account': 'account', '--root': 'root' };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--dry-run') opts.dryRun = true;
    else if (a === '--no-send') opts.noSend = true;
    else if (a === '--help' || a === '-h') opts.help = true;
    else if (a === '--reference' || a in values) {
      const v = argv[++i];
      if (v === undefined || v.startsWith('--')) throw new UsageError(`${a} needs a value`);
      if (a === '--reference') opts.references.push(v); else opts[values[a]] = v;
    } else if (a.startsWith('--')) throw new UsageError(`unknown option ${a}`);
    else if (opts.deck) throw new UsageError('give one deck file');
    else opts.deck = a;
  }
  return opts;
}

// The record builder is the app's own TypeScript module, bundled the same
// way the test scripts do it.
async function loadBuilder() {
  const { default: esbuild } = await import('esbuild');
  const out = await esbuild.build({
    entryPoints: [join(HERE, '../src/growthos/creativeRecord.ts')],
    bundle: true, platform: 'node', format: 'esm', write: false, logLevel: 'silent',
  });
  const dir = mkdtempSync(join(tmpdir(), 'growthos-deck-'));
  const file = join(dir, 'creativeRecord.mjs');
  writeFileSync(file, out.outputFiles[0].text);
  try { return await import(pathToFileURL(file).href); } finally { rmSync(dir, { recursive: true, force: true }); }
}

// A path inside the repository, with forward slashes; null when outside it.
function inRepo(root, file) {
  const rel = relative(root, file);
  if (!rel || rel.startsWith('..') || isAbsolute(rel)) return null;
  return rel.split(sep).join('/');
}

function fileOutput(file, path) {
  const bytes = readFileSync(file);
  return { path, sha256: createHash('sha256').update(bytes).digest('hex'), bytes: bytes.length, mime: MIME[extname(file).toLowerCase()] || 'application/octet-stream' };
}

// The short commit of this repository, when git can say so quickly.
function shortCommit(root) {
  try {
    const out = execFileSync('git', ['-C', root, 'rev-parse', '--short=7', 'HEAD'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], timeout: 3000 }).trim();
    return /^[0-9a-f]{7,40}$/.test(out) ? out : null;
  } catch {
    return null;
  }
}

function readExisting(file, lib) {
  if (!existsSync(file)) return null;
  let rec;
  try { rec = JSON.parse(readFileSync(file, 'utf8')); } catch { rec = null; }
  if (!rec || rec.schema !== lib.CREATIVE_SCHEMA || !lib.isProductionId(rec.production_id) || !Number.isInteger(rec.revision) || rec.revision < 1) {
    throw new UsageError(`${basename(file)} exists but is not a readable ${lib.CREATIVE_SCHEMA} record. Fix or remove it, then run again.`);
  }
  return rec;
}

// Local addresses may use http (a Growth OS on this machine); anything else
// must be https so the token never travels in the clear.
function sendTarget(base) {
  let url;
  try { url = new URL(base); } catch { return null; }
  const local = url.hostname === 'localhost' || url.hostname === '127.0.0.1' || url.hostname === '[::1]';
  if (url.protocol !== 'https:' && !(url.protocol === 'http:' && local)) return null;
  if (url.username || url.password) return null;
  return new URL(url.pathname.replace(/\/+$/, '') + '/api/v1/productions', url);
}

async function send(text, base, token, warn) {
  const target = sendTarget(base);
  if (!target) { warn('warning: GROWTH_OS_URL must be an https address (http only for localhost); record not sent'); return null; }
  const timeout = Number(process.env.GROWTH_OS_TIMEOUT_MS) > 0 ? Number(process.env.GROWTH_OS_TIMEOUT_MS) : 10000;
  let why = '';
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const res = await fetch(target, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: text,
        redirect: 'error', // never carry the token to another address
        signal: AbortSignal.timeout(timeout),
      });
      if (res.status >= 500) { why = `it answered ${res.status}`; continue; }
      if (!res.ok) { why = `it answered ${res.status}`; break; }
      const body = await res.json().catch(() => null);
      const status = body && typeof body.status === 'string' && /^(created|updated|unchanged)$/.test(body.status) ? body.status : 'accepted';
      return status;
    } catch (e) {
      why = e && e.name === 'TimeoutError' ? 'it did not answer in time' : 'it could not be reached';
    }
  }
  warn(`warning: record not sent to Growth OS at ${target.host} (${why}); the file is written and can be sent again later`);
  return null;
}

export async function main(argv, env = process.env, io = { out: (s) => console.log(s), warn: (s) => console.warn(s) }) {
  const opts = parseArgs(argv);
  if (opts.help || !opts.deck) {
    // The comment block at the top of this file is the help text.
    const lines = readFileSync(fileURLToPath(import.meta.url), 'utf8').split('\n').slice(1);
    io.out(lines.slice(0, lines.findIndex((l) => !l.startsWith('//'))).map((l) => l.replace(/^\/\/ ?/, '')).join('\n'));
    return opts.help ? 0 : 1;
  }
  const root = resolve(opts.root || join(HERE, '../..'));
  const deckFile = resolve(opts.deck);
  const deckRel = inRepo(root, deckFile);
  if (!deckRel) throw new UsageError(`the deck must be inside the repository (${basename(root)}/), so its path can be written relative to it`);
  if (deckFile.endsWith('.growthos.json')) throw new UsageError('that is a Growth OS record, not a deck');

  let deck;
  try { deck = JSON.parse(readFileSync(deckFile, 'utf8')); } catch (e) { throw new UsageError(`cannot read the deck: ${e.code === 'ENOENT' ? 'no such file' : 'it is not valid JSON'}`); }
  if (!deck || typeof deck !== 'object' || Array.isArray(deck)) throw new UsageError('the deck must be a JSON object');

  const lib = await loadBuilder();
  const deckDirRel = dirname(deckRel) === '.' ? '' : dirname(deckRel);
  const slug = basename(deckFile).replace(/\.json$/i, '');

  // What the record describes: the rendered slide images when a folder is
  // given, otherwise the deck file (and its cover photo, if it has one).
  let outputs, target, slideCount = null, slidesRel = null;
  const cover = readdirSync(dirname(deckFile)).filter((f) => f.startsWith(`${slug}.cover.`) && IMAGE.test(f)).sort()[0] || null;
  const coverRel = cover ? [deckDirRel, cover].filter(Boolean).join('/') : null;
  if (opts.slides) {
    const dir = resolve(opts.slides);
    if (!existsSync(dir) || !statSync(dir).isDirectory()) throw new UsageError('--slides must be a folder of slide images');
    const images = readdirSync(dir).filter((f) => IMAGE.test(f)).sort((a, b) => a.localeCompare(b, 'en', { numeric: true }));
    if (!images.length) throw new UsageError('--slides has no .jpg, .png or .webp images in it');
    slidesRel = inRepo(root, dir);
    // Inside the repository: repo-relative paths. Elsewhere: paths relative
    // to the slide folder itself, where growthos.json sits.
    outputs = images.map((f) => fileOutput(join(dir, f), slidesRel ? `${slidesRel}/${f}` : f));
    slideCount = images.length;
    target = join(dir, 'growthos.json');
  } else {
    outputs = [fileOutput(deckFile, deckRel)];
    if (cover) outputs.push(fileOutput(join(dirname(deckFile), cover), coverRel));
    target = `${deckFile}.growthos.json`;
  }

  const existing = readExisting(target, lib);
  const now = new Date();
  const build = (productionId, revision, createdAt, toolVersion) => lib.buildSlideshowRecord({
    productionId, revision, createdAt, toolVersion,
    workspace: env.GROWTH_OS_WORKSPACE || null,
    agent: env.GROWTH_OS_AGENT || null,
    title: typeof deck.title === 'string' ? deck.title : null,
    deck,
    caption: typeof deck.caption === 'string' ? deck.caption : null,
    aspectRatio: opts.aspect || null,
    slideCount,
    hookType: opts.hookType || null,
    language: opts.language || null,
    findingId: opts.finding || null,
    conceptId: opts.concept || null,
    referenceUrls: opts.references,
    platform: opts.platform || null,
    account: opts.account || null,
    outputs,
    imageSources: lib.deckImageSources(deck, deckDirRel),
    toolData: {
      deck_path: deckRel,
      cover_path: coverRel,
      // false: this record describes a deck file that this command did not
      // render. true: it lists slide images that were handed to it.
      rendered: slideCount !== null,
    },
  });

  let record, state;
  if (existing) {
    // Same content as last time (apart from the date and the tool's commit)?
    const same = build(existing.production_id, existing.revision, existing.created_at, existing.tool_version);
    if (lib.serializeRecord(same) === lib.serializeRecord(existing)) { record = existing; state = 'unchanged'; }
    else { record = build(existing.production_id, existing.revision + 1, now, shortCommit(root)); state = 'updated'; }
  } else {
    record = build(lib.newProductionId(now, slug, randomBytes(3).toString('hex')), 1, now, shortCommit(root));
    state = 'created';
  }
  const text = lib.serializeRecord(record);
  const shown = inRepo(root, target) || basename(target);

  if (opts.dryRun) { io.out(text.trimEnd()); return 0; }
  if (state !== 'unchanged') {
    const tmp = `${target}.tmp-${process.pid}`;
    writeFileSync(tmp, text);
    renameSync(tmp, target);
  }
  io.out(`${state}: ${shown} (${record.production_id}, revision ${record.revision})`);

  if (!opts.noSend && env.GROWTH_OS_URL && env.GROWTH_OS_TOKEN) {
    const status = await send(text, env.GROWTH_OS_URL, env.GROWTH_OS_TOKEN, io.warn);
    if (status) io.out(`sent to Growth OS: ${status}`);
  }
  return 0;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main(process.argv.slice(2)).then(
    (code) => { process.exitCode = code; },
    (e) => {
      console.error(e instanceof UsageError ? `growthos-deck: ${e.message}` : `growthos-deck: ${e && e.message ? e.message : 'failed'}`);
      process.exitCode = 1;
    },
  );
}
