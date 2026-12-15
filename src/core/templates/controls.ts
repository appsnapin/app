import type { Composition, TemplateV1 } from '../types';

export function applyTemplateOverride(
  composition: Composition,
  key: string,
  value: unknown,
): Composition {
  const next: Composition = {
    ...composition,
    templateOverrides: {
      ...composition.templateOverrides,
      [key]: value,
    },
    updatedAt: Date.now(),
  };

  if (key === 'background.color' && typeof value === 'string') {
    next.canvas = {
      ...next.canvas,
      background: { type: 'solid', color: value },
    };
  } else if (key === 'canvas.border' && typeof value === 'number') {
    next.canvas = {
      ...next.canvas,
      border: value,
    };
  }
  return next;
}

export function getTemplateOverrideValue(
  composition: Composition,
  template: TemplateV1,
  key: string,
): unknown {
  if (key in composition.templateOverrides) {
    return composition.templateOverrides[key];
  }
  if (key === 'background.color' && composition.canvas.background.type === 'solid') {
    return composition.canvas.background.color;
  }
  if (key === 'canvas.border') {
    return composition.canvas.border;
  }
  if (key.startsWith('decor.') && key.endsWith('.text')) {
    const decorId = key.split('.')[1];
    const found = template.decor.find((d) => d.id === decorId && d.type === 'text');
    if (found && found.type === 'text') return found.text;
  }
  return undefined;
}
