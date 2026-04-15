export type Gradient = {
  id: string;
  title: string;
  fn: (x: number) => [number, number, number];
};

export type EasingFunction =
  | "ease-in"
  | "ease-out"
  | "ease-in-out"
  | "linear"
  | "step-start"
  | "step-end";

export type GradientStop = {
  rgb: [number, number, number];
  position: number;
  nextSegment: EasingFunction;
};

export type GradientDefinition = {
  id: string;
  title: string;
  warmup?: {
    until: number;
    stops: Array<GradientStop>;
  };
  gradient: {
    width: number;
    stops: Array<GradientStop>;
  };
};

function clamp(n: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, n));
}

function clampRgb(rgb: [number, number, number]): [number, number, number] {
  return [
    Math.round(clamp(rgb[0], 0, 255)),
    Math.round(clamp(rgb[1], 0, 255)),
    Math.round(clamp(rgb[2], 0, 255)),
  ];
}

function applyEasing(kind: EasingFunction, t: number): number {
  const x = clamp(t, 0, 1);
  switch (kind) {
    case "linear":
      return x;
    case "ease-in":
      return x * x;
    case "ease-out": {
      const u = 1 - x;
      return 1 - u * u;
    }
    case "ease-in-out":
      return x < 0.5 ? 2 * x * x : 1 - Math.pow(-2 * x + 2, 2) / 2;
    case "step-start":
      return x > 0 ? 1 : 0;
    case "step-end":
      return x >= 1 ? 1 : 0;
    default: {
      const _exhaustive: never = kind;
      return _exhaustive;
    }
  }
}

function lerpRgb(
  a: [number, number, number],
  b: [number, number, number],
  t: number,
): [number, number, number] {
  const u = clamp(t, 0, 1);
  return clampRgb([
    a[0] + (b[0] - a[0]) * u,
    a[1] + (b[1] - a[1]) * u,
    a[2] + (b[2] - a[2]) * u,
  ]);
}

/** Drops invalid stops (position === forbidden) and sorts by position ascending. */
function prepareStops(
  stops: Array<GradientStop>,
  forbiddenPosition: number,
): Array<GradientStop> {
  return stops
    .filter((s) => s.position !== forbiddenPosition)
    .slice()
    .sort((a, b) => a.position - b.position);
}

function loopFirstColor(stops: Array<GradientStop>): [number, number, number] {
  if (stops.length === 0) {
    return [0, 0, 0];
  }
  return clampRgb(stops[0].rgb);
}

/**
 * Warmup: interior segments match open-range interpolation; the tail
 * `[last.position, until)` eases from the last warmup stop into the first loop stop
 * using {@link GradientStop.nextSegment} on the last warmup stop (handoff into the loop).
 */
function sampleWarmup(
  stops: Array<GradientStop>,
  u: number,
  until: number,
  loopFirst: [number, number, number],
): [number, number, number] {
  if (stops.length === 0) {
    return [0, 0, 0];
  }

  const first = stops[0];
  const last = stops[stops.length - 1];

  if (u <= first.position) {
    return clampRgb(first.rgb);
  }

  for (let i = 0; i < stops.length - 1; i++) {
    const a = stops[i];
    const b = stops[i + 1];
    if (u >= a.position && u <= b.position) {
      if (b.position === a.position) {
        continue;
      }
      const t = (u - a.position) / (b.position - a.position);
      const te = applyEasing(a.nextSegment, t);
      return lerpRgb(a.rgb, b.rgb, te);
    }
  }

  if (u < until && until > last.position) {
    const s = (u - last.position) / (until - last.position);
    const te = applyEasing(last.nextSegment, s);
    return lerpRgb(last.rgb, loopFirst, te);
  }

  return clampRgb(last.rgb);
}

/**
 * Periodic sampling on [0, width): interior segments between sorted stops; closing segment
 * from last stop back to first uses last stop's nextSegment (loop seam).
 */
function samplePeriodic(
  stops: Array<GradientStop>,
  u: number,
  width: number,
): [number, number, number] {
  if (width <= 0 || !Number.isFinite(width)) {
    return [0, 0, 0];
  }

  let phase = u % width;
  if (phase < 0) {
    phase += width;
  }

  if (stops.length === 0) {
    return [0, 0, 0];
  }
  if (stops.length === 1) {
    return clampRgb(stops[0].rgb);
  }

  const first = stops[0];
  const last = stops[stops.length - 1];

  for (let i = 0; i < stops.length - 1; i++) {
    const a = stops[i];
    const b = stops[i + 1];
    if (phase >= a.position && phase <= b.position) {
      if (b.position === a.position) {
        continue;
      }
      const t = (phase - a.position) / (b.position - a.position);
      const te = applyEasing(a.nextSegment, t);
      return lerpRgb(a.rgb, b.rgb, te);
    }
  }

  const wrapLen = width - last.position + first.position;
  if (wrapLen <= 0 || !Number.isFinite(wrapLen)) {
    return clampRgb(last.rgb);
  }

  let span: number;
  if (phase >= last.position) {
    span = phase - last.position;
  } else if (phase < first.position) {
    span = width - last.position + phase;
  } else {
    return clampRgb(last.rgb);
  }

  const t = span / wrapLen;
  const te = applyEasing(last.nextSegment, t);
  return lerpRgb(last.rgb, first.rgb, te);
}

/**
 * Compiles a {@link GradientDefinition} into a {@link Gradient} sampler.
 *
 * Conventions:
 * - Warmup (if present) applies for iteration `x` in `[0, until)`; iteration `until` and above use the loop.
 *   The warmup tail `[lastStop.position, until)` eases into the first loop stop color.
 * - Stops with `position === until` (warmup) or `position === width` (loop) are invalid and ignored.
 * - Loop phase uses `((x - until) % width + width) % width`.
 */
export function buildGradient(definition: GradientDefinition): Gradient {
  const { id, title, warmup, gradient } = definition;
  const width = gradient.width;
  const loopStops = prepareStops(gradient.stops, width);

  const until = warmup?.until ?? 0;
  const warmStops =
    warmup !== undefined ? prepareStops(warmup.stops, until) : [];

  const firstLoop = loopFirstColor(loopStops);

  return {
    id,
    title,
    fn(x: number) {
      if (!Number.isFinite(x)) {
        return [0, 0, 0];
      } else if (x < 0) {
        return [0, 0, 0];
      }

      if (warmup !== undefined && until >= 0 && x < until) {
        return sampleWarmup(warmStops, x, until, firstLoop);
      }

      const shifted = x - until;
      const phase = ((shifted % width) + width) % width;
      return samplePeriodic(loopStops, phase, width);
    },
  };
}
