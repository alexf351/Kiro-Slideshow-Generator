// What Slideshow Studio keeps in the browser, described as data.
//
// This is the one place that names the Studio's storage: which localStorage
// keys are its own, which of them are secrets, which IndexedDB databases and
// stores it uses, and how each kind of item is merged on restore. The export
// and import code is generic and reads everything from here.
//
// Keep in step with: App.tsx (STORAGE_KEY, kiro_pref_*, kiro_tiktok_token,
// kiro_swipe_hint, kiro_fav_formats), drafts.ts, mediaBank.ts, posts.ts,
// fastlane.ts (PANEL_TOKEN_KEY), brandBrain.ts, hashtagSets.ts, Trends.tsx,
// Onboarding.tsx and the engine HTML (kiro_text_overlays, kiro_slides_json).
// scripts/test-backup.mjs fails when the database names or versions drift.

export type StoreSchema = {
  name: string;
  keyPath: string;
  label: string;
  // The app trims this store to its newest N records on the next save.
  softLimit?: number;
};

export type DbSchema = { name: string; version: number; stores: StoreSchema[] };

// How a localStorage value is merged when both sides have it.
//   whole         one value: keep it (merge) or take the backup's (replace)
//   array-by-id   a JSON array of {id,...}: add the items that are missing
//   array-union   a JSON array of strings: add the strings that are missing
//   object-by-key a JSON object used as a map: add the keys that are missing
//   state         the settings blob (see StateSchema)
export type MergeStrategy = 'whole' | 'array-by-id' | 'array-union' | 'object-by-key' | 'state';

// The settings blob holds the open deck, the brand kit and the saved API
// keys in one JSON object. It is merged in two parts: the open deck moves as
// a unit (so a deck never ends up with another deck's caption), the other
// fields one by one. A field still at its factory default counts as "not set
// here yet", so restoring into a freshly opened Studio fills it in.
export type StateSchema = {
  deckFields: string[];
  defaults: Record<string, unknown>;
  isSecretField(name: string): boolean;
};

export type StudioSchema = {
  appName: string;
  includeKey(key: string): boolean;
  isSecretKey(key: string): boolean;
  strategy(key: string): MergeStrategy;
  // Summary line this key is counted under.
  groupOf(key: string): { id: string; label: string };
  // Values that mean "nothing saved here yet" for a key.
  isUnset(key: string, value: string): boolean;
  stateKeys: Record<string, StateSchema>;
  databases: DbSchema[];
};

export const STATE_KEY = 'kiro_slideshow_generator_state_v2';
export const TIKTOK_TOKEN_KEY = 'kiro_tiktok_token';
export const PANEL_TOKEN_KEY = 'kiro_fastlane_panel_token';

export const STUDIO_DATABASES: DbSchema[] = [
  {
    name: 'kiro_drafts_db',
    version: 1,
    stores: [{ name: 'drafts', keyPath: 'id', label: 'Drafts', softLimit: 300 }],
  },
  {
    name: 'kiro_media_bank',
    version: 2,
    stores: [
      { name: 'items', keyPath: 'id', label: 'Library photos' },
      { name: 'sets', keyPath: 'id', label: 'Library sets' },
      { name: 'posts', keyPath: 'id', label: 'Post history' },
    ],
  },
];

// A key or field whose NAME says it holds a credential is treated as a
// secret, so one added later is left out by default without anyone having to
// remember this file.
const SECRET_KEY_NAME = /(token|secret|password|passwd|credential|api[_-]?key|auth)/i;
const SECRET_FIELD_NAME = /(key$|token|secret|password|passwd|credential)/i;

export function isSecretKeyName(key: string): boolean {
  return SECRET_KEY_NAME.test(key);
}

export function isSecretFieldName(name: string): boolean {
  return SECRET_FIELD_NAME.test(name);
}

// Values the app writes on first load before the user has chosen anything.
const PREF_DEFAULTS: Record<string, string> = {
  kiro_pref_theme: 'dark',
  kiro_pref_safeZone: '0',
  kiro_pref_captionTone: 'Auto',
  kiro_pref_videoPace: '2.5',
  kiro_pref_remixTarget: 'tier_list',
  kiro_pref_batchSmart: '0',
  // Not 18: on a first load App.tsx reads the missing value as Number('') = 0,
  // which passes its 0-23 check, so "0" is what a fresh profile holds.
  kiro_pref_scheduleHour: '0',
  kiro_swipe_hint: '0',
};

// "", "[]", "{}", "null", or a JSON object whose values are all empty.
function looksEmpty(value: string): boolean {
  const v = value.trim();
  if (v === '' || v === '[]' || v === '{}' || v === 'null') return true;
  if (v[0] !== '{') return false;
  try {
    const o = JSON.parse(v) as unknown;
    if (!o || typeof o !== 'object' || Array.isArray(o)) return false;
    return Object.values(o as Record<string, unknown>).every((x) => x === '' || x === null);
  } catch {
    return false;
  }
}

const GROUPS: Record<string, { id: string; label: string }> = {
  kiro_hashtag_sets: { id: 'hashtag-sets', label: 'Saved hashtag sets' },
  kiro_fav_formats: { id: 'fav-formats', label: 'Favourite formats' },
  kiro_brand_brain: { id: 'brand-brain', label: 'Brand brain' },
  kiro_trends_csv: { id: 'trends', label: 'Trends CSV' },
  kiro_text_overlays: { id: 'overlays', label: 'Text and photos placed on slides' },
  kiro_growthos_ledger: { id: 'ledger', label: 'Growth OS production ids' },
};

const STRATEGIES: Record<string, MergeStrategy> = {
  [STATE_KEY]: 'state',
  kiro_hashtag_sets: 'array-by-id',
  kiro_fav_formats: 'array-union',
  kiro_growthos_ledger: 'object-by-key',
};

export type StudioSchemaOptions = {
  // The app's default settings blob (App.tsx defaultPersisted()). Without it
  // nothing counts as "still at its default" and a merge keeps whatever the
  // target already has.
  stateDefaults?: Record<string, unknown>;
};

export function studioSchema(opts: StudioSchemaOptions = {}): StudioSchema {
  return {
    appName: 'slideshow-studio',
    // Every key the Studio and its engine write starts with "kiro_"; the
    // onboarding flag is the one exception.
    includeKey: (key) => key.startsWith('kiro_') || key === 'iro_onboarded_v1',
    isSecretKey: isSecretKeyName,
    strategy: (key) => STRATEGIES[key] || 'whole',
    groupOf: (key) => GROUPS[key] || { id: 'preferences', label: 'Preferences and other settings' },
    isUnset: (key, value) => looksEmpty(value) || PREF_DEFAULTS[key] === value,
    stateKeys: {
      [STATE_KEY]: {
        deckFields: ['jsonText', 'caption', 'preset', 'slideBgs', 'slideBgAdjust', 'mascot', 'variant', 'platform'],
        defaults: opts.stateDefaults || {},
        isSecretField: isSecretFieldName,
      },
    },
    databases: STUDIO_DATABASES,
  };
}
