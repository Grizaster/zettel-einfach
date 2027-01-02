import { realpathSync } from "node:fs";
import { defineConfig, type Plugin } from "vite";
import { svelte } from "@sveltejs/vite-plugin-svelte";
import tailwindcss from "@tailwindcss/vite";
import { resolve } from "node:path";
import { coreHostSwap } from "./server/core-host-swap.ts";
import { coreCallWrappers } from "./src/lib/core/wrappers.ts";

/**
 * Vite resolves `config.root` through `fs.realpathSync.native` (turning a Windows `subst` drive like
 * `X:\` into `D:\a\...`), whereas `import.meta.dirname` stays `X:\`. If `$lib` or plugins keep `X:\`,
 * relative imports from `main.ts` and `$lib/...` imports resolve to two separate copies of the same
 * module — splitting `db/client.ts` into a write-only copy (tree-shaken) and a read-only copy (`driver = null`).
 */
function canonicalDir(dir: string): string {
  try {
    const real = realpathSync.native(dir);
    if (dir[1] === ":" && real[1] === ":" && dir[0].toLowerCase() === real[0].toLowerCase() && dir[0] !== real[0]) {
      return dir[0] + real.slice(1);
    }
    return real;
  } catch {
    return realpathSync(dir);
  }
}

const repoRoot = canonicalDir(import.meta.dirname);

/** Fails the desktop production build if module paths split across roots or the local SQL driver gets tree-shaken. */
function verifyDesktopBundle(expectedRoot: string): Plugin {
  const normalizedRoot = expectedRoot.replace(/\\/g, "/").replace(/\/+$/, "");
  let actualRoot = normalizedRoot;
  return {
    name: "zettel-verify-desktop-bundle",
    apply: "build",
    configResolved(config) {
      actualRoot = config.root.replace(/\\/g, "/").replace(/\/+$/, "");
      if (actualRoot !== normalizedRoot) {
        throw new Error(`Vite config.root (${actualRoot}) differs from repoRoot (${normalizedRoot}).`);
      }
    },
    buildEnd() {
      const expectedPrefix = `${actualRoot}/src/`;
      const foreign = [...this.getModuleIds()]
        .map((id) => id.split("?")[0].replace(/\\/g, "/"))
        .filter((id) => !id.startsWith("\0") && !id.includes("/node_modules/") && id.includes("/src/") && !id.startsWith(expectedPrefix));
      if (foreign.length > 0) {
        throw new Error(`Source modules resolved outside ${expectedPrefix}: ${[...new Set(foreign)].slice(0, 5).join(", ")}`);
      }
    },
    generateBundle(_options, bundle) {
      const js = Object.values(bundle)
        .filter((item): item is Extract<typeof item, { type: "chunk" }> => item.type === "chunk")
        .map((chunk) => chunk.code)
        .join("\n");
      if (!js.includes("open_database") || !js.includes("plugin:sql|select")) {
        throw new Error("Desktop bundle is missing local SQLite driver wiring (open_database / plugin:sql|select).");
      }
      for (const marker of ["__ZETTEL_CONNECTION_MODE__", "zettel.ui-mode"]) {
        const count = js.split(marker).length - 1;
        if (count !== 1) {
          throw new Error(`Expected ${marker} once in desktop bundle, found ${count} (duplicate module graph).`);
        }
      }
    },
  };
}

const host = process.env.TAURI_DEV_HOST;

/** Imports the core like the app and sends its calls to a server process of its own. */
const CONNECTED_TEST = "server/src/connected.test.ts";

/**
 * Four runs under Vitest: "unit" is every test of the app; "transport" runs the DB tests a second time
 * with each core call encoded and decoded like a call to the Zettel Server (src/lib/testing/transport.ts);
 * "server" tests `server/` with `$lib/host` swapped as in its bundle; "connected" runs
 * `connected.test.ts` behind the wrappers the app gets (src/lib/core/wrappers.ts).
 */
async function testProjects() {
  const { coreTransportWrappers, transportTestFiles } = await import("./src/lib/testing/transport.ts");
  const { configDefaults } = await import("vitest/config");
  return [
    { extends: true, test: { name: "unit", include: ["src/**/*.{test,spec}.ts", "mobile/src/**/*.{test,spec}.ts", "server/web/src/**/*.{test,spec}.ts"] } },
    {
      extends: true,
      plugins: [coreTransportWrappers(repoRoot)],
      test: { name: "transport", include: transportTestFiles(repoRoot), provide: { transport: true } },
    },
    {
      extends: true,
      plugins: [coreHostSwap(repoRoot)],
      // Each test starts the server with real processes (node, zettel-host stand-in, every migration);
      // in the full parallel run that takes longer than Vitest's 5 s.
      test: {
        name: "server",
        include: ["server/src/**/*.test.ts"],
        exclude: [...configDefaults.exclude, CONNECTED_TEST],
        testTimeout: 30_000,
        hookTimeout: 30_000,
      },
    },
    {
      extends: true,
      plugins: [coreCallWrappers(repoRoot)],
      // Builds and starts a server bundle first.
      test: { name: "connected", include: [CONNECTED_TEST], testTimeout: 30_000, hookTimeout: 120_000 },
    },
  ];
}

export default defineConfig(async () => ({
  root: repoRoot,
  // The core's wrappers only in the app; the tests import the core directly (projects above).
  plugins: [svelte(), tailwindcss(), ...(process.env.VITEST ? [] : [coreCallWrappers(repoRoot), verifyDesktopBundle(repoRoot)])],
  resolve: {
    alias: {
      $lib: resolve(repoRoot, "src/lib"),
    },
  },
  clearScreen: false,
  server: {
    port: 1420,
    strictPort: true,
    host: host || false,
    hmr: host
      ? { protocol: "ws", host, port: 1421 }
      : undefined,
    watch: {
      ignored: ["**/src-tauri/**"],
    },
  },
  test: {
    projects: process.env.VITEST ? await testProjects() : undefined,
    environment: "node",
    globals: false,
    // The DST regression tests (date, skonto, follow-up) only bite in a zone with daylight saving.
    env: { TZ: "Europe/Berlin" },
  },
}));
