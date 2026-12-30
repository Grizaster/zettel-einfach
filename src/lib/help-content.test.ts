import { describe, expect, it } from "vitest";
import { HELP_QUESTIONS } from "./help-content";

describe("HELP_QUESTIONS", () => {
  it("offers the eight everyday questions", () => {
    expect(HELP_QUESTIONS).toHaveLength(8);
  });

  it("has unique ids and real answers", () => {
    const ids = HELP_QUESTIONS.map((item) => item.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const item of HELP_QUESTIONS) {
      expect(item.question.trim(), item.id).not.toBe("");
      expect(item.answer.trim().length, item.id).toBeGreaterThan(40);
    }
  });

  it("links only to internal pages", () => {
    for (const item of HELP_QUESTIONS) {
      for (const link of item.links ?? []) {
        expect(link.href.startsWith("/"), `${item.id}: ${link.href}`).toBe(true);
        expect(link.label.trim(), item.id).not.toBe("");
      }
    }
  });
});
