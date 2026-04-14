import "./style.css";

import { buildGradient, type GradientDefinition } from "./gradient.ts";
import sample from "./sample.json";

const WARMUP_FRAC = 0.4;
const LOOP_FRAC = 0.4;
const LOOP_REPEAT_FRAC = 0.2;

function iterationAtCanvasT(t: number, def: GradientDefinition): number {
  const until = def.warmup?.until ?? 0;
  const loopW = def.gradient.width;

  if (t < WARMUP_FRAC) {
    const u = t / WARMUP_FRAC;
    return u * until;
  }
  if (t < WARMUP_FRAC + LOOP_FRAC) {
    const u = (t - WARMUP_FRAC) / LOOP_FRAC;
    return until + u * loopW;
  }
  const u = (t - WARMUP_FRAC - LOOP_FRAC) / LOOP_REPEAT_FRAC;
  return until + u * (0.2 * loopW);
}

function paintPreview(
  canvas: HTMLCanvasElement,
  def: GradientDefinition,
  sampleFn: (x: number) => [number, number, number]
): void {
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    return;
  }

  const dpr = window.devicePixelRatio || 1;
  const rect = canvas.getBoundingClientRect();
  const w = Math.max(1, Math.floor(rect.width * dpr));
  const h = Math.max(1, Math.floor(rect.height * dpr));

  if (canvas.width !== w || canvas.height !== h) {
    canvas.width = w;
    canvas.height = h;
  }

  const imageData = ctx.createImageData(w, h);
  const { data } = imageData;

  for (let x = 0; x < w; x++) {
    const t = (x + 0.5) / w;
    const iter = iterationAtCanvasT(t, def);
    const [r, g, b] = sampleFn(iter);

    for (let y = 0; y < h; y++) {
      const i = (y * w + x) * 4;
      data[i] = r;
      data[i + 1] = g;
      data[i + 2] = b;
      data[i + 3] = 255;
    }
  }

  ctx.putImageData(imageData, 0, 0);
}

const def = sample as GradientDefinition;
const compiled = buildGradient(def);

const canvas = document.querySelector<HTMLCanvasElement>("#canvas");
const container = document.querySelector<HTMLElement>(".canvas-container");

if (canvas) {
  const redraw = () => {
    paintPreview(canvas, def, compiled.fn);
  };

  redraw();

  if (container && typeof ResizeObserver !== "undefined") {
    const ro = new ResizeObserver(() => {
      redraw();
    });
    ro.observe(container);
  } else {
    window.addEventListener("resize", redraw);
  }
}
