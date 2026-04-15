import {
  useEffect,
  useMemo,
  useReducer,
  useRef,
  useState,
  type ChangeEvent,
} from "react";
import type {
  EasingFunction,
  GradientDefinition,
  GradientStop,
} from "./gradient";
import { Renderer } from "./renderer";

type UIStop = GradientStop & { uiId: number };

type EditorDefinition = Omit<GradientDefinition, "warmup" | "gradient"> & {
  warmup?: {
    until: number;
    stops: Array<UIStop>;
  };
  gradient: {
    width: number;
    stops: Array<UIStop>;
  };
};

type EditorState = {
  definition: EditorDefinition;
  nextStopId: number;
};

type Action =
  | { type: "set-id"; id: string }
  | { type: "set-title"; title: string }
  | { type: "toggle-warmup"; enabled: boolean }
  | { type: "set-warmup-until"; until: number }
  | { type: "add-warmup-stop" }
  | { type: "update-warmup-stop-position"; uiId: number; position: number }
  | {
      type: "update-warmup-stop-color";
      uiId: number;
      rgb: [number, number, number];
    }
  | {
      type: "update-warmup-stop-next-segment";
      uiId: number;
      nextSegment: EasingFunction;
    }
  | { type: "remove-warmup-stop"; uiId: number }
  | { type: "set-loop-width"; width: number }
  | { type: "add-loop-stop" }
  | { type: "update-loop-stop-position"; uiId: number; position: number }
  | {
      type: "update-loop-stop-color";
      uiId: number;
      rgb: [number, number, number];
    }
  | {
      type: "update-loop-stop-next-segment";
      uiId: number;
      nextSegment: EasingFunction;
    }
  | { type: "remove-loop-stop"; uiId: number };

const EASING_OPTIONS: Array<EasingFunction> = [
  "linear",
  "ease-in",
  "ease-out",
  "ease-in-out",
  "step-start",
  "step-end",
];

function rgbToHex(rgb: [number, number, number]): string {
  const [r, g, b] = rgb;
  const toHex = (value: number) =>
    Math.max(0, Math.min(255, Math.round(value)))
      .toString(16)
      .padStart(2, "0");
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
}

function hexToRgb(hex: string): [number, number, number] {
  const parsed = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex);
  if (!parsed) {
    return [255, 255, 255];
  }
  return [
    Number.parseInt(parsed[1], 16),
    Number.parseInt(parsed[2], 16),
    Number.parseInt(parsed[3], 16),
  ];
}

function sliderMax(maxExclusive: number): number {
  return Math.max(0, Math.floor(maxExclusive) - 1);
}

function clampPosition(position: number, maxExclusive: number): number {
  const max = sliderMax(maxExclusive);
  if (!Number.isFinite(position)) {
    return 0;
  }
  return Math.max(0, Math.min(max, Math.floor(position)));
}

function normalizeStops(
  stops: Array<UIStop>,
  maxExclusive: number,
): Array<UIStop> {
  return [...stops]
    .map((stop) => ({
      ...stop,
      position: clampPosition(stop.position, maxExclusive),
    }))
    .sort((a, b) => a.position - b.position || a.uiId - b.uiId);
}

function nextStopPosition(stops: Array<UIStop>, maxExclusive: number): number {
  if (stops.length === 0) {
    return 0;
  }
  const last = normalizeStops(stops, maxExclusive)[stops.length - 1];
  return clampPosition(last.position + 1, maxExclusive);
}

function addStop(
  stops: Array<UIStop>,
  maxExclusive: number,
  nextStopId: number,
): { stops: Array<UIStop>; nextStopId: number } {
  const stop: UIStop = {
    uiId: nextStopId,
    position: nextStopPosition(stops, maxExclusive),
    rgb: [255, 255, 255],
    nextSegment: "linear",
  };
  return {
    stops: normalizeStops([...stops, stop], maxExclusive),
    nextStopId: nextStopId + 1,
  };
}

