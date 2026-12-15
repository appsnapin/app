import { applyFilterCpu } from '@/core/imaging/filters/cpu';
import type { FilterId } from '@/core/types';
import type { ThumbWorkerRequest, ThumbWorkerResponse } from './messages';

self.onmessage = async (event: MessageEvent<ThumbWorkerRequest>) => {
  const req = event.data;
  try {
    const bmp = await createImageBitmap(req.photoBlob, {
      resizeWidth: req.size,
      resizeHeight: req.size,
      resizeQuality: 'medium',
      imageOrientation: 'from-image',
    });
    const canvas = new OffscreenCanvas(bmp.width, bmp.height);
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('No 2d context');
    ctx.drawImage(bmp, 0, 0);
    bmp.close();

    const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
    const filtered = applyFilterCpu(imgData.data, canvas.width, canvas.height, {
      ...req.adjust,
      filterId: req.filterId as FilterId,
      filterIntensity: 100,
    });
    imgData.data.set(filtered);
    ctx.putImageData(imgData, 0, 0);

    const blob = await canvas.convertToBlob({ type: 'image/jpeg', quality: 0.8 });
    const res: ThumbWorkerResponse = { id: req.id, filterId: req.filterId, blob };
    self.postMessage(res);
  } catch (err) {
    const res: ThumbWorkerResponse = {
      id: req.id,
      filterId: req.filterId,
      error: err instanceof Error ? err.message : 'Thumb failed',
    };
    self.postMessage(res);
  }
};
