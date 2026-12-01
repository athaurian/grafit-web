import { readFileSync } from "node:fs";
import { describe, expect, test } from "bun:test";

describe("API base URL", () => {
  test("prefixes requests with the configured base URL", () => {
    const source = readFileSync(
      new URL("../src/lib/api.ts", import.meta.url),
      "utf8",
    );
    const env = readFileSync(
      new URL("../src/vite-env.d.ts", import.meta.url),
      "utf8",
    );

    expect(source).toContain(
      'const API_BASE = import.meta.env.VITE_API_BASE_URL ?? "";',
    );
    expect(source).toContain("fetch(`${API_BASE}${path}`");
    expect(env).toContain("readonly VITE_API_BASE_URL?: string");
  });
});
