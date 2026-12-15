import type { Composition } from '../types';

export interface HistoryState {
  past: Composition[];
  present: Composition | null;
  future: Composition[];
}

const MAX_HISTORY = 100;

export function pushHistory(
  state: HistoryState,
  next: Composition,
  coalesce = false,
): HistoryState {
  if (!state.present) {
    return { past: [], present: structuredClone(next), future: [] };
  }
  if (coalesce && state.past.length > 0) {
    return {
      past: state.past,
      present: structuredClone(next),
      future: [],
    };
  }
  const nextPast = [...state.past, structuredClone(state.present)].slice(-MAX_HISTORY);
  return {
    past: nextPast,
    present: structuredClone(next),
    future: [],
  };
}

export function undoHistory(state: HistoryState): HistoryState {
  if (state.past.length === 0 || !state.present) return state;
  const previous = state.past[state.past.length - 1]!;
  return {
    past: state.past.slice(0, -1),
    present: structuredClone(previous),
    future: [structuredClone(state.present), ...state.future].slice(0, MAX_HISTORY),
  };
}

export function redoHistory(state: HistoryState): HistoryState {
  if (state.future.length === 0 || !state.present) return state;
  const next = state.future[0]!;
  return {
    past: [...state.past, structuredClone(state.present)].slice(-MAX_HISTORY),
    present: structuredClone(next),
    future: state.future.slice(1),
  };
}
