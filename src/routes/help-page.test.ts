import { describe, expect, it } from "vitest";
import { render } from "svelte/server";
import Help from "./Help.svelte";
import { HELP_QUESTIONS } from "$lib/help-content";

describe("Help page", () => {
  it("renders the visual quick start and every question", () => {
    const body = render(Help, {}).body;

    expect(body).toContain("Eine Rechnung in drei Schritten");
    expect(body).toContain("Die Übersicht auf einen Blick");
    expect(body).toContain("Häufige Fragen");
    for (const item of HELP_QUESTIONS) expect(body, item.id).toContain(item.question);
  });
});
