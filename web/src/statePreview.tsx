import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "@material/web/dialog/dialog.js";
import "@material/web/iconbutton/icon-button.js";
import "@material/web/button/outlined-button.js";
import "@material/web/button/text-button.js";
import "@material/web/textfield/outlined-text-field.js";
import "@material/web/menu/menu.js";
import "@material/web/menu/menu-item.js";
import "@material/web/tabs/tabs.js";
import "@material/web/tabs/primary-tab.js";
import "@material/web/switch/switch.js";
import "./index.css";
import "./statePreviews/preview.css";
import { StatePreview } from "./statePreviews/StatePreview";

const state = document.body.dataset.state ?? "";

if (document.body.dataset.previewCompact === "true") {
  document.documentElement.dataset.previewCompact = "true";
}

if (state === "graph-measuring") {
  Object.defineProperty(document, "fonts", {
    configurable: true,
    value: { ready: new Promise(() => {}) },
  });
}

if (state === "graph-measurement-error") {
  Object.defineProperty(HTMLCanvasElement.prototype, "getContext", {
    configurable: true,
    value: () => null,
  });
}

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <StatePreview state={state} />
  </StrictMode>,
);
