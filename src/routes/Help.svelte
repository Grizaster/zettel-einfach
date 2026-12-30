<script lang="ts">
  import { link } from "svelte-spa-router";
  import { PageHeader } from "$lib/ui";
  import { HELP_QUESTIONS } from "$lib/help-content";
  import InvoiceFlow from "$lib/components/help/InvoiceFlow.svelte";
  import DashboardMap from "$lib/components/help/DashboardMap.svelte";
</script>

<PageHeader
  title="Hilfe"
  subtitle="Kurze Antworten für den Alltag. Mit F1 jederzeit erreichbar."
  help={{
    title: "Hilfe",
    text: "Jede Frage lässt sich aufklappen. Die Schaltflächen darunter führen direkt zum passenden Bereich in Zettel.",
  }}
/>

<div class="max-w-[52rem]">
  <div class="mb-6 space-y-4">
    <InvoiceFlow />
    <DashboardMap />
  </div>

  <h2 class="mb-2.5 text-base font-bold">Häufige Fragen</h2>
  <div class="space-y-2.5">
    {#each HELP_QUESTIONS as item, index (item.id)}
      <details class="group rounded-xl border border-input bg-card px-4 py-3" open={index === 0}>
        <summary
          class="flex cursor-pointer list-none items-center justify-between gap-3 text-[15px] font-bold marker:hidden [&::-webkit-details-marker]:hidden"
        >
          <span class="flex min-w-0 items-center gap-2.5">
            <span
              class="grid size-6 shrink-0 place-items-center rounded-full bg-surface-strong text-[12px] font-extrabold text-muted-foreground"
              aria-hidden="true"
            >
              {index + 1}
            </span>
            <span>{item.question}</span>
          </span>
          <span class="shrink-0 text-lg leading-none text-muted-foreground transition-transform group-open:rotate-45" aria-hidden="true">
            +
          </span>
        </summary>
        <div class="mt-2.5 border-t border-border pt-2.5">
          <p class="text-sm leading-relaxed text-muted-foreground">{item.answer}</p>
          {#if item.links?.length}
            <div class="mt-3 flex flex-wrap gap-2">
              {#each item.links as entry (entry.href)}
                <a
                  href={entry.href}
                  use:link
                  class="inline-flex h-8 items-center rounded-md border border-input px-3 text-[13px] font-bold text-foreground transition-colors hover:bg-surface-strong"
                >
                  {entry.label}
                </a>
              {/each}
            </div>
          {/if}
        </div>
      </details>
    {/each}
  </div>
</div>
