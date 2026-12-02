import { mkdirSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { REACT_PREVIEWS, STATIC_PREVIEWS } from "../src/statePreviews/manifest.ts";

const statesDir = fileURLToPath(new URL("../states", import.meta.url));
mkdirSync(statesDir, { recursive: true });

const themeScript = `<script>
      (function () {
        try {
          var stored = localStorage.getItem("grafit:theme");
          var light =
            stored === "light" ||
            (stored !== "dark" &&
              window.matchMedia("(prefers-color-scheme: light)").matches);
          document.documentElement.dataset.theme = light ? "light" : "dark";
        } catch (error) {
          document.documentElement.dataset.theme = "dark";
        }
      })();
    </script>`;

function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

for (const preview of REACT_PREVIEWS) {
  const compact = "compact" in preview && preview.compact;
  const html = `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <meta name="color-scheme" content="dark light" />
    <meta name="robots" content="noindex" />
    ${themeScript}
    <title>${escapeHtml(preview.title)} - Grafit state preview</title>
  </head>
  <body data-grafit-page="state-preview" data-state="${preview.id}"${compact ? ' data-preview-compact="true"' : ""}>
    <div id="root"></div>
    <noscript>${escapeHtml(preview.title)}. Enable JavaScript to render this state preview.</noscript>
    <script type="module" src="../src/statePreview.tsx"></script>
  </body>
</html>
`;
  writeFileSync(`${statesDir}/${preview.id}.html`, html);
}

for (const preview of STATIC_PREVIEWS) {
  const html = `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <meta name="color-scheme" content="dark light" />
    <meta name="robots" content="noindex" />
    <title>${escapeHtml(preview.title)} - Grafit state preview</title>
  </head>
  <body data-preview-page="server-diagnostic">
${preview.bodyHtml}
  </body>
</html>
`;
  writeFileSync(`${statesDir}/${preview.id}.html`, html);
}

const groups = ["Full page", "Loading", "Error", "Warning", "Empty"];
const gallery = `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <meta name="color-scheme" content="dark light" />
    <meta name="robots" content="noindex" />
    <title>Grafit state previews</title>
    <style>
      :root {
        color-scheme: light dark;
        font-family: system-ui, sans-serif;
        background: Canvas;
        color: CanvasText;
      }
      body {
        margin: 0 auto;
        max-width: 980px;
        padding: 32px 24px 64px;
      }
      h1 {
        margin: 0 0 8px;
        font-size: 28px;
      }
      p {
        margin: 0 0 32px;
        opacity: 0.75;
        line-height: 1.5;
      }
      section {
        margin-top: 32px;
      }
      h2 {
        margin: 0 0 12px;
        font-size: 18px;
      }
      ul {
        display: grid;
        gap: 8px;
        margin: 0;
        padding: 0;
        list-style: none;
      }
      a {
        display: block;
        padding: 12px 14px;
        border: 1px solid color-mix(in srgb, CanvasText 18%, Canvas);
        border-radius: 10px;
        color: inherit;
        text-decoration: none;
      }
      a:hover {
        background: color-mix(in srgb, CanvasText 6%, Canvas);
      }
      strong {
        display: block;
        margin-bottom: 4px;
      }
      span {
        font-size: 13px;
        line-height: 1.4;
        opacity: 0.72;
      }
      code {
        font-family: ui-monospace, monospace;
      }
    </style>
  </head>
  <body>
    <h1>Grafit state previews</h1>
    <p>Generated review pages for loading, error, warning, and empty states. Run <code>bun run states:generate</code> after editing the manifest.</p>
    ${groups
      .map((group) => {
        const entries = [
          ...REACT_PREVIEWS.filter((preview) => preview.group === group),
          ...STATIC_PREVIEWS.filter((preview) => preview.group === group),
        ];
        if (entries.length === 0) return "";
        return `<section>
      <h2>${group}</h2>
      <ul>
        ${entries
          .map(
            (preview) =>
              `<li><a href="./${preview.id}.html"><strong>${escapeHtml(preview.title)}</strong><span>${escapeHtml(preview.description)}</span></a></li>`,
          )
          .join("\n        ")}
      </ul>
    </section>`;
      })
      .filter(Boolean)
      .join("\n    ")}
  </body>
</html>
`;

writeFileSync(`${statesDir}/index.html`, gallery);
console.log(
  `Generated ${REACT_PREVIEWS.length + STATIC_PREVIEWS.length} state pages and the gallery in ${statesDir}`,
);
