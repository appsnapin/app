import type { Composition, ExportFormat, ExportPresetId, PhotoAdjust, TemplateV1 } from '@/core/types';

export interface RenderWorkerRequest {
  id: string;
  type: 'export';
  composition: Composition;
  template: TemplateV1;
  photoBlobs: Array<{ id: string; blob: Blob }>;
  preset: ExportPresetId;
  format: ExportFormat;
  quality: number;
  hires: boolean;
}

export type RenderWorkerResponse =
  | { id: string; type: 'progress'; progress: number }
  | { id: string; type: 'done'; blob: Blob; width: number; height: number }
  | { id: string; type: 'error'; message: string };

export interface ThumbWorkerRequest {
  id: string;
  filterId: string;
  photoBlob: Blob;
  adjust: PhotoAdjust;
  size: number;
}

export type ThumbWorkerResponse =
  | { id: string; filterId: string; blob: Blob }
  | { id: string; filterId: string; error: string };
