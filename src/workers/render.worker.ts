import { exportCompositionToBlob } from '@/core/imaging/export/encode';
import { validateExportedBlob } from '@/core/imaging/export/validate';
import { decodeOrientedBitmap } from '@/core/imaging/orientation';
import type { RenderWorkerRequest, RenderWorkerResponse } from './messages';

self.onmessage = async (event: MessageEvent<RenderWorkerRequest>) => {
  const req = event.data;
  if (req.type !== 'export') return;

  const post = (msg: RenderWorkerResponse) => self.postMessage(msg);
  const bitmaps = new Map<string, ImageBitmap>();

  try {
    post({ id: req.id, type: 'progress', progress: 0.1 });
    for (const item of req.photoBlobs) {
      const bmp = await decodeOrientedBitmap(item.blob, 4096);
      bitmaps.set(item.id, bmp);
    }

    post({ id: req.id, type: 'progress', progress: 0.4 });
    let result = await exportCompositionToBlob(req.composition, req.template, bitmaps, {
      preset: req.preset,
      format: req.format,
      quality: req.quality,
      hires: req.hires,
    });

    post({ id: req.id, type: 'progress', progress: 0.85 });
    const valid = await validateExportedBlob(result.blob, result.width, result.height);
    if (!valid) {
      result = await exportCompositionToBlob(req.composition, req.template, bitmaps, {
        preset: req.preset,
        format: req.format,
        quality: req.quality,
        hires: req.hires,
        scaleOverride: 0.75,
      });
    }

    post({ id: req.id, type: 'done', blob: result.blob, width: result.width, height: result.height });
  } catch (err) {
    post({
      id: req.id,
      type: 'error',
      message: err instanceof Error ? err.message : 'Export failed',
    });
  } finally {
    for (const bmp of bitmaps.values()) {
      bmp.close();
    }
  }
};
