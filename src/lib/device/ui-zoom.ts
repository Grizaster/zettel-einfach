import { isTauri } from "./updater";
import { getCurrentWebview } from "./window";

let latestZoomRequest = 0;

/**
 * Zooms the whole interface without touching layout or document rendering. The desktop app zooms
 * the webview itself; browser runs (where Tauri is absent) fall back to CSS zoom.
 */
export function applyUiZoom(scale: number) {
  if (typeof document === "undefined") return;
  const request = ++latestZoomRequest;
  const factor = scale / 100;
  const root = document.documentElement;
  if (isTauri()) {
    // A CSS zoom from an earlier browser run must not stack on top of the webview zoom.
    root.style.removeProperty("zoom");
    void getCurrentWebview()
      .setZoom(factor)
      .then(() => {
        if (request === latestZoomRequest) root.style.removeProperty("zoom");
      })
      .catch(() => {
        if (request !== latestZoomRequest) return;
        console.error("Zoom konnte nicht gesetzt werden.");
        root.style.setProperty("zoom", String(factor));
      });
    return;
  }
  root.style.setProperty("zoom", String(factor));
}
