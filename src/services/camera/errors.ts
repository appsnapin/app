export type CameraErrorKind =
  | 'denied'
  | 'notfound'
  | 'inuse'
  | 'overconstrained'
  | 'insecure'
  | 'unsupported';

export function classifyCameraError(err: unknown): CameraErrorKind {
  if (!err || typeof err !== 'object') return 'denied';
  const name = 'name' in err ? String((err as { name: unknown }).name) : '';
  switch (name) {
    case 'NotAllowedError':
    case 'PermissionDeniedError':
      return 'denied';
    case 'NotFoundError':
    case 'DevicesNotFoundError':
      return 'notfound';
    case 'NotReadableError':
    case 'TrackStartError':
      return 'inuse';
    case 'OverconstrainedError':
    case 'ConstraintNotSatisfiedError':
      return 'overconstrained';
    case 'SecurityError':
      return 'insecure';
    default:
      return 'denied';
  }
}
