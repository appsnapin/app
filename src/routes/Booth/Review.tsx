import { ArrowLeft, ArrowRight, RefreshCw, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { COPY } from '@/core/copy/en';
import type { CapturedShot } from '@/store/booth';

interface ReviewProps {
  shots: CapturedShot[];
  canDiscard: boolean;
  onRetakeShot: (index: number) => void;
  onDiscardShot: (id: string) => void;
  onMoveShot: (from: number, to: number) => void;
  onRetakeAll: () => void;
  onContinue: () => void;
}

export function BoothReview({
  shots,
  canDiscard,
  onRetakeShot,
  onDiscardShot,
  onMoveShot,
  onRetakeAll,
  onContinue,
}: ReviewProps) {
  return (
    <div className="max-w-4xl w-full mx-auto px-4 py-6 text-ivory-50">
      <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
        <div>
          <p className="font-mono-meta text-rose-400 mb-1">REVIEW SESSION</p>
          <h1 className="font-display text-3xl sm:text-4xl text-ivory-50 m-0">
            Your {shots.length} {shots.length === 1 ? 'frame' : 'frames'}
          </h1>
        </div>
        <div className="flex items-center gap-3">
          <Button
            variant="ghost"
            size="md"
            onClick={onRetakeAll}
            className="text-ivory-100 hover:bg-white/10"
          >
            <RefreshCw className="w-4 h-4" />
            {COPY.booth.retakeAll}
          </Button>
          <Button variant="primary" size="md" onClick={onContinue} disabled={shots.length === 0}>
            {COPY.booth.continueToStudio}
            <ArrowRight className="w-4 h-4" />
          </Button>
        </div>
      </div>

      <ul className="grid grid-cols-2 sm:grid-cols-4 gap-4 list-none p-0 m-0">
        {shots.map((shot, idx) => (
          <li
            key={shot.id}
            className="rounded-2xl bg-night-800 border border-white/10 overflow-hidden flex flex-col"
          >
            <div className="relative aspect-[4/5] bg-night-900">
              <img
                src={shot.previewUrl}
                alt={`Captured frame ${idx + 1}`}
                className="w-full h-full object-cover"
              />
              <span className="absolute top-2 left-2 font-mono-meta bg-night-900/75 text-ivory-50 px-2 py-0.5 rounded-full">
                0{idx + 1}
              </span>
            </div>
            <div className="p-2 flex items-center justify-between gap-1">
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  disabled={idx === 0}
                  onClick={() => onMoveShot(idx, idx - 1)}
                  aria-label={`Move frame ${idx + 1} left`}
                  className="p-1.5 rounded-full hover:bg-white/10 disabled:opacity-30 cursor-pointer"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  disabled={idx === shots.length - 1}
                  onClick={() => onMoveShot(idx, idx + 1)}
                  aria-label={`Move frame ${idx + 1} right`}
                  className="p-1.5 rounded-full hover:bg-white/10 disabled:opacity-30 cursor-pointer"
                >
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => onRetakeShot(idx)}
                  className="text-[0.75rem] font-medium text-rose-400 hover:underline px-2 py-1 cursor-pointer"
                >
                  {COPY.booth.retake}
                </button>
                {canDiscard && (
                  <button
                    type="button"
                    onClick={() => onDiscardShot(shot.id)}
                    aria-label={`Discard frame ${idx + 1}`}
                    className="p-1.5 rounded-full text-ivory-100/70 hover:text-danger cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
