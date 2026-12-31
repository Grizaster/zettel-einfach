<script lang="ts">
  import { errorMessage } from "$lib/utils/error-message";
  import SettingsShell from "./SettingsShell.svelte";
  import { Button, toast, PERSISTENT_TOAST, CheckField } from "$lib/ui";
  import { RefreshCw } from "$lib/brand-icons";
  import { version as appVersion } from "../../../package.json";
  import {
    checkForUpdate,
    currentUpdateTarget,
    getUpdateChannel,
    installLocalUpdate,
    isTauri,
    pickUpdatePackage,
    setUpdateChannel,
    usesLinuxPackageUpdater,
  } from "$lib/device/updater";
  import { updateTarget } from "$lib/device/update-gate";
  import { runningConnectionMode } from "$lib/device/connection-mode";
  import { connectionWatch } from "$lib/device/connection-watch.svelte";
  import { versionLabel } from "$lib/utils/version-order";
  import { cn } from "$lib/utils";
  import { untrack } from "svelte";

  let updateChecking = $state(false);
  let localUpdating = $state(false);
  let betaUpdates = $state(getUpdateChannel() === "beta");
  const linuxPackage = usesLinuxPackageUpdater();
  const offlineUpdate = isTauri();
  // The last check in this session: undefined = not checked yet, null = up to date, otherwise the version found.
  let latestVersion = $state<string | null | undefined>(undefined);

  // Why a connected app takes no update (or only the server's version); the last check can say more.
  let heldBack = $state<string | null>(null);

  const connectedToServer = runningConnectionMode() === "connected";
  const view = $derived(connectionWatch.view);

  // A reason found by the last check belongs to the state it was found in: once the link changes (the
  // server was updated, say), the live reason below stands in for it.
  $effect(() => {
    void view.state;
    untrack(() => (heldBack = null));
  });
  const serverVersion = $derived(
    view.state === "connected" ? view.info.version : view.state === "versionMismatch" ? view.serverVersion : null,
  );
  const target = $derived(updateTarget(runningConnectionMode(), view, appVersion));
  const gateReason = $derived(target.kind === "hold" || target.kind === "inform" ? target.reason : null);

  const status = $derived(
    latestVersion === undefined
      ? "noch nicht geprüft"
      : latestVersion === null
        ? heldBack
          ? "kein Update möglich"
          : "aktuell"
        : `${versionLabel(latestVersion)} verfügbar`,
  );

  function onBetaUpdatesChange(enabled: boolean) {
    try {
      setUpdateChannel(enabled ? "beta" : "stable");
    } catch (e) {
      betaUpdates = !enabled;
      toast.error("Einstellung nicht gespeichert", errorMessage(e));
      return;
    }
    if (enabled) void onCheckUpdate();
  }

  async function onCheckUpdate() {
    updateChecking = true;
    try {
      const result = await checkForUpdate(await currentUpdateTarget());
      heldBack = result.notice;
      if (result.available) {
        latestVersion = result.version;
        const { install } = result;
        if (install) {
          toast.action(
            `Update ${versionLabel(result.version)} verfügbar`,
            { label: "Installieren", onClick: () => install() },
            { description: "Klick zum Herunterladen und Neustarten.", duration: PERSISTENT_TOAST },
          );
        } else {
          toast.show(`${versionLabel(result.version)} verfügbar: zuerst den Zettel Server aktualisieren`);
        }
      } else {
        latestVersion = null;
        if (result.notice) toast.show("Kein Update installiert", { description: result.notice });
        else toast.success("Bereits aktuell.", `Installierte Version: v${appVersion}`);
      }
    } catch (e) {
      toast.error("Update-Prüfung fehlgeschlagen", errorMessage(e));
    } finally {
      updateChecking = false;
    }
  }

  async function onLocalUpdate() {
    if (localUpdating) return;
    const path = await pickUpdatePackage();
    if (!path) return;
    localUpdating = true;
    try {
      await installLocalUpdate(path);
    } catch (e) {
      toast.error("Offline-Update fehlgeschlagen", errorMessage(e));
    } finally {
      localUpdating = false;
    }
  }
</script>

<SettingsShell
  page="/settings/updates"
  description="Zettel prüft beim Start, ob es eine neue Version gibt. Online oder mit einem Update-Paket."
>
  <dl class="mb-5 grid max-w-sm grid-cols-[auto_1fr] gap-x-[18px] gap-y-1.5">
    <dt class="text-muted-foreground">Installiert</dt>
    <dd class="m-0 text-right font-semibold tabular-nums">v{appVersion}</dd>
    {#if connectedToServer}
      <dt class="text-muted-foreground">Zettel Server</dt>
      <dd class="m-0 text-right font-semibold tabular-nums">{serverVersion ? `v${serverVersion}` : "unbekannt"}</dd>
    {/if}
    <dt class="text-muted-foreground">Stand</dt>
    <dd class="m-0 text-right font-semibold">{status}</dd>
  </dl>
  {#if connectedToServer && (heldBack ?? gateReason)}
    <p class="mb-5 max-w-md text-[13px] text-muted-foreground">{heldBack ?? gateReason}</p>
  {/if}

  <Button type="button" variant="outline" onclick={onCheckUpdate} disabled={updateChecking || localUpdating}>
    <RefreshCw class={cn("size-4", updateChecking && "animate-spin")} />
    {updateChecking ? "Prüfe…" : "Nach Updates suchen"}
  </Button>

  {#if offlineUpdate}
    <div class="mt-6 border-t pt-5">
      <h3 class="text-sm font-bold">Offline-Update</h3>
      <p class="mt-1 max-w-lg text-[13px] text-muted-foreground">
        Ohne Internet: Lade Update-Paket und gleichnamige <code>.sig</code>-Datei
        {#if linuxPackage}
          (<code>Zettel_&lt;Version&gt;_amd64.deb</code> + <code>.deb.sig</code>)
        {:else}
          (<code>.exe</code> unter Windows bzw. <code>.app.tar.gz</code> unter macOS, jeweils mit <code>.sig</code>)
        {/if}
        herunter und lege beide im selben Ordner ab. Das Paket wird vor der Installation signiert
        geprüft.
      </p>
      <Button type="button" variant="outline" class="mt-3" onclick={onLocalUpdate} disabled={localUpdating || updateChecking}>
        <RefreshCw class={cn("size-4", localUpdating && "animate-spin")} />
        {localUpdating ? "Installiere…" : "Update aus Datei installieren"}
      </Button>
    </div>
  {/if}

  <div class="mt-6 border-t pt-5">
    <CheckField
      bind:checked={betaUpdates}
      onCheckedChange={onBetaUpdatesChange}
      disabled={updateChecking}
      label="Beta-Updates erhalten"
      hint="Release Candidates vor dem offiziellen Release erhalten. Beim Abschalten bleibt die installierte Version, bis eine neuere stabile Version erscheint."
    />
  </div>
</SettingsShell>
