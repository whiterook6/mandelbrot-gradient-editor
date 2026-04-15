import {
  useEffect,
  useRef,
  useState,
  type ChangeEvent,
} from "react";
import type { GradientDefinition } from "./gradient";
import { Renderer } from "./renderer";

export function App() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [definition, setDefinition] = useState<GradientDefinition>({
    id: "",
    title: "",
    warmup: undefined,
    gradient: {
      width: 1,
      stops: []
    }
  });

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) {
      return;
    }

    Renderer.paintPreview(canvas, definition);
  }, [definition])

  const onChangeID = (event: ChangeEvent<HTMLInputElement>) => {
    setDefinition({
      ...definition,
      id: event.target.value,
    });
  };

  const onChangeTitle = (event: ChangeEvent<HTMLInputElement>) => {
    setDefinition({
      ...definition,
      title: event.target.value,
    });
  };

  const onToggleWarmup = (event: ChangeEvent<HTMLInputElement>) => {
    if (event.target.checked) {
      setDefinition({
        ...definition,
        warmup: {
          until: 0,
          stops: []
        }
      });
    } else {
      setDefinition({
        ...definition,
        warmup: undefined
      });
    }
  };

  const onChangeWarmupUntil = (event: ChangeEvent<HTMLInputElement>) => {
    setDefinition({
      ...definition,
      warmup: {
        ...(definition.warmup || { stops: [] }),
        until: Number(event.target.value)
      }
    });
  };
  
  return (
    <div id="app">
      <div className="canvas-container">
        <canvas ref={canvasRef} />
      </div>
      <div className="controls-container">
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
              onChange={onChangeID}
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
              onChange={onChangeTitle}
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
                onChange={onToggleWarmup}
                aria-describedby="gradient-warmup-hint"
              />
              <span id="gradient-warmup-hint" className="gradient-form__hint">
                Use a non-repeating ramp before the loop
              </span>
            </div>
          </div>
          {definition.warmup && (
            <>
              <h2>Warm up</h2>
              <div className="gradient-form__row">
                <label className="gradient-form__label" htmlFor="gradient-warmup-until">
                  Warmup Until
                </label>
                <input
                  id="gradient-warmup-until"
                  className="gradient-form__input"
                  type="number"
                  value={definition.warmup.until}
                  onChange={onChangeWarmupUntil}
                />
              </div>
              <div className="gradient-form__row">
                <label className="gradient-form__label" >Stops</label>
                <div className="gradient-form__value">
                  {definition.warmup?.stops.length || 0}
                </div>
              </div>
            </>
          )}
        </form>
      </div>
    </div>
  );
}
