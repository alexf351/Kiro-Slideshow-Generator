// Growth OS creative metadata, version 1 (schema "growth-os.creative/v1").
//
// One small JSON record per finished slideshow, saying which creative
// choices went into it. This file is the pure builder: Studio state in,
// record out. It reads nothing from the browser or the disk and posts
// nothing; callers write the record next to the slides.
//
// Rules it enforces (from the contract):
//   - Unknown stays unknown: a field the Studio does not know for certain is
//     null. Nothing is inferred from a file name, a URL host or a default.
//   - No secrets, no personal data: key-like strings, e-mail addresses and
//     home-directory paths never appear; output paths must be relative.
//   - Stable id: production_id is made once per piece; a re-export keeps it
//     and raises revision (see nextProduction in ledger.ts).

export const CREATIVE_SCHEMA = 'growth-os.creative/v1';

export type CreativeOutput = { path: string; sha256: string; bytes: number; mime: string };

// Where a slide's photo came from, as far as the Studio recorded it. The
// Studio stores the provider and photographer for stock photos it fetched;
// it does not store a licence, so `licence` is always null here.
export type ImageSource = {
  slide: string;                 // slide key ("hook", "prompt:0", "cta", ...)
  kind: 'library' | 'url' | 'file' | 'inline';
  provider: string | null;
  photographer: string | null;
  photographer_url: string | null;
  photo_url: string | null;      // the photo's page (library) or the image URL (url)
  path: string | null;           // repo-relative path, for kind "file"
  licence: null;
};

export type CreativeRecord = {
  schema: typeof CREATIVE_SCHEMA;
  production_id: string;
  revision: number;
  tool: 'slideshow';
  tool_version: string | null;
  kind: 'slideshow';
  workspace: string;
  created_at: string;
  title: string | null;
  agent: string | null;
  variables: {
    hook_text: string | null;
    hook_type: string | null;
    format: string | null;
    template_id: string | null;
    persona: string | null;
    voice: null;
    gameplay_footage: null;
    app_clips: null;
    audio: null;
    caption_style: string | null;
    caption: string | null;
    duration_seconds: null;
    slide_count: number | null;
    aspect_ratio: string | null;
    language: string | null;
  };
  cost: { estimated_usd: null; items: [] };
  source: { finding_id: string | null; concept_id: string | null; reference_urls: string[] };
  intended: { platform: string | null; account: string | null };
  outputs: CreativeOutput[];
  flags: string[];
  tool_data: Record<string, unknown>;
};

export type SlideshowRecordInput = {
  productionId: string;
  revision: number;
  createdAt: Date | string;
  toolVersion?: string | null;
  workspace?: string | null;
  agent?: string | null;
  // The label the Studio already has for this piece (a draft name, a deck
  // file's "title"). Not derived from the hook.
  title?: string | null;
  // The deck: the JSON in the editor box, parsed.
  deck: unknown;
  // The format the Studio rendered with. Falls back to the deck's own
  // "preset" field; null when neither says.
  preset?: string | null;
  caption?: string | null;
  aspectRatio?: string | null;
  // Number of slide images actually rendered. Leave null when nothing was
  // rendered (a deck file on its own): the engine decides the real count.
  slideCount?: number | null;
  // True when the Studio rendered the hook slide without its text (the
  // "native text overlay" switch): then no hook text was rendered.
  hookTextNotRendered?: boolean;
  // Only when the caller was told these (a spec field, a command-line flag).
  hookType?: string | null;
  language?: string | null;
  findingId?: string | null;
  conceptId?: string | null;
  referenceUrls?: string[];
  platform?: string | null;
  account?: string | null;
  outputs?: CreativeOutput[];
  flags?: string[];
  imageSources?: ImageSource[] | null;
  toolData?: Record<string, unknown>;
};

const isObj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v);

const ENTITIES: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' };

