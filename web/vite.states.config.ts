import { readdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { viteSingleFile } from "vite-plugin-singlefile";

const statesDir = fileURLToPath(new URL("./states", import.meta.url));

const stateEntries = Object.fromEntries(
  readdirSync(statesDir)
    .filter(
      (name) =>
        name.endsWith(".html") &&
        name !== "index.html" &&
        !name.startsWith("server-build-missing-"),
    )
    .map((name) => [
      `state-${name.replace(/\.html$/, "")}`,
      `${statesDir}/${name}`,
    ]),
);

export default defineConfig({
  base: process.env.VITE_STATE_BASE_PATH ?? "/",
  plugins: [
    react(),
    tailwindcss(),
    viteSingleFile({ useRecommendedBuildConfig: false }),
  ],
  build: {
    outDir: "states-dist",
    emptyOutDir: true,
    cssCodeSplit: false,
    assetsInlineLimit: 100_000_000,
    assetsDir: "",
    chunkSizeWarningLimit: 100_000_000,
    rollupOptions: {
      input: stateEntries,
    },
  },
});
