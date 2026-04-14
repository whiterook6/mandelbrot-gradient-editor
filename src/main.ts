import "./style.css";
import { colorForIteration } from "./gradient";

const root = document.querySelector<HTMLDivElement>("#app");
if (!root) throw new Error("Missing #app root element");

root.innerHTML = `
  <main style="padding: 16px;">
    <h1 style="margin: 0 0 8px 0; font-size: 16px; font-weight: 600;">Gradient editor</h1>
    <p style="margin: 0; opacity: 0.7;">Scaffold ready. Next: draw/edit a gradient.</p>
    <p style="margin: 12px 0 0 0; font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, 'Liberation Mono', 'Courier New', monospace; font-size: 12px;">
      Example: iteration 42 → <span id="sample"></span>
    </p>
  </main>
`;

const sample = root.querySelector<HTMLSpanElement>("#sample");
if (sample) sample.textContent = colorForIteration(42, 100);

