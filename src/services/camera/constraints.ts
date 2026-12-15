export function buildCameraConstraints(opts?: {
  deviceId?: string;
  facingMode?: 'user' | 'environment';
}): MediaStreamConstraints {
  const video: MediaTrackConstraints = {
    width: { ideal: 1920 },
    height: { ideal: 1080 },
    frameRate: { ideal: 30 },
  };
  if (opts?.deviceId) {
    video.deviceId = { exact: opts.deviceId };
  } else {
    video.facingMode = opts?.facingMode ?? 'user';
  }
  return { video, audio: false };
}
