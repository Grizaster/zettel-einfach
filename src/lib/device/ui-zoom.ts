import { isTauri } from "./updater";
import { getCurrentWebview } from "./window";

/**
 * Zooms the whole interface without touching layout or document rendering. The desktop app zooms
 * the webview itself; browser runs (where Tauri is absent) fall back to CSS zoom.
 */
export function applyUiZoom(scale: number) {
  if (typeof document === "undefined") return;
  const factor = scale / 100;
  if (isTauri()) {
    // A CSS zoom from an earlier browser run must not stack on top of the webview zoom.
    document.documentElement.style.removeProperty("zoom");
    void getCurrentWebview()
      .setZoom(factor)
      .catch((err) => {
        console.error("Zoom konnte nicht gesetzt werden:", err);
        document.documentElement.style.setProperty("zoom", String(factor));
      });
    return;
  }
  document.documentElement.style.setProperty("zoom", String(factor));
}
