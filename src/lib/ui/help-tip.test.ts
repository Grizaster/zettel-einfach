import { describe, expect, it } from "vitest";
import { render } from "svelte/server";
import HelpTip from "./HelpTip.svelte";

describe("HelpTip", () => {
  it("renders an accessible, closed help trigger", () => {
    const body = render(HelpTip, {
      props: { title: "Neue Rechnung", text: "Öffnet das Formular für eine neue Rechnung." },
    }).body;

    expect(body).toContain('aria-label="Hilfe zu Neue Rechnung"');
    expect(body).toContain('aria-expanded="false"');
    expect(body).not.toContain("Öffnet das Formular");
  });
});
