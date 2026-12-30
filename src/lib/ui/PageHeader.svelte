<script lang="ts" module>
  /** Shared by PageHeader's back link and the route-level BackLink. */
  export const BACK_LINK_CLASS =
    "group mb-2.5 inline-flex items-center gap-1.5 text-[13px] font-semibold text-muted-foreground transition-colors hover:text-foreground";
</script>

<script lang="ts">
  import type { Snippet } from "svelte";
  import { link } from "svelte-spa-router";
  import { ArrowLeft } from "$lib/brand-icons";
  import { cn } from "$lib/utils";
  import HelpTip from "./HelpTip.svelte";

  type Props = {
    title: string;
    /** A plain text, or a snippet when the line carries links or figures. */
    subtitle?: string | Snippet;
    /** In-place explanation next to the title: what the page is for and what the main action does. */
    help?: { title: string; text: string };
    /** Link above the title; a snippet when the link needs custom content. */
    back?: Snippet | { href: string; label: string };
    /** Status badges next to the title; they drop below it when the title leaves no room. */
    badges?: Snippet;
    /** A mark in front of title and subtitle, e.g. an avatar. Not for a wrapping header: there the subtitle would take the title's width. */
    lead?: Snippet;
    actions?: Snippet;
    /** The actions stay beside the title while the bare title fits; badges and subtitle wrap first. Below that the actions form their own row. */
    wrap?: boolean;
  };

  let { title, subtitle, help, back, badges, lead, actions, wrap = false }: Props = $props();
</script>

<header class={cn("mb-5 flex items-start gap-4", wrap && "flex-wrap gap-y-3")}>
  <!-- Wrapping: no min-w-0, so the title's own width is the least this block takes before the actions move down. -->
  <div class={wrap ? "flex-1" : "min-w-0"}>
    {#if typeof back === "function"}
      {@render back()}
    {:else if back}
      <a href={back.href} use:link class={BACK_LINK_CLASS}>
        <ArrowLeft class="size-4 transition-transform group-hover:-translate-x-0.5" />
        {back.label}
      </a>
    {/if}
    <div class={cn(lead && "flex items-center gap-3.5")}>
      {@render lead?.()}
      <div class="min-w-0">
        <div class="flex flex-wrap items-center gap-x-3 gap-y-1.5">
          <h1 class={cn((badges || help) && "whitespace-nowrap")}>{title}</h1>
          {#if help}
            <HelpTip title={help.title} text={help.text} />
          {/if}
          {#if badges}
            {@render badges()}
          {/if}
        </div>
        {#if subtitle}
          <!-- In a wrapping header the subtitle takes the width that is left instead of claiming its own: a long customer name must not push the actions down. -->
          <p class={cn("mt-1 text-muted-foreground", wrap && "w-0 min-w-full [overflow-wrap:anywhere]")}>
            {#if typeof subtitle === "function"}{@render subtitle()}{:else}{subtitle}{/if}
          </p>
        {/if}
      </div>
    </div>
  </div>
  {#if actions}
    <div class={cn("ml-auto flex flex-none flex-wrap items-center gap-2", wrap && "max-w-full")}>
      {@render actions()}
    </div>
  {/if}
</header>
