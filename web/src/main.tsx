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
import App from "./App";
import { AppStatusPage } from "./components/AppStatusPage";
import "./index.css";

const page = document.body.dataset.grafitPage;

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    {page === "not-found" ? (
      <AppStatusPage variant="not-found" />
    ) : page === "error" ? (
      <AppStatusPage variant="error" />
    ) : (
      <App />
    )}
  </StrictMode>,
);
