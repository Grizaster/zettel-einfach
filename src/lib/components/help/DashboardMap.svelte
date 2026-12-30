<script lang="ts">
  import { CheckCircle2, FileText, LayoutDashboard, Package, Plus, UserPlus, Users } from "$lib/brand-icons";
  const sidebarItems = [
    { label: "Übersicht", icon: LayoutDashboard },
    { label: "Rechnungen", icon: FileText },
    { label: "Kunden", icon: Users },
    { label: "Katalog", icon: Package },
    { label: "Ausgaben", icon: FileText },
  ] as const;

  const callouts = [
    {
      title: "Seitenleiste",
      text: "Die fünf Bereiche für den Alltag. Hilfe und Einstellungen stehen unten.",
    },
    {
      title: "Schnellstart",
      text: "Die drei häufigsten Handgriffe: Rechnung, Rechnungsliste, neuer Kunde.",
    },
    {
      title: "Zu erledigen",
      text: "Was als Nächstes ansteht. Der Punkt zeigt, wie dringend es ist.",
    },
    {
      title: "Offene Forderungen",
      text: "Wie viel Geld noch aussteht und wie lange die Rechnungen offen sind.",
    },
  ] as const;
</script>

<section
  class="rounded-2xl border border-border bg-card p-4 sm:p-5"
  aria-labelledby="help-dashboard-map-heading"
>
  <div class="mb-4 flex items-baseline justify-between gap-3">
    <h3 id="help-dashboard-map-heading" class="text-sm font-bold">Die Übersicht auf einen Blick</h3>
    <span class="hidden text-[12px] text-muted-foreground sm:inline">Schematische Darstellung</span>
  </div>

  <div class="grid gap-4 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,0.8fr)] lg:items-start">
    <div
      class="overflow-x-auto rounded-xl border border-border bg-surface p-3"
      role="img"
      aria-label="Schematische Übersicht: Links stehen die fünf Bereiche der Seitenleiste, rechts oben der Schnellstart mit drei Schaltflächen, darunter Zu erledigen und Offene Forderungen."
    >
      <div class="flex min-w-[380px] gap-2.5">
        <div class="w-[104px] shrink-0 rounded-lg bg-sidebar p-2 text-sidebar-foreground">
          <div class="mb-2 flex items-center gap-1.5 px-1">
            <span class="size-2 rounded-full bg-coral" aria-hidden="true"></span>
            <span class="text-[9px] font-extrabold tracking-wide uppercase">Zettel</span>
          </div>
          <div class="space-y-0.5">
            {#each sidebarItems as item (item.label)}
              <div class="flex items-center gap-1.5 rounded-md px-1.5 py-1 text-[10px] font-semibold first:bg-sidebar-active">
                <item.icon class="size-3 shrink-0" />
                <span class="truncate">{item.label}</span>
              </div>
            {/each}
          </div>
          <div class="mt-3 border-t border-sidebar-line pt-2 text-[9px] text-sidebar-muted">
            Hilfe · Einstellungen
          </div>
        </div>

        <div class="min-w-0 flex-1 space-y-2">
          <div class="rounded-lg border border-border bg-card p-2">
            <div class="mb-1.5 flex items-center gap-1.5 text-[10px] font-bold">
              <span class="grid size-5 place-items-center rounded-full bg-surface-strong text-[9px]">2</span>
              Schnellstart
            </div>
            <div class="grid grid-cols-3 gap-1">
              <div class="flex items-center gap-1 rounded-md bg-primary px-1.5 py-1 text-[9px] font-bold text-primary-foreground">
                <Plus class="size-3 shrink-0" /> Rechnung
              </div>
              <div class="flex items-center gap-1 rounded-md border border-input px-1.5 py-1 text-[9px] font-semibold">
                <FileText class="size-3 shrink-0" /> Liste
              </div>
              <div class="flex items-center gap-1 rounded-md border border-input px-1.5 py-1 text-[9px] font-semibold">
                <UserPlus class="size-3 shrink-0" /> Kunde
              </div>
            </div>
          </div>

          <div class="grid grid-cols-2 gap-2">
            <div class="rounded-lg border border-border bg-card p-2">
              <div class="mb-1.5 flex items-center gap-1.5 text-[10px] font-bold">
                <span class="grid size-5 place-items-center rounded-full bg-surface-strong text-[9px]">3</span>
                Zu erledigen
              </div>
              <div class="space-y-1.5">
                {#each [1, 2, 3] as row (row)}
                  <div class="flex items-center gap-1.5">
                    <span class="size-1.5 rounded-full {row === 1 ? 'bg-status-bad' : 'bg-muted-foreground/50'}" aria-hidden="true"></span>
                    <span class="h-1.5 flex-1 rounded bg-surface-strong"></span>
                    <span class="h-3 w-8 rounded border border-input"></span>
                  </div>
                {/each}
              </div>
            </div>
            <div class="rounded-lg border border-border bg-card p-2">
              <div class="mb-1.5 flex items-center gap-1.5 text-[10px] font-bold">
                <span class="grid size-5 place-items-center rounded-full bg-surface-strong text-[9px]">4</span>
                Offene Forderungen
              </div>
              <div class="font-display text-base leading-none font-extrabold">1.240 €</div>
              <div class="mt-1 text-[9px] text-muted-foreground">2 Rechnungen offen</div>
              <div class="mt-2 h-2 overflow-hidden rounded-full bg-surface-strong">
                <div class="h-full w-2/3 rounded-full bg-coral"></div>
              </div>
            </div>
          </div>
          <div class="flex items-center justify-end gap-1 text-[9px] text-muted-foreground">
            <CheckCircle2 class="size-3" /> Alles Wichtige auf einer Seite
          </div>
        </div>
      </div>
    </div>

    <ol class="space-y-2.5">
      {#each callouts as item, index}
        <li class="flex gap-2.5 text-[13px] leading-relaxed">
          <span
            class="mt-0.5 grid size-5 shrink-0 place-items-center rounded-full bg-surface-strong text-[11px] font-extrabold text-muted-foreground"
            aria-hidden="true"
          >
            {index + 1}
          </span>
          <span><strong class="text-foreground">{item.title}:</strong> <span class="text-muted-foreground">{item.text}</span></span>
        </li>
      {/each}
    </ol>
  </div>
</section>
