import { readFileSync } from "node:fs";
import { describe, test } from "bun:test";

const css = readFileSync(new URL("../src/index.css", import.meta.url), "utf8");

function block(selector: string): string {
  const start = css.indexOf(selector);
  if (start < 0) throw new Error(`Missing ${selector}`);
  const open = css.indexOf("{", start);
  let depth = 0;
  for (let index = open; index < css.length; index += 1) {
    if (css[index] === "{") depth += 1;
    if (css[index] === "}") {
      depth -= 1;
      if (depth === 0) return css.slice(open + 1, index);
    }
  }
  throw new Error(`Unclosed ${selector}`);
}

const dark = block(":root {");
const light = block(':root[data-theme="light"] {');
const modes = [
  ["dark", dark],
  ["light", light],
] as const;

function token(source: string, name: string): string {
  const match = source.match(new RegExp(`${name}:\\s*(#[0-9a-f]{6})`, "i"));
  if (!match) throw new Error(`Missing ${name}`);
  return match[1].toLowerCase();
}

function rgb(hex: string): [number, number, number] {
  const value = Number.parseInt(hex.slice(1), 16);
  return [(value >> 16) & 255, (value >> 8) & 255, value & 255];
}

function hex(values: readonly number[]): string {
  return `#${values
    .map((value) => Math.round(value).toString(16).padStart(2, "0"))
    .join("")}`;
}

function channel(value: number): number {
  const normalized = value / 255;
  return normalized <= 0.04045
    ? normalized / 12.92
    : ((normalized + 0.055) / 1.055) ** 2.4;
}

function luminance(color: string): number {
  const [red, green, blue] = rgb(color);
  return 0.2126 * channel(red) + 0.7152 * channel(green) + 0.0722 * channel(blue);
}

function contrast(first: string, second: string): number {
  const firstLuminance = luminance(first);
  const secondLuminance = luminance(second);
  return (
    (Math.max(firstLuminance, secondLuminance) + 0.05) /
    (Math.min(firstLuminance, secondLuminance) + 0.05)
  );
}

function lstar(color: string): number {
  const value = luminance(color);
  return value > 216 / 24389 ? 116 * Math.cbrt(value) - 16 : (24389 / 27) * value;
}

function blend(foreground: string, background: string, alpha: number): string {
  const foregroundRgb = rgb(foreground);
  const backgroundRgb = rgb(background);
  return hex(
    foregroundRgb.map(
      (value, index) => value * alpha + backgroundRgb[index] * (1 - alpha),
    ),
  );
}

interface MixSpec {
  first: string;
  percent: number;
  second: string;
}

function mixSpec(source: string, name: string): MixSpec {
  const declaration = source.match(new RegExp(`${name}:\\s*([\\s\\S]*?);`))?.[1];
  if (!declaration) throw new Error(`Missing ${name}`);
  const match = declaration
    .replace(/\s+/g, " ")
    .match(
      /color-mix\(\s*in srgb,\s*var\((--[a-z0-9-]+)\)\s+([\d.]+)%,\s*var\((--[a-z0-9-]+)\)\s*\)/i,
    );
  if (!match) throw new Error(`Unsupported ${name}`);
  return {
    first: match[1],
    percent: Number(match[2]) / 100,
    second: match[3],
  };
}

function mixContrast(source: string, spec: MixSpec, backgroundToken: string): number {
  const foreground = blend(
    token(source, spec.first),
    token(source, spec.second),
    spec.percent,
  );
  return contrast(foreground, token(source, backgroundToken));
}

const rolePairs: Array<[string, string]> = [
  ["--md-sys-color-on-surface", "--md-sys-color-surface"],
  ["--md-sys-color-on-surface", "--md-sys-color-surface-container-low"],
  ["--md-sys-color-on-surface", "--md-sys-color-surface-container-high"],
  ["--md-sys-color-on-surface-variant", "--md-sys-color-surface"],
  ["--md-sys-color-on-surface-variant", "--md-sys-color-surface-container-low"],
  ["--md-sys-color-on-surface-variant", "--md-sys-color-surface-container-high"],
  ["--md-sys-color-on-background", "--md-sys-color-background"],
  ["--md-sys-color-primary", "--md-sys-color-surface"],
  ["--md-sys-color-on-primary", "--md-sys-color-primary"],
  ["--md-sys-color-on-primary-container", "--md-sys-color-primary-container"],
  ["--md-sys-color-secondary", "--md-sys-color-surface"],
  ["--md-sys-color-on-secondary", "--md-sys-color-secondary"],
  ["--md-sys-color-on-secondary-container", "--md-sys-color-secondary-container"],
  ["--md-sys-color-tertiary", "--md-sys-color-surface"],
  ["--md-sys-color-on-tertiary", "--md-sys-color-tertiary"],
  ["--md-sys-color-on-tertiary-container", "--md-sys-color-tertiary-container"],
  ["--md-sys-color-error", "--md-sys-color-surface"],
  ["--md-sys-color-on-error", "--md-sys-color-error"],
  ["--md-sys-color-on-error-container", "--md-sys-color-error-container"],
  ["--md-sys-color-inverse-on-surface", "--md-sys-color-inverse-surface"],
  ["--md-sys-color-inverse-primary", "--md-sys-color-inverse-surface"],
];

