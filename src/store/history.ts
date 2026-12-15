import { create } from 'zustand';
import type { Composition } from '@/core/types';
import { pushHistory, redoHistory, undoHistory, type HistoryState } from '@/core/composition/commands';

interface HistoryStore extends HistoryState {
  setInitial: (comp: Composition) => void;
  commit: (next: Composition, coalesce?: boolean) => Composition;
  undo: () => Composition | null;
  redo: () => Composition | null;
  clear: () => void;
}

export const useHistoryStore = create<HistoryStore>((set, get) => ({
  past: [],
  present: null,
  future: [],
  setInitial: (comp) => set({ past: [], present: structuredClone(comp), future: [] }),
  commit: (next, coalesce = false) => {
    const nextState = pushHistory(get(), next, coalesce);
    set(nextState);
    return nextState.present!;
  },
  undo: () => {
    const nextState = undoHistory(get());
    set(nextState);
    return nextState.present;
  },
  redo: () => {
    const nextState = redoHistory(get());
    set(nextState);
    return nextState.present;
  },
  clear: () => set({ past: [], present: null, future: [] }),
}));
