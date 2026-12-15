import { useEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useSearch } from 'wouter';
import {
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  BookmarkCheck,
  Camera,
  Copy,
  Download,
  Eye,
  EyeOff,
  Grid2x2,
  Image as ImageIcon,
  Layers,
  Lock,
  Palette,
  Redo2,
  RotateCcw,
  SlidersHorizontal,
  Sparkles,
  Trash2,
  Type,
  Undo2,
  Unlock,
  Upload,
} from 'lucide-react';
import { ConfirmDialog } from '@/components/feedback/ConfirmDialog';
import { Button } from '@/components/ui/Button';
import { Slider } from '@/components/ui/Slider';
import { COPY } from '@/core/copy/en';
import { applyTemplateToComposition } from '@/core/composition/create';
import { createId } from '@/core/ids';
import { renderCompositionToCanvas } from '@/core/imaging/compositor';
import { FILTERS, createDefaultAdjust } from '@/core/imaging/filters/definitions';
import { STICKER_CATALOG } from '@/core/imaging/overlays';
import { decodeOrientedBitmap } from '@/core/imaging/orientation';
import { getAllTemplates, getTemplateOrDefault } from '@/core/templates/registry';
import type { DateFormat, FontChoice, Layer } from '@/core/types';
import { useHotkeys } from '@/hooks/useHotkeys';
import { requestPersistentStorage } from '@/services/pwa';
import { getComposition, saveCompositionWithPhotos } from '@/services/storage/compositions';
import { getPhotosMap } from '@/services/storage/photos';
import type { PhotoRecord } from '@/services/storage/db';
import { useCompositionStore } from '@/store/composition';
import { useHistoryStore } from '@/store/history';
import { useUiStore } from '@/store/ui';
import { ExportSheet } from './ExportSheet';

type ToolTab = 'looks' | 'adjust' | 'template' | 'style' | 'add' | 'photos';

const TOOL_TABS: Array<{ id: ToolTab; label: string; icon: typeof Sparkles }> = [
  { id: 'looks', label: 'Looks', icon: Sparkles },
  { id: 'adjust', label: 'Adjust', icon: SlidersHorizontal },
  { id: 'template', label: 'Template', icon: Grid2x2 },
  { id: 'style', label: 'Style', icon: Palette },
  { id: 'add', label: 'Add', icon: Type },
  { id: 'photos', label: 'Photos', icon: ImageIcon },
];

const LOOK_SWATCHES: Record<string, string> = {
  original: '#F7F1ED',
  rose: '#E8C9CB',
  porcelain: '#FBF8F5',
  film: '#D9D2C5',
  vintage: '#DFC9B4',
  mono: '#B9B4B2',
  noir: '#342C30',
  flash: '#EDEFF2',
  dream: '#F2DEDF',
  cool: '#C9D8E8',
  golden: '#F4D5A9',
  fade: '#E3DBD7',
};

const BG_SWATCHES = ['#FBF8F5', '#F7F1ED', '#F1E8E1', '#E8C9CB', '#F2DEDF', '#C88F98', '#342C30'];
const FONT_OPTIONS: Array<{ id: FontChoice; label: string }> = [
  { id: 'instrument-serif', label: 'Instrument Serif' },
  { id: 'geist', label: 'Geist Sans' },
  { id: 'geist-mono', label: 'Geist Mono' },
  { id: 'script', label: 'Script' },
  { id: 'condensed', label: 'Condensed' },
  { id: 'handwritten', label: 'Handwritten' },
];

