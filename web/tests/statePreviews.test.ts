import { describe, expect, test } from "bun:test";
import {
  REACT_PREVIEWS,
  STATE_PREVIEWS,
  STATIC_PREVIEWS,
} from "../src/statePreviews/manifest";

describe("state preview manifest", () => {
  test("uses unique state ids", () => {
    const ids = STATE_PREVIEWS.map((preview) => preview.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  test("keeps every preview in a named group with a description", () => {
    const groups = new Set(["Full page", "Loading", "Error", "Warning", "Empty"]);

    for (const preview of STATE_PREVIEWS) {
      expect(groups.has(preview.group)).toBe(true);
      expect(preview.title.length).toBeGreaterThan(0);
      expect(preview.description.length).toBeGreaterThan(0);
    }
  });

  test("keeps static diagnostics limited to server fallback pages", () => {
    expect(STATIC_PREVIEWS.length).toBeGreaterThan(0);
    for (const preview of STATIC_PREVIEWS) {
      expect(preview.id.startsWith("server-build-missing-")).toBe(true);
      expect(preview.bodyHtml.length).toBeGreaterThan(0);
    }
    expect(REACT_PREVIEWS.every((preview) => !preview.id.startsWith("server-"))).toBe(
      true,
    );
  });
});
