export const CAPTION_TEMPLATES = [
  'four frames, zero filters needed',
  'booth era',
  'date night, but make it analogue',
  'little moments. big memories.',
  'stepped into the booth',
  'four frames in eight seconds',
  'rose-tinted memories',
  'caught between flashes',
  'held still for a second',
  'film grain & good company',
  'keep the strip',
  'for the in-between moments',
] as const;

export function buildCaption(
  templateText: string,
  includeMention: boolean,
): string {
  const tags = '#snapin #photobooth';
  return includeMention
    ? `${templateText} @appsnapin ${tags}`
    : `${templateText} ${tags}`;
}
