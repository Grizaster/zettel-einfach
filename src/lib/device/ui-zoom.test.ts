import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ setZoom: vi.fn() }));

vi.mock("./updater", () => ({ isTauri: () => true }));
vi.mock("./window", () => ({ getCurrentWebview: () => ({ setZoom: mocks.setZoom }) }));

describe("applyUiZoom", () => {
  let style: {
    removeProperty: ReturnType<typeof vi.fn>;
    setProperty: ReturnType<typeof vi.fn>;
  };

  beforeEach(() => {
    vi.resetModules();
    mocks.setZoom.mockReset();
    style = { removeProperty: vi.fn(), setProperty: vi.fn() };
    vi.stubGlobal("document", { documentElement: { style } });
  });

  it("does not let a stale failed request apply its CSS fallback after a newer success", async () => {
    let rejectFirst!: (reason: Error) => void;
    mocks.setZoom
      .mockImplementationOnce(
        () =>
          new Promise<void>((_, reject) => {
            rejectFirst = reject;
          }),
      )
      .mockImplementationOnce(() => Promise.resolve());

    const { applyUiZoom } = await import("./ui-zoom");
    applyUiZoom(115);
    applyUiZoom(130);
    rejectFirst(new Error("permission denied"));
    await Promise.resolve();
    await Promise.resolve();

    expect(style.setProperty).not.toHaveBeenCalledWith("zoom", "1.15");
    expect(style.removeProperty).toHaveBeenLastCalledWith("zoom");
  });

  it("logs a generic error and applies the CSS fallback when the latest zoom fails", async () => {
    const consoleError = vi.spyOn(console, "error").mockImplementation(() => {});
    mocks.setZoom.mockRejectedValueOnce(new Error("internal details"));

    const { applyUiZoom } = await import("./ui-zoom");
    applyUiZoom(115);
    await Promise.resolve();
    await Promise.resolve();

    expect(style.setProperty).toHaveBeenCalledWith("zoom", "1.15");
    expect(consoleError).toHaveBeenCalledWith("Zoom konnte nicht gesetzt werden.");
    consoleError.mockRestore();
  });
});
