import { create } from 'zustand';
import type { Composition, Layer, PhotoAdjust, PhotoId } from '@/core/types';
import type { PhotoRecord } from '@/services/storage/db';
import { useHistoryStore } from './history';

interface CompositionStore {
  composition: Composition | null;
  photos: Map<PhotoId, PhotoRecord>;
  selectedSlotId: string | null;
  selectedLayerId: string | null;
  zoom: number;
  saving: boolean;
  setSession: (comp: Composition, photos: Map<PhotoId, PhotoRecord>) => void;
  updateComposition: (
    updater: (prev: Composition) => Composition,
    coalesce?: boolean,
  ) => void;
  updateSlotAdjust: (
    slotId: string,
    patch: Partial<PhotoAdjust>,
    coalesce?: boolean,
  ) => void;
  swapSlots: (slotIdA: string, slotIdB: string) => void;
  setSlotPhoto: (slotId: string, photo: PhotoRecord) => void;
  addLayer: (layer: Layer) => void;
  updateLayer: (layerId: string, updater: (l: Layer) => Layer, coalesce?: boolean) => void;
  removeLayer: (layerId: string) => void;
  reorderLayer: (layerId: string, dir: 'up' | 'down') => void;
  selectSlot: (slotId: string | null) => void;
  selectLayer: (layerId: string | null) => void;
  setZoom: (zoom: number) => void;
  setSaving: (saving: boolean) => void;
  undo: () => void;
  redo: () => void;
}

export const useCompositionStore = create<CompositionStore>((set, get) => ({
  composition: null,
  photos: new Map(),
  selectedSlotId: null,
  selectedLayerId: null,
  zoom: 1,
  saving: false,
  setSession: (comp, photos) => {
    useHistoryStore.getState().setInitial(comp);
    set({
      composition: comp,
      photos,
      selectedSlotId: comp.slots[0]?.slotId ?? null,
      selectedLayerId: null,
      zoom: 1,
    });
  },
  updateComposition: (updater, coalesce = false) => {
    const current = get().composition;
    if (!current) return;
    const next = updater(current);
    const committed = useHistoryStore.getState().commit(next, coalesce);
    set({ composition: committed });
  },
  updateSlotAdjust: (slotId, patch, coalesce = false) => {
    get().updateComposition(
      (prev) => ({
        ...prev,
        updatedAt: Date.now(),
        slots: prev.slots.map((s) =>
          s.slotId === slotId ? { ...s, adjust: { ...s.adjust, ...patch } } : s,
        ),
      }),
      coalesce,
    );
  },
  swapSlots: (slotIdA, slotIdB) => {
    get().updateComposition((prev) => {
      const a = prev.slots.find((s) => s.slotId === slotIdA);
      const b = prev.slots.find((s) => s.slotId === slotIdB);
      if (!a || !b) return prev;
      return {
        ...prev,
        updatedAt: Date.now(),
        slots: prev.slots.map((s) => {
          if (s.slotId === slotIdA) return { ...s, photoId: b.photoId };
          if (s.slotId === slotIdB) return { ...s, photoId: a.photoId };
          return s;
        }),
      };
    });
  },
  setSlotPhoto: (slotId, photo) => {
    set((state) => {
      const nextMap = new Map(state.photos);
      nextMap.set(photo.id, photo);
      return { photos: nextMap };
    });
    get().updateComposition((prev) => ({
      ...prev,
      updatedAt: Date.now(),
      slots: prev.slots.map((s) =>
        s.slotId === slotId ? { ...s, photoId: photo.id } : s,
      ),
    }));
  },
  addLayer: (layer) => {
    get().updateComposition((prev) => ({
      ...prev,
      updatedAt: Date.now(),
      layers: [...prev.layers, layer],
    }));
    set({ selectedLayerId: layer.id, selectedSlotId: null });
  },
  updateLayer: (layerId, updater, coalesce = false) => {
    get().updateComposition(
      (prev) => ({
        ...prev,
        updatedAt: Date.now(),
        layers: prev.layers.map((l) => (l.id === layerId ? updater(l) : l)),
      }),
      coalesce,
    );
  },
  removeLayer: (layerId) => {
    get().updateComposition((prev) => ({
      ...prev,
      updatedAt: Date.now(),
      layers: prev.layers.filter((l) => l.id !== layerId),
    }));
    set((s) => ({
      selectedLayerId: s.selectedLayerId === layerId ? null : s.selectedLayerId,
    }));
  },
  reorderLayer: (layerId, dir) => {
    get().updateComposition((prev) => {
      const idx = prev.layers.findIndex((l) => l.id === layerId);
      if (idx === -1) return prev;
      const target = dir === 'up' ? idx + 1 : idx - 1;
      if (target < 0 || target >= prev.layers.length) return prev;
      const next = [...prev.layers];
      const [item] = next.splice(idx, 1);
      if (item) next.splice(target, 0, item);
      return { ...prev, updatedAt: Date.now(), layers: next };
    });
  },
  selectSlot: (slotId) => set({ selectedSlotId: slotId, selectedLayerId: null }),
  selectLayer: (layerId) => set({ selectedLayerId: layerId, selectedSlotId: null }),
  setZoom: (zoom) => set({ zoom: Math.min(2, Math.max(0.25, zoom)) }),
  setSaving: (saving) => set({ saving }),
  undo: () => {
    const prev = useHistoryStore.getState().undo();
    if (prev) set({ composition: prev });
  },
  redo: () => {
    const next = useHistoryStore.getState().redo();
    if (next) set({ composition: next });
  },
}));
