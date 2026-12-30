import { describe, expect, it } from "vitest";
import type { Customer } from "$lib/db/schema";
import {
  customerMatchLabel,
  findCustomerMatches,
  normalizeCustomerText,
  type CustomerDraft,
} from "./customer-duplicates";

function customer(overrides: Partial<Customer> = {}): Customer {
  return {
    id: 1,
    customerNumber: "K-0001",
    name: "Muster GmbH",
    contactPerson: null,
    street: "Hauptstraße 1",
    postalCode: "12345",
    city: "Musterstadt",
    country: "DE",
    email: null,
    phone: null,
    vatId: null,
    leitwegId: null,
    receivesXrechnung: false,
    notes: null,
    followUpDate: null,
    createdAt: 0,
    updatedAt: 0,
    ...overrides,
  };
}

const draft = (overrides: Partial<CustomerDraft> = {}): CustomerDraft => ({
  name: "",
  street: "",
  postalCode: "",
  city: "",
  email: null,
  ...overrides,
});

describe("normalizeCustomerText", () => {
  it("folds case, umlauts, punctuation and spacing", () => {
    expect(normalizeCustomerText("  Müller &  Söhne  GmbH ")).toBe("muller sohne gmbh");
  });

  it("turns empty input into an empty key", () => {
    expect(normalizeCustomerText(null)).toBe("");
    expect(normalizeCustomerText("  ")).toBe("");
  });
});

describe("findCustomerMatches", () => {
  it("finds the same name regardless of case and spacing", () => {
    const matches = findCustomerMatches([customer()], draft({ name: "  MUSTER   GmbH " }));

    expect(matches).toHaveLength(1);
    expect(matches[0].kind).toBe("name");
  });

  it("flags a similar name when the legal form differs", () => {
    const matches = findCustomerMatches([customer()], draft({ name: "Muster" }));

    expect(matches[0].kind).toBe("similar");
    expect(customerMatchLabel(matches[0].kind)).toBe("Ähnlicher Name");
  });

  it("finds a customer by e-mail even with a different spelling of the name", () => {
    const matches = findCustomerMatches(
      [customer({ email: "info@muster.de" })],
      draft({ name: "Muster Firma", email: " INFO@Muster.de " }),
    );

    expect(matches[0].kind).toBe("email");
  });

  it("finds a customer by full address when the name is typed differently", () => {
    const matches = findCustomerMatches(
      [customer()],
      draft({ name: "Andere Schreibweise", street: "hauptstrasse 1", postalCode: "12345", city: "Musterstadt" }),
    );

    expect(matches[0].kind).toBe("address");
  });

  it("does not treat a partial address as the same address", () => {
    const matches = findCustomerMatches(
      [customer()],
      draft({ name: "Andere Firma", street: "Hauptstraße 1", postalCode: "12345", city: "" }),
    );

    expect(matches).toHaveLength(0);
  });

  it("suggests an existing customer while the name is still being typed", () => {
    const matches = findCustomerMatches(
      [customer({ name: "Müller GmbH" })],
      draft({ name: "mül" }),
      { partialName: true },
    );

    expect(matches).toHaveLength(1);
    expect(matches[0].kind).toBe("similar");
  });

  it("does not match a short fragment unless partial suggestions are requested", () => {
    const matches = findCustomerMatches([customer()], draft({ name: "mü" }));

    expect(matches).toHaveLength(0);
  });

  it("sorts exact name matches before similar ones and respects the limit", () => {
    const matches = findCustomerMatches(
      [
        customer({ id: 1, name: "Muster GmbH" }),
        customer({ id: 2, name: "Muster" }),
        customer({ id: 3, name: "Musterbau AG" }),
      ],
      draft({ name: "Muster" }),
      { limit: 2 },
    );

    expect(matches.map((match) => [match.customer.id, match.kind])).toEqual([
      [2, "name"],
      [1, "similar"],
    ]);
  });

  it("returns nothing for an empty draft", () => {
    expect(findCustomerMatches([customer()], draft())).toEqual([]);
  });
});