// A slide's HTML string as the text a viewer reads: <br> is a line break,
// other tags vanish, entities are decoded. Nothing else is changed (case,
// punctuation and emoji stay exactly as written).
export function renderedText(html: string): string {
  const text = html
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<[^>]*>/g, '')
    .replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (whole, name: string) => {
      const n = name.toLowerCase();
      if (n[0] === '#') {
        const code = n[1] === 'x' ? parseInt(n.slice(2), 16) : parseInt(n.slice(1), 10);
        return Number.isFinite(code) && code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : whole;
      }
      return n in ENTITIES ? ENTITIES[n] : whole;
    });
  return text
    .split('\n')
    .map((line) => line.replace(/[ \t ]+/g, ' ').trim())
    .filter((line) => line !== '')
    .join('\n');
}

// The first slide's headline. Every Studio format opens with the `hook`
// object: its `headline` (a string, or a list of lines in the stacked
// formats) or, in Pain Story, its `text`. Null when the deck has no hook.
export function hookTextOf(deck: unknown): string | null {
  if (!isObj(deck) || !isObj(deck.hook)) return null;
  const raw = deck.hook.headline ?? deck.hook.text;
  const lines = Array.isArray(raw) ? raw.filter((x): x is string => typeof x === 'string') : typeof raw === 'string' ? [raw] : [];
  const text = lines.map(renderedText).filter(Boolean).join('\n');
  return text || null;
}

// Slide-like objects in a deck, with the same keys the Studio's sidebar uses
// for the hook and the closing slide; list items are "<field>[<index>]".
function slideObjects(deck: Record<string, unknown>): { key: string; slide: Record<string, unknown> }[] {
  const out: { key: string; slide: Record<string, unknown> }[] = [];
  if (isObj(deck.hook)) out.push({ key: 'hook', slide: deck.hook });
  for (const [field, value] of Object.entries(deck)) {
    if (field === 'hook' || field === 'cta' || !Array.isArray(value)) continue;
    value.forEach((item, i) => { if (isObj(item)) out.push({ key: `${field}[${i}]`, slide: item }); });
  }
  if (isObj(deck.cta)) out.push({ key: 'cta', slide: deck.cta });
  return out;
}

// How many slide-like objects the deck JSON holds. This is the number the
// Ready decks list shows; it is not the rendered slide count.
export function deckSlideObjectCount(deck: unknown): number | null {
  return isObj(deck) ? slideObjects(deck).length : null;
}

