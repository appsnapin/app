export interface ShareCapabilities {
  canWebShareFiles: boolean;
  canCopyImage: boolean;
  canCopyText: boolean;
}

export function detectShareCapabilities(): ShareCapabilities {
  const nav = typeof navigator !== 'undefined' ? navigator : undefined;
  let canWebShareFiles = false;
  if (nav && typeof nav.share === 'function' && typeof nav.canShare === 'function') {
    try {
      const dummy = new File([new Uint8Array(1)], 'test.png', { type: 'image/png' });
      canWebShareFiles = nav.canShare({ files: [dummy] });
    } catch {
      canWebShareFiles = false;
    }
  }

  const canCopyImage =
    typeof ClipboardItem !== 'undefined' &&
    Boolean(nav?.clipboard && typeof nav.clipboard.write === 'function');

  const canCopyText = Boolean(nav?.clipboard && typeof nav.clipboard.writeText === 'function');

  return { canWebShareFiles, canCopyImage, canCopyText };
}
