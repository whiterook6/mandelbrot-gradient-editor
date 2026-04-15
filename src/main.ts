import "./style.css";
import { type GradientDefinition, type GradientStop } from "./gradient.ts";
import { Renderer } from "./renderer.ts";

const canvas = document.querySelector<HTMLCanvasElement>("#canvas");
if (!canvas) {
  throw new Error("Canvas not found");
}

let definition: GradientDefinition = {
  id: "sample",
  title: "Sample Gradient",
  gradient: {
    width: 1,
    stops: [],
  },
};

const wireControls = () => {
  const changeID = (id: string) => {
    definition.id = id;
    Renderer.paintPreview(canvas, definition);
  };

  const changeTitle = (title: string) => {
    definition.title = title;
    Renderer.paintPreview(canvas, definition);
  };

  const setWarmup = (use: boolean) => {
    if (use && !definition.warmup) {
      definition.warmup = {
        until: 0,
        stops: [],
      };
    } else if (!use && definition.warmup) {
      delete definition.warmup;
    }

    Renderer.paintPreview(canvas, definition);
  };

  const setWarmupWidth = (until: number) => {
    if (!Number.isFinite(until) || until < 0) {
      return;
    }

    if (!definition.warmup) {
      definition.warmup = {
        until: until,
        stops: [],
      };
    } else if (definition.warmup.stops.length > 0) {
      definition.warmup.until = Math.max(
        definition.warmup.stops[definition.warmup.stops.length - 1].position,
        until,
      );
    } else {
      definition.warmup.until = until;
    }

    Renderer.paintPreview(canvas, definition);
  };

  const addWarmupStop = (stop: GradientStop) => {
    if (!definition.warmup) {
      definition.warmup = {
        until: stop.position + 1,
        stops: [stop],
      };
    } else {
      definition.warmup.stops = [...definition.warmup.stops, stop].sort(
        (a, b) => a.position - b.position,
      );
      definition.warmup.until = Math.max(
        definition.warmup.until,
        stop.position + 1,
      );
    }

    Renderer.paintPreview(canvas, definition);
  };

  const removeWarmupStop = (position: number) => {
    if (!definition.warmup) {
      return;
    }

    definition.warmup.stops = definition.warmup.stops.filter(
      (stop) => stop.position !== position,
    );
    Renderer.paintPreview(canvas, definition);
  };

  const setGradientWidth = (width: number) => {
    if (!Number.isFinite(width) || width < 0) {
      return;
    }

    if (definition.gradient.stops.length > 0) {
      definition.gradient.width = Math.max(
        definition.gradient.stops[definition.gradient.stops.length - 1]
          .position,
        width,
      );
    } else {
      definition.gradient.width = width;
    }

    Renderer.paintPreview(canvas, definition);
  };

  const addGradientStop = (stop: GradientStop) => {
    if (definition.gradient.stops.length > 0) {
      definition.gradient.stops = [...definition.gradient.stops, stop].sort(
        (a, b) => a.position - b.position,
      );
    } else {
      definition.gradient.stops = [stop];
    }
    definition.gradient.width = Math.max(
      definition.gradient.stops[definition.gradient.stops.length - 1].position,
      definition.gradient.width,
    );

    Renderer.paintPreview(canvas, definition);
  };

  const idInput = document.querySelector<HTMLInputElement>("#id");
  const titleInput = document.querySelector<HTMLInputElement>("#title");
  const useWarmupInput = document.querySelector<HTMLInputElement>("#useWarmup");

  if (idInput) {
    idInput.value = definition.id;
    idInput.addEventListener("input", () => {
      changeID(idInput.value);
    });
  }

  if (titleInput) {
    titleInput.value = definition.title;
    titleInput.addEventListener("input", () => {
      changeTitle(titleInput.value);
    });
  }

  if (useWarmupInput) {
    useWarmupInput.checked = !!definition.warmup;
    useWarmupInput.addEventListener("change", () => {
      setWarmup(useWarmupInput.checked);
    });
  }
};

const container = document.querySelector<HTMLElement>(".canvas-container");
wireControls();
if (canvas) {
  const redraw = () => {
    Renderer.paintPreview(canvas, definition);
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
