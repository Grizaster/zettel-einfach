import { displayInvoiceNumber, getInvoice, isDraftNumber } from "$lib/db/invoices";
import { loadSettings } from "$lib/db/queries";
import { pathOnThisComputer } from "$lib/device/download";
import { exportInvoiceFile, type ExportFormat } from "$lib/device/export-files";
import { resolveCustomerEmail } from "$lib/mail/send";
import { composeMailText } from "$lib/mail/templates";
import { generateInvoicePdf } from "$lib/sidecar/invoice";
import { errorMessage } from "$lib/utils/error-message";
import { parseCustomerSnapshot } from "./customer-snapshot";

export type ExportedInvoiceEntry = {
  invoiceId: number;
  number: string;
  writtenPath: string;
};

export type FailedInvoiceExport = {
  invoiceId: number;
  number: string;
  error: string;
};

export type InvoiceExportResult = {
  exported: ExportedInvoiceEntry[];
  skippedDrafts: string[];
  failed: FailedInvoiceExport[];
};

export type ExportInvoicesOptions = {
  invoiceIds: number[];
  format: ExportFormat;
  targetDir: string;
  onProgress?: (done: number, total: number) => void;
};

/**
 * Exports one or more issued invoices to `targetDir` as `.eml` (draft with ZUGFeRD-PDF)
 * or `.pdf`. Drafts are skipped and reported; missing PDFs on issued invoices are generated
 * automatically; connected apps download the PDF locally before writing.
 */
export async function exportInvoicesToFolder(
  options: ExportInvoicesOptions,
): Promise<InvoiceExportResult> {
  const { invoiceIds, format, targetDir, onProgress } = options;
  const result: InvoiceExportResult = { exported: [], skippedDrafts: [], failed: [] };
  if (invoiceIds.length === 0) return result;

  const settings = await loadSettings();

  for (let index = 0; index < invoiceIds.length; index++) {
    const invoiceId = invoiceIds[index];
    let numberLabel = `#${invoiceId}`;
    try {
      const data = await getInvoice(invoiceId);
      if (!data) {
        result.failed.push({ invoiceId, number: numberLabel, error: "Rechnung nicht gefunden." });
        continue;
      }

      const { invoice } = data;
      numberLabel = displayInvoiceNumber(invoice);

      if (invoice.status === "draft" || isDraftNumber(invoice.number)) {
        result.skippedDrafts.push(numberLabel);
        continue;
      }

      let storedPdfPath = invoice.pdfPath;
      if (!storedPdfPath) {
        const generated = await generateInvoicePdf(invoiceId);
        if (!generated.success) {
          result.failed.push({
            invoiceId,
            number: numberLabel,
            error: generated.error.message,
          });
          continue;
        }
        storedPdfPath = generated.pdfPath;
      }

      const localPdfPath = await pathOnThisComputer(storedPdfPath);

      let mail:
        | {
            fromName: string;
            fromEmail: string;
            to: string;
            subject: string;
            body: string;
          }
        | undefined;

      if (format === "eml") {
        const snapshot = parseCustomerSnapshot(invoice.customerSnapshot);
        const customerName = snapshot?.name ?? "";
        const to = (await resolveCustomerEmail(invoice.customerId, snapshot?.email ?? null)) ?? "";
        const correctsInvoiceNumber =
          invoice.isCreditNote && invoice.correctsInvoiceId != null
            ? ((await getInvoice(invoice.correctsInvoiceId))?.invoice.number ?? null)
            : null;
        const text = composeMailText(invoice.isCreditNote ? "creditNote" : "invoice", settings, {
          number: numberLabel,
          correctsInvoiceNumber,
          totalCent: invoice.total,
          currency: invoice.currency,
          dueDate: invoice.dueDate,
          company: settings.companyName,
          customer: customerName,
        });
        mail = {
          fromName: settings.companyName.trim(),
          fromEmail: settings.email.trim(),
          to,
          subject: text.subject,
          body: text.body,
        };
      }

      const writtenPath = await exportInvoiceFile({
        targetDir,
        format,
        attachmentPath: localPdfPath,
        filenameBase: invoice.number,
        mail,
      });

      result.exported.push({ invoiceId, number: numberLabel, writtenPath });
    } catch (e) {
      result.failed.push({ invoiceId, number: numberLabel, error: errorMessage(e) });
    } finally {
      onProgress?.(index + 1, invoiceIds.length);
    }
  }

  return result;
}
