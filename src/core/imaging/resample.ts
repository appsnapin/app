export function computeStepwiseTarget(
  srcW: number,
  srcH: number,
  dstW: number,
  dstH: number,
): Array<{ w: number; h: number }> {
  const steps: Array<{ w: number; h: number }> = [];
  let cw = srcW;
  let ch = srcH;
  while (cw * 0.5 > dstW && ch * 0.5 > dstH) {
    cw = Math.max(dstW, Math.round(cw * 0.5));
    ch = Math.max(dstH, Math.round(ch * 0.5));
    steps.push({ w: cw, h: ch });
  }
  if (cw !== dstW || ch !== dstH) {
    steps.push({ w: dstW, h: dstH });
  }
  return steps;
}
