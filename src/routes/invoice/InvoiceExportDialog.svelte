<script lang="ts">
  import { untrack } from "svelte";
  import {
    AlertTriangle,
    Check,
    Database,
    Download,
    FileText,
    FolderOpen,
    RefreshCw,
    Send,
  } from "$lib/brand-icons";
  import {
    chooseExportFolder,
    getExportFolder,
    listRemovableDrives,
    loadPreferredExportFormat,
    revealExportFile,
    savePreferredExportFormat,
    saveRememberedExportFolder,
    selectRemovableDrive,
    type ExportFormat,
    type RemovableDrive,
  } from "$lib/device/export-files";
  import { Button, Dialog, PERSISTENT_TOAST, toast } from "$lib/ui";
  import { errorMessage } from "$lib/utils/error-message";
  import { exportInvoicesToFolder } from "./export-invoices";

  type Props = {
    open: boolean;
    invoiceIds: number[];
    draftLabels?: string[];
    onExported?: () => void | Promise<void>;
  };

  let { open = $bindable(false), invoiceIds, draftLabels = [], onExported }: Props = $props();

  let format = $state<ExportFormat>("eml");
  let drives = $state<RemovableDrive[]>([]);
  let targetDir = $state<string | null>(null);
  let loadingTargets = $state(false);
  let exporting = $state(false);
  let progress = $state<{ done: number; total: number } | null>(null);
  let loadError = $state<string | null>(null);

  const exportableCount = $derived(Math.max(0, invoiceIds.length - draftLabels.length));
  const dialogTitle = $derived(
    invoiceIds.length <= 1 ? "Rechnung exportieren" : `${invoiceIds.length} Rechnungen exportieren`,
  );

  $effect(() => {
    if (open) {
      untrack(() => {
        format = loadPreferredExportFormat();
        loadError = null;
        void refreshTargets();
      });
    }
  });

  async function refreshTargets() {
    loadingTargets = true;
    loadError = null;
    try {
      const [foundDrives, remembered] = await Promise.all([
        listRemovableDrives(),
        getExportFolder(),
      ]);
      drives = foundDrives;
      if (remembered) {
        targetDir = remembered;
        saveRememberedExportFolder(remembered);
      } else if (targetDir) {
        // Keep current session selection only if nothing invalidated it; otherwise wait for user pick.
      }
    } catch (e) {
      loadError = errorMessage(e);
    } finally {
      loadingTargets = false;
    }
  }

  function selectFormat(next: ExportFormat) {
    format = next;
    savePreferredExportFormat(next);
  }

  function isDriveSelected(drive: RemovableDrive): boolean {
    if (!targetDir) return false;
    const normalizedTarget = targetDir.replaceAll("\\", "/").replace(/\/+$/, "");
    const normalizedDrive = drive.path.replaceAll("\\", "/").replace(/\/+$/, "");
    return (
      normalizedTarget === `${normalizedDrive}/Zettel-Export` ||
      normalizedTarget === normalizedDrive
    );
  }

  async function pickUsbDrive(drive: RemovableDrive) {
    loadError = null;
    try {
      const dir = await selectRemovableDrive(drive.path);
      targetDir = dir;
      saveRememberedExportFolder(dir);
    } catch (e) {
      loadError = errorMessage(e);
    }
  }

  async function pickFolder() {
    loadError = null;
    try {
      const chosen = await chooseExportFolder(targetDir);
      if (chosen) {
        targetDir = chosen;
        saveRememberedExportFolder(chosen);
      }
    } catch (e) {
      loadError = errorMessage(e);
    }
  }

  async function openExportedInExplorer(path: string) {
    try {
      await revealExportFile(path);
    } catch (e) {
      toast.error("Ordner konnte nicht geöffnet werden", errorMessage(e));
    }
  }

  async function runExport() {
    if (!targetDir || exporting || exportableCount === 0) return;
    exporting = true;
    progress = { done: 0, total: invoiceIds.length };
    const chosenDir = targetDir;
    const chosenFormat = format;

    try {
      const result = await exportInvoicesToFolder({
        invoiceIds: [...invoiceIds],
        format: chosenFormat,
        targetDir: chosenDir,
        onProgress: (done, total) => {
          progress = { done, total };
        },
      });

      if (result.exported.length > 0 && result.failed.length === 0) {
        open = false;
        await onExported?.();
        const title =
          result.exported.length === 1
            ? `Rechnung ${result.exported[0].number} exportiert`
            : `${result.exported.length} Rechnungen exportiert`;
        const skippedNote =
          result.skippedDrafts.length > 0
            ? ` · ${result.skippedDrafts.length} ${result.skippedDrafts.length === 1 ? "Entwurf" : "Entwürfe"} übersprungen`
            : "";
        toast.action(
          title,
          {
            label: "Ordner öffnen",
            onClick: () => void openExportedInExplorer(result.exported[0].writtenPath),
          },
          { description: `Gespeichert in ${chosenDir}${skippedNote}` },
        );
      } else if (result.exported.length > 0 && result.failed.length > 0) {
        await onExported?.();
        toast.show(`${result.exported.length} exportiert, ${result.failed.length} fehlgeschlagen`, {
          variant: "warning",
          description: `${result.failed[0].number}: ${result.failed[0].error}`,
          duration: PERSISTENT_TOAST,
        });
      } else if (result.failed.length > 0) {
        toast.error(
          "Export fehlgeschlagen",
          `${result.failed[0].number}: ${result.failed[0].error}`,
        );
      } else if (result.skippedDrafts.length > 0) {
        toast.warning(
          "Keine Rechnung exportiert",
          "Ausgewählte Entwürfe können erst nach dem Ausstellen exportiert werden.",
        );
      }
    } catch (e) {
      toast.error("Export fehlgeschlagen", errorMessage(e));
    } finally {
      exporting = false;
      progress = null;
    }
  }
