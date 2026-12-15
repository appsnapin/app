import { Camera, RefreshCw, Upload, ExternalLink } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { COPY } from '@/core/copy/en';
import type { CameraStatus } from '@/hooks/useCamera';

interface ErrorPanelsProps {
  status: CameraStatus;
  onAllow: () => void;
  onRetry: () => void;
  onUploadClick: () => void;
  onCancel?: () => void;
}

export function BoothStatusPanel({
  status,
  onAllow,
  onRetry,
  onUploadClick,
  onCancel,
}: ErrorPanelsProps) {
  if (status === 'explainer' || status === 'idle') {
    return (
      <div className="max-w-md w-full rounded-[32px] bg-night-800 border border-white/10 p-6 sm:p-8 text-ivory-50 text-center">
        <div className="w-12 h-12 rounded-full bg-rose-400/20 text-rose-400 flex items-center justify-center mx-auto mb-4">
          <Camera className="w-6 h-6" />
        </div>
        <h1 className="font-display text-3xl text-ivory-50 m-0 mb-2">
          {COPY.booth.explainerTitle}
        </h1>
        <p className="text-[0.9375rem] text-ivory-100/80 m-0 mb-6">
          {COPY.booth.explainerBody}
        </p>
        <div className="flex flex-col gap-3">
          <Button variant="primary" size="lg" onClick={onAllow}>
            {COPY.booth.allowCamera}
          </Button>
          <Button
            variant="ghost"
            size="md"
            onClick={onUploadClick}
            className="text-ivory-100 hover:bg-white/10"
          >
            <Upload className="w-4 h-4" />
            {COPY.booth.uploadInstead}
          </Button>
        </div>
      </div>
    );
  }

  if (status === 'requesting') {
    return (
      <div className="max-w-md w-full rounded-[32px] bg-night-800 border border-white/10 p-6 sm:p-8 text-ivory-50 text-center">
        <h1 className="font-display text-3xl text-ivory-50 m-0 mb-2">
          {COPY.booth.requestingTitle}
        </h1>
        <p className="text-[0.9375rem] text-ivory-100/80 m-0 mb-6">
          {COPY.booth.requestingBody}
        </p>
        {onCancel && (
          <Button
            variant="ghost"
            size="md"
            onClick={onCancel}
            className="text-ivory-100 hover:bg-white/10"
          >
            Cancel
          </Button>
        )}
      </div>
    );
  }

  if (status === 'denied') {
    const ua = typeof navigator !== 'undefined' ? navigator.userAgent : '';
    const step = /Firefox/.test(ua)
      ? COPY.booth.deniedSteps.firefox
      : /Safari/.test(ua) && !/Chrome/.test(ua)
        ? COPY.booth.deniedSteps.safari
        : /Chrome|Edg/.test(ua)
          ? COPY.booth.deniedSteps.chrome
          : COPY.booth.deniedSteps.generic;

    return (
      <div className="max-w-md w-full rounded-[32px] bg-night-800 border border-white/10 p-6 sm:p-8 text-ivory-50">
        <h1 className="font-display text-3xl text-ivory-50 m-0 mb-2">{COPY.booth.deniedTitle}</h1>
        <p className="text-[0.9375rem] text-ivory-100/80 m-0 mb-6">{step}</p>
        <div className="flex flex-col gap-3">
          <Button variant="primary" size="md" onClick={onRetry}>
            <RefreshCw className="w-4 h-4" />
            {COPY.booth.tryAgain}
          </Button>
          <Button
            variant="ghost"
            size="md"
            onClick={onUploadClick}
            className="text-ivory-100 hover:bg-white/10"
          >
            <Upload className="w-4 h-4" />
            {COPY.booth.uploadInstead}
          </Button>
        </div>
      </div>
    );
  }

  const map: Record<
    string,
    { title: string; body: string; actionLabel: string; isExternal?: boolean }
  > = {
    notfound: {
      title: COPY.booth.notFoundTitle,
      body: COPY.booth.notFoundBody,
      actionLabel: COPY.booth.tryAgain,
    },
    inuse: {
      title: COPY.booth.inUseTitle,
      body: COPY.booth.inUseBody,
      actionLabel: COPY.booth.tryAgain,
    },
    insecure: {
      title: COPY.booth.insecureTitle,
      body: COPY.booth.insecureBody,
      actionLabel: 'Open in new tab',
      isExternal: true,
    },
    interrupted: {
      title: COPY.booth.interruptedTitle,
      body: COPY.booth.interruptedBody,
      actionLabel: COPY.booth.resume,
    },
    unsupported: {
      title: COPY.booth.unsupportedTitle,
      body: COPY.booth.unsupportedBody,
      actionLabel: COPY.booth.uploadInstead,
    },
  };

  const info = map[status] ?? map.notfound!;

  return (
    <div className="max-w-md w-full rounded-[32px] bg-night-800 border border-white/10 p-6 sm:p-8 text-ivory-50 text-center">
      <h1 className="font-display text-3xl text-ivory-50 m-0 mb-2">{info.title}</h1>
      <p className="text-[0.9375rem] text-ivory-100/80 m-0 mb-6">{info.body}</p>
      <div className="flex flex-col gap-3">
        {info.isExternal ? (
          <a
            href="https://snapin-app-six.vercel.app"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center justify-center gap-2 h-12 px-5 rounded-full bg-rose-700 text-white font-medium no-underline"
          >
            <ExternalLink className="w-4 h-4" />
            {info.actionLabel}
          </a>
        ) : status === 'unsupported' ? (
          <Button variant="primary" size="md" onClick={onUploadClick}>
            <Upload className="w-4 h-4" />
            {info.actionLabel}
          </Button>
        ) : (
          <Button variant="primary" size="md" onClick={onRetry}>
            <RefreshCw className="w-4 h-4" />
            {info.actionLabel}
          </Button>
        )}
        {status !== 'unsupported' && (
          <Button
            variant="ghost"
            size="md"
            onClick={onUploadClick}
            className="text-ivory-100 hover:bg-white/10"
          >
            <Upload className="w-4 h-4" />
            {COPY.booth.uploadInstead}
          </Button>
        )}
      </div>
    </div>
  );
}
