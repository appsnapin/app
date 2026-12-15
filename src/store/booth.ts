import { create } from 'zustand';
import type { ModeId, TemplateId } from '@/core/types';

export interface CapturedShot {
  id: string;
  blob: Blob;
  previewUrl: string;
  w: number;
  h: number;
  mirrored: boolean;
  capturedAt: number;
  source: 'camera' | 'upload';
}

export type BoothPhase =
  | 'idle'
  | 'live'
  | 'countdown'
  | 'capturing'
  | 'between-shots'
  | 'review';

interface BoothStore {
  modeId: ModeId;
  templateId: TemplateId;
  targetShots: number;
  retakeSlotIndex: number | null;
  phase: BoothPhase;
  countdownValue: number;
  shots: CapturedShot[];
  flashActive: boolean;
  initSession: (opts: {
    modeId: ModeId;
    templateId: TemplateId;
    targetShots: number;
    retakeSlotIndex?: number | null;
  }) => void;
  setPhase: (phase: BoothPhase) => void;
  setCountdownValue: (n: number) => void;
  setFlashActive: (v: boolean) => void;
  addShot: (shot: CapturedShot) => void;
  replaceShotAt: (index: number, shot: CapturedShot) => void;
  removeShot: (id: string) => void;
  reorderShots: (fromIdx: number, toIdx: number) => void;
  clearShots: () => void;
}

export const useBoothStore = create<BoothStore>((set) => ({
  modeId: 'strip-classic',
  templateId: 'strip-v-classic',
  targetShots: 4,
  retakeSlotIndex: null,
  phase: 'idle',
  countdownValue: 0,
  shots: [],
  flashActive: false,
  initSession: ({ modeId, templateId, targetShots, retakeSlotIndex = null }) =>
    set((state) => {
      if (retakeSlotIndex === null) {
        state.shots.forEach((s) => URL.revokeObjectURL(s.previewUrl));
      }
      return {
        modeId,
        templateId,
        targetShots,
        retakeSlotIndex,
        phase: 'idle',
        shots: retakeSlotIndex === null ? [] : state.shots,
      };
    }),
  setPhase: (phase) => set({ phase }),
  setCountdownValue: (countdownValue) => set({ countdownValue }),
  setFlashActive: (flashActive) => set({ flashActive }),
  addShot: (shot) => set((s) => ({ shots: [...s.shots, shot] })),
  replaceShotAt: (index, shot) =>
    set((s) => {
      const next = [...s.shots];
      const old = next[index];
      if (old) URL.revokeObjectURL(old.previewUrl);
      next[index] = shot;
      return { shots: next };
    }),
  removeShot: (id) =>
    set((s) => {
      const target = s.shots.find((sh) => sh.id === id);
      if (target) URL.revokeObjectURL(target.previewUrl);
      return { shots: s.shots.filter((sh) => sh.id !== id) };
    }),
  reorderShots: (fromIdx, toIdx) =>
    set((s) => {
      const next = [...s.shots];
      const [moved] = next.splice(fromIdx, 1);
      if (moved) next.splice(toIdx, 0, moved);
      return { shots: next };
    }),
  clearShots: () =>
    set((s) => {
      s.shots.forEach((sh) => URL.revokeObjectURL(sh.previewUrl));
      return { shots: [], phase: 'idle' };
    }),
}));
