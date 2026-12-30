import type { Customer } from "$lib/db/schema";

/** The fields needed to spot an existing customer while one is typed in. */
export type CustomerDraft = Pick<Customer, "name" | "street" | "postalCode" | "city" | "email">;

export type CustomerMatchKind = "name" | "email" | "address" | "similar";

export type CustomerMatch = {
  customer: Customer;
  kind: CustomerMatchKind;
};

const LEGAL_SUFFIXES = new Set([
  "ag",
  "co",
  "corp",
  "ek",
  "ev",
  "gbr",
  "gmbh",
  "haftungsbeschrankt",
  "inc",
  "kg",
  "limited",
  "llc",
  "ltd",
  "mbh",
  "ohg",
  "plc",
  "se",
  "ug",
]);

/** Case, accents, punctuation and repeated spaces should not hide a duplicate. */
export function normalizeCustomerText(value: string | null | undefined): string {
  return (value ?? "")
    .replace(/ß/g, "ss")
    .normalize("NFKD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim()
    .replace(/\s+/g, " ");
}

/** Name without a trailing legal form, e.g. "Muster GmbH" -> "muster". */
function customerNameBase(normalized: string): string {
  const words = normalized.split(" ").filter(Boolean);
  while (words.length > 1 && LEGAL_SUFFIXES.has(words[words.length - 1])) words.pop();
  return words.join(" ");
}

function namesAreSimilar(a: string, b: string): boolean {
  const baseA = customerNameBase(a);
  const baseB = customerNameBase(b);
  if (!baseA || !baseB) return false;
  if (baseA === baseB) return true;
  if (Math.min(baseA.length, baseB.length) < 3) return false;
  const paddedA = ` ${baseA} `;
  const paddedB = ` ${baseB} `;
  return paddedA.includes(paddedB) || paddedB.includes(paddedA);
}

function addressKey(draft: CustomerDraft): string {
  const street = normalizeCustomerText(draft.street);
  const postal = normalizeCustomerText(draft.postalCode);
  const city = normalizeCustomerText(draft.city);
  return street && postal && city ? `${street}|${postal}|${city}` : "";
}

export function customerMatchLabel(kind: CustomerMatchKind): string {
  switch (kind) {
    case "name":
      return "Gleicher Name";
    case "email":
      return "Gleiche E-Mail-Adresse";
    case "address":
      return "Gleiche Anschrift";
    case "similar":
      return "Ähnlicher Name";
  }
}

/**
 * Finds existing customers that look like the draft.
 * Strong matches (name, e-mail, full address) should stop a duplicate; similar names are a hint.
 * `partialName` additionally matches the query inside a longer existing name, for live suggestions.
 */
export function findCustomerMatches(
  customers: readonly Customer[],
  draft: CustomerDraft,
  options: { partialName?: boolean; limit?: number } = {},
): CustomerMatch[] {
  const name = normalizeCustomerText(draft.name);
  const email = (draft.email ?? "").trim().toLowerCase();
  const draftAddress = addressKey(draft);
  const limit = options.limit ?? 5;
  if (!name && !email && !draftAddress) return [];

  const priority: Record<CustomerMatchKind, number> = { name: 0, email: 1, address: 2, similar: 3 };
  const matches: CustomerMatch[] = [];

  for (const customer of customers) {
    const customerName = normalizeCustomerText(customer.name);
    let kind: CustomerMatchKind | null = null;

    if (name && customerName === name) {
      kind = "name";
    } else if (email && customer.email && customer.email.trim().toLowerCase() === email) {
      kind = "email";
    } else if (
      draftAddress &&
      normalizeCustomerText(customer.street) &&
      `${normalizeCustomerText(customer.street)}|${normalizeCustomerText(customer.postalCode)}|${normalizeCustomerText(customer.city)}` ===
        draftAddress
    ) {
      kind = "address";
    } else if (name && customerName && namesAreSimilar(name, customerName)) {
      kind = "similar";
    } else if (options.partialName && name.length >= 2 && customerName.includes(name)) {
      kind = "similar";
    }

    if (kind !== null) matches.push({ customer, kind });
  }

  matches.sort(
    (a, b) =>
      priority[a.kind] - priority[b.kind] ||
      a.customer.name.localeCompare(b.customer.name, "de", { sensitivity: "base" }),
  );
  return matches.slice(0, limit);
}
