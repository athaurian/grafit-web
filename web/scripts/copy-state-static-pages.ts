import { copyFileSync, mkdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { STATIC_PREVIEWS } from "../src/statePreviews/manifest.ts";

const sourceDir = fileURLToPath(new URL("../states", import.meta.url));
const targetDir = fileURLToPath(
  new URL("../states-dist/states", import.meta.url),
);

mkdirSync(targetDir, { recursive: true });
copyFileSync(`${sourceDir}/index.html`, `${targetDir}/index.html`);
for (const preview of STATIC_PREVIEWS) {
  copyFileSync(
    `${sourceDir}/${preview.id}.html`,
    `${targetDir}/${preview.id}.html`,
  );
}
console.log(
  `Copied the gallery and ${STATIC_PREVIEWS.length} static state pages to ${targetDir}`,
);
