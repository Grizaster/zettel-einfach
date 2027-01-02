import { formatDate } from "$lib/utils/date";

export const DEFAULT_PAYMENT_TERMS_TEMPLATE = "Zahlbar innerhalb von {tage} Tagen ohne Abzug.";

/**
 * Expands the payment-terms template with `{tage}` (day count) and `{faellig}` (formatted due date).
 * Falls back to `DEFAULT_PAYMENT_TERMS_TEMPLATE` when `template` is null, undefined or blank.
 */
export function defaultPaymentTermsText(
  days: number,
  template?: string | null,
  dueDateUnix?: number | null,
): string {
  const source = template?.trim() ? template : DEFAULT_PAYMENT_TERMS_TEMPLATE;
  const values: Record<string, string> = {
    tage: String(days),
    faellig: dueDateUnix != null ? formatDate(dueDateUnix) : "",
  };
  return source.replace(/\{(tage|faellig)\}/g, (_, key: string) => values[key]);
}

/** Returns the default footer note text, or an empty string when unset or blank. */
export function defaultInvoiceNotesText(template: string | null | undefined): string {
  return template?.trim() ? template : "";
}
