// The only doorway between the backup code and the browser's storage.
//
// Export and import are written against this small interface, never against
// window.localStorage or indexedDB directly. browserStorage.ts implements it
// for a real browser; MemoryStudioStorage below implements it in memory, with
// a quota you can set, for the tests and for any host that wants a dry run.

import type { DbSchema } from './studioSchema';

export interface StudioStorage {
  // localStorage. lsSet may throw (quota); the importer rolls back if it does.
  lsKeys(): string[];
  lsGet(key: string): string | null;
  lsSet(key: string, value: string): void;
  lsRemove(key: string): void;

  // IndexedDB object stores keyed by a string field (keyPath).
  idbKeys(db: DbSchema, store: string): Promise<string[]>;
  idbGet(db: DbSchema, store: string, key: string): Promise<unknown>;
  // All-or-nothing per call: either every value is stored or none is.
  idbPutMany(db: DbSchema, store: string, values: unknown[]): Promise<void>;
  idbDeleteMany(db: DbSchema, store: string, keys: string[]): Promise<void>;

  // Free space, when the browser can tell. null = unknown.
  estimate(): Promise<{ usage: number; quota: number } | null>;
}

export class QuotaError extends Error {
  constructor(message = 'QuotaExceededError') {
    super(message);
    this.name = 'QuotaExceededError';
  }
}

type Sized = { size: number };

function roughSize(v: unknown): number {
  if (v === null || v === undefined) return 1;
  if (typeof v === 'string') return v.length * 2;
  if (typeof v === 'number' || typeof v === 'boolean') return 8;
  if (typeof Blob !== 'undefined' && v instanceof Blob) return (v as Sized).size;
  if (v instanceof ArrayBuffer) return v.byteLength;
  if (ArrayBuffer.isView(v)) return v.byteLength;
  if (Array.isArray(v)) return v.reduce((n: number, x) => n + roughSize(x), 2);
  if (typeof v === 'object') {
    let n = 2;
    for (const [k, x] of Object.entries(v as Record<string, unknown>)) n += k.length * 2 + roughSize(x);
    return n;
  }
  return 8;
}

export type MemoryStorageOptions = {
  // Total UTF-16 code units localStorage may hold (keys + values).
  localStorageQuota?: number;
  // Total bytes IndexedDB may hold.
  indexedDbQuota?: number;
  // Reported by estimate(); null means "the browser cannot tell".
  reportEstimate?: boolean;
};

// An in-memory stand-in for one browser profile at one address.
export class MemoryStudioStorage implements StudioStorage {
  ls = new Map<string, string>();
  idb = new Map<string, Map<string, unknown>>(); // "<db>/<store>" -> key -> record
  opts: MemoryStorageOptions;
  // Counters the tests read.
  lsWrites = 0;
  idbWrites = 0;
  // When set, the Nth idbPutMany call from now fails (1 = the next one).
  failIdbPutAt = 0;
  // When set, the Nth lsSet call from now fails.
  failLsSetAt = 0;

  constructor(opts: MemoryStorageOptions = {}) {
    this.opts = opts;
  }

  private lsUsed(): number {
    let n = 0;
    for (const [k, v] of this.ls) n += k.length + v.length;
    return n;
  }

  private idbUsed(): number {
    let n = 0;
    for (const store of this.idb.values()) for (const v of store.values()) n += roughSize(v);
    return n;
  }

  lsKeys(): string[] { return Array.from(this.ls.keys()); }
  lsGet(key: string): string | null { return this.ls.has(key) ? (this.ls.get(key) as string) : null; }
  lsSet(key: string, value: string): void {
    if (this.failLsSetAt > 0 && --this.failLsSetAt === 0) throw new QuotaError();
    const quota = this.opts.localStorageQuota;
    if (quota !== undefined) {
      const before = this.ls.has(key) ? key.length + (this.ls.get(key) as string).length : 0;
      if (this.lsUsed() - before + key.length + value.length > quota) throw new QuotaError();
    }
    this.ls.set(key, value);
    this.lsWrites++;
  }
  lsRemove(key: string): void { this.ls.delete(key); }

  private store(db: DbSchema, store: string): Map<string, unknown> {
    const id = `${db.name}/${store}`;
    let s = this.idb.get(id);
    if (!s) { s = new Map(); this.idb.set(id, s); }
    return s;
  }

  async idbKeys(db: DbSchema, store: string): Promise<string[]> {
    return Array.from(this.store(db, store).keys()).sort();
  }
  async idbGet(db: DbSchema, store: string, key: string): Promise<unknown> {
    return this.store(db, store).get(key);
  }
  async idbPutMany(db: DbSchema, store: string, values: unknown[]): Promise<void> {
    if (this.failIdbPutAt > 0 && --this.failIdbPutAt === 0) throw new QuotaError();
    const keyPath = db.stores.find((s) => s.name === store)?.keyPath || 'id';
    const s = this.store(db, store);
    const quota = this.opts.indexedDbQuota;
    if (quota !== undefined) {
      let delta = 0;
      for (const v of values) {
        const key = (v as Record<string, unknown>)[keyPath] as string;
        delta += roughSize(v) - (s.has(key) ? roughSize(s.get(key)) : 0);
      }
      // A transaction is all-or-nothing: check first, then write.
      if (this.idbUsed() + delta > quota) throw new QuotaError();
    }
    for (const v of values) {
      const key = (v as Record<string, unknown>)[keyPath];
      if (typeof key !== 'string') throw new Error('record has no string key');
      s.set(key, v);
      this.idbWrites++;
    }
  }
  async idbDeleteMany(db: DbSchema, store: string, keys: string[]): Promise<void> {
    const s = this.store(db, store);
    for (const k of keys) s.delete(k);
  }
  async estimate(): Promise<{ usage: number; quota: number } | null> {
    if (!this.opts.reportEstimate || this.opts.indexedDbQuota === undefined) return null;
    return { usage: this.idbUsed(), quota: this.opts.indexedDbQuota };
  }
}
