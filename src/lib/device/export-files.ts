import {
  device,
  type ExportFormat,
  type ExportInvoiceRequest,
  type ExportMailInfo,
  type RemovableDrive,
} from "./commands";

export type { ExportFormat, ExportInvoiceRequest, ExportMailInfo, RemovableDrive };

const FORMAT_STORAGE_KEY = "zettel.export.format";
const TARGET_DIR_STORAGE_KEY = "zettel.export.targetDir";

export function listRemovableDrives(): Promise<RemovableDrive[]> {
  return device.call("list_removable_drives");
}

export function chooseExportFolder(defaultPath?: string | null): Promise<string | null> {
  return device.call("choose_export_folder", { defaultPath: defaultPath ?? null });
}

export function selectRemovableDrive(drivePath: string): Promise<string> {
  return device.call("select_removable_drive", { drivePath });
}

export function getExportFolder(): Promise<string | null> {
  return device.call("get_export_folder");
}

export function exportInvoiceFile(request: ExportInvoiceRequest): Promise<string> {
  return device.call("export_invoice_file", { request });
}

export function revealExportFile(path: string): Promise<void> {
  return device.call("reveal_export_file", { path });
}

export function loadPreferredExportFormat(): ExportFormat {
  try {
    return localStorage.getItem(FORMAT_STORAGE_KEY) === "pdf" ? "pdf" : "eml";
  } catch {
    return "eml";
  }
}

export function savePreferredExportFormat(format: ExportFormat): void {
  try {
    localStorage.setItem(FORMAT_STORAGE_KEY, format);
  } catch {
    // Ignore storage unavailability in restricted contexts.
  }
}

export function loadRememberedExportFolder(): string | null {
  try {
    const value = localStorage.getItem(TARGET_DIR_STORAGE_KEY)?.trim();
    return value || null;
  } catch {
    return null;
  }
}

export function saveRememberedExportFolder(path: string): void {
  try {
    localStorage.setItem(TARGET_DIR_STORAGE_KEY, path);
  } catch {
    // Ignore storage unavailability in restricted contexts.
  }
}