</script>

<Dialog
  bind:open
  title={dialogTitle}
  description="Als E-Mail-Entwurf (.eml) oder ZUGFeRD-PDF auf einen USB-Stick oder in einen Ordner speichern."
  dismissible={!exporting}
>
  <div class="flex flex-col gap-5 text-sm">
    {#if draftLabels.length > 0}
      <div class="flex items-start gap-2.5 rounded-lg border border-warning/40 bg-warning/10 px-3 py-2.5 text-xs text-foreground">
        <AlertTriangle class="mt-0.5 size-4 shrink-0 text-warning" />
        <div>
          {#if exportableCount === 0}
            Nur ausgestellte Rechnungen können exportiert werden. Die Auswahl enthält nur Entwürfe ({draftLabels.join(", ")}).
          {:else}
            {draftLabels.length === 1
              ? `1 Entwurf (${draftLabels[0]}) wird übersprungen, da nur ausgestellte Rechnungen exportiert werden.`
              : `${draftLabels.length} Entwürfe (${draftLabels.join(", ")}) werden übersprungen, da nur ausgestellte Rechnungen exportiert werden.`}
          {/if}
        </div>
      </div>
    {/if}

    <div class="space-y-2">
      <div class="text-xs font-bold tracking-wide text-muted-foreground uppercase">1. Dateiformat</div>
      <div role="group" aria-label="Exportformat wählen" class="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
        <button
          type="button"
          aria-pressed={format === "eml"}
          disabled={exporting}
          onclick={() => selectFormat("eml")}
          class={`flex cursor-pointer items-start gap-3 rounded-lg border px-3.5 py-3 text-left transition-colors disabled:pointer-events-none disabled:opacity-50 ${
            format === "eml"
              ? "border-primary bg-primary/8 text-foreground ring-1 ring-primary"
              : "border-border bg-background hover:bg-surface-strong"
          }`}
        >
          <Send class="mt-0.5 size-4 shrink-0 text-primary" />
          <div class="min-w-0">
            <div class="font-bold">E-Mail (.eml)</div>
            <div class="text-xs text-muted-foreground">Mit ZUGFeRD-PDF &amp; Anschreiben</div>
          </div>
        </button>

        <button
          type="button"
          aria-pressed={format === "pdf"}
          disabled={exporting}
          onclick={() => selectFormat("pdf")}
          class={`flex cursor-pointer items-start gap-3 rounded-lg border px-3.5 py-3 text-left transition-colors disabled:pointer-events-none disabled:opacity-50 ${
            format === "pdf"
              ? "border-primary bg-primary/8 text-foreground ring-1 ring-primary"
              : "border-border bg-background hover:bg-surface-strong"
          }`}
        >
          <FileText class="mt-0.5 size-4 shrink-0 text-primary" />
          <div class="min-w-0">
            <div class="font-bold">Nur PDF (.pdf)</div>
            <div class="text-xs text-muted-foreground">ZUGFeRD-PDF-Datei</div>
          </div>
        </button>
      </div>
    </div>

    <div class="space-y-2.5">
      <div class="flex items-center justify-between gap-2">
        <div class="text-xs font-bold tracking-wide text-muted-foreground uppercase">2. Zielort</div>
        <button
          type="button"
          disabled={loadingTargets || exporting}
          onclick={refreshTargets}
          class="inline-flex cursor-pointer items-center gap-1 text-xs text-muted-foreground hover:text-foreground disabled:pointer-events-none disabled:opacity-50"
        >
          <RefreshCw class="size-3.5 {loadingTargets ? 'animate-spin' : ''}" />
          Laufwerke prüfen
        </button>
      </div>

      {#if drives.length > 0}
        <div class="space-y-1.5">
          <div class="text-xs text-muted-foreground">Erkannte USB-Sticks / Wechselmedien:</div>
          <div class="grid grid-cols-1 gap-2">
            {#each drives as drive (drive.path)}
              {@const selected = isDriveSelected(drive)}
              <button
                type="button"
                disabled={exporting}
                onclick={() => pickUsbDrive(drive)}
                class={`flex cursor-pointer items-center justify-between gap-3 rounded-lg border px-3.5 py-2.5 text-left transition-colors disabled:pointer-events-none disabled:opacity-50 ${
                  selected
                    ? "border-primary bg-primary/8 text-foreground ring-1 ring-primary"
                    : "border-border bg-background hover:bg-surface-strong"
                }`}
              >
                <div class="flex min-w-0 items-center gap-2.5">
                  <Database class="size-4 shrink-0 text-primary" />
                  <div class="min-w-0">
                    <div class="truncate font-semibold">{drive.label}</div>
                    <div class="truncate text-xs text-muted-foreground">Unterordner: Zettel-Export</div>
                  </div>
                </div>
                {#if selected}
                  <Check class="size-4 shrink-0 text-primary" />
                {/if}
              </button>
            {/each}
          </div>
        </div>
      {/if}

      <div class="flex flex-col gap-2 rounded-lg border border-border bg-surface/40 px-3.5 py-2.5 sm:flex-row sm:items-center sm:justify-between">
        <div class="min-w-0">
          <div class="text-xs text-muted-foreground">Aktueller Zielordner</div>
          {#if targetDir}
            <div class="truncate font-mono text-xs font-medium text-foreground" title={targetDir}>
              {targetDir}
            </div>
          {:else}
            <div class="text-xs text-muted-foreground">
              {loadingTargets ? "Suche gespeicherten Ordner…" : "Noch kein Zielordner gewählt."}
            </div>
          {/if}
        </div>
        <Button variant="outline" size="sm" disabled={exporting} onclick={pickFolder} class="shrink-0">
          <FolderOpen class="size-4" />
          Ordner wählen…
        </Button>
      </div>

      {#if loadError}
        <p class="text-xs text-destructive">{loadError}</p>
      {/if}
    </div>
  </div>

  {#snippet footer()}
    <Button variant="outline" onclick={() => (open = false)} disabled={exporting}>
      Abbrechen
    </Button>
    <Button
      onclick={runExport}
      disabled={!targetDir || exporting || loadingTargets || exportableCount === 0}
    >
      <Download class="size-4" />
      {#if exporting && progress && progress.total > 1}
        Exportiere {progress.done} von {progress.total}…
      {:else if exporting}
        Exportiere…
      {:else}
        Jetzt exportieren
      {/if}
    </Button>
  {/snippet}
</Dialog>
