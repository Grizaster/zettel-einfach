<script lang="ts">
  import type { Settings } from "$lib/db/schema";
  import { Check } from "$lib/brand-icons";
  import { cn } from "$lib/utils";
  import PdfThemePreview from "./PdfThemePreview.svelte";

  type Props = {
    value?: Settings["pdfTheme"];
  };
  let { value = $bindable() }: Props = $props();

  const options: { value: Settings["pdfTheme"]; label: string; description: string }[] = [
    { value: "classic", label: "Klassisch", description: "Schwarz-weiß mit grauer Tabellenzeile" },
    { value: "modern", label: "Modern", description: "Petrol-Akzent, helle Tabellenzeile" },
    { value: "minimal", label: "Minimal", description: "Nur feine Linien, ganz ohne Flächen" },
  ];
</script>

<div class="grid gap-3 sm:grid-cols-3" role="group" aria-label="PDF-Design auswählen">
  {#each options as option (option.value)}
    {@const selected = value === option.value}
    <button
      type="button"
      class={cn(
        "flex min-w-0 flex-col items-center gap-2 rounded-xl border p-3 text-center transition-colors outline-none focus-visible:border-ring focus-visible:ring-ring/30 focus-visible:ring-[3px]",
        selected
          ? "border-primary bg-primary/5 ring-primary/20 ring-1"
          : "border-border bg-surface hover:border-foreground/30 hover:bg-surface-strong",
      )}
      aria-pressed={selected}
      onclick={() => (value = option.value)}
    >
      <span class="relative block">
        <PdfThemePreview theme={option.value} />
        {#if selected}
          <span class="bg-primary text-primary-foreground absolute -top-1.5 -right-1.5 grid size-5 place-items-center rounded-full shadow-sm">
            <Check class="size-3" />
          </span>
        {/if}
      </span>
      <span class="flex flex-col gap-0.5">
        <span class="text-sm font-bold">{option.label}</span>
        <span class="text-[12px] leading-snug text-muted-foreground">{option.description}</span>
      </span>
    </button>
  {/each}
</div>
