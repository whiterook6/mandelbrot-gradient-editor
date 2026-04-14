export type Color = { r: number; g: number; b: number; a?: number };

/**
 * Placeholder for your future editable gradient.
 * For now, returns a simple grayscale ramp.
 */
export function colorForIteration(iter: number, maxIter: number): string {
  if (!Number.isFinite(iter) || !Number.isFinite(maxIter) || maxIter <= 0) {
    return "#000000";
  }

  const t = clamp01(iter / maxIter);
  const v = Math.round(t * 255);
  return rgbToHex({ r: v, g: v, b: v });
}

function clamp01(x: number): number {
  return Math.min(1, Math.max(0, x));
}

function rgbToHex(c: Color): string {
  const r = clampByte(c.r).toString(16).padStart(2, "0");
  const g = clampByte(c.g).toString(16).padStart(2, "0");
  const b = clampByte(c.b).toString(16).padStart(2, "0");
  return `#${r}${g}${b}`;
}

function clampByte(x: number): number {
  if (!Number.isFinite(x)) return 0;
  return Math.min(255, Math.max(0, Math.round(x)));
}

