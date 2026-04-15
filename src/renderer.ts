import { buildGradient, type GradientDefinition } from "./gradient";

export const Renderer = {
  WARMUP_FRAC: 0.4,
  LOOP_FRAC: 0.4,
  LOOP_REPEAT_FRAC: 0.2,

  iterationAtCanvasT: (t: number, def: GradientDefinition): number => {
    const until = def.warmup?.until ?? 0;
    const loopW = def.gradient.width;

    if (t < Renderer.WARMUP_FRAC) {
      const u = t / Renderer.WARMUP_FRAC;
      return u * until;
    }
    if (t < Renderer.WARMUP_FRAC + Renderer.LOOP_FRAC) {
      const u = (t - Renderer.WARMUP_FRAC) / Renderer.LOOP_FRAC;
      return until + u * loopW;
    }

    const u =
      (t - Renderer.WARMUP_FRAC - Renderer.LOOP_FRAC) /
      Renderer.LOOP_REPEAT_FRAC;
    return until + u * (0.2 * loopW);
  },

  paintPreview: (canvas: HTMLCanvasElement, def: GradientDefinition): void => {
    const ctx = canvas.getContext("2d");
    if (!ctx) {
      return;
    }

    console.log(JSON.stringify(def, null, 2));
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

    const sampleFN = buildGradient(def).fn;
    for (let x = 0; x < w; x++) {
      const t = (x + 0.5) / w;
      const iter = Renderer.iterationAtCanvasT(t, def);
      const [r, g, b] = sampleFN(iter);

      for (let y = 0; y < h; y++) {
        const i = (y * w + x) * 4;
        data[i] = r;
        data[i + 1] = g;
        data[i + 2] = b;
        data[i + 3] = 255;
      }
    }

    ctx.putImageData(imageData, 0, 0);
  },
};
