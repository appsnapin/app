import { useRef, useState } from 'react';
import { Download, Trash2, Upload } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Toggle } from '@/components/ui/Toggle';
import { COPY } from '@/core/copy/en';
import { useInstallPrompt } from '@/hooks/useInstallPrompt';
import { useStorageEstimate } from '@/hooks/useStorageEstimate';
import { exportBackupZip, importBackupZip } from '@/services/storage/backup';
import { clearAllLocalData } from '@/services/storage/db';
import { clearThumbCache } from '@/services/storage/prune';
import { useSettingsStore } from '@/store/settings';
import { useUiStore } from '@/store/ui';

export function Settings() {
  const settings = useSettingsStore();
  const storage = useStorageEstimate();
  const { canInstall, promptInstall } = useInstallPrompt();
  const pushToast = useUiStore((s) => s.pushToast);

  const [deleteText, setDeleteText] = useState('');
  const [showDeleteBox, setShowDeleteBox] = useState(false);
  const backupInputRef = useRef<HTMLInputElement>(null);

  const handleExportBackup = async () => {
    try {
      const blob = await exportBackupZip();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `snapin-backup-${new Date().toISOString().slice(0, 10)}.snapin`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      pushToast({ kind: 'success', message: 'Backup downloaded.' });
    } catch {
      pushToast({ kind: 'error', message: 'Could not export backup.' });
    }
  };

  const handleImportBackup = async (file: File | undefined) => {
    if (!file) return;
    try {
      const res = await importBackupZip(file);
      await storage.refresh();
      pushToast({
        kind: 'success',
        message: `Restored ${res.importedCompositions} creations.`,
      });
    } catch (err) {
      pushToast({
        kind: 'error',
        message: err instanceof Error ? err.message : 'Backup import failed.',
      });
    }
  };

  const handleDeleteAll = async () => {
    if (deleteText !== 'DELETE') return;
    await clearAllLocalData();
    settings.resetSettings();
    setShowDeleteBox(false);
    setDeleteText('');
    await storage.refresh();
    pushToast({ kind: 'success', message: 'All local data deleted.' });
  };

  const usedMb = (storage.usage / (1024 * 1024)).toFixed(1);

  return (
    <main id="main-content" className="max-w-3xl mx-auto px-4 sm:px-6 pt-8 pb-28 lg:pb-16">
      <p className="font-mono-meta text-cocoa-500 mb-1">PREFERENCES & DATA</p>
      <h1 className="font-display text-4xl sm:text-5xl text-cocoa-900 m-0 mb-8">
        {COPY.settings.title}
      </h1>

      <div className="space-y-6">
        {canInstall && (
          <section className="rounded-[24px] bg-blush-200/60 border border-rose-400/40 p-5 flex items-center justify-between gap-4">
            <div>
              <h2 className="text-[1rem] font-semibold m-0">Install SNAPIN</h2>
              <p className="text-[0.875rem] text-cocoa-700 m-0">
                Add SNAPIN to your device for offline booth sessions.
              </p>
            </div>
            <Button variant="primary" size="sm" onClick={() => void promptInstall()}>
              Install
            </Button>
          </section>
        )}

        <section className="rounded-[24px] bg-white border border-sand-300 p-6 space-y-3">
          <h2 className="text-[1.0625rem] font-semibold m-0 mb-2">Camera & Capture</h2>
          <Toggle
            label="Mirror front camera"
            description="Flip captured photos horizontally to match the preview"
            checked={settings.mirrorCapture}
            onChange={(v) => settings.update({ mirrorCapture: v })}
          />
          <Toggle
            label="Shutter sound"
            checked={settings.shutterSound}
            onChange={(v) => settings.update({ shutterSound: v })}
          />
          <Toggle
            label="Countdown tick"
            checked={settings.countdownTick}
            onChange={(v) => settings.update({ countdownTick: v })}
          />
          <Toggle
            label="Keep screen awake in Booth"
            checked={settings.wakeLock}
            onChange={(v) => settings.update({ wakeLock: v })}
          />
        </section>

        <section className="rounded-[24px] bg-white border border-sand-300 p-6 space-y-3">
          <h2 className="text-[1.0625rem] font-semibold m-0 mb-2">Accessibility & Motion</h2>
          <Toggle
            label="Reduce motion"
            description="Disable countdown scale animations and gentle flash"
            checked={settings.reducedMotionOverride}
            onChange={(v) => settings.update({ reducedMotionOverride: v })}
          />
          <Toggle
            label="Single-key shortcuts in Booth"
            description="Space to shoot, C to switch camera"
            checked={settings.singleKeyShortcuts}
            onChange={(v) => settings.update({ singleKeyShortcuts: v })}
          />
        </section>

        <section className="rounded-[24px] bg-white border border-sand-300 p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-[1.0625rem] font-semibold m-0">Local Storage</h2>
            <span className="font-mono-meta text-cocoa-500">
              {usedMb} MB ({storage.percent}%)
            </span>
          </div>

          <div className="w-full h-2 rounded-full bg-cream-200 overflow-hidden">
            <div
              className="h-full bg-rose-700 transition-all"
              style={{ width: `${storage.percent}%` }}
            />
          </div>

          <div className="flex flex-wrap gap-3 pt-2">
            <Button variant="secondary" size="sm" onClick={() => void handleExportBackup()}>
              <Download className="w-4 h-4" />
              Export backup
            </Button>
            <input
              ref={backupInputRef}
              type="file"
              accept=".snapin,.zip"
              className="hidden"
              onChange={(e) => void handleImportBackup(e.target.files?.[0])}
            />
            <Button
              variant="secondary"
              size="sm"
              onClick={() => backupInputRef.current?.click()}
            >
              <Upload className="w-4 h-4" />
              Import backup
            </Button>
            <Button
              variant="ghost"
              size="sm"
              onClick={() =>
                void clearThumbCache().then(() => {
                  void storage.refresh();
                  pushToast({ kind: 'info', message: 'Thumbnail cache cleared.' });
                })
              }
            >
              Clear thumbnail cache
            </Button>
          </div>

          <div className="pt-4 border-t border-sand-300">
            {!showDeleteBox ? (
              <Button variant="danger" size="sm" onClick={() => setShowDeleteBox(true)}>
                <Trash2 className="w-4 h-4" />
                Delete all local data
              </Button>
            ) : (
              <div className="rounded-2xl bg-danger/5 border border-danger/30 p-4 space-y-3">
                <p className="text-[0.875rem] text-cocoa-900 m-0">
                  {COPY.settings.deleteAllBody}
                </p>
                <div className="flex flex-wrap gap-2">
                  <input
                    type="text"
                    value={deleteText}
                    onChange={(e) => setDeleteText(e.target.value)}
                    placeholder="Type DELETE"
                    className="h-10 px-3 rounded-xl border border-sand-300 bg-white text-[0.875rem]"
                  />
                  <Button
                    variant="danger"
                    size="sm"
                    disabled={deleteText !== 'DELETE'}
                    onClick={() => void handleDeleteAll()}
                  >
                    Confirm delete
                  </Button>
                  <Button variant="ghost" size="sm" onClick={() => setShowDeleteBox(false)}>
                    Cancel
                  </Button>
                </div>
              </div>
            )}
          </div>
        </section>
      </div>
    </main>
  );
}
