import { describe, expect, it } from "vitest";
import { clampContextMenuPosition } from "./desktop-context-menu";

describe("clampContextMenuPosition", () => {
  it("opens at the pointer while it fits", () => {
    expect(clampContextMenuPosition(100, 80, 200, 160, 1000, 800)).toEqual({ x: 100, y: 80 });
  });

  it("flips left and up near the right and bottom edges", () => {
    expect(clampContextMenuPosition(950, 780, 200, 160, 1000, 800)).toEqual({ x: 792, y: 632 });
  });

  it("stays at the margin when the window is smaller than the menu", () => {
    expect(clampContextMenuPosition(50, 50, 300, 300, 200, 180)).toEqual({ x: 8, y: 8 });
  });
});