// Photos named in the deck JSON itself (a slide's "bg"). `relDir` is the
// deck file's folder relative to the repo root, for "./photo.jpg" entries.
export function deckImageSources(deck: unknown, relDir: string | null = null): ImageSource[] {
  if (!isObj(deck)) return [];
  const out: ImageSource[] = [];
  const base = { provider: null, photographer: null, photographer_url: null, licence: null } as const;
  for (const { key, slide } of slideObjects(deck)) {
    const bg = slide.bg;
    if (typeof bg !== 'string' || !bg) continue;
    if (/^data:/i.test(bg)) out.push({ slide: key, kind: 'inline', ...base, photo_url: null, path: null });
    else if (/^https?:\/\//i.test(bg)) out.push({ slide: key, kind: 'url', ...base, photo_url: bg, path: null });
    else if (bg.startsWith('./') && relDir !== null) out.push({ slide: key, kind: 'file', ...base, photo_url: null, path: joinRel(relDir, bg.slice(2)) });
  }
  return out;
}

function joinRel(dir: string, file: string): string {
  return [dir.replace(/\\/g, '/').replace(/^\.\/|\/$/g, ''), file].filter(Boolean).join('/');
}

// ----------------------------------------------------- safety of strings

const EMAIL = /[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)+/g;
// Shapes of real credentials: provider key prefixes, bearer headers, JWTs.
const KEYLIKE = /\b(?:sk|pk|rk)-[A-Za-z0-9_-]{16,}|\bBearer\s+[A-Za-z0-9._~+/-]{16,}=*|\beyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{6,}|\bact\.[A-Za-z0-9_-]{20,}|\bgh[pousr]_[A-Za-z0-9]{20,}/g;
// Only at the start of a path (start of text, or after a space, quote or
// separator), so "/home/..." inside a web address is left alone. Written
// with a captured prefix instead of a lookbehind: older Safari has none.
const HOME_PATH = /(^|[\s"'=(:,;])(?:\/(?:home|Users)\/[^\s/"']+|\/root(?=\/|$|[\s"'])|[A-Za-z]:\\Users\\[^\s\\"']+|~\/)[^\s"']*/g;

// Free text the creator wrote (title, caption, hook) can contain anything.
// Anything shaped like a credential, an e-mail address or a home folder is
// cut out and the record is flagged, so the rest of the record still ships.
export function scrubText(value: string): { text: string; scrubbed: boolean } {
  let scrubbed = false;
  const text = value
    .replace(KEYLIKE, () => { scrubbed = true; return '[removed]'; })
    .replace(EMAIL, () => { scrubbed = true; return '[removed]'; })
    .replace(HOME_PATH, (_whole, before: string) => { scrubbed = true; return `${before}[removed]`; });
  return { text, scrubbed };
}

// An output or photo path: relative, forward slashes, no way up or out.
export function relativePath(path: string): string {
  const p = path.replace(/\\/g, '/').replace(/^\.\//, '');
  if (!p || p.startsWith('/') || p.startsWith('~') || /^[A-Za-z]:/.test(p) || p.split('/').includes('..')) {
    throw new Error('creative record: output paths must be relative to the repository (or bundle) root');
  }
  return p;
}

const ID = /^[a-z0-9-]{8,120}$/;

export function slugify(text: string, max = 60): string {
  return text
    .normalize('NFKD')
    .replace(/<[^>]*>/g, ' ')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, max)
    .replace(/-+$/g, '');
}

// "slideshow-2026-12-09-7-ai-prompts-7f3a2c". `suffix` is six random hex
// characters supplied by the caller (so this stays pure and testable).
export function newProductionId(date: Date, label: string, suffix: string): string {
  const day = date.toISOString().slice(0, 10);
  // The label is something a person typed (a draft name, an opening line):
  // anything secret-shaped is cut before it can become part of the id. A
  // deck slug often starts with its own date; do not repeat it.
  const slug = slugify(scrubText(label).text.replace(/\[removed\]/g, ' ')).replace(/^\d{4}-\d{2}-\d{2}-?/, '');
  const hex = suffix.toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 12) || '000000';
  const id = ['slideshow', day, slug, hex].filter(Boolean).join('-');
  return id.length > 120 ? ['slideshow', day, slug.slice(0, 120 - 22 - hex.length).replace(/-+$/g, ''), hex].filter(Boolean).join('-') : id;
}

export function isProductionId(v: unknown): v is string {
  return typeof v === 'string' && ID.test(v);
}

const str = (v: unknown): string | null => (typeof v === 'string' && v.trim() !== '' ? v : null);

export function buildSlideshowRecord(input: SlideshowRecordInput): CreativeRecord {
  if (!isProductionId(input.productionId)) throw new Error('creative record: production_id must be 8-120 characters of a-z, 0-9 and "-"');
  if (!Number.isInteger(input.revision) || input.revision < 1) throw new Error('creative record: revision must be an integer of 1 or more');
  const created = input.createdAt instanceof Date ? input.createdAt : new Date(input.createdAt);
  if (Number.isNaN(created.getTime())) throw new Error('creative record: created_at is not a date');

  const deck = isObj(input.deck) ? input.deck : null;
  const flags = new Set<string>(input.flags || []);
  const free = (v: unknown): string | null => {
    const s = str(v);
    if (s === null) return null;
    const { text, scrubbed } = scrubText(s);
    if (scrubbed) flags.add('text_scrubbed');
    return text;
  };

  const preset = str(input.preset) ?? str(deck?.preset);
  const hookRendered = input.hookTextNotRendered !== true;
  if (!hookRendered) flags.add('hook_text_not_rendered');
  const hook = hookRendered ? hookTextOf(deck) : null;
  // Two formats (meme panels, app ratings) open without a hook slide.
  if (deck && !isObj(deck.hook)) flags.add('no_hook_slide');

  const outputs = (input.outputs || []).map((o) => {
    if (!/^[0-9a-f]{64}$/.test(o.sha256) || !Number.isInteger(o.bytes) || o.bytes < 0) throw new Error('creative record: an output needs a sha256 and a byte count');
    return { path: relativePath(o.path), sha256: o.sha256, bytes: o.bytes, mime: o.mime };
  });

  const sources = input.imageSources === undefined ? null : input.imageSources;
  // A photo link that carries something secret-shaped (a signed URL, an
  // address with an e-mail in it) is dropped, not shipped half-cleaned.
  const link = (v: string | null): string | null => {
    if (v === null) return null;
    if (!/^https?:\/\//i.test(v) || scrubText(v).scrubbed) { flags.add('image_link_removed'); return null; }
    return v;
  };
  const toolData: Record<string, unknown> = {
    // The deck's "platform" is the chat style drawn on the slides (Claude or
    // ChatGPT look), not a social network. It is kept here, never in
    // intended.platform.
    chat_style: str(deck?.platform),
    mascot: str(deck?.mascot),
    hook_text_rendered: hookRendered,
    deck_slide_objects: deckSlideObjectCount(deck),
    image_sources: sources === null ? null : sources.map((s) => ({
      slide: s.slide,
      kind: s.kind,
      provider: str(s.provider),
      photographer: free(s.photographer),
      photographer_url: link(s.photographer_url),
      photo_url: link(s.photo_url),
      path: s.path === null ? null : relativePath(s.path),
      licence: null,
    })),
    ...(input.toolData || {}),
  };

  const record: CreativeRecord = {
    schema: CREATIVE_SCHEMA,
    production_id: input.productionId,
    revision: input.revision,
    tool: 'slideshow',
    tool_version: str(input.toolVersion),
    kind: 'slideshow',
    workspace: str(input.workspace) || 'iro',
    created_at: created.toISOString().replace(/\.\d{3}Z$/, 'Z'),
    title: free(input.title),
    agent: str(input.agent),
    variables: {
      hook_text: free(hook),
      hook_type: str(input.hookType),
      // The Studio's own name for a format is its preset key ("prompt_pack").
      // A preset is also the template a deck starts from, so both fields
      // carry it.
      format: preset,
      template_id: preset,
      persona: null,
      voice: null,
      gameplay_footage: null,
      app_clips: null,
      audio: null,
      caption_style: null,
      caption: free(input.caption),
      duration_seconds: null,
      slide_count: Number.isInteger(input.slideCount) && (input.slideCount as number) > 0 ? (input.slideCount as number) : null,
      aspect_ratio: str(input.aspectRatio),
      language: str(input.language),
    },
    cost: { estimated_usd: null, items: [] },
    source: {
      finding_id: str(input.findingId),
      concept_id: str(input.conceptId),
      reference_urls: (input.referenceUrls || []).filter((u) => {
        if (typeof u !== 'string' || !/^https?:\/\//i.test(u)) return false;
        if (scrubText(u).scrubbed) { flags.add('reference_url_removed'); return false; }
        return true;
      }),
    },
    intended: { platform: str(input.platform), account: str(input.account) },
    outputs,
    flags: [],
    tool_data: toolData,
  };
  record.flags = Array.from(flags).sort();
  assertClean(record);
  return record;
}

// Last line of defence: no string anywhere in the record may look like a
// credential, an e-mail address or a home-directory path. Photo URLs are
// checked too (a signed URL with a token in it would be caught here).
export function assertClean(record: unknown): void {
  const walk = (v: unknown, where: string) => {
    if (typeof v === 'string') {
      if (scrubText(v).scrubbed) throw new Error(`creative record: ${where} looks like a secret, an e-mail address or a home-directory path`);
    } else if (Array.isArray(v)) v.forEach((x, i) => walk(x, `${where}[${i}]`));
    else if (isObj(v)) for (const [k, x] of Object.entries(v)) walk(x, `${where}.${k}`);
  };
  walk(record, 'record');
}

// The file text: UTF-8, 2-space indent, keys in the contract's order.
export function serializeRecord(record: CreativeRecord): string {
  return JSON.stringify(record, null, 2) + '\n';
}
