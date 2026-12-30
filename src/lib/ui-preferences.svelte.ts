import { applyUiZoom } from "./device/ui-zoom";

export type UiMode = "easy" | "pro";
export type UiScale = 100 | 115 | 130;
export type DesignPreset = "papier" | "ozean" | "wald";

const MODE_STORAGE_KEY = "zettel.ui-mode";
const SCALE_STORAGE_KEY = "zettel.ui-scale";
const DESIGN_STORAGE_KEY = "zettel.ui-design";
const FAVORITES_STORAGE_KEY = "zettel.favorite-hrefs";
export const MAX_FAVORITES = 6;
export const DEFAULT_FAVORITE_HREFS: readonly string[] = [
  "/",
  "/invoices",
  "/customers",
  "/catalog",
  "/expenses",
];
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

function normalizeFavorites(value: readonly string[]): string[] {
  const unique = [...new Set(value)];
  return unique.slice(0, MAX_FAVORITES);
}

function readStoredFavorites(): string[] {
  try {
    const raw = localStorage.getItem(FAVORITES_STORAGE_KEY);
    if (raw === null) return normalizeFavorites(DEFAULT_FAVORITE_HREFS);
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed) || !parsed.every((entry) => typeof entry === "string")) {
      return normalizeFavorites(DEFAULT_FAVORITE_HREFS);
    }
    return normalizeFavorites(parsed);
  } catch {
    // Storage missing, blocked or corrupt: start with the default favorites.
    return normalizeFavorites(DEFAULT_FAVORITE_HREFS);
  }
}

function persistFavorites(favorites: readonly string[]) {
  try {
    localStorage.setItem(FAVORITES_STORAGE_KEY, JSON.stringify(favorites));
  } catch {
    // Storage blocked: the choice applies to this session only.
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
  favorites = $state<string[]>(readStoredFavorites());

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

  toggleFavorite(href: string) {
    if (this.favorites.includes(href)) {
      this.favorites = this.favorites.filter((entry) => entry !== href);
    } else {
      if (this.favorites.length >= MAX_FAVORITES) return;
      this.favorites = [...this.favorites, href];
    }
    persistFavorites(this.favorites);
  }

  moveFavorite(href: string, direction: "up" | "down") {
    const index = this.favorites.indexOf(href);
    if (index < 0) return;
    const target = direction === "up" ? index - 1 : index + 1;
    if (target < 0 || target >= this.favorites.length) return;
    const next = [...this.favorites];
    [next[index], next[target]] = [next[target], next[index]];
    this.favorites = next;
    persistFavorites(next);
  }

  resetFavorites() {
    this.favorites = normalizeFavorites(DEFAULT_FAVORITE_HREFS);
    persistFavorites(this.favorites);
  }
}

export const uiPreferences = new UiPreferencesStore();