function toGradientDefinition(editor: EditorDefinition): GradientDefinition {
  return {
    id: editor.id,
    title: editor.title,
    warmup: editor.warmup
      ? {
          until: editor.warmup.until,
          stops: editor.warmup.stops.map((stop) => ({
            position: stop.position,
            rgb: stop.rgb,
            nextSegment: stop.nextSegment,
          })),
        }
      : undefined,
    gradient: {
      width: editor.gradient.width,
      stops: editor.gradient.stops.map((stop) => ({
        position: stop.position,
        rgb: stop.rgb,
        nextSegment: stop.nextSegment,
      })),
    },
  };
}

function reducer(state: EditorState, action: Action): EditorState {
  const { definition } = state;
  switch (action.type) {
    case "set-id":
      return { ...state, definition: { ...definition, id: action.id } };
    case "set-title":
      return { ...state, definition: { ...definition, title: action.title } };
    case "toggle-warmup":
      return {
        ...state,
        definition: {
          ...definition,
          warmup: action.enabled
            ? (definition.warmup ?? { until: 0, stops: [] })
            : undefined,
        },
      };
    case "set-warmup-until": {
      const until = Math.max(0, action.until);
      const warmup = definition.warmup ?? { until, stops: [] };
      return {
        ...state,
        definition: {
          ...definition,
          warmup: {
            until,
            stops: normalizeStops(warmup.stops, until),
          },
        },
      };
    }
    case "add-warmup-stop": {
      if (!definition.warmup) {
        return state;
      }
      const result = addStop(
        definition.warmup.stops,
        definition.warmup.until,
        state.nextStopId,
      );
      return {
        nextStopId: result.nextStopId,
        definition: {
          ...definition,
          warmup: {
            ...definition.warmup,
            stops: result.stops,
          },
        },
      };
    }
    case "update-warmup-stop-position": {
      if (!definition.warmup) {
        return state;
      }
      const maxExclusive = definition.warmup.until;
      return {
        ...state,
        definition: {
          ...definition,
          warmup: {
            ...definition.warmup,
            stops: normalizeStops(
              definition.warmup.stops.map((stop) =>
                stop.uiId === action.uiId
                  ? {
                      ...stop,
                      position: clampPosition(action.position, maxExclusive),
                    }
                  : stop,
              ),
              maxExclusive,
            ),
          },
        },
      };
    }
    case "update-warmup-stop-color": {
      if (!definition.warmup) {
        return state;
      }
      return {
        ...state,
        definition: {
          ...definition,
          warmup: {
            ...definition.warmup,
            stops: definition.warmup.stops.map((stop) =>
              stop.uiId === action.uiId ? { ...stop, rgb: action.rgb } : stop,
            ),
          },
        },
      };
    }
    case "remove-warmup-stop": {
      if (!definition.warmup) {
        return state;
      }
      return {
        ...state,
        definition: {
          ...definition,
          warmup: {
            ...definition.warmup,
            stops: definition.warmup.stops.filter(
              (stop) => stop.uiId !== action.uiId,
            ),
          },
        },
      };
    }
    case "update-warmup-stop-next-segment": {
      if (!definition.warmup) {
        return state;
      }
      return {
        ...state,
        definition: {
          ...definition,
          warmup: {
            ...definition.warmup,
            stops: definition.warmup.stops.map((stop) =>
              stop.uiId === action.uiId
                ? { ...stop, nextSegment: action.nextSegment }
                : stop,
            ),
          },
        },
      };
    }
    case "set-loop-width": {
      const width = Math.max(1, action.width);
      return {
        ...state,
        definition: {
          ...definition,
          gradient: {
            ...definition.gradient,
            width,
            stops: normalizeStops(definition.gradient.stops, width),
          },
        },
      };
    }
    case "add-loop-stop": {
      const result = addStop(
        definition.gradient.stops,
        definition.gradient.width,
        state.nextStopId,
      );
      return {
        nextStopId: result.nextStopId,
        definition: {
          ...definition,
          gradient: {
            ...definition.gradient,
            stops: result.stops,
          },
        },
      };
    }
    case "update-loop-stop-position": {
      const maxExclusive = definition.gradient.width;
      return {
        ...state,
        definition: {
          ...definition,
          gradient: {
            ...definition.gradient,
            stops: normalizeStops(
              definition.gradient.stops.map((stop) =>
                stop.uiId === action.uiId
                  ? {
                      ...stop,
                      position: clampPosition(action.position, maxExclusive),
                    }
                  : stop,
              ),
              maxExclusive,
            ),
          },
        },
      };
    }
    case "update-loop-stop-color":
      return {
        ...state,
        definition: {
          ...definition,
          gradient: {
            ...definition.gradient,
            stops: definition.gradient.stops.map((stop) =>
              stop.uiId === action.uiId ? { ...stop, rgb: action.rgb } : stop,
            ),
          },
        },
      };
    case "remove-loop-stop":
      return {
        ...state,
        definition: {
          ...definition,
          gradient: {
            ...definition.gradient,
            stops: definition.gradient.stops.filter(
              (stop) => stop.uiId !== action.uiId,
            ),
          },
        },
      };
    case "update-loop-stop-next-segment":
      return {
        ...state,
        definition: {
          ...definition,
          gradient: {
            ...definition.gradient,
            stops: definition.gradient.stops.map((stop) =>
              stop.uiId === action.uiId
                ? { ...stop, nextSegment: action.nextSegment }
                : stop,
            ),
          },
        },
      };
    default:
      return state;
  }
}

