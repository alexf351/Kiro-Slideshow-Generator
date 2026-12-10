// Remembers which production_id belongs to which piece, so exporting the
// same slideshow again keeps its id and raises the revision (contract rule 3).
//
// "The same piece" is decided by a piece key the caller supplies:
//   draft:<draft id>          when the deck open in the editor is a saved draft
//   deck:<preset>:<hash>      otherwise: the format plus the first slide's content
// So editing the body of a deck and exporting again is revision 2 of the same
// production; a different hook or format (with no draft behind it) is a new one.
//
// The ledger is one small localStorage value. It holds ids and counters only.
// It travels with a Studio backup, so ids stay stable across a move to a new
// address.

export const LEDGER_KEY = 'kiro_growthos_ledger';
const MAX_ENTRIES = 300;

export type LedgerEntry = { production_id: string; revision: number; updated_at: string };
export type Ledger = Record<string, LedgerEntry>;

const isEntry = (v: unknown): v is LedgerEntry =>
  !!v && typeof v === 'object' &&
  typeof (v as LedgerEntry).production_id === 'string' &&
  Number.isInteger((v as LedgerEntry).revision) && (v as LedgerEntry).revision >= 1 &&
  typeof (v as LedgerEntry).updated_at === 'string';

export function parseLedger(raw: string | null): Ledger {
  if (!raw) return {};
  try {
    const v = JSON.parse(raw) as unknown;
    if (!v || typeof v !== 'object' || Array.isArray(v)) return {};
    const out: Ledger = {};
    for (const [k, e] of Object.entries(v as Record<string, unknown>)) if (isEntry(e)) out[k] = e;
    return out;
  } catch {
    return {};
  }
}

// Pure: the ledger after one more export of `pieceKey`. A known piece keeps
// its id and gets the next revision; a new piece gets `makeId()` and 1.
export function nextProduction(
  ledger: Ledger, pieceKey: string, makeId: () => string, now: Date,
): { ledger: Ledger; production_id: string; revision: number } {
  const known = ledger[pieceKey];
  const entry: LedgerEntry = known
    ? { production_id: known.production_id, revision: known.revision + 1, updated_at: now.toISOString() }
    : { production_id: makeId(), revision: 1, updated_at: now.toISOString() };
  const next: Ledger = { ...ledger, [pieceKey]: entry };
  const keys = Object.keys(next);
  if (keys.length > MAX_ENTRIES) {
    // Forget the pieces exported longest ago.
    keys.sort((a, b) => (next[a].updated_at < next[b].updated_at ? -1 : 1));
    for (const k of keys.slice(0, keys.length - MAX_ENTRIES)) delete next[k];
  }
  return { ledger: next, production_id: entry.production_id, revision: entry.revision };
}

type KV = { getItem(key: string): string | null; setItem(key: string, value: string): void };

export function loadLedger(storage: KV): Ledger {
  try { return parseLedger(storage.getItem(LEDGER_KEY)); } catch { return {}; }
}

// Returns false when the browser refused the write (private mode, quota);
// the caller still ships the record, the next export just starts a new id.
export function saveLedger(storage: KV, ledger: Ledger): boolean {
  try { storage.setItem(LEDGER_KEY, JSON.stringify(ledger)); return true; } catch { return false; }
}
