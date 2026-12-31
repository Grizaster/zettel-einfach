import { eurStringToCents } from "$lib/utils/money";
import { commitPriceText } from "../entity/format";
import type { LineItemForm } from "../../invoice/line-items";

/**
 * Parses the price while it is being typed, so the row total follows the keyboard
 * without rewriting the text (which would move the cursor). Formatting happens on blur.
 */
export function updatePriceText(row: { priceText: string; unitPrice: number }, text: string): void {
  row.priceText = text;
  // While typing "12," or "12." the fraction is still empty; treat it as 00 so the row total
  // doesn't flash to zero between the decimal separator and the cents.
  const trimmed = text.trim();
  const complete = /[.,]$/.test(trimmed) ? `${trimmed}00` : trimmed;
  row.unitPrice = eurStringToCents(complete);
}

/**
 * The price field commits on blur only; Enter submits first, so pending text must be
 * parsed before the form is validated or saved.
 */
export function commitPendingPrices(items: LineItemForm[]): void {
  for (const item of items) commitPriceText(item);
}
