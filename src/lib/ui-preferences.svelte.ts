import { applyUiZoom } from "./device/ui-zoom";

export type UiMode = "easy" | "pro";
export type UiScale = 100 | 115 | 130;
export type DesignPreset = "papier" | "ozean" | "wald";

const MODE_STORAGE_KEY = "zettel.ui-mode";
const SCALE_STORAGE_KEY = "zettel.ui-scale";
const DESIGN_STORAGE_KEY = "zettel.ui-design";
const NEXT_MODE: Record<UiMode, UiMode> = {
  easy: "pro",
  pro: "easy",
};
const UI_SCALES: readonly UiScale[] = [100, 115, 130];
const DESIGN_PRESETS: readonly DesignPreset[] = ["papier", "ozean", "wald"];

function isUiMode(value: string | null): value is UiMode {
  return value === "easy" || value === "pro";
}

function isUiScale(value: number): value is UiScale {
  return UI_SCALES.includes(value as UiScale);
}

function isDesignPreset(value: string | null): value is DesignPreset {
  return DESIGN_PRESETS.includes(value as DesignPreset);
}

function readStoredMode(): UiMode {
  try {
    const stored = localStorage.getItem(MODE_STORAGE_KEY);
    return isUiMode(stored) ? stored : "easy";
  } catch {
    // Storage missing or blocked: start in the simple mode.
    return "easy";
  }
}

function readStoredScale(): UiScale {
  try {
    const stored = Number(localStorage.getItem(SCALE_STORAGE_KEY));
    return isUiScale(stored) ? stored : 100;
  } catch {
    // Storage missing or blocked: start at the standard size.
    return 100;
  }
}

function readStoredDesign(): DesignPreset {
  try {
    const stored = localStorage.getItem(DESIGN_STORAGE_KEY);
    return isDesignPreset(stored) ? stored : "papier";
  } catch {
    // Storage missing or blocked: start with the existing palette.
    return "papier";
  }
}

function applyToDocument(mode: UiMode) {
  if (typeof document === "undefined") return;
  document.documentElement.setAttribute("data-ui-mode", mode);
}

function applyScaleToDocument(scale: UiScale) {
  if (typeof document === "undefined") return;
  document.documentElement.setAttribute("data-ui-scale", String(scale));
  applyUiZoom(scale);
}

function applyDesignToDocument(design: DesignPreset) {
  if (typeof document === "undefined") return;
  document.documentElement.setAttribute("data-ui-design", design);
}

class UiPreferencesStore {
  mode = $state<UiMode>(readStoredMode());
  scale = $state<UiScale>(readStoredScale());
  design = $state<DesignPreset>(readStoredDesign());

  constructor() {
    applyToDocument(this.mode);
    applyScaleToDocument(this.scale);
    applyDesignToDocument(this.design);
  }

  setMode(mode: UiMode) {
    this.mode = mode;
    applyToDocument(mode);
    try {
      localStorage.setItem(MODE_STORAGE_KEY, mode);
    } catch {
      // Storage blocked: the choice applies to this session only.
    }
  }

  setScale(scale: UiScale) {
    this.scale = scale;
    applyScaleToDocument(scale);
    try {
      localStorage.setItem(SCALE_STORAGE_KEY, String(scale));
    } catch {
      // Storage blocked: the choice applies to this session only.
    }
  }

  setDesign(design: DesignPreset) {
    this.design = design;
    applyDesignToDocument(design);
    try {
      localStorage.setItem(DESIGN_STORAGE_KEY, design);
    } catch {
      // Storage blocked: the choice applies to this session only.
    }
  }

  toggle() {
    this.setMode(NEXT_MODE[this.mode]);
  }
}

export const uiPreferences = new UiPreferencesStore();
