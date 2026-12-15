async function decodeViaHtmlImage(blob: Blob): Promise<ImageBitmap> {
  if (typeof Image === 'undefined' || typeof URL === 'undefined') {
    throw new Error('Image decoding unavailable');
  }
  const url = URL.createObjectURL(blob);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Failed to decode image'));
      el.src = url;
    });
    return await createImageBitmap(img);
  } finally {
    URL.revokeObjectURL(url);
  }
}

export async function decodeOrientedBitmap(
  blob: Blob,
  maxLongEdge = 4096,
): Promise<ImageBitmap> {
  let probe: ImageBitmap;
  try {
    probe = await createImageBitmap(blob, {
      imageOrientation: 'from-image',
      colorSpaceConversion: 'default',
    });
  } catch {
    try {
      probe = await createImageBitmap(blob);
    } catch {
      probe = await decodeViaHtmlImage(blob);
    }
  }

  if (probe.width <= maxLongEdge && probe.height <= maxLongEdge) {
    return probe;
  }
  const scale = maxLongEdge / Math.max(probe.width, probe.height);
  const resizeWidth = Math.max(1, Math.round(probe.width * scale));
  const resizeHeight = Math.max(1, Math.round(probe.height * scale));
  try {
    const resized = await createImageBitmap(probe, {
      resizeWidth,
      resizeHeight,
      resizeQuality: 'high',
    });
    probe.close();
    return resized;
  } catch {
    return probe;
  }
}
