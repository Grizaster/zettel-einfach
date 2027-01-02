import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Customer, Invoice, Settings } from "$lib/db/schema";

const {
  getInvoiceMock,
  loadSettingsMock,
  generateInvoicePdfMock,
  pathOnThisComputerMock,
  resolveCustomerEmailMock,
  exportInvoiceFileMock,
} = vi.hoisted(() => ({
  getInvoiceMock: vi.fn(),
  loadSettingsMock: vi.fn(),
  generateInvoicePdfMock: vi.fn(),
  pathOnThisComputerMock: vi.fn(),
  resolveCustomerEmailMock: vi.fn(),
  exportInvoiceFileMock: vi.fn(),
}));

vi.mock("$lib/db/invoices", () => ({
  getInvoice: getInvoiceMock,
  displayInvoiceNumber: (inv: Pick<Invoice, "id" | "number">) =>
    inv.number.startsWith("ENTWURF-") ? `Entwurf #${inv.id}` : inv.number,
  isDraftNumber: (number: string) => number.startsWith("ENTWURF-"),
}));

vi.mock("$lib/db/queries", () => ({
  loadSettings: loadSettingsMock,
}));

vi.mock("$lib/sidecar/invoice", () => ({
  generateInvoicePdf: generateInvoicePdfMock,
}));

vi.mock("$lib/device/download", () => ({
  pathOnThisComputer: pathOnThisComputerMock,
}));

vi.mock("$lib/mail/send", () => ({
  resolveCustomerEmail: resolveCustomerEmailMock,
}));

vi.mock("$lib/device/export-files", () => ({
  exportInvoiceFile: exportInvoiceFileMock,
}));

import { exportInvoicesToFolder } from "./export-invoices";

function makeSettings(overrides: Partial<Settings> = {}): Settings {
  return {
    companyName: "Muster Firma GmbH",
    email: "rechnungen@muster.de",
    mailInvoiceSubject: null,
    mailInvoiceBody: null,
    mailOfferSubject: null,
    mailOfferBody: null,
    mailReminderSubject: null,
    mailReminderBody: null,
    ...overrides,
  } as Settings;
}

function makeInvoice(overrides: Partial<Invoice> = {}): Invoice {
  const snapshot: Customer = {
    id: 7,
    customerNumber: "K-0007",
    name: "Kunde AG",
    contactPerson: null,
    street: "Hauptstr. 1",
    postalCode: "80331",
    city: "München",
    country: "DE",
    email: "alt@kunde.de",
    phone: null,
    vatId: null,
    leitwegId: null,
    receivesXrechnung: false,
    notes: null,
    followUpDate: null,
    createdAt: 1,
    updatedAt: 1,
  };
  return {
    id: 42,
    number: "RE-2027-0001",
    customerId: 7,
    customerSnapshot: JSON.stringify(snapshot),
    status: "sent",
    total: 11_900,
    currency: "EUR",
    dueDate: 1_769_990_400,
    pdfPath: "/docs/Rechnungen/2027/RE-2027-0001.pdf",
    isCreditNote: false,
    correctsInvoiceId: null,
    ...overrides,
  } as Invoice;
}

describe("exportInvoicesToFolder", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    loadSettingsMock.mockResolvedValue(makeSettings());
    pathOnThisComputerMock.mockImplementation(async (p: string) => `/local${p}`);
    resolveCustomerEmailMock.mockResolvedValue("neu@kunde.de");
    exportInvoiceFileMock.mockImplementation(
      async (request) => `${request.targetDir}/${request.filenameBase}.${request.format}`,
    );
  });

  it("skips drafts and exports issued invoices as .eml with auto-generated PDF when missing", async () => {
    const draft = makeInvoice({ id: 1, number: "ENTWURF-1", status: "draft", pdfPath: null });
    const issuedNoPdf = makeInvoice({ id: 2, number: "RE-2027-0002", status: "sent", pdfPath: null });

    getInvoiceMock.mockImplementation(async (id: number) => {
      if (id === 1) return { invoice: draft, items: [] };
      if (id === 2) return { invoice: issuedNoPdf, items: [] };
      return null;
    });
    generateInvoicePdfMock.mockResolvedValue({
      success: true,
      pdfPath: "/docs/Rechnungen/2027/RE-2027-0002.pdf",
    });

    const progress: Array<[number, number]> = [];
    const res = await exportInvoicesToFolder({
      invoiceIds: [1, 2],
      format: "eml",
      targetDir: "E:\\Zettel-Export",
      onProgress: (done, total) => progress.push([done, total]),
    });

    expect(res.skippedDrafts).toEqual(["Entwurf #1"]);
    expect(res.failed).toEqual([]);
    expect(res.exported).toEqual([
      {
        invoiceId: 2,
        number: "RE-2027-0002",
        writtenPath: "E:\\Zettel-Export/RE-2027-0002.eml",
      },
    ]);
    expect(generateInvoicePdfMock).toHaveBeenCalledWith(2);
    expect(exportInvoiceFileMock).toHaveBeenCalledWith(
      expect.objectContaining({
        targetDir: "E:\\Zettel-Export",
        format: "eml",
        attachmentPath: "/local/docs/Rechnungen/2027/RE-2027-0002.pdf",
        filenameBase: "RE-2027-0002",
        mail: expect.objectContaining({
          fromName: "Muster Firma GmbH",
          fromEmail: "rechnungen@muster.de",
          to: "neu@kunde.de",
          subject: "Rechnung RE-2027-0002",
        }),
      }),
    );
    expect(progress).toEqual([
      [1, 2],
      [2, 2],
    ]);
  });

  it("exports directly as .pdf without looking up mail recipients", async () => {
    getInvoiceMock.mockResolvedValue({ invoice: makeInvoice(), items: [] });

    const res = await exportInvoicesToFolder({
      invoiceIds: [42],
      format: "pdf",
      targetDir: "/media/usb/Zettel-Export",
    });

    expect(res.exported).toHaveLength(1);
    expect(resolveCustomerEmailMock).not.toHaveBeenCalled();
    expect(exportInvoiceFileMock).toHaveBeenCalledWith({
      targetDir: "/media/usb/Zettel-Export",
      format: "pdf",
      attachmentPath: "/local/docs/Rechnungen/2027/RE-2027-0001.pdf",
      filenameBase: "RE-2027-0001",
      mail: undefined,
    });
  });

  it("collects PDF generation errors instead of aborting remaining invoices", async () => {
    getInvoiceMock.mockImplementation(async (id: number) => ({
      invoice: makeInvoice({ id, number: `RE-2027-000${id}`, pdfPath: id === 1 ? null : "/docs/ok.pdf" }),
      items: [],
    }));
    generateInvoicePdfMock.mockResolvedValue({
      success: false,
      error: { message: "Sidecar offline" },
    });

    const res = await exportInvoicesToFolder({
      invoiceIds: [1, 2],
      format: "pdf",
      targetDir: "/tmp/out",
    });

    expect(res.failed).toEqual([{ invoiceId: 1, number: "RE-2027-0001", error: "Sidecar offline" }]);
    expect(res.exported).toHaveLength(1);
    expect(res.exported[0].invoiceId).toBe(2);
  });
});
