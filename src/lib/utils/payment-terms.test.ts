import { describe, expect, it } from "vitest";
import { fromIsoDate } from "./date";
import {
  DEFAULT_PAYMENT_TERMS_TEMPLATE,
  defaultInvoiceNotesText,
  defaultPaymentTermsText,
} from "./payment-terms";

describe("defaultPaymentTermsText", () => {
  it("uses the built-in default template with one argument", () => {
    expect(defaultPaymentTermsText(14)).toBe("Zahlbar innerhalb von 14 Tagen ohne Abzug.");
  });

  it("falls back to the default template when template is null, undefined or blank", () => {
    expect(defaultPaymentTermsText(30, null)).toBe("Zahlbar innerhalb von 30 Tagen ohne Abzug.");
    expect(defaultPaymentTermsText(30, undefined)).toBe("Zahlbar innerhalb von 30 Tagen ohne Abzug.");
    expect(defaultPaymentTermsText(30, "   \n  ")).toBe("Zahlbar innerhalb von 30 Tagen ohne Abzug.");
    expect(DEFAULT_PAYMENT_TERMS_TEMPLATE).toBe("Zahlbar innerhalb von {tage} Tagen ohne Abzug.");
  });

  it("substitutes {tage} and {faellig} in a custom template", () => {
    const due = fromIsoDate("2026-06-15");
    expect(
      defaultPaymentTermsText(14, "Bitte überweisen Sie binnen {tage} Tagen bis zum {faellig}.", due),
    ).toBe("Bitte überweisen Sie binnen 14 Tagen bis zum 15.6.2026.");
  });

  it("substitutes {faellig} with empty string when dueDateUnix is missing", () => {
    expect(defaultPaymentTermsText(10, "Fällig am {faellig} ({tage} Tage)", null)).toBe(
      "Fällig am  (10 Tage)",
    );
  });

  it("keeps plain free text without placeholders unchanged", () => {
    expect(defaultPaymentTermsText(14, "Sofort nach Erhalt fällig.")).toBe(
      "Sofort nach Erhalt fällig.",
    );
  });
});

describe("defaultInvoiceNotesText", () => {
  it("returns empty string for null, undefined or whitespace-only text", () => {
    expect(defaultInvoiceNotesText(null)).toBe("");
    expect(defaultInvoiceNotesText(undefined)).toBe("");
    expect(defaultInvoiceNotesText("  \t\n ")).toBe("");
  });

  it("keeps non-empty footer text", () => {
    expect(defaultInvoiceNotesText("Vielen Dank für Ihren Auftrag!")).toBe(
      "Vielen Dank für Ihren Auftrag!",
    );
  });
});
