// StudioStorage for a real browser: window.localStorage and IndexedDB.
//
// It opens the Studio's databases the same way the app does (same names,
// versions, stores and key paths, taken from studioSchema.ts), so restoring
// into an empty browser leaves databases the app opens without an upgrade.
// It never deletes a database and never changes a version that exists.

import { BackupError } from './format';
import type { StudioStorage } from './storage';
import type { DbSchema } from './studioSchema';

function req<T>(r: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    r.onsuccess = () => resolve(r.result);
    r.onerror = () => reject(r.error);
  });
}

function done(t: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    t.oncomplete = () => resolve();
    t.onerror = () => reject(t.error || new Error('transaction failed'));
    t.onabort = () => reject(t.error || new Error('transaction aborted'));
  });
}

export class BrowserStudioStorage implements StudioStorage {
  private ls: Storage;
  private factory: IDBFactory;
  private open = new Map<string, Promise<IDBDatabase>>();

  constructor(win: { localStorage: Storage; indexedDB: IDBFactory } = window) {
    if (!win.indexedDB) throw new BackupError('unavailable', 'This browser has no IndexedDB here (private mode?), so the Studio cannot back up or restore.');
    this.ls = win.localStorage;
    this.factory = win.indexedDB;
  }

  lsKeys(): string[] {
    const out: string[] = [];
    for (let i = 0; i < this.ls.length; i++) { const k = this.ls.key(i); if (k !== null) out.push(k); }
    return out;
  }
  lsGet(key: string): string | null { return this.ls.getItem(key); }
  lsSet(key: string, value: string): void { this.ls.setItem(key, value); }
  lsRemove(key: string): void { this.ls.removeItem(key); }

  // Open at the schema's version, creating the stores exactly as the app
  // does. If the browser already holds a newer version (a later Studio ran
  // here), open whatever is there instead of failing.
  private db(schema: DbSchema): Promise<IDBDatabase> {
    let p = this.open.get(schema.name);
    if (p) return p;
    const openAt = (version?: number) => new Promise<IDBDatabase>((resolve, reject) => {
      const r = version === undefined ? this.factory.open(schema.name) : this.factory.open(schema.name, version);
      r.onupgradeneeded = () => {
        for (const s of schema.stores) {
          if (!r.result.objectStoreNames.contains(s.name)) r.result.createObjectStore(s.name, { keyPath: s.keyPath });
        }
      };
      r.onsuccess = () => {
        // Step aside if the app (or another tab) needs to upgrade later.
        r.result.onversionchange = () => { r.result.close(); this.open.delete(schema.name); };
        resolve(r.result);
      };
      r.onerror = () => reject(r.error);
      r.onblocked = () => reject(new Error('The Studio is open in another tab. Close the other tab and try again.'));
    });
    p = openAt(schema.version).catch((e: unknown) => {
      if ((e as { name?: string } | null)?.name === 'VersionError') return openAt();
      throw e;
    });
    p.catch(() => this.open.delete(schema.name));
    this.open.set(schema.name, p);
    return p;
  }

  private async has(schema: DbSchema, store: string): Promise<IDBDatabase | null> {
    const db = await this.db(schema);
    return db.objectStoreNames.contains(store) ? db : null;
  }

  async idbKeys(schema: DbSchema, store: string): Promise<string[]> {
    const db = await this.has(schema, store);
    if (!db) return [];
    const keys = await req(db.transaction([store], 'readonly').objectStore(store).getAllKeys());
    const out: string[] = [];
    for (const k of keys) {
      if (typeof k !== 'string') throw new BackupError('unsupported_value', `Cannot back up ${schema.name}/${store}: it has a key that is not text.`);
      out.push(k);
    }
    return out;
  }

  async idbGet(schema: DbSchema, store: string, key: string): Promise<unknown> {
    const db = await this.has(schema, store);
    if (!db) return undefined;
    return req(db.transaction([store], 'readonly').objectStore(store).get(key));
  }

  // One transaction: IndexedDB commits all of it or none of it, also when
  // the browser runs out of room part-way.
  async idbPutMany(schema: DbSchema, store: string, values: unknown[]): Promise<void> {
    if (!values.length) return;
    const db = await this.has(schema, store);
    if (!db) throw new Error(`Store ${schema.name}/${store} does not exist in this browser.`);
    const t = db.transaction([store], 'readwrite');
    const finished = done(t);
    const os = t.objectStore(store);
    try {
      for (const v of values) os.put(v);
    } catch (e) {
      try { t.abort(); } catch { /* already aborted */ }
      await finished.catch(() => undefined);
      throw e;
    }
    await finished;
  }

  async idbDeleteMany(schema: DbSchema, store: string, keys: string[]): Promise<void> {
    if (!keys.length) return;
    const db = await this.has(schema, store);
    if (!db) return;
    const t = db.transaction([store], 'readwrite');
    const finished = done(t);
    const os = t.objectStore(store);
    for (const k of keys) os.delete(k);
    await finished;
  }

  async estimate(): Promise<{ usage: number; quota: number } | null> {
    try {
      const e = await navigator.storage?.estimate?.();
      if (!e || typeof e.quota !== 'number' || typeof e.usage !== 'number') return null;
      return { usage: e.usage, quota: e.quota };
    } catch {
      return null;
    }
  }

  close(): void {
    for (const p of this.open.values()) void p.then((db) => db.close()).catch(() => undefined);
    this.open.clear();
  }
}