const surfaceRoles = [
  "--md-sys-color-surface-container-lowest",
  "--md-sys-color-surface",
  "--md-sys-color-surface-container-low",
  "--md-sys-color-surface-container",
  "--md-sys-color-surface-container-high",
  "--md-sys-color-surface-container-highest",
];

const pillNames = [
  "book",
  "textbook",
  "notes",
  "docs",
  "video",
  "website",
  "tool",
  "practice",
  "exam",
  "quiz",
  "lab",
  "slide",
  "material",
];

describe("theme contrast", () => {
  test("keeps every text role pair above 4.5 to 1", () => {
    for (const [mode, source] of modes) {
      for (const [foregroundToken, backgroundToken] of rolePairs) {
        const ratio = contrast(
          token(source, foregroundToken),
          token(source, backgroundToken),
        );
        if (ratio < 4.5) {
          throw new Error(
            `${mode} ${foregroundToken} on ${backgroundToken} is ${ratio.toFixed(2)} to 1`,
          );
        }
      }
    }
  });

  test("keeps the surface container scale distinct and monotonic", () => {
    for (const [mode, source] of modes) {
      const values = surfaceRoles.map((name) => lstar(token(source, name)));
      const direction = Math.sign(values[values.length - 1] - values[0]);
      if (direction === 0) {
        throw new Error(`${mode} surface roles have no tonal range`);
      }
      for (let index = 1; index < values.length; index += 1) {
        const delta = values[index] - values[index - 1];
        if (Math.sign(delta) !== direction) {
          throw new Error(`${mode} ${surfaceRoles[index]} breaks surface role order`);
        }
        if (Math.abs(delta) < 1.5) {
          throw new Error(
            `${mode} ${surfaceRoles[index - 1]} to ${surfaceRoles[index]} is ${Math.abs(delta).toFixed(2)} L*`,
          );
        }
      }
      const surface = lstar(token(source, "--md-sys-color-surface"));
      const low = lstar(token(source, "--md-sys-color-surface-container-low"));
      if (Math.abs(low - surface) < 2) {
        throw new Error(
          `${mode} surface-container-low is ${Math.abs(low - surface).toFixed(2)} L* from surface`,
        );
      }
    }
  });

  test("keeps the graph grid above 2 to 1", () => {
    const spec = mixSpec(dark, "--gf-dag-grid-color");
    for (const [mode, source] of modes) {
      const ratio = mixContrast(
        source,
        spec,
        "--md-sys-color-surface-container-lowest",
      );
      if (ratio < 2) {
        throw new Error(`${mode} graph grid is ${ratio.toFixed(2)} to 1`);
      }
    }
  });

  test("keeps the base graph edge above 3 to 1", () => {
    for (const [mode, source] of modes) {
      const spec = mixSpec(source, "--gf-dag-edge-base");
      const ratio = mixContrast(
        source,
        spec,
        "--md-sys-color-surface-container-lowest",
      );
      if (ratio < 3) {
        throw new Error(`${mode} base graph edge is ${ratio.toFixed(2)} to 1`);
      }
    }
  });

  test("keeps every source pill above 4.5 to 1", () => {
    const pillRule = css.match(/\.gf-source-pill \{([\s\S]*?)\n\}/)?.[1] ?? "";
    const tint = Number(pillRule.match(/var\(--gf-source-color\)\s+([\d.]+)%/)?.[1]);
    if (!Number.isFinite(tint) || tint <= 0) {
      throw new Error("Missing source pill tint");
    }
    for (const [mode, source] of modes) {
      const surface = token(source, "--md-sys-color-surface");
      for (const name of pillNames) {
        const color = token(source, `--gf-pill-${name}`);
        const ratio = contrast(color, blend(color, surface, tint / 100));
        if (ratio < 4.5) {
          throw new Error(`${mode} ${name} pill is ${ratio.toFixed(2)} to 1`);
        }
      }
    }
  });
});
