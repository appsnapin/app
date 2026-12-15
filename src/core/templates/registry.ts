import type { TemplateCategory, TemplateId, TemplateV1 } from '../types';
import { TemplateV1Schema } from './schema';

const modules = import.meta.glob<{ default: unknown }>('./data/*.json', { eager: true });

const BUILTIN_TEMPLATES: TemplateV1[] = Object.values(modules)
  .map((mod) => TemplateV1Schema.parse(mod.default) as TemplateV1)
  .sort((a, b) => a.name.localeCompare(b.name));

const TEMPLATE_MAP = new Map<TemplateId, TemplateV1>(
  BUILTIN_TEMPLATES.map((t) => [t.id, t]),
);

export function getAllTemplates(userTemplates: TemplateV1[] = []): TemplateV1[] {
  return [...BUILTIN_TEMPLATES, ...userTemplates];
}

export function getTemplateById(
  id: TemplateId,
  userTemplates: TemplateV1[] = [],
): TemplateV1 | undefined {
  return TEMPLATE_MAP.get(id) ?? userTemplates.find((t) => t.id === id);
}

export function getTemplateOrDefault(
  id: TemplateId | null | undefined,
  userTemplates: TemplateV1[] = [],
): TemplateV1 {
  if (id) {
    const found = getTemplateById(id, userTemplates);
    if (found) return found;
  }
  return TEMPLATE_MAP.get('strip-v-classic') ?? BUILTIN_TEMPLATES[0]!;
}

export function filterTemplates(
  templates: TemplateV1[],
  opts: { category?: TemplateCategory | 'all'; query?: string; shots?: number | null },
): TemplateV1[] {
  const q = opts.query?.trim().toLowerCase() ?? '';
  return templates.filter((t) => {
    if (opts.category && opts.category !== 'all' && t.category !== opts.category) {
      return false;
    }
    if (opts.shots && (opts.shots < t.constraints.minShots || opts.shots > t.constraints.maxShots)) {
      return false;
    }
    if (q) {
      const hay = `${t.name} ${t.category} ${t.tags.join(' ')}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });
}
