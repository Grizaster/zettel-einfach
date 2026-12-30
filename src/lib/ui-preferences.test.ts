import { beforeEach, describe, expect, it, vi } from "vitest";

function memoryStorage(initial: Record<string, string> = {}): Storage {
  const values = new Map(Object.entries(initial));
  return {
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => {
      values.set(key, String(value));
    },
    removeItem: (key) => {
      values.delete(key);
    },
    clear: () => values.clear(),
    key: (index) => [...values.keys()][index] ?? null,
    get length() {
      return values.size;
    },
  };
}

describe("uiPreferences favorites", () => {
  beforeEach(() => {
    vi.resetModules();
    vi.unstubAllGlobals();
  });

  it("drops unknown and Pro-only favorites from the active mode", async () => {
    vi.stubGlobal(
      "localStorage",
      memoryStorage({
        "zettel.favorite-hrefs.easy": JSON.stringify(["/offers", "/gone", "/invoices", "/invoices"]),
      }),
    );

    const { uiPreferences } = await import("./ui-preferences.svelte");

    expect(uiPreferences.mode).toBe("easy");
    expect(uiPreferences.favorites).toEqual(["/invoices"]);
  });

  it("keeps favorites separate for Easy and Pro", async () => {
    vi.stubGlobal(
      "localStorage",
      memoryStorage({
        "zettel.favorite-hrefs.pro": JSON.stringify(["/offers"]),
      }),
    );

    const { uiPreferences } = await import("./ui-preferences.svelte");

    expect(uiPreferences.favorites).toEqual([]);
    uiPreferences.toggleFavorite("/offers");
    expect(uiPreferences.favorites).toEqual([]);

    uiPreferences.setMode("pro");
    expect(uiPreferences.favorites).toEqual(["/offers"]);
  });

  it("enforces the six-favorite limit per mode", async () => {
    vi.stubGlobal("localStorage", memoryStorage());
    const { uiPreferences } = await import("./ui-preferences.svelte");

    uiPreferences.setMode("pro");
    for (const href of ["/offers", "/invoices", "/customers", "/catalog", "/expenses", "/time", "/reports"]) {
      uiPreferences.toggleFavorite(href);
    }

    expect(uiPreferences.favorites).toHaveLength(6);
    expect(uiPreferences.favorites).not.toContain("/reports");
  });
});
