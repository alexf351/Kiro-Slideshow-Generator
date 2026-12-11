import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import engineHtml from '../../kiro_slideshow_engine_v3.html?raw';
import { applyDeckDarken } from './deckPhotos';
import { buildReadyDecks, type ReadyDeck } from './readyDecks';

// Finished decks committed to the repo's decks/ folder (JSON + optional
// cover photo), bundled at build time so the list needs no network call.
const READY_DECKS: ReadyDeck[] = buildReadyDecks(
  // "<deck>.json.growthos.json" is a Growth OS record written next to a deck
  // (scripts/growthos-deck.mjs), not a deck.
  import.meta.glob(['../../decks/*.json', '!../../decks/*.growthos.json'], { eager: true, query: '?raw', import: 'default' }) as Record<string, string>,
  import.meta.glob('../../decks/*.{jpg,jpeg,png,webp}', { eager: true, query: '?url', import: 'default' }) as Record<string, string>,
);
import Library from './Library';
import Analytics from './Analytics';
import Patterns from './Patterns';
import Discover from './Discover';
import Trends from './Trends';
import DraftsGallery from './DraftsGallery';
import type { ViralPattern } from './viralLibrary';
import Propose from './Propose';
import { addStockItem, blobToDataUrl, getItem } from './mediaBank';
import { addPost, listPosts, type CloneAnalysisSnapshot, type PostPrediction } from './posts';
import { PRESETS, PRESET_KEYS, FORMAT_CATEGORIES, FORMAT_CATEGORY, type PresetKey, type FormatCategory } from './presets';
import CloneFromTikTok from './CloneFromTikTok';
import FastlanePanel, { type RemixLoad } from './FastlanePanel';
import { remapIndexedKeys, type DeckSource } from './remixWinner';
import GeneratePanel from './GeneratePanel';
import PredictPanel from './PredictPanel';
import DesignPanel from './DesignPanel';
import QuickEdit from './QuickEdit';
import HypeEditor from './HypeEditor';
import CropAdjust, { DEFAULT_CROP, type CropValue } from './CropAdjust';
import { GRADIENTS, SOLID_BGS } from './gradients';
import { coerceDesign, DEFAULT_DESIGN, designPayload, ASPECT_KEYS, ASPECTS, type BrandDesign } from './design';
import { listDrafts, saveDraft, deleteDraft, duplicateDraft, renameDraft, setDraftSchedule, setDraftPosted, clearPostedDrafts, uniqueCopyName, type Draft } from './drafts';
import { exportBackup, importBackup, downloadBlob, timestampSlug, IMPORT_BACKUP_WARNING } from './backup';
import StudioBackup from './StudioBackup';
import { buildStudioExportRecord, type LibrarySource } from './growthos/studioRecord';
import { loadLedger, saveLedger } from './growthos/ledger';
import { sha256Hex } from './studioBackup/format';
import { studioCommit } from './buildInfo';
import { apiUrl, assetUrl, isMounted, tiktokConnectErrorMessage } from './basePath';
import { suggestHashtags, parseHashtags } from './insights';
import { findSimilarHooks, hookLine } from './similarity';
import { wouldFatigueStreak } from './recentFormats';
import { buildIcs, scheduledCount } from './ics';
import { postsToCsv } from './csv';
import { scoreHook, HOOK_TIER_COLOR, HOOK_TIER_TEXT } from './hookScore';
import { remapOverlays, type OverlayMap } from './overlayRemap';
import { resolveImageUrl, resolveYouTubeThumb } from './youtubeThumb';
import { loadBrain, saveBrain, brainPrompt, brainHasContent, type BrandBrain } from './brandBrain';
import { lintHashtags, HASHTAG_TIER_COLOR, HASHTAG_TIER_TEXT } from './hashtagLint';
import { checkEngagement, captionFold } from './captionSignals';
import { computeReadiness, READINESS_COLOR, READINESS_TEXT } from './postReadiness';
import { makeZip, dataUrlToBytes } from './zip';
import { analyzeDeck } from './deckBalance';
import { deckLengthVerdict } from './deckPacing';
import { sampleFormulas } from './hookFormulas';
import { extractStockQuery, cleanLabelForQuery } from './stockKeywords';
import { listSets, saveSet, deleteSet, formatTags, type HashtagSet } from './hashtagSets';
import { encodePost, decodePost } from './postShare';
import { useUI } from './ui';
import { studioFetch } from './studioFetch';
import CommandPalette, { type Command } from './CommandPalette';
import Onboarding, { shouldOnboard } from './Onboarding';
import EmojiPicker from './EmojiPicker';
import { CLAUDE_MODELS, type ClaudeModelId } from './anthropic';
import { buildIroEditPrompt, editImage, OpenAIImageError, type OpenAIImageQuality } from './openaiImage';

type Mascot = 'bronze' | 'silver' | 'gold' | 'platinum' | 'diamond' | 'iridescent';
type Platform = 'claude' | 'chatgpt';
type Status = { kind: 'idle' } | { kind: 'rendering' } | { kind: 'ok'; at: number } | { kind: 'err'; msg: string };
type MobileView = 'edit' | 'library' | 'patterns' | 'analytics' | 'discover' | 'trends' | 'drafts' | 'preview';
type MainView = 'preview' | 'library' | 'patterns' | 'analytics' | 'discover' | 'trends' | 'drafts';

// Per-slide background. Either a media-bank item id (resolved to a data URL at
// render time) or a pasted URL we hand straight through to the engine.
type SlideBg = { type: 'media'; mediaId: string } | { type: 'url'; url: string };
// Keys: 'hook', 'cta', 'prompt:0', 'prompt:1', … so renaming/reordering JSON
// keeps the slot stable as long as the prompt index doesn't shift.
type SlideBgMap = Record<string, SlideBg>;

const MASCOT_ORDER: Mascot[] = ['bronze', 'silver', 'gold', 'platinum', 'diamond', 'iridescent'];

// Variants baked into MASCOTS for each tier. Keep in sync with app/public/ and scripts/bake_mascots.py.
const VARIANTS_BY_TIER: Record<Mascot, string[]> = {
  bronze: ['base', 'celebrating', 'happy', 'learning', 'sad', 'splash', 'typing', 'waving'],
  silver: ['base', 'celebrating', 'waving'],
  gold: ['base', 'celebrating', 'waving'],
  platinum: ['base', 'celebrating', 'waving'],
  diamond: ['base', 'celebrating', 'waving'],
  iridescent: ['base', 'celebrating', 'waving'],
};

// Filename resolver for the sharp source assets served by Vite at the site root.
function variantAssetPath(tier: Mascot, variant: string): string {
  if (variant === 'base') return assetUrl(`/${tier}-kiro.webp`);
  // bronze-splash is the only non-webp variant on disk.
  if (tier === 'bronze' && variant === 'splash') return assetUrl('/bronze-kiro-splash.png');
  return assetUrl(`/${tier}-kiro-${variant}.webp`);
}

// Composes the MASCOTS key used by the engine: base → tier only (backward-compat),
// other variants → "{tier}-{variant}".
function mascotKey(tier: Mascot, variant: string): string {
  return variant === 'base' ? tier : `${tier}-${variant}`;
}

const DEFAULT_JSON = `{
  "platform": "claude",
  "mascot": "platinum",
  "hook": {
    "headline": "<strong>3</strong> Claude Prompts<br/>Every <strong>Writer</strong><br/>Should Steal",
    "sub": "(Faster drafts, sharper edits.)"
  },
  "prompts": [
    {
      "title": "1. <strong>OUTLINE</strong> FROM MESS",
      "prompt": "Here are my notes: [paste notes]. Turn them into a 5-section outline. For each section: one-sentence argument + key evidence."
    },
    {
      "title": "2. <strong>REWRITE</strong> FOR PUNCH",
      "prompt": "Here's my paragraph: [paste]. Rewrite three ways: (a) 30% shorter, (b) one bold claim up front, (c) plain language only. Label each."
    },
    {
      "title": "3. <strong>DEVIL'S</strong> ADVOCATE",
      "prompt": "Read my draft: [paste]. Give me the strongest counter-argument, the weakest claim to cut, and one thing a smart reader would ask."
    }
  ],
  "cta": {
    "headline": "Want to actually <strong>learn AI</strong><br/>instead of just<br/>collecting prompts?",
    "instructionAbove": "search:",
    "searchTerm": "Iro AI",
    "instructionBelow": "on the App Store.",
    "slogan": "stop asking AI questions.<br/><strong>start building with it.</strong>"
  },
  "attribution": ""
}`;

const STORAGE_KEY = 'kiro_slideshow_generator_state_v2';

// Which formats stamp the creator handle by default. The polished/branded
// styles get it; the casual aesthetic ones (pain story, meme, curated list)
// stay clean. Fully overridable per-format via the HUD checkbox.
const DEFAULT_ATTR_PRESETS: Record<string, boolean> = {
  prompt_pack: true,
  aspirational: true,
  product_demo: true,
};

type Persisted = {
  mascot: Mascot;
  variant: string;
  platform: Platform;
  jsonText: string;
  slideBgs: SlideBgMap;
  slideBgAdjust: Record<string, CropValue>;
  caption: string;
  preset: PresetKey;
  pexelsKey: string;
  unsplashKey: string;
  pixabayKey: string;
  anthropicKey: string;
  claudeModel: ClaudeModelId;
  openaiKey: string;
  // Output format + brand kit (aspect ratio, brand colors, watermark).
  design: BrandDesign;
  // When true, the hook + cta slides render with photo + mascot only,
  // no baked-in text. The user types the hook + CTA natively in
  // TikTok's editor after upload — the algorithm reads native text
  // better than image-baked text per the article.
  nativeTextOverlay: boolean;
  // Creator handle stamped under each slide (e.g. "@yourname"). Empty =
  // no handle. Source of truth for the attribution field at render.
  attribution: string;
  // Per-format toggle for whether the handle is stamped on that style's
  // slides. Absent key → use DEFAULT_ATTR_PRESETS.
  attrPresets: Record<string, boolean>;
};

const CLAUDE_MODEL_IDS = CLAUDE_MODELS.map((m) => m.id) as readonly ClaudeModelId[];

function loadPersisted(): Persisted {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const p = JSON.parse(raw) as Partial<Persisted>;
      const mascot = MASCOT_ORDER.includes(p.mascot as Mascot) ? (p.mascot as Mascot) : 'platinum';
      const available = VARIANTS_BY_TIER[mascot];
      const variant = typeof p.variant === 'string' && available.includes(p.variant) ? p.variant : 'base';
      return {
        mascot,
        variant,
        platform: p.platform === 'chatgpt' ? 'chatgpt' : 'claude',
        jsonText: typeof p.jsonText === 'string' ? p.jsonText : DEFAULT_JSON,
        slideBgs: (p.slideBgs && typeof p.slideBgs === 'object' ? p.slideBgs : {}) as SlideBgMap,
        slideBgAdjust: (p.slideBgAdjust && typeof p.slideBgAdjust === 'object' ? p.slideBgAdjust : {}) as Record<string, CropValue>,
        caption: typeof p.caption === 'string' ? p.caption : '',
        preset: PRESET_KEYS.includes(p.preset as PresetKey) ? (p.preset as PresetKey) : 'prompt_pack',
        pexelsKey: typeof p.pexelsKey === 'string' ? p.pexelsKey : '',
        unsplashKey: typeof p.unsplashKey === 'string' ? p.unsplashKey : '',
        pixabayKey: typeof p.pixabayKey === 'string' ? p.pixabayKey : '',
        anthropicKey: typeof p.anthropicKey === 'string' ? p.anthropicKey : '',
        claudeModel: CLAUDE_MODEL_IDS.includes(p.claudeModel as ClaudeModelId)
          ? (p.claudeModel as ClaudeModelId)
          : 'claude-opus-4-7',
        openaiKey: typeof p.openaiKey === 'string' ? p.openaiKey : '',
        design: coerceDesign(p.design),
        nativeTextOverlay: p.nativeTextOverlay === true,
        attribution: typeof p.attribution === 'string' ? p.attribution : '',
        attrPresets: { ...DEFAULT_ATTR_PRESETS, ...(p.attrPresets && typeof p.attrPresets === 'object' ? p.attrPresets : {}) },
      };
    }
  } catch {}
  return defaultPersisted();
}

// What a browser that has never saved anything starts with. Also handed to
// the full backup's restore, so it can tell "still the factory default" from
// "something the user made" when merging.
function defaultPersisted(): Persisted {
  return {
    mascot: 'platinum',
    variant: 'base',
    platform: 'claude',
    jsonText: DEFAULT_JSON,
    slideBgs: {},
    slideBgAdjust: {},
    caption: '',
    preset: 'prompt_pack',
    pexelsKey: '',
    unsplashKey: '',
    pixabayKey: '',
    anthropicKey: '',
    claudeModel: 'claude-sonnet-4-6',
    openaiKey: '',
    design: { ...DEFAULT_DESIGN },
    nativeTextOverlay: false,
    attribution: '',
    attrPresets: { ...DEFAULT_ATTR_PRESETS },
  };
}
const PERSISTED_DEFAULTS: Record<string, unknown> = defaultPersisted();

// Strip wrappers like `const SLIDES =` / `;` / ```json fences before JSON.parse.
// Small per-UI-preference store (separate from the main persisted state blob).
function loadPref(key: string): string {
  try { return localStorage.getItem('kiro_pref_' + key) || ''; } catch { return ''; }
}
function savePref(key: string, value: string): void {
  try { localStorage.setItem('kiro_pref_' + key, value); } catch {}
}

function stripJsonWrappers(t: string): string {
  return t
    .replace(/^\s*(const|let|var)\s+SLIDES\s*=\s*/, '')
    .replace(/;\s*$/, '')
    .replace(/^```(?:json|javascript|js)?\s*/i, '')
    .replace(/```\s*$/, '')
    .trim();
}

const CONTENT_KEYS = ['hook', 'prompts', 'beats', 'panels', 'features', 'items', 'apps', 'tools', 'picks', 'tiers', 'habits', 'reviews', 'tweets', 'notes', 'posts', 'stories', 'searches'];

// Formats whose copy sits directly over the photo (no solid card/box behind
// it). When auto-assigning a stock background to these, we drop in a default
// darken so the text stays readable without the creator touching the slider.
const PHOTO_TEXT_PRESETS = new Set(['aspirational', 'pain_story', 'meme_pov', 'hot_take', 'before_after', 'quote_card', 'news']);

// If someone pastes a whole clone / propose payload
// ({ preset, slides: {...}, caption, cloneAnalysis, bgAssignments }) into the
// JSON box, the real slide content lives under `slides` — unwrap to it so the
// engine doesn't render blank. A normal slides object (hook/prompts at the
// top level) is returned untouched.
function unwrapClonePayload(obj: unknown): unknown {
  if (!obj || typeof obj !== 'object') return obj;
  const o = obj as Record<string, unknown>;
  const hasContentTop = CONTENT_KEYS.some((k) => k in o);
  if (!hasContentTop && o.slides && typeof o.slides === 'object') {
    return o.slides;
  }
  return obj;
}

// Walks the parsed JSON and returns one row per visible slide, in render order.
// `key` is what we use in slideBgs; `label` shows up in the picker UI.
//
// Different presets put their content in different array fields:
//   prompt_pack → prompts[]   (key prompt:N)
//   pain_story  → beats[]     (key beat:N)
//   meme_pov    → panels[]    (key panel:N)
// The picker is preset-agnostic; whichever array exists gets enumerated.
type SlideMeta = { key: string; label: string };
function clean(text: string): string {
  return text.replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();
}
function truncate(s: string, n: number): string {
  return s.length > n ? s.slice(0, n - 3) + '…' : s;
}
function extractSlideMeta(parsed: unknown): SlideMeta[] {
  if (!parsed || typeof parsed !== 'object') return [];
  const p = parsed as {
    hook?: { headline?: string; text?: string };
    prompts?: { title?: string }[];
    beats?: { text?: string }[];
    panels?: { top?: string; bottom?: string }[];
    features?: { headline?: string }[];
    apps?: { name?: string }[];
    tools?: { name?: string }[];
    categories?: { title?: string; tools?: { name?: string }[] }[];
    cta?: unknown;
  };
  const out: SlideMeta[] = [];
  if (p.hook) {
    const hh = p.hook.headline as unknown;
    const h = clean((Array.isArray(hh) ? hh.join(' ') : (p.hook.headline as string | undefined)) || p.hook.text || (p.hook as { title?: string }).title || 'Hook');
    out.push({ key: 'hook', label: truncate(`Hook — ${h}`, 40) });
  }
  if (Array.isArray(p.prompts)) {
    p.prompts.forEach((pr, i) => {
      const t = clean(pr?.title || `Prompt ${i + 1}`);
      out.push({ key: `prompt:${i}`, label: truncate(t, 40) });
    });
  }
  if (Array.isArray(p.beats)) {
    p.beats.forEach((b, i) => {
      const t = clean(b?.text || `Beat ${i + 1}`);
      out.push({ key: `beat:${i}`, label: truncate(`${i + 1}. ${t}`, 40) });
    });
  }
  if (Array.isArray(p.panels)) {
    p.panels.forEach((pn, i) => {
      const t = clean(pn?.top || pn?.bottom || `Panel ${i + 1}`);
      out.push({ key: `panel:${i}`, label: truncate(`Panel ${i + 1} — ${t}`, 40) });
    });
  }
  if (Array.isArray(p.features)) {
    p.features.forEach((f, i) => {
      const t = clean(f?.headline || `Feature ${i + 1}`);
      out.push({ key: `feature:${i}`, label: truncate(`Feature ${i + 1} — ${t}`, 40) });
    });
  }
  // tool_ranks: each category is a slide (its own background) and every tool
  // in it has a logo disc, so expose a picker for both. Logo keys carry the
  // `-icon:` marker so bulk "apply to all slides" ops skip them.
  if (Array.isArray(p.categories)) {
    p.categories.forEach((c, i) => {
      const t = clean(c?.title || `Category ${i + 1}`);
      out.push({ key: `cat:${i}`, label: truncate(`${i + 1}. ${t}`, 40) });
      (Array.isArray(c?.tools) ? c.tools : []).forEach((tool, j) => {
        const n = clean(tool?.name || `Tool ${j + 1}`);
        out.push({ key: `tool-icon:${i}:${j}`, label: truncate(`   ${t} · ${n} logo`, 40) });
      });
    });
  }
  if (Array.isArray(p.apps)) {
    p.apps.forEach((a, i) => {
      const t = clean(a?.name || `App ${i + 1}`);
      out.push({ key: `app:${i}`, label: truncate(`${i + 1}. ${t}`, 40) });
      out.push({ key: `app-icon:${i}`, label: truncate(`${i + 1}. ${t} · icon`, 40) });
    });
  }
  if (Array.isArray(p.tools)) {
    p.tools.forEach((t, i) => {
      const n = clean(t?.name || `Tool ${i + 1}`);
      out.push({ key: `tool:${i}`, label: truncate(`${i + 1}. ${n}`, 40) });
      out.push({ key: `tool-logo:${i}`, label: truncate(`${i + 1}. ${n} · logo`, 40) });
    });
  }
  if (Array.isArray((p as { picks?: { headline?: string }[] }).picks)) {
    (p as { picks: { headline?: string }[] }).picks.forEach((pk, i) => {
      const t = clean(pk?.headline || `Item ${i + 1}`);
      out.push({ key: `pick:${i}`, label: truncate(`${i + 1}. ${t}`, 40) });
      out.push({ key: `pick-card:${i}`, label: truncate(`${i + 1}. ${t} · card`, 40) });
    });
  }
  // skill_list: one slide per skill. Each skill also gets a thumbnail slot
  // (overrides the YouTube thumbnail) and, on the app slide, an icon slot and
  // three screenshot slots. Sub-slot keys use the -thumb/-shot/-icon markers
  // so "apply to all slides" skips them.
  if (Array.isArray((p as { skills?: unknown[] }).skills)) {
    (p as { skills: { headline?: string | string[]; app?: unknown }[] }).skills.forEach((sk, i) => {
      const head = Array.isArray(sk?.headline) ? sk.headline.join(' ') : (sk?.headline || '');
      const t = clean(head || `Skill ${i + 1}`);
      out.push({ key: `skill:${i}`, label: truncate(`${i + 1}. ${t}`, 40) });
      if (sk && sk.app) {
        out.push({ key: `skill-icon:${i}`, label: truncate(`${i + 1}. ${t} · icon`, 40) });
        for (let j = 0; j < 3; j++) {
          out.push({ key: `skill-shot:${i}:${j}`, label: truncate(`${i + 1}. ${t} · screenshot ${j + 1}`, 40) });
        }
      } else {
        out.push({ key: `skill-thumb:${i}`, label: truncate(`${i + 1}. ${t} · thumbnail`, 40) });
      }
    });
  }
  // habit_list: one slide per habit; its picker photo sits beside the text
  // (or, with shape "phone", is the app screenshot) rather than full-bleed.
  if (Array.isArray((p as { habits?: unknown[] }).habits)) {
    (p as { habits: { headline?: string; title?: string }[] }).habits.forEach((hb, i) => {
      const t = clean(hb?.headline || hb?.title || `Habit ${i + 1}`);
      out.push({ key: `habit:${i}`, label: truncate(`${i + 1}. ${t}`, 40) });
    });
  }
  if (Array.isArray((p as { items?: { text?: string }[] }).items)) {
    (p as { items: { text?: string }[] }).items.forEach((it, i) => {
      const t = clean(it?.text || `Item ${i + 1}`);
      out.push({ key: `item:${i}`, label: truncate(`${i + 1}. ${t}`, 40) });
    });
  }
  // New social / broadcast formats — one background per card so the photo
  // sits behind the tweet / review / note / Reddit post / news chyron.
  const p2 = p as Record<string, unknown>;
  const social: { field: string; prefix: string; text: (x: Record<string, unknown>) => string }[] = [
    { field: 'reviews', prefix: 'review', text: (x) => String(x.text || x.name || '') },
    { field: 'tweets', prefix: 'tweet', text: (x) => String(x.text || x.name || '') },
    { field: 'notes', prefix: 'note', text: (x) => String(x.title || x.body || '') },
    { field: 'posts', prefix: 'post', text: (x) => String(x.title || x.subreddit || '') },
    { field: 'stories', prefix: 'story', text: (x) => String(x.headline || x.label || '') },
    { field: 'searches', prefix: 'search', text: (x) => String(x.query || '') },
  ];
  for (const { field, prefix, text } of social) {
    const arr = p2[field];
    if (!Array.isArray(arr)) continue;
    (arr as Record<string, unknown>[]).forEach((x, i) => {
      const t = clean(text(x) || `${prefix} ${i + 1}`);
      out.push({ key: `${prefix}:${i}`, label: truncate(`${i + 1}. ${t}`, 40) });
    });
  }
  if (p.cta) {
    // A remix can move the CTA mid-deck (`ctaAt`); say where it renders.
    const at = Math.floor(Number(p2.ctaAt));
    out.push({ key: 'cta', label: Number.isFinite(at) && at >= 2 ? `CTA (Iro slide, shows as slide ${at})` : 'CTA' });
  }
  return out;
}

// True when the JSON box is empty or still holds one of the built-in
// example posts (i.e. the user hasn't done custom work yet). Lets us
// auto-swap examples on format change without a confirm, but still
// guard real edits. Caption has the same check.
function isExampleJson(txt: string): boolean {
  const t = txt.trim();
  if (!t) return true;
  if (t === DEFAULT_JSON.trim()) return true; // the first-run starter content
  return PRESET_KEYS.some((k) => PRESETS[k].defaultJson.trim() === t);
}
function isExampleCaption(txt: string): boolean {
  const t = txt.trim();
  if (!t) return true;
  return PRESET_KEYS.some((k) => PRESETS[k].defaultCaption.trim() === t);
}

// Collapsible sidebar group. Defined at module scope (stable identity)
// so toggling/typing elsewhere never remounts its children — important
// because some groups hold stateful panels and controlled inputs.
// Renders a clickable header (accent bar + label + chevron) and only
// mounts its body when expanded, so the sidebar reads as a short funnel.
function Group({
  open,
  onToggle,
  title,
  accent = '#00E5FF',
  suffix,
  hint,
  children,
}: {
  open: boolean;
  onToggle: () => void;
  title: string;
  accent?: string;
  suffix?: ReactNode;
  hint?: string;
  children: ReactNode;
}) {
  return (
    <section className="border-b border-white/[0.05]">
      <button
        type="button"
        onClick={onToggle}
        className="w-full flex items-center gap-3 px-5 md:px-10 py-4 md:py-5 text-left hover:bg-white/[0.02] transition-colors"
      >
        <span className="h-5 w-[5px] rounded-full shrink-0" style={{ background: accent }}></span>
        <span className="text-[13px] md:text-[14px] font-bold uppercase tracking-[0.20em] text-gray-300">
          {title}
        </span>
        {suffix}
        {hint && !open && <span className="text-[11px] text-gray-600 truncate">{hint}</span>}
        <svg
          className={'ml-auto shrink-0 text-gray-500 transition-transform duration-200 ' + (open ? 'rotate-180' : '')}
          viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"
        >
          <polyline points="6 9 12 15 18 9" />
        </svg>
      </button>
      {open && <div className="px-5 md:px-10 pb-6 md:pb-7 pt-1">{children}</div>}
    </section>
  );
}

