import { useState } from 'react';
import { Check, Copy, Download, Link2, Share2 } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { COPY } from '@/core/copy/en';
import { CAPTION_TEMPLATES, buildCaption } from '@/core/share/caption';
import { useCapabilities } from '@/hooks/useCapabilities';
import { useUiStore } from '@/store/ui';

interface ShareLadderProps {
  blob: Blob | null;
  filename: string;
  recipeUrl: string | null;
  onDownload: () => void;
}

export function ShareLadder({ blob, filename, recipeUrl, onDownload }: ShareLadderProps) {
  const caps = useCapabilities();
  const pushToast = useUiStore((s) => s.pushToast);
  const [captionIdx, setCaptionIdx] = useState(0);
  const [mentionSnapin, setMentionSnapin] = useState(false);
  const [showIgGuide, setShowIgGuide] = useState(false);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const caption = buildCaption(
    CAPTION_TEMPLATES[captionIdx % CAPTION_TEMPLATES.length]!,
    mentionSnapin,
  );

  const handleNativeShare = async () => {
    if (!blob || !caps.canWebShareFiles) return;
    try {
      const file = new File([blob], filename, { type: blob.type });
      await navigator.share({ files: [file], text: caption });
    } catch (err) {
      if (err instanceof Error && err.name === 'AbortError') return;
      pushToast({ kind: 'error', message: 'Share needs a tap — try Download instead.' });
    }
  };

  const handleCopyImage = async () => {
    if (!blob || !caps.canCopyImage) return;
    try {
      // ClipboardItem requires PNG
      const pngBlob =
        blob.type === 'image/png'
          ? blob
          : await (async () => {
              const bmp = await createImageBitmap(blob);
              const c = document.createElement('canvas');
              c.width = bmp.width;
              c.height = bmp.height;
              c.getContext('2d')?.drawImage(bmp, 0, 0);
              bmp.close();
              return new Promise<Blob>((res, rej) =>
                c.toBlob((b) => (b ? res(b) : rej()), 'image/png'),
              );
            })();
      await navigator.clipboard.write([new ClipboardItem({ 'image/png': pngBlob })]);
      setCopiedKey('image');
      pushToast({ kind: 'success', message: COPY.export.copied });
    } catch {
      pushToast({ kind: 'error', message: 'Copy blocked — use Download instead.' });
    }
  };

  const handleCopyText = async (text: string, key: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      pushToast({ kind: 'success', message: COPY.export.copied });
    } catch {
      pushToast({ kind: 'error', message: 'Could not copy to clipboard.' });
    }
  };

  const waHref = `https://wa.me/?text=${encodeURIComponent(`${caption} https://snapin-app-six.vercel.app`)}`;

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap gap-2">
        <Button variant="primary" size="md" onClick={onDownload} disabled={!blob}>
          <Download className="w-4 h-4" />
          {COPY.export.download}
        </Button>

        {caps.canWebShareFiles && (
          <Button variant="secondary" size="md" onClick={handleNativeShare} disabled={!blob}>
            <Share2 className="w-4 h-4" />
            {COPY.export.share}
          </Button>
        )}

        {caps.canCopyImage && (
          <Button variant="secondary" size="md" onClick={handleCopyImage} disabled={!blob}>
            {copiedKey === 'image' ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
            {COPY.export.copyImage}
          </Button>
        )}

        {recipeUrl && (
          <Button
            variant="ghost"
            size="md"
            onClick={() => handleCopyText(recipeUrl, 'recipe')}
          >
            <Link2 className="w-4 h-4" />
            {COPY.export.copyRecipe}
          </Button>
        )}
      </div>

      {/* Caption builder */}
      <div className="rounded-2xl bg-cream-200/70 p-3 flex flex-col gap-2">
        <div className="flex items-center justify-between">
          <span className="font-mono-meta text-cocoa-700">Caption idea</span>
          <button
            type="button"
            onClick={() => setCaptionIdx((i) => (i + 1) % CAPTION_TEMPLATES.length)}
            className="text-[0.75rem] font-medium text-rose-700 hover:underline cursor-pointer"
          >
            Shuffle
          </button>
        </div>
        <p className="text-[0.875rem] text-cocoa-900 m-0">{caption}</p>
        <div className="flex items-center justify-between pt-1">
          <label className="inline-flex items-center gap-2 text-[0.75rem] text-cocoa-700 cursor-pointer">
            <input
              type="checkbox"
              checked={mentionSnapin}
              onChange={(e) => setMentionSnapin(e.target.checked)}
              className="accent-rose-700"
            />
            Mention @appsnapin
          </label>
          <button
            type="button"
            onClick={() => handleCopyText(caption, 'caption')}
            className="text-[0.75rem] font-semibold text-rose-700 hover:underline cursor-pointer"
          >
            {COPY.export.copyCaption}
          </button>
        </div>
      </div>

      {/* Social destination helpers */}
      <div className="flex flex-wrap items-center gap-3 text-[0.75rem] text-cocoa-700">
        <button
          type="button"
          onClick={() => {
            onDownload();
            setShowIgGuide(true);
          }}
          className="underline hover:text-rose-700 cursor-pointer"
        >
          Post to Instagram
        </button>
        <a
          href={waHref}
          target="_blank"
          rel="noopener noreferrer"
          className="underline hover:text-rose-700"
        >
          WhatsApp
        </a>
        <a
          href="https://www.pinterest.com/"
          target="_blank"
          rel="noopener noreferrer"
          className="underline hover:text-rose-700"
        >
          Pinterest
        </a>
      </div>

      {showIgGuide && (
        <ol className="m-0 pl-5 text-[0.8125rem] text-cocoa-700 bg-blush-200/50 rounded-2xl p-3 space-y-1">
          {COPY.export.instagramGuide.map((step) => (
            <li key={step}>{step}</li>
          ))}
        </ol>
      )}
    </div>
  );
}
