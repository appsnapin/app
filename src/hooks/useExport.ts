import { useCallback, useRef, useState } from 'react';
import type { Composition, ExportFormat, ExportPresetId, TemplateV1 } from '@/core/types';
import type { PhotoRecord } from '@/services/storage/db';
import { exportCompositionToBlob } from '@/core/imaging/export/encode';
import { decodeOrientedBitmap } from '@/core/imaging/orientation';
import { validateExportedBlob } from '@/core/imaging/export/validate';
import type { RenderWorkerRequest, RenderWorkerResponse } from '@/workers/messages';

export function useExport() {
  const [exporting, setExporting] = useState(false);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const workerRef = useRef<Worker | null>(null);

  const runExport = useCallback(
    async (
      composition: Composition,
      template: TemplateV1,
      photos: Map<string, PhotoRecord>,
      opts: {
        preset: ExportPresetId;
        format: ExportFormat;
        quality: number;
        hires: boolean;
      },
    ): Promise<{ blob: Blob; width: number; height: number } | null> => {
      setExporting(true);
      setProgress(0.05);
      setError(null);

      const photoBlobs = Array.from(photos.values()).map((p) => ({ id: p.id, blob: p.blob }));

      try {
        if (typeof Worker !== 'undefined' && typeof OffscreenCanvas !== 'undefined') {
          try {
            const result = await new Promise<{ blob: Blob; width: number; height: number }>(
              (resolve, reject) => {
                const worker = new Worker(
                  new URL('../workers/render.worker.ts', import.meta.url),
                  { type: 'module' },
                );
                workerRef.current = worker;
                const reqId = `exp_${Date.now()}`;

                worker.onmessage = (ev: MessageEvent<RenderWorkerResponse>) => {
                  const msg = ev.data;
                  if (msg.id !== reqId) return;
                  if (msg.type === 'progress') {
                    setProgress(msg.progress);
                  } else if (msg.type === 'done') {
                    worker.terminate();
                    workerRef.current = null;
                    resolve({ blob: msg.blob, width: msg.width, height: msg.height });
                  } else if (msg.type === 'error') {
                    worker.terminate();
                    workerRef.current = null;
                    reject(new Error(msg.message));
                  }
                };
                worker.onerror = (e) => {
                  worker.terminate();
                  workerRef.current = null;
                  reject(new Error(e.message || 'Worker error'));
                };

                const req: RenderWorkerRequest = {
                  id: reqId,
                  type: 'export',
                  composition,
                  template,
                  photoBlobs,
                  ...opts,
                };
                worker.postMessage(req);
              },
            );
            setProgress(1);
            setExporting(false);
            return result;
          } catch {
            // Fall through to main thread render
          }
        }

        // Main thread fallback
        const bitmaps = new Map<string, ImageBitmap>();
        try {
          for (const item of photoBlobs) {
            bitmaps.set(item.id, await decodeOrientedBitmap(item.blob, 4096));
          }
          setProgress(0.45);
          let res = await exportCompositionToBlob(composition, template, bitmaps, opts);
          const ok = await validateExportedBlob(res.blob, res.width, res.height);
          if (!ok) {
            res = await exportCompositionToBlob(composition, template, bitmaps, {
              ...opts,
              scaleOverride: 0.75,
            });
          }
          setProgress(1);
          setExporting(false);
          return res;
        } finally {
          for (const b of bitmaps.values()) b.close();
        }
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Export failed');
        setExporting(false);
        return null;
      }
    },
    [],
  );

  return { exporting, progress, error, runExport };
}
