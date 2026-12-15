import { useEffect, useRef, useState } from 'react';
import { Link, useLocation } from 'wouter';
import { motion } from 'motion/react';
import { ArrowRight, Camera, Sparkles, Trash2, Upload, Wand2 } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { COPY } from '@/core/copy/en';
import { createComposition } from '@/core/composition/create';
import { createId } from '@/core/ids';
import { decodeOrientedBitmap } from '@/core/imaging/orientation';
import { CAPTURE_MODES } from '@/core/modes/modes';
import { getTemplateOrDefault } from '@/core/templates/registry';
import {
  deleteComposition,
  listCompositions,
  saveCompositionWithPhotos,
} from '@/services/storage/compositions';
import type { CompositionRecord, PhotoRecord } from '@/services/storage/db';
import { useCompositionStore } from '@/store/composition';
import { useSettingsStore } from '@/store/settings';
import { useUiStore } from '@/store/ui';

export function Home() {
  const [, navigate] = useLocation();
  const onboarded = useSettingsStore((s) => s.onboarded);
  const updateSettings = useSettingsStore((s) => s.update);
  const setSession = useCompositionStore((s) => s.setSession);
  const pushToast = useUiStore((s) => s.pushToast);

  const [recentDrafts, setRecentDrafts] = useState<CompositionRecord[]>([]);
  const [showOnboarding, setShowOnboarding] = useState(!onboarded);
  const [loadingSample, setLoadingSample] = useState(false);
  const [isDraggingFiles, setIsDraggingFiles] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const cameraSupported =
    typeof navigator !== 'undefined' && Boolean(navigator.mediaDevices?.getUserMedia);

  const loadDrafts = () => {
    listCompositions('draft')
      .then((list) => setRecentDrafts(list.slice(0, 6)))
      .catch(() => {});
  };

  useEffect(() => {
    loadDrafts();
  }, []);

  const handleDeleteDraft = async (e: React.MouseEvent, id: string) => {
    e.preventDefault();
    e.stopPropagation();
    await deleteComposition(id);
    setRecentDrafts((prev) => prev.filter((d) => d.id !== id));
    pushToast({ kind: 'info', message: 'Draft deleted.' });
  };

  const handleTrySample = async () => {
    setLoadingSample(true);
    try {
      const urls = [
        '/samples/sample-01.jpg',
        '/samples/sample-02.jpg',
        '/samples/sample-03.jpg',
        '/samples/sample-04.jpg',
      ];
      const records: PhotoRecord[] = [];
      const photoMap = new Map<string, PhotoRecord>();

      for (const u of urls) {
        const res = await fetch(u);
        const blob = await res.blob();
        const bmp = await decodeOrientedBitmap(blob, 1600);
        const id = createId('photo');
        const rec: PhotoRecord = {
          id,
          blob,
          w: bmp.width,
          h: bmp.height,
          mirrored: false,
          capturedAt: Date.now(),
          source: 'upload',
          compositionIds: [],
        };
        bmp.close();
        records.push(rec);
        photoMap.set(id, rec);
      }

      const template = getTemplateOrDefault('strip-v-classic');
      const comp = createComposition(
        template,
        records.map((r) => r.id),
        { filterId: 'rose', name: 'Sample Strip' },
      );
      await saveCompositionWithPhotos(comp, 'draft', records).catch(() => {});
      setSession(comp, photoMap);
      navigate('/studio');
    } catch {
      pushToast({ kind: 'error', message: 'Could not load sample session.' });
    } finally {
      setLoadingSample(false);
    }
  };

  const processUploadedFiles = async (files: File[]) => {
    const imageFiles = files.filter((f) => f.type.startsWith('image/') || /\.(jpe?g|png|webp|gif|avif|heic)$/i.test(f.name));
    if (imageFiles.length === 0) return;
    const records: PhotoRecord[] = [];
    const photoMap = new Map<string, PhotoRecord>();

    for (const file of imageFiles.slice(0, 9)) {
      try {
        const bmp = await decodeOrientedBitmap(file, 4096);
        const w = bmp.width;
        const h = bmp.height;
        bmp.close();

        const id = createId('photo');
        const rec: PhotoRecord = {
          id,
          blob: file,
          w,
          h,
          mirrored: false,
          capturedAt: Date.now(),
          source: 'upload',
          compositionIds: [],
        };
        records.push(rec);
        photoMap.set(id, rec);
      } catch {
        pushToast({
          kind: 'error',
          message: `Could not decode ${file.name}. Try JPEG, PNG, or WebP.`,
        });
      }
    }

    if (records.length === 0) return;

    const templateId =
      records.length === 1
        ? 'portrait-clean'
        : records.length === 2
          ? 'duo-side'
          : records.length === 3
            ? 'strip-v-mini3'
            : 'strip-v-classic';

    const template = getTemplateOrDefault(templateId);
    const comp = createComposition(
      template,
      records.map((r) => r.id),
    );
    try {
      await saveCompositionWithPhotos(comp, 'draft', records);
    } catch {
      // Proceed in-memory
    }
    setSession(comp, photoMap);
    navigate('/studio');
  };

  const handleUploadFiles = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files ? Array.from(e.target.files) : [];
    e.target.value = '';
    await processUploadedFiles(files);
  };

  return (
    <main
      id="main-content"
      onDragOver={(e) => {
        e.preventDefault();
        setIsDraggingFiles(true);
      }}
      onDragLeave={(e) => {
        if (e.currentTarget === e.target) setIsDraggingFiles(false);
      }}
      onDrop={(e) => {
        e.preventDefault();
        setIsDraggingFiles(false);
        const files = Array.from(e.dataTransfer.files);
        void processUploadedFiles(files);
      }}
      className="max-w-6xl mx-auto px-4 sm:px-6 pt-8 pb-28 lg:pb-16 relative"
    >
      {isDraggingFiles && (
        <div className="fixed inset-0 z-50 bg-blush-200/85 backdrop-blur-sm border-4 border-dashed border-rose-700 m-4 rounded-[32px] flex flex-col items-center justify-center pointer-events-none">
          <Upload className="w-10 h-10 text-rose-900 mb-3" />
          <p className="font-display text-4xl text-rose-900 m-0">Drop photos to open Studio</p>
          <p className="text-cocoa-700 text-[0.9375rem] mt-1">Up to 9 images · JPEG, PNG, WebP</p>
        </div>
      )}
      {!cameraSupported && (
        <div
          role="status"
          className="mb-6 rounded-2xl bg-blush-200 border border-rose-400/40 px-4 py-3 text-[0.875rem] text-cocoa-900 flex flex-wrap items-center justify-between gap-3"
        >
          <span>{COPY.home.unsupportedBanner}</span>
          <Button variant="secondary" size="sm" onClick={() => fileInputRef.current?.click()}>
            <Upload className="w-4 h-4" />
            {COPY.home.uploadInstead}
          </Button>
        </div>
      )}

      {showOnboarding && (
        <section
          aria-label="Welcome"
          className="mb-10 rounded-[32px] bg-white border border-sand-300 p-6 sm:p-8 shadow-sm"
        >
          <div className="flex flex-wrap items-start justify-between gap-4 mb-6">
            <div>
              <p className="font-mono-meta text-rose-700 mb-1">SNAPIN BOOTH</p>
              <h2 className="font-display text-3xl sm:text-4xl text-cocoa-900 m-0">
                {COPY.onboarding.title}
              </h2>
              <p className="text-cocoa-700 text-[0.9375rem] mt-1 mb-0">
                {COPY.onboarding.subtitle}
              </p>
            </div>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                updateSettings({ onboarded: true });
                setShowOnboarding(false);
              }}
            >
              {COPY.onboarding.skip}
            </Button>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
            {COPY.onboarding.cards.map((c) => (
              <div key={c.title} className="rounded-2xl bg-ivory-100 p-4 border border-sand-300/60">
                <h3 className="text-[1rem] font-semibold text-cocoa-900 m-0 mb-1">{c.title}</h3>
                <p className="text-[0.875rem] text-cocoa-700 m-0">{c.body}</p>
              </div>
            ))}
          </div>
          <Button
            variant="primary"
            size="md"
            onClick={() => {
              updateSettings({ onboarded: true });
              setShowOnboarding(false);
            }}
          >
            <Sparkles className="w-4 h-4" />
            {COPY.onboarding.start}
          </Button>
        </section>
      )}

      <div className="flex flex-wrap items-end justify-between gap-4 mb-6">
        <div>
          <p className="font-mono-meta text-cocoa-500 mb-1">STEP IN · SNAP IN</p>
          <h1 className="font-display text-4xl sm:text-5xl text-cocoa-900 m-0">
            {COPY.home.title}
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            multiple
            className="hidden"
            onChange={(e) => void handleUploadFiles(e)}
          />
          <Button
            variant="ghost"
            size="md"
            loading={loadingSample}
            onClick={() => void handleTrySample()}
          >
            <Wand2 className="w-4 h-4" />
            Try sample strip
          </Button>
          <Button variant="secondary" size="md" onClick={() => fileInputRef.current?.click()}>
            <Upload className="w-4 h-4" />
            {COPY.home.uploadInstead}
          </Button>
        </div>
      </div>

      {/* Mode cards */}
      <section aria-label="Capture modes">
        <ul className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 list-none p-0 m-0">
          {CAPTURE_MODES.map((mode) => {
            const tpl = getTemplateOrDefault(mode.defaultTemplateId);
            return (
              <motion.li
                key={mode.id}
                whileHover={{ y: -4 }}
                whileTap={{ scale: 0.985 }}
                transition={{ type: 'spring', stiffness: 420, damping: 28 }}
              >
                <Link
                  href={`/booth?mode=${mode.id}&template=${mode.defaultTemplateId}&shots=${mode.defaultShots}`}
                  className="group flex flex-col justify-between h-full rounded-[24px] bg-white border border-sand-300 p-5 no-underline transition-shadow duration-200 hover:shadow-md"
                >
                  <div>
                    <div className="flex items-center justify-between mb-3">
                      <span className="font-mono-meta text-rose-700 bg-blush-200 px-2.5 py-1 rounded-full">
                        {mode.defaultShots} {mode.defaultShots === 1 ? 'shot' : 'shots'}
                      </span>
                      <span className="font-mono-meta text-cocoa-500">{mode.aspectLabel}</span>
                    </div>

                    <div className="h-28 rounded-xl bg-ivory-100 border border-sand-300/60 mb-3 flex items-center justify-center p-2">
                      <svg
                        viewBox={`0 0 ${tpl.canvas.w} ${tpl.canvas.h}`}
                        className="max-h-full max-w-full drop-shadow-xs"
                        aria-hidden="true"
                      >
                        <rect
                          width={tpl.canvas.w}
                          height={tpl.canvas.h}
                          rx="16"
                          fill="#FFFFFF"
                          stroke="#E7DCD8"
                          strokeWidth="6"
                        />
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

                    <h2 className="text-[1.0625rem] font-semibold text-cocoa-900 m-0 mb-1">
                      {mode.name}
                    </h2>
                    <p className="text-[0.8125rem] text-cocoa-700 m-0">{mode.description}</p>
                  </div>

                  <div className="flex items-center justify-between mt-4 pt-3 border-t border-sand-300/60 text-[0.8125rem] font-medium text-rose-700">
                    <span className="inline-flex items-center gap-1.5">
                      <Camera className="w-4 h-4" />
                      Open booth
                    </span>
                    <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-1" />
                  </div>
                </Link>
              </motion.li>
            );
          })}
        </ul>
      </section>

      {recentDrafts.length > 0 && (
        <section aria-label="Recent drafts" className="mt-12">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-[1.125rem] font-semibold text-cocoa-900 m-0">
              {COPY.home.continueTitle}
            </h2>
            <Link href="/creations" className="text-[0.8125rem] font-medium text-rose-700 no-underline hover:underline">
              Manage all
            </Link>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            {recentDrafts.map((d) => (
              <div
                key={d.id}
                className="rounded-2xl bg-white border border-sand-300 p-4 hover:shadow-sm flex items-center justify-between gap-2"
              >
                <Link
                  href={`/studio?draft=${d.id}`}
                  className="flex-1 min-w-0 no-underline"
                >
                  <p className="text-[0.9375rem] font-medium text-cocoa-900 m-0 truncate">
                    {d.name || d.json.templateId}
                  </p>
                  <p className="font-mono-meta text-cocoa-500 m-0 mt-1">
                    Draft · {new Date(d.updatedAt).toLocaleDateString()}
                  </p>
                </Link>
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={(e) => void handleDeleteDraft(e, d.id)}
                    aria-label={`Delete draft ${d.name || d.json.templateId}`}
                    title="Delete draft"
                    className="p-2 rounded-full text-cocoa-500 hover:text-danger hover:bg-danger/10 cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                  <Link
                    href={`/studio?draft=${d.id}`}
                    aria-label="Resume draft"
                    className="p-2 rounded-full text-rose-700 hover:bg-blush-200/60"
                  >
                    <ArrowRight className="w-4 h-4" />
                  </Link>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}
    </main>
  );
}
