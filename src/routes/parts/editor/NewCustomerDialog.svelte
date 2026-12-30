<script lang="ts">
  import { tick } from "svelte";
  import { createCustomer, type CustomerInput } from "$lib/db/queries";
  import type { Customer } from "$lib/db/schema";
  import { Button, Dialog, Field, FieldGrid, Input, focusFirstInvalid } from "$lib/ui";
  import { errorMessage } from "$lib/utils/error-message";
  import {
    customerMatchLabel,
    findCustomerMatches,
    type CustomerMatch,
  } from "$lib/utils/customer-duplicates";
  import { normalizeCountryCode } from "../entity/country";
  import { validateParty, type PartyErrors } from "../entity/entity-validation";
  import { DEFAULT_PARTY_COUNTRY, emptyPartyFields, type PartyFields } from "../entity/party-form";

  type Props = {
    open?: boolean;
    /** Already loaded customers, used for live duplicate suggestions. */
    customers: readonly Customer[];
    onUseExisting: (customer: Customer) => void;
    onCreated: (customerId: number) => void | Promise<void>;
  };

  let { open = $bindable(false), customers, onUseExisting, onCreated }: Props = $props();

  let form = $state<PartyFields>(emptyPartyFields());
  let attempted = $state(false);
  let saving = $state(false);
  let saveError = $state<string | null>(null);
  let showOverride = $state(false);
  let formEl = $state<HTMLFormElement | null>(null);

  const errors: PartyErrors = $derived(attempted ? validateParty(form, { requireAddress: true }) : {});
  // Live hints while typing; the save check below is stricter (no partial-name suggestions).
  const matches = $derived(findCustomerMatches(customers, form, { partialName: true, limit: 4 }));

  async function save(force = false) {
    if (saving) return;
    attempted = true;
    saveError = null;

    if (Object.keys(validateParty(form, { requireAddress: true })).length > 0) {
      await tick();
      if (formEl) focusFirstInvalid(formEl);
      return;
    }

    const duplicates = findCustomerMatches(customers, form, { limit: 1 });
    if (duplicates.length > 0 && !force) {
      showOverride = true;
      return;
    }

    saving = true;
    try {
      const input: CustomerInput = {
        name: form.name.trim(),
        contactPerson: null,
        street: form.street.trim(),
        postalCode: form.postalCode.trim(),
        city: form.city.trim(),
        country: normalizeCountryCode(form.country) ?? DEFAULT_PARTY_COUNTRY,
        email: form.email?.trim() || null,
        phone: null,
        vatId: null,
        notes: null,
      };
      const customerId = await createCustomer(input);
      await onCreated(customerId);
      open = false;
    } catch (e) {
      saveError = errorMessage(e);
    } finally {
      saving = false;
    }
  }

  function useExisting(match: CustomerMatch) {
    onUseExisting(match.customer);
    open = false;
  }
</script>

<Dialog
  bind:open
  title="Neuer Kunde"
  description="Name und Anschrift genügen für die Rechnung. Weitere Angaben wie USt-IdNr., Telefon oder Notizen lassen sich später beim Kunden ergänzen."
  class="max-w-xl"
  dismissible={!saving}
>
  <form bind:this={formEl} onsubmit={(e) => { e.preventDefault(); void save(); }} novalidate>
    <FieldGrid>
      <Field label="Name / Firma" required wide error={errors.name}>
        <Input bind:value={form.name} autocomplete="organization" placeholder="z. B. Muster GmbH" />
      </Field>
      <Field label="Straße und Hausnummer" required wide error={errors.street}>
        <Input bind:value={form.street} autocomplete="street-address" />
      </Field>
      <Field label="PLZ" required error={errors.postalCode}>
        <Input bind:value={form.postalCode} autocomplete="postal-code" />
      </Field>
      <Field label="Ort" required error={errors.city}>
        <Input bind:value={form.city} autocomplete="address-level2" />
      </Field>
      <Field label="Land" required error={errors.country} hint="Als ISO-2-Code (DE, AT, FR …).">
        <Input bind:value={form.country} maxlength={2} placeholder="DE" />
      </Field>
      <Field label="E-Mail" error={errors.email} hint="Optional, für den späteren Versand.">
        <Input type="email" bind:value={form.email} autocomplete="email" />
      </Field>
    </FieldGrid>

    {#if matches.length > 0}
      <div class="mt-4 rounded-lg border border-status-warn/40 bg-status-warn/5 p-3 text-sm" role="status">
        <p class="font-bold text-status-warn">Bestehenden Kunden prüfen</p>
        <p class="mt-0.5 text-[13px] text-muted-foreground">
          Damit keine Doppelung entsteht: Wenn einer davon passt, einfach übernehmen.
        </p>
        <ul class="mt-2 space-y-1.5">
          {#each matches as match (match.customer.id)}
            <li class="flex flex-wrap items-center justify-between gap-2 rounded-md border border-border bg-card px-2.5 py-2">
              <span class="min-w-0">
                <strong class="block truncate">{match.customer.name}</strong>
                <span class="block text-[12px] text-muted-foreground">
                  {match.customer.postalCode} {match.customer.city} · {customerMatchLabel(match.kind)}
                </span>
              </span>
              <Button type="button" size="sm" variant="outline" onclick={() => useExisting(match)}>
                Übernehmen
              </Button>
            </li>
          {/each}
        </ul>
      </div>
    {/if}

    {#if showOverride && matches.length > 0}
      <div class="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border bg-surface p-3 text-sm">
        <span class="text-muted-foreground">Wirklich ein anderer Kunde?</span>
        <Button type="button" variant="outline" size="sm" onclick={() => void save(true)} disabled={saving}>
          Trotzdem neu anlegen
        </Button>
      </div>
    {/if}

    {#if saveError}
      <p class="mt-3 text-sm text-destructive" role="alert">{saveError}</p>
    {/if}

    <div class="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
      <Button type="button" variant="ghost" onclick={() => (open = false)} disabled={saving}>Abbrechen</Button>
      <Button type="submit" disabled={saving}>
        {saving ? "Speichere…" : "Kunde anlegen & übernehmen"}
      </Button>
    </div>
  </form>
</Dialog>
