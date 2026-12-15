export async function validateExportedBlob(
  blob: Blob,
  expectedWidth: number,
  expectedHeight: number,
): Promise<boolean> {
  if (blob.size === 0) return false;
  try {
    const bmp = await createImageBitmap(blob);
    const match = bmp.width === expectedWidth && bmp.height === expectedHeight;
    if (!match) {
      bmp.close();
      return false;
    }
    // Sample 16x16 to ensure not completely blank
    const sample =
      typeof OffscreenCanvas !== 'undefined'
        ? new OffscreenCanvas(16, 16)
        : Object.assign(document.createElement('canvas'), { width: 16, height: 16 });
    const ctx = sample.getContext('2d') as
      | CanvasRenderingContext2D
      | OffscreenCanvasRenderingContext2D
      | null;
    if (!ctx) {
      bmp.close();
      return true;
    }
    ctx.drawImage(bmp, 0, 0, 16, 16);
    const data = ctx.getImageData(0, 0, 16, 16).data;
    let sum = 0;
    for (let i = 0; i < data.length; i += 4) {
      sum += data[i]! + data[i + 1]! + data[i + 2]!;
    }
    bmp.close();
    return sum > 0;
  } catch {
    return false;
  }
}
