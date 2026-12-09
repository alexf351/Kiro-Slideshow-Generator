// "Move to a new address": the full Studio backup, as a small block inside
// Settings → Backup. Export writes one .zip with everything this browser
// saves for the Studio; Restore reads such a file, checks all of it, shows
// what it would change, and only then writes.
//
// All the logic lives in ./studioBackup (framework-free). This file is the
// buttons and the summary.

import { useRef, useState } from 'react';
import { useUI } from './ui';
import { downloadBlob } from './backup';
import { studioCommit, studioVersion } from './buildInfo';
import { BrowserStudioStorage } from './studioBackup/browserStorage';
import {
  exportStudioBackup, openBackupForRestore, legacyNote, compareWithTarget, planRestore, restoreStudioBackup, studioSchema,
  type Comparison, type LegacyInfo, type LoadedBackup, type RestoreMode,
} from './studioBackup';

function megabytes(bytes: number): string {
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / 1024 / 1024).toFixed(bytes < 10 * 1024 * 1024 ? 1 : 0)} MB`;
}

// legacy: set when the file is the older "Export backup" JSON, converted on the way in.
type Pending = { name: string; size: number; loaded: LoadedBackup; cmp: Comparison; legacy: LegacyInfo | null };

export default function StudioBackup({ stateDefaults }: { stateDefaults: Record<string, unknown> }) {
  const ui = useUI();
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [open, setOpen] = useState(false);
  const [includeSecrets, setIncludeSecrets] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [pending, setPending] = useState<Pending | null>(null);
  const [mode, setMode] = useState<RestoreMode>('merge');
  const [restoreSecrets, setRestoreSecrets] = useState(false);
  const [reloading, setReloading] = useState(false);

  const schema = studioSchema({ stateDefaults });
  const progress = (label: string) => (done: number, total: number) => {
    if (done === total || done % 5 === 0) setBusy(`${label} ${done} / ${total}…`);
  };

  async function handleExport() {
    if (includeSecrets) {
      const ok = await ui.confirm({
        title: 'Include keys and passwords?',
        message: 'The file will contain your API keys, the panel password and the TikTok login in readable form. Anyone who gets the file can use them.\n\nKeep it private and delete it after restoring.',
        confirmLabel: 'Include them',
        danger: true,
      });
      if (!ok) return;
    }
    setBusy('Reading saved work…');
    const storage = new BrowserStudioStorage();
    try {
      const r = await exportStudioBackup(storage, schema, {
        includeSecrets,
        origin: window.location.origin,
        app: { version: studioVersion(), commit: studioCommit() },
        onProgress: progress('Packing'),
      });
      downloadBlob(r.blob, r.fileName);
      const c = r.manifest.counts.records;
      ui.notify(
        `Backup saved (${megabytes(r.blob.size)}): ${c['kiro_drafts_db/drafts'] || 0} drafts, ${c['kiro_media_bank/items'] || 0} library photos, ${c['kiro_media_bank/posts'] || 0} posts.` +
        (r.manifest.includes_secrets ? ' It contains your keys and passwords: keep it private.' : ' No keys or passwords inside.'),
        { type: 'success', duration: 8000 },
      );
      setIncludeSecrets(false);
    } catch (e) {
      ui.notify('Backup failed: ' + (e as Error).message, { type: 'error', duration: 9000 });
    } finally {
      storage.close();
      setBusy(null);
    }
  }

  async function handleFile(file: File) {
    setPending(null);
    setBusy('Checking the file…');
    const storage = new BrowserStudioStorage();
    try {
      const { loaded, legacy } = await openBackupForRestore(file, schema, { onProgress: progress('Checking') });
      const cmp = await compareWithTarget(loaded, storage, schema, progress('Comparing'));
      setMode('merge');
      setRestoreSecrets(false);
      setPending({ name: file.name, size: file.size, loaded, cmp, legacy });
    } catch (e) {
      ui.notify((e as Error).message, { type: 'error', duration: 12000 });
    } finally {
      storage.close();
      setBusy(null);
    }
  }

  async function handleRestore() {
    if (!pending) return;
    const plan = planRestore(pending.loaded, pending.cmp, mode, restoreSecrets);
    if (mode === 'replace' && plan.totals.overwrite > 0) {
      const ok = await ui.confirm({
        title: 'Replace with the backup?',
        message: `${plan.totals.overwrite} item${plan.totals.overwrite === 1 ? '' : 's'} in this browser will be replaced by the backup's version. Items that exist only here are kept.`,
        confirmLabel: 'Replace',
        danger: true,
      });
      if (!ok) return;
    }
    setBusy('Restoring…');
    const storage = new BrowserStudioStorage();
    try {
      const r = await restoreStudioBackup(pending.loaded, storage, schema, { mode, restoreSecrets, onProgress: progress('Restoring') });
      const t = r.plan.totals;
      // The editor keeps its own copy of the settings in memory and saves it
      // on every change, so reload before anything can write over the restore.
      setReloading(true);
      (document.activeElement as HTMLElement | null)?.blur?.();
      ui.notify(`Restored: ${t.add} added, ${t.overwrite} replaced, ${t.same + t.keep} left as they were. Reloading…`, { type: 'success' });
      setTimeout(() => window.location.reload(), 1200);
    } catch (e) {
      ui.notify((e as Error).message, { type: 'error', duration: 12000 });
      setBusy(null);
    } finally {
      storage.close();
    }
  }

  const plan = pending ? planRestore(pending.loaded, pending.cmp, mode, restoreSecrets) : null;
  const m = pending?.loaded.manifest;
  const btn = 'flex-1 py-2 rounded-lg text-[11px] font-bold uppercase tracking-[0.14em] border disabled:opacity-50 disabled:cursor-not-allowed ';

  return (
    <div className="mt-3 pt-3 border-t border-white/[0.06]" data-studio-backup>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className="w-full flex items-center justify-between text-[10px] font-bold uppercase tracking-[0.16em] text-gray-500 hover:text-gray-300"
      >
        <span>Move to a new address · full backup</span>
        <span aria-hidden>{open ? '−' : '+'}</span>
      </button>

      {open && (
        <div className="mt-2">
          <p className="text-[11px] text-gray-500 leading-relaxed mb-2">
            One .zip with everything this browser saves for the Studio: drafts, library photos, post history, the open
            deck, brand kit and settings. Restore it at the new address. Keys and passwords stay out unless you tick the box.
            Restore also reads a file from the older “Export backup” button and shows what it would change first.
          </p>
          <label className="flex items-start gap-2 mb-2 cursor-pointer">
            <input
              type="checkbox"
              checked={includeSecrets}
              onChange={(e) => setIncludeSecrets(e.target.checked)}
              className="mt-0.5 accent-[#F59E0B]"
            />
            <span className="text-[11px] text-gray-400 leading-relaxed">include saved keys and passwords</span>
          </label>
          {includeSecrets && (
            <p className="text-[11px] text-[#F59E0B] leading-relaxed mb-2" role="alert">
              The file will hold your API keys, the panel password and the TikTok login in readable form. Anyone with the
              file can use them. Keep it private and delete it after restoring.
            </p>
          )}
          <input
            ref={inputRef}
            type="file"
            accept=".zip,application/zip,.json,application/json"
            className="hidden"
            data-studio-restore-input
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) void handleFile(f);
              e.target.value = '';
            }}
          />
          <div className="flex gap-2">
            <button type="button" disabled={!!busy} onClick={() => void handleExport()}
              className={btn + 'bg-[#00E5FF]/15 text-[#00E5FF] hover:bg-[#00E5FF]/25 border-[#00E5FF]/20'}>
              Back up everything
            </button>
            <button type="button" disabled={!!busy} onClick={() => inputRef.current?.click()}
              className={btn + 'bg-white/[0.04] text-gray-300 hover:bg-white/[0.08] border-white/10'}>
              Restore…
            </button>
          </div>
          {busy && <div className="mt-2 text-[11px] text-gray-400" role="status">{busy}</div>}

          {pending && plan && m && (
            <div className="mt-3 p-3 rounded-lg border border-white/[0.08] bg-black/20" data-studio-restore-summary>
              <div className="text-[11px] text-gray-300 font-semibold break-all">{pending.name}</div>
              <div className="text-[10px] text-gray-500 leading-relaxed mt-0.5">
                Made {new Date(m.created_at).toLocaleString()}{m.origin ? ` at ${m.origin.replace(/^https?:\/\//, '')}` : ''}
                {m.app.commit ? ` · build ${m.app.commit}` : ''} · {megabytes(pending.size)} · {pending.legacy ? 'read and checked' : 'checked, every checksum matches'}
              </div>
              {pending.legacy && (
                <div className="text-[10px] text-[#F59E0B] leading-relaxed mt-1" data-studio-restore-legacy>{legacyNote(pending.legacy)}</div>
              )}

              <table className="w-full mt-2 text-[11px] text-gray-400">
                <thead>
                  <tr className="text-[9px] uppercase tracking-[0.12em] text-gray-600">
                    <th className="text-left font-bold py-1">In the backup</th>
                    <th className="text-right font-bold">New here</th>
                    <th className="text-right font-bold">Already here</th>
                    <th className="text-right font-bold">{mode === 'merge' ? 'Kept' : 'Replaced'}</th>
                  </tr>
                </thead>
                <tbody>
                  {plan.groups.map((g) => (
                    <tr key={g.id} className="border-t border-white/[0.05]">
                      <td className="py-1 pr-2">{g.inBackup} · {g.label}</td>
                      {g.secret && !restoreSecrets ? (
                        <td colSpan={3} className="text-right text-gray-500">not restored unless you tick the box</td>
                      ) : (
                        <>
                          <td className="text-right text-[#22C55E]">{g.add || '–'}</td>
                          <td className="text-right">{g.same || '–'}</td>
                          <td className={'text-right ' + (mode === 'replace' && g.overwrite ? 'text-[#F59E0B]' : '')}>
                            {(mode === 'merge' ? g.keep : g.overwrite) || '–'}
                          </td>
                        </>
                      )}
                    </tr>
                  ))}
                  {plan.groups.length === 0 && (
                    <tr><td colSpan={4} className="py-1 text-gray-500">This backup is empty.</td></tr>
                  )}
                </tbody>
              </table>
              <div className="text-[10px] text-gray-500 leading-relaxed mt-1">
                “Kept” / “Replaced” are items that exist here with different content. Nothing that exists only in this
                browser is ever deleted. {plan.lsWrites.length + plan.idbWrites.length === 0
                  ? 'Everything in this backup is already here: nothing needs to be written.'
                  : `About ${megabytes(plan.bytesToWrite)} will be written.`}
              </div>
              {plan.warnings.map((w) => (
                <div key={w} className="text-[10px] text-[#F59E0B] leading-relaxed mt-1">{w}</div>
              ))}

              <div className="mt-2 flex flex-col gap-1.5">
                {([
                  ['merge', 'Merge (keep existing, add missing)'],
                  ['replace', 'Replace (the backup wins where both have an item)'],
                ] as const).map(([value, label]) => (
                  <label key={value} className="flex items-start gap-2 cursor-pointer text-[11px] text-gray-300">
                    <input type="radio" name="studio-restore-mode" value={value} checked={mode === value}
                      onChange={() => setMode(value)} className="mt-0.5 accent-[#00E5FF]" />
                    <span>{label}</span>
                  </label>
                ))}
                {pending.cmp.hasSecrets && (
                  <label className="flex items-start gap-2 cursor-pointer text-[11px] text-[#F59E0B]">
                    <input type="checkbox" checked={restoreSecrets} onChange={(e) => setRestoreSecrets(e.target.checked)}
                      className="mt-0.5 accent-[#F59E0B]" />
                    <span>This file contains saved keys and passwords. Restore them too.</span>
                  </label>
                )}
              </div>

              <div className="flex gap-2 mt-3">
                <button type="button" disabled={!!busy} onClick={() => void handleRestore()}
                  className={btn + 'bg-[#00E5FF]/15 text-[#00E5FF] hover:bg-[#00E5FF]/25 border-[#00E5FF]/20'}>
                  {mode === 'merge' ? 'Restore (merge)' : 'Restore (replace)'}
                </button>
                <button type="button" disabled={!!busy} onClick={() => setPending(null)}
                  className={btn + 'bg-white/[0.04] text-gray-300 hover:bg-white/[0.08] border-white/10'}>
                  Cancel
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Blocks the editor between the restore and the reload. */}
      {reloading && (
        <div className="fixed inset-0 z-[200] flex items-center justify-center bg-black/70 backdrop-blur-sm" role="status">
          <div className="text-sm text-gray-200">Restored. Reloading…</div>
        </div>
      )}
    </div>
  );
}
