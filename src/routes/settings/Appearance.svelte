<script lang="ts">
  import SettingsShell from "./SettingsShell.svelte";
  import {
    ArrowDown,
    ArrowUp,
    Check,
    Monitor,
    MonitorCog,
    Moon,
    Palette,
    Scale,
    Sparkles,
    Sun,
  } from "$lib/brand-icons";
  import { navGroupsForMode } from "$lib/navigation";
  import { Button, HelpTip } from "$lib/ui";
  import { theme, type ThemeMode } from "$lib/theme.svelte";
  import {
    MAX_FAVORITES,
    uiPreferences,
    type DesignPreset,
    type UiMode,
    type UiScale,
  } from "$lib/ui-preferences.svelte";
  import { cn } from "$lib/utils";

  const themeModes: { value: ThemeMode; label: string; icon: typeof Sun }[] = [
    { value: "system", label: "Wie das System", icon: Monitor },
    { value: "light", label: "Hell", icon: Sun },
    { value: "dark", label: "Dunkel", icon: Moon },
  ];

  const uiModes: { value: UiMode; label: string; description: string; icon: typeof Sun }[] = [
    {
      value: "easy",
      label: "Einfach",
      description: "Nur die wichtigsten Bereiche, ohne Untergruppen.",
      icon: Sparkles,
    },
    {
      value: "pro",
      label: "Profi",
      description: "Alle Bereiche mit vollständiger Seitenleiste.",
      icon: MonitorCog,
    },
  ];

  const uiScales: { value: UiScale; label: string; description: string }[] = [
    { value: 100, label: "Standard", description: "Gewohnte Größe" },
    { value: 115, label: "Größer", description: "Besser lesbar" },
    { value: 130, label: "Sehr groß", description: "Maximale Lesbarkeit" },
  ];

  const designPresets: { value: DesignPreset; label: string; description: string; swatch: string }[] = [
    {
      value: "papier",
      label: "Papier",
      description: "Warmes Korallenrot",
      swatch: "var(--preset-papier-accent)",
    },
    {
      value: "ozean",
      label: "Ozean",
      description: "Ruhiges Blau",
      swatch: "var(--preset-ozean-accent)",
    },
    {
      value: "wald",
      label: "Wald",
      description: "Tiefes Grün",
      swatch: "var(--preset-wald-accent)",
    },
  ];
  const favoriteItems = $derived(navGroupsForMode(uiPreferences.mode).flatMap((group) => group.items));
</script>

