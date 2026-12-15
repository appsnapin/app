import { useCallback, useEffect, useRef, useState } from 'react';
import { buildCameraConstraints } from '@/services/camera/constraints';
import { classifyCameraError } from '@/services/camera/errors';

export type CameraStatus =
  | 'idle'
  | 'explainer'
  | 'requesting'
  | 'live'
  | 'denied'
  | 'notfound'
  | 'inuse'
  | 'insecure'
  | 'interrupted'
  | 'unsupported';

export function useCamera() {
  const [status, setStatus] = useState<CameraStatus>('idle');
  const [stream, setStream] = useState<MediaStream | null>(null);
  const [devices, setDevices] = useState<MediaDeviceInfo[]>([]);
  const [settings, setSettings] = useState<MediaTrackSettings | null>(null);
  const [torchSupported, setTorchSupported] = useState(false);
  const [facingMode, setFacingMode] = useState<'user' | 'environment'>('user');
  const streamRef = useRef<MediaStream | null>(null);
  const videoElRef = useRef<HTMLVideoElement | null>(null);

  const stop = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => {
        t.onended = null;
        t.stop();
      });
      streamRef.current = null;
    }
    if (videoElRef.current) {
      videoElRef.current.srcObject = null;
    }
    setStream(null);
    setSettings(null);
    setTorchSupported(false);
  }, []);

  const refreshDevices = useCallback(async () => {
    if (!navigator.mediaDevices?.enumerateDevices) return;
    try {
      const all = await navigator.mediaDevices.enumerateDevices();
      setDevices(all.filter((d) => d.kind === 'videoinput'));
    } catch {
      // Ignore
    }
  }, []);

  const start = useCallback(
    async (opts?: { deviceId?: string; facingMode?: 'user' | 'environment' }) => {
      if (typeof window !== 'undefined' && !window.isSecureContext) {
        setStatus('insecure');
        return;
      }
      if (!navigator.mediaDevices?.getUserMedia) {
        setStatus('unsupported');
        return;
      }

      stop();
      setStatus('requesting');
      const nextFacing = opts?.facingMode ?? facingMode;
      setFacingMode(nextFacing);

      try {
        let mediaStream: MediaStream;
        try {
          mediaStream = await navigator.mediaDevices.getUserMedia(
            buildCameraConstraints({
              ...(opts?.deviceId ? { deviceId: opts.deviceId } : {}),
              facingMode: nextFacing,
            }),
          );
        } catch (err) {
          if (classifyCameraError(err) === 'overconstrained') {
            mediaStream = await navigator.mediaDevices.getUserMedia({ video: true, audio: false });
          } else {
            throw err;
          }
        }

        streamRef.current = mediaStream;
        setStream(mediaStream);
        setStatus('live');

        const track = mediaStream.getVideoTracks()[0];
        if (track) {
          setSettings(track.getSettings());
          const caps =
            typeof track.getCapabilities === 'function'
              ? (track.getCapabilities() as MediaTrackCapabilities & { torch?: boolean })
              : {};
          setTorchSupported(Boolean(caps.torch));
          track.onended = () => {
            setStatus('interrupted');
          };
        }
        await refreshDevices();
      } catch (err) {
        const kind = classifyCameraError(err);
        if (kind === 'overconstrained') {
          setStatus('notfound');
        } else {
          setStatus(kind);
        }
      }
    },
    [facingMode, refreshDevices, stop],
  );

  const switchCamera = useCallback(async () => {
    const nextFacing = facingMode === 'user' ? 'environment' : 'user';
    await start({ facingMode: nextFacing });
  }, [facingMode, start]);

  const setTorch = useCallback(async (on: boolean) => {
    const track = streamRef.current?.getVideoTracks()[0];
    if (!track || !torchSupported) return;
    try {
      await track.applyConstraints({
        advanced: [{ torch: on } as MediaTrackConstraintSet],
      });
    } catch {
      // Ignore unsupported torch runtime error
    }
  }, [torchSupported]);

  const attachVideo = useCallback((el: HTMLVideoElement | null) => {
    videoElRef.current = el;
    if (el && streamRef.current) {
      el.srcObject = streamRef.current;
    }
  }, []);

  const captureFrame = useCallback(async (opts: { mirror: boolean }): Promise<Blob> => {
    const video = videoElRef.current;
    if (!video || video.readyState < 2) {
      throw new Error('Camera frame not ready');
    }

    const w = video.videoWidth || 1280;
    const h = video.videoHeight || 720;

    // Cap at 4096 long edge
    const maxEdge = 4096;
    const scale = Math.max(w, h) > maxEdge ? maxEdge / Math.max(w, h) : 1;
    const outW = Math.round(w * scale);
    const outH = Math.round(h * scale);

    const canvas = document.createElement('canvas');
    canvas.width = outW;
    canvas.height = outH;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas unavailable');

    if (opts.mirror) {
      ctx.translate(outW, 0);
      ctx.scale(-1, 1);
    }
    ctx.drawImage(video, 0, 0, outW, outH);

    const blob = await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob(
        (b) => (b ? resolve(b) : reject(new Error('Failed to encode frame'))),
        'image/jpeg',
        0.95,
      );
    });
    canvas.width = 0;
    canvas.height = 0;
    return blob;
  }, []);

  useEffect(() => {
    if (!navigator.mediaDevices?.addEventListener) return;
    const onChange = () => void refreshDevices();
    navigator.mediaDevices.addEventListener('devicechange', onChange);
    return () => {
      navigator.mediaDevices.removeEventListener('devicechange', onChange);
    };
  }, [refreshDevices]);

  useEffect(() => {
    return () => stop();
  }, [stop]);

  return {
    status,
    setStatus,
    stream,
    devices,
    settings,
    torchSupported,
    facingMode,
    start,
    stop,
    switchCamera,
    setTorch,
    attachVideo,
    captureFrame,
  };
}
