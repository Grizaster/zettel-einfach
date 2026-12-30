export type UiMode = "easy" | "pro";

const STORAGE_KEY = "zettel.ui-mode";
const NEXT_MODE: Record<UiMode, UiMode> = {
  easy: "pro",
  pro: "easy",
};

function isUiMode(value: string | null): value is UiMode {
  return value === "easy" || value === "pro";
}

function readStoredMode(): UiMode {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    return isUiMode(stored) ? stored : "easy";
  } catch {
    // Storage missing or blocked: start in the simple mode.
    return "easy";
  }
}

function applyToDocument(mode: UiMode) {
  if (typeof document === "undefined") return;
  document.documentElement.setAttribute("data-ui-mode", mode);
}

class UiPreferencesStore {
  mode = $state<UiMode>(readStoredMode());

  constructor() {
    applyToDocument(this.mode);
  }

  setMode(mode: UiMode) {
    this.mode = mode;
    applyToDocument(mode);
    try {
      localStorage.setItem(STORAGE_KEY, mode);
    } catch {
      // Storage blocked: the choice applies to this session only.
    }
  }

  toggle() {
    this.setMode(NEXT_MODE[this.mode]);
  }
}

export const uiPreferences = new UiPreferencesStore();