<SettingsShell page="/settings/appearance" description="So sieht Zettel auf diesem Rechner aus. Die Auswahl gilt sofort.">
  <div role="group" aria-label="Theme" class="grid grid-cols-3 gap-2.5">
    {#each themeModes as mode (mode.value)}
      {@const active = theme.mode === mode.value}
      {@const Icon = mode.icon}
      <button
        type="button"
        onclick={() => theme.set(mode.value)}
        aria-pressed={active}
        class={cn(
          "grid h-[72px] place-items-center content-center gap-1.5 rounded-xl border font-bold transition-colors hover:bg-surface",
          active ? "border-foreground shadow-[inset_0_0_0_1px_var(--color-foreground)]" : "border-input",
        )}
      >
        <Icon class="size-5" filled={active} />
        {mode.label}
      </button>
    {/each}
  </div>

  <section class="mt-6" aria-labelledby="ui-mode-heading">
    <h3 id="ui-mode-heading" class="text-sm font-bold">Bedienung</h3>
    <p class="mt-1 mb-2.5 text-[13px] text-muted-foreground">
      Die Auswahl filtert nur die Seitenleiste. Alle Bereiche bleiben über die Suche erreichbar.
    </p>
    <div role="group" aria-label="Bedienungsmodus" class="grid grid-cols-2 gap-2.5">
      {#each uiModes as mode (mode.value)}
        {@const active = uiPreferences.mode === mode.value}
        {@const Icon = mode.icon}
        <button
          type="button"
          onclick={() => uiPreferences.setMode(mode.value)}
          aria-pressed={active}
          class={cn(
            "grid min-h-[88px] place-items-center content-center gap-1 rounded-xl border px-3 py-2.5 text-center font-bold transition-colors hover:bg-surface",
            active ? "border-foreground shadow-[inset_0_0_0_1px_var(--color-foreground)]" : "border-input",
          )}
        >
          <Icon class="size-5" filled={active} />
          {mode.label}
          <span class="text-[12px] font-normal text-muted-foreground">{mode.description}</span>
        </button>
      {/each}
    </div>
  </section>

  <section class="mt-6" aria-labelledby="design-heading">
    <h3 id="design-heading" class="text-sm font-bold">Design</h3>
    <p class="mt-1 mb-3 text-[13px] text-muted-foreground">
      Größe und Akzentfarbe der Oberfläche. Fenster, Rechnungen und PDFs bleiben unverändert.
    </p>

    <h4 class="flex items-center gap-1.5 text-[13px] font-bold">
      <Scale class="size-4" />
      Oberflächengröße
    </h4>
    <p class="mt-1 mb-2.5 text-[13px] text-muted-foreground">
      Vergrößert alle Bedienelemente und Texte.
    </p>
    <div role="group" aria-label="Oberflächengröße" class="grid grid-cols-3 gap-2.5">
      {#each uiScales as option (option.value)}
        {@const active = uiPreferences.scale === option.value}
        <button
          type="button"
          onclick={() => uiPreferences.setScale(option.value)}
          aria-pressed={active}
          class={cn(
            "grid min-h-[88px] place-items-center content-center gap-1 rounded-xl border px-3 py-2.5 text-center font-bold transition-colors hover:bg-surface",
            active ? "border-foreground shadow-[inset_0_0_0_1px_var(--color-foreground)]" : "border-input",
          )}
        >
          <span class="text-lg leading-none tabular-nums">{option.value} %</span>
          <span class="text-[12px] font-normal text-muted-foreground">{option.label}</span>
          <span class="text-[12px] font-normal text-muted-foreground">{option.description}</span>
        </button>
      {/each}
    </div>

    <h4 class="mt-4 flex items-center gap-1.5 text-[13px] font-bold">
      <Palette class="size-4" />
      Akzentfarbe
    </h4>
    <p class="mt-1 mb-2.5 text-[13px] text-muted-foreground">
      Färbt Schaltflächen, Fokusrahmen und Hervorhebungen.
    </p>
    <div role="group" aria-label="Akzentfarbe" class="grid grid-cols-3 gap-2.5">
      {#each designPresets as preset (preset.value)}
        {@const active = uiPreferences.design === preset.value}
        <button
          type="button"
          onclick={() => uiPreferences.setDesign(preset.value)}
          aria-pressed={active}
          class={cn(
            "grid min-h-[88px] place-items-center content-center gap-1 rounded-xl border px-3 py-2.5 text-center font-bold transition-colors hover:bg-surface",
            active ? "border-foreground shadow-[inset_0_0_0_1px_var(--color-foreground)]" : "border-input",
          )}
        >
          <span
            aria-hidden="true"
            class="size-5 rounded-full border border-black/10"
            style:background-color={preset.swatch}
          ></span>
          {preset.label}
          <span class="text-[12px] font-normal text-muted-foreground">{preset.description}</span>
        </button>
      {/each}
    </div>
  </section>

  <section class="mt-6" aria-labelledby="favorites-heading">
    <div class="flex items-center justify-between gap-3">
      <div class="flex items-center gap-1.5">
        <h3 id="favorites-heading" class="text-sm font-bold">Favoriten</h3>
        <HelpTip
          title="Favoriten"
          text="Favoriten stehen oben in der Seitenleiste und lassen sich mit den Pfeilen sortieren. Maximal sechs pro Modus; im Einfach-Modus stehen nur die fünf einfachen Bereiche zur Auswahl."
        />
      </div>
      <Button
        variant="outline"
        size="sm"
        title="Favoriten des aktiven Modus auf Standard zurücksetzen"
        onclick={() => uiPreferences.resetFavorites()}
      >
        Standard wiederherstellen
      </Button>
    </div>
    <p class="mt-1 mb-2.5 text-[13px] text-muted-foreground">
      Diese Einträge stehen oben in der Seitenleiste. Maximal {MAX_FAVORITES}.
    </p>
    <ul
      class="max-h-72 divide-y divide-border overflow-y-auto rounded-xl border border-input"
      aria-label="Seitenleisten-Einträge"
    >
      {#each favoriteItems as item (item.href)}
        {@const pinned = uiPreferences.favorites.includes(item.href)}
        {@const index = uiPreferences.favorites.indexOf(item.href)}
        <li class="flex items-center gap-2 px-3 py-1.5">
          <item.icon class="size-4 shrink-0 text-muted-foreground" filled={pinned} />
          <span class="flex-1 truncate text-[13px] font-semibold">{item.label}</span>
          <Button
            variant={pinned ? "outline" : "ghost"}
            size="sm"
            class="w-[106px] justify-start"
            aria-pressed={pinned}
            disabled={!pinned && uiPreferences.favorites.length >= MAX_FAVORITES}
            title={
              !pinned && uiPreferences.favorites.length >= MAX_FAVORITES
                ? `Maximal ${MAX_FAVORITES} Favoriten`
                : pinned
                  ? "Diesen Eintrag aus den Favoriten entfernen"
                  : "Diesen Eintrag oben in der Seitenleiste anheften"
            }
            onclick={() => uiPreferences.toggleFavorite(item.href)}
          >
            <Check class={cn("size-4", !pinned && "opacity-25")} />
            {pinned ? "Angeheftet" : "Anheften"}
          </Button>
          <div class="flex shrink-0 items-center">
            <Button
              variant="ghost"
              size="icon"
              class="size-7"
              aria-label="{item.label} nach oben verschieben"
              title="Nach oben verschieben"
              disabled={!pinned || index <= 0}
              onclick={() => uiPreferences.moveFavorite(item.href, "up")}
            >
              <ArrowUp class="size-4" />
            </Button>
            <Button
              variant="ghost"
              size="icon"
              class="size-7"
              aria-label="{item.label} nach unten verschieben"
              title="Nach unten verschieben"
              disabled={!pinned || index < 0 || index >= uiPreferences.favorites.length - 1}
              onclick={() => uiPreferences.moveFavorite(item.href, "down")}
            >
              <ArrowDown class="size-4" />
            </Button>
          </div>
        </li>
      {/each}
    </ul>
  </section>
</SettingsShell>
