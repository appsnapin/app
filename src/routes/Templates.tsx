import { useMemo, useState } from 'react';
import { useLocation } from 'wouter';
import { Heart, Search } from 'lucide-react';
import { filterTemplates, getAllTemplates } from '@/core/templates/registry';
import type { TemplateCategory } from '@/core/types';
import { useSettingsStore } from '@/store/settings';

const CATEGORIES: Array<{ id: TemplateCategory | 'all'; label: string }> = [
  { id: 'all', label: 'All' },
  { id: 'strip-vertical', label: 'Strips' },
  { id: 'grid-4', label: 'Grids' },
  { id: 'polaroid', label: 'Polaroid' },
  { id: 'editorial', label: 'Editorial' },
  { id: 'scrapbook', label: 'Scrapbook' },
  { id: 'occasion', label: 'Occasion' },
];

export function Templates() {
  const [, navigate] = useLocation();
  const [category, setCategory] = useState<TemplateCategory | 'all'>('all');
  const [query, setQuery] = useState('');
  const favorites = useSettingsStore((s) => s.favoriteTemplates);
  const toggleFavorite = useSettingsStore((s) => s.toggleFavoriteTemplate);

  const all = useMemo(() => getAllTemplates(), []);
  const filtered = useMemo(
    () => filterTemplates(all, { category, query }),
    [all, category, query],
  );

  return (
    <main id="main-content" className="max-w-6xl mx-auto px-4 sm:px-6 pt-8 pb-28 lg:pb-16">
      <div className="flex flex-wrap items-end justify-between gap-4 mb-6">
        <div>
          <p className="font-mono-meta text-cocoa-500 mb-1">FRAMES WITH A POINT OF VIEW</p>
          <h1 className="font-display text-4xl sm:text-5xl text-cocoa-900 m-0">Templates</h1>
        </div>
        <div className="relative w-full sm:w-64">
          <Search className="w-4 h-4 text-cocoa-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search templates..."
            aria-label="Search templates"
            className="w-full h-11 pl-10 pr-4 rounded-full bg-white border border-sand-300 text-[0.875rem]"
          />
        </div>
      </div>

      <div className="flex items-center gap-2 overflow-x-auto pb-4 mb-6">
        {CATEGORIES.map((c) => (
          <button
            key={c.id}
            type="button"
            onClick={() => setCategory(c.id)}
            className={`px-4 py-2 rounded-full text-[0.8125rem] font-medium shrink-0 cursor-pointer transition-colors ${
              category === c.id
                ? 'bg-rose-700 text-white'
                : 'bg-white border border-sand-300 text-cocoa-700 hover:bg-blush-200/50'
            }`}
          >
            {c.label}
          </button>
        ))}
      </div>

      {filtered.length === 0 ? (
        <p className="text-cocoa-700 py-12 text-center">Nothing matches that filter yet.</p>
      ) : (
        <ul className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4 list-none p-0 m-0">
          {filtered.map((tpl) => {
            const isFav = favorites.includes(tpl.id);
            return (
              <li
                key={tpl.id}
                className="rounded-[24px] bg-white border border-sand-300 p-4 flex flex-col justify-between hover:shadow-md transition-shadow"
              >
                <div>
                  <div className="flex items-center justify-between mb-3">
                    <span className="font-mono-meta text-cocoa-500">
                      {tpl.slots.length} {tpl.slots.length === 1 ? 'slot' : 'slots'}
                    </span>
                    <button
                      type="button"
                      onClick={() => toggleFavorite(tpl.id)}
                      aria-label={isFav ? `Unfavorite ${tpl.name}` : `Favorite ${tpl.name}`}
                      className="p-1.5 rounded-full hover:bg-blush-200 cursor-pointer"
                    >
                      <Heart
                        className={`w-4 h-4 ${isFav ? 'fill-rose-700 text-rose-700' : 'text-cocoa-500'}`}
                      />
                    </button>
                  </div>
                  {/* Mini layout preview */}
                  <div
                    className="w-full h-36 rounded-xl border border-sand-300/70 mb-3 relative overflow-hidden flex items-center justify-center p-2"
                    style={{
                      background:
                        tpl.background.type === 'solid'
                          ? tpl.background.color
                          : `linear-gradient(160deg, ${tpl.background.from}, ${tpl.background.to})`,
                    }}
                  >
                    <svg
                      viewBox={`0 0 ${tpl.canvas.w} ${tpl.canvas.h}`}
                      className="max-h-full max-w-full"
                      aria-hidden="true"
                    >
                      {tpl.slots.map((s) => (
                        <rect
                          key={s.id}
                          x={s.x}
                          y={s.y}
                          width={s.w}
                          height={s.h}
                          rx={s.radius ?? 8}
                          fill="#E8C9CB"
                        />
                      ))}
                    </svg>
                  </div>
                  <h2 className="text-[0.9375rem] font-semibold text-cocoa-900 m-0">{tpl.name}</h2>
                </div>

                <button
                  type="button"
                  onClick={() =>
                    navigate(`/booth?template=${tpl.id}&shots=${tpl.constraints.minShots}`)
                  }
                  className="mt-4 w-full h-10 rounded-full bg-blush-200 text-rose-900 text-[0.8125rem] font-semibold hover:bg-blush-300 cursor-pointer"
                >
                  Use template
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </main>
  );
}
