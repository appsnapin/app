import { useEffect, useState } from 'react';
import { Link } from 'wouter';
import { Camera, Trash2 } from 'lucide-react';
import { ConfirmDialog } from '@/components/feedback/ConfirmDialog';
import { Button } from '@/components/ui/Button';
import { COPY } from '@/core/copy/en';
import { useStorageEstimate } from '@/hooks/useStorageEstimate';
import {
  deleteComposition,
  getThumb,
  listCompositions,
} from '@/services/storage/compositions';
import type { CompositionRecord } from '@/services/storage/db';
import { useUiStore } from '@/store/ui';

type FilterKind = 'all' | 'saved' | 'draft';

export function Creations() {
  const [items, setItems] = useState<CompositionRecord[]>([]);
  const [thumbs, setThumbs] = useState<Map<string, string>>(new Map());
  const [filter, setFilter] = useState<FilterKind>('all');
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [confirmClearDrafts, setConfirmClearDrafts] = useState(false);
  const storage = useStorageEstimate();
  const pushToast = useUiStore((s) => s.pushToast);

  const load = async () => {
    const list = await listCompositions(filter === 'all' ? undefined : filter);
    setItems(list);
    const urls = new Map<string, string>();
    for (const c of list) {
      const blob = await getThumb(c.id);
      if (blob) urls.set(c.id, URL.createObjectURL(blob));
    }
    setThumbs(urls);
  };

  useEffect(() => {
    void load();
    return () => {
      thumbs.forEach((u) => URL.revokeObjectURL(u));
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filter]);

  const draftCount = items.filter((i) => i.status === 'draft').length;

  const handleClearDrafts = async () => {
    const drafts = await listCompositions('draft');
    for (const d of drafts) {
      await deleteComposition(d.id);
    }
    setConfirmClearDrafts(false);
    pushToast({ kind: 'info', message: `Deleted ${drafts.length} drafts.` });
    void load();
  };

  return (
    <main id="main-content" className="max-w-6xl mx-auto px-4 sm:px-6 pt-8 pb-28 lg:pb-16">
      <div className="flex flex-wrap items-end justify-between gap-4 mb-6">
        <div>
          <p className="font-mono-meta text-cocoa-500 mb-1">ON THIS DEVICE</p>
          <h1 className="font-display text-4xl sm:text-5xl text-cocoa-900 m-0">
            {COPY.creations.title}
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {(['all', 'saved', 'draft'] as const).map((k) => (
            <button
              key={k}
              type="button"
              onClick={() => setFilter(k)}
              className={`px-4 py-2 rounded-full text-[0.8125rem] font-medium capitalize cursor-pointer border ${
                filter === k
                  ? 'bg-rose-700 text-white border-rose-700'
                  : 'bg-white text-cocoa-700 border-sand-300'
              }`}
            >
              {k === 'draft' ? 'Drafts' : k === 'saved' ? 'Saved' : 'All'}
            </button>
          ))}
          {draftCount > 0 && (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setConfirmClearDrafts(true)}
              className="text-danger hover:bg-danger/10"
            >
              <Trash2 className="w-4 h-4" />
              Clear drafts
            </Button>
          )}
        </div>
      </div>

      {storage.percent >= 80 && (
        <div
          role="status"
          className="mb-6 rounded-2xl bg-warning/10 border border-warning/30 px-4 py-3 text-[0.875rem] text-cocoa-900"
        >
          Storage is {storage.percent}% full. Consider exporting a backup in Settings.
        </div>
      )}

      {items.length === 0 ? (
        <div className="rounded-[32px] bg-white border border-sand-300 p-10 text-center max-w-md mx-auto mt-8">
          <h2 className="font-display text-3xl text-cocoa-900 m-0 mb-2">
            {COPY.creations.emptyTitle}
          </h2>
          <p className="text-[0.9375rem] text-cocoa-700 m-0 mb-6">{COPY.creations.emptyBody}</p>
          <Link href="/booth" className="no-underline">
            <Button variant="primary" size="md">
              <Camera className="w-4 h-4" />
              {COPY.creations.openBooth}
            </Button>
          </Link>
        </div>
      ) : (
        <ul className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4 list-none p-0 m-0">
          {items.map((item) => {
            const thumb = thumbs.get(item.id);
            const href =
              item.status === 'draft' ? `/studio?draft=${item.id}` : `/creations/${item.id}`;
            return (
              <li
                key={item.id}
                className="rounded-[24px] bg-white border border-sand-300 overflow-hidden flex flex-col"
              >
                <Link
                  href={href}
                  className="aspect-[4/5] bg-cream-200 flex items-center justify-center overflow-hidden no-underline relative"
                >
                  {thumb ? (
                    <img
                      src={thumb}
                      alt={item.name || item.json.templateId}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <span className="font-mono-meta text-cocoa-500">{item.json.templateId}</span>
                  )}
                  <span className="absolute top-2.5 left-2.5 font-mono-meta px-2 py-0.5 rounded-full bg-white/90 text-cocoa-900">
                    {item.status}
                  </span>
                </Link>
                <div className="p-3 flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-[0.875rem] font-semibold text-cocoa-900 m-0 truncate">
                      {item.name || item.json.templateId}
                    </p>
                    <p className="font-mono-meta text-cocoa-500 m-0">
                      {new Date(item.updatedAt).toLocaleDateString()}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setDeleteId(item.id)}
                    aria-label={`Delete ${item.name || item.json.templateId}`}
                    title="Delete"
                    className="p-2 rounded-full text-cocoa-500 hover:text-danger hover:bg-danger/10 cursor-pointer shrink-0"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      <ConfirmDialog
        open={Boolean(deleteId)}
        title={COPY.creations.deleteConfirmTitle}
        body={COPY.creations.deleteConfirmBody}
        confirmLabel="Delete"
        destructive
        onConfirm={() => {
          if (deleteId) {
            void deleteComposition(deleteId).then(() => {
              setDeleteId(null);
              pushToast({ kind: 'info', message: 'Deleted.' });
              void load();
            });
          }
        }}
        onCancel={() => setDeleteId(null)}
      />

      <ConfirmDialog
        open={confirmClearDrafts}
        title="Clear all drafts?"
        body="This will delete all unsaved drafts from this device."
        confirmLabel="Clear drafts"
        destructive
        onConfirm={() => void handleClearDrafts()}
        onCancel={() => setConfirmClearDrafts(false)}
      />
    </main>
  );
}
