// The Growth OS record for a slideshow exported from the Studio page.
//
// App.tsx hands over what it has on screen at export time (the deck JSON, the
// format, the caption, the slide images it just captured) and gets back the
// record text to put next to the slides, plus the updated id ledger. No
// browser API is touched here except Web Crypto for the checksums, so the
// same function runs in the tests.

import {
  buildSlideshowRecord, deckImageSources, newProductionId, renderedText, serializeRecord,
  type CreativeOutput, type CreativeRecord, type ImageSource,
} from './creativeRecord';
import { nextProduction, type Ledger } from './ledger';

// What the media library stores about a photo's origin (mediaBank.ts).
export type LibrarySource = { provider?: string; photographer?: string; photographerUrl?: string; photoUrl?: string };

// A background the user chose for a slide in the Studio (App.tsx SlideBg).
export type ChosenBackground = { type: 'media'; mediaId: string } | { type: 'url'; url: string };

export type StudioExportInput = {
  jsonText: string;                 // the editor box
  preset: string;                   // the format the Studio rendered with
  caption: string;
  aspect: string;                   // "9:16", "4:5", ...
  // The saved draft the open deck belongs to, when there is one.
  draft: { id: string; name: string } | null;
  // "Native text overlay" switch: hook and closing slide rendered without text.
  nativeTextOverlay: boolean;
  // The TikTok post this deck was cloned from, when it was.
  referenceUrl: string;
  // The slide images, in order, exactly as written to the bundle.
  slides: { name: string; bytes: Uint8Array; mime: string }[];
  slideBgs: Record<string, ChosenBackground | undefined>;
  // Origin of each library photo in slideBgs, by media id. A missing id
  // means the photo is no longer in the library: its origin is unknown.
  librarySources: Record<string, LibrarySource | undefined>;
  // Chosen in the Studio's sidebar; these override whatever the deck JSON
  // says when the slides are rendered.
  chatStyle: string;                // "claude" or "chatgpt" look
  mascot: string;                   // e.g. "platinum" or "bronze-waving"
  brand: { accent: string; background: string; hasWatermark: boolean };
  audioNote: string;
  toolVersion: string | null;   // short commit of the build, when known
  ledger: Ledger;
  now: Date;
  randomHex: string;                // six random hex characters, for a new id
  sha256: (bytes: Uint8Array) => Promise<string>;
};

export type StudioExportResult = { record: CreativeRecord; text: string; ledger: Ledger; pieceKey: string };

const orNull = (v: string | null | undefined): string | null => (typeof v === 'string' && v.trim() !== '' ? v : null);

function parseDeck(jsonText: string): Record<string, unknown> | null {
  try {
    const v = JSON.parse(jsonText) as unknown;
    return v && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}

// Which piece this is, for the id ledger: the saved draft when there is one,
// otherwise the format plus the opening slide as written.
export async function pieceKeyOf(
  input: Pick<StudioExportInput, 'draft' | 'preset' | 'jsonText' | 'sha256'>,
): Promise<string> {
  if (input.draft && input.draft.id) return `draft:${input.draft.id}`;
  const deck = parseDeck(input.jsonText);
  const opening = deck ? JSON.stringify(deck.hook ?? null) : input.jsonText;
  const hash = await input.sha256(new TextEncoder().encode(opening));
  return `deck:${input.preset}:${hash.slice(0, 16)}`;
}

function chosenSources(input: StudioExportInput): ImageSource[] {
  const out: ImageSource[] = [];
  for (const key of Object.keys(input.slideBgs).sort()) {
    const bg = input.slideBgs[key];
    if (!bg) continue;
    if (bg.type === 'media') {
      const src = input.librarySources[bg.mediaId];
      out.push({
        slide: key, kind: 'library',
        provider: orNull(src?.provider),
        photographer: orNull(src?.photographer),
        photographer_url: orNull(src?.photographerUrl),
        photo_url: orNull(src?.photoUrl),
        path: null, licence: null,
      });
    } else if (bg.type === 'url' && typeof bg.url === 'string' && bg.url) {
      const inline = /^data:/i.test(bg.url);
      out.push({
        slide: key, kind: inline ? 'inline' : 'url',
        provider: null, photographer: null, photographer_url: null,
        photo_url: inline ? null : bg.url,
        path: null, licence: null,
      });
    }
  }
  return out;
}

export async function buildStudioExportRecord(input: StudioExportInput): Promise<StudioExportResult> {
  const deck = parseDeck(input.jsonText);
  const pieceKey = await pieceKeyOf(input);

  const outputs: CreativeOutput[] = [];
  for (const s of input.slides) {
    outputs.push({ path: s.name, sha256: await input.sha256(s.bytes), bytes: s.bytes.length, mime: s.mime });
  }

  // A draft has a name the user gave it. Without one the Studio has no label
  // for the piece (the hook is recorded separately), so the title is null.
  const title = input.draft ? orNull(input.draft.name) : null;
  // New ids are named after the draft, or failing that the opening line.
  const hookLine = deck && deck.hook && typeof deck.hook === 'object'
    ? (deck.hook as Record<string, unknown>).headline ?? (deck.hook as Record<string, unknown>).text
    : null;
  const label = title
    || (typeof hookLine === 'string' ? renderedText(hookLine) : Array.isArray(hookLine) ? hookLine.filter((x) => typeof x === 'string').map(renderedText).join(' ') : '')
    || input.preset;
  const next = nextProduction(input.ledger, pieceKey, () => newProductionId(input.now, label, input.randomHex), input.now);

  const record = buildSlideshowRecord({
    productionId: next.production_id,
    revision: next.revision,
    createdAt: input.now,
    toolVersion: orNull(input.toolVersion),
    title,
    deck,
    preset: input.preset,
    caption: input.caption,
    aspectRatio: input.aspect,
    slideCount: input.slides.length,
    hookTextNotRendered: input.nativeTextOverlay,
    referenceUrls: input.referenceUrl ? [input.referenceUrl] : [],
    outputs,
    // Backgrounds chosen in the Studio come first; photos written into the
    // deck JSON itself follow.
    imageSources: [...chosenSources(input), ...deckImageSources(deck)],
    toolData: {
      chat_style: orNull(input.chatStyle),
      mascot: orNull(input.mascot),
      native_text_overlay: input.nativeTextOverlay,
      brand: { accent: input.brand.accent, background: input.brand.background, has_watermark: input.brand.hasWatermark },
      // A reminder the user typed about which sound to add when posting. It
      // is a note, not audio rendered into the slides.
      audio_note_present: input.audioNote.trim() !== '',
      deck_json_valid: deck !== null,
    },
  });
  return { record, text: serializeRecord(record), ledger: next.ledger, pieceKey };
}
