import { applyUiZoom } from "./device/ui-zoom";
import { navGroupsForMode } from "./navigation";

export type UiMode = "easy" | "pro";
export type UiScale = 100 | 115 | 130;
export type DesignPreset = "papier" | "ozean" | "wald";

const MODE_STORAGE_KEY = "zettel.ui-mode";
const SCALE_STORAGE_KEY = "zettel.ui-scale";
const DESIGN_STORAGE_KEY = "zettel.ui-design";
const FAVORITES_STORAGE_KEYS: Record<UiMode, string> = {
  easy: "zettel.favorite-hrefs.easy",
  pro: "zettel.favorite-hrefs.pro",
};
const LEGACY_FAVORITES_STORAGE_KEY = "zettel.favorite-hrefs";
export const MAX_FAVORITES = 6;
export const DEFAULT_FAVORITE_HREFS: readonly string[] = [];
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

function allowedFavoriteHrefs(mode: UiMode): Set<string> {
  return new Set(navGroupsForMode(mode).flatMap((group) => group.items.map((entry) => entry.href)));
}

function normalizeFavorites(value: readonly string[], mode: UiMode): string[] {
  const allowed = allowedFavoriteHrefs(mode);
  const unique = [...new Set(value)].filter((href) => allowed.has(href));
  return unique.slice(0, MAX_FAVORITES);
}

function readStoredFavorites(mode: UiMode): string[] {
  try {
    const key = FAVORITES_STORAGE_KEYS[mode];
    const raw = localStorage.getItem(key) ?? localStorage.getItem(LEGACY_FAVORITES_STORAGE_KEY);
    if (raw === null) return normalizeFavorites(DEFAULT_FAVORITE_HREFS, mode);
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed) || !parsed.every((entry) => typeof entry === "string")) {
      return normalizeFavorites(DEFAULT_FAVORITE_HREFS, mode);
    }
    return normalizeFavorites(parsed, mode);
  } catch {
    // Storage missing, blocked or corrupt: start with no pinned entries.
    return normalizeFavorites(DEFAULT_FAVORITE_HREFS, mode);
  }
}

function persistFavorites(mode: UiMode, favorites: readonly string[]) {
  try {
    localStorage.setItem(FAVORITES_STORAGE_KEYS[mode], JSON.stringify(favorites));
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
  favoritesByMode = $state<Record<UiMode, string[]>>({
    easy: readStoredFavorites("easy"),
    pro: readStoredFavorites("pro"),
  });

  get favorites(): string[] {
    return this.favoritesByMode[this.mode];
  }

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
    if (!allowedFavoriteHrefs(this.mode).has(href)) return;
    const current = this.favoritesByMode[this.mode];
    const next = current.includes(href)
      ? current.filter((entry) => entry !== href)
      : current.length >= MAX_FAVORITES
        ? current
        : [...current, href];
    if (next === current) return;
    this.favoritesByMode[this.mode] = next;
    persistFavorites(this.mode, next);
  }

  moveFavorite(href: string, direction: "up" | "down") {
    const current = this.favoritesByMode[this.mode];
    const index = current.indexOf(href);
    if (index < 0) return;
    const target = direction === "up" ? index - 1 : index + 1;
    if (target < 0 || target >= current.length) return;
    const next = [...current];
    [next[index], next[target]] = [next[target], next[index]];
    this.favoritesByMode[this.mode] = next;
    persistFavorites(this.mode, next);
  }

  resetFavorites() {
    const next = normalizeFavorites(DEFAULT_FAVORITE_HREFS, this.mode);
    this.favoritesByMode[this.mode] = next;
    persistFavorites(this.mode, next);
  }
}

export const uiPreferences = new UiPreferencesStore();
