<script lang="ts">
  import SettingsShell from "./SettingsShell.svelte";
  import { Monitor, MonitorCog, Moon, Sparkles, Sun } from "$lib/brand-icons";
  import { theme, type ThemeMode } from "$lib/theme.svelte";
  import { uiPreferences, type UiMode } from "$lib/ui-preferences.svelte";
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
</SettingsShell>