export default function App() {
  const ui = useUI();
  const initial = useMemo(loadPersisted, []);
  const [mascot, setMascot] = useState<Mascot>(initial.mascot);
  const [variant, setVariant] = useState<string>(initial.variant);
  const [platform, setPlatform] = useState<Platform>(initial.platform);
  const [jsonText, setJsonText] = useState<string>(initial.jsonText);
  // Quick form vs raw JSON for the slides editor. Quick is the default so
  // most users never see JSON.
  const [editMode, setEditMode] = useState<'quick' | 'json'>('quick');
  const [status, setStatus] = useState<Status>({ kind: 'idle' });
  const [mobileView, setMobileView] = useState<MobileView>('edit');
  const [mainView, setMainView] = useState<MainView>('preview');
  const [slideBgs, setSlideBgs] = useState<SlideBgMap>(initial.slideBgs);
  // Per-slide photo crop (pan + zoom), keyed by the same slide key as
  // slideBgs. Persisted with the rest of the workspace.
  const [slideBgAdjust, setSlideBgAdjust] = useState<Record<string, CropValue>>(initial.slideBgAdjust);
  const [openCropKey, setOpenCropKey] = useState<string | null>(null);
  const [caption, setCaption] = useState<string>(initial.caption);
  const [preset, setPreset] = useState<PresetKey>(initial.preset);
  const [pexelsKey, setPexelsKey] = useState<string>(initial.pexelsKey);
  const [pixabayKey, setPixabayKey] = useState<string>(initial.pixabayKey);
  const [unsplashKey, setUnsplashKey] = useState<string>(initial.unsplashKey);
  const [anthropicKey, setAnthropicKey] = useState<string>(initial.anthropicKey);
  const [claudeModel, setClaudeModel] = useState<ClaudeModelId>(initial.claudeModel);
  const [openaiKey, setOpenaiKey] = useState<string>(initial.openaiKey);
  const [design, setDesign] = useState<BrandDesign>(initial.design);
  const [nativeTextOverlay, setNativeTextOverlay] = useState<boolean>(initial.nativeTextOverlay);
  const [attribution, setAttribution] = useState<string>(initial.attribution);
  const [attrPresets, setAttrPresets] = useState<Record<string, boolean>>(initial.attrPresets);
  // Whether the handle is stamped on the currently-selected format.
  const attrOnThisPreset = attrPresets[preset] === true;
  // TikTok publish: the OAuth access token lives in its own localStorage key
  // (kept out of the bulky persisted state blob).
  const [ttToken, setTtToken] = useState<string>(() => {
    try { return localStorage.getItem('kiro_tiktok_token') || ''; } catch { return ''; }
  });
  const [ttStatus, setTtStatus] = useState<{ kind: 'idle' | 'connecting' | 'sending' | 'ok' | 'err'; msg?: string }>({ kind: 'idle' });
  // Phone handoff: QR to a hosted gallery of the exported slides.
  const [phoneBusy, setPhoneBusy] = useState<string | null>(null);
  const [phoneQr, setPhoneQr] = useState<{ img: string; url: string } | null>(null);
  const [phoneErr, setPhoneErr] = useState<string | null>(null);
  // Animated MP4/WebM export progress.
  const [videoBusy, setVideoBusy] = useState<string | null>(null);
  // Seconds per slide for the video export (pacing).
  const [videoPace, setVideoPace] = useState<number>(() => { const v = Number(loadPref('videoPace')); return v >= 1 && v <= 6 ? v : 2.5; });
  // PDF export (repurpose the deck as an IG / LinkedIn carousel).
  const [pdfBusy, setPdfBusy] = useState<string | null>(null);
  // ZIP-of-images export (manual upload to TikTok / IG / anywhere).
  const [imagesBusy, setImagesBusy] = useState<string | null>(null);
  const [genDeckBusy, setGenDeckBusy] = useState(false);
  // Progress label while auto-filling stock backgrounds across the deck.
  const [autoBgBusy, setAutoBgBusy] = useState<string | null>(null);
  // Named drafts (multiple in-progress projects). Stored in IndexedDB, so the
  // list loads asynchronously on mount.
  const [drafts, setDrafts] = useState<Draft[]>([]);
  useEffect(() => { void listDrafts().then(setDrafts); }, []);
  const [draftQuery, setDraftQuery] = useState('');
  // The draft currently loaded for editing (enables one-tap "Update").
  const [activeDraftName, setActiveDraftName] = useState('');
  // Opt-in "swipe →" cue on non-final slides (completion-rate booster).
  const [swipeHint, setSwipeHintState] = useState<boolean>(() => {
    try { return localStorage.getItem('kiro_swipe_hint') === '1'; } catch { return false; }
  });
  function setSwipeHint(v: boolean) {
    setSwipeHintState(v);
    try { localStorage.setItem('kiro_swipe_hint', v ? '1' : '0'); } catch {}
  }
  // Pinned/favorite formats (sorted to the top of the picker).
  const [favFormats, setFavFormats] = useState<string[]>(() => {
    try { return JSON.parse(localStorage.getItem('kiro_fav_formats') || '[]') as string[]; } catch { return []; }
  });
  function toggleFavFormat(key: string) {
    setFavFormats((prev) => {
      const next = prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key];
      try { localStorage.setItem('kiro_fav_formats', JSON.stringify(next)); } catch {}
      return next;
    });
  }
  const [formatQuery, setFormatQuery] = useState('');
  // Per-format historical performance (avg score + count) from this account's
  // scored posts, so the picker can surface which formats actually win here.
  // Loaded from IndexedDB on mount and refreshed after each save.
  const [formatPerf, setFormatPerf] = useState<Record<string, { avgScore: number; count: number }>>({});
  async function loadFormatPerf() {
    try {
      const { summarizeWhatWorks } = await import('./scoring');
      const sum = summarizeWhatWorks(await listPosts());
      const map: Record<string, { avgScore: number; count: number }> = {};
      for (const b of sum.byPreset) if (b.key) map[b.key] = { avgScore: b.avgScore, count: b.count };
      setFormatPerf(map);
    } catch { /* no history / IDB unavailable — picker just shows no badges */ }
  }
  useEffect(() => { void loadFormatPerf(); }, []);
  const [formatCategory, setFormatCategory] = useState<FormatCategory | 'All'>('All');
  const orderedFormatKeys = useMemo(() => {
    const fav = PRESET_KEYS.filter((k) => favFormats.includes(k));
    const rest = PRESET_KEYS.filter((k) => !favFormats.includes(k));
    let keys = [...fav, ...rest];
    if (formatCategory !== 'All') keys = keys.filter((k) => FORMAT_CATEGORY[k] === formatCategory);
    const q = formatQuery.trim().toLowerCase();
    if (q) keys = keys.filter((k) => (PRESETS[k].label + ' ' + PRESETS[k].pitch).toLowerCase().includes(q));
    return keys;
  }, [favFormats, formatQuery, formatCategory]);
  // Pre-publish quality checks, derived from the current JSON + caption.
  const prePublishChecks = useMemo(() => {
    let parsed: Record<string, unknown> | null = null;
    try { parsed = JSON.parse(stripJsonWrappers(jsonText.trim())) as Record<string, unknown>; } catch { /* invalid JSON shows as failed checks */ }
    const firstLine = (caption.split('\n')[0] || '').trim();
    const contentArr = parsed ? CONTENT_KEYS.map((k) => parsed![k]).find((v) => Array.isArray(v)) as unknown[] | undefined : undefined;
    const slideCount = (contentArr ? contentArr.length : 0) + (parsed && parsed.hook ? 1 : 0) + (parsed && parsed.cta ? 1 : 0);
    // No content item is entirely empty (would render a blank slide).
    const noEmpty = !contentArr || contentArr.every((it) =>
      it && typeof it === 'object'
        ? Object.values(it as Record<string, unknown>).some((v) => typeof v === 'string' && v.replace(/<[^>]+>/g, '').trim().length > 0)
        : true);
    return [
      { label: 'Valid JSON', ok: !!parsed },
      { label: 'No empty slides', ok: !!parsed && noEmpty },
      { label: 'Hook in caption’s first line', ok: firstLine.length > 0 && firstLine.length <= 100 },
      { label: 'Call-to-action slide present', ok: !!(parsed && parsed.cta) },
      { label: 'Caption invites a comment (boosts reach)', ok: checkEngagement(caption).invites },
      { label: 'Hashtags in caption', ok: /#\w/.test(caption) },
      { label: 'Caption within 2,200 chars', ok: caption.length > 0 && caption.length <= 2200 },
      { label: '3+ slides (worth swiping)', ok: slideCount >= 3 },
    ];
  }, [jsonText, caption]);
  // Relative pacing: flag a single lopsided wall-of-text slide so the deck
  // stays swipeable. Parsed independently of the checklist (different shape).
  const deckBalance = useMemo(() => {
    try {
      const parsed = JSON.parse(stripJsonWrappers(jsonText.trim())) as Record<string, unknown>;
      const contentArr = CONTENT_KEYS.map((k) => parsed[k]).find((v) => Array.isArray(v)) as unknown[] | undefined;
      if (!contentArr) return null;
      return analyzeDeck(contentArr);
    } catch { return null; }
  }, [jsonText]);
  // Total deck-length pacing (completion-rate nudge), separate axis from the
  // per-slide density check above.
  const deckLength = useMemo(() => {
    try {
      const parsed = JSON.parse(stripJsonWrappers(jsonText.trim())) as Record<string, unknown>;
      const contentArr = CONTENT_KEYS.map((k) => parsed[k]).find((v) => Array.isArray(v)) as unknown[] | undefined;
      const count = (contentArr ? contentArr.length : 0) + (parsed.hook ? 1 : 0) + (parsed.cta ? 1 : 0);
      return deckLengthVerdict(count);
    } catch { return null; }
  }, [jsonText]);
  // Composite post-readiness verdict synthesizing the quality signals + the
  // single highest-impact fix. Consumes the same helpers the widgets use.
  const readiness = useMemo(() => {
    let parsed: Record<string, unknown> | null = null;
    try { parsed = JSON.parse(stripJsonWrappers(jsonText.trim())) as Record<string, unknown>; } catch { /* invalid */ }
    const contentArr = parsed ? CONTENT_KEYS.map((k) => parsed![k]).find((v) => Array.isArray(v)) as unknown[] | undefined : undefined;
    const slideCount = (contentArr ? contentArr.length : 0) + (parsed && parsed.hook ? 1 : 0) + (parsed && parsed.cta ? 1 : 0);
    const hs = scoreHook(caption.split('\n')[0] || '');
    const hl = lintHashtags(caption);
    return computeReadiness({
      hookScore: hs.score,
      hookTips: hs.tips,
      hashtagTier: hl.tier,
      hashtagCount: hl.count,
      hashtagTips: hl.tips,
      invitesComment: checkEngagement(caption).invites,
      deckBalanced: deckBalance ? deckBalance.balanced : true,
      deckTip: deckBalance ? deckBalance.tip : null,
      validJson: !!parsed,
      hasCta: !!(parsed && parsed.cta),
      slideCount,
      captionLen: caption.length,
    });
  }, [jsonText, caption, deckBalance]);
  // "Fill from topic" — AI populates the current template from a typed topic.
  const [topic, setTopic] = useState('');
  // Quick Create style/angle (plain-language) fed to "Generate post".
  const [quickStyle, setQuickStyle] = useState('Auto');
  const [topicBusy, setTopicBusy] = useState(false);
  const [fullPostBusy, setFullPostBusy] = useState<string | null>(null);
  // Snapshot of content before the last AI op, for one-tap undo.
  const [aiUndo, setAiUndo] = useState<{ jsonText: string; caption: string } | null>(null);
  function snapshotForAi() { setAiUndo({ jsonText, caption }); }
  function handleUndoAi() {
    if (!aiUndo) return;
    setJsonText(aiUndo.jsonText);
    setCaption(aiUndo.caption);
    setAiUndo(null);
    setTimeout(() => void handleRender({ switchView: false }), 60);
    ui.notify('Reverted the last AI change.', { type: 'success' });
  }
  const [remixTarget, setRemixTarget] = useState<PresetKey>(() => { const v = loadPref('remixTarget'); return (PRESET_KEYS as readonly string[]).includes(v) ? (v as PresetKey) : 'tier_list'; });
  const [remixBusy, setRemixBusy] = useState(false);
  const [improveBusy, setImproveBusy] = useState<string | null>(null);
  const [rewritingIndex, setRewritingIndex] = useState<number | null>(null);
  // Index of the app whose App Store icon is being fetched (-1 = fetching all).
  const [fetchingIconIndex, setFetchingIconIndex] = useState<number | null>(null);
  // Saved hashtag sets (reusable niche blocks).
  const [hashtagSets, setHashtagSets] = useState<HashtagSet[]>(() => listSets());
  // Batch generate — one draft per topic line.
  const [batchTopics, setBatchTopics] = useState('');
  const [batchSmart, setBatchSmart] = useState(() => loadPref('batchSmart') === '1');
  const [batchBusy, setBatchBusy] = useState<string | null>(null);
  const [ideasBusy, setIdeasBusy] = useState(false);
  // Which collapsible sidebar groups are expanded. Everything outside the
  // core Format → Content → Caption spine is collapsed by default so the
  // panel reads as a simple "make a post" funnel instead of a wall of
  // controls. The user opens the extras (look, backgrounds, AI, settings)
  // only when they need them.
  // Format is open on first load so new users see the picker; the rest of the
  // editor groups stay collapsed for a clean Create view.
  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>({ format: true });

  // Brand brain — niche/audience/voice/product, threaded into every AI call.
  const [brain, setBrain] = useState<BrandBrain>(loadBrain);
  useEffect(() => { saveBrain(brain); }, [brain]);
  // Light / dark theme. A global CSS invert (in index.css, keyed off the
  // html[data-theme] attribute) flips the whole UI to a light palette without
  // re-theming every hardcoded class; media + the slideshow preview are
  // counter-inverted there so photos and exported slides stay true-color.
  const [theme, setTheme] = useState<'dark' | 'light'>(() => (loadPref('theme') === 'light' ? 'light' : 'dark'));
  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    savePref('theme', theme);
    // Mirror onto the engine HUD chrome (it lives in the counter-inverted
    // iframe, so it doesn't follow the shell's global invert on its own).
    iframeRef.current?.contentWindow?.postMessage({ type: 'setTheme', theme }, '*');
  }, [theme]);
  const toggleGroup = (id: string) => setOpenGroups((p) => ({ ...p, [id]: !p[id] }));
  // Bumped by Patterns → "Clone again". CloneFromTikTok watches this
  // and prefills its URL input + expands. Resets to empty string
  // when the panel consumes it.
  const [prefillCloneUrl, setPrefillCloneUrl] = useState('');
  // Last successful clone/proposal's structural analysis. Surfaced as
  // a small info card under the Clone panel + carried into the saved
  // Post (handleSaveToHistory) so the Patterns view + future Propose
  // runs can read it back as context.
  const [lastCloneNote, setLastCloneNote] = useState<string | null>(null);
  const [lastCloneAnalysis, setLastCloneAnalysis] = useState<CloneAnalysisSnapshot | null>(null);
  const [lastCloneSourceUrl, setLastCloneSourceUrl] = useState<string>('');
  const [lastOrigin, setLastOrigin] = useState<'manual' | 'clone' | 'propose'>('manual');
  // A score the Predict panel produced for the current draft, staged to
  // be persisted with the next "Save to history". Cleared after save (and
  // whenever the draft changes enough that the prediction is stale).
  const [pendingPrediction, setPendingPrediction] = useState<PostPrediction | null>(null);
  // Per-slide-key flag while an AI-edit is in flight. Greys out the
  // AI-edit button + shows a spinner.
  const [editingBg, setEditingBg] = useState<Record<string, boolean>>({});
  // Which slide row's source menu is open. Only one open at a time —
  // opening another closes the previous.
  const [openBgMenuKey, setOpenBgMenuKey] = useState<string | null>(null);
  // Hidden <input type="file"> per slide so each row can trigger its
  // own file picker without sharing state with other rows.
  const slideFileInputRefs = useRef<Record<string, HTMLInputElement | null>>({});
  const [saveStatus, setSaveStatus] = useState<{ kind: 'idle' } | { kind: 'saving' } | { kind: 'ok' } | { kind: 'err'; msg: string }>({ kind: 'idle' });
  // Active "pick a background for slide X" request — when set, the Library
  // shows a banner + cancel button and the next tap on an item resolves the
  // promise and writes back into slideBgs.
  const [pickRequest, setPickRequest] = useState<{
    slideKey: string;
    slideLabel: string;
    resolve: (mediaId: string | null) => void;
  } | null>(null);
  // Thumbnails for the per-slide bg picker rows. Resolved async from
  // IndexedDB (for media items) or used as-is (for direct URLs). Cleared
  // and recreated whenever the slideBgs map changes; object URLs from
  // previous resolutions get revoked in the cleanup below.
  const [bgThumbs, setBgThumbs] = useState<Record<string, string>>({});
  const iframeRef = useRef<HTMLIFrameElement | null>(null);
  const backupInputRef = useRef<HTMLInputElement | null>(null);
  const captionRef = useRef<HTMLTextAreaElement | null>(null);

  // Insert an emoji at the caption's cursor (or append if it isn't focused).
  function insertEmoji(emoji: string) {
    const el = captionRef.current;
    if (!el) {
      setCaption((c) => c + emoji);
      return;
    }
    const s = el.selectionStart ?? caption.length;
    const e = el.selectionEnd ?? caption.length;
    setCaption(caption.slice(0, s) + emoji + caption.slice(e));
    requestAnimationFrame(() => {
      el.focus();
      const pos = s + emoji.length;
      el.setSelectionRange(pos, pos);
    });
  }
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  // Modifier-key label for the shortcuts sheet — ⌘ on Apple, Ctrl elsewhere.
  const mod = useMemo(() => (typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform) ? '⌘' : 'Ctrl'), []);
  const [showOnboarding, setShowOnboarding] = useState(shouldOnboard);
  // Number of slides the engine actually rendered — drives the navigator.
  const [slideCount, setSlideCount] = useState(0);
  // TikTok safe-zone guide overlay on the preview (off by default). The
  // engine strips it automatically during any capture, so it never exports.
  const [safeZone, setSafeZone] = useState(() => loadPref('safeZone') === '1');
  // When loading a draft with overlays, they're applied on the next 'rendered'.
  const pendingOverlaysRef = useRef<Record<string, unknown> | null>(null);

  // Ask the engine for the current overlays so they can be saved with a draft.
  function captureOverlays(): Promise<Record<string, unknown> | null> {
    return new Promise((resolve) => {
      const iframe = iframeRef.current;
      if (!iframe?.contentWindow) { resolve(null); return; }
      const requestId = Math.random().toString(36).slice(2);
      const onMsg = (e: MessageEvent) => {
        const m = e.data as { type?: string; requestId?: string; overlays?: Record<string, unknown> };
        if (!m || m.type !== 'overlays' || m.requestId !== requestId) return;
        window.removeEventListener('message', onMsg);
        clearTimeout(t);
        resolve(m.overlays && typeof m.overlays === 'object' ? m.overlays : {});
      };
      window.addEventListener('message', onMsg);
      const t = setTimeout(() => { window.removeEventListener('message', onMsg); resolve(null); }, 4000);
      iframe.contentWindow.postMessage({ type: 'getOverlays', requestId }, '*');
    });
  }

  // Keep on-slide overlays (pasted photos / text) attached to their slide when
  // the content order or count changes via Quick Edit. Capture the live
  // overlays — or the pending set from an earlier reorder that hasn't rendered
  // yet, so rapid edits compose correctly — remap the slide-index keys, stash
  // them for the next render, and re-render (via renderRef so it sees the
  // just-updated JSON) so the new order and relocated overlays land together.
  async function handleSlidesReordered(info: { newOrder: number[]; hookOffset: number; oldLen: number }) {
    const base = (pendingOverlaysRef.current as OverlayMap | null) ?? ((await captureOverlays()) as OverlayMap | null);
    if (base && Object.keys(base).length > 0) {
      pendingOverlaysRef.current = remapOverlays(base, info.hookOffset, info.oldLen, info.newOrder) as Record<string, unknown>;
    }
    setTimeout(() => { void renderRef.current({ switchView: false }); }, 60);
  }

  function jumpToSlide(index: number) {
    previewIndexRef.current = index;
    iframeRef.current?.contentWindow?.postMessage({ type: 'scrollToSlide', index }, '*');
  }

  async function handleExportBackup() {
    try {
      const blob = await exportBackup();
      downloadBlob(blob, `iro-backup-${timestampSlug()}.json`);
      ui.notify('Backup exported.', { type: 'success' });
    } catch (e) {
      ui.notify('Export failed: ' + (e as Error).message, { type: 'error' });
    }
  }

  async function handleImportBackup(file: File) {
    if (!(await ui.confirm({ title: 'Import backup', message: IMPORT_BACKUP_WARNING, confirmLabel: 'Import and replace', danger: true }))) return;
    try {
      const text = await file.text();
      const r = await importBackup(text);
      ui.notify(`Restored ${r.posts} post${r.posts === 1 ? '' : 's'}${r.settingsRestored ? ' + settings' : ''}. Reloading…`, { type: 'success' });
      setTimeout(() => window.location.reload(), 900);
    } catch (e) {
      ui.notify('Import failed: ' + (e as Error).message, { type: 'error' });
    }
  }

  // When tier changes, keep the current variant if the new tier has it; otherwise reset to base.
  function handleTierChange(newTier: Mascot) {
    setMascot(newTier);
    if (!VARIANTS_BY_TIER[newTier].includes(variant)) setVariant('base');
  }

  useEffect(() => {
    try {
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({
          mascot,
          variant,
          platform,
          jsonText,
          slideBgs,
          slideBgAdjust,
          caption,
          preset,
          pexelsKey,
          pixabayKey,
          unsplashKey,
          anthropicKey,
          claudeModel,
          openaiKey,
          design,
          nativeTextOverlay,
          attribution,
          attrPresets,
        }),
      );
    } catch {}
  }, [
    mascot,
    variant,
    platform,
    jsonText,
    slideBgs,
    slideBgAdjust,
    caption,
    preset,
    pexelsKey,
    pixabayKey,
    unsplashKey,
    anthropicKey,
    claudeModel,
    openaiKey,
    design,
    nativeTextOverlay,
    attribution,
    attrPresets,
  ]);

  useEffect(() => {
    const onMessage = (e: MessageEvent) => {
      const msg = e.data;
      if (!msg || typeof msg !== 'object') return;
      if (msg.type === 'rendered') {
        setStatus({ kind: 'ok', at: Date.now() });
        if (typeof msg.slideCount === 'number') { setSlideCount(msg.slideCount); previewIndexRef.current = 0; }
        // A draft is being loaded with its own overlays — re-apply them now
        // that the new slides exist (consumed once).
        if (pendingOverlaysRef.current !== null) {
          const ov = pendingOverlaysRef.current;
          pendingOverlaysRef.current = null;
          iframeRef.current?.contentWindow?.postMessage({ type: 'setOverlays', overlays: ov }, '*');
        }
      }
      if (msg.type === 'error') setStatus({ kind: 'err', msg: String(msg.message || 'render failed') });
      // App Stack: the user dragged an icon+text cluster (or dblclicked to
      // change its layout) in the preview. The engine already shows it —
      // fold x/y/layout back into the JSON so the change survives the next
      // render and is persisted.
      if (msg.type === 'appLayout' && typeof msg.index === 'number') {
        setJsonText((prev) => {
          try {
            const o = JSON.parse(stripJsonWrappers(prev.trim())) as { apps?: Record<string, unknown>[] };
            if (Array.isArray(o.apps) && o.apps[msg.index]) {
              o.apps[msg.index] = { ...o.apps[msg.index], x: msg.x, y: msg.y, layout: msg.layout };
              return JSON.stringify(o, null, 2);
            }
          } catch {}
          return prev;
        });
      }
      // Curated List: the user dragged the heading/label/card (or the hook
      // title) in the preview. Fold the defined position fields back into
      // the JSON so the layout persists and survives re-renders.
      if (msg.type === 'curatedLayout' && typeof msg.key === 'string') {
        const m = msg as Record<string, unknown> & { key: string };
        const FIELDS = ['x', 'y', 'headX', 'headY', 'labelX', 'labelY', 'cardX', 'cardY', 'cardW'];
        setJsonText((prev) => {
          try {
            const o = JSON.parse(stripJsonWrappers(prev.trim())) as {
              hook?: Record<string, unknown>;
              picks?: Record<string, unknown>[];
            };
            const target = m.key === 'hook' ? o.hook : (Array.isArray(o.picks) ? o.picks[Number(m.key)] : undefined);
            if (!target) return prev;
            const patch: Record<string, unknown> = { ...target };
            for (const f of FIELDS) if (typeof m[f] === 'number') patch[f] = m[f];
            if (m.key === 'hook') o.hook = patch;
            else (o.picks as Record<string, unknown>[])[Number(m.key)] = patch;
            return JSON.stringify(o, null, 2);
          } catch {}
          return prev;
        });
      }
    };
    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, []);

  // Resolve every entry in slideBgs to a thumbnail URL. Direct URLs pass
  // through; media-bank IDs hit IndexedDB and become Blob object URLs
  // we revoke on cleanup.
  useEffect(() => {
    let cancelled = false;
    const created: string[] = [];

    (async () => {
      const next: Record<string, string> = {};
      for (const [slideKey, bg] of Object.entries(slideBgs)) {
        if (!bg) continue;
        if (bg.type === 'url') {
          next[slideKey] = bg.url;
        } else {
          const item = await getItem(bg.mediaId);
          if (cancelled) return;
          if (item) {
            const url = URL.createObjectURL(item.blob);
            next[slideKey] = url;
            created.push(url);
          }
        }
      }
      if (!cancelled) setBgThumbs(next);
    })();

    return () => {
      cancelled = true;
      for (const url of created) URL.revokeObjectURL(url);
    };
  }, [slideBgs]);

  function parseJson(silent = false): Record<string, unknown> | null {
    const t = jsonText.trim();
    if (!t) {
      if (!silent) setStatus({ kind: 'err', msg: 'JSON is empty.' });
      return null;
    }
    const stripped = stripJsonWrappers(t);
    try {
      return unwrapClonePayload(JSON.parse(stripped)) as Record<string, unknown>;
    } catch (e) {
      try {
        return unwrapClonePayload(new Function('return (' + stripped + ')')()) as Record<string, unknown>;
      } catch {
        if (!silent) setStatus({ kind: 'err', msg: 'Invalid JSON — check quotes/commas. ' + (e as Error).message });
        return null;
      }
    }
  }

  // Slide list for the per-slide bg picker. Re-parses lazily on JSON edits;
  // returns [] if the JSON is currently broken so the picker just collapses.
  const slideMetas = useMemo(() => {
    const parsed = parseJson(true);
    return parsed ? extractSlideMeta(parsed) : [];
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [jsonText]);

  // Resolve a SlideBg into an actual URL the engine can use.
  // For media items: read the Blob from IndexedDB and convert to a data URL,
  // since blob: URLs from the parent document aren't always reachable inside
  // a srcDoc iframe (Safari quirk).
  async function resolveSlideBg(bg: SlideBg | undefined): Promise<string | null> {
    if (!bg) return null;
    if (bg.type === 'url') return bg.url;
    const item = await getItem(bg.mediaId);
    if (!item) return null;
    return await blobToDataUrl(item.blob);
  }

  // Tracks whether the engine has finished its first render, so the live
  // design effect doesn't post a design-only update before any slides exist.
  const engineReadyRef = useRef(false);

  // `switchView` defaults to true (a user-initiated render jumps mobile to
  // the Preview tab). The initial auto-render on iframe load passes false so
  // a phone user isn't yanked away from the Edit controls on first open.
  async function handleRender(opts?: { switchView?: boolean }) {
    const switchView = opts?.switchView !== false;
    const parsed = parseJson();
    if (!parsed) return;
    const iframe = iframeRef.current;
    if (!iframe || !iframe.contentWindow) {
      setStatus({ kind: 'err', msg: 'Engine iframe not ready.' });
      return;
    }
    setStatus({ kind: 'rendering' });

    // A pasted/authored JSON's own `preset` is authoritative — it's the exact
    // shape the content was written for (e.g. a curated_list's hook + picks
    // only render under curated_list). Honor it and sync the Format pill so
    // pasting a complete deck "just works"; fall back to the sidebar format
    // only when the JSON doesn't declare a known preset.
    const jsonPreset = (typeof parsed.preset === 'string' && (PRESET_KEYS as readonly string[]).includes(parsed.preset))
      ? (parsed.preset as PresetKey)
      : null;
    const effPreset: PresetKey = jsonPreset || preset;
    if (jsonPreset && jsonPreset !== preset) setPreset(jsonPreset);
    const slides: Record<string, unknown> = { ...parsed, mascot: mascotKey(mascot, variant), platform, preset: effPreset, swipeHint };

    // Creator handle: the HUD "Creator handle" field is the single source
    // of truth, so a blank field reliably removes the handle (overriding
    // any "@tryiro" left in older saved JSON). Only stamped on formats
    // toggled on for the handle (polished styles by default).
    slides.attribution = attrPresets[effPreset] === true ? attribution.trim() : '';

    // Per-photo crop adjustments, keyed by the resolved URL so the engine
    // can apply pan/zoom to that exact background.
    const bgAdjust: Record<string, { pos: string; zoom: number; ar?: number; darken?: number }> = {};
    const recordAdjust = (key: string, url: string | null) => {
      if (!url) return;
      const a = slideBgAdjust[key];
      // Record when the crop OR the darken differs from the default.
      if (a && (a.x !== 50 || a.y !== 50 || a.zoom !== 1 || (a.darken || 0) > 0)) {
        bgAdjust[url] = { pos: `${a.x}% ${a.y}%`, zoom: a.zoom, ar: a.ar, darken: a.darken };
      }
    };

    // Resolve and inject bg per-slide. Done in parallel so big slideshows with
    // multiple uploaded photos don't render serially.
    const hookBg = await resolveSlideBg(slideBgs['hook']);
    if (hookBg && slides.hook && typeof slides.hook === 'object') {
      slides.hook = { ...(slides.hook as object), bg: hookBg };
    }
    recordAdjust('hook', hookBg);
    const ctaBg = await resolveSlideBg(slideBgs['cta']);
    if (ctaBg && slides.cta && typeof slides.cta === 'object') {
      slides.cta = { ...(slides.cta as object), bg: ctaBg };
    }
    recordAdjust('cta', ctaBg);

    // Native-overlay mode: blank the text fields on hook + cta so the
    // engine renders bg + mascot only. The user types the actual hook
    // and CTA copy in TikTok's editor after upload — algorithm reads
    // native text overlays better than baked-in PNG text per the
    // article. Middle slides keep their baked-in text since the
    // algorithm cares less there.
    if (nativeTextOverlay) {
      if (slides.hook && typeof slides.hook === 'object') {
        slides.hook = {
          ...(slides.hook as Record<string, unknown>),
          headline: '', sub: '', text: '', supporting: '', subline: '',
        };
      }
      if (slides.cta && typeof slides.cta === 'object') {
        slides.cta = {
          ...(slides.cta as Record<string, unknown>),
          headline: '', instructionAbove: '', searchTerm: '', instructionBelow: '', slogan: '',
        };
      }
    }
    // Walk every known content array. Each preset's content lives under
    // a different key (prompt_pack→prompts, pain_story→beats, meme_pov
    // →panels) and the slideBgs map uses a parallel key prefix.
    const contentArrays: { field: string; prefix: string }[] = [
      { field: 'prompts', prefix: 'prompt' },
      { field: 'beats', prefix: 'beat' },
      { field: 'panels', prefix: 'panel' },
      // For product_demo, item.bg becomes the screenshot inside the
      // phone mockup — same picker UX, different rendering surface.
      { field: 'features', prefix: 'feature' },
      { field: 'items', prefix: 'item' },
      { field: 'apps', prefix: 'app' },
      { field: 'tools', prefix: 'tool' },
      { field: 'picks', prefix: 'pick' },
      { field: 'tiers', prefix: 'tier' },
      { field: 'skills', prefix: 'skill' },
      { field: 'habits', prefix: 'habit' },
      // New social / broadcast formats — photo sits behind the card / chyron.
      { field: 'reviews', prefix: 'review' },
      { field: 'tweets', prefix: 'tweet' },
      { field: 'notes', prefix: 'note' },
      { field: 'posts', prefix: 'post' },
      { field: 'stories', prefix: 'story' },
      { field: 'searches', prefix: 'search' },
    ];
    for (const { field, prefix } of contentArrays) {
      const arr = slides[field];
      if (!Array.isArray(arr)) continue;
      slides[field] = await Promise.all(
        (arr as Record<string, unknown>[]).map(async (item, i) => {
          const bg = await resolveSlideBg(slideBgs[`${prefix}:${i}`]);
          recordAdjust(`${prefix}:${i}`, bg);
          return bg ? { ...item, bg } : item;
        }),
      );
    }

    // tool_ranks: per-category slide backgrounds + per-tool logo discs.
    if (Array.isArray(slides['categories'])) {
      slides['categories'] = await Promise.all(
        (slides['categories'] as Record<string, unknown>[]).map(async (cat, i) => {
          const next: Record<string, unknown> = { ...cat };
          const bg = await resolveSlideBg(slideBgs[`cat:${i}`]);
          recordAdjust(`cat:${i}`, bg);
          if (bg) next.bg = bg;
          if (Array.isArray(cat.tools)) {
            next.tools = await Promise.all(
              (cat.tools as Record<string, unknown>[]).map(async (tool, j) => {
                const iconUrl = await resolveSlideBg(slideBgs[`tool-icon:${i}:${j}`]);
                return iconUrl ? { ...tool, iconUrl } : tool;
              }),
            );
          }
          return next;
        }),
      );
    }

    // Resolve app icons for app_stack — separate from backgrounds.
    if (Array.isArray(slides['apps'])) {
      slides['apps'] = await Promise.all(
        (slides['apps'] as Record<string, unknown>[]).map(async (item, i) => {
          const iconUrl = await resolveSlideBg(slideBgs[`app-icon:${i}`]);
          return iconUrl ? { ...item, iconUrl } : item;
        }),
      );
    }

    // Resolve tool logos for output_vs_hype — same picker UX as app icons,
    // travels to the engine as `logoUrl` on each tool.
    if (Array.isArray(slides['tools'])) {
      slides['tools'] = await Promise.all(
        (slides['tools'] as Record<string, unknown>[]).map(async (item, i) => {
          const logoUrl = await resolveSlideBg(slideBgs[`tool-logo:${i}`]);
          return logoUrl ? { ...item, logoUrl } : item;
        }),
      );
    }

    // Resolve recommendation cards for curated_list — the second image on
    // each slide (book / podcast / app screenshot), as `cardUrl`.
    if (Array.isArray(slides['picks'])) {
      slides['picks'] = await Promise.all(
        (slides['picks'] as Record<string, unknown>[]).map(async (item, i) => {
          const cardUrl = await resolveSlideBg(slideBgs[`pick-card:${i}`]);
          return cardUrl ? { ...item, cardUrl } : item;
        }),
      );
    }

    // skill_list: a picked thumbnail / icon / screenshots win; otherwise each
    // skill's YouTube link is turned into its thumbnail automatically
    // (maxres → sd → hq) as a data URL, so html2canvas exports never hit CORS.
    if (Array.isArray(slides['skills'])) {
      slides['skills'] = await Promise.all(
        (slides['skills'] as Record<string, unknown>[]).map(async (item, i) => {
          if (!item || typeof item !== 'object') return item;
          const next: Record<string, unknown> = { ...item };
          if (next.app && typeof next.app === 'object') {
            const app: Record<string, unknown> = { ...(next.app as Record<string, unknown>) };
            // A picked image wins; otherwise a URL given in the JSON (e.g. an
            // App Store screenshot) is fetched into a data URL for export.
            const icon = await resolveSlideBg(slideBgs[`skill-icon:${i}`]);
            if (icon) app.icon = icon;
            else if (app.icon) app.icon = (await resolveImageUrl(app.icon)) || app.icon;
            const given = Array.isArray(app.screenshots) ? [...(app.screenshots as unknown[])] : [];
            for (let j = 0; j < 3; j++) {
              const shot = await resolveSlideBg(slideBgs[`skill-shot:${i}:${j}`]);
              if (shot) given[j] = shot;
              else if (given[j]) given[j] = (await resolveImageUrl(given[j])) || given[j];
            }
            app.screenshots = given.filter(Boolean);
            next.app = app;
          } else {
            const video: Record<string, unknown> = { ...((next.video as Record<string, unknown>) || {}) };
            const picked = await resolveSlideBg(slideBgs[`skill-thumb:${i}`]);
            if (picked) video.thumbUrl = picked;
            else {
              const auto = await resolveYouTubeThumb(video);
              if (auto) video.thumbUrl = auto;
            }
            next.video = video;
          }
          return next;
        }),
      );
    }

    // A deck can carry its own per-slide `darken` next to each `bg` photo;
    // honour it unless the Adjust panel already set that photo.
    slides.bgAdjust = applyDeckDarken(slides, contentArrays.map((c) => c.field), bgAdjust);
    iframe.contentWindow.postMessage({ type: 'render', slides, design: designPayload(design) }, '*');
    engineReadyRef.current = true;
    // On a user-initiated render, jump to the preview so they see the result
    // (and flip desktop's main pane back from the Library). The initial
    // auto-render skips this so mobile users keep their place on Edit.
    if (switchView) {
      setMobileView('preview');
      setMainView('preview');
    }
  }

  // Open the Library in pick-a-bg mode and resolve once the user chooses or cancels.
  function pickBgFromLibrary(slideKey: string, slideLabel: string): Promise<string | null> {
    return new Promise((resolve) => {
      setPickRequest({ slideKey, slideLabel, resolve });
      setMainView('library');
      setMobileView('library');
    });
  }

  async function handlePickForSlide(slideKey: string, slideLabel: string) {
    const mediaId = await pickBgFromLibrary(slideKey, slideLabel);
    setPickRequest(null);
    setMainView('preview');
    if (mediaId) {
      setSlideBgs((prev) => ({ ...prev, [slideKey]: { type: 'media', mediaId } }));
    }
    // Bring the user back to the Edit tab on mobile so they see the change.
    setMobileView('edit');
  }

  async function handlePasteUrlForSlide(slideKey: string) {
    const url = await ui.prompt({ title: 'Paste image URL', message: 'Pinterest, any CDN, anywhere — we proxy it.', placeholder: 'https://…', confirmLabel: 'Add' });
    if (!url) return;
    const trimmed = url.trim();
    // Data URLs are same-origin so they're fine to hand straight to
    // the engine. HTTP(S) URLs need to flow through the proxy and
    // land in the media bank — most CDNs (Pinterest, image scrapers,
    // etc.) don't send CORS headers, which means html2canvas can't
    // capture them during the slide-export step.
    if (trimmed.startsWith('data:')) {
      setSlideBgs((prev) => ({ ...prev, [slideKey]: { type: 'url', url: trimmed } }));
      return;
    }
    setEditingBg((prev) => ({ ...prev, [slideKey]: true }));
    try {
      const res = await studioFetch(`/api/proxy-image?url=${encodeURIComponent(trimmed)}`);
      if (!res.ok) {
        let detail = '';
        try {
          const j = (await res.json()) as { error?: string };
          detail = j?.error || '';
        } catch {}
        throw new Error(detail || `Proxy returned ${res.status}`);
      }
      const blob = await res.blob();
      await saveAndAssignBlob(slideKey, blob, `url-paste-${Date.now()}`);
    } catch (e) {
      ui.notify(
        `Couldn't fetch that URL: ${(e as Error).message}. If the source has hotlink protection, save the image and use Upload instead.`,
        { type: 'error' },
      );
    } finally {
      setEditingBg((prev) => {
        const next = { ...prev };
        delete next[slideKey];
        return next;
      });
    }
  }

  // Copy one slide's background onto every slide for a unified look. Skips
  // the icon/logo/card sub-slots (those aren't full-slide backgrounds).
  function handleApplyBgToAll(sourceKey: string) {
    const src = slideBgs[sourceKey];
    if (!src) { ui.notify('Set a background on this slide first.', { type: 'info' }); return; }
    const targets = slideMetas.map((m) => m.key).filter((k) => !/-(icon|logo|card|thumb|shot):/.test(k));
    setSlideBgs((prev) => {
      const next = { ...prev };
      for (const k of targets) next[k] = src;
      return next;
    });
    setOpenBgMenuKey(null);
    setTimeout(() => void handleRender({ switchView: false }), 60);
    ui.notify(`Applied to ${targets.length} slide${targets.length === 1 ? '' : 's'}.`, { type: 'success' });
  }

  // One-tap relevant background: derive a search term from the slide's own
  // text and pull the first keyless-Openverse result. Free (no OpenAI key) —
  // complements the AI-image generator. Bytes route through the stock proxy
  // for canvas-safe export, same as the Library stock import.
  // Search keyless Openverse from a slide-meta label and import the first
  // result, returning its media id (or null when nothing matched). Shared by
  // the single-slide action and the whole-deck auto-fill.
  async function resolveStockBgForLabel(label: string): Promise<{ mediaId: string; query: string } | null> {
    const seed = cleanLabelForQuery(label);
    const query = (extractStockQuery(seed) || seed.slice(0, 30)).trim();
    if (!query) return null;
    const { searchStock, fetchStockBlob, pickBestStockPhoto, bestStockProvider } = await import('./stockPhotos');
    const { provider, key } = bestStockProvider({ pexels: pexelsKey, unsplash: unsplashKey, pixabay: pixabayKey });
    const photos = await searchStock(provider, query, key, 8);
    const photo = pickBestStockPhoto(photos);
    if (!photo) return null;
    const blob = await fetchStockBlob(photo);
    const item = await addStockItem({
      blob,
      mimeType: blob.type || 'image/jpeg',
      name: `${photo.provider}-${query.replace(/\s+/g, '-').slice(0, 40)}`,
      source: { provider: photo.provider, photographer: photo.photographer, photographerUrl: photo.photographerUrl, photoUrl: photo.photoUrl },
    });
    return { mediaId: item.id, query };
  }

  async function handleStockBgForSlide(slideKey: string, label: string) {
    setOpenBgMenuKey(null);
    ui.notify('Finding a photo…', { type: 'info' });
    try {
      const r = await resolveStockBgForLabel(label);
      if (!r) { ui.notify('No stock match for this slide. Try My Library or a URL.', { type: 'info' }); return; }
      setSlideBgs((prev) => ({ ...prev, [slideKey]: { type: 'media', mediaId: r.mediaId } }));
      if (PHOTO_TEXT_PRESETS.has(preset)) {
        setSlideBgAdjust((prev) => prev[slideKey]?.darken ? prev : { ...prev, [slideKey]: { ...(prev[slideKey] || DEFAULT_CROP), darken: 0.4 } });
      }
      setTimeout(() => void handleRender({ switchView: false }), 60);
      ui.notify(`Added a photo for “${r.query}”.`, { type: 'success' });
    } catch (e) {
      ui.notify(`Stock search failed: ${(e as Error).message}`, { type: 'error' });
    }
  }

  // Fill a free Openverse background for every slide that doesn't already
  // have one, in one tap. Leaves slides the creator already set alone, and
  // skips the icon/logo/card sub-slots. Assigns in one batch at the end.
  async function handleAutoFillStockBgs() {
    const slots = slideMetas.filter((m) => !/-(icon|logo|card|thumb|shot):/.test(m.key) && !slideBgs[m.key]);
    if (!slots.length) { ui.notify('Every slide already has a background.', { type: 'info' }); return; }
    setAutoBgBusy(`0/${slots.length}`);
    const updates: SlideBgMap = {};
    let done = 0; let missed = 0;
    for (let i = 0; i < slots.length; i++) {
      setAutoBgBusy(`${i + 1}/${slots.length}`);
      try {
        const r = await resolveStockBgForLabel(slots[i].label);
        if (r) { updates[slots[i].key] = { type: 'media', mediaId: r.mediaId }; done++; } else missed++;
      } catch { missed++; }
    }
    if (done > 0) {
      setSlideBgs((prev) => ({ ...prev, ...updates }));
      if (PHOTO_TEXT_PRESETS.has(preset)) {
        setSlideBgAdjust((prev) => {
          const next = { ...prev };
          for (const k of Object.keys(updates)) {
            if (!next[k]?.darken) next[k] = { ...(next[k] || DEFAULT_CROP), darken: 0.4 };
          }
          return next;
        });
      }
      setTimeout(() => void handleRender({ switchView: false }), 80);
    }
    setAutoBgBusy(null);
    ui.notify(`Filled ${done} background${done === 1 ? '' : 's'}${missed ? ` · ${missed} had no match` : ''}.`, { type: done ? 'success' : 'info' });
  }

  // Resolve the deck's media backgrounds to a photo-credits line (or '').
  // Shared by the copy-credits button and the post-pack builders.
  async function gatherPhotoCredits(): Promise<string> {
    const ids = Object.values(slideBgs)
      .filter((b): b is { type: 'media'; mediaId: string } => !!b && (b as { type?: string }).type === 'media')
      .map((b) => b.mediaId);
    if (!ids.length) return '';
    const sources: { provider?: string; photographer?: string }[] = [];
    for (const id of Array.from(new Set(ids))) {
      const item = await getItem(id);
      if (item?.source) sources.push(item.source);
    }
    const { formatPhotoCredits } = await import('./stockPhotos');
    return formatPhotoCredits(sources);
  }

  // Copy attribution for the deck's stock photos (Unsplash requires it; the
  // rest appreciate it).
  async function handleCopyCredits() {
    const credits = await gatherPhotoCredits();
    if (!credits) { ui.notify('No attributable photos (uploads/unknowns only).', { type: 'info' }); return; }
    try { await navigator.clipboard.writeText(credits); ui.notify('Photo credits copied — add to your caption or first comment.', { type: 'success' }); }
    catch { await ui.prompt({ title: 'Photo credits', message: 'Copy this:', defaultValue: credits, confirmLabel: 'Done' }); }
  }

  // Clear every slide's background in one go — the undo for a bulk apply /
  // auto-fill. Confirmed since it throws away the whole deck's photos.
  async function handleClearAllBgs() {
    const keys = slideMetas.map((m) => m.key).filter((k) => slideBgs[k]);
    if (!keys.length) { ui.notify('No backgrounds to clear.', { type: 'info' }); return; }
    if (!(await ui.confirm({ message: `Clear ${keys.length} background${keys.length === 1 ? '' : 's'} from this deck?`, confirmLabel: 'Clear all' }))) return;
    setSlideBgs((prev) => { const next = { ...prev }; for (const k of keys) delete next[k]; return next; });
    setSlideBgAdjust((prev) => { const next = { ...prev }; for (const k of keys) delete next[k]; return next; });
    setTimeout(() => void handleRender({ switchView: false }), 60);
    ui.notify(`Cleared ${keys.length} background${keys.length === 1 ? '' : 's'}.`, { type: 'success' });
  }

  function handleClearBgForSlide(slideKey: string) {
    setSlideBgs((prev) => {
      const next = { ...prev };
      delete next[slideKey];
      return next;
    });
    setSlideBgAdjust((prev) => {
      if (!prev[slideKey]) return prev;
      const next = { ...prev };
      delete next[slideKey];
      return next;
    });
    setOpenCropKey((k) => (k === slideKey ? null : k));
  }

  // Per-tool media (logo + optional background) is keyed by slide index in
  // slideBgs, but the tool's name/values live in the JSON. So when the
  // Output vs Hype editor reorders or removes a tool, we have to move the
  // index-keyed media in lockstep — otherwise the logo/background would
  // stay on the old row while everything else shifts.
  const TOOL_BG_PREFIXES = ['tool', 'tool-logo'];
  function swapToolBgs(from: number, to: number) {
    setSlideBgs((prev) => {
      const next = { ...prev };
      for (const p of TOOL_BG_PREFIXES) {
        const ka = `${p}:${from}`;
        const kb = `${p}:${to}`;
        const va = next[ka];
        const vb = next[kb];
        if (vb !== undefined) next[ka] = vb; else delete next[ka];
        if (va !== undefined) next[kb] = va; else delete next[kb];
      }
      return next;
    });
  }
  function shiftToolBgsAfterRemove(idx: number, count: number) {
    setSlideBgs((prev) => {
      const next = { ...prev };
      for (const p of TOOL_BG_PREFIXES) {
        for (let k = idx; k < count - 1; k++) {
          const cur = `${p}:${k}`;
          const nxt = `${p}:${k + 1}`;
          if (next[nxt] !== undefined) next[cur] = next[nxt]; else delete next[cur];
        }
        delete next[`${p}:${count - 1}`];
      }
      return next;
    });
  }

  // Triggered by Patterns → "Clone again". Switches the user back to
  // the Edit pane and feeds the source URL into the Clone panel.
  function handleCloneAgain(sourceUrl: string) {
    setMainView('preview');
    setMobileView('edit');
    setOpenGroups((p) => ({ ...p, ai: true })); // reveal the Clone panel
    setPrefillCloneUrl(sourceUrl);
  }

  // From the Hook Library → "→ Editor". Prepend the proven hook to the
  // caption (so it becomes the first line / TikTok hook) and jump back to
  // the Edit pane so the user can build the rest of the post around it.
  // Append the account's best-performing hashtags (that aren't already in
  // the caption) — mined from scored history.
  async function handleSuggestHashtags() {
    const posts = await listPosts();
    const tags = suggestHashtags(caption, posts, 6);
    if (tags.length === 0) {
      ui.notify('No proven hashtags yet — score a few posts in the Stats tab first.', { type: 'info' });
      return;
    }
    const add = tags.map((t) => '#' + t).join(' ');
    setCaption((prev) => (prev.trim() ? prev.trimEnd() + '\n\n' + add : add));
  }

  // One-tap caption cleanup: dedup hashtags, drop stray blank lines/spaces.
  async function handleTidyCaption() {
    if (!caption.trim()) return;
    const { tidyCaption } = await import('./captionAI');
    const cleaned = tidyCaption(caption);
    if (cleaned === caption) { ui.notify('Caption is already tidy.', { type: 'info' }); return; }
    setCaption(cleaned);
    ui.notify('Tidied — removed duplicate tags & extra spacing.', { type: 'success' });
  }

  // Move the trailing hashtag block out of the caption and onto the clipboard
  // so it can be pasted as the first comment — a common reach tactic (the
  // algorithm favors captions that aren't a wall of tags).
  async function handleHashtagsToComment() {
    const { splitForFirstComment } = await import('./captionAI');
    const { body, hashtags } = splitForFirstComment(caption);
    if (!hashtags) { ui.notify('No trailing hashtags to move.', { type: 'info' }); return; }
    setCaption(body);
    try {
      await navigator.clipboard?.writeText(hashtags);
      ui.notify('Hashtags copied — paste them as your first comment. Caption is now clean.', { type: 'success' });
    } catch {
      ui.notify('Caption cleaned. Copy the hashtags from your notes to post as the first comment.', { type: 'info' });
    }
  }

  const [aiTagsBusy, setAiTagsBusy] = useState(false);
  async function handleAiHashtags() {
    if (!anthropicKey) { ui.notify('Add an Anthropic API key in Settings to use this.', { type: 'error' }); return; }
    setAiTagsBusy(true);
    try {
      const { generateHashtagsAI } = await import('./captionAI');
      const fresh = await generateHashtagsAI({ json: jsonText, preset, apiKey: anthropicKey, model: claudeModel });
      if (!fresh.length) { ui.notify('No hashtags returned.', { type: 'info' }); return; }
      setCaption((prev) => {
        const has = new Set(parseHashtags(prev).map((t) => t.toLowerCase()));
        const add = fresh.filter((t) => !has.has(t.toLowerCase()));
        if (!add.length) { ui.notify('Those tags are already in the caption.', { type: 'info' }); return prev; }
        const block = add.map((t) => '#' + t).join(' ');
        return prev.trim() ? prev.trimEnd() + (/#\w/.test(prev) ? ' ' : '\n\n') + block : block;
      });
    } catch (e) {
      ui.notify(`Hashtag generation failed: ${(e as Error).message}`, { type: 'error' });
    } finally {
      setAiTagsBusy(false);
    }
  }

  // ---- Saved hashtag sets ----
  async function handleSaveHashtagSet() {
    const tags = parseHashtags(caption);
    if (!tags.length) { ui.notify('Add some #hashtags to the caption first.', { type: 'info' }); return; }
    const name = await ui.prompt({ title: 'Save hashtag set', message: `Name this set of ${tags.length} tags.`, placeholder: 'e.g. AI niche', confirmLabel: 'Save' });
    if (!name || !name.trim()) return;
    setHashtagSets(saveSet(name, tags));
    ui.notify('Hashtag set saved.', { type: 'success' });
  }
  function handleInsertHashtagSet(s: HashtagSet) {
    const add = formatTags(s.tags);
    setCaption((prev) => {
      const has = new Set(parseHashtags(prev).map((t) => t.toLowerCase()));
      const fresh = s.tags.filter((t) => !has.has(t.toLowerCase()));
      if (!fresh.length) return prev;
      const block = formatTags(fresh);
      return prev.trim() ? prev.trimEnd() + (/#\w/.test(prev) ? ' ' : '\n\n') + block : add;
    });
  }

  // Write a fresh caption + hashtags with Claude from the current slide
  // content. Learns the user's voice from their recent saved captions.
  const [captionAiBusy, setCaptionAiBusy] = useState(false);
  const [captionTone, setCaptionTone] = useState(() => loadPref('captionTone') || 'Auto');
  // Reminder of the trending sound to add at post time. Persisted (survives
  // reload) and saved with each draft.
  const [audioNote, setAudioNote] = useState(() => loadPref('audioNote'));
  useEffect(() => { savePref('audioNote', audioNote); }, [audioNote]);
  // Posting hour (0-23) used by the "spread across the week" auto-scheduler.
  const [scheduleHour, setScheduleHour] = useState<number>(() => { const v = Number(loadPref('scheduleHour')); return v >= 0 && v <= 23 ? v : 18; });
  useEffect(() => { savePref('scheduleHour', String(scheduleHour)); }, [scheduleHour]);
  const [translateLang, setTranslateLang] = useState('Spanish');
  const [translateBusy, setTranslateBusy] = useState(false);

  // Translate the current caption into another language for a different
  // audience. Save as a draft afterward to keep one post per market.
  const [punchBusy, setPunchBusy] = useState(false);
  async function handlePunchUpCaption() {
    if (!caption.trim()) { ui.notify('Write a caption first.', { type: 'info' }); return; }
    if (!anthropicKey) { ui.notify('Add an Anthropic API key in Settings to use this.', { type: 'error' }); return; }
    setPunchBusy(true);
    try {
      const { punchUpCaption } = await import('./captionAI');
      const out = await punchUpCaption({ caption, apiKey: anthropicKey, model: claudeModel });
      setCaption(out);
      ui.notify('Caption punched up.', { type: 'success' });
    } catch (e) {
      ui.notify(`Failed: ${(e as Error).message}`, { type: 'error' });
    } finally {
      setPunchBusy(false);
    }
  }

  // AI hook variations — generate alternative opening lines to A/B test the
  // single highest-leverage line. Results show as clickable chips below the
  // hook meter; tapping one swaps it into the caption's first line.
  const [hookVarsBusy, setHookVarsBusy] = useState(false);
  const [hookVars, setHookVars] = useState<string[] | null>(null);
  // Free, offline hook-formula suggestions (no API). Null = hidden.
  const [hookIdeas, setHookIdeas] = useState<string[] | null>(null);
  async function applyHookFormula(formula: string) {
    const { replaceFirstLine } = await import('./captionAI');
    setCaption((c) => replaceFirstLine(c, formula));
    setHookIdeas(null);
    ui.notify('Hook template added — fill in the {blanks}.', { type: 'success' });
  }
  async function handleHookVariations() {
    if (!anthropicKey) { ui.notify('Add an Anthropic API key in Settings to use this.', { type: 'error' }); return; }
    setHookVarsBusy(true);
    setHookVars(null);
    try {
      const { generateHookVariations } = await import('./captionAI');
      const currentHook = (caption.split('\n').find((l) => l.trim()) || '').trim();
      const hooks = await generateHookVariations({ json: jsonText, currentHook, preset, apiKey: anthropicKey, model: claudeModel, brand: brainPrompt(brain) });
      setHookVars(hooks);
    } catch (e) {
      ui.notify(`Failed: ${(e as Error).message}`, { type: 'error' });
    } finally {
      setHookVarsBusy(false);
    }
  }
  async function applyHookVariation(hook: string) {
    const { replaceFirstLine } = await import('./captionAI');
    setCaption((c) => replaceFirstLine(c, hook));
    setHookVars(null);
    ui.notify('Hook swapped in.', { type: 'success' });
  }

  async function handleTranslateCaption() {
    if (!caption.trim()) { ui.notify('Write a caption first.', { type: 'info' }); return; }
    if (!anthropicKey) { ui.notify('Add an Anthropic API key in Settings to translate.', { type: 'error' }); return; }
    if (!(await ui.confirm({ message: `Translate the caption to ${translateLang}? (tip: Save as a draft first to keep the original.)`, confirmLabel: 'Translate' }))) return;
    setTranslateBusy(true);
    try {
      const { translateCaption } = await import('./captionAI');
      const out = await translateCaption({ caption, language: translateLang, apiKey: anthropicKey, model: claudeModel });
      setCaption(out);
      ui.notify(`Translated to ${translateLang}.`, { type: 'success' });
    } catch (e) {
      ui.notify(`Translation failed: ${(e as Error).message}`, { type: 'error' });
    } finally {
      setTranslateBusy(false);
    }
  }

  // Translate the whole DECK (slide content + caption) into another language
  // so the same post can be reposted to a different-language audience — a
  // reach multiplier. Structure is preserved deterministically; only prose
  // is translated. Destructive in place, so we confirm + suggest a draft.
  async function handleTranslateDeck() {
    if (!anthropicKey) { ui.notify('Add an Anthropic API key in Settings to translate.', { type: 'error' }); return; }
    if (!(await ui.confirm({ message: `Translate the whole deck (slides + caption) to ${translateLang}? Save a draft first to keep the original.`, confirmLabel: 'Translate deck' }))) return;
    setTranslateBusy(true);
    snapshotForAi();
    try {
      const { translateDeck } = await import('./deckTranslate');
      const newJson = await translateDeck({ json: jsonText, language: translateLang, apiKey: anthropicKey, model: claudeModel });
      setJsonText(newJson);
      if (caption.trim()) {
        try {
          const { translateCaption } = await import('./captionAI');
          setCaption(await translateCaption({ caption, language: translateLang, apiKey: anthropicKey, model: claudeModel }));
        } catch { /* caption translation is best-effort */ }
      }
      setActiveDraftName('');
      setTimeout(() => void handleRender({ switchView: false }), 80);
      ui.notify(`Deck translated to ${translateLang}.`, { type: 'success' });
    } catch (e) {
      ui.notify(`Deck translation failed: ${(e as Error).message}`, { type: 'error' });
    } finally {
      setTranslateBusy(false);
    }
  }

  async function handleAiCaption() {
    if (!anthropicKey) {
      ui.notify('Add an Anthropic API key in Settings to use AI captions.', { type: 'error' });
      return;
    }
    if (caption.trim() && !(await ui.confirm({ message: 'Replace the current caption with an AI-written one?', confirmLabel: 'Write it' }))) return;
    setCaptionAiBusy(true);
    try {
      const { generateCaption, composeCaption } = await import('./captionAI');
      const posts = await listPosts();
      const examples = posts.map((p) => p.caption).filter((c) => c && c.trim().length > 10).slice(0, 4);
      const { caption: body, hashtags } = await generateCaption({
        json: jsonText, preset, apiKey: anthropicKey, model: claudeModel, examples,
        tone: captionTone === 'Auto' ? undefined : captionTone, brand: brainPrompt(brain),
      });
      setCaption(composeCaption(body, hashtags));
      ui.notify('Caption written.', { type: 'success' });
    } catch (e) {
      ui.notify(`AI caption failed: ${(e as Error).message}`, { type: 'error' });
    } finally {
      setCaptionAiBusy(false);
    }
  }

  // Apply an A/B variation from the Predict panel: swap the caption and
  // patch the hook headline into the slides JSON, then return to Edit.
  function handleApplyVariant({ hookHeadline, caption: cap }: { hookHeadline: string; caption: string }) {
    setCaption(cap);
    const parsed = parseJson(true);
    if (parsed && typeof parsed === 'object') {
      const hook = (parsed as Record<string, unknown>).hook;
      if (hook && typeof hook === 'object') {
        (hook as Record<string, unknown>).headline = hookHeadline;
        setJsonText(JSON.stringify(parsed, null, 2));
      }
    }
    setMainView('preview');
    setMobileView('edit');
    ui.notify('Variation applied — hit Render to preview it.', { type: 'success' });
  }

  function handleUseHook(hook: string) {
    setCaption((prev) => {
      const trimmed = prev.trim();
      if (!trimmed) return hook;
      if (trimmed.startsWith(hook)) return prev;
      return `${hook}\n\n${trimmed}`;
    });
    setMainView('preview');
    setMobileView('edit');
  }

  // Save a File/Blob from a direct upload (or a clipboard paste) into
  // the media bank and assign it as this slide's bg. Used by the
  // per-slide Upload + Paste menu items so the user can drop an image
  // they generated in Midjourney / ChatGPT / Nano Banana straight onto
  // a slide without bouncing through the Library tab.
  async function saveAndAssignBlob(slideKey: string, blob: Blob, name: string) {
    const item = await addStockItem({
      blob,
      mimeType: blob.type || 'image/png',
      name,
      source: { provider: 'upload' },
    });
    setSlideBgs((prev) => ({ ...prev, [slideKey]: { type: 'media', mediaId: item.id } }));
  }

  // The AI generation panel hands back a finished image (made on the server
  // with the Vercel-held Sume / OpenAI keys). Save it to the media bank and
  // put it on the cover slide or on every slide.
  async function handleUseGeneratedImage(blob: Blob, target: 'cover' | 'all', name: string) {
    const slots = slideMetas.filter((m) => !/-(icon|logo|card|thumb|shot):/.test(m.key));
    if (slots.length === 0) throw new Error('Render a post first.');
    const item = await addStockItem({ blob, mimeType: blob.type || 'image/jpeg', name, source: { provider: 'upload' } });
    setSlideBgs((prev) => {
      const next = { ...prev };
      (target === 'cover' ? slots.slice(0, 1) : slots).forEach((m) => { next[m.key] = { type: 'media', mediaId: item.id }; });
      return next;
    });
    setTimeout(() => void handleRender({ switchView: false }), 80);
  }

  // A plain-text hook for prompt drafting ("Hook — " label prefix removed).
  const generateHook = (() => {
    const first = slideMetas[0];
    return first && first.key === 'hook' ? first.label.replace(/^Hook — /, '') : '';
  })();

  // Generate ONE background and apply it to every slide — a cohesive AI deck
  // from a single prompt + a single API call.
  async function handleGenerateDeckBg() {
    if (!openaiKey) { ui.notify('Add an OpenAI API key in Settings to generate backgrounds.', { type: 'error' }); return; }
    if (slideMetas.length === 0) { ui.notify('Render a post first.', { type: 'info' }); return; }
    const desc = await ui.prompt({ title: 'Generate deck background', message: 'Describe one background to use across all slides.', placeholder: 'e.g. dark moody gradient with soft bokeh', confirmLabel: 'Generate' });
    if (!desc || !desc.trim()) return;
    setGenDeckBusy(true);
    try {
      const { generateImage, buildBackgroundPrompt } = await import('./openaiImage');
      const blob = await generateImage({ apiKey: openaiKey, prompt: buildBackgroundPrompt(desc.trim()), quality: 'medium' });
      const item = await addStockItem({ blob, mimeType: blob.type || 'image/png', name: `ai-deck-${desc.trim().slice(0, 24)}`, source: { provider: 'upload' } });
      setSlideBgs((prev) => {
        const next = { ...prev };
        slideMetas.forEach((m) => { next[m.key] = { type: 'media', mediaId: item.id }; });
        return next;
      });
      setTimeout(() => void handleRender({ switchView: false }), 80);
      ui.notify('Deck background generated.', { type: 'success' });
    } catch (e) {
      ui.notify(`Generation failed: ${(e as Error).message}`, { type: 'error' });
    } finally {
      setGenDeckBusy(false);
    }
  }

  // Generate a brand-new background for a slide from a text description (OpenAI).
  async function handleGenerateBgForSlide(slideKey: string, label: string) {
    if (!openaiKey) { ui.notify('Add an OpenAI API key in Settings to generate backgrounds.', { type: 'error' }); return; }
    const desc = await ui.prompt({ title: 'Generate background', message: `Describe the background for ${label}.`, placeholder: 'e.g. moody dark study desk at night, soft rim light', confirmLabel: 'Generate' });
    if (!desc || !desc.trim()) return;
    setEditingBg((prev) => ({ ...prev, [slideKey]: true }));
    try {
      const { generateImage, buildBackgroundPrompt } = await import('./openaiImage');
      const blob = await generateImage({ apiKey: openaiKey, prompt: buildBackgroundPrompt(desc.trim()), quality: 'medium' });
      await saveAndAssignBlob(slideKey, blob, `ai-${desc.trim().slice(0, 30)}`);
      setTimeout(() => void handleRender({ switchView: false }), 80);
      ui.notify('Background generated.', { type: 'success' });
    } catch (e) {
      ui.notify(`Generation failed: ${(e as Error).message}`, { type: 'error' });
    } finally {
      setEditingBg((prev) => ({ ...prev, [slideKey]: false }));
    }
  }

  async function handleUploadForSlide(slideKey: string, file: File) {
    if (!file.type.startsWith('image/')) {
      ui.notify('Pick an image file.', { type: 'error' });
      return;
    }
    try {
      await saveAndAssignBlob(slideKey, file, file.name || `slide-${slideKey}`);
    } catch (e) {
      ui.notify(`Upload failed: ${(e as Error).message}`, { type: 'error' });
    }
  }

  // Reads the system clipboard, finds the first image item, saves it
  // as this slide's bg. Requires the page to be focused; modern
  // browsers prompt for clipboard-read permission on first use.
  async function handlePasteImageForSlide(slideKey: string) {
    if (typeof navigator === 'undefined' || !navigator.clipboard || !('read' in navigator.clipboard)) {
      ui.notify('Your browser doesn\'t allow reading images from the clipboard. Use Upload instead.', { type: 'error' });
      return;
    }
    try {
      const items = await navigator.clipboard.read();
      for (const item of items) {
        const imageType = item.types.find((t) => t.startsWith('image/'));
        if (!imageType) continue;
        const blob = await item.getType(imageType);
        await saveAndAssignBlob(slideKey, blob, `pasted-${Date.now()}.${imageType.split('/')[1] || 'png'}`);
        return;
      }
      ui.notify('No image found on the clipboard. Copy an image first, then try again.', { type: 'info' });
    } catch (e) {
      // Permissions denied / no user gesture / unsupported MIME — surface a
      // clear message rather than silently failing.
      ui.notify(`Could not read clipboard: ${(e as Error).message}`, { type: 'error' });
    }
  }

  // Asks the engine to render a small PNG of the hook slide and ship it
  // back via postMessage. Resolves to null if the engine never replies
  // (timeout) or hasn't rendered any slides yet — we still save the post,
  // just without a thumbnail.
  // Capture the hook slide and shrink it to a tiny JPEG data URL for a draft
  // cover — small enough to live in IndexedDB + backups without bloat.
  async function captureDraftCover(): Promise<string | undefined> {
    try {
      const blob = await captureThumbnail();
      if (!blob) return undefined;
      const url = await blobToDataUrl(blob);
      return await new Promise<string | undefined>((resolve) => {
        const img = new Image();
        img.onload = () => {
          const maxW = 220;
          const scale = Math.min(1, maxW / (img.naturalWidth || maxW));
          const w = Math.max(1, Math.round((img.naturalWidth || maxW) * scale));
          const h = Math.max(1, Math.round((img.naturalHeight || maxW) * scale));
          try {
            const c = document.createElement('canvas');
            c.width = w; c.height = h;
            c.getContext('2d')!.drawImage(img, 0, 0, w, h);
            resolve(c.toDataURL('image/jpeg', 0.72));
          } catch { resolve(undefined); }
        };
        img.onerror = () => resolve(undefined);
        img.src = url;
      });
    } catch { return undefined; }
  }

  function captureThumbnail(): Promise<Blob | null> {
    return new Promise((resolve) => {
      const iframe = iframeRef.current;
      if (!iframe || !iframe.contentWindow) {
        resolve(null);
        return;
      }
      const requestId = Math.random().toString(36).slice(2);
      const onMessage = (e: MessageEvent) => {
        const m = e.data as { type?: string; requestId?: string; blob?: unknown };
        if (!m || m.type !== 'thumb' || m.requestId !== requestId) return;
        window.removeEventListener('message', onMessage);
        clearTimeout(timer);
        resolve(m.blob instanceof Blob ? m.blob : null);
      };
      window.addEventListener('message', onMessage);
      const timer = setTimeout(() => {
        window.removeEventListener('message', onMessage);
        resolve(null);
      }, 15000);
      iframe.contentWindow.postMessage({ type: 'capture-thumb', requestId }, '*');
    });
  }

  // Ask the engine to render every slide to a JPEG data URL and ship them
  // back. Used by the "Send to TikTok" flow. Resolves [] on timeout.
  function captureTikTokSlides(): Promise<string[]> {
    return new Promise((resolve) => {
      const iframe = iframeRef.current;
      if (!iframe || !iframe.contentWindow) { resolve([]); return; }
      const requestId = Math.random().toString(36).slice(2);
      const onMessage = (e: MessageEvent) => {
        const m = e.data as { type?: string; requestId?: string; slides?: string[] };
        if (!m || m.type !== 'tiktokSlides' || m.requestId !== requestId) return;
        window.removeEventListener('message', onMessage);
        clearTimeout(timer);
        resolve(Array.isArray(m.slides) ? m.slides : []);
      };
      window.addEventListener('message', onMessage);
      const timer = setTimeout(() => { window.removeEventListener('message', onMessage); resolve([]); }, 60000);
      iframe.contentWindow.postMessage({ type: 'capture-tiktok', requestId }, '*');
    });
  }

  // OAuth-connect a TikTok account via a popup. The /api/tiktok/callback
  // page postMessages the access token back to us.
  async function connectTikTok(): Promise<boolean> {
    setTtStatus({ kind: 'connecting', msg: 'Opening TikTok…' });
    try {
      // Inside Growth OS this asks Growth OS, which answers "not set up" until
      // its own return address is registered with TikTok (basePath.ts).
      const r = await fetch(apiUrl('/api/tiktok/auth-url'));
      const d = await r.json().catch(() => null) as { url?: string; error?: string; code?: string } | null;
      if (!r.ok || !d || typeof d.url !== 'string') throw new Error(tiktokConnectErrorMessage(isMounted(), r.ok ? 502 : r.status, r.ok ? null : d));
      const popup = window.open(d.url, 'tiktok-auth', 'width=560,height=760');
      const token = await new Promise<string>((resolve, reject) => {
        const onMsg = (e: MessageEvent) => {
          if (e.origin !== window.location.origin) return;
          const m = e.data as { type?: string; ok?: boolean; accessToken?: string; error?: string };
          if (!m || m.type !== 'tiktok-auth') return;
          window.removeEventListener('message', onMsg);
          clearInterval(iv);
          if (m.ok && m.accessToken) resolve(m.accessToken);
          else reject(new Error(m.error || 'Authorization failed.'));
        };
        window.addEventListener('message', onMsg);
        const iv = setInterval(() => {
          if (popup && popup.closed) { clearInterval(iv); window.removeEventListener('message', onMsg); reject(new Error('Window closed before authorizing.')); }
        }, 800);
      });
      setTtToken(token);
      try { localStorage.setItem('kiro_tiktok_token', token); } catch {}
      setTtStatus({ kind: 'ok', msg: 'TikTok connected.' });
      return true;
    } catch (e) {
      setTtStatus({ kind: 'err', msg: (e as Error).message });
      return false;
    }
  }

  function disconnectTikTok() {
    setTtToken('');
    try { localStorage.removeItem('kiro_tiktok_token'); } catch {}
    setTtStatus({ kind: 'idle' });
  }

  // Capture → upload each slide → push to the account's TikTok inbox.
  // Upload one captured slide to /api/tiktok/upload, retrying transient
  // failures so a single network blip doesn't sink a multi-slide send.
  async function uploadSlide(dataUrl: string): Promise<{ mediaUrl?: string; blobUrl?: string }> {
    const { isTransientStatus, backoffMs } = await import('./netRetry');
    const max = 3;
    for (let a = 0; a < max; a++) {
      let res: Response;
      try {
        res = await studioFetch('/api/tiktok/upload', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ dataUrl }) });
      } catch (e) {
        if (a < max - 1) { await new Promise((r) => setTimeout(r, backoffMs(a))); continue; }
        throw e;
      }
      if (res.ok) return await res.json();
      if (isTransientStatus(res.status) && a < max - 1) { await new Promise((r) => setTimeout(r, backoffMs(a))); continue; }
      const d = await res.json().catch(() => ({}));
      throw new Error((d as { error?: string }).error || `Slide upload failed (${res.status}).`);
    }
    throw new Error('Slide upload failed after several retries.');
  }

  async function sendToTikTok() {
    let token = ttToken;
    if (!token) { const ok = await connectTikTok(); if (!ok) return; token = (localStorage.getItem('kiro_tiktok_token') || ''); if (!token) return; }
    setTtStatus({ kind: 'sending', msg: 'Capturing slides…' });
    try {
      const slides = await captureTikTokSlides();
      if (!slides.length) throw new Error('No slides captured. Hit Render first, then try again.');
      const mediaUrls: string[] = [];
      for (let i = 0; i < slides.length; i++) {
        setTtStatus({ kind: 'sending', msg: `Uploading slide ${i + 1} / ${slides.length}…` });
        const ud = await uploadSlide(slides[i]);
        if (!ud.mediaUrl) throw new Error('Slide upload returned no media URL.');
        mediaUrls.push(ud.mediaUrl);
      }
      setTtStatus({ kind: 'sending', msg: 'Sending to your TikTok inbox…' });
      const pr = await fetch(apiUrl('/api/tiktok/post'), { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ accessToken: token, mediaUrls, caption }) });
      const pd = await pr.json();
      if (!pr.ok) {
        if (pr.status === 401 || pd.code === 'access_token_invalid') disconnectTikTok();
        throw new Error(pd.error || 'TikTok rejected the post.');
      }
      setTtStatus({ kind: 'ok', msg: 'Sent! Open TikTok → notifications/inbox to finish posting.' });
    } catch (e) {
      setTtStatus({ kind: 'err', msg: (e as Error).message });
    }
  }

  // Capture → upload → publish a mobile gallery page → show a QR so the user
  // opens it on their phone and long-presses each slide to save to Photos.
  async function handlePhoneHandoff() {
    setPhoneErr(null);
    setPhoneBusy('Capturing slides…');
    try {
      const slides = await captureTikTokSlides();
      if (!slides.length) throw new Error('No slides captured. Hit Render first, then try again.');
      const blobUrls: string[] = [];
      for (let i = 0; i < slides.length; i++) {
        setPhoneBusy(`Uploading slide ${i + 1} / ${slides.length}…`);
        const ud = await uploadSlide(slides[i]);
        if (!ud.blobUrl) throw new Error('Slide upload returned no URL.');
        blobUrls.push(ud.blobUrl);
      }
      setPhoneBusy('Building your phone page…');
      const gr = await studioFetch('/api/gallery', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ images: blobUrls, caption }) });
      const gd = await gr.json();
      if (!gr.ok) throw new Error(gd.error || 'Could not publish the gallery.');
      const QRCode = (await import('qrcode')).default;
      const img = await QRCode.toDataURL(gd.url, { width: 460, margin: 2, color: { dark: '#0a0e1a', light: '#ffffff' } });
      setPhoneQr({ img, url: gd.url });
    } catch (e) {
      setPhoneErr((e as Error).message);
    } finally {
      setPhoneBusy(null);
    }
  }

  // Ask the engine to render the deck to a Ken-Burns video and download it.
  function handleExportVideo() {
    const iframe = iframeRef.current;
    if (!iframe || !iframe.contentWindow) { ui.notify('Engine not ready.', { type: 'error' }); return; }
    setVideoBusy('Starting…');
    const requestId = Math.random().toString(36).slice(2);
    const onMessage = (e: MessageEvent) => {
      const m = e.data as { type?: string; requestId?: string; progress?: number; blob?: Blob; mime?: string; error?: string };
      if (!m || m.requestId !== requestId) return;
      if (m.type === 'videoProgress') {
        setVideoBusy(`Rendering… ${Math.round((m.progress || 0) * 100)}%`);
        return;
      }
      if (m.type === 'videoBlob') {
        window.removeEventListener('message', onMessage);
        clearTimeout(timer);
        setVideoBusy(null);
        if (m.error || !(m.blob instanceof Blob)) {
          ui.notify(`Video export failed: ${m.error || 'no data'}`, { type: 'error' });
          return;
        }
        const ext = (m.mime || '').includes('mp4') ? 'mp4' : 'webm';
        const url = URL.createObjectURL(m.blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `iro_${preset}_${timestampSlug()}.${ext}`;
        document.body.appendChild(a); a.click(); a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 4000);
        ui.notify('Video downloaded.', { type: 'success' });
      }
    };
    window.addEventListener('message', onMessage);
    // Generous timeout — real-time recording of a long deck can take a while.
    const timer = setTimeout(() => { window.removeEventListener('message', onMessage); setVideoBusy(null); ui.notify('Video export timed out.', { type: 'error' }); }, 180000);
    iframe.contentWindow.postMessage({ type: 'capture-video', requestId, secondsPerSlide: videoPace }, '*');
  }

  // Capture the slides and assemble a multi-page PDF (one slide per page at
  // 1080×1920) — handy for repurposing the deck as an Instagram / LinkedIn
  // carousel, or just archiving it.
  async function handleExportPdf() {
    setPdfBusy('Capturing slides…');
    try {
      const slides = await captureTikTokSlides();
      if (!slides.length) throw new Error('No slides captured. Hit Render first.');
      setPdfBusy('Building PDF…');
      const { jsPDF } = await import('jspdf');
      const doc = new jsPDF({ unit: 'px', format: [1080, 1920], orientation: 'portrait' });
      slides.forEach((dataUrl, i) => {
        if (i > 0) doc.addPage([1080, 1920], 'portrait');
        doc.addImage(dataUrl, 'JPEG', 0, 0, 1080, 1920);
      });
      doc.save(`iro_${preset}_${timestampSlug()}.pdf`);
      ui.notify('PDF downloaded.', { type: 'success' });
    } catch (e) {
      ui.notify(`PDF export failed: ${(e as Error).message}`, { type: 'error' });
    } finally {
      setPdfBusy(null);
    }
  }

  // The Growth OS creative record for the slide images just captured (see
  // growthos/studioRecord.ts): which format, hook, caption and photos went
  // into this piece. It never blocks an export: on any failure this logs one
  // warning and the export carries on without the record.
  async function growthOsRecordFor(slides: { name: string; bytes: Uint8Array; mime: string }[]): Promise<string | null> {
    try {
      const librarySources: Record<string, LibrarySource | undefined> = {};
      for (const bg of Object.values(slideBgs)) {
        if (bg && bg.type === 'media' && !(bg.mediaId in librarySources)) librarySources[bg.mediaId] = (await getItem(bg.mediaId))?.source;
      }
      const draft = activeDraftName ? drafts.find((d) => d.name === activeDraftName) : undefined;
      const randomHex = Array.from(crypto.getRandomValues(new Uint8Array(3)), (b) => b.toString(16).padStart(2, '0')).join('');
      const out = await buildStudioExportRecord({
        jsonText, preset, caption, aspect: design.aspect,
        draft: draft ? { id: draft.id, name: draft.name } : null,
        nativeTextOverlay,
        referenceUrl: lastCloneSourceUrl,
        slides,
        slideBgs,
        librarySources,
        chatStyle: platform,
        mascot: mascotKey(mascot, variant),
        brand: { accent: design.accent, background: design.bg, hasWatermark: !!design.watermark },
        audioNote,
        toolVersion: studioCommit(),
        ledger: loadLedger(localStorage),
        now: new Date(),
        randomHex,
        sha256: sha256Hex,
      });
      saveLedger(localStorage, out.ledger);
      return out.text;
    } catch (e) {
      console.warn(`Growth OS record skipped: ${(e as Error).message}`);
      return null;
    }
  }

  // The record on its own, for exports that are not the slide ZIP (PDF,
  // video, phone hand-off): it describes the slide images as captured now.
  async function handleDownloadGrowthOsRecord() {
    const slides = await captureTikTokSlides();
    if (!slides.length) { ui.notify('No slides captured. Hit Render first.', { type: 'error' }); return; }
    const pad = (n: number) => String(n).padStart(2, '0');
    const record = await growthOsRecordFor(slides.map((dataUrl, i) => ({ name: `slide-${pad(i + 1)}.jpg`, bytes: dataUrlToBytes(dataUrl), mime: 'image/jpeg' })));
    if (!record) { ui.notify('Could not build the Growth OS record for this deck.', { type: 'error' }); return; }
    downloadBlob(new Blob([record], { type: 'application/json' }), `iro_${preset}_${timestampSlug()}.growthos.json`);
    ui.notify('Growth OS record downloaded.', { type: 'success' });
  }

  // Download every slide as an image, bundled into a single ZIP — for
  // manually uploading the photos to TikTok / Instagram / wherever. The
  // caption rides along as caption.txt so it's one tap to grab everything.
  async function handleDownloadImages() {
    setImagesBusy('Capturing slides…');
    try {
      const slides = await captureTikTokSlides();
      if (!slides.length) throw new Error('No slides captured. Hit Render first.');
      setImagesBusy('Zipping…');
      const pad = (n: number) => String(n).padStart(2, '0');
      const entries = slides.map((dataUrl, i) => ({
        name: `slide-${pad(i + 1)}.jpg`,
        data: dataUrlToBytes(dataUrl),
      }));
      // A one-stop posting cheat sheet: caption to paste, hashtags split out
      // for the first comment, and a checklist.
      const { buildPostingNotes } = await import('./captionAI');
      const credits = await gatherPhotoCredits();
      const slideFiles = entries.map((e) => ({ name: e.name, bytes: e.data, mime: 'image/jpeg' }));
      entries.push({ name: 'posting.txt', data: new TextEncoder().encode(buildPostingNotes(caption, PRESETS[preset].label, slides.length, audioNote, credits)) });
      // One extra file for Growth OS; the slides and posting.txt are unchanged.
      const record = await growthOsRecordFor(slideFiles);
      if (record) entries.push({ name: 'growthos.json', data: new TextEncoder().encode(record) });
      const blob = makeZip(entries);
      downloadBlob(blob, `iro_${preset}_${timestampSlug()}.zip`);
      ui.notify(`Downloaded ${slides.length} slide image${slides.length === 1 ? '' : 's'}.`, { type: 'success' });
    } catch (e) {
      ui.notify(`Image export failed: ${(e as Error).message}`, { type: 'error' });
    } finally {
      setImagesBusy(null);
    }
  }

  // Fill the current template's JSON from a one-line topic, via Claude.
  // Topic → complete ready-to-post post: AI picks the best format, fills it,
  // and writes a caption — all in one tap.
  async function handleFullPost(angle?: string) {
    const t = topic.trim();
    if (!t) return;
    if (!anthropicKey) { ui.notify('Add an Anthropic API key in Settings to use this.', { type: 'error' }); return; }
    if (!isExampleJson(jsonText) && !(await ui.confirm({ message: 'Generate a full post? This replaces your current content and caption.', confirmLabel: 'Generate' }))) return;
    // Plain-language style from Quick Create, woven into the topic so it
    // steers both the format pick and the writing.
    const fullTopic = angle && angle !== 'Auto' ? `${t}\n\n(Angle / style: ${angle})` : t;
    snapshotForAi();
    try {
      const { pickFormat, generateFromTopic, buildPreferList } = await import('./fillFromTopic');
      const { generateCaption, composeCaption } = await import('./captionAI');
      setFullPostBusy('Picking format…');
      const formats = PRESET_KEYS.map((k) => ({ key: k, label: PRESETS[k].label, pitch: PRESETS[k].pitch }));
      const picked = await pickFormat({ topic: fullTopic, formats, apiKey: anthropicKey, model: claudeModel, prefer: buildPreferList(favFormats, formatPerf) });
      const target = (PRESET_KEYS as readonly string[]).includes(picked) ? (picked as PresetKey) : preset;
      setPreset(target);
      setFullPostBusy(`Writing the ${PRESETS[target].label}…`);
      const filled = await generateFromTopic({ topic: fullTopic, preset: target, exampleJson: PRESETS[target].defaultJson, apiKey: anthropicKey, model: claudeModel, brand: brainPrompt(brain) });
      setJsonText(filled);
      setActiveDraftName('');
      setFullPostBusy('Writing the caption…');
      try {
        const { caption: body, hashtags } = await generateCaption({ json: filled, preset: target, apiKey: anthropicKey, model: claudeModel, tone: captionTone === 'Auto' ? undefined : captionTone, brand: brainPrompt(brain) });
        setCaption(composeCaption(body, hashtags));
      } catch { /* caption is best-effort; content still lands */ }
      setTimeout(() => void handleRender({ switchView: false }), 80);
      ui.notify(`Full post ready (${PRESETS[target].label}).`, { type: 'success' });
    } catch (e) {
      ui.notify(`Full post failed: ${(e as Error).message}`, { type: 'error' });
    } finally {
      setFullPostBusy(null);
    }
  }

  async function handleFillFromTopic() {
    const t = topic.trim();
    if (!t) return;
    if (!anthropicKey) { ui.notify('Add an Anthropic API key in Settings to use this.', { type: 'error' }); return; }
    if (!isExampleJson(jsonText) && !(await ui.confirm({ message: 'Replace the current content with an AI-filled version?', confirmLabel: 'Generate' }))) return;
    snapshotForAi();
    setTopicBusy(true);
    try {
      const { generateFromTopic } = await import('./fillFromTopic');
      const filled = await generateFromTopic({
        topic: t, preset, exampleJson: PRESETS[preset].defaultJson, apiKey: anthropicKey, model: claudeModel, brand: brainPrompt(brain),
      });
      setJsonText(filled);
      setTimeout(() => void handleRender({ switchView: false }), 80);
      ui.notify('Content generated.', { type: 'success' });
    } catch (e) {
      ui.notify(`Generation failed: ${(e as Error).message}`, { type: 'error' });
    } finally {
      setTopicBusy(false);
    }
  }

  // Reflow the current post's content into a DIFFERENT format — repurpose one
  // idea across formats (e.g. a tier list → a countdown).
  async function handleRemix() {
    if (!anthropicKey) { ui.notify('Add an Anthropic API key in Settings to use this.', { type: 'error' }); return; }
    const content = buildScript();
    if (!content.trim()) { ui.notify('Render a post first, then remix it.', { type: 'info' }); return; }
    if (!(await ui.confirm({ message: `Remix this post's content into the ${PRESETS[remixTarget].label} format? This replaces the current content.`, confirmLabel: 'Remix' }))) return;
    snapshotForAi();
    setRemixBusy(true);
    try {
      const { generateFromTopic } = await import('./fillFromTopic');
      const filled = await generateFromTopic({
        topic: `Reflow this existing post's ideas into the new format, keeping the same core points and angle:\n${content}`,
        preset: remixTarget, exampleJson: PRESETS[remixTarget].defaultJson, apiKey: anthropicKey, model: claudeModel, brand: brainPrompt(brain),
      });
      setPreset(remixTarget);
      setJsonText(filled);
      setActiveDraftName('');
      setTimeout(() => void handleRender({ switchView: false }), 80);
      ui.notify(`Remixed into ${PRESETS[remixTarget].label}.`, { type: 'success' });
    } catch (e) {
      ui.notify(`Remix failed: ${(e as Error).message}`, { type: 'error' });
    } finally {
      setRemixBusy(false);
    }
  }

  // Rewrite the current post's content per a quick instruction.
  async function handleImprovePost(label: string, instruction: string) {
    if (!anthropicKey) { ui.notify('Add an Anthropic API key in Settings to use this.', { type: 'error' }); return; }
    const parsedNow = parseJson(true);
    if (!parsedNow) { ui.notify('Fix the JSON first.', { type: 'error' }); return; }
    snapshotForAi();
    setImproveBusy(label);
    try {
      // Structure-preserving rewrite: the model only ever rewrites the flat
      // list of on-screen strings, so it can't drop fields, rename keys,
      // change the slide count, or corrupt bg/colors (unlike a whole-JSON
      // rewrite). Only the prose changes.
      const { rewriteDeck } = await import('./deckTranslate');
      const revised = await rewriteDeck({ json: jsonText, instruction, apiKey: anthropicKey, model: claudeModel });
      setJsonText(revised);
      setTimeout(() => void handleRender({ switchView: false }), 80);
      ui.notify(`Rewritten: ${label}.`, { type: 'success' });
    } catch (e) {
      ui.notify(`Rewrite failed: ${(e as Error).message}`, { type: 'error' });
    } finally {
      setImproveBusy(null);
    }
  }

  // Rewrite a single content item (slide) with AI — wired into QuickEdit.
  async function handleRewriteItem(index: number) {
    if (!anthropicKey) { ui.notify('Add an Anthropic API key in Settings to use this.', { type: 'error' }); return; }
    const parsed = parseJson(true);
    if (!parsed) { ui.notify('Fix the JSON first.', { type: 'error' }); return; }
    const key = CONTENT_KEYS.find((k) => Array.isArray((parsed as Record<string, unknown>)[k]));
    if (!key) return;
    const arr = ((parsed as Record<string, unknown>)[key] as Record<string, unknown>[]).slice();
    if (!arr[index]) return;
    snapshotForAi();
    setRewritingIndex(index);
    try {
      const { rewriteItem } = await import('./fillFromTopic');
      const revised = JSON.parse(await rewriteItem({ itemJson: JSON.stringify(arr[index]), preset, apiKey: anthropicKey, model: claudeModel, brand: brainPrompt(brain) }));
      arr[index] = revised;
      (parsed as Record<string, unknown>)[key] = arr;
      setJsonText(JSON.stringify(parsed, null, 2));
      setTimeout(() => void handleRender({ switchView: false }), 80);
      ui.notify(`Slide ${index + 1} rewritten.`, { type: 'success' });
    } catch (e) {
      ui.notify(`Rewrite failed: ${(e as Error).message}`, { type: 'error' });
    } finally {
      setRewritingIndex(null);
    }
  }

  // Look up an app's official App Store artwork by name and set its iconUrl.
  // The app-list formats (app_stack / app_rating) need a real icon per slide
  // and sourcing them by hand is the slowest part of building those posts.
  // Proxied through /api/app-icon (Apple's search endpoint sends no CORS).
  async function fetchAppIconUrl(name: string): Promise<string> {
    const res = await fetch(apiUrl(`/api/app-icon?q=${encodeURIComponent(name)}`));
    if (!res.ok) {
      const msg = await res.json().catch(() => null);
      throw new Error((msg as { error?: string } | null)?.error || `Lookup failed (${res.status}).`);
    }
    const body = (await res.json()) as { results?: { name: string; icon: string }[] };
    const hit = (body.results || [])[0];
    if (!hit?.icon) throw new Error(`No App Store match for “${name}”.`);
    // Inline the bytes as a data URL. A raw mzstatic URL would display fine but
    // taint the html2canvas canvas, so the icon would silently drop out of the
    // exported slides — same reason stock photos go through the proxy.
    const img = await studioFetch(`/api/proxy-image?url=${encodeURIComponent(hit.icon)}`);
    if (!img.ok) throw new Error(`Couldn't download the ${name} icon.`);
    return await blobToDataUrl(await img.blob());
  }

  async function handleFetchAppIcon(index: number) {
    const parsed = parseJson(true);
    if (!parsed) { ui.notify('Fix the JSON first.', { type: 'error' }); return; }
    const arr = (parsed as Record<string, unknown>).apps as Record<string, unknown>[] | undefined;
    const app = Array.isArray(arr) ? arr[index] : undefined;
    if (!app) return;
    const name = String(app.name || '').trim();
    if (!name) { ui.notify('Give the app a name first.', { type: 'error' }); return; }
    setFetchingIconIndex(index);
    try {
      const icon = await fetchAppIconUrl(name);
      const next = arr!.slice();
      next[index] = { ...app, iconUrl: icon };
      (parsed as Record<string, unknown>).apps = next;
      setJsonText(JSON.stringify(parsed, null, 2));
      // renderRef, not handleRender: this closure captured the pre-fetch
      // jsonText, so calling it directly would re-render the old (icon-less) deck.
      setTimeout(() => void renderRef.current({ switchView: false }), 80);
      ui.notify(`Got the ${name} icon.`, { type: 'success' });
    } catch (e) {
      ui.notify((e as Error).message, { type: 'error' });
    } finally {
      setFetchingIconIndex(null);
    }
  }

  // Fill every app's icon in one pass. Failures are reported but don't stop
  // the rest — a single unmatched name shouldn't cost you the whole deck.
  async function handleFetchAllAppIcons() {
    const parsed = parseJson(true);
    if (!parsed) { ui.notify('Fix the JSON first.', { type: 'error' }); return; }
    const arr = (parsed as Record<string, unknown>).apps as Record<string, unknown>[] | undefined;
    if (!Array.isArray(arr) || arr.length === 0) return;
    setFetchingIconIndex(-1);
    const next = arr.slice();
    const missed: string[] = [];
    try {
      await Promise.all(arr.map(async (app, i) => {
        const name = String(app?.name || '').trim();
        if (!name) return;
        try { next[i] = { ...app, iconUrl: await fetchAppIconUrl(name) }; }
        catch { missed.push(name); }
      }));
      (parsed as Record<string, unknown>).apps = next;
      setJsonText(JSON.stringify(parsed, null, 2));
      setTimeout(() => void renderRef.current({ switchView: false }), 80);
      const got = arr.length - missed.length;
      ui.notify(
        missed.length ? `Got ${got}/${arr.length} icons. No match: ${missed.join(', ')}.` : `Got all ${got} icons.`,
        { type: missed.length ? 'info' : 'success' },
      );
    } finally {
      setFetchingIconIndex(null);
    }
  }

  // Brainstorm topic ideas for a niche and drop them into the batch box.
  async function handleGenerateIdeas() {
    if (!anthropicKey) { ui.notify('Add an Anthropic API key in Settings to use this.', { type: 'error' }); return; }
    const niche = await ui.prompt({ title: 'Post ideas', message: 'What niche / theme should the ideas cover?', placeholder: 'e.g. AI for small business owners', confirmLabel: 'Brainstorm', defaultValue: loadPref('ideaNiche') });
    if (!niche || !niche.trim()) return;
    savePref('ideaNiche', niche.trim());
    setIdeasBusy(true);
    try {
      const { generateIdeas } = await import('./fillFromTopic');
      const topics = await generateIdeas({ niche, count: 8, apiKey: anthropicKey, model: claudeModel, brand: brainPrompt(brain) });
      if (!topics.length) throw new Error('No ideas returned.');
      setBatchTopics((prev) => (prev.trim() ? prev.trimEnd() + '\n' + topics.join('\n') : topics.join('\n')));
      ui.notify(`${topics.length} ideas added — review, then Generate.`, { type: 'success' });
    } catch (e) {
      ui.notify(`Idea generation failed: ${(e as Error).message}`, { type: 'error' });
    } finally {
      setIdeasBusy(false);
    }
  }

  // Batch-generate a draft per topic line — for spinning up a week of content
  // in one go. Reuses fill-from-topic + the drafts store.
  async function handleBatchGenerate() {
    const lines = batchTopics.split('\n').map((s) => s.trim()).filter(Boolean);
    if (!lines.length) return;
    if (!anthropicKey) { ui.notify('Add an Anthropic API key in Settings to use this.', { type: 'error' }); return; }
    setBatchBusy(`Generating 0 / ${lines.length}…`);
    try {
      const { generateFromTopic, pickFormat, buildPreferList } = await import('./fillFromTopic');
      const caps = batchSmart ? await import('./captionAI') : null;
      const preferList = buildPreferList(favFormats, formatPerf);
      const formats = PRESET_KEYS.map((k) => ({ key: k, label: PRESETS[k].label, pitch: PRESETS[k].pitch }));
      let made = 0; let failed = 0;
      for (let i = 0; i < lines.length; i++) {
        setBatchBusy(`Generating ${i + 1} / ${lines.length}…`);
        try {
          // Smart mode: auto-pick a fitting format + write a caption per topic
          // (a varied, complete week). Otherwise the current format, no caption.
          let target = preset;
          if (batchSmart) {
            const picked = await pickFormat({ topic: lines[i], formats, apiKey: anthropicKey, model: claudeModel, prefer: preferList });
            if ((PRESET_KEYS as readonly string[]).includes(picked)) target = picked as PresetKey;
          }
          const filled = await generateFromTopic({ topic: lines[i], preset: target, exampleJson: PRESETS[target].defaultJson, apiKey: anthropicKey, model: claudeModel, brand: brainPrompt(brain) });
          let cap = '';
          if (batchSmart && caps) {
            try { const r = await caps.generateCaption({ json: filled, preset: target, apiKey: anthropicKey, model: claudeModel, brand: brainPrompt(brain) }); cap = caps.composeCaption(r.caption, r.hashtags); } catch {}
          }
          await saveDraft(lines[i].slice(0, 48), { jsonText: filled, caption: cap, preset: target, slideBgs: {}, slideBgAdjust: {}, attribution, attrPresets });
          made++;
        } catch { failed++; }
      }
      setDrafts(await listDrafts());
      setBatchTopics('');
      ui.notify(`Saved ${made} draft${made === 1 ? '' : 's'}${failed ? `, ${failed} failed` : ''}. Open them in Drafts.`, { type: failed && !made ? 'error' : 'success' });
    } finally {
      setBatchBusy(null);
    }
  }

  // Apply (or clear) a built-in gradient as the shared slide background by
  // setting the JSON's top-level `background`. The engine paints any bg that
  // is a CSS gradient string directly — no photo or API needed. Applies to
  // formats that fall back to the shared background.
  const currentBgGradient = useMemo(() => {
    try {
      const v = (JSON.parse(stripJsonWrappers(jsonText.trim())) as Record<string, unknown>).background;
      return typeof v === 'string' && /-gradient\(/.test(v) ? v : null;
    } catch { return null; }
  }, [jsonText]);

  function applyGlobalGradient(css: string | null) {
    const parsed = parseJson(true);
    if (!parsed) { ui.notify('Fix the JSON first.', { type: 'error' }); return; }
    if (css) parsed.background = css; else delete parsed.background;
    setJsonText(JSON.stringify(parsed, null, 2));
    setTimeout(() => void handleRender({ switchView: false }), 60);
  }

  // ---- Share a single post as a portable code ----
  // Pull the on-slide text, in order, as a plain script — handy for a
  // voiceover, typing native TikTok overlays, or repurposing elsewhere.
  function buildScript(): string {
    const parsed = parseJson(true);
    if (!parsed) return '';
    const strip = (s: unknown) => String(s ?? '').replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();
    const SKIP = new Set(['bg', 'background', 'preset', 'platform', 'mascot', 'attribution', 'from', 'grade', 'rank', 'pron', 'contact', 'layout', 'status', 'searchTerm', 'instructionAbove', 'instructionBelow']);
    const textOf = (o: unknown) => (o && typeof o === 'object')
      ? Object.entries(o as Record<string, unknown>).filter(([k, v]) => typeof v === 'string' && !SKIP.has(k)).map(([, v]) => strip(v)).filter(Boolean).join(' — ')
      : '';
    const lines: string[] = [];
    const p = parsed as Record<string, unknown>;
    if (p.hook) { const t = textOf(p.hook); if (t) lines.push('HOOK: ' + t); }
    const key = CONTENT_KEYS.find((k) => k !== 'hook' && Array.isArray(p[k]));
    if (key) (p[key] as unknown[]).forEach((it, i) => { const t = textOf(it); if (t) lines.push(`${i + 1}. ${t}`); });
    if (p.cta && typeof p.cta === 'object') {
      const c = p.cta as Record<string, unknown>;
      const t = [c.headline, c.slogan].map(strip).filter(Boolean).join(' — ');
      if (t) lines.push('CTA: ' + t);
    }
    return lines.join('\n');
  }
  async function handleCopyScript() {
    const script = buildScript();
    if (!script) { ui.notify('Nothing to copy — render a post first.', { type: 'info' }); return; }
    try {
      await navigator.clipboard.writeText(script);
      ui.notify('Slide script copied.', { type: 'success' });
    } catch {
      await ui.prompt({ title: 'Slide script', message: 'Copy this:', placeholder: '', confirmLabel: 'Done', defaultValue: script });
    }
  }

  // Copy the full posting cheat-sheet (caption + first-comment hashtags +
  // sound + checklist) to the clipboard — the same thing the slide ZIP's
  // posting.txt contains, for when you just want the text.
  async function handleCopyPostPack() {
    const { buildPostingNotes } = await import('./captionAI');
    const text = buildPostingNotes(caption, PRESETS[preset].label, slideCount || 0, audioNote, await gatherPhotoCredits());
    try {
      await navigator.clipboard.writeText(text);
      ui.notify('Post pack copied — caption, first comment, sound + checklist.', { type: 'success' });
    } catch {
      await ui.prompt({ title: 'Post pack', message: 'Copy this:', placeholder: '', confirmLabel: 'Done', defaultValue: text });
    }
  }

  async function handleSharePost() {
    const code = encodePost({ preset, json: jsonText, caption });
    try {
      await navigator.clipboard.writeText(code);
      ui.notify('Post code copied — send it to a friend to import.', { type: 'success' });
    } catch {
      await ui.prompt({ title: 'Post code', message: 'Copy this and send it:', placeholder: '', confirmLabel: 'Done', defaultValue: code });
    }
  }
  async function handleImportPost() {
    const code = await ui.prompt({ title: 'Import a post', message: 'Paste a post code (starts with IRO1:).', placeholder: 'IRO1:…', confirmLabel: 'Import' });
    if (!code || !code.trim()) return;
    const decoded = decodePost(code);
    if (!decoded) { ui.notify('That code is not valid.', { type: 'error' }); return; }
    if (!isExampleJson(jsonText) && !(await ui.confirm({ message: 'Importing replaces your current post. Continue?', confirmLabel: 'Import' }))) return;
    // Resolve the format from the code's preset, falling back to the JSON's
    // own `preset` field — so a code whose top-level preset is missing/unknown
    // still renders if the JSON names a format this version has.
    const known = (p: string) => (PRESET_KEYS as readonly string[]).includes(p);
    let target = decoded.preset && known(decoded.preset) ? decoded.preset : '';
    if (!target) {
      try { const j = JSON.parse(stripJsonWrappers(decoded.json.trim())) as { preset?: unknown }; if (typeof j.preset === 'string' && known(j.preset)) target = j.preset; } catch { /* not parseable — handled below */ }
    }
    setJsonText(decoded.json);
    setCaption(decoded.caption);
    if (target) {
      setPreset(target as PresetKey);
      setTimeout(() => void handleRender({ switchView: false }), 80);
      ui.notify('Post imported.', { type: 'success' });
    } else {
      ui.notify('Imported the content, but its format isn’t available in this version — pick a format to render it.', { type: 'info' });
    }
  }

  // ---- Drafts (named in-progress projects) ----
  function currentDraftState() {
    return { jsonText, caption, preset, slideBgs, slideBgAdjust, attribution, attrPresets, audioNote };
  }

  async function handleSaveDraft() {
    const name = await ui.prompt({ title: 'Save draft', message: 'Name this project (re-using a name overwrites it).', placeholder: 'e.g. Monday prompt pack', confirmLabel: 'Save', defaultValue: activeDraftName });
    if (!name || !name.trim()) return;
    const overlays = await captureOverlays();
    const cover = await captureDraftCover();
    const next = await saveDraft(name, { ...currentDraftState(), overlays: overlays && Object.keys(overlays).length ? overlays : undefined }, cover);
    setDrafts(next);
    // saveDraft returns the fresh list; if the write was rejected the new draft
    // won't be there — surface that instead of a false "saved".
    if (!next.some((d) => d.name.toLowerCase() === name.trim().toLowerCase())) {
      ui.notify('Could not save — storage may be full. Delete old drafts and try again.', { type: 'error' });
      return;
    }
    setActiveDraftName(name.trim());
    ui.notify('Draft saved.', { type: 'success' });
  }

  // One-tap "duplicate this post" — fork the current working post (JSON,
  // backgrounds, AND snipped overlays) into a fresh auto-named "(copy)" draft
  // and switch to it, so a burner template can be cloned without re-snipping.
  async function handleDuplicateCurrentPost() {
    const overlays = await captureOverlays();
    const cover = await captureDraftCover();
    const hook = (caption.split('\n').find((l) => l.trim()) || '').replace(/<[^>]+>/g, '').trim();
    const base = (activeDraftName || hook || PRESETS[preset].label).slice(0, 40) || 'Post';
    const name = uniqueCopyName(base.replace(/\s*\(copy.*\)\s*$/i, ''), (await listDrafts()).map((d) => d.name));
    const next = await saveDraft(name, { ...currentDraftState(), overlays: overlays && Object.keys(overlays).length ? overlays : undefined }, cover);
    setDrafts(next);
    if (!next.some((d) => d.name === name)) { ui.notify('Could not save the copy — storage may be full.', { type: 'error' }); return; }
    setActiveDraftName(name);
    ui.notify(`Saved a copy: “${name}”. Tweak it and post.`, { type: 'success' });
  }

  // Save back to the currently-loaded draft without re-typing its name.
  async function handleUpdateDraft() {
    if (!activeDraftName) return;
    const before = drafts.find((d) => d.name === activeDraftName)?.savedAt || 0;
    const overlays = await captureOverlays();
    const cover = await captureDraftCover();
    const next = await saveDraft(activeDraftName, { ...currentDraftState(), overlays: overlays && Object.keys(overlays).length ? overlays : undefined }, cover);
    setDrafts(next);
    const after = next.find((d) => d.name === activeDraftName)?.savedAt || 0;
    if (after <= before) {
      ui.notify('Could not update — browser storage may be full.', { type: 'error' });
      return;
    }
    ui.notify(`Updated "${activeDraftName}".`, { type: 'success' });
  }

  async function handleLoadDraft(d: Draft) {
    if (!isExampleJson(jsonText) && !(await ui.confirm({ message: `Load "${d.name}"? Your current unsaved edits will be replaced.`, confirmLabel: 'Load' }))) return;
    const s = d.state;
    setJsonText(s.jsonText);
    setCaption(s.caption || '');
    if (s.preset && (PRESET_KEYS as readonly string[]).includes(s.preset)) setPreset(s.preset as PresetKey);
    setSlideBgs((s.slideBgs || {}) as SlideBgMap);
    setSlideBgAdjust((s.slideBgAdjust || {}) as Record<string, CropValue>);
    setAttribution(s.attribution || '');
    if (s.attrPresets) setAttrPresets(s.attrPresets);
    setAudioNote(s.audioNote || '');
    setActiveDraftName(d.name);
    iframeRef.current?.contentWindow?.postMessage({ type: 'clearOverlays' }, '*');
    // Restore this draft's overlays once the new slides have rendered.
    pendingOverlaysRef.current = (s.overlays && typeof s.overlays === 'object') ? s.overlays : {};
    setTimeout(() => void handleRender({ switchView: false }), 80);
    ui.notify(`Loaded "${d.name}".`, { type: 'success' });
  }

  // Bumped by handleLoadReadyDeck; the effect renders with the freshly
  // committed JSON (a setTimeout would capture the old jsonText).
  const [readyRenderNonce, setReadyRenderNonce] = useState(0);
  useEffect(() => {
    if (readyRenderNonce) void handleRender({ switchView: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [readyRenderNonce]);

  // Load a ready deck: its JSON (photos included), caption, format and chat
  // style. Sidebar background picks are cleared so the deck's own photos show.
  async function handleLoadReadyDeck(d: ReadyDeck) {
    if (!isExampleJson(jsonText) && !(await ui.confirm({ message: `Load "${d.name}"? Your current unsaved edits will be replaced.`, confirmLabel: 'Load' }))) return;
    setJsonText(d.json);
    setCaption(d.caption);
    if ((PRESET_KEYS as readonly string[]).includes(d.preset)) setPreset(d.preset as PresetKey);
    if (d.platform === 'claude' || d.platform === 'chatgpt') setPlatform(d.platform);
    setSlideBgs({});
    setSlideBgAdjust({});
    setActiveDraftName('');
    iframeRef.current?.contentWindow?.postMessage({ type: 'clearOverlays' }, '*');
    setReadyRenderNonce((n) => n + 1); // render after the new JSON commits
    ui.notify(d.hasCover ? `Loaded "${d.name}".` : `Loaded "${d.name}". Add the cover photo on the Hook slide under Backgrounds.`, { type: 'success' });
  }

  // Remix the winner (Fastlane panel): every deck this browser knows about,
  // for matching the top post back to its JSON.
  async function getRemixSources(): Promise<DeckSource[]> {
    const out: DeckSource[] = [];
    try {
      for (const p of await listPosts()) {
        if (!p.jsonSnapshot) continue;
        out.push({ kind: 'history', name: hookLine(p.caption).slice(0, 48) || 'Posted deck', caption: p.caption, json: p.jsonSnapshot, url: p.tiktokUrl || undefined, preset: p.preset });
      }
    } catch { /* history unavailable: drafts + Ready decks still work */ }
    try {
      for (const d of await listDrafts()) {
        out.push({ kind: 'draft', name: d.name, caption: d.state.caption, json: d.state.jsonText, preset: d.state.preset, slideBgs: d.state.slideBgs, slideBgAdjust: d.state.slideBgAdjust });
      }
    } catch { /* ignore */ }
    for (const r of READY_DECKS) out.push({ kind: 'ready', name: r.name, caption: r.caption, json: r.json, preset: r.preset });
    return out;
  }

  // Load a remix into the editor and save it as a draft. Draft photo picks
  // come along (re-indexed if the Iro item moved); on-slide overlays don't,
  // since their slide numbers no longer line up. Returns false if the user
  // keeps their current edits.
  async function handleLoadRemix(r: RemixLoad): Promise<boolean> {
    if (!isExampleJson(jsonText) && !(await ui.confirm({ message: `Load "${r.name}"? Your current unsaved edits will be replaced.`, confirmLabel: 'Load remix' }))) return false;
    const move = r.remix.move;
    const bgs = (r.source.slideBgs || {}) as SlideBgMap;
    const adj = (r.source.slideBgAdjust || {}) as Record<string, CropValue>;
    const nextBgs = move ? remapIndexedKeys(bgs, move.from, move.to) : { ...bgs };
    const nextAdj = move ? remapIndexedKeys(adj, move.from, move.to) : { ...adj };
    let platformOut: string | undefined;
    try { platformOut = (JSON.parse(r.json) as { platform?: string }).platform; } catch { /* remixDeck emits valid JSON */ }
    setJsonText(r.json);
    setCaption(r.caption);
    const presetKey = (PRESET_KEYS as readonly string[]).includes(r.preset) ? (r.preset as PresetKey) : preset;
    setPreset(presetKey);
    if (platformOut === 'claude' || platformOut === 'chatgpt') setPlatform(platformOut);
    setSlideBgs(nextBgs);
    setSlideBgAdjust(nextAdj);
    iframeRef.current?.contentWindow?.postMessage({ type: 'clearOverlays' }, '*');
    try {
      setDrafts(await saveDraft(r.name, { jsonText: r.json, caption: r.caption, preset: presetKey, slideBgs: nextBgs, slideBgAdjust: nextAdj, attribution, attrPresets }));
      setActiveDraftName(r.name);
    } catch {
      setActiveDraftName('');
      ui.notify('Loaded the remix, but saving it to Drafts failed. Save it by hand.', { type: 'info' });
    }
    setReadyRenderNonce((n) => n + 1); // render after the new JSON commits
    ui.notify(`Loaded "${r.name}". Iro slide is slide ${r.remix.slot} of ${r.remix.total}.`, { type: 'success' });
    return true;
  }

  async function handleDeleteDraft(d: Draft) {
    if (!(await ui.confirm({ message: `Delete draft "${d.name}"?`, confirmLabel: 'Delete' }))) return;
    setDrafts(await deleteDraft(d.id));
  }

  async function handleRenameDraft(d: Draft) {
    const name = await ui.prompt({ title: 'Rename draft', message: 'New name', defaultValue: d.name, confirmLabel: 'Rename' });
    const clean = (name || '').trim();
    if (!clean || clean === d.name) return;
    setDrafts(await renameDraft(d.id, clean));
    if (activeDraftName === d.name) setActiveDraftName(clean);
    ui.notify('Draft renamed.', { type: 'success' });
  }

  async function handleSaveToHistory() {
    if (!caption.trim() && !(await ui.confirm({ message: 'Save this post with no caption?', confirmLabel: 'Save' }))) return;
    // Repeat-hook guard: TikTok suppresses content it reads as a near-dupe
    // of something the account already posted, so warn before saving a hook
    // that strongly matches one already in history. Best-effort — a read
    // failure must never block the save.
    let history: Awaited<ReturnType<typeof listPosts>> = [];
    try { history = await listPosts(); } catch { /* history unavailable */ }
    try {
      if (caption.trim()) {
        const matches = findSimilarHooks(caption, history);
        if (matches.length > 0) {
          const top = matches[0];
          const when = new Date(top.post.postedAt).toLocaleDateString();
          const ok = await ui.confirm({
            title: 'You’ve used this hook before',
            message: `This opening line is ${Math.round(top.similarity * 100)}% the same as a post from ${when} (“${top.hook.slice(0, 80)}”). TikTok tends to bury near-duplicates — tweak the hook for better reach, or save anyway.`,
            confirmLabel: 'Save anyway',
          });
          if (!ok) return;
        }
      }
    } catch { /* best-effort — never block saving */ }
    setSaveStatus({ kind: 'saving' });
    try {
      const thumb = await captureThumbnail();
      await addPost({
        caption: caption.trim(),
        tiktokUrl: '',
        jsonSnapshot: jsonText,
        mascot: mascotKey(mascot, variant),
        platform,
        thumbnailBlob: thumb,
        // New fields — populated when the post originated from a
        // clone or a propose. Manual edits land here as undefined,
        // which is fine — they just won't show up in Patterns.
        preset,
        sourceTikTokUrl: lastCloneSourceUrl || undefined,
        cloneAnalysis: lastCloneAnalysis,
        niche: lastCloneAnalysis?.niche,
        origin: lastOrigin,
        // Attach the staged prediction (if any) so Analytics can later
        // show predicted-vs-actual once the real numbers come in.
        prediction: pendingPrediction,
      });
      setSaveStatus({ kind: 'ok' });
      setPendingPrediction(null);
      void loadFormatPerf();
      // Gentle variety nudge — this makes 3+ of the same format in a row.
      if (wouldFatigueStreak(history, preset)) {
        ui.notify(`Saved — but that’s 3+ ${PRESETS[preset].label}s in a row. Mixing formats keeps your feed (and the algorithm) fresh.`, { type: 'info' });
      }
      setTimeout(() => setSaveStatus({ kind: 'idle' }), 2500);
    } catch (e) {
      setSaveStatus({ kind: 'err', msg: (e as Error).message || 'save failed' });
    }
  }

  function handleIframeLoad() {
    // Push current sidebar state into the engine on initial load so the
    // preview matches the controls instead of showing the engine's default.
    // switchView:false so a phone user isn't bounced off the Edit tab.
    handleRender({ switchView: false });
    if (safeZone) iframeRef.current?.contentWindow?.postMessage({ type: 'toggle-safezone', on: true }, '*');
    iframeRef.current?.contentWindow?.postMessage({ type: 'setTheme', theme }, '*');
  }

  // Live design preview: when the brand kit / aspect / watermark changes,
  // push a lightweight design-only update to the engine (debounced so a
  // color drag doesn't spam it). No content re-resolution — just re-theme.
  useEffect(() => {
    if (!engineReadyRef.current) return;
    const id = setTimeout(() => {
      const iframe = iframeRef.current;
      iframe?.contentWindow?.postMessage({ type: 'design', design: designPayload(design) }, '*');
    }, 200);
    return () => clearTimeout(id);
  }, [design]);

  // Push the safe-zone guide state to the engine whenever it changes (and
  // once on mount via engineReady), and remember the preference.
  useEffect(() => {
    savePref('safeZone', safeZone ? '1' : '0');
    iframeRef.current?.contentWindow?.postMessage({ type: 'toggle-safezone', on: safeZone }, '*');
  }, [safeZone]);

  // ⌘/Ctrl+Enter renders from anywhere. renderRef keeps the handler current
  // without re-binding the listener every render.
  const renderRef = useRef(handleRender);
  renderRef.current = handleRender;
  // Bound to the (hoisted) handleSaveDraft so Cmd/Ctrl+S quick-saves a draft.
  const saveDraftRef = useRef<() => void>(() => {});
  saveDraftRef.current = handleSaveDraft;
  // Current previewed slide + count, as refs so the (once-bound) key handler
  // reads fresh values without re-binding. jumpToSlide keeps the index in sync.
  const previewIndexRef = useRef(0);
  const slideCountRef = useRef(slideCount);
  slideCountRef.current = slideCount;
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
        e.preventDefault();
        void renderRef.current();
      } else if ((e.metaKey || e.ctrlKey) && (e.key === 's' || e.key === 'S')) {
        e.preventDefault();
        void saveDraftRef.current();
      } else if ((e.metaKey || e.ctrlKey) && (e.key === 'k' || e.key === 'K')) {
        e.preventDefault();
        setPaletteOpen((o) => !o);
      } else if (e.key === '?' && !e.metaKey && !e.ctrlKey && !e.altKey) {
        // Open the shortcuts cheat-sheet — but not while the user is typing
        // (a '?' in the caption / JSON must reach the field).
        const el = e.target as HTMLElement | null;
        const tag = el?.tagName;
        const typing = tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || el?.isContentEditable;
        if (!typing) { e.preventDefault(); setShortcutsOpen((o) => !o); }
      } else if ((e.key === 'ArrowRight' || e.key === 'ArrowLeft') && !e.metaKey && !e.ctrlKey && !e.altKey) {
        // Step through slides in the preview — but not while typing (arrows
        // must move the caret in a field).
        const el = e.target as HTMLElement | null;
        const tag = el?.tagName;
        const typing = tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || el?.isContentEditable;
        const n = slideCountRef.current;
        if (!typing && n > 1) {
          e.preventDefault();
          const delta = e.key === 'ArrowRight' ? 1 : -1;
          const next = Math.max(0, Math.min(n - 1, previewIndexRef.current + delta));
          if (next !== previewIndexRef.current) jumpToSlide(next);
        }
      } else if (e.key === 'Escape') {
        setShortcutsOpen(false);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  // Persist lightweight UI preferences so they survive a reload.
  useEffect(() => { savePref('captionTone', captionTone); }, [captionTone]);
  useEffect(() => { savePref('videoPace', String(videoPace)); }, [videoPace]);
  useEffect(() => { savePref('remixTarget', remixTarget); }, [remixTarget]);
  useEffect(() => { savePref('batchSmart', batchSmart ? '1' : '0'); }, [batchSmart]);

  // Picking a format chip loads that format's example post into the
  // content + JSON editors and the caption, so the user can choose a
  // template and immediately have something to tweak. We only confirm
  // when the current content/caption is custom (not a built-in example
  // and not empty), so the common "browse the templates" flow stays
  // one tap. Re-tapping the active format with its example already
  // loaded is a no-op. Note: the sidebar preset overrides the JSON's
  // own `preset` at render, so each format must load its matching
  // example or the engine would render mismatched content.
  async function selectFormat(key: PresetKey) {
    if (key === preset && isExampleJson(jsonText)) return;
    const dirty = !isExampleJson(jsonText) || !isExampleCaption(caption);
    if (dirty) {
      const ok = await ui.confirm({
        message: `Load the ${PRESETS[key].label} example post? This replaces your current content and caption.`,
        confirmLabel: 'Load example',
      });
      if (!ok) return;
    }
    setPreset(key);
    setJsonText(PRESETS[key].defaultJson);
    setCaption(PRESETS[key].defaultCaption);
    setActiveDraftName(''); // a fresh example is no longer "the loaded draft"
    iframeRef.current?.contentWindow?.postMessage({ type: 'clearOverlays' }, '*');
  }

  // "Adapt" a viral pattern from Discover: switch to its format, load that
  // format's example as a structure to riff on, and seed the topic field so
  // one tap of "Full post" spins up the creator's own version in this shape.
  async function handleAdaptPattern(p: ViralPattern) {
    const dirty = !isExampleJson(jsonText) || !isExampleCaption(caption);
    if (dirty && !(await ui.confirm({ message: `Adapt "${p.title}"? This loads the ${PRESETS[p.preset].label} structure and replaces your current content.`, confirmLabel: 'Adapt' }))) return;
    setPreset(p.preset);
    setJsonText(PRESETS[p.preset].defaultJson);
    setCaption(PRESETS[p.preset].defaultCaption);
    setTopic(p.adapt);
    setActiveDraftName('');
    iframeRef.current?.contentWindow?.postMessage({ type: 'clearOverlays' }, '*');
    setMainView('preview');
    setMobileView('edit');
    setTimeout(() => void handleRender({ switchView: false }), 80);
    ui.notify(`Loaded the ${PRESETS[p.preset].label} shape. Tweak the topic and hit “Full post” to generate your version.`, { type: 'success' });
  }

  // Command palette entries, rebuilt when the bits they reference change.
  const commands = useMemo<Command[]>(() => {
    const goto = (main: MainView, mobile: MobileView): (() => void) => () => {
      setMainView(main);
      setMobileView(mobile);
    };
    const list: Command[] = [
      { id: 'render', section: 'Actions', label: 'Render slides', hint: '⌘↵', keywords: 'preview build', run: () => void renderRef.current() },
      { id: 'save', section: 'Actions', label: 'Save to history', keywords: 'post track', run: () => void handleSaveToHistory() },
      { id: 'hashtags', section: 'Actions', label: 'Suggest hashtags', keywords: 'tags caption', run: () => void handleSuggestHashtags() },
      { id: 'copycap', section: 'Actions', label: 'Copy caption', run: () => { if (caption) void navigator.clipboard?.writeText(caption); } },
      { id: 'tidycap', section: 'Actions', label: 'Tidy caption', keywords: 'clean dedupe hashtags whitespace', run: () => void handleTidyCaption() },
      { id: 'tags-to-comment', section: 'Actions', label: 'Move hashtags to first comment', keywords: 'hashtags comment reach clean caption', run: () => void handleHashtagsToComment() },
      { id: 'loaddefault', section: 'Actions', label: `Load ${PRESETS[preset].label} example post`, keywords: 'reset template default', run: () => { setJsonText(PRESETS[preset].defaultJson); setCaption(PRESETS[preset].defaultCaption); } },
      { id: 'toggle-edit', section: 'Actions', label: `Switch editor to ${editMode === 'quick' ? 'JSON' : 'Quick edit'}`, run: () => setEditMode((m) => (m === 'quick' ? 'json' : 'quick')) },
      { id: 'export-backup', section: 'Actions', label: 'Export backup', keywords: 'download save data', run: () => void handleExportBackup() },
      { id: 'welcome', section: 'Actions', label: 'Show welcome / how it works', keywords: 'help onboarding guide', run: () => setShowOnboarding(true) },
      // AI + workflow actions
      { id: 'ai-caption', section: 'AI', label: 'Write AI caption', keywords: 'generate caption', run: () => void handleAiCaption() },
      { id: 'ai-hashtags', section: 'AI', label: 'Generate AI hashtags', keywords: 'tags', run: () => void handleAiHashtags() },
      { id: 'ai-improve', section: 'AI', label: 'Improve: make it punchier', keywords: 'rewrite', run: () => void handleImprovePost('Punchier', 'Make every line punchier and more scroll-stopping; tighten wordy phrases.') },
      { id: 'ai-improve-simpler', section: 'AI', label: 'Improve: make it simpler', keywords: 'rewrite beginner', run: () => void handleImprovePost('Simpler', 'Simplify the language so a beginner instantly gets it; cut jargon.') },
      { id: 'ai-improve-spicier', section: 'AI', label: 'Improve: make it spicier', keywords: 'rewrite bold controversial', run: () => void handleImprovePost('Spicier', 'Make it bolder and more opinionated/controversial (still true and on-brand).') },
      { id: 'ai-improve-shorter', section: 'AI', label: 'Improve: make it shorter', keywords: 'rewrite trim', run: () => void handleImprovePost('Shorter', 'Cut each piece of text to the essential words; keep it skimmable.') },
      { id: 'ai-improve-funnier', section: 'AI', label: 'Improve: make it funnier', keywords: 'rewrite humor witty', run: () => void handleImprovePost('Funnier', 'Add wit and personality — a joke, a bit, or a self-aware aside where it fits; keep it natural, not corny.') },
      { id: 'ai-improve-lowercase', section: 'AI', label: 'Improve: lowercase aesthetic voice', keywords: 'rewrite lowercase aesthetic vibe', run: () => void handleImprovePost('Lowercase', 'Rewrite in the soft, all-lowercase aesthetic-creator voice; keep meaning and any emphasis tags.') },
      { id: 'ai-punch', section: 'AI', label: 'Punch up the caption', keywords: 'sharpen rewrite caption', run: () => void handlePunchUpCaption() },
      { id: 'ai-hooks', section: 'AI', label: 'Generate hook variations', keywords: 'hook first line ab test alternatives', run: () => void handleHookVariations() },
      { id: 'ai-translate-deck', section: 'AI', label: 'Translate whole deck', keywords: 'language localize international reach slides', run: () => void handleTranslateDeck() },
      { id: 'ai-ideas', section: 'AI', label: 'Brainstorm post ideas', keywords: 'topics batch niche', run: () => void handleGenerateIdeas() },
      ...(aiUndo ? [{ id: 'ai-undo', section: 'AI', label: 'Undo last AI change', keywords: 'revert', run: handleUndoAi }] : []),
      { id: 'save-draft', section: 'Actions', label: 'Save as draft', hint: '⌘S', keywords: 'project', run: () => void handleSaveDraft() },
      { id: 'copy-script', section: 'Actions', label: 'Copy slide script', keywords: 'voiceover text', run: () => void handleCopyScript() },
      { id: 'copy-postpack', section: 'Actions', label: 'Copy post pack', keywords: 'caption first comment checklist sound posting', run: () => void handleCopyPostPack() },
      { id: 'send-phone', section: 'Export', label: 'Send to phone (QR)', keywords: 'mobile transfer', run: () => void handlePhoneHandoff() },
      { id: 'export-video', section: 'Export', label: 'Export as video', keywords: 'mp4 reel', run: () => handleExportVideo() },
      { id: 'export-pdf', section: 'Export', label: 'Export as PDF', keywords: 'carousel instagram linkedin', run: () => void handleExportPdf() },
      { id: 'export-images', section: 'Export', label: 'Download slides (.zip)', keywords: 'images jpg photos manual upload zip', run: () => void handleDownloadImages() },
      { id: 'export-growthos', section: 'Export', label: 'Download Growth OS record (.json)', keywords: 'growth os metadata creative record', run: () => void handleDownloadGrowthOsRecord() },
      { id: 'toggle-safezone', section: 'Actions', label: 'Toggle TikTok safe zone guide', keywords: 'crop margins overlay preview', run: () => setSafeZone((v) => !v) },
      { id: 'shortcuts', section: 'Actions', label: 'Keyboard shortcuts', keywords: 'help keys hotkeys cheat sheet', run: () => setShortcutsOpen(true) },
      { id: 'autofill-bg', section: 'Actions', label: 'Auto-fill stock backgrounds', keywords: 'photos openverse images deck free', run: () => void handleAutoFillStockBgs() },
      { id: 'clear-bgs', section: 'Actions', label: 'Clear all backgrounds', keywords: 'remove photos reset deck', run: () => void handleClearAllBgs() },
      { id: 'send-tiktok', section: 'Export', label: 'Send to TikTok inbox', keywords: 'publish post', run: () => void sendToTikTok() },
      { id: 'go-edit', section: 'Go to', label: 'Edit', run: goto('preview', 'edit') },
      { id: 'go-preview', section: 'Go to', label: 'Preview', run: goto('preview', 'preview') },
      { id: 'go-discover', section: 'Go to', label: 'Discover viral slideshows', keywords: 'inspiration viral patterns adapt ideas trending', run: goto('discover', 'discover') },
      { id: 'go-lib', section: 'Go to', label: 'Media Bank', keywords: 'library photos', run: goto('library', 'library') },
      { id: 'go-patterns', section: 'Go to', label: 'Patterns', run: goto('patterns', 'patterns') },
      { id: 'go-stats', section: 'Go to', label: 'Performance', keywords: 'analytics stats scores', run: goto('analytics', 'analytics') },
      { id: 'go-trends', section: 'Go to', label: 'Account Trends', keywords: 'analytics growth views over time tiktok overview chart', run: goto('trends', 'trends') },
      { id: 'go-drafts', section: 'Go to', label: 'Drafts gallery', keywords: 'saved posts templates covers projects', run: goto('drafts', 'drafts') },
    ];
    for (const k of PRESET_KEYS) {
      list.push({ id: `fmt-${k}`, section: 'Format', label: `Format: ${PRESETS[k].label}`, keywords: 'preset template example', run: () => void selectFormat(k) });
    }
    for (const k of ASPECT_KEYS) {
      list.push({ id: `asp-${k}`, section: 'Aspect ratio', label: `Aspect: ${k} (${ASPECTS[k].sub})`, keywords: 'size resize', run: () => setDesign((d) => ({ ...d, aspect: k })) });
    }
    return list;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [preset, editMode, caption, jsonText, aiUndo]);

  // Wired to the CloneFromTikTok panel. Takes the clone result and
  // populates everything in one shot: JSON, preset, caption, per-slide
  // bgs. We don't auto-render so the user can eyeball the output first
  // — they hit "Render slides" themselves.
  function handleCloned(input: {
    preset: PresetKey;
    jsonText: string;
    caption: string;
    bgByKey: Record<string, string>;
    source: { url: string; author: { uniqueId: string }; slides: { index: number }[] };
    cloneAnalysis: CloneAnalysisSnapshot;
  }) {
    setPreset(input.preset);
    setJsonText(input.jsonText);
    setCaption(input.caption);
    const next: SlideBgMap = {};
    for (const [k, mediaId] of Object.entries(input.bgByKey)) {
      next[k] = { type: 'media', mediaId };
    }
    setSlideBgs(next);
    setLastCloneNote(
      `Source: @${input.source.author.uniqueId} · ${input.source.slides.length} slide${input.source.slides.length === 1 ? '' : 's'} — ` +
        `${input.cloneAnalysis.structuralFingerprint}`,
    );
    setLastCloneAnalysis(input.cloneAnalysis);
    setLastCloneSourceUrl(input.source.url);
    setLastOrigin('clone');
  }

  // Wired to the Propose panel. Unlike clone, propose has no source
  // URL and no source images — the user picks bgs from their own
  // library afterward (or copies the image prompts into Midjourney /
  // ChatGPT / Pexels).
  function handleProposed(input: {
    preset: PresetKey;
    jsonText: string;
    caption: string;
    cloneAnalysis: CloneAnalysisSnapshot;
    imageQueries: string[];
    rationale: string;
  }) {
    setPreset(input.preset);
    setJsonText(input.jsonText);
    setCaption(input.caption);
    // Propose doesn't auto-assign bgs. Leave the existing slideBgs
    // map in place — the user may want to reuse photos from a recent
    // clone.
    const fingerprint = input.cloneAnalysis.structuralFingerprint || 'fresh proposal';
    setLastCloneNote(`Proposal · ${fingerprint}${input.rationale ? ' — ' + input.rationale : ''}`);
    setLastCloneAnalysis(input.cloneAnalysis);
    setLastCloneSourceUrl('');
    setLastOrigin('propose');
    if (input.imageQueries.length > 0) {
      // Stash the image prompts in the clipboard-friendly format so
      // the user has them ready to paste into Midjourney/ChatGPT.
      // Best-effort — no toast if it fails.
      void navigator.clipboard?.writeText(input.imageQueries.map((q, i) => `${i + 1}. ${q}`).join('\n')).catch(() => {});
    }
  }

  // AI-edit pass on an existing slide bg. Pulls the current media
  // item's blob, sends it + an Iro-tailored prompt to gpt-image-1,
  // saves the result back into the media bank, and points the slide
  // at the new item. Opt-in (needs an OpenAI key in Settings) because
  // it's pay-per-image.
  async function handleAiEditBg(slideKey: string, slideLabel: string) {
    if (!openaiKey) {
      ui.notify('Add an OpenAI API key under Settings to use AI-edit.', { type: 'info' });
      return;
    }
    const bg = slideBgs[slideKey];
    if (!bg || bg.type !== 'media') {
      ui.notify('AI-edit works on backgrounds from the Library or a TikTok clone. Assign one first.', { type: 'info' });
      return;
    }
    const item = await getItem(bg.mediaId);
    if (!item) {
      ui.notify('Could not load the source image for that slide.', { type: 'error' });
      return;
    }
    const qualityRaw = await ui.prompt({ title: 'AI-edit quality', message: 'low ≈ $0.04 · medium ≈ $0.07 · high ≈ $0.19', defaultValue: 'medium', confirmLabel: 'Generate' });
    if (qualityRaw === null) return;
    const quality = qualityRaw.trim().toLowerCase() as OpenAIImageQuality;
    if (!['low', 'medium', 'high'].includes(quality)) {
      ui.notify('Enter low, medium, or high.', { type: 'error' });
      return;
    }

    setEditingBg((prev) => ({ ...prev, [slideKey]: true }));
    try {
      const editedBlob = await editImage({
        apiKey: openaiKey,
        sourceImage: item.blob,
        quality,
        prompt: buildIroEditPrompt({ slideRoleLabel: slideLabel, sourceCaption: lastCloneNote || caption }),
      });
      const newItem = await addStockItem({
        blob: editedBlob,
        mimeType: editedBlob.type || 'image/png',
        name: `iro-edit-${slideKey}-${Date.now()}`,
        source: { provider: 'upload' },
      });
      setSlideBgs((prev) => ({ ...prev, [slideKey]: { type: 'media', mediaId: newItem.id } }));
      ui.notify('AI-edit applied.', { type: 'success' });
    } catch (e) {
      const msg = e instanceof OpenAIImageError ? e.message : (e as Error).message || 'AI-edit failed.';
      ui.notify(`AI-edit failed: ${msg}`, { type: 'error' });
    } finally {
      setEditingBg((prev) => {
        const next = { ...prev };
        delete next[slideKey];
        return next;
      });
    }
  }

  const tileBase =
    'group relative flex flex-col items-center gap-3 p-5 rounded-2xl ' +
    'transition-all duration-200 ease-out';
  const tileSelected =
    'border border-[#00E5FF]/60 bg-gradient-to-br from-[#0e2b3a] to-[#091626] ' +
    'shadow-[0_0_0_1px_rgba(0,229,255,0.15),0_8px_24px_-8px_rgba(0,229,255,0.55)]';
  const tileIdle =
    'border border-white/[0.06] bg-gradient-to-br from-[#131a2e] to-[#0b1224] ' +
    'hover:border-white/[0.14] hover:from-[#1a2340] hover:to-[#0e1730] ' +
    'hover:-translate-y-0.5';

  const sectionLabel = (text: string, suffix?: ReactNode) => (
    <div className="flex items-center gap-3 mb-6">
      <span className="h-5 w-[5px] rounded-full bg-gradient-to-b from-[#00E5FF] to-[#00A5D9]"></span>
      <label className="text-[15px] font-bold uppercase tracking-[0.22em] text-gray-200">
        {text}
      </label>
      {suffix}
    </div>
  );


  // Left-rail destination item (icon + label + optional count). `id` is the
  // MainView it activates (Create = 'preview' view). Labels collapse away on
  // the narrow icon-only rail (mobile). Active gets a raised bg + accent.
  const railTab = (id: MainView, label: string, icon: string, badge?: number) => {
    const active = mainView === id;
    return (
      <button
        key={id}
        type="button"
        onClick={() => { setMainView(id); setMobileView(id === 'preview' ? 'edit' : (id as MobileView)); }}
        title={label}
        className={
          'w-full h-10 flex items-center gap-3 rounded-lg px-2.5 transition-colors ' +
          (active
            ? 'bg-white/[0.07] text-[#00E5FF]'
            : 'text-gray-400 hover:bg-white/[0.04] hover:text-gray-100')
        }
      >
        <span className="w-5 text-center text-[16px] leading-none shrink-0">{icon}</span>
        <span className="hidden md:inline text-[13px] font-semibold truncate">{label}</span>
        {badge ? <span className="hidden md:flex ml-auto items-center text-[10px] font-bold tabular-nums px-1.5 h-[18px] rounded bg-white/10 text-gray-300">{badge}</span> : null}
      </button>
    );
  };

  return (
    <div className="flex flex-row h-screen bg-[#070a14] text-gray-100">
      {/* LEFT NAV RAIL — persistent destinations (icon + label), Commands
         pinned at the bottom. Icon-only on mobile, icon+label on md+. */}
      <nav className="shrink-0 w-14 md:w-[200px] flex flex-col bg-[#0a0e1a] border-r border-white/[0.06] h-full">
        <div className="px-3 py-4 border-b border-white/[0.05]">
          <div className="flex items-center gap-2.5">
            <div className="w-7 h-7 rounded-[7px] bg-gradient-to-br from-[#00E5FF] to-[#00A5D9] flex items-center justify-center text-[#06121a] font-black text-[14px] shrink-0">i</div>
            <div className="hidden md:flex flex-col leading-none">
              <span className="text-[14px] font-black text-white">iro</span>
              <span className="text-[9px] text-gray-500 mt-0.5 uppercase tracking-[0.24em]">studio</span>
            </div>
          </div>
        </div>
        <div className="flex-1 overflow-y-auto custom-scrollbar p-2 flex flex-col gap-0.5">
          {railTab('preview', 'Create', '✏️')}
          {railTab('discover', 'Discover', '🔥')}
          {railTab('drafts', 'Drafts', '🗂', drafts.length || undefined)}
          {railTab('library', 'Media', '🖼')}
          {railTab('trends', 'Trends', '📈')}
          {railTab('analytics', 'Performance', '📊')}
          {railTab('patterns', 'Patterns', '🧩')}
        </div>
        <div className="border-t border-white/[0.05] p-2 flex flex-col gap-0.5">
          {/* Mobile-only: jump to the rendered slides (desktop shows them beside
             the editor in Create). */}
          <button
            type="button"
            onClick={() => setMobileView('preview')}
            title="Preview slides"
            className={
              'md:hidden w-full h-10 flex items-center justify-center rounded-lg text-[16px] ' +
              (mobileView === 'preview' ? 'bg-white/[0.07] text-[#00E5FF]' : 'text-gray-400 hover:bg-white/[0.04]')
            }
          >
            👁
          </button>
          <button
            type="button"
            onClick={() => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))}
            title={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
            className="w-full h-10 flex items-center gap-3 rounded-lg px-2.5 text-gray-400 hover:bg-white/[0.04] hover:text-[#00E5FF] transition-colors"
          >
            <span className="w-5 text-center text-[15px] leading-none shrink-0">{theme === 'dark' ? '☀️' : '🌙'}</span>
            <span className="hidden md:inline text-[13px] font-semibold">{theme === 'dark' ? 'Light mode' : 'Dark mode'}</span>
          </button>
          <button
            type="button"
            onClick={() => setPaletteOpen(true)}
            title="Command palette (⌘K)"
            className="w-full h-10 flex items-center gap-3 rounded-lg px-2.5 text-gray-400 hover:bg-white/[0.04] hover:text-[#00E5FF] transition-colors"
          >
            <span className="w-5 text-center text-[15px] leading-none shrink-0">⌘</span>
            <span className="hidden md:inline text-[13px] font-semibold">Commands</span>
            <kbd className="hidden md:inline ml-auto text-[10px] font-mono bg-white/[0.06] rounded px-1 py-0.5">⌘K</kbd>
          </button>
        </div>
      </nav>

      {/* BODY — the editor rail (only in Create) + the active destination view. */}
      <div className="flex-1 flex flex-row min-h-0">
      <aside className={
        (mobileView === 'edit' ? 'flex ' : 'hidden ') +
        (mainView === 'preview' ? 'md:flex ' : 'md:hidden ') +
        'w-full md:w-[460px] xl:w-[560px] 2xl:w-[640px] shrink-0 flex-col overflow-hidden relative ' +
        'bg-gradient-to-b from-[#0b1020] via-[#0a0e1a] to-[#07091a] ' +
        'border-r border-white/[0.06]'
      }>
        <div className="flex-1 overflow-y-auto custom-scrollbar">
          {/* Quick Create — the fast, opinionated path: topic + style → AI
             picks a format and writes the whole post. The manual editor
             (Format / Content / Caption) is right below for fine control. */}
          <div className="px-5 md:px-10 pt-5 pb-4 border-b border-white/[0.05]">
            <div className="rounded-2xl border border-[#00E5FF]/25 bg-[#00E5FF]/[0.05] p-4">
              <div className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#00E5FF] mb-2.5">✨ Quick create</div>
              <input
                type="text"
                value={topic}
                onChange={(e) => setTopic(e.target.value)}
                onKeyDown={(e) => { if (e.key === 'Enter' && topic.trim() && !fullPostBusy) void handleFullPost(quickStyle); }}
                placeholder="What's the post about? e.g. 5 ChatGPT prompts for writers"
                className="w-full bg-[#070b18] border border-white/[0.10] rounded-lg px-3 py-2.5 text-[13px] text-gray-200 placeholder:text-gray-600 focus:border-[#00E5FF]/50 focus:outline-none"
              />
              <div className="flex gap-2 mt-2.5">
                <select
                  value={quickStyle}
                  onChange={(e) => setQuickStyle(e.target.value)}
                  className="shrink-0 bg-[#070b18] border border-white/[0.10] rounded-lg px-2.5 py-2 text-[12px] text-gray-200 focus:border-[#00E5FF]/40 focus:outline-none"
                  title="Angle / style"
                >
                  {['Auto', 'Educational', 'Storytime', 'Hot take', 'Listicle', 'Relatable', 'Emotional', 'Direct plug'].map((s) => (
                    <option key={s} value={s}>{s === 'Auto' ? 'Any angle' : s}</option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={() => void handleFullPost(quickStyle)}
                  disabled={!!fullPostBusy || !topic.trim()}
                  className="flex-1 py-2 rounded-lg text-[12px] font-bold uppercase tracking-[0.1em] bg-gradient-to-r from-[#00E5FF] to-[#00A5D9] text-[#0a0e1a] disabled:opacity-40 disabled:cursor-not-allowed hover:brightness-110 transition-all"
                >
                  {fullPostBusy || '✨ Generate post'}
                </button>
              </div>
              <div className="mt-2.5 flex items-center gap-1.5">
                <span className="text-[9px] font-bold uppercase tracking-[0.14em] text-gray-600 mr-0.5">Model</span>
                {CLAUDE_MODELS.map((m) => {
                  const active = claudeModel === m.id;
                  const short = m.label.split(' ')[0]; // Opus / Sonnet / Haiku
                  return (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => setClaudeModel(m.id)}
                      title={m.label}
                      className={
                        'px-2 py-0.5 rounded-md text-[10px] font-bold transition-colors ' +
                        (active ? 'bg-[#00E5FF]/20 text-[#00E5FF] border border-[#00E5FF]/40' : 'text-gray-500 hover:text-gray-300 border border-transparent')
                      }
                    >
                      {short}
                    </button>
                  );
                })}
                <span className="ml-auto text-[9px] text-gray-600">{claudeModel.includes('opus') ? 'best · $$$' : claudeModel.includes('haiku') ? 'fastest · cheapest' : 'balanced'}</span>
              </div>
              <div className="text-[10px] text-gray-500 mt-2 leading-relaxed">
                AI picks the best of {PRESET_KEYS.length} formats, writes the slides + caption{brainHasContent(brain) ? ', tuned to your Brand brain' : ''}. Or build it by hand below.
              </div>
            </div>
          </div>
          <Group open={!!openGroups.ai} onToggle={() => toggleGroup('ai')} title="AI assist" accent="#A78BFA" hint="Clone · Propose · Predict · Design">
            <div className="flex flex-col gap-3">
            <CloneFromTikTok
              anthropicKey={anthropicKey}
              model={claudeModel}
              onModelChange={setClaudeModel}
              onCloned={handleCloned}
              prefillUrl={prefillCloneUrl}
              onPrefillConsumed={() => setPrefillCloneUrl('')}
            />
            <Propose
              anthropicKey={anthropicKey}
              model={claudeModel}
              onModelChange={setClaudeModel}
              onProposed={handleProposed}
            />
            <PredictPanel
              anthropicKey={anthropicKey}
              model={claudeModel}
              onModelChange={setClaudeModel}
              preset={preset}
              jsonText={jsonText}
              caption={caption}
              onPrediction={setPendingPrediction}
              attachedScore={pendingPrediction?.score ?? null}
              onApplyVariant={handleApplyVariant}
            />
            <DesignPanel design={design} onChange={setDesign} />
            {lastCloneNote && (
              <div className="text-[11px] text-gray-500 leading-relaxed">
                <strong className="text-gray-400">Last {lastOrigin}:</strong> {lastCloneNote}
              </div>
            )}
            </div>
          </Group>

          <Group open={!!openGroups.brain} onToggle={() => toggleGroup('brain')} title="Brand brain" accent="#A78BFA" hint={brainHasContent(brain) ? (brain.niche || 'set') : 'set once → smarter AI'}>
            <p className="text-[11px] text-gray-500 leading-relaxed mb-3">
              Set this once — it's fed into every AI generation (Full post, caption, ideas, rewrites, hooks) so the output fits your account without re-typing context.
            </p>
            <div className="flex flex-col gap-2.5">
              {([
                ['niche', 'Niche', 'e.g. AI tools for creators'],
                ['audience', 'Audience', 'e.g. solo founders & creators 20-35'],
                ['voice', 'Voice & tone', 'e.g. casual, witty, lowercase, no corporate'],
                ['product', 'Promoting / CTA', 'e.g. iro — search "Iro AI" on the App Store'],
              ] as const).map(([key, label, ph]) => (
                <label key={key} className="flex flex-col gap-1">
                  <span className="text-[10px] font-bold uppercase tracking-[0.14em] text-gray-500">{label}</span>
                  <input
                    type="text"
                    value={brain[key]}
                    onChange={(e) => setBrain((b) => ({ ...b, [key]: e.target.value }))}
                    placeholder={ph}
                    className="bg-[#070b18] border border-white/[0.10] rounded-lg px-3 py-2 text-[12px] text-gray-200 placeholder:text-gray-600 focus:border-[#A78BFA]/50 focus:outline-none"
                  />
                </label>
              ))}
              <label className="flex flex-col gap-1">
                <span className="text-[10px] font-bold uppercase tracking-[0.14em] text-gray-500">Notes (optional)</span>
                <textarea
                  value={brain.notes}
                  onChange={(e) => setBrain((b) => ({ ...b, notes: e.target.value }))}
                  rows={2}
                  placeholder="do's & don'ts — e.g. never use emojis in hooks; always end with a question"
                  className="bg-[#070b18] border border-white/[0.10] rounded-lg px-3 py-2 text-[12px] text-gray-200 placeholder:text-gray-600 focus:border-[#A78BFA]/50 focus:outline-none resize-y"
                />
              </label>
            </div>
          </Group>

          {READY_DECKS.length > 0 && (
            <Group open={!!openGroups.ready} onToggle={() => toggleGroup('ready')} title="Ready decks" accent="#34D399" hint={`${READY_DECKS.length} ready`}>
              <p className="text-xs text-gray-500 leading-relaxed mb-3">
                Finished posts with their photos. Tap one to load it, check the preview, then export.
              </p>
              <div className="space-y-2">
                {READY_DECKS.map((d) => (
                  <button
                    key={d.slug}
                    type="button"
                    onClick={() => void handleLoadReadyDeck(d)}
                    className="w-full text-left p-3 rounded-xl border border-[#34D399]/20 bg-[#34D399]/[0.06] hover:border-[#34D399]/50 transition-colors"
                    title={`Load ${d.slug}`}
                  >
                    <div className="text-[12px] font-bold text-gray-100 leading-snug">{d.name}</div>
                    <div className="text-[10px] text-gray-500 mt-1">
                      {d.slideCount} slides · {d.photoCount} photos · {d.hasCover ? 'cover included' : 'add cover on Hook'}
                    </div>
                  </button>
                ))}
              </div>
            </Group>
          )}

          <Group open={!!openGroups.format} onToggle={() => toggleGroup('format')} title="Format" hint={PRESETS[preset].label}>
            <input
              type="search"
              value={formatQuery}
              onChange={(e) => setFormatQuery(e.target.value)}
              placeholder={`Filter ${PRESET_KEYS.length} formats… (e.g. "tier", "quote", "story")`}
              className="w-full mb-2 bg-[#070b18] border border-white/[0.08] rounded-lg px-3 py-2 text-[12px] text-gray-200 placeholder:text-gray-600 focus:border-[#00E5FF]/40 focus:outline-none"
            />
            <div className="mb-2.5 flex items-center gap-1.5 flex-wrap">
              {(['All', ...FORMAT_CATEGORIES] as const).map((cat) => {
                const active = formatCategory === cat;
                return (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setFormatCategory(cat)}
                    className={
                      'px-2.5 py-1 rounded-full text-[10px] font-bold uppercase tracking-[0.1em] transition-colors ' +
                      (active ? 'bg-[#00E5FF] text-[#0a0e1a]' : 'bg-white/[0.04] text-gray-400 hover:bg-white/[0.08] hover:text-gray-200')
                    }
                  >
                    {cat}
                  </button>
                );
              })}
            </div>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
              {orderedFormatKeys.length === 0 && (
                <div className="col-span-2 md:col-span-4 text-[11px] text-gray-500 py-2 text-center">No formats match “{formatQuery}”.</div>
              )}
              {orderedFormatKeys.map((key) => {
                const meta = PRESETS[key];
                const selected = preset === key;
                const planned = meta.status === 'planned';
                const fav = favFormats.includes(key);
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => void selectFormat(key)}
                    style={selected ? {
                      borderColor: meta.accent + '99',
                      boxShadow: `0 0 0 1px ${meta.accent}26, 0 8px 24px -10px ${meta.accent}80`,
                    } : undefined}
                    className={
                      'group relative px-3 py-3 rounded-xl text-left transition-all duration-200 border ' +
                      (selected
                        ? 'bg-gradient-to-br from-white/[0.04] to-white/[0.01]'
                        : 'border-white/[0.07] bg-[#0b1224]/60 hover:border-white/[0.16] hover:bg-[#0c1428]')
                    }
                  >
                    {/* tiny accent dot, always visible to telegraph the format's color */}
                    <span
                      style={{ background: meta.accent, boxShadow: selected ? `0 0 12px ${meta.accent}99` : undefined }}
                      className="absolute top-3 right-3 w-1.5 h-1.5 rounded-full opacity-80"
                    />
                    {/* favorite/pin star — sorts this format to the top */}
                    <span
                      role="button"
                      tabIndex={0}
                      aria-label={fav ? `Unpin ${meta.label}` : `Pin ${meta.label}`}
                      title={fav ? 'Unpin' : 'Pin to top'}
                      onClick={(e) => { e.stopPropagation(); toggleFavFormat(key); }}
                      onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); e.stopPropagation(); toggleFavFormat(key); } }}
                      className={'absolute bottom-2.5 right-2.5 text-[12px] leading-none cursor-pointer select-none transition-colors ' + (fav ? 'text-[#FFC857]' : 'text-gray-600 hover:text-gray-300 opacity-0 group-hover:opacity-100')}
                    >
                      {fav ? '★' : '☆'}
                    </span>
                    <div
                      style={selected ? { color: meta.accent } : undefined}
                      className={
                        'text-[12px] font-bold uppercase tracking-[0.16em] ' +
                        (selected ? '' : 'text-gray-200 group-hover:text-white')
                      }
                    >
                      {meta.label}
                    </div>
                    {planned && (
                      <span className="mt-1 inline-block text-[9px] font-bold uppercase tracking-[0.14em] text-amber-300/80">
                        Coming soon
                      </span>
                    )}
                    {!planned && formatPerf[key] && (() => {
                      const p = formatPerf[key];
                      // Green when this format out-earns 60+, amber mid, gray low.
                      const color = p.avgScore >= 64 ? '#22C55E' : p.avgScore >= 44 ? '#FFC857' : '#9aa4b2';
                      return (
                        <span
                          className="mt-1.5 inline-flex items-center gap-1 text-[9px] font-bold uppercase tracking-[0.1em]"
                          style={{ color }}
                          title={`Your average performance with this format across ${p.count} scored post${p.count === 1 ? '' : 's'}`}
                        >
                          ★ avg {p.avgScore} · {p.count}
                        </span>
                      );
                    })()}
                  </button>
                );
              })}
            </div>
            <p className="mt-3 text-xs text-gray-500 leading-relaxed">{PRESETS[preset].pitch}</p>
            <p className="mt-1 text-[11px] text-gray-600 leading-relaxed">Tap a format to drop its example post into the editor and caption — then tweak and render.</p>
            <button
              type="button"
              onClick={async () => {
                if (!isExampleJson(jsonText) && !(await ui.confirm({ message: `Reset the content and caption to the ${PRESETS[preset].label} example?`, confirmLabel: 'Reset' }))) return;
                setJsonText(PRESETS[preset].defaultJson);
                setCaption(PRESETS[preset].defaultCaption);
              }}
              className="mt-3 text-[11px] font-bold uppercase tracking-[0.14em] text-gray-500 hover:text-[#00E5FF]"
            >
              Reset to {PRESETS[preset].label} example post →
            </button>
          </Group>

          <Group open={!!openGroups.mascot} onToggle={() => toggleGroup('mascot')} title="Mascot" hint={mascot}>
            <div className="grid grid-cols-3 gap-3 md:gap-4">
              {MASCOT_ORDER.map((m) => {
                const selected = m === mascot;
                return (
                  <button
                    key={m}
                    type="button"
                    onClick={() => handleTierChange(m)}
                    className={tileBase + ' ' + (selected ? tileSelected : tileIdle)}
                  >
                    <img
                      src={assetUrl(`/${m}-kiro.webp`)}
                      alt={`${m} iro`}
                      className={
                        'w-20 h-20 md:w-36 md:h-36 object-contain transition-transform duration-200 ' +
                        (selected ? 'drop-shadow-[0_6px_20px_rgba(0,229,255,0.55)]' : 'group-hover:scale-105')
                      }
                      // Eager load + async decode — iOS Safari sometimes
                      // skipped lazy-loaded tiles inside the scrollable
                      // sidebar, leaving placeholders forever. There are
                      // only six tiles, so the bandwidth cost is small.
                      loading="eager"
                      decoding="async"
                    />
                    <span className={
                      'text-[11px] md:text-[13px] font-bold uppercase tracking-[0.18em] ' +
                      (selected ? 'text-[#00E5FF]' : 'text-gray-500 group-hover:text-gray-300')
                    }>
                      {m}
                    </span>
                  </button>
                );
              })}
            </div>
          </Group>

          <Group open={!!openGroups.emote} onToggle={() => toggleGroup('emote')} title="Emote" hint={variant + ' · ' + mascot}>
            <div className="grid grid-cols-3 gap-3 md:gap-4">
              {VARIANTS_BY_TIER[mascot].map((v) => {
                const selected = v === variant;
                return (
                  <button
                    key={v}
                    type="button"
                    onClick={() => setVariant(v)}
                    className={tileBase + ' ' + (selected ? tileSelected : tileIdle)}
                  >
                    <img
                      src={variantAssetPath(mascot, v)}
                      alt={`${mascot} ${v}`}
                      className={
                        'w-20 h-20 md:w-32 md:h-32 object-contain transition-transform duration-200 ' +
                        (selected ? 'drop-shadow-[0_6px_20px_rgba(0,229,255,0.55)]' : 'group-hover:scale-105')
                      }
                      // See mascot tile note above re: iOS lazy-loading.
                      loading="eager"
                      decoding="async"
                    />
                    <span className={
                      'text-[11px] md:text-[13px] font-bold uppercase tracking-[0.18em] ' +
                      (selected ? 'text-[#00E5FF]' : 'text-gray-500 group-hover:text-gray-300')
                    }>
                      {v}
                    </span>
                  </button>
                );
              })}
            </div>
          </Group>

          <Group open={!!openGroups.platform} onToggle={() => toggleGroup('platform')} title="Chat platform" hint={platform === 'claude' ? 'Claude' : 'ChatGPT'}>
            <div className="grid grid-cols-2 gap-2 p-1.5 rounded-xl bg-black/30 border border-white/[0.04]">
              {(['claude', 'chatgpt'] as Platform[]).map((p) => {
                const selected = p === platform;
                return (
                  <button
                    key={p}
                    type="button"
                    onClick={() => setPlatform(p)}
                    className={
                      'py-4 md:py-5 rounded-lg text-base md:text-lg font-bold tracking-wide transition-all duration-200 ' +
                      (selected
                        ? 'bg-gradient-to-br from-[#00E5FF]/20 to-[#00A5D9]/10 text-[#00E5FF] shadow-[inset_0_0_20px_rgba(0,229,255,0.08),0_1px_0_rgba(255,255,255,0.04)]'
                        : 'text-gray-400 hover:text-gray-200 hover:bg-white/[0.03]')
                    }
                  >
                    {p === 'claude' ? 'Claude' : 'ChatGPT'}
                  </button>
                );
              })}
            </div>
          </Group>

          <section className="px-5 md:px-10 py-6 md:py-7 border-b border-white/[0.04]">
            {sectionLabel(
              'Content',
              <>
              {(preset === 'app_rating' || preset === 'app_stack') && (
                <button
                  type="button"
                  onClick={() => void handleFetchAllAppIcons()}
                  disabled={fetchingIconIndex != null}
                  title="Look up every app's official App Store icon by name"
                  className="ml-auto shrink-0 px-2.5 py-1 rounded-md text-[10px] font-bold uppercase tracking-[0.1em] bg-[#38BDF8]/15 text-[#7DD3FC] border border-[#38BDF8]/30 hover:bg-[#38BDF8]/25 disabled:opacity-40 disabled:cursor-not-allowed"
                >
                  {fetchingIconIndex != null ? 'Fetching…' : '🎨 Fetch all icons'}
                </button>
              )}
              <div className={((preset === 'app_rating' || preset === 'app_stack') ? '' : 'ml-auto ') + 'flex gap-1 p-0.5 rounded-lg bg-black/30 border border-white/[0.05]'}>
                {(['quick', 'json'] as const).map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setEditMode(m)}
                    className={
                      'px-3 py-1 rounded-md text-[10px] font-bold uppercase tracking-[0.14em] transition-colors ' +
                      (editMode === m ? 'bg-[#00E5FF]/15 text-[#00E5FF]' : 'text-gray-500 hover:text-gray-300')
                    }
                  >
                    {m === 'quick' ? 'Quick edit' : 'JSON'}
                  </button>
                ))}
              </div>
              </>,
            )}

            {/* AI "fill from topic": populate the current format's content
               from a one-line idea. */}
            <div className="flex gap-2 mb-4">
              <input
                type="text"
                value={topic}
                onChange={(e) => setTopic(e.target.value)}
                onKeyDown={(e) => { if (e.key === 'Enter') void handleFillFromTopic(); }}
                placeholder={`✨ Fill this ${PRESETS[preset].label} from a topic…`}
                className="flex-1 min-w-0 bg-[#070b18] border border-white/[0.10] rounded-lg px-3 py-2.5 text-[13px] text-gray-200 placeholder:text-gray-600 focus:border-[#A78BFA]/50 focus:outline-none"
              />
              <button
                type="button"
                onClick={() => void handleFillFromTopic()}
                disabled={topicBusy || !topic.trim()}
                className="shrink-0 px-4 py-2.5 rounded-lg text-[12px] font-bold uppercase tracking-[0.1em]
                           bg-gradient-to-r from-[#A78BFA] to-[#7C5CFC] text-white
                           disabled:opacity-50 disabled:cursor-not-allowed hover:brightness-110 transition-all"
              >
                {topicBusy ? '…' : 'Generate'}
              </button>
            </div>
            {topic.trim() && (
              <button
                type="button"
                onClick={() => void handleFullPost()}
                disabled={!!fullPostBusy}
                className="w-full mb-4 py-2 rounded-lg text-[11px] font-bold uppercase tracking-[0.1em]
                           border border-[#A78BFA]/30 bg-[#A78BFA]/[0.08] text-[#C4B5FD]
                           disabled:opacity-60 disabled:cursor-not-allowed hover:bg-[#A78BFA]/[0.16] transition-all"
              >
                {fullPostBusy || '✨ Full post (auto-pick format + fill + caption)'}
              </button>
            )}

            {/* One-tap AI rewrites of the current content. */}
            <div className="flex items-center gap-1.5 mb-4 flex-wrap">
              <span className="text-[10px] uppercase tracking-[0.12em] text-gray-600 mr-0.5">Improve</span>
              {([
                ['Punchier', 'Make every line punchier and more scroll-stopping; tighten wordy phrases.'],
                ['Simpler', 'Simplify the language so a beginner instantly gets it; cut jargon.'],
                ['Spicier', 'Make it bolder and more opinionated/controversial (still true and on-brand).'],
                ['Shorter', 'Cut each piece of text to the essential words; keep it skimmable.'],
                ['Funnier', 'Add wit and personality — a joke, a bit, or a self-aware aside where it fits; keep it natural, not corny.'],
                ['Lowercase', 'Rewrite in the soft, all-lowercase aesthetic-creator voice; keep meaning and any emphasis tags.'],
              ] as const).map(([label, instruction]) => (
                <button
                  key={label}
                  type="button"
                  onClick={() => void handleImprovePost(label, instruction)}
                  disabled={!!improveBusy}
                  className="px-2.5 py-1 rounded-md text-[11px] font-bold uppercase tracking-[0.1em]
                             border border-[#A78BFA]/25 bg-[#A78BFA]/[0.06] text-[#C4B5FD]
                             disabled:opacity-50 disabled:cursor-not-allowed hover:bg-[#A78BFA]/[0.14] transition-all"
                >
                  {improveBusy === label ? '…' : label}
                </button>
              ))}
            </div>

            {/* Remix the current content into a different format. */}
            <div className="flex items-center gap-1.5 mb-4 flex-wrap">
              <span className="text-[10px] uppercase tracking-[0.12em] text-gray-600 mr-0.5">♻️ Remix as</span>
              <select
                value={remixTarget}
                onChange={(e) => setRemixTarget(e.target.value as PresetKey)}
                aria-label="Remix target format"
                className="bg-[#070b18] border border-white/[0.10] rounded-md px-1.5 py-1 text-[11px] text-gray-300 focus:outline-none focus:border-[#A78BFA]/50"
              >
                {PRESET_KEYS.map((k) => <option key={k} value={k}>{PRESETS[k].label}</option>)}
              </select>
              <button
                type="button"
                onClick={() => void handleRemix()}
                disabled={remixBusy}
                className="px-2.5 py-1 rounded-md text-[11px] font-bold uppercase tracking-[0.1em]
                           border border-[#A78BFA]/25 bg-[#A78BFA]/[0.06] text-[#C4B5FD]
                           disabled:opacity-50 disabled:cursor-not-allowed hover:bg-[#A78BFA]/[0.14] transition-all"
              >
                {remixBusy ? '…' : 'Remix'}
              </button>
            </div>

            {aiUndo && (
              <button
                type="button"
                onClick={handleUndoAi}
                className="mb-4 px-2.5 py-1 rounded-md text-[11px] font-bold uppercase tracking-[0.1em]
                           border border-white/[0.14] bg-white/[0.03] text-gray-300 hover:text-[#00E5FF] hover:border-[#00E5FF]/40 transition-all"
              >
                ↩ Undo AI change
              </button>
            )}

            {editMode === 'quick' ? (
              preset === 'output_vs_hype' ? (
                <HypeEditor
                  jsonText={jsonText}
                  onChange={setJsonText}
                  logoThumb={(i) => bgThumbs[`tool-logo:${i}`]}
                  onPickLogo={(i, name) => void handlePickForSlide(`tool-logo:${i}`, `${name} logo`)}
                  onPasteLogo={(i) => void handlePasteUrlForSlide(`tool-logo:${i}`)}
                  onClearLogoBg={(i) => handleClearBgForSlide(`tool-logo:${i}`)}
                  onReorderTool={swapToolBgs}
                  onRemoveTool={shiftToolBgsAfterRemove}
                />
              ) : (
                <QuickEdit jsonText={jsonText} onChange={setJsonText} onRewriteItem={(i) => void handleRewriteItem(i)} rewritingIndex={rewritingIndex} onReorder={(info) => void handleSlidesReordered(info)} onFetchIcon={(i) => void handleFetchAppIcon(i)} fetchingIconIndex={fetchingIconIndex} />
              )
            ) : (
            <textarea
              value={jsonText}
              onChange={(e) => setJsonText(e.target.value)}
              spellCheck={false}
              className="w-full h-72 md:h-[28rem] bg-[#070b18] border border-white/[0.08] rounded-xl p-4 md:p-6
                         text-sm font-mono leading-relaxed text-gray-200
                         placeholder:text-gray-700
                         focus:border-[#00E5FF]/50 focus:outline-none
                         focus:shadow-[0_0_0_4px_rgba(0,229,255,0.08)]
                         resize-y custom-scrollbar transition-all duration-200"
              placeholder="Paste SLIDES JSON here…"
            />
            )}
            <div className="mt-3 min-h-[20px] text-xs">
              {status.kind === 'err' && (
                <div className="flex items-start gap-2 text-red-400">
                  <span className="mt-1 shrink-0 w-1.5 h-1.5 rounded-full bg-red-400"></span>
                  <span className="leading-relaxed">{status.msg}</span>
                </div>
              )}
              {status.kind === 'ok' && (
                <div className="flex items-center gap-2 text-[#00E5FF]">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#00E5FF] shadow-[0_0_8px_rgba(0,229,255,0.8)]"></span>
                  <span>
                    {preset === 'app_stack'
                      ? 'Rendered — drag an app card on its slide to reposition it; double-click it to switch the icon/text layout.'
                      : preset === 'app_rating'
                      ? 'Rendered — set each app’s icon + background below, then add the ratings as native text in TikTok. Drag a logo to nudge it off-center.'
                      : preset === 'curated_list'
                        ? 'Rendered — drag the heading, label, or card on a slide to place them; drag the card’s corner to resize it.'
                      : preset === 'skill_list'
                        ? 'Rendered — thumbnails come from each skill’s YouTube link; set a thumbnail or the app screenshots below to override.'
                      : preset === 'habit_list'
                        ? 'Rendered — each habit’s photo sits beside its text; set them below. The Iro habit shows the app screen.'
                        : 'Rendered — use “Add text” or Download in the top bar.'}
                  </span>
                </div>
              )}
              {status.kind === 'rendering' && (
                <div className="flex items-center gap-2 text-gray-400">
                  <span className="w-1.5 h-1.5 rounded-full bg-gray-400 animate-pulse"></span>
                  <span>Rendering…</span>
                </div>
              )}
            </div>
          </section>

          <Group open={!!openGroups.bg} onToggle={() => toggleGroup('bg')} title="Backgrounds" hint="per slide">
            {openaiKey && (
              <button
                type="button"
                onClick={() => void handleGenerateDeckBg()}
                disabled={genDeckBusy}
                className="w-full mb-4 py-2.5 rounded-lg text-[11px] font-bold uppercase tracking-[0.1em]
                           border border-[#A78BFA]/30 bg-[#A78BFA]/[0.08] text-[#C4B5FD]
                           disabled:opacity-50 disabled:cursor-not-allowed hover:bg-[#A78BFA]/[0.16] transition-all"
              >
                {genDeckBusy ? '✨ Generating…' : '✨ Generate one AI background for the whole deck'}
              </button>
            )}
            <button
              type="button"
              onClick={() => void handleAutoFillStockBgs()}
              disabled={!!autoBgBusy}
              title="Search your best stock provider (Pexels/Unsplash if keyed, else free Openverse) from each slide's text and fill empty backgrounds"
              className="w-full mb-4 py-2.5 rounded-lg text-[11px] font-bold uppercase tracking-[0.1em]
                         border border-white/[0.12] bg-white/[0.03] text-gray-200
                         disabled:opacity-50 disabled:cursor-not-allowed hover:border-[#00E5FF]/40 hover:text-[#00E5FF] transition-all"
            >
              {autoBgBusy ? `🔍 Finding photos… ${autoBgBusy}` : '🔍 Auto-fill stock photos (free)'}
            </button>
            {slideMetas.some((m) => slideBgs[m.key]) && (
              <div className="mb-4 -mt-2 flex gap-2">
                <button
                  type="button"
                  onClick={() => void handleCopyCredits()}
                  title="Copy photo attribution for the deck's stock backgrounds"
                  className="flex-1 py-1.5 rounded-lg text-[10px] font-bold uppercase tracking-[0.12em] text-gray-500 hover:text-[#00E5FF] border border-white/[0.08]"
                >
                  📸 Copy credits
                </button>
                <button
                  type="button"
                  onClick={() => void handleClearAllBgs()}
                  className="flex-1 py-1.5 rounded-lg text-[10px] font-bold uppercase tracking-[0.12em] text-gray-500 hover:text-red-400 border border-white/[0.08]"
                >
                  Clear all
                </button>
              </div>
            )}
            {/* Quick gradient background — no photo or API key needed. */}
            <div className="mb-4">
              <div className="text-[10px] font-bold uppercase tracking-[0.16em] text-gray-400 mb-2">Gradient background (all slides)</div>
              <div className="grid grid-cols-8 gap-1.5">
                {GRADIENTS.map((g) => {
                  const active = g.css === currentBgGradient || (g.css === null && !currentBgGradient);
                  return (
                    <button
                      key={g.name}
                      type="button"
                      onClick={() => applyGlobalGradient(g.css)}
                      title={g.name}
                      aria-label={g.name}
                      className={
                        'aspect-square rounded-md border transition-all ' +
                        (active ? 'border-[#00E5FF] ring-2 ring-[#00E5FF]/40' : 'border-white/15 hover:border-white/40')
                      }
                      style={g.css ? { background: g.css } : { background: 'repeating-linear-gradient(45deg, #1a1f2e, #1a1f2e 4px, #0d1018 4px, #0d1018 8px)' }}
                    />
                  );
                })}
              </div>
              <div className="text-[10px] font-bold uppercase tracking-[0.16em] text-gray-400 mt-3 mb-2">Solid color</div>
              <div className="grid grid-cols-8 gap-1.5">
                {SOLID_BGS.map((s) => {
                  const active = s.css === currentBgGradient;
                  return (
                    <button
                      key={s.name}
                      type="button"
                      onClick={() => applyGlobalGradient(s.css)}
                      title={s.name}
                      aria-label={s.name}
                      className={
                        'aspect-square rounded-md border transition-all ' +
                        (active ? 'border-[#00E5FF] ring-2 ring-[#00E5FF]/40' : 'border-white/15 hover:border-white/40')
                      }
                      style={{ background: s.hex }}
                    />
                  );
                })}
              </div>
              <p className="text-[10px] text-gray-600 leading-relaxed mt-1.5">
                Instant background for photo-style formats. The first (striped) swatch clears it. Per-slide photos still override this.
              </p>
            </div>
            {slideMetas.length === 0 ? (
              <div className="text-xs text-gray-500 leading-relaxed">
                Fix the JSON above and the slide list will show up here.
              </div>
            ) : (
              <div className="flex flex-col gap-2">
                {slideMetas.map(({ key, label }) => {
                  const bg = slideBgs[key];
                  const thumb = bgThumbs[key];
                  const set = !!bg;
                  let bgLabel = 'Mascot default';
                  if (bg?.type === 'url') bgLabel = 'Pasted URL';
                  if (bg?.type === 'media') bgLabel = 'My library';
                  const menuOpen = openBgMenuKey === key;
                  const editing = !!editingBg[key];

                  const menuItem = (
                    text: string,
                    onClick: () => void,
                    opts?: { danger?: boolean; sub?: string; disabled?: boolean },
                  ) => (
                    <button
                      key={text}
                      type="button"
                      disabled={opts?.disabled}
                      onClick={() => {
                        setOpenBgMenuKey(null);
                        onClick();
                      }}
                      className={
                        'flex flex-col items-start px-3 py-2 text-left text-[12px] transition-colors ' +
                        (opts?.danger
                          ? 'text-red-300 hover:bg-red-500/10'
                          : 'text-gray-200 hover:bg-[#00E5FF]/10 hover:text-[#00E5FF]') +
                        (opts?.disabled ? ' opacity-40 cursor-not-allowed pointer-events-none' : '')
                      }
                    >
                      <span className="font-medium">{text}</span>
                      {opts?.sub && (
                        <span className="text-[10px] text-gray-500 normal-case">{opts.sub}</span>
                      )}
                    </button>
                  );

                  return (
                    <div
                      key={key}
                      className={
                        'relative rounded-xl border px-3 py-2.5 flex flex-col gap-2.5 transition-colors ' +
                        (set
                          ? 'border-[#00E5FF]/25 bg-gradient-to-br from-[#0e2030] to-[#0a1424]'
                          : 'border-white/[0.07] bg-[#0b1224]/60')
                      }
                    >
                     <div className="flex gap-3">
                      {/* Hidden per-slide file input — triggered by the
                         "Upload from device" menu item. */}
                      <input
                        ref={(el) => {
                          slideFileInputRefs.current[key] = el;
                        }}
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          if (file) void handleUploadForSlide(key, file);
                          e.target.value = '';
                        }}
                      />

                      <div className={
                        'shrink-0 w-10 h-[60px] rounded-md overflow-hidden border ' +
                        (set ? 'border-[#00E5FF]/40' : 'border-white/[0.08] bg-[#070b18]')
                      }>
                        {thumb ? (
                          <img src={thumb} alt="" className="w-full h-full object-cover" />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center">
                            <span className="text-[8px] uppercase tracking-[0.16em] text-gray-700">
                              auto
                            </span>
                          </div>
                        )}
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="text-[13px] text-gray-100 font-medium truncate">{label}</div>
                        <div
                          className={
                            'text-[10px] mt-0.5 uppercase tracking-[0.14em] font-bold ' +
                            (set ? 'text-[#00E5FF]' : 'text-gray-600')
                          }
                        >
                          {bgLabel}
                        </div>
                        <div className="mt-1.5 flex flex-wrap gap-1.5">
                          <button
                            type="button"
                            onClick={() => setOpenBgMenuKey(menuOpen ? null : key)}
                            className="inline-flex items-center gap-1.5 px-2.5 py-1 text-[10px] font-bold uppercase tracking-[0.14em] rounded-md
                                       bg-white/[0.04] text-gray-300 hover:bg-[#00E5FF]/15 hover:text-[#00E5FF] border border-white/10"
                          >
                            {editing ? 'AI editing…' : 'Image source'} <span aria-hidden>▾</span>
                          </button>
                          {set && thumb && (
                            <button
                              type="button"
                              onClick={() => setOpenCropKey(openCropKey === key ? null : key)}
                              className={
                                'inline-flex items-center gap-1.5 px-2.5 py-1 text-[10px] font-bold uppercase tracking-[0.14em] rounded-md border ' +
                                (openCropKey === key
                                  ? 'bg-[#00E5FF]/15 text-[#00E5FF] border-[#00E5FF]/40'
                                  : 'bg-white/[0.04] text-gray-300 hover:bg-[#00E5FF]/15 hover:text-[#00E5FF] border-white/10')
                              }
                            >
                              Adjust crop
                            </button>
                          )}
                        </div>
                      </div>
                      </div>

                      {set && thumb && openCropKey === key && (
                        <CropAdjust
                          url={thumb}
                          value={slideBgAdjust[key] || DEFAULT_CROP}
                          onChange={(v) => setSlideBgAdjust((prev) => ({ ...prev, [key]: v }))}
                          onClose={() => setOpenCropKey(null)}
                        />
                      )}

                      {menuOpen && (
                        <>
                          {/* Click-outside catcher. Pointer-events on the
                             popover stay live because it's stacked above
                             this overlay via z-index. */}
                          <button
                            type="button"
                            aria-label="Close menu"
                            onClick={() => setOpenBgMenuKey(null)}
                            className="fixed inset-0 z-30 bg-transparent cursor-default"
                          />
                          <div className="absolute right-3 top-3 z-40 w-60 rounded-xl border border-white/10 bg-[#0a0e1a] shadow-[0_18px_44px_-10px_rgba(0,0,0,0.7)] overflow-hidden flex flex-col">
                            {menuItem('Upload from device', () => slideFileInputRefs.current[key]?.click(), {
                              sub: 'Pick a file — Midjourney / ChatGPT / Nano Banana export, whatever.',
                            })}
                            {menuItem('Paste from clipboard', () => void handlePasteImageForSlide(key), {
                              sub: 'Copy an image first, then tap this. Cmd/Ctrl+V style.',
                            })}
                            {menuItem('Pick from My Library', () => handlePickForSlide(key, label), {
                              sub: 'Uploads, stock results, cloned TikTok photos.',
                            })}
                            {menuItem('Paste image URL', () => handlePasteUrlForSlide(key), {
                              sub: 'Direct link to a publicly reachable image.',
                            })}
                            {menuItem('🔍 Auto stock photo', () => void handleStockBgForSlide(key, label), {
                              sub: 'Searches your best stock provider (Pexels/Unsplash if keyed, else free Openverse), prefers portrait. Tap again for a new one.',
                            })}
                            {openaiKey && menuItem(
                              editing ? 'Generating…' : '✨ Generate with AI',
                              () => void handleGenerateBgForSlide(key, label),
                              {
                                sub: 'gpt-image-1 · pay-per-image · a unique background from a text prompt.',
                                disabled: editing,
                              },
                            )}
                            {set && bg?.type === 'media' && openaiKey && menuItem(
                              editing ? 'AI-editing…' : 'AI-edit current image',
                              () => void handleAiEditBg(key, label),
                              {
                                sub: 'gpt-image-1 · pay-per-image · drops Iro vibe into the current photo.',
                                disabled: editing,
                              },
                            )}
                            {set && bg?.type === 'media' && !openaiKey && menuItem(
                              'AI-edit (needs OpenAI key)',
                              () => ui.notify('Add an OpenAI API key under Settings to enable AI-edit.', { type: 'info' }),
                              { sub: 'Pay-per-image. Optional.', disabled: false },
                            )}
                            {set && menuItem('Apply to all slides', () => handleApplyBgToAll(key), {
                              sub: 'Use this background behind every slide (one unified look).',
                            })}
                            {set && menuItem('Clear (use mascot default)', () => handleClearBgForSlide(key), {
                              danger: true,
                            })}
                          </div>
                        </>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </Group>

          <section className="px-5 md:px-10 py-6 md:py-7 border-b border-white/[0.04]">
            {sectionLabel(
              'Caption',
              <span className="ml-auto text-[10px] font-bold uppercase tracking-[0.14em] tabular-nums">
                <span className={caption.length > 2200 ? 'text-red-400' : 'text-gray-600'}>{caption.length}</span>
                <span className="text-gray-700"> / 2200</span>
              </span>,
            )}
            <textarea
              ref={captionRef}
              value={caption}
              onChange={(e) => setCaption(e.target.value)}
              spellCheck={true}
              rows={3}
              className="w-full bg-[#070b18] border border-white/[0.08] rounded-xl p-3 md:p-4
                         text-sm leading-relaxed text-gray-200
                         placeholder:text-gray-700
                         focus:border-[#00E5FF]/50 focus:outline-none
                         focus:shadow-[0_0_0_4px_rgba(0,229,255,0.08)]
                         resize-y custom-scrollbar transition-all duration-200"
              placeholder="Hook in the first line. Hashtags at the end. (Saved with the post when you tap Save to history.)"
            />
            {(() => {
              const len = caption.length;
              const firstLine = caption.split('\n')[0] || '';
              const over = len > 2200;
              const hookLong = firstLine.trim().length > 100;
              return (
                <div className="mt-1.5 flex items-center justify-between text-[10px] gap-3">
                  <span className={hookLong ? 'text-amber-400' : 'text-gray-600'}>
                    {hookLong ? '⚠ First line is long — TikTok may cut your hook off' : 'First line is your on-screen hook'}
                  </span>
                  <span className={'tabular-nums shrink-0 ' + (over ? 'text-red-400 font-bold' : len > 2000 ? 'text-amber-400' : 'text-gray-600')}>
                    {len}/2200
                  </span>
                </div>
              );
            })()}
            {/* In-feed fold preview — what shows before TikTok's "…more". */}
            {caption.trim() && (() => {
              const f = captionFold(caption);
              return (
                <div className="mt-2 rounded-lg border border-white/[0.07] bg-white/[0.02] px-2.5 py-1.5">
                  <div className="text-[9px] font-bold uppercase tracking-[0.14em] text-gray-600 mb-0.5">In-feed preview</div>
                  <div className="text-[12px] text-gray-300 leading-snug">
                    {f.visible}
                    {f.folded && <span className="text-gray-500"> …more</span>}
                  </div>
                </div>
              );
            })()}
            <input
              type="text"
              value={audioNote}
              onChange={(e) => setAudioNote(e.target.value)}
              placeholder="🎵 Trending sound to add at post time (saved with the draft + post pack)"
              className="mt-2 w-full bg-[#070b18] border border-white/[0.08] rounded-lg px-3 py-2 text-[12px] text-gray-200 placeholder:text-gray-600 focus:border-[#00E5FF]/40 focus:outline-none"
            />
            {/* Live hook-strength meter — scores the first line against the
               patterns that stop the scroll and surfaces the single most
               impactful fix. Deterministic, instant, no API. */}
            {caption.trim() && (() => {
              const hs = scoreHook(caption.split('\n')[0] || '');
              const color = HOOK_TIER_COLOR[hs.tier];
              return (
                <div className="mt-2 flex items-center gap-2.5">
                  <span
                    className="shrink-0 px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-[0.1em]"
                    style={{ color, backgroundColor: color + '1f', border: `1px solid ${color}40` }}
                    title={`Hook strength ${hs.score}/100`}
                  >
                    {HOOK_TIER_TEXT[hs.tier]} · {hs.score}
                  </span>
                  <div className="h-1 flex-1 rounded-full bg-white/[0.06] overflow-hidden">
                    <div className="h-full rounded-full transition-all duration-300" style={{ width: `${hs.score}%`, backgroundColor: color }} />
                  </div>
                  {hs.tips[0] && (
                    <span className="shrink-0 max-w-[55%] truncate text-[10px] text-gray-500" title={hs.tips.join('  •  ')}>
                      Tip: {hs.tips[0]}
                    </span>
                  )}
                  <button
                    type="button"
                    onClick={() => setHookIdeas(sampleFormulas(6))}
                    title="Free proven hook templates (no API needed)"
                    className="shrink-0 text-[10px] font-bold uppercase tracking-[0.1em] text-gray-400 hover:text-[#00E5FF]"
                  >
                    💡 Ideas
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleHookVariations()}
                    disabled={hookVarsBusy}
                    title="AI: generate alternative hooks to A/B test"
                    className="shrink-0 text-[10px] font-bold uppercase tracking-[0.1em] text-[#A78BFA] hover:text-[#C4B5FD] disabled:opacity-50"
                  >
                    {hookVarsBusy ? '✨ …' : '✨ Variations'}
                  </button>
                </div>
              );
            })()}
            {/* Free hook-formula templates (no API). Tap to drop into line 1. */}
            {hookIdeas && hookIdeas.length > 0 && (
              <div className="mt-2 flex flex-col gap-1.5 p-2.5 rounded-lg border border-white/[0.10] bg-white/[0.02]">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-bold uppercase tracking-[0.12em] text-gray-400">Proven hook templates · fill the {'{blanks}'}</span>
                  <span className="flex items-center gap-2">
                    <button type="button" onClick={() => setHookIdeas(sampleFormulas(6))} className="text-[10px] text-gray-500 hover:text-[#00E5FF]" title="Shuffle">⟳ More</button>
                    <button type="button" onClick={() => setHookIdeas(null)} className="text-[10px] text-gray-500 hover:text-gray-300" aria-label="Dismiss hook ideas">✕</button>
                  </span>
                </div>
                {hookIdeas.map((f, i) => (
                  <button
                    key={i}
                    type="button"
                    onClick={() => void applyHookFormula(f)}
                    className="text-left text-[12px] text-gray-200 rounded-md px-2 py-1.5 bg-white/[0.03] hover:bg-white/[0.07] border border-white/[0.06] leading-snug"
                  >
                    {f}
                  </button>
                ))}
              </div>
            )}
            {/* AI hook variations — tap one to swap it into the first line. */}
            {hookVars && hookVars.length > 0 && (
              <div className="mt-2 flex flex-col gap-1.5 p-2.5 rounded-lg border border-[#A78BFA]/25 bg-[#A78BFA]/[0.06]">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-bold uppercase tracking-[0.12em] text-[#C4B5FD]">Tap a hook to use it</span>
                  <button type="button" onClick={() => setHookVars(null)} className="text-[10px] text-gray-500 hover:text-gray-300" aria-label="Dismiss hook variations">✕</button>
                </div>
                {hookVars.map((h, i) => {
                  const vs = scoreHook(h);
                  return (
                    <button
                      key={i}
                      type="button"
                      onClick={() => void applyHookVariation(h)}
                      className="flex items-center gap-2 text-left text-[12px] text-gray-200 rounded-md px-2 py-1.5 bg-white/[0.03] hover:bg-white/[0.07] border border-white/[0.06]"
                    >
                      <span className="shrink-0 w-7 text-center text-[10px] font-bold tabular-nums" style={{ color: HOOK_TIER_COLOR[vs.tier] }}>{vs.score}</span>
                      <span className="leading-snug">{h}</span>
                    </button>
                  );
                })}
              </div>
            )}
            {/* Hashtag-mix linter — grades count + broad/niche balance, the
               strategy "Suggest hashtags" can't see. Only shown once the
               caption has any tags. */}
            {caption.trim() && (() => {
              const hl = lintHashtags(caption);
              if (hl.count === 0) return null;
              const color = HASHTAG_TIER_COLOR[hl.tier];
              return (
                <div className="mt-1.5 flex items-center gap-2.5">
                  <span
                    className="shrink-0 px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-[0.1em]"
                    style={{ color, backgroundColor: color + '1f', border: `1px solid ${color}40` }}
                    title={`${hl.nicheCount} niche · ${hl.genericCount} broad`}
                  >
                    {HASHTAG_TIER_TEXT[hl.tier]} · {hl.count}
                  </span>
                  {hl.tips[0] && (
                    <span className="shrink-0 max-w-[70%] truncate text-[10px] text-gray-500" title={hl.tips.join('  •  ')}>
                      Tip: {hl.tips[0]}
                    </span>
                  )}
                </div>
              );
            })()}
            <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1">
              <button
                type="button"
                onClick={async () => {
                  if (caption.trim() && !(await ui.confirm({ message: `Replace the caption with the ${PRESETS[preset].label} template?`, confirmLabel: 'Replace' }))) return;
                  setCaption(PRESETS[preset].defaultCaption);
                }}
                className="text-[11px] font-bold uppercase tracking-[0.14em] text-gray-500 hover:text-[#00E5FF]"
              >
                Generate from {PRESETS[preset].label}
              </button>
              <button
                type="button"
                disabled={!caption}
                onClick={() => {
                  if (!caption) return;
                  navigator.clipboard?.writeText(caption).catch(() => {});
                }}
                className="text-[11px] font-bold uppercase tracking-[0.14em] text-gray-500 hover:text-[#00E5FF] disabled:opacity-40 disabled:cursor-not-allowed"
              >
                Copy caption
              </button>
              <button
                type="button"
                disabled={!caption.trim()}
                onClick={() => void handleTidyCaption()}
                title="Remove duplicate hashtags + stray blank lines/spaces"
                className="text-[11px] font-bold uppercase tracking-[0.14em] text-gray-500 hover:text-[#00E5FF] disabled:opacity-40 disabled:cursor-not-allowed"
              >
                ✦ Tidy
              </button>
              <button
                type="button"
                onClick={handleSuggestHashtags}
                className="text-[11px] font-bold uppercase tracking-[0.14em] text-gray-500 hover:text-[#00E5FF]"
              >
                ＃ Suggest hashtags
              </button>
              <button
                type="button"
                onClick={() => void handleHashtagsToComment()}
                title="Move the trailing hashtags out of the caption and copy them to paste as your first comment (cleaner caption = better reach)"
                className="text-[11px] font-bold uppercase tracking-[0.14em] text-gray-500 hover:text-[#00E5FF]"
              >
                ↘ # to 1st comment
              </button>
              <button
                type="button"
                onClick={() => void handleAiHashtags()}
                disabled={aiTagsBusy}
                className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#A78BFA] hover:text-[#C4B5FD] disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {aiTagsBusy ? '✨ …' : '✨ AI hashtags'}
              </button>
              <button
                type="button"
                onClick={handleAiCaption}
                disabled={captionAiBusy}
                className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#A78BFA] hover:text-[#C4B5FD] disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {captionAiBusy ? '✨ Writing…' : '✨ AI caption'}
              </button>
              <select
                value={captionTone}
                onChange={(e) => setCaptionTone(e.target.value)}
                aria-label="AI caption tone"
                title="Tone for AI caption"
                className="bg-[#070b18] border border-white/[0.10] rounded-md px-1.5 py-1 text-[11px] text-gray-300 focus:outline-none focus:border-[#A78BFA]/50"
              >
                {['Auto', 'Funny', 'Educational', 'Aesthetic', 'Hype', 'Relatable'].map((t) => (
                  <option key={t} value={t}>{t}</option>
                ))}
              </select>
              <button
                type="button"
                onClick={() => void handlePunchUpCaption()}
                disabled={punchBusy}
                className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#A78BFA] hover:text-[#C4B5FD] disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {punchBusy ? '✨ …' : '✨ Punch up'}
              </button>
              <EmojiPicker onPick={insertEmoji} />
              <span className="flex items-center gap-1">
                <select
                  value={translateLang}
                  onChange={(e) => setTranslateLang(e.target.value)}
                  aria-label="Translation language"
                  className="bg-[#070b18] border border-white/[0.10] rounded-md px-1.5 py-1 text-[11px] text-gray-300 focus:outline-none focus:border-[#A78BFA]/50"
                >
                  {['Spanish', 'Portuguese', 'French', 'German', 'Italian', 'Hindi', 'Arabic', 'Japanese', 'Indonesian', 'English'].map((l) => (
                    <option key={l} value={l}>{l}</option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={handleTranslateCaption}
                  disabled={translateBusy}
                  className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#A78BFA] hover:text-[#C4B5FD] disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {translateBusy ? '🌐 …' : '🌐 Translate'}
                </button>
                <button
                  type="button"
                  onClick={() => void handleTranslateDeck()}
                  disabled={translateBusy}
                  title="Translate the whole deck (slides + caption) to repost for a different-language audience"
                  className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#A78BFA] hover:text-[#C4B5FD] disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  + deck
                </button>
              </span>
            </div>

            {/* Saved hashtag sets — reusable niche blocks. */}
            <div className="mt-2.5 flex items-center gap-1.5 flex-wrap">
              <span className="text-[10px] uppercase tracking-[0.12em] text-gray-600 mr-0.5">Tag sets</span>
              {hashtagSets.map((s) => (
                <span key={s.id} className="inline-flex items-center rounded-md border border-white/[0.10] bg-white/[0.03] overflow-hidden">
                  <button
                    type="button"
                    onClick={() => handleInsertHashtagSet(s)}
                    title={formatTags(s.tags)}
                    className="px-2 py-1 text-[11px] font-semibold text-gray-300 hover:text-[#00E5FF]"
                  >
                    {s.name}
                  </button>
                  <button
                    type="button"
                    onClick={() => setHashtagSets(deleteSet(s.id))}
                    aria-label={`Delete ${s.name}`}
                    className="px-1.5 py-1 text-[11px] text-gray-600 hover:text-red-400 border-l border-white/[0.08]"
                  >
                    ✕
                  </button>
                </span>
              ))}
              <button
                type="button"
                onClick={handleSaveHashtagSet}
                className="px-2 py-1 rounded-md text-[11px] font-bold text-gray-500 hover:text-[#00E5FF] border border-dashed border-white/[0.14]"
              >
                + Save tags
              </button>
            </div>
          </section>

          <Group open={!!openGroups.more} onToggle={() => toggleGroup('more')} title="Post options" accent="#FFC857" hint="native overlay · swipe cue · handle">

            {/* Native-overlay toggle. When on, the hook + cta slides
               export with bg + mascot only — the user types the actual
               hook/CTA copy in TikTok's editor after upload. Per the
               article, native text overlays get better algorithm
               treatment than baked-in PNG text on the highest-stakes
               slides. Middle slides keep their baked text. */}
            <label className="flex items-start gap-3 mb-4 p-3 rounded-xl border border-white/[0.06] bg-white/[0.02] cursor-pointer hover:border-white/[0.12] transition-colors">
              <input
                type="checkbox"
                checked={nativeTextOverlay}
                onChange={(e) => setNativeTextOverlay(e.target.checked)}
                className="mt-0.5 w-4 h-4 accent-[#00E5FF] cursor-pointer"
              />
              <span className="flex-1">
                <span className="block text-[12px] font-bold text-gray-200">
                  Native TikTok text overlay
                </span>
                <span className="block text-[10px] text-gray-500 mt-0.5 leading-relaxed">
                  Strip hook + CTA text from the render so you can type them natively in TikTok's editor.
                  Algorithm reads native text better than baked-in image text.
                </span>
              </span>
            </label>

            <label className="flex items-start gap-3 mb-4 p-3 rounded-xl border border-white/[0.06] bg-white/[0.02] cursor-pointer hover:border-white/[0.12] transition-colors">
              <input
                type="checkbox"
                checked={swipeHint}
                onChange={(e) => { setSwipeHint(e.target.checked); setTimeout(() => void handleRender({ switchView: false }), 40); }}
                className="mt-0.5 w-4 h-4 accent-[#00E5FF] cursor-pointer"
              />
              <span className="flex-1">
                <span className="block text-[12px] font-bold text-gray-200">"Swipe →" cue</span>
                <span className="block text-[10px] text-gray-500 mt-0.5 leading-relaxed">
                  Adds a small "swipe →" pill to every slide except the last — nudges viewers to keep swiping, which lifts completion rate.
                </span>
              </span>
            </label>

            {/* Creator handle stamped under each slide. Empty = no handle
               (the old "@tryiro" default is gone). A per-format toggle
               controls which styles actually stamp it. */}
            <div className="flex flex-col gap-2 p-3 rounded-xl border border-white/[0.06] bg-white/[0.02]">
              <label className="flex flex-col gap-1.5">
                <span className="text-[12px] font-bold text-gray-200">Creator handle</span>
                <input
                  type="text"
                  value={attribution}
                  onChange={(e) => setAttribution(e.target.value)}
                  placeholder="@yourhandle (leave blank for none)"
                  className="w-full rounded-lg border border-white/[0.10] bg-[#070b18] px-3 py-2 text-[13px] text-gray-200
                             placeholder:text-gray-600 focus:border-[#00E5FF]/40 focus:outline-none"
                />
              </label>
              <label className="flex items-center gap-2.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={attrOnThisPreset}
                  onChange={(e) => setAttrPresets((prev) => ({ ...prev, [preset]: e.target.checked }))}
                  className="w-4 h-4 accent-[#00E5FF] cursor-pointer"
                />
                <span className="text-[11px] text-gray-300 leading-snug">
                  Show on <strong className="text-gray-100">{PRESETS[preset]?.label || preset}</strong> slides
                </span>
              </label>
              <span className="text-[10px] text-gray-500 leading-relaxed">
                The handle only stamps on the formats you tick here — on by default for Prompt Pack, Aspirational &amp; Product Demo.
              </span>
            </div>
          </Group>

          <Group open={!!openGroups.drafts} onToggle={() => toggleGroup('drafts')} title="Drafts" accent="#34D399" hint={(() => {
            if (!drafts.length) return 'save projects';
            const startToday = new Date(); startToday.setHours(0, 0, 0, 0);
            const overdue = drafts.filter((d) => !d.posted && d.scheduledFor && d.scheduledFor < startToday.getTime()).length;
            const sched = scheduledCount(drafts);
            return `${drafts.length} saved${sched ? ` · ${sched} scheduled` : ''}${overdue ? ` · ${overdue} overdue` : ''}`;
          })()}>
            <p className="text-xs text-gray-500 leading-relaxed mb-3">
              Keep multiple posts in progress. Saves the JSON, caption, format, backgrounds &amp; handle settings — load any one back instantly.
            </p>
            {/* Batch generate: one AI-filled draft per topic line. */}
            <div className="mb-3 p-3 rounded-xl border border-[#A78BFA]/20 bg-[#A78BFA]/[0.06]">
              <div className="flex items-center justify-between mb-1.5">
                <span className="text-[11px] font-bold text-[#C4B5FD]">✨ Batch a week of content</span>
                <button
                  type="button"
                  onClick={() => void handleGenerateIdeas()}
                  disabled={ideasBusy}
                  className="text-[10px] font-bold uppercase tracking-[0.1em] text-[#C4B5FD] hover:text-white disabled:opacity-50"
                >
                  {ideasBusy ? '💡 …' : '💡 Ideas'}
                </button>
              </div>
              <textarea
                value={batchTopics}
                onChange={(e) => setBatchTopics(e.target.value)}
                rows={4}
                placeholder={`One topic per line — each becomes a ${PRESETS[preset].label} draft:\nAI tools for students\n5 ChatGPT prompts for writers\nmyths about learning to code`}
                className="w-full bg-[#070b18] border border-white/[0.10] rounded-lg px-3 py-2 text-[12px] leading-relaxed text-gray-200 placeholder:text-gray-600 focus:border-[#A78BFA]/50 focus:outline-none resize-y"
              />
              <label className="flex items-center gap-2 mt-2 cursor-pointer">
                <input type="checkbox" checked={batchSmart} onChange={(e) => setBatchSmart(e.target.checked)} className="w-4 h-4 accent-[#A78BFA] cursor-pointer" />
                <span className="text-[11px] text-gray-300 leading-snug">Auto-pick a format &amp; write a caption for each <span className="text-gray-500">(varied posts; slower)</span></span>
              </label>
              <button
                type="button"
                onClick={() => void handleBatchGenerate()}
                disabled={!!batchBusy || !batchTopics.trim()}
                className="w-full mt-2 py-2.5 rounded-lg text-[11px] font-bold uppercase tracking-[0.12em]
                           bg-gradient-to-r from-[#A78BFA] to-[#7C5CFC] text-white
                           disabled:opacity-50 disabled:cursor-not-allowed hover:brightness-110 transition-all"
              >
                {batchBusy || `Generate ${batchTopics.split('\n').map((s) => s.trim()).filter(Boolean).length || ''} drafts`.trim()}
              </button>
            </div>
            {activeDraftName && (
              <button
                type="button"
                onClick={handleUpdateDraft}
                className="w-full py-3 mb-2 rounded-xl text-[12px] font-bold uppercase tracking-[0.12em]
                           bg-[#34D399]/20 text-[#34D399] hover:bg-[#34D399]/30 transition-all"
              >
                💾 Update “{activeDraftName}”
              </button>
            )}
            <div className="flex gap-2 mb-3">
              <button
                type="button"
                onClick={handleSaveDraft}
                className="flex-1 py-3 rounded-xl text-[12px] font-bold uppercase tracking-[0.12em]
                           border border-[#34D399]/30 bg-[#34D399]/10 text-[#34D399]
                           hover:bg-[#34D399]/20 transition-all"
              >
                {activeDraftName ? '+ Save as new draft' : '+ Save current as draft'}
              </button>
              <button
                type="button"
                onClick={() => void handleDuplicateCurrentPost()}
                title="Save a copy of this post — JSON, backgrounds & snipped photos — as a new draft you can tweak"
                className="shrink-0 px-3 py-3 rounded-xl text-[12px] font-bold uppercase tracking-[0.12em]
                           border border-[#34D399]/30 bg-[#34D399]/10 text-[#34D399]
                           hover:bg-[#34D399]/20 transition-all"
              >
                ⧉ Copy
              </button>
            </div>
            <div className="flex gap-2 mb-3">
              <button
                type="button"
                onClick={() => void handleSharePost()}
                className="flex-1 py-2 rounded-lg text-[11px] font-bold uppercase tracking-[0.1em] border border-white/[0.10] bg-white/[0.03] text-gray-300 hover:text-[#00E5FF] hover:border-[#00E5FF]/30 transition-all"
              >
                ↗ Share post
              </button>
              <button
                type="button"
                onClick={() => void handleImportPost()}
                className="flex-1 py-2 rounded-lg text-[11px] font-bold uppercase tracking-[0.1em] border border-white/[0.10] bg-white/[0.03] text-gray-300 hover:text-[#00E5FF] hover:border-[#00E5FF]/30 transition-all"
              >
                ↙ Import code
              </button>
            </div>
            {drafts.some((d) => d.posted) && (
              <button
                type="button"
                onClick={async () => { if (await ui.confirm({ message: `Clear ${drafts.filter((d) => d.posted).length} posted draft(s)?`, confirmLabel: 'Clear' })) setDrafts(await clearPostedDrafts()); }}
                className="w-full mb-2 py-1.5 rounded-lg text-[10px] font-bold uppercase tracking-[0.12em] text-gray-500 hover:text-red-400 border border-white/[0.08]"
              >
                Clear {drafts.filter((d) => d.posted).length} posted
              </button>
            )}
            {drafts.some((d) => !d.posted && !d.scheduledFor) && (
              <div className="mb-2 flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={async () => {
                    const { planAroundExisting } = await import('./schedulePlan');
                    const unsched = drafts.filter((d) => !d.posted && !d.scheduledFor);
                    // Don't double-book days that already hold a scheduled draft.
                    const taken = drafts.filter((d) => d.scheduledFor).map((d) => new Date(d.scheduledFor!));
                    const dates = planAroundExisting(unsched.length, taken, new Date(), scheduleHour);
                    for (let i = 0; i < unsched.length; i++) await setDraftSchedule(unsched[i].id, dates[i].getTime());
                    setDrafts(await listDrafts());
                    const hr = new Date(dates[0]).toLocaleTimeString([], { hour: 'numeric' });
                    ui.notify(`Scheduled ${unsched.length} draft${unsched.length === 1 ? '' : 's'} on the next free day${unsched.length === 1 ? '' : 's'} at ${hr}. Export to calendar below.`, { type: 'success' });
                  }}
                  className="flex-1 py-1.5 rounded-lg text-[10px] font-bold uppercase tracking-[0.12em] text-gray-400 hover:text-[#34D399] border border-white/[0.08] hover:border-[#34D399]/30"
                  title="Auto-assign each unscheduled draft to the next free day at the chosen hour"
                >
                  🗓 Spread {drafts.filter((d) => !d.posted && !d.scheduledFor).length} across the week
                </button>
                <select
                  value={scheduleHour}
                  onChange={(e) => setScheduleHour(Number(e.target.value))}
                  aria-label="Posting time"
                  title="Posting time for the spread"
                  className="shrink-0 bg-[#070b18] border border-white/[0.10] rounded-md px-1.5 py-1 text-[10px] text-gray-300 focus:outline-none focus:border-[#34D399]/40"
                >
                  {[6, 9, 12, 15, 18, 21].map((h) => (
                    <option key={h} value={h}>{h % 12 === 0 ? 12 : h % 12}{h < 12 ? 'am' : 'pm'}</option>
                  ))}
                </select>
              </div>
            )}
            {scheduledCount(drafts) > 0 && (
              <button
                type="button"
                onClick={() => {
                  const ics = buildIcs(drafts);
                  if (!ics) { ui.notify('Schedule a draft first, then export the plan.', { type: 'info' }); return; }
                  downloadBlob(new Blob([ics], { type: 'text/calendar' }), `iro-posting-plan-${timestampSlug()}.ics`);
                  ui.notify(`Exported ${scheduledCount(drafts)} scheduled post${scheduledCount(drafts) === 1 ? '' : 's'} to your calendar.`, { type: 'success' });
                }}
                className="w-full mb-2 py-1.5 rounded-lg text-[10px] font-bold uppercase tracking-[0.12em] text-gray-400 hover:text-[#34D399] border border-white/[0.08] hover:border-[#34D399]/30"
                title="Download your scheduled posts as a calendar (.ics) file for Google / Apple / Outlook Calendar"
              >
                📅 Add plan to calendar (.ics)
              </button>
            )}
            {drafts.length > 5 && (
              <input
                type="search"
                value={draftQuery}
                onChange={(e) => setDraftQuery(e.target.value)}
                placeholder={`Filter ${drafts.length} drafts by name…`}
                className="w-full mb-2 bg-[#070b18] border border-white/[0.08] rounded-lg px-3 py-1.5 text-[11px] text-gray-200 placeholder:text-gray-600 focus:border-[#00E5FF]/40 focus:outline-none"
              />
            )}
            {drafts.length === 0 ? (
              <div className="text-[11px] text-gray-600 text-center py-2">No drafts yet.</div>
            ) : (() => {
              const q = draftQuery.trim().toLowerCase();
              const shown = q ? drafts.filter((d) => d.name.toLowerCase().includes(q)) : drafts;
              if (shown.length === 0) return <div className="text-[11px] text-gray-600 text-center py-2">No drafts match “{draftQuery}”.</div>;
              return (
              <div className="flex flex-col gap-1.5">
                {shown.map((d) => {
                  const isoDate = d.scheduledFor ? new Date(d.scheduledFor).toISOString().slice(0, 10) : '';
                  return (
                  <div key={d.id} className={'flex items-center gap-2 p-2.5 rounded-lg border bg-white/[0.02] ' + (d.posted ? 'border-white/[0.05] opacity-55' : d.scheduledFor ? 'border-[#34D399]/30' : 'border-white/[0.08]')}>
                    <button
                      type="button"
                      onClick={() => void setDraftPosted(d.id, !d.posted).then(setDrafts)}
                      title={d.posted ? 'Mark not posted' : 'Mark as posted'}
                      aria-label={d.posted ? `Mark ${d.name} not posted` : `Mark ${d.name} posted`}
                      className={'shrink-0 w-6 h-6 rounded-md border flex items-center justify-center text-[12px] transition-colors ' + (d.posted ? 'border-[#34D399] bg-[#34D399]/20 text-[#34D399]' : 'border-white/15 text-transparent hover:text-gray-500')}
                    >
                      ✓
                    </button>
                    {d.thumb && (
                      <img src={d.thumb} alt="" className="shrink-0 w-6 h-[42px] rounded object-cover border border-white/10" loading="lazy" />
                    )}
                    <button
                      type="button"
                      onClick={() => void handleLoadDraft(d)}
                      className="flex-1 text-left min-w-0"
                      title={`Load "${d.name}"`}
                    >
                      <div className="flex items-center gap-1.5 min-w-0">
                        <div className={'text-[12px] font-bold truncate ' + (d.posted ? 'text-gray-400 line-through' : 'text-gray-200')}>{d.name}</div>
                        {(() => { const m = PRESETS[d.state?.preset as PresetKey]; return m ? (
                          <span className="shrink-0 text-[8px] font-bold uppercase tracking-[0.1em] px-1 py-0.5 rounded" style={{ color: m.accent, backgroundColor: m.accent + '22' }}>{m.label}</span>
                        ) : null; })()}
                      </div>
                      <div className="text-[10px] text-gray-500">
                        {d.scheduledFor ? (() => {
                          const todayEnd = new Date(); todayEnd.setHours(23, 59, 59, 999);
                          const startToday = new Date(); startToday.setHours(0, 0, 0, 0);
                          const due = !d.posted && d.scheduledFor <= todayEnd.getTime();
                          const overdue = !d.posted && d.scheduledFor < startToday.getTime();
                          const dateStr = new Date(d.scheduledFor).toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' });
                          return (
                            <span className={due ? 'text-amber-400 font-bold' : 'text-[#34D399]'}>
                              📅 {dateStr}{overdue ? ' · overdue' : due ? ' · due today' : ''}
                            </span>
                          );
                        })() : (
                          <>{new Date(d.savedAt).toLocaleDateString()} · {new Date(d.savedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</>
                        )}
                      </div>
                    </button>
                    <input
                      type="date"
                      value={isoDate}
                      onChange={(e) => {
                        const v = e.target.value;
                        // Schedule at the creator's chosen posting hour (same
                        // pref the "spread across the week" planner uses).
                        const ts = v ? new Date(v + `T${String(scheduleHour).padStart(2, '0')}:00:00`).getTime() : null;
                        void setDraftSchedule(d.id, ts).then(setDrafts);
                      }}
                      title="Schedule a post date"
                      aria-label={`Schedule date for ${d.name}`}
                      className="shrink-0 w-[34px] hover:w-auto bg-transparent text-[10px] text-gray-500 cursor-pointer focus:w-auto focus:text-gray-200 [color-scheme:dark]"
                    />
                    <button
                      type="button"
                      onClick={() => void handleRenameDraft(d)}
                      className="shrink-0 w-7 h-7 rounded-md flex items-center justify-center text-gray-500 hover:text-[#00E5FF] hover:bg-[#00E5FF]/10"
                      title="Rename draft"
                      aria-label={`Rename ${d.name}`}
                    >
                      ✎
                    </button>
                    <button
                      type="button"
                      onClick={() => void duplicateDraft(d.id).then((next) => { setDrafts(next); ui.notify(`Duplicated “${d.name}”.`, { type: 'success' }); })}
                      className="shrink-0 w-7 h-7 rounded-md flex items-center justify-center text-gray-500 hover:text-[#00E5FF] hover:bg-[#00E5FF]/10"
                      title="Duplicate draft"
                      aria-label={`Duplicate ${d.name}`}
                    >
                      ⧉
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleDeleteDraft(d)}
                      className="shrink-0 w-7 h-7 rounded-md flex items-center justify-center text-gray-500 hover:text-red-400 hover:bg-red-400/10"
                      title="Delete draft"
                      aria-label="Delete draft"
                    >
                      ✕
                    </button>
                  </div>
                  );
                })}
              </div>
              );
            })()}
          </Group>

          <Group open={!!openGroups.tiktok} onToggle={() => toggleGroup('tiktok')} title="Publish to TikTok" accent="#ff0050" hint={ttToken ? 'connected' : 'send to inbox'}>
            {/* Pre-publish quality checklist */}
            <div className="mb-4 p-3 rounded-xl border border-white/[0.08] bg-white/[0.02]">
              {/* Composite readiness verdict — one number + the next fix. */}
              <div className="mb-3">
                <div className="flex items-center gap-2.5 mb-1.5">
                  <span
                    className="shrink-0 px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-[0.1em]"
                    style={{ color: READINESS_COLOR[readiness.tier], backgroundColor: READINESS_COLOR[readiness.tier] + '1f', border: `1px solid ${READINESS_COLOR[readiness.tier]}40` }}
                  >
                    {READINESS_TEXT[readiness.tier]} · {readiness.score}
                  </span>
                  <div className="h-1 flex-1 rounded-full bg-white/[0.06] overflow-hidden">
                    <div className="h-full rounded-full transition-all duration-300" style={{ width: `${readiness.score}%`, backgroundColor: READINESS_COLOR[readiness.tier] }} />
                  </div>
                </div>
                {readiness.topFix && (
                  <div className="text-[11px] text-gray-400 leading-snug">Next: {readiness.topFix}</div>
                )}
              </div>
              <div className="text-[10px] font-bold uppercase tracking-[0.16em] text-gray-400 mb-2">
                Pre-publish check · {prePublishChecks.filter((c) => c.ok).length}/{prePublishChecks.length}
              </div>
              <div className="flex flex-col gap-1.5">
                {prePublishChecks.map((c) => (
                  <div key={c.label} className="flex items-center gap-2 text-[12px]">
                    <span className={c.ok ? 'text-emerald-400' : 'text-amber-400'}>{c.ok ? '✓' : '○'}</span>
                    <span className={c.ok ? 'text-gray-300' : 'text-gray-500'}>{c.label}</span>
                  </div>
                ))}
              </div>
              {deckBalance && !deckBalance.balanced && deckBalance.tip && (
                <div className="mt-2 flex items-start gap-2 text-[11px] text-amber-300/90 leading-snug">
                  <span className="shrink-0">⚠</span>
                  <span>{deckBalance.tip}</span>
                </div>
              )}
              {deckLength && deckLength.tip && (
                <div className="mt-2 flex items-start gap-2 text-[11px] text-amber-300/90 leading-snug">
                  <span className="shrink-0">↕</span>
                  <span>{deckLength.tip}</span>
                </div>
              )}
              <div className="mt-2.5 flex gap-2">
                <button
                  type="button"
                  onClick={() => void handleCopyScript()}
                  className="flex-1 py-2 rounded-lg text-[11px] font-bold uppercase tracking-[0.1em] border border-white/[0.10] bg-white/[0.03] text-gray-300 hover:text-[#00E5FF] hover:border-[#00E5FF]/30 transition-all"
                >
                  📝 Copy script
                </button>
                <button
                  type="button"
                  onClick={() => void handleCopyPostPack()}
                  title="Copy the full posting plan (caption, first-comment hashtags, sound, checklist) to paste anywhere"
                  className="flex-1 py-2 rounded-lg text-[11px] font-bold uppercase tracking-[0.1em] border border-white/[0.10] bg-white/[0.03] text-gray-300 hover:text-[#34D399] hover:border-[#34D399]/30 transition-all"
                >
                  📋 Copy post pack
                </button>
              </div>
            </div>
            <p className="text-xs text-gray-500 leading-relaxed mb-3">
              Push the current slideshow straight to your TikTok <strong className="text-gray-300">inbox</strong> as a photo draft — then open the app to finish posting. Uses your caption below.
            </p>
            <div className="flex flex-col gap-2">
              <button
                type="button"
                onClick={sendToTikTok}
                disabled={ttStatus.kind === 'sending' || ttStatus.kind === 'connecting'}
                className="w-full py-3 rounded-xl text-[12px] font-bold uppercase tracking-[0.12em]
                           bg-gradient-to-r from-[#ff0050] to-[#ff4d7d] text-white
                           disabled:opacity-60 disabled:cursor-not-allowed hover:brightness-110 transition-all"
              >
                {ttStatus.kind === 'sending' ? (ttStatus.msg || 'Sending…')
                  : ttStatus.kind === 'connecting' ? 'Connecting…'
                  : ttToken ? 'Send to TikTok inbox' : 'Connect TikTok & send'}
              </button>
              <button
                type="button"
                onClick={handlePhoneHandoff}
                disabled={!!phoneBusy}
                className="w-full py-3 rounded-xl text-[12px] font-bold uppercase tracking-[0.12em]
                           border border-white/[0.12] bg-white/[0.03] text-gray-200
                           disabled:opacity-60 disabled:cursor-not-allowed hover:border-[#00E5FF]/40 hover:text-[#00E5FF] transition-all"
              >
                {phoneBusy || '📲 Send to phone (QR)'}
              </button>
              <button
                type="button"
                onClick={handleExportVideo}
                disabled={!!videoBusy}
                className="w-full py-3 rounded-xl text-[12px] font-bold uppercase tracking-[0.12em]
                           border border-white/[0.12] bg-white/[0.03] text-gray-200
                           disabled:opacity-60 disabled:cursor-not-allowed hover:border-[#A78BFA]/50 hover:text-[#A78BFA] transition-all"
              >
                {videoBusy || '🎬 Export as video'}
              </button>
              <div className="flex items-center gap-1 -mt-1">
                <span className="text-[10px] uppercase tracking-[0.12em] text-gray-600 mr-1">Pace</span>
                {([['Fast', 1.5], ['Normal', 2.5], ['Slow', 4]] as const).map(([label, secs]) => (
                  <button
                    key={label}
                    type="button"
                    onClick={() => setVideoPace(secs)}
                    className={
                      'flex-1 py-1.5 rounded-md text-[10px] font-bold uppercase tracking-[0.1em] transition-colors ' +
                      (videoPace === secs ? 'bg-[#A78BFA]/20 text-[#C4B5FD]' : 'text-gray-500 hover:text-gray-300 bg-white/[0.02]')
                    }
                  >
                    {label}
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={handleExportPdf}
                disabled={!!pdfBusy}
                className="w-full py-3 rounded-xl text-[12px] font-bold uppercase tracking-[0.12em]
                           border border-white/[0.12] bg-white/[0.03] text-gray-200
                           disabled:opacity-60 disabled:cursor-not-allowed hover:border-[#FFC857]/50 hover:text-[#FFC857] transition-all"
              >
                {pdfBusy || '📄 Export PDF (IG / LinkedIn)'}
              </button>
              <button
                type="button"
                onClick={handleDownloadImages}
                disabled={!!imagesBusy}
                className="w-full py-3 rounded-xl text-[12px] font-bold uppercase tracking-[0.12em]
                           border border-white/[0.12] bg-white/[0.03] text-gray-200
                           disabled:opacity-60 disabled:cursor-not-allowed hover:border-[#34D399]/50 hover:text-[#34D399] transition-all"
                title="Download every slide as a JPEG (zipped) to upload manually"
              >
                {imagesBusy || '🖼 Download slides (.zip)'}
              </button>
              {phoneErr && <div className="text-[11px] text-red-400 leading-relaxed">{phoneErr}</div>}
              {ttToken && (
                <button
                  type="button"
                  onClick={disconnectTikTok}
                  className="self-start text-[10px] font-bold uppercase tracking-[0.12em] text-gray-500 hover:text-[#ff4d7d]"
                >
                  Disconnect account
                </button>
              )}
              {ttStatus.kind !== 'sending' && ttStatus.msg && (
                <div className={
                  'text-[11px] leading-relaxed mt-0.5 ' +
                  (ttStatus.kind === 'err' ? 'text-red-400' : ttStatus.kind === 'ok' ? 'text-emerald-400' : 'text-gray-400')
                }>
                  {ttStatus.msg}
                </div>
              )}
              <div className="text-[10px] text-gray-600 leading-relaxed mt-1">
                Needs a one-time setup: a TikTok developer app + Vercel Blob storage. See <code className="text-gray-500">TIKTOK_SETUP.md</code>.
              </div>
            </div>
          </Group>

          <Group open={!!openGroups.generate} onToggle={() => toggleGroup('generate')} title="AI generate" accent="#A78BFA" hint="covers · video · ChatGPT">
            <GeneratePanel hook={generateHook} onUseImage={handleUseGeneratedImage} />
          </Group>

          <Group open={!!openGroups.fastlane} onToggle={() => toggleGroup('fastlane')} title="Fastlane" accent="#FF7A1A" hint="post stats · schedule">
            <FastlanePanel defaultCaption={caption} getDeckSources={getRemixSources} onRemix={handleLoadRemix} onCloneUrl={handleCloneAgain} />
          </Group>

          <Group open={!!openGroups.settings} onToggle={() => toggleGroup('settings')} title="Settings" accent="#94a3b8" hint="API keys · backup · model">
            <p className="text-xs text-gray-500 leading-relaxed mb-4">
              Pasted keys live in this browser only. Pexels &amp; Unsplash are free; Anthropic &amp; OpenAI are pay-per-use.
            </p>

            {/* Backup / restore — the post history + brand settings live only
               in this browser, so a one-tap export is the safety net. API
               keys are intentionally excluded from the file. */}
            <div className="mb-5 p-3 rounded-xl border border-white/[0.08] bg-white/[0.02]">
              <div className="text-[10px] font-bold uppercase tracking-[0.16em] text-gray-400 mb-2">Backup</div>
              <p className="text-[11px] text-gray-500 leading-relaxed mb-3">
                Export your post history + scores + brand kit to a file (no API keys). Import it on another device or
                after clearing your browser.
              </p>
              <input
                ref={backupInputRef}
                type="file"
                accept="application/json,.json"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) void handleImportBackup(f);
                  e.target.value = '';
                }}
              />
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={handleExportBackup}
                  className="flex-1 py-2 rounded-lg text-[11px] font-bold uppercase tracking-[0.14em] bg-[#00E5FF]/15 text-[#00E5FF] hover:bg-[#00E5FF]/25 border border-[#00E5FF]/20"
                >
                  Export backup
                </button>
                <button
                  type="button"
                  onClick={() => backupInputRef.current?.click()}
                  className="flex-1 py-2 rounded-lg text-[11px] font-bold uppercase tracking-[0.14em] bg-white/[0.04] text-gray-300 hover:bg-white/[0.08] border border-white/10"
                >
                  Import backup
                </button>
              </div>
              <button
                type="button"
                onClick={async () => {
                  const posts = await listPosts();
                  if (posts.length === 0) { ui.notify('No posts to export yet — save a post to history first.', { type: 'info' }); return; }
                  downloadBlob(new Blob([postsToCsv(posts)], { type: 'text/csv' }), `iro-performance-${timestampSlug()}.csv`);
                  ui.notify(`Exported ${posts.length} post${posts.length === 1 ? '' : 's'} to CSV.`, { type: 'success' });
                }}
                className="w-full mt-2 py-2 rounded-lg text-[11px] font-bold uppercase tracking-[0.14em] bg-white/[0.04] text-gray-300 hover:bg-white/[0.08] border border-white/10"
                title="Download your post history + stats + scores as a spreadsheet (CSV)"
              >
                ⤓ Export performance CSV
              </button>
              <StudioBackup stateDefaults={PERSISTED_DEFAULTS} />
            </div>

            <label className="flex flex-col gap-1.5 mb-3">
              <span className="text-[10px] font-bold uppercase tracking-[0.16em] text-gray-500">
                Claude model (all AI: Quick Create, captions, clone…)
              </span>
              <select
                value={claudeModel}
                onChange={(e) => setClaudeModel(e.target.value as ClaudeModelId)}
                className="bg-[#070b18] border border-white/[0.10] rounded-md px-3 py-2 text-sm text-gray-200 focus:border-[#00E5FF]/40 focus:outline-none"
              >
                {CLAUDE_MODELS.map((m) => (
                  <option key={m.id} value={m.id}>{m.label}</option>
                ))}
              </select>
            </label>

            {([
              {
                label: 'Anthropic API key',
                value: anthropicKey,
                setter: setAnthropicKey,
                href: 'https://console.anthropic.com/settings/keys',
                note: 'Required for "Clone from TikTok". Pay-per-token.',
              },
              {
                label: 'OpenAI API key (optional)',
                value: openaiKey,
                setter: setOpenaiKey,
                href: 'https://platform.openai.com/api-keys',
                note: 'Only needed for AI-edit of slide backgrounds. ~$0.04–$0.19 per image.',
              },
              { label: 'Pexels API key', value: pexelsKey, setter: setPexelsKey, href: 'https://www.pexels.com/api/', note: 'Free.' },
              { label: 'Unsplash access key', value: unsplashKey, setter: setUnsplashKey, href: 'https://unsplash.com/developers', note: 'Free.' },
              { label: 'Pixabay API key', value: pixabayKey, setter: setPixabayKey, href: 'https://pixabay.com/api/docs/', note: 'Free. (Openverse needs no key at all.)' },
            ] as const).map(({ label, value, setter, href, note }) => {
              const set = !!value;
              return (
                <label key={label} className="flex flex-col gap-1.5 mb-3 last:mb-0">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-bold uppercase tracking-[0.16em] text-gray-500 inline-flex items-center gap-2">
                      {label}
                      {set && (
                        <span className="text-[#22C55E] inline-flex items-center gap-1 normal-case tracking-normal font-medium">
                          <span className="w-1.5 h-1.5 rounded-full bg-[#22C55E] shadow-[0_0_8px_rgba(34,197,94,0.7)]" />
                          set
                        </span>
                      )}
                    </span>
                    <a
                      href={href}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-[10px] font-medium text-[#00E5FF]/80 hover:text-[#00E5FF]"
                    >
                      get one →
                    </a>
                  </div>
                  <input
                    type="password"
                    autoComplete="off"
                    spellCheck={false}
                    value={value}
                    onChange={(e) => setter(e.target.value)}
                    placeholder="Paste here"
                    className="bg-[#070b18] border border-white/[0.10] rounded-md px-3 py-2 text-sm font-mono text-gray-200 placeholder:text-gray-700 focus:border-[#00E5FF]/40 focus:outline-none focus:shadow-[0_0_0_3px_rgba(0,229,255,0.08)] transition-shadow"
                  />
                  {note && <span className="text-[10px] text-gray-600 leading-relaxed">{note}</span>}
                </label>
              );
            })}
          </Group>
        </div>

        {/* Sticky action bar — the primary Render + Save controls stay
            pinned to the bottom of the sidebar so they're reachable from
            anywhere in the scroll instead of buried at the end. */}
        <div className="shrink-0 border-t border-white/[0.08] bg-[#0a0e1a]/92 backdrop-blur px-5 md:px-10 py-3.5 md:py-4">
          {pendingPrediction && (
            <div className="mb-2.5 flex items-center justify-between gap-2 text-xs">
              <span className="text-[#A78BFA]">
                ⌁ Prediction <strong>{pendingPrediction.score}/100</strong> will be saved with this post.
              </span>
              <button
                type="button"
                onClick={() => setPendingPrediction(null)}
                className="text-gray-500 hover:text-gray-300 uppercase tracking-[0.14em] text-[10px] font-bold"
              >
                Detach
              </button>
            </div>
          )}
          {saveStatus.kind === 'err' && (
            <div className="mb-2 text-xs text-red-400">Save failed: {saveStatus.msg}</div>
          )}
          <div className="flex items-stretch gap-2.5">
            <button
              type="button"
              onClick={() => void handleRender()}
              className="flex-1 py-3.5 md:py-4 rounded-xl font-bold text-base md:text-lg tracking-wide
                         bg-gradient-to-r from-[#00E5FF] to-[#00A5D9]
                         text-[#0a0e1a]
                         shadow-[0_6px_30px_rgba(0,229,255,0.4),inset_0_1px_0_rgba(255,255,255,0.3)]
                         hover:shadow-[0_8px_36px_rgba(0,229,255,0.6),inset_0_1px_0_rgba(255,255,255,0.4)]
                         hover:-translate-y-0.5 active:translate-y-0
                         transition-all duration-200"
            >
              <span className="inline-flex items-center justify-center gap-2.5">
                <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                  <polygon points="5 3 19 12 5 21 5 3" fill="currentColor" />
                </svg>
                Render slides
              </span>
            </button>
            <button
              type="button"
              onClick={handleSaveToHistory}
              disabled={saveStatus.kind === 'saving'}
              title="Save this post to your history"
              className="shrink-0 px-4 md:px-5 rounded-xl text-[11px] md:text-xs font-bold uppercase tracking-[0.14em]
                         border border-[#00E5FF]/30 bg-[#0e2b3a] text-[#00E5FF]
                         hover:bg-[#13384c] hover:border-[#00E5FF]/60 transition-all
                         disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {saveStatus.kind === 'saving' ? 'Saving…' : saveStatus.kind === 'ok' ? '✓ Saved' : 'Save'}
            </button>
          </div>
          <div className="mt-1.5 flex items-center justify-center gap-2 text-[10px] text-gray-600 tracking-wide">
            {caption.trim() && (
              <button
                type="button"
                onClick={() => setOpenGroups((p) => ({ ...p, tiktok: true }))}
                className="px-1.5 py-0.5 rounded-full font-bold uppercase tracking-[0.1em] cursor-pointer hover:brightness-125"
                style={{ color: READINESS_COLOR[readiness.tier], backgroundColor: READINESS_COLOR[readiness.tier] + '1f', border: `1px solid ${READINESS_COLOR[readiness.tier]}40` }}
                title={readiness.topFix ? `Next: ${readiness.topFix} — tap for the full checklist` : 'Looks good to post — tap for the checklist'}
              >
                {READINESS_TEXT[readiness.tier]} · {readiness.score}
              </button>
            )}
            <span>tip: <kbd className="px-1 py-0.5 rounded bg-white/[0.06] text-gray-400 font-mono">⌘/Ctrl + Enter</kbd> to render</span>
          </div>
        </div>
      </aside>

      {/*
        Main pane shows either the engine iframe (preview) or the Library, but
        keeps both mounted at all times. Toggling display:none preserves the
        iframe's loaded engine state across view switches — re-mounting it
        would force the user to wait for html2canvas / fonts to reload.
      */}
      {/*
        Main pane shows either the engine iframe or the Library. Both stay
        mounted with display:none so toggling between them keeps the engine's
        loaded state (fonts, html2canvas) instead of forcing a fresh load.
        On mobile the visible pane is driven by `mobileView`; on md+ by
        `mainView`. We compose the responsive classes with the `md:` prefix
        so Tailwind can pick them up statically.
      */}
      <main className={
        ((mobileView === 'edit') ? 'hidden' : 'block') +
        ' md:block flex-1 overflow-hidden relative'
      }>
        <div className={
          'absolute inset-0 ' +
          (mobileView === 'library' ? 'block ' : 'hidden ') +
          (mainView === 'library' ? 'md:block' : 'md:hidden')
        }>
          <Library pickMode={pickRequest} pexelsKey={pexelsKey} unsplashKey={unsplashKey} pixabayKey={pixabayKey} />
        </div>
        <div className={
          'absolute inset-0 ' +
          (mobileView === 'patterns' ? 'block ' : 'hidden ') +
          (mainView === 'patterns' ? 'md:block' : 'md:hidden')
        }>
          <Patterns onCloneAgain={handleCloneAgain} />
        </div>
        <div className={
          'absolute inset-0 ' +
          (mobileView === 'analytics' ? 'block ' : 'hidden ') +
          (mainView === 'analytics' ? 'md:block' : 'md:hidden')
        }>
          <Analytics
            anthropicKey={anthropicKey}
            model={claudeModel}
            onModelChange={setClaudeModel}
            onUseHook={handleUseHook}
          />
        </div>
        <div className={
          'absolute inset-0 ' +
          (mobileView === 'discover' ? 'block ' : 'hidden ') +
          (mainView === 'discover' ? 'md:block' : 'md:hidden')
        }>
          <Discover onAdapt={handleAdaptPattern} onCloneUrl={handleCloneAgain} />
        </div>
        <div className={
          'absolute inset-0 ' +
          (mobileView === 'trends' ? 'block ' : 'hidden ') +
          (mainView === 'trends' ? 'md:block' : 'md:hidden')
        }>
          <Trends />
        </div>
        <div className={
          'absolute inset-0 ' +
          (mobileView === 'drafts' ? 'block ' : 'hidden ') +
          (mainView === 'drafts' ? 'md:block' : 'md:hidden')
        }>
          <DraftsGallery
            drafts={drafts}
            activeName={activeDraftName}
            scheduleHour={scheduleHour}
            onLoad={(d) => void handleLoadDraft(d)}
            onDuplicate={(d) => void duplicateDraft(d.id).then((next) => { setDrafts(next); ui.notify(`Duplicated “${d.name}”.`, { type: 'success' }); })}
            onRename={(d) => void handleRenameDraft(d)}
            onDelete={(d) => void handleDeleteDraft(d)}
            onTogglePosted={(d) => void setDraftPosted(d.id, !d.posted).then(setDrafts)}
            onSchedule={(d, ts) => void setDraftSchedule(d.id, ts).then(setDrafts)}
          />
        </div>
        <div className={
          'absolute inset-0 flex flex-col ' +
          (mobileView === 'preview' ? 'flex ' : 'hidden ') +
          (mainView === 'preview' ? 'md:flex' : 'md:hidden')
        }>
          {slideCount > 1 && (
            <div className="shrink-0 flex items-center gap-1.5 px-3 py-2 bg-[#0a0e1a]/90 border-b border-white/[0.06] overflow-x-auto custom-scrollbar">
              <span className="text-[9px] font-bold uppercase tracking-[0.16em] text-gray-600 shrink-0 mr-1">Slides</span>
              {Array.from({ length: slideCount }, (_, i) => {
                const label = i === 0 ? 'Hook' : i === slideCount - 1 ? 'CTA' : String(i);
                return (
                  <button
                    key={i}
                    type="button"
                    onClick={() => jumpToSlide(i)}
                    title={`Jump to slide ${i + 1}`}
                    className="shrink-0 min-w-[28px] px-2 py-1 rounded-md text-[11px] font-bold bg-white/[0.04] text-gray-400 hover:bg-[#00E5FF]/15 hover:text-[#00E5FF] border border-white/10 transition-colors"
                  >
                    {label}
                  </button>
                );
              })}
              <button
                type="button"
                onClick={() => setSafeZone((v) => !v)}
                title="Show TikTok safe zone — the top/bottom strips get cropped in-feed. Keep key text inside the dashed box. (Never appears in exports.)"
                aria-pressed={safeZone}
                className={
                  'shrink-0 ml-auto px-2.5 py-1 rounded-md text-[10px] font-bold uppercase tracking-[0.1em] border transition-colors ' +
                  (safeZone
                    ? 'bg-[#ff2d2d]/15 text-[#ff9b9b] border-[#ff2d2d]/45'
                    : 'bg-white/[0.04] text-gray-400 hover:text-gray-200 border-white/10')
                }
              >
                ⛶ Safe zone
              </button>
            </div>
          )}
          <iframe
            ref={iframeRef}
            srcDoc={engineHtml}
            onLoad={handleIframeLoad}
            className="flex-1 w-full border-0 bg-[#1a1a1a]"
            title="Iro slideshow renderer"
          />
        </div>
      </main>
      </div>

      <CommandPalette open={paletteOpen} commands={commands} onClose={() => setPaletteOpen(false)} />
      {shortcutsOpen && (
        <div
          className="fixed inset-0 z-[120] bg-black/70 backdrop-blur-sm flex items-center justify-center p-6"
          onClick={() => setShortcutsOpen(false)}
        >
          <div
            className="w-full max-w-sm rounded-2xl border border-white/10 bg-[#0d1320] p-6 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-sm font-bold text-gray-100">Keyboard shortcuts</h2>
              <button type="button" onClick={() => setShortcutsOpen(false)} className="text-gray-500 hover:text-gray-300 text-sm" aria-label="Close">✕</button>
            </div>
            <div className="flex flex-col gap-2.5">
              {([
                ['Command palette', [mod, 'K']],
                ['Render preview', [mod, '⏎']],
                ['Save draft', [mod, 'S']],
                ['Toggle safe zone', ['Safe zone btn']],
                ['Step through slides', ['←', '→']],
                ['This help', ['?']],
                ['Close dialogs', ['Esc']],
              ] as [string, string[]][]).map(([label, keys]) => (
                <div key={label} className="flex items-center justify-between gap-4">
                  <span className="text-[12px] text-gray-400">{label}</span>
                  <span className="flex items-center gap-1">
                    {keys.map((k) => (
                      <kbd key={k} className="text-[11px] font-mono bg-white/[0.07] text-gray-200 rounded px-1.5 py-0.5 border border-white/10">{k}</kbd>
                    ))}
                  </span>
                </div>
              ))}
            </div>
            <p className="mt-4 text-[11px] text-gray-600 leading-relaxed">
              Tip: most actions are also in the command palette ({mod} K).
            </p>
          </div>
        </div>
      )}
      {showOnboarding && <Onboarding onClose={() => setShowOnboarding(false)} />}

      {phoneQr && (
        <div
          className="fixed inset-0 z-[100] bg-black/80 backdrop-blur-sm flex items-center justify-center p-6"
          onClick={() => setPhoneQr(null)}
        >
          <div
            className="bg-[#0d1320] border border-white/10 rounded-2xl p-6 max-w-sm w-full text-center shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="text-sm font-bold text-gray-100 mb-1">Scan with your phone</div>
            <p className="text-[12px] text-gray-500 leading-relaxed mb-4">
              Open the camera, scan this, then long-press each slide to save it to Photos. The caption is on the page too.
            </p>
            <img src={phoneQr.img} alt="QR code" className="w-56 h-56 mx-auto rounded-xl bg-white p-2" />
            <div className="mt-4 flex flex-col gap-2">
              <button
                type="button"
                onClick={() => { navigator.clipboard?.writeText(phoneQr.url).catch(() => {}); ui.notify('Link copied.', { type: 'success' }); }}
                className="w-full py-2.5 rounded-lg text-[11px] font-bold uppercase tracking-[0.12em] border border-white/[0.12] bg-white/[0.03] text-gray-300 hover:text-[#00E5FF] hover:border-[#00E5FF]/40"
              >
                Copy link instead
              </button>
              <button
                type="button"
                onClick={() => setPhoneQr(null)}
                className="w-full py-2.5 rounded-lg text-[11px] font-bold uppercase tracking-[0.12em] text-gray-500 hover:text-gray-300"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
