<script lang="ts">
  import { ArrowRight, CheckCircle2, FilePlus2, Send } from "$lib/brand-icons";

  const steps = [
    {
      icon: FilePlus2,
      title: "Rechnung schreiben",
      text: "Kunde wählen, Positionen eintragen, Entwurf speichern.",
    },
    {
      icon: Send,
      title: "Prüfen und ausstellen",
      text: "Angaben kontrollieren und die Rechnung fertigstellen.",
    },
    {
      icon: CheckCircle2,
      title: "PDF oder E-Mail",
      text: "Als PDF speichern, per E-Mail senden und Zahlung verfolgen.",
    },
  ] as const;
</script>

<section
  class="rounded-2xl border border-border bg-card p-4 sm:p-5"
  aria-labelledby="help-invoice-flow-heading"
>
  <div class="mb-4 flex items-baseline justify-between gap-3">
    <h3 id="help-invoice-flow-heading" class="text-sm font-bold">Eine Rechnung in drei Schritten</h3>
    <span class="hidden text-[12px] text-muted-foreground sm:inline">Der rote Faden</span>
  </div>
  <ol class="grid gap-3 md:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)_auto_minmax(0,1fr)] md:items-stretch">
    {#each steps as step, index}
      <li class="flex min-w-0 gap-3 rounded-xl border border-border bg-surface p-3 md:flex-col">
        <span
          class="grid size-10 shrink-0 place-items-center rounded-full bg-surface-strong text-foreground"
          aria-hidden="true"
        >
          <step.icon class="size-5" />
        </span>
        <div class="min-w-0">
          <div class="text-[11px] font-extrabold tracking-wide text-muted-foreground uppercase">
            Schritt {index + 1}
          </div>
          <div class="mt-0.5 text-sm font-bold">{step.title}</div>
          <p class="mt-1 text-[13px] leading-relaxed text-muted-foreground">{step.text}</p>
        </div>
      </li>
      {#if index < steps.length - 1}
        <li class="hidden items-center justify-center md:flex" aria-hidden="true">
          <ArrowRight class="size-5 text-muted-foreground" />
        </li>
      {/if}
    {/each}
  </ol>
</section>
