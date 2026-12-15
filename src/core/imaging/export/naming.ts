import type { ExportFormat, ExportPresetId } from '../../types';

export function formatExportFilename(
  modeOrTemplate: string,
  preset: ExportPresetId,
  format: ExportFormat,
  date = new Date(),
): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  const stamp = `${date.getFullYear()}${pad(date.getMonth() + 1)}${pad(date.getDate())}-${pad(date.getHours())}${pad(date.getMinutes())}${pad(date.getSeconds())}`;
  const ext = format === 'image/png' ? 'png' : 'jpg';
  const safeMode = modeOrTemplate.replace(/[^a-z0-9-]/gi, '-').toLowerCase();
  return `snapin_${safeMode}_${preset}_${stamp}.${ext}`;
}
