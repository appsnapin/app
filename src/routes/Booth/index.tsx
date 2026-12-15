import { useCallback, useEffect, useRef, useState } from 'react';
import { useLocation, useSearch } from 'wouter';
import { Camera, SwitchCamera, Upload, Volume2, VolumeX, X, Zap } from 'lucide-react';
import { ConfirmDialog } from '@/components/feedback/ConfirmDialog';
import { COPY } from '@/core/copy/en';
import { createComposition } from '@/core/composition/create';
import { createId } from '@/core/ids';
import { decodeOrientedBitmap } from '@/core/imaging/orientation';
import { getModeSpec } from '@/core/modes/modes';
import { getTemplateOrDefault } from '@/core/templates/registry';
import type { ModeId } from '@/core/types';
import { useCamera } from '@/hooks/useCamera';
import { useCountdown } from '@/hooks/useCountdown';
import { useHotkeys } from '@/hooks/useHotkeys';
import { usePermissionState } from '@/hooks/usePermissionState';
import { useReducedMotion } from '@/hooks/useReducedMotion';
import { useWakeLock } from '@/hooks/useWakeLock';
import { playCountdownTick, playShutterSound } from '@/services/audio';
import { saveCompositionWithPhotos } from '@/services/storage/compositions';
import type { PhotoRecord } from '@/services/storage/db';
import { useBoothStore, type CapturedShot } from '@/store/booth';
import { useCompositionStore } from '@/store/composition';
import { useSettingsStore } from '@/store/settings';
import { useUiStore } from '@/store/ui';
import { BoothStatusPanel } from './ErrorPanels';
import { BoothReview } from './Review';

