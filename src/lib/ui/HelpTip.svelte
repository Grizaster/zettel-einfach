<script lang="ts">
  import { Info } from "$lib/brand-icons";
  import { cn } from "$lib/utils";

  type Props = {
    /** Short heading of the explanation. */
    title: string;
    /** Two or three sentences in plain language: what the control does and what happens next. */
    text: string;
    /** Accessible name of the question-mark button. */
    label?: string;
    /** Which edge of the trigger the panel is aligned to. */
    align?: "start" | "end";
    /** Whether the panel opens below or above the trigger. */
    side?: "bottom" | "top";
    class?: string;
  };

  let { title, text, label, align = "start", side = "bottom", class: klass }: Props = $props();

  const panelId = $props.id();
  let open = $state(false);
  let root: HTMLElement | undefined = $state();
  let trigger: HTMLButtonElement | undefined = $state();
  const accessibleLabel = $derived(label ?? `Hilfe zu ${title}`);

  $effect(() => {
    if (!open) return;
    const onPointerDown = (event: PointerEvent) => {
      if (root && event.target instanceof Node && root.contains(event.target)) return;
      open = false;
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      open = false;
      trigger?.focus();
    };
    document.addEventListener("pointerdown", onPointerDown, true);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown, true);
      document.removeEventListener("keydown", onKeyDown);
    };
  });
</script>

<span bind:this={root} class={cn("relative inline-flex shrink-0 align-middle", klass)}>
  <button
    bind:this={trigger}
    type="button"
    aria-label={accessibleLabel}
    aria-expanded={open}
    aria-controls={open ? panelId : undefined}
    onclick={() => (open = !open)}
    class="grid size-5 cursor-pointer place-items-center rounded-full text-muted-foreground transition-colors hover:bg-surface-strong hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50"
  >
    <Info class="size-4" />
  </button>
  {#if open}
    <div
      id={panelId}
      role="dialog"
      aria-label={title}
      class={cn(
        "absolute z-50 w-72 max-w-[min(20rem,calc(100vw-2rem))] rounded-lg border border-input bg-card p-3 text-left shadow-lg",
        side === "top" ? "bottom-full mb-2" : "top-full mt-2",
        align === "end" ? "right-0" : "left-0",
      )}
    >
      <div class="mb-1 text-[13px] font-bold text-foreground">{title}</div>
      <p class="text-[13px] leading-relaxed text-muted-foreground">{text}</p>
    </div>
  {/if}
</span>
