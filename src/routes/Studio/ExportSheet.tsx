import { useEffect, useRef, useState } from 'react';
import { X, Sparkles } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { ShareLadder } from '@/components/share/ShareLadder';
import { COPY } from '@/core/copy/en';
import { EXPORT_PRESETS } from '@/core/imaging/export/presets';
import { formatExportFilename } from '@/core/imaging/export/naming';
import { encodeRecipe } from '@/core/share/recipe';
import type { ExportFormat, ExportPresetId } from '@/core/types';
import { getTemplateOrDefault } from '@/core/templates/registry';
import { useExport } from '@/hooks/useExport';
import { useCompositionStore } from '@/store/composition';
import { useUiStore } from '@/store/ui';

interface ExportSheetProps {
  open: boolean;
  onClose: () => void;
}

export function ExportSheet({ open, onClose }: ExportSheetProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const composition = useCompositionStore((s) => s.composition);
  const photos = useCompositionStore((s) => s.photos);
  const updateComposition = useCompositionStore((s) => s.updateComposition);
  const pushToast = useUiStore((s) => s.pushToast);
  const { exporting, progress, error, runExport } = useExport();

  const [preset, setPreset] = useState<ExportPresetId>('stories');
  const [format, setFormat] = useState<ExportFormat>('image/jpeg');
  const [quality, setQuality] = useState(0.92);
  const [hires, setHires] = useState(false);
  const [includeRecipe, setIncludeRecipe] = useState(true);

  const [blob, setBlob] = useState<Blob | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [recipeUrl, setRecipeUrl] = useState<string | null>(null);

  useEffect(() => {
    const el = dialogRef.current;
    if (!el) return;
    if (open && !el.open) el.showModal();
    else if (!open && el.open) el.close();
  }, [open]);

  useEffect(() => {
    if (!open || !composition) return;
    const tpl = getTemplateOrDefault(composition.templateId);
    let cancelled = false;

    void runExport(composition, tpl, photos, { preset, format, quality, hires }).then((res) => {
      if (cancelled || !res) return;
      setBlob(res.blob);
      const url = URL.createObjectURL(res.blob);
      setPreviewUrl((prev) => {
        if (prev) URL.revokeObjectURL(prev);
        return url;
      });
    });

    if (includeRecipe) {
      void encodeRecipe(composition)
        .then(({ payload }) => {
          if (!cancelled) {
            setRecipeUrl(`https://snapin-app-six.vercel.app/#r=${payload}`);
          }
        })
        .catch(() => {
          if (!cancelled) setRecipeUrl(null);
        });
    } else {
      setRecipeUrl(null);
    }

    return () => {
      cancelled = true;
    };
  }, [open, composition, photos, preset, format, quality, hires, includeRecipe, runExport]);

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  if (!composition) return null;

  const filename = formatExportFilename(composition.templateId, preset, format);

  const handleDownload = () => {
    if (!blob) return;
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    pushToast({ kind: 'success', message: COPY.export.savedToDevice });
  };

  return (
    <dialog
      ref={dialogRef}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      aria-labelledby="export-dialog-title"
      className="m-auto rounded-[32px] bg-ivory-50 p-0 max-w-3xl w-[calc(100%-1.5rem)] max-h-[90dvh] overflow-hidden shadow-2xl border border-sand-300 backdrop:bg-night-900/50"
    >
      <div className="flex items-center justify-between px-6 py-4 border-b border-sand-300 bg-white">
        <div className="flex items-center gap-2">
          <Sparkles className="w-4 h-4 text-rose-700" />
          <h2 id="export-dialog-title" className="font-display text-2xl text-cocoa-900 m-0">
            {COPY.export.title}
          </h2>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close export dialog"
          className="p-2 rounded-full hover:bg-cream-200 cursor-pointer"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 p-6 overflow-y-auto max-h-[calc(90dvh-72px)]">
        {/* Preview */}
        <div className="rounded-2xl bg-cream-200/70 p-4 flex flex-col items-center justify-center min-h-[280px]">
          {exporting ? (
            <div className="text-center">
              <div className="w-12 h-12 rounded-full border-2 border-rose-700 border-t-transparent animate-spin mx-auto mb-3" />
              <p className="font-mono-meta text-cocoa-700 m-0">
                DEVELOPING · {Math.round(progress * 100)}%
              </p>
            </div>
          ) : error ? (
            <div className="text-center text-danger">
              <p className="text-sm mb-2">{error}</p>
              <Button variant="secondary" size="sm" onClick={() => setHires(false)}>
                Retry standard size
              </Button>
            </div>
          ) : previewUrl ? (
            <img
              src={previewUrl}
              alt="Export preview"
              className="max-h-[360px] w-auto rounded-xl shadow-lg object-contain"
            />
          ) : null}
        </div>

        {/* Controls */}
        <div className="flex flex-col gap-5">
          <div>
            <span className="font-mono-meta text-cocoa-700 block mb-2">Preset</span>
            <div className="grid grid-cols-2 gap-2">
              {EXPORT_PRESETS.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => setPreset(p.id)}
                  className={`px-3 py-2 rounded-xl border text-left transition-colors cursor-pointer ${
                    preset === p.id
                      ? 'bg-blush-200 border-rose-700 text-rose-900'
                      : 'bg-white border-sand-300 text-cocoa-900 hover:bg-ivory-100'
                  }`}
                >
                  <div className="text-[0.8125rem] font-semibold">{p.label}</div>
                  <div className="font-mono-meta text-cocoa-500">{p.aspectLabel}</div>
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <span className="font-mono-meta text-cocoa-700 block mb-1.5">Format</span>
              <div className="flex gap-1 bg-cream-200 rounded-full p-1">
                {(['image/jpeg', 'image/png'] as const).map((fmt) => (
                  <button
                    key={fmt}
                    type="button"
                    onClick={() => setFormat(fmt)}
                    className={`flex-1 py-1.5 rounded-full text-[0.75rem] font-medium cursor-pointer ${
                      format === fmt ? 'bg-white text-cocoa-900 shadow-xs' : 'text-cocoa-700'
                    }`}
                  >
                    {fmt === 'image/png' ? 'PNG' : 'JPEG'}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <span className="font-mono-meta text-cocoa-700 block mb-1.5">Branding</span>
              <div className="flex gap-1 bg-cream-200 rounded-full p-1">
                {(['corner', 'footer', 'off'] as const).map((st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() =>
                      updateComposition((prev) => ({
                        ...prev,
                        branding: { ...prev.branding, style: st },
                      }))
                    }
                    className={`flex-1 py-1.5 rounded-full text-[0.75rem] font-medium capitalize cursor-pointer ${
                      composition.branding.style === st
                        ? 'bg-white text-cocoa-900 shadow-xs'
                        : 'text-cocoa-700'
                    }`}
                  >
                    {st}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {format === 'image/jpeg' && (
            <label className="flex items-center justify-between text-[0.8125rem] text-cocoa-700">
              <span>JPEG Quality ({Math.round(quality * 100)}%)</span>
              <input
                type="range"
                min={0.8}
                max={1}
                step={0.02}
                value={quality}
                onChange={(e) => setQuality(Number(e.target.value))}
                className="w-36 accent-rose-700"
              />
            </label>
          )}

          <div className="flex items-center justify-between text-[0.8125rem]">
            <label className="inline-flex items-center gap-2 text-cocoa-700 cursor-pointer">
              <input
                type="checkbox"
                checked={hires}
                onChange={(e) => setHires(e.target.checked)}
                className="accent-rose-700"
              />
              Hi-res (2×)
            </label>
            <label className="inline-flex items-center gap-2 text-cocoa-700 cursor-pointer">
              <input
                type="checkbox"
                checked={includeRecipe}
                onChange={(e) => setIncludeRecipe(e.target.checked)}
                className="accent-rose-700"
              />
              Include look link
            </label>
          </div>

          <div className="pt-2 border-t border-sand-300">
            <p className="text-[0.8125rem] text-cocoa-700 mb-3 m-0">{COPY.export.nudge}</p>
            <ShareLadder
              blob={blob}
              filename={filename}
              recipeUrl={recipeUrl}
              onDownload={handleDownload}
            />
          </div>
        </div>
      </div>
    </dialog>
  );
}
