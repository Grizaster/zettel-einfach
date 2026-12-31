import { eurStringToCents } from "$lib/utils/money";
import { commitPriceText } from "../entity/format";
import type { LineItemForm } from "../../invoice/line-items";

/**
 * Parses the price while it is being typed, so the row total follows the keyboard
 * without rewriting the text (which would move the cursor). Formatting happens on blur.
 */
export function updatePriceText(row: { priceText: string; unitPrice: number }, text: string): void {
  row.priceText = text;
  row.unitPrice = eurStringToCents(text);
}

/**
 * The price field commits on blur only; Enter submits first, so pending text must be
 * parsed before the form is validated or saved.
 */
export function commitPendingPrices(items: LineItemForm[]): void {
  for (const item of items) commitPriceText(item);
}
