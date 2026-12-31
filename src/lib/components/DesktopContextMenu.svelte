<script lang="ts">
  import { onMount, tick } from "svelte";
  import { isTauri } from "$lib/device/updater";
  import { isMac } from "$lib/utils/platform";
  import { clampContextMenuPosition } from "./desktop-context-menu";

  type Editable = HTMLInputElement | HTMLTextAreaElement;
  type MenuItem = { label: string; hint?: string; disabled?: boolean; run: () => void | Promise<void> };

  const NON_TEXT_INPUT_TYPES = new Set([
    "button",
    "checkbox",
    "color",
    "file",
    "hidden",
    "image",
    "radio",
    "range",
    "reset",
    "submit",
  ]);

  let open = $state(false);
  let x = $state(0);
  let y = $state(0);
  let items = $state<MenuItem[]>([]);
  let menuEl = $state<HTMLDivElement | null>(null);

  // Plain variables: these are only needed while an action runs, never by the template.
  let fieldEl: Editable | null = null;
  let selectionText = "";

  function shortcut(key: string): string {
    return isMac ? `⌘${key}` : `Strg+${key}`;
  }

  function editableTarget(node: EventTarget | null): Editable | null {
    let current = node instanceof Node ? node : null;
    if (current?.nodeType === Node.TEXT_NODE) current = current.parentNode;
    const element = current instanceof Element ? current : null;
    const field = element?.closest<Editable>("input, textarea") ?? null;
    if (!field || field.disabled || field.readOnly) return null;
    if (field instanceof HTMLInputElement && NON_TEXT_INPUT_TYPES.has(field.type)) return null;
    return field;
  }

  function selectionOf(field: Editable): string {
    const start = field.selectionStart ?? 0;
    const end = field.selectionEnd ?? 0;
    return field.value.slice(Math.min(start, end), Math.max(start, end));
  }

  function replaceSelection(field: Editable, text: string) {
    field.focus();
    const start = field.selectionStart ?? field.value.length;
    const end = field.selectionEnd ?? field.value.length;
    if (field instanceof HTMLInputElement && field.type === "number") {
      field.value = field.value.slice(0, start) + text + field.value.slice(end);
    } else {
      field.setRangeText(text, start, end, "end");
    }
    field.dispatchEvent(new Event("input", { bubbles: true }));
  }

  async function copySelection() {
    const text = selectionText;
    if (text) await navigator.clipboard.writeText(text).catch(() => undefined);
    closeMenu();
  }

  async function cutSelection() {
    const field = fieldEl;
    if (!field) return closeMenu();
    try {
      await navigator.clipboard.writeText(selectionText);
      replaceSelection(field, "");
    } catch {
      field.focus();
      document.execCommand("cut");
    }
    closeMenu();
  }

  async function pasteSelection() {
    const field = fieldEl;
    if (!field) return closeMenu();
    try {
      const text = await navigator.clipboard.readText();
      replaceSelection(field, text);
    } catch {
      field.focus();
      document.execCommand("paste");
    }
    closeMenu();
  }

  function selectAll() {
    fieldEl?.focus();
    fieldEl?.select();
    closeMenu();
  }

  function showAt(pointerX: number, pointerY: number) {
    const initial = clampContextMenuPosition(pointerX, pointerY, 220, 190, window.innerWidth, window.innerHeight);
    x = initial.x;
    y = initial.y;
    open = true;
    void tick().then(() => {
      if (!open || !menuEl) return;
      const rect = menuEl.getBoundingClientRect();
      const fitted = clampContextMenuPosition(
        pointerX,
        pointerY,
        rect.width,
        rect.height,
        window.innerWidth,
        window.innerHeight,
      );
      x = fitted.x;
      y = fitted.y;
    });
  }

  function closeMenu() {
    open = false;
    items = [];
    fieldEl = null;
    selectionText = "";
  }

  /** Replaces WebKit's page context menu with the editing commands a desktop app has. */
  function handleContextMenu(e: MouseEvent) {
    if (!isTauri()) return;
    e.preventDefault();

    const field = editableTarget(e.target);
    if (field) {
      fieldEl = field;
      selectionText = selectionOf(field);
      const hasSelection = selectionText.length > 0;
      items = [
        {
          label: "Ausschneiden",
          hint: shortcut("X"),
          disabled: !hasSelection,
          run: cutSelection,
        },
        {
          label: "Kopieren",
          hint: shortcut("C"),
          disabled: !hasSelection,
          run: copySelection,
        },
        {
          label: "Einfügen",
          hint: shortcut("V"),
          run: pasteSelection,
        },
        {
          label: "Alles auswählen",
          hint: shortcut("A"),
          run: selectAll,
        },
      ];
      showAt(e.clientX, e.clientY);
      return;
    }

    const text = window.getSelection()?.toString() ?? "";
    if (!text) {
      closeMenu();
      return;
    }
    fieldEl = null;
    selectionText = text;
    items = [
      {
        label: "Kopieren",
        hint: shortcut("C"),
        run: async () => {
          await navigator.clipboard.writeText(selectionText).catch(() => undefined);
          closeMenu();
        },
      },
    ];
    showAt(e.clientX, e.clientY);
  }

  function handleWindowPointerDown(e: PointerEvent) {
    if (!open) return;
    if (menuEl && e.target instanceof Node && menuEl.contains(e.target)) return;
    closeMenu();
  }

  function handleKeydown(e: KeyboardEvent) {
    if (open && e.key === "Escape") {
      e.preventDefault();
      closeMenu();
    }
  }

  onMount(() => {
    const closeOnMove = () => {
      if (open) closeMenu();
    };
    window.addEventListener("scroll", closeOnMove, true);
    window.addEventListener("resize", closeOnMove);
    return () => {
      window.removeEventListener("scroll", closeOnMove, true);
      window.removeEventListener("resize", closeOnMove);
    };
  });
</script>

<svelte:window oncontextmenu={handleContextMenu} onpointerdown={handleWindowPointerDown} onkeydown={handleKeydown} />

{#if open}
  <div
    bind:this={menuEl}
    role="menu"
    aria-label="Kontextmenü"
    tabindex="-1"
    class="bg-popover text-popover-foreground fixed z-[100] min-w-[12.5rem] rounded-lg border border-border p-1 text-sm shadow-xl"
    style:left={`${x}px`}
    style:top={`${y}px`}
    onmousedown={(e) => e.preventDefault()}
    oncontextmenu={(e) => {
      e.preventDefault();
      e.stopPropagation();
    }}
  >
    {#each items as item (item.label)}
      <button
        type="button"
        role="menuitem"
        class="hover:bg-muted flex w-full items-center justify-between gap-8 rounded-md px-2.5 py-1.5 text-left transition-colors disabled:pointer-events-none disabled:opacity-40"
        disabled={item.disabled}
        onclick={() => void item.run()}
      >
        <span>{item.label}</span>
        {#if item.hint}
          <span class="text-muted-foreground text-[11px] tabular-nums">{item.hint}</span>
        {/if}
      </button>
    {/each}
  </div>
{/if}