type StopListEditorProps = {
  sectionTitle: string;
  addLabel: string;
  emptyLabel: string;
  stops: Array<UIStop>;
  maxExclusive: number;
  onAdd: () => void;
  onChangePosition: (uiId: number, value: number) => void;
  onChangeColor: (uiId: number, rgb: [number, number, number]) => void;
  onChangeNextSegment: (uiId: number, nextSegment: EasingFunction) => void;
  onRemove: (uiId: number) => void;
};

function StopListEditor({
  sectionTitle,
  addLabel,
  emptyLabel,
  stops,
  maxExclusive,
  onAdd,
  onChangePosition,
  onChangeColor,
  onChangeNextSegment,
  onRemove,
}: StopListEditorProps) {
  const max = sliderMax(maxExclusive);
  return (
    <>
      <div className="gradient-form__row">
        <label className="gradient-form__label">{sectionTitle}</label>
        <div className="gradient-form__stops-head">
          <button
            className="gradient-form__button"
            type="button"
            onClick={onAdd}
          >
            {addLabel}
          </button>
        </div>
      </div>
      <div className="gradient-form__stop-list">
        {stops.length === 0 ? (
          <p className="gradient-form__empty">{emptyLabel}</p>
        ) : (
          stops.map((stop, index) => (
            <div className="gradient-form__stop-row" key={stop.uiId}>
              <div className="gradient-form__stop-position">
                <input
                  className="gradient-form__slider"
                  type="range"
                  min={0}
                  max={max}
                  step={1}
                  value={clampPosition(stop.position, maxExclusive)}
                  onChange={(event) =>
                    onChangePosition(
                      stop.uiId,
                      Number(event.currentTarget.value),
                    )
                  }
                  aria-label={`${sectionTitle} ${index + 1} position`}
                />
                <span className="gradient-form__stop-position-value">
                  {clampPosition(stop.position, maxExclusive)}
                </span>
              </div>
              <input
                className="gradient-form__color"
                type="color"
                value={rgbToHex(stop.rgb)}
                onChange={(event) =>
                  onChangeColor(stop.uiId, hexToRgb(event.currentTarget.value))
                }
                aria-label={`${sectionTitle} ${index + 1} color`}
              />
              <label className="gradient-form__stop-segment">
                <span className="gradient-form__stop-segment-label">
                  To next:
                </span>
                <select
                  className="gradient-form__input gradient-form__select"
                  value={stop.nextSegment}
                  onChange={(event) =>
                    onChangeNextSegment(
                      stop.uiId,
                      event.currentTarget.value as EasingFunction,
                    )
                  }
                  aria-label={`${sectionTitle} ${index + 1} easing to next stop`}
                >
                  {EASING_OPTIONS.map((easing) => (
                    <option key={easing} value={easing}>
                      {easing}
                    </option>
                  ))}
                </select>
              </label>
              <button
                className="gradient-form__button gradient-form__button--quiet"
                type="button"
                onClick={() => onRemove(stop.uiId)}
              >
                Remove
              </button>
            </div>
          ))
        )}
      </div>
    </>
  );
}

