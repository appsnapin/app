import { useEffect, useState } from 'react';
import { Link, useLocation, useRoute } from 'wouter';
import { ArrowLeft, Edit3, Trash2 } from 'lucide-react';
import { ConfirmDialog } from '@/components/feedback/ConfirmDialog';
import { Button } from '@/components/ui/Button';
import { COPY } from '@/core/copy/en';
import { deleteComposition, getComposition, getThumb } from '@/services/storage/compositions';
import type { CompositionRecord } from '@/services/storage/db';

export function CreationDetail() {
  const [, params] = useRoute('/creations/:id');
  const [, navigate] = useLocation();
  const [record, setRecord] = useState<CompositionRecord | null>(null);
  const [thumbUrl, setThumbUrl] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);

  useEffect(() => {
    if (!params?.id) return;
    let url: string | null = null;
    void getComposition(params.id).then(async (rec) => {
      if (!rec) return;
      setRecord(rec);
      const blob = await getThumb(rec.id);
      if (blob) {
        url = URL.createObjectURL(blob);
        setThumbUrl(url);
      }
    });
    return () => {
      if (url) URL.revokeObjectURL(url);
    };
  }, [params?.id]);

  if (!record) {
    return (
      <main id="main-content" className="max-w-3xl mx-auto px-4 py-16 text-center">
        <h1 className="font-display text-3xl text-cocoa-900">Creation not found</h1>
        <Link href="/creations" className="text-rose-700 underline">
          Back to My Creations
        </Link>
      </main>
    );
  }

  return (
    <main id="main-content" className="max-w-4xl mx-auto px-4 sm:px-6 pt-8 pb-28 lg:pb-16">
      <Link
        href="/creations"
        className="inline-flex items-center gap-2 text-[0.875rem] text-cocoa-700 hover:text-cocoa-900 no-underline mb-6"
      >
        <ArrowLeft className="w-4 h-4" />
        Back to My Creations
      </Link>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-8 items-start">
        <div className="rounded-[24px] bg-white border border-sand-300 p-4 flex items-center justify-center min-h-[320px]">
          {thumbUrl ? (
            <img
              src={thumbUrl}
              alt={record.name || record.json.templateId}
              className="max-h-[480px] rounded-xl shadow-md object-contain"
            />
          ) : (
            <span className="font-mono-meta text-cocoa-500">{record.json.templateId}</span>
          )}
        </div>

        <div className="flex flex-col gap-4">
          <h1 className="font-display text-4xl text-cocoa-900 m-0">
            {record.name || record.json.templateId}
          </h1>
          <p className="font-mono-meta text-cocoa-500 m-0">
            Updated {new Date(record.updatedAt).toLocaleString()}
          </p>
          <div className="flex flex-wrap gap-3 pt-4">
            <Button
              variant="primary"
              size="md"
              onClick={() => navigate(`/studio?draft=${record.id}`)}
            >
              <Edit3 className="w-4 h-4" />
              Edit in Studio
            </Button>
            <Button variant="danger" size="md" onClick={() => setConfirmDelete(true)}>
              <Trash2 className="w-4 h-4" />
              Delete
            </Button>
          </div>
        </div>
      </div>

      <ConfirmDialog
        open={confirmDelete}
        title={COPY.creations.deleteConfirmTitle}
        body={COPY.creations.deleteConfirmBody}
        confirmLabel="Delete"
        destructive
        onConfirm={() => {
          void deleteComposition(record.id).then(() => navigate('/creations'));
        }}
        onCancel={() => setConfirmDelete(false)}
      />
    </main>
  );
}
