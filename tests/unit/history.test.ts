import { describe, expect, it } from 'vitest';
import { pushHistory, redoHistory, undoHistory } from '@/core/composition/commands';
import { createComposition } from '@/core/composition/create';
import { getTemplateOrDefault } from '@/core/templates/registry';

describe('history commands', () => {
  it('undoes and redoes 30 edits cleanly', () => {
    const tpl = getTemplateOrDefault('strip-v-classic');
    const initial = createComposition(tpl, ['p1', 'p2', 'p3', 'p4']);
    let state = { past: [], present: initial, future: [] } as ReturnType<typeof pushHistory>;

    for (let i = 1; i <= 30; i++) {
      state = pushHistory(state, { ...state.present!, name: `edit-${i}` });
    }
    expect(state.present?.name).toBe('edit-30');

    for (let i = 0; i < 30; i++) {
      state = undoHistory(state);
    }
    expect(state.present?.name).toBeUndefined();

    for (let i = 0; i < 30; i++) {
      state = redoHistory(state);
    }
    expect(state.present?.name).toBe('edit-30');
  });
});