const initialState: EditorState = {
  nextStopId: 1,
  definition: {
    id: "",
    title: "",
    warmup: undefined,
    gradient: {
      width: 1,
      stops: [],
    },
  },
};

export function App() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const previewContainerRef = useRef<HTMLDivElement>(null);
  const copyResetTimerRef = useRef<number | null>(null);
  const [copyState, setCopyState] = useState<"idle" | "copied" | "error">(
    "idle",
  );
  const [{ definition }, dispatch] = useReducer(reducer, initialState);

  const gradientDefinition = useMemo(
    () => toGradientDefinition(definition),
    [definition],
  );
  const gradientJson = useMemo(
    () => JSON.stringify(gradientDefinition, null, 2),
    [gradientDefinition],
  );
  const latestGradientRef = useRef(gradientDefinition);
  latestGradientRef.current = gradientDefinition;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) {
      return;
    }
    Renderer.paintPreview(canvas, gradientDefinition);
  }, [gradientDefinition]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) {
      return;
    }
    const container = previewContainerRef.current;
    const repaint = () =>
      Renderer.paintPreview(canvas, latestGradientRef.current);

    if (container && typeof ResizeObserver !== "undefined") {
      const ro = new ResizeObserver(() => {
        repaint();
      });
      ro.observe(container);
      return () => {
        ro.disconnect();
      };
    }

    window.addEventListener("resize", repaint);
    return () => {
      window.removeEventListener("resize", repaint);
    };
  }, []);

  useEffect(() => {
    return () => {
      if (copyResetTimerRef.current !== null) {
        window.clearTimeout(copyResetTimerRef.current);
      }
    };
  }, []);

  const setCopyStateWithReset = (
    value: "copied" | "error",
    delayMs: number,
  ) => {
    if (copyResetTimerRef.current !== null) {
      window.clearTimeout(copyResetTimerRef.current);
    }
    setCopyState(value);
    copyResetTimerRef.current = window.setTimeout(() => {
      setCopyState("idle");
      copyResetTimerRef.current = null;
    }, delayMs);
  };

  const onCopyJson = async () => {
    try {
      await navigator.clipboard.writeText(gradientJson);
      setCopyStateWithReset("copied", 1200);
    } catch {
      setCopyStateWithReset("error", 1600);
    }
  };

  return (
    <div id="app">
      <div className="canvas-container" ref={previewContainerRef}>
        <canvas ref={canvasRef} />
      </div>
      <div className="controls-container">
        <div className="controls-pane controls-pane--left">
          <form
            className="gradient-form"
            onSubmit={(event) => {
              event.preventDefault();
            }}
          >
            <div className="gradient-form__row">
              <label className="gradient-form__label" htmlFor="gradient-id">
                ID
              </label>
              <input
                id="gradient-id"
                className="gradient-form__input"
                type="text"
                value={definition.id}
                onChange={(event: ChangeEvent<HTMLInputElement>) =>
                  dispatch({ type: "set-id", id: event.currentTarget.value })
                }
                placeholder="e.g. sunset-ridge"
                autoComplete="off"
                spellCheck={false}
              />
            </div>
            <div className="gradient-form__row">
              <label className="gradient-form__label" htmlFor="gradient-title">
                Title
              </label>
              <input
                id="gradient-title"
                className="gradient-form__input"
                type="text"
                value={definition.title}
                onChange={(event: ChangeEvent<HTMLInputElement>) =>
                  dispatch({
                    type: "set-title",
                    title: event.currentTarget.value,
                  })
                }
                placeholder="Display name"
                autoComplete="off"
                spellCheck={false}
              />
            </div>
            <div className="gradient-form__row">
              <label className="gradient-form__label" htmlFor="gradient-warmup">
                Warmup
              </label>
              <div className="gradient-form__checkbox-wrap">
                <input
                  id="gradient-warmup"
                  className="gradient-form__checkbox"
                  type="checkbox"
                  checked={!!definition.warmup}
                  onChange={(event: ChangeEvent<HTMLInputElement>) =>
                    dispatch({
                      type: "toggle-warmup",
                      enabled: event.currentTarget.checked,
                    })
                  }
                  aria-describedby="gradient-warmup-hint"
                />
                <span id="gradient-warmup-hint" className="gradient-form__hint">
                  Use a non-repeating ramp before the loop
                </span>
              </div>
            </div>

            {definition.warmup && (
              <>
                <h2 className="gradient-form__section-title">Warmup</h2>
                <div className="gradient-form__row">
                  <label
                    className="gradient-form__label"
                    htmlFor="gradient-warmup-until"
                  >
                    Warmup Until
                  </label>
                  <input
                    id="gradient-warmup-until"
                    className="gradient-form__input"
                    type="number"
                    min={0}
                    value={definition.warmup.until}
                    onChange={(event: ChangeEvent<HTMLInputElement>) =>
                      dispatch({
                        type: "set-warmup-until",
                        until: Number(event.currentTarget.value),
                      })
                    }
                  />
                </div>
                <StopListEditor
                  sectionTitle="Stops"
                  addLabel="Add stop"
                  emptyLabel="No warmup stops yet."
                  stops={definition.warmup.stops}
                  maxExclusive={definition.warmup.until}
                  onAdd={() => dispatch({ type: "add-warmup-stop" })}
                  onChangePosition={(uiId, position) =>
                    dispatch({
                      type: "update-warmup-stop-position",
                      uiId,
                      position,
                    })
                  }
                  onChangeColor={(uiId, rgb) =>
                    dispatch({ type: "update-warmup-stop-color", uiId, rgb })
                  }
                  onChangeNextSegment={(uiId, nextSegment) =>
                    dispatch({
                      type: "update-warmup-stop-next-segment",
                      uiId,
                      nextSegment,
                    })
                  }
                  onRemove={(uiId) =>
                    dispatch({ type: "remove-warmup-stop", uiId })
                  }
                />
              </>
            )}

            <h2 className="gradient-form__section-title gradient-form__section-title--spaced">
              Loop
            </h2>
            <div className="gradient-form__row">
              <label
                className="gradient-form__label"
                htmlFor="gradient-loop-width"
              >
                Loop Width
              </label>
              <input
                id="gradient-loop-width"
                className="gradient-form__input"
                type="number"
                min={1}
                value={definition.gradient.width}
                onChange={(event: ChangeEvent<HTMLInputElement>) =>
                  dispatch({
                    type: "set-loop-width",
                    width: Number(event.currentTarget.value),
                  })
                }
              />
            </div>
            <StopListEditor
              sectionTitle="Loop Stops"
              addLabel="Add stop"
              emptyLabel="No loop stops yet."
              stops={definition.gradient.stops}
              maxExclusive={definition.gradient.width}
              onAdd={() => dispatch({ type: "add-loop-stop" })}
              onChangePosition={(uiId, position) =>
                dispatch({ type: "update-loop-stop-position", uiId, position })
              }
              onChangeColor={(uiId, rgb) =>
                dispatch({ type: "update-loop-stop-color", uiId, rgb })
              }
              onChangeNextSegment={(uiId, nextSegment) =>
                dispatch({
                  type: "update-loop-stop-next-segment",
                  uiId,
                  nextSegment,
                })
              }
              onRemove={(uiId) => dispatch({ type: "remove-loop-stop", uiId })}
            />
          </form>
        </div>
        <div className="controls-pane controls-pane--right">
          <div className="json-panel">
            <div className="json-panel__head">
              <h2 className="json-panel__title">Gradient JSON</h2>
              <button
                className="gradient-form__button"
                type="button"
                onClick={onCopyJson}
              >
                {copyState === "copied"
                  ? "Copied!"
                  : copyState === "error"
                    ? "Copy failed"
                    : "Copy JSON"}
              </button>
            </div>
            <pre className="json-panel__code">{gradientJson}</pre>
          </div>
        </div>
      </div>
    </div>
  );
}