export function Booth() {
  const search = useSearch();
  const [, navigate] = useLocation();
  const params = new URLSearchParams(search);
  const modeSpec = getModeSpec(params.get('mode'));
  const templateId = params.get('template') || modeSpec.defaultTemplateId;
  const targetShots = Math.max(
    modeSpec.minShots,
    Math.min(modeSpec.maxShots, Number(params.get('shots')) || modeSpec.defaultShots),
  );
  const slotParam = params.get('slot');

  const settings = useSettingsStore();
  const booth = useBoothStore();
  const setSession = useCompositionStore((s) => s.setSession);
  const pushToast = useUiStore((s) => s.pushToast);
  const reducedMotion = useReducedMotion();
  const permState = usePermissionState();
  const camera = useCamera();
  const countdown = useCountdown();

  const [useTorch, setUseTorch] = useState(false);
  const [confirmExit, setConfirmExit] = useState(false);
  const [liveAnnouncement, setLiveAnnouncement] = useState('');
  const fileInputRef = useRef<HTMLInputElement>(null);
  const cancelledRef = useRef(false);

  useWakeLock(settings.wakeLock && camera.status === 'live');

  // Initialize session on mount
  useEffect(() => {
    const retakeIdx = slotParam !== null ? Number(slotParam) : null;
    booth.initSession({
      modeId: modeSpec.id as ModeId,
      templateId,
      targetShots,
      retakeSlotIndex: Number.isInteger(retakeIdx) ? retakeIdx : null,
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [modeSpec.id, templateId, targetShots, slotParam]);

  // Decide explainer vs auto-request if already granted
  useEffect(() => {
    if (camera.status !== 'idle') return;
    if (permState === 'granted') {
      void camera.start({
        ...(settings.defaultCameraId ? { deviceId: settings.defaultCameraId } : {}),
      });
    } else if (permState === 'denied') {
      camera.setStatus('denied');
    } else {
      camera.setStatus('explainer');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [permState]);

  // Auto-retry if user grants permission in browser settings
  useEffect(() => {
    if (permState === 'granted' && camera.status === 'denied') {
      void camera.start();
    }
  }, [permState, camera]);

  // Low-res camera notice
  useEffect(() => {
    if (camera.settings && (camera.settings.width ?? 1280) < 640) {
      pushToast({ kind: 'info', message: COPY.booth.lowResNotice });
    }
  }, [camera.settings, pushToast]);

  // Visibility pause (iOS backgrounding)
  useEffect(() => {
    let hiddenAt: number | null = null;
    const onVis = () => {
      if (document.visibilityState === 'hidden') {
        hiddenAt = Date.now();
      } else if (document.visibilityState === 'visible' && hiddenAt) {
        if (Date.now() - hiddenAt > 5000 && camera.status === 'live') {
          camera.stop();
          camera.setStatus('interrupted');
        }
        hiddenAt = null;
      }
    };
    document.addEventListener('visibilitychange', onVis);
    return () => document.removeEventListener('visibilitychange', onVis);
  }, [camera]);

  const takeSingleShot = useCallback(
    async (replaceIdx: number | null): Promise<void> => {
      if (useTorch && camera.torchSupported) {
        await camera.setTorch(true);
      }

      booth.setFlashActive(true);
      if (settings.shutterSound) {
        playShutterSound();
      }
      if (settings.haptics && typeof navigator !== 'undefined' && navigator.vibrate) {
        navigator.vibrate(15);
      }

      const mirror = camera.facingMode === 'user' ? settings.mirrorCapture : false;
      const blob = await camera.captureFrame({ mirror });
      const bmp = await createImageBitmap(blob);
      const shot: CapturedShot = {
        id: createId('photo'),
        blob,
        previewUrl: URL.createObjectURL(blob),
        w: bmp.width,
        h: bmp.height,
        mirrored: mirror,
        capturedAt: Date.now(),
        source: 'camera',
      };
      bmp.close();

      if (useTorch && camera.torchSupported) {
        void camera.setTorch(false);
      }

      window.setTimeout(() => booth.setFlashActive(false), reducedMotion ? 120 : 380);

      if (replaceIdx !== null) {
        booth.replaceShotAt(replaceIdx, shot);
      } else {
        booth.addShot(shot);
      }
    },
    [booth, camera, reducedMotion, settings.haptics, settings.mirrorCapture, settings.shutterSound, useTorch],
  );

  const handleStartCapture = useCallback(async () => {
    if (booth.phase !== 'live' && booth.phase !== 'idle') return;
    if (camera.status !== 'live') return;

    cancelledRef.current = false;
    const isSingleRetake = booth.retakeSlotIndex !== null;
    const timerSec = settings.timerSeconds;
    const remainingNeeded = isSingleRetake
      ? 1
      : Math.max(1, booth.targetShots - useBoothStore.getState().shots.length);
    // Manual mode (timer Off) captures 1 frame per tap; timed mode runs all remaining shots
    const shotsThisRun = timerSec === 0 ? 1 : remainingNeeded;

    for (let i = 0; i < shotsThisRun; i++) {
      if (cancelledRef.current) break;

      if (timerSec > 0) {
        booth.setPhase('countdown');
        const ok = await countdown.run(timerSec, (rem) => {
          booth.setCountdownValue(rem);
          setLiveAnnouncement(String(rem));
          if (settings.countdownTick) playCountdownTick();
        });
        if (!ok || cancelledRef.current) {
          booth.setPhase('live');
          return;
        }
      }

      booth.setPhase('capturing');
      await takeSingleShot(isSingleRetake ? booth.retakeSlotIndex : null);

      if (i < shotsThisRun - 1 && !cancelledRef.current && timerSec > 0) {
        booth.setPhase('between-shots');
        await new Promise((r) => setTimeout(r, settings.intervalSeconds * 1000));
      }
    }

    if (!cancelledRef.current) {
      const currentCount = useBoothStore.getState().shots.length;
      if (isSingleRetake || currentCount >= booth.targetShots) {
        booth.setPhase('review');
        window.setTimeout(() => camera.stop(), 600);
      } else {
        booth.setPhase('live');
      }
    }
  }, [booth, camera, countdown, settings.countdownTick, settings.intervalSeconds, settings.timerSeconds, takeSingleShot]);

  const handleCancelCountdown = useCallback(() => {
    cancelledRef.current = true;
    countdown.cancel();
    booth.setPhase('live');
  }, [booth, countdown]);

  useHotkeys(
    {
      ' ': (e) => {
        e.preventDefault();
        void handleStartCapture();
      },
      enter: (e) => {
        e.preventDefault();
        void handleStartCapture();
      },
      escape: () => {
        if (booth.phase === 'countdown' || booth.phase === 'between-shots') {
          handleCancelCountdown();
        }
      },
      c: () => void camera.switchCamera(),
    },
    settings.singleKeyShortcuts && camera.status === 'live' && booth.phase !== 'review',
  );

  const handleContinueToStudio = async () => {
    const template = getTemplateOrDefault(booth.templateId);
    const records: PhotoRecord[] = booth.shots.map((s) => ({
      id: s.id,
      blob: s.blob,
      w: s.w,
      h: s.h,
      mirrored: s.mirrored,
      capturedAt: s.capturedAt,
      source: s.source,
      compositionIds: [],
    }));
    const photoMap = new Map(records.map((r) => [r.id, r]));
    const comp = createComposition(
      template,
      records.map((r) => r.id),
    );
    try {
      await saveCompositionWithPhotos(comp, 'draft', records);
    } catch {
      // Proceed in-memory
    }
    camera.stop();
    setSession(comp, photoMap);
    navigate('/studio');
  };

  const handleUploadFallback = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files ? Array.from(e.target.files) : [];
    e.target.value = '';
    if (files.length === 0) return;
    const records: PhotoRecord[] = [];
    for (const file of files.slice(0, 9)) {
      try {
        const bmp = await decodeOrientedBitmap(file, 4096);
        const w = bmp.width;
        const h = bmp.height;
        bmp.close();
        records.push({
          id: createId('photo'),
          blob: file,
          w,
          h,
          mirrored: false,
          capturedAt: Date.now(),
          source: 'upload',
          compositionIds: [],
        });
      } catch {
        pushToast({ kind: 'error', message: `Could not decode ${file.name}.` });
      }
    }
    if (records.length === 0) return;
    const template = getTemplateOrDefault(booth.templateId);
    const photoMap = new Map(records.map((r) => [r.id, r]));
    const comp = createComposition(
      template,
      records.map((r) => r.id),
    );
    try {
      await saveCompositionWithPhotos(comp, 'draft', records);
    } catch {
      // Proceed in-memory
    }
    camera.stop();
    setSession(comp, photoMap);
    navigate('/studio');
  };

  const handleExit = () => {
    if (booth.shots.length > 0) {
      setConfirmExit(true);
    } else {
      camera.stop();
      navigate('/');
    }
  };

  return (
    <div className="min-h-dvh bg-night-900 text-ivory-50 flex flex-col relative overflow-hidden">
      {/* Top focus bar */}
      <header className="flex items-center justify-between px-4 py-3 z-20">
        <button
          type="button"
          onClick={handleExit}
          aria-label="Exit booth"
          className="w-11 h-11 rounded-full bg-night-800/80 text-ivory-50 flex items-center justify-center hover:bg-night-800 cursor-pointer"
        >
          <X className="w-5 h-5" />
        </button>

        <div className="flex items-center gap-2">
          {camera.status === 'live' && (
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-night-800/80 font-mono-meta text-ivory-100">
              <span className="w-2 h-2 rounded-full bg-rose-400 animate-pulse" />
              CAMERA ON
            </span>
          )}
          <span className="font-mono-meta text-ivory-100/70 hidden sm:inline">
            {modeSpec.name}
          </span>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => settings.update({ shutterSound: !settings.shutterSound })}
            aria-label={settings.shutterSound ? 'Mute shutter sound' : 'Enable shutter sound'}
            aria-pressed={settings.shutterSound}
            className="w-11 h-11 rounded-full bg-night-800/80 text-ivory-50 flex items-center justify-center hover:bg-night-800 cursor-pointer"
          >
            {settings.shutterSound ? (
              <Volume2 className="w-5 h-5" />
            ) : (
              <VolumeX className="w-5 h-5" />
            )}
          </button>
          {camera.devices.length > 1 && (
            <button
              type="button"
              onClick={() => void camera.switchCamera()}
              aria-label="Switch camera"
              className="w-11 h-11 rounded-full bg-night-800/80 text-ivory-50 flex items-center justify-center hover:bg-night-800 cursor-pointer"
            >
              <SwitchCamera className="w-5 h-5" />
            </button>
          )}
        </div>
      </header>

      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        multiple
        className="hidden"
        onChange={(e) => void handleUploadFallback(e)}
      />

      {/* Main stage */}
      <main id="main-content" className="flex-1 flex flex-col items-center justify-center px-4 pb-6">
        {booth.phase === 'review' ? (
          <BoothReview
            shots={booth.shots}
            canDiscard={booth.shots.length > modeSpec.minShots}
            onRetakeShot={(idx) => {
              booth.initSession({
                modeId: modeSpec.id as ModeId,
                templateId: booth.templateId,
                targetShots: booth.targetShots,
                retakeSlotIndex: idx,
              });
              booth.setPhase('live');
              void camera.start();
            }}
            onDiscardShot={(id) => booth.removeShot(id)}
            onMoveShot={(from, to) => booth.reorderShots(from, to)}
            onRetakeAll={() => {
              booth.clearShots();
              booth.setPhase('live');
              void camera.start();
            }}
            onContinue={() => void handleContinueToStudio()}
          />
        ) : camera.status !== 'live' ? (
          <BoothStatusPanel
            status={camera.status}
            onAllow={() =>
              void camera.start({
                ...(settings.defaultCameraId ? { deviceId: settings.defaultCameraId } : {}),
              })
            }
            onRetry={() => void camera.start()}
            onUploadClick={() => fileInputRef.current?.click()}
            onCancel={() => camera.setStatus('explainer')}
          />
        ) : (
          <div className="w-full max-w-4xl flex flex-col items-center gap-5">
            {/* Video stage */}
            <div className="relative w-full max-w-2xl aspect-[4/3] rounded-[28px] overflow-hidden bg-black shadow-2xl border border-white/10">
              <video
                ref={camera.attachVideo}
                playsInline
                muted
                autoPlay
                aria-label="Live camera preview"
                className="w-full h-full object-cover"
                style={{
                  transform: camera.facingMode === 'user' ? 'scaleX(-1)' : 'none',
                }}
              />

              {/* Countdown overlay */}
              {booth.phase === 'countdown' && booth.countdownValue > 0 && (
                <div className="absolute inset-0 flex items-center justify-center bg-night-900/20 pointer-events-none">
                  <span
                    key={booth.countdownValue}
                    className={`font-display text-[7rem] sm:text-[9rem] text-ivory-50 drop-shadow-lg ${
                      reducedMotion ? '' : 'animate-pulse'
                    }`}
                  >
                    {booth.countdownValue}
                  </span>
                </div>
              )}

              {/* Manual mode prompt */}
              {settings.timerSeconds === 0 && booth.phase !== 'capturing' && (
                <div className="absolute bottom-3 left-1/2 -translate-x-1/2 px-3.5 py-1 rounded-full bg-night-900/75 text-ivory-50 font-mono-meta whitespace-nowrap pointer-events-none">
                  TAP SHUTTER · FRAME {Math.min(booth.targetShots, booth.shots.length + 1)} OF {booth.targetShots}
                </div>
              )}

              {/* Flash overlay */}
              {booth.flashActive && (
                <div
                  aria-hidden="true"
                  className="absolute inset-0 bg-ivory-50 pointer-events-none transition-opacity duration-300"
                  style={{ opacity: reducedMotion ? 0.4 : 0.9 }}
                />
              )}
            </div>

            {/* Screen reader countdown */}
            <div aria-live="assertive" className="sr-only">
              {liveAnnouncement}
            </div>

            {/* Controls bar */}
            <div className="w-full max-w-2xl flex flex-wrap items-center justify-between gap-4">
              {/* Timer selector */}
              <div className="flex items-center gap-1 bg-night-800 rounded-full p-1">
                {([0, 3, 5, 10] as const).map((sec) => (
                  <button
                    key={sec}
                    type="button"
                    onClick={() => settings.update({ timerSeconds: sec })}
                    className={`px-3 py-1.5 rounded-full text-[0.75rem] font-mono cursor-pointer transition-colors ${
                      settings.timerSeconds === sec
                        ? 'bg-rose-700 text-white'
                        : 'text-ivory-100/70 hover:text-white'
                    }`}
                  >
                    {sec === 0 ? 'OFF' : `${sec}s`}
                  </button>
                ))}
              </div>

              {/* Shutter button */}
              <button
                type="button"
                onClick={() => {
                  if (booth.phase === 'countdown') {
                    handleCancelCountdown();
                  } else {
                    void handleStartCapture();
                  }
                }}
                aria-label={`Take photo, ${settings.timerSeconds} second timer`}
                className="w-20 h-20 rounded-full bg-ivory-50 border-4 border-rose-400 flex items-center justify-center shadow-xl hover:scale-105 active:scale-95 transition-transform cursor-pointer"
              >
                <Camera className="w-7 h-7 text-rose-900" />
              </button>

              {/* Right quick actions */}
              <div className="flex items-center gap-2">
                {camera.torchSupported && (
                  <button
                    type="button"
                    onClick={() => setUseTorch((v) => !v)}
                    aria-label="Toggle camera light"
                    aria-pressed={useTorch}
                    className={`p-3 rounded-full cursor-pointer ${
                      useTorch ? 'bg-rose-700 text-white' : 'bg-night-800 text-ivory-100'
                    }`}
                  >
                    <Zap className="w-4 h-4" />
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  aria-label="Upload photos instead"
                  className="p-3 rounded-full bg-night-800 text-ivory-100 hover:bg-night-800/70 cursor-pointer"
                >
                  <Upload className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Thumbnail tray */}
            <div className="flex items-center gap-3 overflow-x-auto py-1" aria-label="Shot tray">
              {Array.from({ length: booth.targetShots }).map((_, idx) => {
                const shot = booth.shots[idx];
                return (
                  <div
                    key={idx}
                    className={`w-14 h-16 rounded-xl overflow-hidden border flex items-center justify-center ${
                      shot
                        ? 'border-rose-400 bg-night-800'
                        : 'border-white/15 bg-night-800/50 text-ivory-100/40'
                    }`}
                  >
                    {shot ? (
                      <img
                        src={shot.previewUrl}
                        alt={`Frame ${idx + 1} of ${booth.targetShots}, captured`}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <span className="font-mono text-[0.75rem]">0{idx + 1}</span>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </main>

      <ConfirmDialog
        open={confirmExit}
        title={COPY.booth.discardConfirmTitle}
        body={COPY.booth.discardConfirmBody}
        confirmLabel={COPY.booth.discard}
        cancelLabel={COPY.booth.keepEditing}
        destructive
        onConfirm={() => {
          booth.clearShots();
          camera.stop();
          setConfirmExit(false);
          navigate('/');
        }}
        onCancel={() => setConfirmExit(false)}
      />
    </div>
  );
}