export function Studio() {
  const search = useSearch();
  const [, navigate] = useLocation();
  const params = new URLSearchParams(search);
  const draftId = params.get('draft');

  const store = useCompositionStore();
  const canUndo = useHistoryStore((s) => s.past.length > 0);
  const canRedo = useHistoryStore((s) => s.future.length > 0);
  const pushToast = useUiStore((s) => s.pushToast);

  const [activeTab, setActiveTab] = useState<ToolTab>('looks');
  const [exportOpen, setExportOpen] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);
  const [newText, setNewText] = useState('Little moments');
  const [applyToAll, setApplyToAll] = useState(true);
  const [uploadSlotId, setUploadSlotId] = useState<string | null>(null);
  const [dropTargetSlotId, setDropTargetSlotId] = useState<string | null>(null);

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const slotFileInputRef = useRef<HTMLInputElement>(null);
  const bitmapCacheRef = useRef<Map<string, ImageBitmap>>(new Map());
  const dragLayerRef = useRef<{ layerId: string; active: boolean } | null>(null);

  const composition = store.composition;
  const template = useMemo(
    () => getTemplateOrDefault(composition?.templateId),
    [composition?.templateId],
  );
  const allTemplates = useMemo(() => getAllTemplates(), []);

  useEffect(() => {
    if (!draftId) return;
    let cancelled = false;
    void (async () => {
      const rec = await getComposition(draftId);
      if (cancelled || !rec) return;
      const photoIds = rec.json.slots
        .map((s) => s.photoId)
        .filter((id): id is string => Boolean(id));
      const photos = await getPhotosMap(photoIds);
      if (!cancelled) {
        store.setSession(rec.json, photos);
      }
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [draftId]);

  useEffect(() => {
    if (!composition && !draftId) {
      navigate('/');
    }
  }, [composition, draftId, navigate]);

  useEffect(() => {
    let active = true;
    const decodeAll = async () => {
      for (const [id, rec] of store.photos.entries()) {
        if (!bitmapCacheRef.current.has(id)) {
          try {
            const bmp = await decodeOrientedBitmap(rec.blob, 1600);
            if (active) bitmapCacheRef.current.set(id, bmp);
            else bmp.close();
          } catch {
            // Ignore
          }
        }
      }
      if (active && canvasRef.current && composition) {
        renderPreview();
      }
    };
    void decodeAll();
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [store.photos]);

  const renderPreview = () => {
    const canvas = canvasRef.current;
    if (!canvas || !composition) return;
    const maxEdge = 1200;
    const scale = maxEdge / Math.max(template.canvas.w, template.canvas.h);
    const w = Math.max(1, Math.round(template.canvas.w * scale));
    const h = Math.max(1, Math.round(template.canvas.h * scale));
    renderCompositionToCanvas(canvas, composition, template, bitmapCacheRef.current, {
      targetWidth: w,
      targetHeight: h,
    });
  };

  useEffect(() => {
    renderPreview();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [composition, template]);

  useEffect(() => {
    if (!composition) return;
    const timer = window.setTimeout(async () => {
      const photoList: PhotoRecord[] = Array.from(store.photos.values());
      let thumbBlob: Blob | undefined;
      try {
        const thumbCanvas = document.createElement('canvas');
        const s = 480 / Math.max(template.canvas.w, template.canvas.h);
        renderCompositionToCanvas(thumbCanvas, composition, template, bitmapCacheRef.current, {
          targetWidth: Math.max(1, Math.round(template.canvas.w * s)),
          targetHeight: Math.max(1, Math.round(template.canvas.h * s)),
        });
        thumbBlob = await new Promise<Blob | undefined>((res) =>
          thumbCanvas.toBlob((b) => res(b ?? undefined), 'image/jpeg', 0.8),
        );
      } catch {
        // Ignore
      }
      saveCompositionWithPhotos(composition, 'draft', photoList, thumbBlob).catch(() => { });
    }, 600);
    return () => window.clearTimeout(timer);
  }, [composition, store.photos, template]);

  useEffect(() => {
    const cache = bitmapCacheRef.current;
    return () => {
      for (const bmp of cache.values()) bmp.close();
      cache.clear();
    };
  }, []);

  useHotkeys({
    'mod+z': (e) => {
      e.preventDefault();
      store.undo();
    },
    'mod+shift+z': (e) => {
      e.preventDefault();
      store.redo();
    },
    e: () => setExportOpen(true),
    escape: () => store.selectLayer(null),
    delete: () => {
      if (store.selectedLayerId) store.removeLayer(store.selectedLayerId);
    },
    backspace: () => {
      if (store.selectedLayerId) store.removeLayer(store.selectedLayerId);
    },
    arrowup: (e) => {
      if (!store.selectedLayerId) return;
      e.preventDefault();
      const step = (e.shiftKey ? 10 : 1) / template.canvas.h;
      store.updateLayer(store.selectedLayerId, (l) => ({
        ...l,
        transform: { ...l.transform, y: l.transform.y - step },
      }));
    },
    arrowdown: (e) => {
      if (!store.selectedLayerId) return;
      e.preventDefault();
      const step = (e.shiftKey ? 10 : 1) / template.canvas.h;
      store.updateLayer(store.selectedLayerId, (l) => ({
        ...l,
        transform: { ...l.transform, y: l.transform.y + step },
      }));
    },
    arrowleft: (e) => {
      if (!store.selectedLayerId) return;
      e.preventDefault();
      const step = (e.shiftKey ? 10 : 1) / template.canvas.w;
      store.updateLayer(store.selectedLayerId, (l) => ({
        ...l,
        transform: { ...l.transform, x: l.transform.x - step },
      }));
    },
    arrowright: (e) => {
      if (!store.selectedLayerId) return;
      e.preventDefault();
      const step = (e.shiftKey ? 10 : 1) / template.canvas.w;
      store.updateLayer(store.selectedLayerId, (l) => ({
        ...l,
        transform: { ...l.transform, x: l.transform.x + step },
      }));
    },
  });

  if (!composition) return null;

  const selectedSlot =
    composition.slots.find((s) => s.slotId === store.selectedSlotId) ?? composition.slots[0];
  const selectedLayer = composition.layers.find((l) => l.id === store.selectedLayerId);
  const footerDecor = template.decor.find((d) => d.type === 'text' && d.editable);

  const handleSaveToCreations = async () => {
    store.setSaving(true);
    try {
      const thumbCanvas = document.createElement('canvas');
      const s = 480 / Math.max(template.canvas.w, template.canvas.h);
      renderCompositionToCanvas(thumbCanvas, composition, template, bitmapCacheRef.current, {
        targetWidth: Math.max(1, Math.round(template.canvas.w * s)),
        targetHeight: Math.max(1, Math.round(template.canvas.h * s)),
      });
      const thumbBlob = await new Promise<Blob | undefined>((res) =>
        thumbCanvas.toBlob((b) => res(b ?? undefined), 'image/jpeg', 0.85),
      );
      await saveCompositionWithPhotos(
        composition,
        'saved',
        Array.from(store.photos.values()),
        thumbBlob,
      );
      void requestPersistentStorage();
      pushToast({ kind: 'success', message: COPY.studio.savedToast });
    } catch (err) {
      if (err instanceof Error && err.name === 'QuotaExceededError') {
        pushToast({ kind: 'error', message: COPY.studio.quotaToast });
      } else {
        pushToast({ kind: 'error', message: COPY.studio.saveFailedToast });
      }
    } finally {
      store.setSaving(false);
    }
  };

  const applyFilter = (filterId: typeof FILTERS[number]['id']) => {
    if (applyToAll || !selectedSlot) {
      store.updateComposition((prev) => ({
        ...prev,
        updatedAt: Date.now(),
        slots: prev.slots.map((s) => ({
          ...s,
          adjust: { ...s.adjust, filterId },
        })),
      }));
    } else {
      store.updateSlotAdjust(selectedSlot.slotId, { filterId });
    }
  };

  const assignFileToSlot = async (file: File, targetSlotId: string) => {
    try {
      const bmp = await decodeOrientedBitmap(file, 4096);
      const id = createId('photo');
      const rec: PhotoRecord = {
        id,
        blob: file,
        w: bmp.width,
        h: bmp.height,
        mirrored: false,
        capturedAt: Date.now(),
        source: 'upload',
        compositionIds: [composition.id],
      };
      bmp.close();
      store.setSlotPhoto(targetSlotId, rec);
      store.selectSlot(targetSlotId);
      pushToast({ kind: 'success', message: 'Photo updated.' });
    } catch {
      pushToast({ kind: 'error', message: `Could not decode ${file.name}.` });
    }
  };

  const handleSlotFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    const target = uploadSlotId ?? selectedSlot?.slotId;
    setUploadSlotId(null);
    if (!file || !target) return;
    await assignFileToSlot(file, target);
  };

  const hitTestSlotAtClient = (clientX: number, clientY: number): string | null => {
    const canvas = canvasRef.current;
    if (!canvas) return null;
    const rect = canvas.getBoundingClientRect();
    const nx = ((clientX - rect.left) / rect.width) * template.canvas.w;
    const ny = ((clientY - rect.top) / rect.height) * template.canvas.h;
    const hit = template.slots.find(
      (s) => nx >= s.x && nx <= s.x + s.w && ny >= s.y && ny <= s.y + s.h,
    );
    return hit?.id ?? null;
  };

  const handleCanvasPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const u = (e.clientX - rect.left) / rect.width;
    const v = (e.clientY - rect.top) / rect.height;

    // Check if near a visible unlocked layer
    const hitLayer = [...composition.layers].reverse().find((l) => {
      if (l.hidden || l.locked) return false;
      return Math.abs(l.transform.x - u) < 0.12 && Math.abs(l.transform.y - v) < 0.08;
    });

    if (hitLayer) {
      store.selectLayer(hitLayer.id);
      dragLayerRef.current = { layerId: hitLayer.id, active: true };
      canvas.setPointerCapture(e.pointerId);
      setActiveTab('add');
      return;
    }

    // Otherwise check if clicked a slot
    const nx = u * template.canvas.w;
    const ny = v * template.canvas.h;
    const hitSlot = template.slots.find(
      (s) => nx >= s.x && nx <= s.x + s.w && ny >= s.y && ny <= s.y + s.h,
    );
    if (hitSlot) {
      store.selectSlot(hitSlot.id);
    }
  };

  const handleCanvasPointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!dragLayerRef.current?.active || !canvasRef.current) return;
    const rect = canvasRef.current.getBoundingClientRect();
    const u = Math.max(0.05, Math.min(0.95, (e.clientX - rect.left) / rect.width));
    const v = Math.max(0.05, Math.min(0.95, (e.clientY - rect.top) / rect.height));
    store.updateLayer(
      dragLayerRef.current.layerId,
      (l) => ({ ...l, transform: { ...l.transform, x: u, y: v } }),
      true,
    );
  };

  const handleCanvasPointerUp = () => {
    if (dragLayerRef.current?.active) {
      dragLayerRef.current = null;
    }
  };

  const handleAddText = () => {
    const layer: Layer = {
      id: createId('txt'),
      type: 'text',
      text: newText || 'SNAPIN',
      style: {
        font: 'instrument-serif',
        size: 48,
        weight: 400,
        color: '#342C30',
        align: 'center',
        letterSpacing: 0,
        lineHeight: 1.1,
        opacity: 1,
        shadow: false,
      },
      transform: { x: 0.5, y: 0.5, scale: 1, rotation: 0 },
      locked: false,
      hidden: false,
    };
    store.addLayer(layer);
  };

  const handleAddDate = () => {
    const layer: Layer = {
      id: createId('date'),
      type: 'date',
      format: 'film-orange',
      style: {
        font: 'geist-mono',
        size: 26,
        weight: 500,
        color: '#E67A2E',
        align: 'center',
        letterSpacing: 2,
        lineHeight: 1.1,
        opacity: 0.95,
        shadow: false,
      },
      transform: { x: 0.78, y: 0.9, scale: 1, rotation: 0 },
      locked: false,
      hidden: false,
    };
    store.addLayer(layer);
  };

  const handleAddSticker = (assetId: string) => {
    const layer: Layer = {
      id: createId('stk'),
      type: 'sticker',
      assetId,
      tint: '#C88F98',
      transform: { x: 0.5, y: 0.5, scale: 1, rotation: 0 },
      locked: false,
      hidden: false,
    };
    store.addLayer(layer);
  };

  return (
    <div className="h-dvh w-full max-w-full overflow-hidden flex flex-col bg-ivory-100">
      <input
        ref={slotFileInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => void handleSlotFileUpload(e)}
      />

      {/* Top Studio Bar */}
      <header className="h-14 w-full px-2.5 sm:px-5 border-b border-sand-300 bg-white flex items-center justify-between gap-2 shrink-0 z-30">
        <div className="flex items-center gap-1 min-w-0 flex-1">
          <button
            type="button"
            onClick={() => navigate('/')}
            aria-label="Back to home"
            className="w-9 h-9 shrink-0 rounded-full hover:bg-cream-200 flex items-center justify-center cursor-pointer"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <input
            type="text"
            aria-label="Creation name"
            value={composition.name ?? template.name}
            onChange={(e) =>
              store.updateComposition((prev) => ({ ...prev, name: e.target.value }), true)
            }
            className="min-w-0 w-full max-w-[140px] sm:max-w-[240px] text-[0.875rem] sm:text-[0.9375rem] font-semibold text-cocoa-900 bg-transparent border-none focus:outline-none focus:bg-cream-200/60 px-2 py-1 rounded-lg truncate"
          />
        </div>

        <div className="flex items-center gap-1 sm:gap-2 shrink-0">
          <button
            type="button"
            disabled={!canUndo}
            onClick={() => store.undo()}
            aria-label={COPY.studio.undo}
            title="Undo · ⌘Z"
            className="w-9 h-9 rounded-full hover:bg-cream-200 disabled:opacity-30 flex items-center justify-center cursor-pointer"
          >
            <Undo2 className="w-4 h-4" />
          </button>
          <button
            type="button"
            disabled={!canRedo}
            onClick={() => store.redo()}
            aria-label={COPY.studio.redo}
            title="Redo · ⇧⌘Z"
            className="w-9 h-9 rounded-full hover:bg-cream-200 disabled:opacity-30 flex items-center justify-center cursor-pointer"
          >
            <Redo2 className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => setConfirmReset(true)}
            aria-label={COPY.studio.resetAll}
            title={COPY.studio.resetAll}
            className="w-9 h-9 rounded-full hover:bg-cream-200 cursor-pointer hidden sm:inline-flex items-center justify-center"
          >
            <RotateCcw className="w-4 h-4" />
          </button>
          <button
            type="button"
            disabled={store.saving}
            onClick={() => void handleSaveToCreations()}
            aria-label="Save to My Creations"
            title="Save"
            className="h-9 px-2.5 sm:px-3.5 rounded-full bg-white border border-sand-300 text-cocoa-900 text-[0.8125rem] font-medium inline-flex items-center gap-1.5 hover:bg-ivory-50 cursor-pointer"
          >
            <BookmarkCheck className="w-4 h-4" />
            <span className="hidden sm:inline">Save</span>
          </button>
          <button
            type="button"
            onClick={() => setExportOpen(true)}
            className="h-9 px-3.5 sm:px-4 rounded-full bg-rose-700 text-white text-[0.8125rem] font-medium inline-flex items-center gap-1.5 hover:bg-rose-900 cursor-pointer"
          >
            <Download className="w-4 h-4" />
            <span>{COPY.studio.export}</span>
          </button>
        </div>
      </header>

      {/* Main 3-zone Studio */}
      <div className="flex-1 flex flex-col lg:flex-row overflow-hidden">
        {/* Left tool rail (desktop) */}
        <aside className="hidden lg:flex flex-col items-center w-[76px] border-r border-sand-300 bg-white py-3 gap-1">
          {TOOL_TABS.map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`w-14 py-2.5 rounded-2xl flex flex-col items-center gap-1 text-[0.6875rem] font-medium cursor-pointer transition-colors ${active ? 'bg-blush-200 text-rose-900' : 'text-cocoa-700 hover:bg-cream-200/70'
                  }`}
              >
                <Icon className="w-5 h-5" strokeWidth={1.5} />
                {tab.label}
              </button>
            );
          })}
        </aside>

        {/* Center Canvas */}
        <main
          id="main-content"
          onDragOver={(e) => {
            if (!e.dataTransfer.types.includes('Files')) return;
            e.preventDefault();
            const hit = hitTestSlotAtClient(e.clientX, e.clientY);
            setDropTargetSlotId(hit ?? selectedSlot?.slotId ?? composition.slots[0]?.slotId ?? null);
          }}
          onDragLeave={(e) => {
            if (e.currentTarget === e.target) setDropTargetSlotId(null);
          }}
          onDrop={(e) => {
            e.preventDefault();
            const file = Array.from(e.dataTransfer.files).find(
              (f) => f.type.startsWith('image/') || /\.(jpe?g|png|webp|gif|avif|heic)$/i.test(f.name),
            );
            const target =
              hitTestSlotAtClient(e.clientX, e.clientY) ??
              dropTargetSlotId ??
              selectedSlot?.slotId ??
              composition.slots[0]?.slotId;
            setDropTargetSlotId(null);
            if (file && target) {
              void assignFileToSlot(file, target);
            }
          }}
          className="flex-1 flex flex-col items-center justify-center p-3 sm:p-6 overflow-hidden bg-ivory-100 min-h-0 relative"
        >
          {dropTargetSlotId && (
            <div className="absolute inset-3 z-20 rounded-3xl border-2 border-dashed border-rose-700 bg-blush-200/70 backdrop-blur-[2px] flex items-center justify-center pointer-events-none">
              <div className="glass px-5 py-2.5 rounded-full text-[0.875rem] font-semibold text-rose-900">
                Drop photo into Frame 0{composition.slots.findIndex((s) => s.slotId === dropTargetSlotId) + 1}
              </div>
            </div>
          )}

          <div
            className="transition-transform duration-150 flex items-center justify-center min-h-0"
            style={{ transform: `scale(${store.zoom})` }}
          >
            <canvas
              ref={canvasRef}
              onPointerDown={handleCanvasPointerDown}
              onPointerMove={handleCanvasPointerMove}
              onPointerUp={handleCanvasPointerUp}
              aria-label={`Composition preview using ${template.name}`}
              className="max-h-[36dvh] sm:max-h-[44dvh] lg:max-h-[72dvh] max-w-full w-auto rounded-lg shadow-[var(--sh-strip)] bg-white cursor-pointer touch-none object-contain"
            />
          </div>

          {/* Single Compact Selected-Frame & Zoom Pill */}
          {selectedSlot && (
            <div className="mt-2.5 inline-flex items-center gap-1 rounded-full glass px-2.5 py-1 text-[0.75rem] max-w-full overflow-x-auto shrink-0">
              <span className="font-mono-meta text-rose-700 px-1.5 whitespace-nowrap">
                0{composition.slots.indexOf(selectedSlot) + 1}/0{composition.slots.length}
              </span>
              <button
                type="button"
                onClick={() => {
                  setUploadSlotId(selectedSlot.slotId);
                  slotFileInputRef.current?.click();
                }}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-rose-700 text-white font-medium hover:bg-rose-900 cursor-pointer whitespace-nowrap"
              >
                <Upload className="w-3 h-3" />
                Upload
              </button>
              <button
                type="button"
                onClick={() =>
                  navigate(
                    `/booth?template=${composition.templateId}&slot=${composition.slots.indexOf(selectedSlot)}`,
                  )
                }
                className="inline-flex items-center gap-1 px-2 py-1 rounded-full hover:bg-cream-200 text-cocoa-900 cursor-pointer whitespace-nowrap"
              >
                <Camera className="w-3 h-3" />
                Retake
              </button>
              <button
                type="button"
                onClick={() =>
                  store.updateSlotAdjust(selectedSlot.slotId, {
                    flipH: !selectedSlot.adjust.flipH,
                  })
                }
                className="px-2 py-1 rounded-full hover:bg-cream-200 text-cocoa-900 cursor-pointer whitespace-nowrap"
              >
                Mirror
              </button>
              <span className="hidden sm:inline-block w-px h-4 bg-sand-300 mx-0.5" />
              <div className="hidden sm:inline-flex items-center gap-0.5 font-mono">
                <button
                  type="button"
                  onClick={() => store.setZoom(store.zoom - 0.15)}
                  aria-label="Zoom out"
                  className="px-2 py-0.5 rounded-full hover:bg-cream-200 cursor-pointer"
                >
                  −
                </button>
                <button
                  type="button"
                  onClick={() => store.setZoom(1)}
                  aria-label="Reset zoom"
                  className="px-1.5 py-0.5 rounded-full hover:bg-cream-200 cursor-pointer tabular-nums"
                >
                  {Math.round(store.zoom * 100)}%
                </button>
                <button
                  type="button"
                  onClick={() => store.setZoom(store.zoom + 0.15)}
                  aria-label="Zoom in"
                  className="px-2 py-0.5 rounded-full hover:bg-cream-200 cursor-pointer"
                >
                  +
                </button>
              </div>
            </div>
          )}
        </main>

        {/* Mobile tool dock */}
        <div className="lg:hidden flex items-center gap-1 overflow-x-auto px-3 py-2 border-t border-sand-300 bg-white">
          {TOOL_TABS.map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`px-3 py-2 rounded-full flex items-center gap-1.5 text-[0.75rem] font-medium shrink-0 cursor-pointer ${active ? 'bg-rose-700 text-white' : 'bg-cream-200/70 text-cocoa-700'
                  }`}
              >
                <Icon className="w-4 h-4" />
                {tab.label}
              </button>
            );
          })}
        </div>

        {/* Right Inspector */}
        <aside className="w-full lg:w-[340px] border-t lg:border-t-0 lg:border-l border-sand-300 bg-white p-4 overflow-y-auto overflow-x-hidden h-[38dvh] sm:h-[40dvh] lg:h-auto lg:max-h-[calc(100dvh-56px)] shrink-0">
          {activeTab === 'looks' && (
            <div className="flex flex-col gap-4">
              <div className="flex items-center justify-between">
                <h2 className="text-[0.9375rem] font-semibold m-0">Twelve Looks</h2>
                <label className="inline-flex items-center gap-1.5 text-[0.75rem] text-cocoa-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={applyToAll}
                    onChange={(e) => setApplyToAll(e.target.checked)}
                    className="accent-rose-700"
                  />
                  All frames
                </label>
              </div>
              {selectedSlot && (
                <Slider
                  label="Intensity"
                  value={selectedSlot.adjust.filterIntensity}
                  defaultValue={100}
                  min={0}
                  max={100}
                  onChange={(v) =>
                    store.updateSlotAdjust(selectedSlot.slotId, { filterIntensity: v }, true)
                  }
                  onCommit={(v) =>
                    store.updateSlotAdjust(selectedSlot.slotId, { filterIntensity: v }, false)
                  }
                  formatValue={(v) => `${v}%`}
                />
              )}
              <div className="grid grid-cols-3 gap-2">
                {FILTERS.map((f) => {
                  const active = selectedSlot?.adjust.filterId === f.id;
                  return (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => applyFilter(f.id)}
                      className={`p-2 rounded-2xl border text-center cursor-pointer transition-all flex flex-col items-center gap-1.5 ${
                        active
                          ? 'bg-blush-200 border-rose-700 text-rose-900 font-semibold'
                          : 'bg-ivory-50 border-sand-300 text-cocoa-900 hover:bg-cream-200'
                      }`}
                    >
                      <span
                        className="w-7 h-7 rounded-full border border-black/10 shrink-0"
                        style={{ backgroundColor: LOOK_SWATCHES[f.id] ?? '#F7F1ED' }}
                      />
                      <span className="text-[0.75rem] block">{f.name}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {activeTab === 'adjust' && selectedSlot && (
            <div className="flex flex-col gap-3">
              <div className="flex items-center justify-between">
                <h2 className="text-[0.9375rem] font-semibold m-0">
                  Adjust · Frame 0{composition.slots.indexOf(selectedSlot) + 1}
                </h2>
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => {
                      const baseAdj = structuredClone(selectedSlot.adjust);
                      store.updateComposition((prev) => ({
                        ...prev,
                        slots: prev.slots.map((s) => ({ ...s, adjust: structuredClone(baseAdj) })),
                      }));
                      pushToast({ kind: 'info', message: 'Applied to all frames.' });
                    }}
                    className="text-[0.75rem] text-cocoa-700 hover:underline cursor-pointer"
                  >
                    Apply all
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      store.updateSlotAdjust(
                        selectedSlot.slotId,
                        createDefaultAdjust(selectedSlot.adjust.filterId),
                      )
                    }
                    className="text-[0.75rem] text-rose-700 hover:underline cursor-pointer"
                  >
                    {COPY.studio.resetPhoto}
                  </button>
                </div>
              </div>
              <Slider
                label="Exposure"
                value={selectedSlot.adjust.exposure}
                min={-2}
                max={2}
                step={0.05}
                onChange={(v) => store.updateSlotAdjust(selectedSlot.slotId, { exposure: v }, true)}
                onCommit={(v) => store.updateSlotAdjust(selectedSlot.slotId, { exposure: v }, false)}
                formatValue={(v) => `${v > 0 ? '+' : ''}${v.toFixed(2)}`}
              />
              <Slider
                label="Brightness"
                value={selectedSlot.adjust.brightness}
                min={-100}
                max={100}
                onChange={(v) => store.updateSlotAdjust(selectedSlot.slotId, { brightness: v }, true)}
                onCommit={(v) => store.updateSlotAdjust(selectedSlot.slotId, { brightness: v }, false)}
              />
              <Slider
                label="Contrast"
                value={selectedSlot.adjust.contrast}
                min={-100}
                max={100}
                onChange={(v) => store.updateSlotAdjust(selectedSlot.slotId, { contrast: v }, true)}
                onCommit={(v) => store.updateSlotAdjust(selectedSlot.slotId, { contrast: v }, false)}
              />
              <Slider
                label="Highlights"
                value={selectedSlot.adjust.highlights}
                min={-100}
                max={100}
                onChange={(v) => store.updateSlotAdjust(selectedSlot.slotId, { highlights: v }, true)}
                onCommit={(v) => store.updateSlotAdjust(selectedSlot.slotId, { highlights: v }, false)}
              />
              <Slider
                label="Shadows"
                value={selectedSlot.adjust.shadows}
                min={-100}
                max={100}
                onChange={(v) => store.updateSlotAdjust(selectedSlot.slotId, { shadows: v }, true)}
                onCommit={(v) => store.updateSlotAdjust(selectedSlot.slotId, { shadows: v }, false)}
              />
              <Slider
                label="Saturation"
                value={selectedSlot.adjust.saturation}
                min={-100}
                max={100}
                onChange={(v) => store.updateSlotAdjust(selectedSlot.slotId, { saturation: v }, true)}
                onCommit={(v) => store.updateSlotAdjust(selectedSlot.slotId, { saturation: v }, false)}
              />
              <Slider
                label="Temperature"
                value={selectedSlot.adjust.temperature}
                min={-100}
                max={100}
                onChange={(v) => store.updateSlotAdjust(selectedSlot.slotId, { temperature: v }, true)}
                onCommit={(v) => store.updateSlotAdjust(selectedSlot.slotId, { temperature: v }, false)}
              />
              <Slider
                label="Tint"
                value={selectedSlot.adjust.tint}
                min={-100}
                max={100}
                onChange={(v) => store.updateSlotAdjust(selectedSlot.slotId, { tint: v }, true)}
                onCommit={(v) => store.updateSlotAdjust(selectedSlot.slotId, { tint: v }, false)}
              />
              <Slider
                label="Sharpen"
                value={selectedSlot.adjust.sharpen}
                min={0}
                max={100}
                onChange={(v) => store.updateSlotAdjust(selectedSlot.slotId, { sharpen: v }, true)}
                onCommit={(v) => store.updateSlotAdjust(selectedSlot.slotId, { sharpen: v }, false)}
              />
              <Slider
                label="Blur"
                value={selectedSlot.adjust.blur}
                min={0}
                max={20}
                step={0.5}
                onChange={(v) => store.updateSlotAdjust(selectedSlot.slotId, { blur: v }, true)}
                onCommit={(v) => store.updateSlotAdjust(selectedSlot.slotId, { blur: v }, false)}
              />
              <Slider
                label="Grain"
                value={selectedSlot.adjust.grain}
                min={0}
                max={100}
                onChange={(v) => store.updateSlotAdjust(selectedSlot.slotId, { grain: v }, true)}
                onCommit={(v) => store.updateSlotAdjust(selectedSlot.slotId, { grain: v }, false)}
              />
              <Slider
                label="Vignette"
                value={selectedSlot.adjust.vignette}
                min={0}
                max={100}
                onChange={(v) => store.updateSlotAdjust(selectedSlot.slotId, { vignette: v }, true)}
                onCommit={(v) => store.updateSlotAdjust(selectedSlot.slotId, { vignette: v }, false)}
              />
              <Slider
                label="Rotate"
                value={selectedSlot.adjust.rotate}
                min={-180}
                max={180}
                onChange={(v) => store.updateSlotAdjust(selectedSlot.slotId, { rotate: v }, true)}
                onCommit={(v) => store.updateSlotAdjust(selectedSlot.slotId, { rotate: v }, false)}
                formatValue={(v) => `${v}°`}
              />
            </div>
          )}

          {activeTab === 'template' && (
            <div className="flex flex-col gap-3">
              <h2 className="text-[0.9375rem] font-semibold m-0">Templates ({allTemplates.length})</h2>
              <div className="grid grid-cols-2 gap-2">
                {allTemplates.map((tpl) => {
                  const active = tpl.id === composition.templateId;
                  return (
                    <button
                      key={tpl.id}
                      type="button"
                      onClick={() =>
                        store.updateComposition((prev) => applyTemplateToComposition(prev, tpl))
                      }
                      className={`p-2.5 rounded-2xl border text-left cursor-pointer transition-all ${active
                        ? 'bg-blush-200 border-rose-700 text-rose-900'
                        : 'bg-ivory-50 border-sand-300 text-cocoa-900 hover:bg-cream-200'
                        }`}
                    >
                      <div className="h-16 rounded-xl bg-white/80 border border-sand-300/60 mb-2 flex items-center justify-center p-1.5">
                        <svg
                          viewBox={`0 0 ${tpl.canvas.w} ${tpl.canvas.h}`}
                          className="max-h-full max-w-full"
                          aria-hidden="true"
                        >
                          <rect
                            width={tpl.canvas.w}
                            height={tpl.canvas.h}
                            rx="12"
                            fill={tpl.background.type === 'solid' ? tpl.background.color : '#F7F1ED'}
                            stroke="#E7DCD8"
                            strokeWidth="6"
                          />
                          {tpl.slots.map((s) => (
                            <rect
                              key={s.id}
                              x={s.x}
                              y={s.y}
                              width={s.w}
                              height={s.h}
                              rx={s.radius ?? 8}
                              fill="#C88F98"
                              opacity="0.55"
                            />
                          ))}
                        </svg>
                      </div>
                      <div className="text-[0.8125rem] font-semibold truncate">{tpl.name}</div>
                      <div className="font-mono-meta text-cocoa-500 mt-0.5">
                        {tpl.slots.length} {tpl.slots.length === 1 ? 'slot' : 'slots'}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {activeTab === 'style' && (
            <div className="flex flex-col gap-4">
              <h2 className="text-[0.9375rem] font-semibold m-0">Paper & Style</h2>

              {/* Solid vs Gradient */}
              <div className="flex gap-1 bg-cream-200 rounded-full p-1">
                {(['solid', 'gradient'] as const).map((mode) => (
                  <button
                    key={mode}
                    type="button"
                    onClick={() =>
                      store.updateComposition((prev) => ({
                        ...prev,
                        canvas: {
                          ...prev.canvas,
                          background:
                            mode === 'solid'
                              ? {
                                type: 'solid',
                                color:
                                  prev.canvas.background.type === 'solid'
                                    ? prev.canvas.background.color
                                    : prev.canvas.background.from,
                              }
                              : {
                                type: 'gradient',
                                from:
                                  prev.canvas.background.type === 'solid'
                                    ? prev.canvas.background.color
                                    : prev.canvas.background.from,
                                to: '#E8C9CB',
                                angle: 160,
                              },
                        },
                      }))
                    }
                    className={`flex-1 py-1.5 rounded-full text-[0.75rem] font-medium capitalize cursor-pointer ${composition.canvas.background.type === mode
                      ? 'bg-white text-cocoa-900 shadow-xs'
                      : 'text-cocoa-700'
                      }`}
                  >
                    {mode}
                  </button>
                ))}
              </div>

              {composition.canvas.background.type === 'solid' ? (
                <div>
                  <span className="font-mono-meta text-cocoa-700 block mb-2">Background Color</span>
                  <div className="flex flex-wrap items-center gap-2">
                    {BG_SWATCHES.map((hex) => (
                      <button
                        key={hex}
                        type="button"
                        aria-label={`Color ${hex}`}
                        onClick={() =>
                          store.updateComposition((prev) => ({
                            ...prev,
                            canvas: { ...prev.canvas, background: { type: 'solid', color: hex } },
                          }))
                        }
                        className="w-8 h-8 rounded-full border border-sand-300 cursor-pointer"
                        style={{ backgroundColor: hex }}
                      />
                    ))}
                    <input
                      type="color"
                      aria-label="Custom background color"
                      value={composition.canvas.background.color}
                      onChange={(e) =>
                        store.updateComposition((prev) => ({
                          ...prev,
                          canvas: {
                            ...prev.canvas,
                            background: { type: 'solid', color: e.target.value },
                          },
                        }))
                      }
                      className="w-8 h-8 rounded-full border border-sand-300 cursor-pointer p-0 overflow-hidden"
                    />
                  </div>
                </div>
              ) : (
                <div className="space-y-3">
                  <div className="flex items-center gap-4">
                    <label className="flex items-center gap-2 text-[0.8125rem]">
                      From
                      <input
                        type="color"
                        value={composition.canvas.background.from}
                        onChange={(e) =>
                          store.updateComposition((prev) => ({
                            ...prev,
                            canvas: {
                              ...prev.canvas,
                              background:
                                prev.canvas.background.type === 'gradient'
                                  ? { ...prev.canvas.background, from: e.target.value }
                                  : { type: 'gradient', from: e.target.value, to: '#E8C9CB', angle: 160 },
                            },
                          }))
                        }
                      />
                    </label>
                    <label className="flex items-center gap-2 text-[0.8125rem]">
                      To
                      <input
                        type="color"
                        value={composition.canvas.background.to}
                        onChange={(e) =>
                          store.updateComposition((prev) => ({
                            ...prev,
                            canvas: {
                              ...prev.canvas,
                              background:
                                prev.canvas.background.type === 'gradient'
                                  ? { ...prev.canvas.background, to: e.target.value }
                                  : { type: 'gradient', from: '#F7F1ED', to: e.target.value, angle: 160 },
                            },
                          }))
                        }
                      />
                    </label>
                  </div>
                  <Slider
                    label="Gradient angle"
                    value={composition.canvas.background.angle}
                    defaultValue={160}
                    min={0}
                    max={360}
                    onChange={(v) =>
                      store.updateComposition(
                        (prev) => ({
                          ...prev,
                          canvas: {
                            ...prev.canvas,
                            background:
                              prev.canvas.background.type === 'gradient'
                                ? { ...prev.canvas.background, angle: v }
                                : prev.canvas.background,
                          },
                        }),
                        true,
                      )
                    }
                    formatValue={(v) => `${v}°`}
                  />
                </div>
              )}

              <div>
                <span className="font-mono-meta text-cocoa-700 block mb-1.5">Paper Texture</span>
                <div className="flex gap-1 bg-cream-200 rounded-full p-1">
                  {(['none', 'grain', 'linen'] as const).map((tex) => (
                    <button
                      key={tex}
                      type="button"
                      onClick={() =>
                        store.updateComposition((prev) => ({
                          ...prev,
                          canvas: { ...prev.canvas, texture: tex },
                        }))
                      }
                      className={`flex-1 py-1.5 rounded-full text-[0.75rem] font-medium capitalize cursor-pointer ${composition.canvas.texture === tex
                        ? 'bg-white text-cocoa-900 shadow-xs'
                        : 'text-cocoa-700'
                        }`}
                    >
                      {tex}
                    </button>
                  ))}
                </div>
              </div>

              <Slider
                label="Corner radius"
                value={composition.canvas.radius}
                defaultValue={8}
                min={0}
                max={48}
                onChange={(v) =>
                  store.updateComposition(
                    (prev) => ({ ...prev, canvas: { ...prev.canvas, radius: v } }),
                    true,
                  )
                }
                onCommit={(v) =>
                  store.updateComposition(
                    (prev) => ({ ...prev, canvas: { ...prev.canvas, radius: v } }),
                    false,
                  )
                }
              />

              <label className="flex items-center justify-between text-[0.875rem] text-cocoa-900 cursor-pointer">
                <span>Frame shadow</span>
                <input
                  type="checkbox"
                  checked={composition.canvas.shadow}
                  onChange={(e) =>
                    store.updateComposition((prev) => ({
                      ...prev,
                      canvas: { ...prev.canvas, shadow: e.target.checked },
                    }))
                  }
                  className="accent-rose-700"
                />
              </label>

              {footerDecor && footerDecor.type === 'text' && (
                <div className="pt-2 border-t border-sand-300">
                  <label className="font-mono-meta text-cocoa-700 block mb-1.5">
                    Template Caption
                    <input
                      type="text"
                      maxLength={32}
                      value={
                        typeof composition.templateOverrides[`decor.${footerDecor.id}.text`] === 'string'
                          ? (composition.templateOverrides[`decor.${footerDecor.id}.text`] as string)
                          : footerDecor.text
                      }
                      onChange={(e) =>
                        store.updateComposition(
                          (prev) => ({
                            ...prev,
                            templateOverrides: {
                              ...prev.templateOverrides,
                              [`decor.${footerDecor.id}.text`]: e.target.value,
                            },
                          }),
                          true,
                        )
                      }
                      className="mt-1.5 w-full h-10 px-3 rounded-xl border border-sand-300 bg-ivory-50 text-[0.875rem] font-sans text-cocoa-900 normal-case tracking-normal"
                    />
                  </label>
                </div>
              )}
            </div>
          )}

          {activeTab === 'add' && (
            <div className="flex flex-col gap-4">
              <h2 className="text-[0.9375rem] font-semibold m-0">Overlays & Layers</h2>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={newText}
                  onChange={(e) => setNewText(e.target.value)}
                  placeholder="Add note..."
                  className="flex-1 h-10 px-3 rounded-xl border border-sand-300 bg-ivory-50 text-[0.875rem]"
                />
                <Button variant="primary" size="sm" onClick={handleAddText}>
                  Add text
                </Button>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <Button variant="secondary" size="sm" onClick={handleAddDate}>
                  Date stamp
                </Button>
                {STICKER_CATALOG.map((stk) => (
                  <Button
                    key={stk.id}
                    variant="secondary"
                    size="sm"
                    onClick={() => handleAddSticker(stk.id)}
                  >
                    {stk.label}
                  </Button>
                ))}
              </div>

              {selectedLayer && (
                <div className="rounded-2xl bg-ivory-100 p-3 border border-sand-300 flex flex-col gap-3">
                  <div className="flex items-center justify-between">
                    <span className="font-mono-meta text-rose-700">
                      Selected {selectedLayer.type}
                    </span>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => store.reorderLayer(selectedLayer.id, 'up')}
                        aria-label="Bring layer forward"
                        className="p-1 text-cocoa-700 hover:text-cocoa-900 cursor-pointer"
                      >
                        <ArrowUp className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => store.reorderLayer(selectedLayer.id, 'down')}
                        aria-label="Send layer backward"
                        className="p-1 text-cocoa-700 hover:text-cocoa-900 cursor-pointer"
                      >
                        <ArrowDown className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          store.addLayer({
                            ...structuredClone(selectedLayer),
                            id: createId(selectedLayer.type),
                            transform: {
                              ...selectedLayer.transform,
                              x: Math.min(0.9, selectedLayer.transform.x + 0.05),
                              y: Math.min(0.9, selectedLayer.transform.y + 0.05),
                            },
                          })
                        }
                        aria-label="Duplicate layer"
                        className="p-1 text-cocoa-700 hover:text-cocoa-900 cursor-pointer"
                      >
                        <Copy className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => store.removeLayer(selectedLayer.id)}
                        aria-label="Delete layer"
                        className="text-danger p-1 cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  {selectedLayer.type === 'text' && (
                    <input
                      type="text"
                      aria-label="Edit text"
                      value={selectedLayer.text}
                      onChange={(e) =>
                        store.updateLayer(
                          selectedLayer.id,
                          (l) => (l.type === 'text' ? { ...l, text: e.target.value } : l),
                          true,
                        )
                      }
                      className="h-9 px-3 rounded-xl border border-sand-300 bg-white text-[0.875rem]"
                    />
                  )}

                  {selectedLayer.type === 'date' && (
                    <select
                      aria-label="Date format"
                      value={selectedLayer.format}
                      onChange={(e) =>
                        store.updateLayer(selectedLayer.id, (l) =>
                          l.type === 'date' ? { ...l, format: e.target.value as DateFormat } : l,
                        )
                      }
                      className="h-9 px-3 rounded-xl border border-sand-300 bg-white text-[0.8125rem]"
                    >
                      <option value="film-orange">Film Orange ('26 12 15)</option>
                      <option value="DD.MM.YY">Numeric (15.12.26)</option>
                      <option value="MMM DD, YYYY">Editorial (Dec 15, 2026)</option>
                    </select>
                  )}

                  {(selectedLayer.type === 'text' || selectedLayer.type === 'date') && (
                    <div className="grid grid-cols-2 gap-2">
                      <select
                        aria-label="Font family"
                        value={selectedLayer.style.font}
                        onChange={(e) =>
                          store.updateLayer(selectedLayer.id, (l) =>
                            l.type === 'text' || l.type === 'date'
                              ? { ...l, style: { ...l.style, font: e.target.value as FontChoice } }
                              : l,
                          )
                        }
                        className="h-9 px-2 rounded-xl border border-sand-300 bg-white text-[0.8125rem]"
                      >
                        {FONT_OPTIONS.map((f) => (
                          <option key={f.id} value={f.id}>
                            {f.label}
                          </option>
                        ))}
                      </select>

                      <label className="flex items-center justify-between px-2.5 h-9 rounded-xl border border-sand-300 bg-white text-[0.8125rem]">
                        Color
                        <input
                          type="color"
                          value={selectedLayer.style.color}
                          onChange={(e) =>
                            store.updateLayer(selectedLayer.id, (l) =>
                              l.type === 'text' || l.type === 'date'
                                ? { ...l, style: { ...l.style, color: e.target.value } }
                                : l,
                            )
                          }
                        />
                      </label>
                    </div>
                  )}

                  {(selectedLayer.type === 'text' || selectedLayer.type === 'date') && (
                    <div className="flex gap-1 bg-white border border-sand-300 rounded-full p-1">
                      {(['none', 'pill', 'tape', 'night'] as const).map((badge) => (
                        <button
                          key={badge}
                          type="button"
                          onClick={() =>
                            store.updateLayer(selectedLayer.id, (l) =>
                              l.type === 'text' || l.type === 'date'
                                ? { ...l, style: { ...l.style, badge } }
                                : l,
                            )
                          }
                          className={`flex-1 py-1 rounded-full text-[0.7rem] font-medium capitalize cursor-pointer ${(selectedLayer.style.badge ?? 'none') === badge
                            ? 'bg-rose-700 text-white'
                            : 'text-cocoa-700'
                            }`}
                        >
                          {badge}
                        </button>
                      ))}
                    </div>
                  )}

                  {(selectedLayer.type === 'text' || selectedLayer.type === 'date') && (
                    <Slider
                      label="Text size"
                      value={selectedLayer.style.size}
                      defaultValue={48}
                      min={16}
                      max={120}
                      onChange={(v) =>
                        store.updateLayer(
                          selectedLayer.id,
                          (l) =>
                            l.type === 'text' || l.type === 'date'
                              ? { ...l, style: { ...l.style, size: v } }
                              : l,
                          true,
                        )
                      }
                      onCommit={(v) =>
                        store.updateLayer(
                          selectedLayer.id,
                          (l) =>
                            l.type === 'text' || l.type === 'date'
                              ? { ...l, style: { ...l.style, size: v } }
                              : l,
                          false,
                        )
                      }
                      formatValue={(v) => `${v}px`}
                    />
                  )}

                  {selectedLayer.type === 'sticker' && (
                    <label className="flex items-center justify-between px-2.5 h-9 rounded-xl border border-sand-300 bg-white text-[0.8125rem]">
                      Sticker tint
                      <input
                        type="color"
                        value={selectedLayer.tint ?? '#C88F98'}
                        onChange={(e) =>
                          store.updateLayer(selectedLayer.id, (l) =>
                            l.type === 'sticker' ? { ...l, tint: e.target.value } : l,
                          )
                        }
                      />
                    </label>
                  )}

                  <Slider
                    label="Scale"
                    value={selectedLayer.transform.scale}
                    defaultValue={1}
                    min={0.4}
                    max={2.5}
                    step={0.05}
                    onChange={(v) =>
                      store.updateLayer(
                        selectedLayer.id,
                        (l) => ({ ...l, transform: { ...l.transform, scale: v } }),
                        true,
                      )
                    }
                    onCommit={(v) =>
                      store.updateLayer(
                        selectedLayer.id,
                        (l) => ({ ...l, transform: { ...l.transform, scale: v } }),
                        false,
                      )
                    }
                    formatValue={(v) => `${v.toFixed(2)}×`}
                  />
                  <Slider
                    label="Rotation"
                    value={selectedLayer.transform.rotation}
                    defaultValue={0}
                    min={-180}
                    max={180}
                    onChange={(v) =>
                      store.updateLayer(
                        selectedLayer.id,
                        (l) => ({ ...l, transform: { ...l.transform, rotation: v } }),
                        true,
                      )
                    }
                    onCommit={(v) =>
                      store.updateLayer(
                        selectedLayer.id,
                        (l) => ({ ...l, transform: { ...l.transform, rotation: v } }),
                        false,
                      )
                    }
                    formatValue={(v) => `${v}°`}
                  />
                </div>
              )}

              {composition.layers.length > 0 && (
                <ul className="list-none p-0 m-0 flex flex-col gap-1.5">
                  {composition.layers.map((layer) => (
                    <li
                      key={layer.id}
                      className={`flex items-center justify-between px-3 py-2 rounded-xl border ${store.selectedLayerId === layer.id
                        ? 'bg-blush-200 border-rose-700'
                        : 'bg-ivory-50 border-sand-300'
                        }`}
                    >
                      <button
                        type="button"
                        onClick={() => store.selectLayer(layer.id)}
                        className="flex items-center gap-2 text-left text-[0.8125rem] font-medium flex-1 cursor-pointer truncate"
                      >
                        <Layers className="w-3.5 h-3.5 text-cocoa-500 shrink-0" />
                        <span className="truncate">
                          {layer.type === 'text'
                            ? layer.text
                            : layer.type === 'date'
                              ? 'Date stamp'
                              : layer.assetId}
                        </span>
                      </button>
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() =>
                            store.updateLayer(layer.id, (l) => ({ ...l, hidden: !l.hidden }))
                          }
                          aria-label={layer.hidden ? 'Show layer' : 'Hide layer'}
                          className="p-1 text-cocoa-500 hover:text-cocoa-900 cursor-pointer"
                        >
                          {layer.hidden ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            store.updateLayer(layer.id, (l) => ({ ...l, locked: !l.locked }))
                          }
                          aria-label={layer.locked ? 'Unlock layer' : 'Lock layer'}
                          className="p-1 text-cocoa-500 hover:text-cocoa-900 cursor-pointer"
                        >
                          {layer.locked ? <Lock className="w-3.5 h-3.5" /> : <Unlock className="w-3.5 h-3.5" />}
                        </button>
                        <button
                          type="button"
                          onClick={() => store.removeLayer(layer.id)}
                          aria-label="Remove layer"
                          className="p-1 text-cocoa-500 hover:text-danger cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}

          {activeTab === 'photos' && (
            <div className="flex flex-col gap-3">
              <h2 className="text-[0.9375rem] font-semibold m-0">Slot Photos</h2>
              <p className="text-[0.8125rem] text-cocoa-700 m-0">
                Upload, replace, swap, mirror, or retake any frame.
              </p>
              <div className="flex flex-col gap-2">
                {composition.slots.map((slot, idx) => {
                  const nextSlot = composition.slots[(idx + 1) % composition.slots.length];
                  return (
                    <div
                      key={slot.slotId}
                      className={`p-3 rounded-2xl border flex flex-col gap-2 ${store.selectedSlotId === slot.slotId
                        ? 'bg-blush-200 border-rose-700'
                        : 'bg-ivory-50 border-sand-300'
                        }`}
                    >
                      <div className="flex items-center justify-between">
                        <button
                          type="button"
                          onClick={() => store.selectSlot(slot.slotId)}
                          className="text-[0.875rem] font-semibold text-left cursor-pointer"
                        >
                          Frame 0{idx + 1}
                        </button>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() =>
                              store.updateSlotAdjust(slot.slotId, { flipH: !slot.adjust.flipH })
                            }
                            className="text-[0.75rem] px-2.5 py-1 rounded-full bg-white border border-sand-300 cursor-pointer"
                          >
                            Mirror
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              store.updateSlotAdjust(slot.slotId, {
                                rotate: (slot.adjust.rotate + 90) % 360,
                              })
                            }
                            className="text-[0.75rem] px-2.5 py-1 rounded-full bg-white border border-sand-300 cursor-pointer"
                          >
                            90°
                          </button>
                        </div>
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            setUploadSlotId(slot.slotId);
                            slotFileInputRef.current?.click();
                          }}
                          className="inline-flex items-center gap-1 text-[0.75rem] px-2.5 py-1 rounded-full bg-white border border-sand-300 hover:bg-cream-200 cursor-pointer"
                        >
                          <Upload className="w-3 h-3" />
                          Upload
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            navigate(`/booth?template=${composition.templateId}&slot=${idx}`)
                          }
                          className="inline-flex items-center gap-1 text-[0.75rem] px-2.5 py-1 rounded-full bg-white border border-sand-300 hover:bg-cream-200 cursor-pointer"
                        >
                          <Camera className="w-3 h-3" />
                          Retake
                        </button>
                        {composition.slots.length > 1 && nextSlot && (
                          <button
                            type="button"
                            onClick={() => store.swapSlots(slot.slotId, nextSlot.slotId)}
                            className="text-[0.75rem] px-2.5 py-1 rounded-full bg-white border border-sand-300 hover:bg-cream-200 cursor-pointer"
                          >
                            Swap next
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </aside>
      </div>

      <ExportSheet open={exportOpen} onClose={() => setExportOpen(false)} />

      <ConfirmDialog
        open={confirmReset}
        title={COPY.studio.resetConfirmTitle}
        body={COPY.studio.resetConfirmBody}
        confirmLabel="Reset"
        destructive
        onConfirm={() => {
          store.updateComposition((prev) => ({
            ...prev,
            layers: [],
            slots: prev.slots.map((s) => ({ ...s, adjust: createDefaultAdjust('original') })),
          }));
          setConfirmReset(false);
        }}
        onCancel={() => setConfirmReset(false)}
      />
    </div>
  );
}
