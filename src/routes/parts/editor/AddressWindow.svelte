<script lang="ts">
  import { Button, Field, Select } from "$lib/ui";
  import { Plus } from "$lib/brand-icons";
  import type { Customer } from "$lib/db/schema";
  import { customerAddressLines } from "./address-lines";
  import NewCustomerDialog from "./NewCustomerDialog.svelte";
  import { QUIET_FIELD } from "./quiet-field";

  type Props = {
    /** The sender line above the window; empty while the settings load. */
    senderLine: string;
    customerItems: { value: string; label: string }[];
    customerIdStr: string;
    customer: Customer | null;
    /** Loaded customers for the inline new-customer form and its duplicate hints. */
    customers?: readonly Customer[];
    /** Called after the inline form created a customer; the page reloads its customer list. */
    onCustomerCreated?: (customerId: number) => void | Promise<void>;
    disabled?: boolean;
    error?: string | null;
    /** Why the customer cannot be changed. */
    lockedNote?: string;
  };
  let {
    senderLine,
    customerItems,
    customerIdStr = $bindable(),
    customer,
    customers,
    onCustomerCreated,
    disabled = false,
    error = null,
    lockedNote,
  }: Props = $props();

  let newCustomerOpen = $state(false);

  // The picker already shows the name, so the address starts below it.
  const addressLines = $derived(customer ? customerAddressLines(customer).slice(1) : []);
  const canCreateCustomer = $derived(Boolean(customers && onCustomerCreated && !disabled && !lockedNote));
</script>

<div class="min-w-[16rem] max-w-[22rem] flex-1">
  {#if senderLine}
    <p class="mb-2 text-[11.5px] text-muted-foreground">{senderLine}</p>
  {/if}
  <Field label="Kunde" required {error} hint={lockedNote}>
    <Select
      bind:value={customerIdStr}
      items={customerItems}
      placeholder="Kunde auswählen"
      {disabled}
      class="{QUIET_FIELD} font-bold"
    />
  </Field>
  {#if canCreateCustomer}
    <div class="mt-1.5 flex justify-end">
      <Button
        type="button"
        size="sm"
        variant="ghost"
        class="-mr-2 text-muted-foreground hover:text-foreground"
        title="Legt einen neuen Kunden mit Name und Anschrift an und übernimmt ihn in die Rechnung."
        onclick={() => (newCustomerOpen = true)}
      >
        <Plus />
        Neuer Kunde
      </Button>
    </div>
  {/if}
  {#if newCustomerOpen && customers && onCustomerCreated}
    <NewCustomerDialog
      bind:open={newCustomerOpen}
      {customers}
      onUseExisting={(existing) => {
        customerIdStr = String(existing.id);
      }}
      onCreated={async (customerId) => {
        await onCustomerCreated(customerId);
        customerIdStr = String(customerId);
      }}
    />
  {/if}
  {#if addressLines.length > 0}
    <address class="mt-2 px-3 leading-relaxed not-italic">
      {#each addressLines as line, index (index)}
        <div>{line}</div>
      {/each}
    </address>
  {/if}
</div>
