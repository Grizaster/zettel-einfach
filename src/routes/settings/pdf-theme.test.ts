import { describe, expect, it } from "vitest";
import { render } from "svelte/server";
import PdfThemePicker from "./PdfThemePicker.svelte";
import PdfThemePreview from "./PdfThemePreview.svelte";

describe("PdfThemePreview", () => {
  it("renders a miniature sheet for each theme", () => {
    for (const theme of ["classic", "modern", "minimal"] as const) {
      const body = render(PdfThemePreview, { props: { theme } }).body;
      expect(body).toContain(`data-theme="${theme}"`);
      expect(body).toContain("Rechnung");
    }
  });
});

describe("PdfThemePicker", () => {
  it("shows all three themes with a preview and marks the selected one", () => {
    const body = render(PdfThemePicker, { props: { value: "modern" } }).body;

    expect(body).toContain("Klassisch");
    expect(body).toContain("Modern");
    expect(body).toContain("Minimal");
    expect(body).toContain('data-theme="classic"');
    expect(body).toContain('data-theme="modern"');
    expect(body).toContain('data-theme="minimal"');
    expect(body).toContain('aria-pressed="true"');
    expect(body).toContain('aria-pressed="false"');
  });
});
