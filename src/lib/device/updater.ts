import { errorMessage } from "$lib/utils/error-message";
import { versionLabel } from "$lib/utils/version-order";
import { Update } from "@tauri-apps/plugin-updater";
import { relaunch } from "@tauri-apps/plugin-process";
import { open as openDialog } from "@tauri-apps/plugin-dialog";
import { version as appVersion } from "../../../package.json";
import { device } from "./commands";
import { runningConnectionMode } from "./connection-mode";
import { connectionWatch } from "./connection-watch.svelte";
import { updateTarget, type UpdateTarget } from "./update-gate";

export type UpdateChannel = "stable" | "beta";

/**
 * What a check found. `install` is null where the update is only to be told about (the app may not
 * take it); `notice` says why, or what the app does instead.
 */
export type UpdateCheck =
  | { available: false; notice: string | null }
  | { available: true; version: string; notes?: string; install: (() => Promise<void>) | null; notice: string | null };

const CHANNEL_STORAGE_KEY = "zettel.update_channel";

export function isTauri(): boolean {
  return typeof window !== "undefined" && "__TAURI_INTERNALS__" in window;
}

/** Linux is installed from the .deb archive (also on Manjaro), so it uses the signed package swap. */
export function usesLinuxPackageUpdater(): boolean {
  return typeof navigator !== "undefined" && /Linux/.test(navigator.userAgent);
}

/** A semver pre-release such as `0.23.0-rc.1`. */
export function isPrerelease(version: string): boolean {
  return version.split("+")[0].includes("-");
}

/** Someone running a pre-release stays on the beta channel until they opt out. */
export function resolveUpdateChannel(stored: string | null, currentVersion: string): UpdateChannel {
  if (stored === "stable" || stored === "beta") return stored;
  return isPrerelease(currentVersion) ? "beta" : "stable";
}

export function getUpdateChannel(): UpdateChannel {
  let stored: string | null = null;
  try {
    stored = localStorage.getItem(CHANNEL_STORAGE_KEY);
  } catch {
    // Blocked storage falls back to the channel derived from the installed version.
  }
  return resolveUpdateChannel(stored, appVersion);
}

export function setUpdateChannel(channel: UpdateChannel): void {
  try {
    localStorage.setItem(CHANNEL_STORAGE_KEY, channel);
  } catch (e) {
    throw new Error(`Update-Kanal konnte nicht gespeichert werden: ${errorMessage(e)}`);
  }
}

export type UpdateMetadata = ConstructorParameters<typeof Update>[0];

/** The target for what the app is now: a connected app waits for the server's version first. */
export async function currentUpdateTarget(): Promise<UpdateTarget> {
  const mode = runningConnectionMode();
  const view = mode === "connected" ? await connectionWatch.known() : connectionWatch.view;
  return updateTarget(mode, view, appVersion);
}

/**
 * Asks for the update `target` allows. An exact target pins the check to the server's version, whatever
 * channel is chosen; a target that holds the app back asks nothing.
 */
export async function checkForUpdate(target: UpdateTarget): Promise<UpdateCheck> {
  if (!isTauri()) return { available: false, notice: null };
  if (target.kind === "hold") return { available: false, notice: target.reason };
  const exact = target.kind === "exact" ? target.version : null;
  const metadata = await device.call("check_for_update", { channel: getUpdateChannel(), version: exact });
  if (!metadata) {
    const notice = exact === null ? null : `Der Zettel Server läuft mit ${versionLabel(exact)}, dazu gibt es noch kein Update.`;
    return { available: false, notice };
  }
  const update = new Update(metadata);
  const installable = target.kind !== "inform";
  const linux = usesLinuxPackageUpdater();
  return {
    available: true,
    version: update.version,
    notes: update.body ?? undefined,
    install: installable
      ? async () => {
          if (linux) {
            const prepared = await device.call("download_update", { rid: (metadata as { rid: number }).rid });
            await device.call("apply_update", { path: prepared.path, signature: prepared.signature });
          } else {
            await update.downloadAndInstall();
          }
          await relaunch();
        }
      : null,
    notice: target.kind === "inform" ? target.reason : null,
  };
}

/** Extensions of the offline update file for the current desktop platform. */
export function updatePackageExtensions(): string[] {
  if (usesLinuxPackageUpdater()) return ["deb"];
  if (typeof navigator !== "undefined" && /Mac/.test(navigator.userAgent)) return ["gz"];
  return ["exe", "msi"];
}

/** Offline update: selects a signed platform update package; its `.sig` file sits next to it. */
export async function pickUpdatePackage(): Promise<string | null> {
  if (!isTauri()) return null;
  const picked = await openDialog({
    multiple: false,
    directory: false,
    filters: [{ name: "Zettel-Update", extensions: updatePackageExtensions() }],
  });
  return typeof picked === "string" ? picked : null;
}

export async function installLocalUpdate(path: string): Promise<{ version: string }> {
  const result = await device.call("apply_local_update", { path });
  await relaunch();
  return result;
}
