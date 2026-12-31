#!/usr/bin/env node
// Builds the updater manifest for a signed Linux package and uploads it to the fork's update share.
//
//   node scripts/publish-linux-update.mjs \
//     --deb src-tauri/target/release/bundle/deb/Zettel_0.32.1_amd64.deb \
//     --sig src-tauri/target/release/bundle/deb/Zettel_0.32.1_amd64.deb.sig \
//     --version 0.32.1 --notes "Kurzbeschreibung" [--no-upload]
//
// Without --no-upload it uploads the package, its .sig, root latest.json, beta/latest.json and
// v<version>/latest.json. The public share token is not a secret; writes use the Nextcloud app token.

import { existsSync, readFileSync } from "node:fs";
import { dirname, basename } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = fileURLToPath(new URL("..", import.meta.url));
const SHARE_TOKEN = "xCQCyRrGP52zinG";
const PUBLIC_BASE = `https://ncp.benibensn.de/public.php/dav/files/${SHARE_TOKEN}`;
const DAV_BASE = `https://ncp.benibensn.de/remote.php/dav/files/bensn/Zettel-Updates`;
const NC_USER = process.env.NC_USER || "bensn";
const NC_TOKEN_FILE = process.env.NC_TOKEN_FILE || `${process.env.HOME}/.config/nc-belege.token`;

function arg(name, fallback = null) {
  const index = process.argv.indexOf(`--${name}`);
  return index >= 0 ? process.argv[index + 1] ?? fallback : fallback;
}

function fail(message) {
  console.error(message);
  process.exit(1);
}

const deb = arg("deb");
const sig = arg("sig");
const version = arg("version");
const notes = arg("notes", "Neue Version der Zettel-Einfach App.");
const noUpload = process.argv.includes("--no-upload");
if (!deb || !sig || !version) {
  fail("Usage: node scripts/publish-linux-update.mjs --deb <file.deb> --sig <file.sig> --version <x.y.z> [--notes <text>] [--no-upload]");
}
if (!/^\d+\.\d+\.\d+(-[0-9A-Za-z.-]+)?$/.test(version)) fail(`Ungültige Version: ${version}`);
for (const file of [deb, sig]) {
  if (!existsSync(file)) fail(`Datei fehlt: ${file}`);
}

const signature = readFileSync(sig, "utf8").trim();
const decoded = Buffer.from(signature, "base64").toString("utf8");
if (!decoded.includes(`version:${version}`)) fail(`Die Signatur in ${sig} ist nicht für Version ${version} signiert.`);
if (decoded.includes("trusted comment:") === false) fail(`Die Signatur in ${sig} sieht nicht wie eine Tauri-Signatur aus.`);

const fileName = basename(deb);
const manifest = {
  version,
  notes,
  pub_date: new Date().toISOString().replace(/\.\d{3}Z$/, "Z"),
  platforms: {
    "linux-x86_64-deb": {
      signature,
      url: `${PUBLIC_BASE}/${fileName}`,
    },
    "linux-x86_64": {
      signature,
      url: `${PUBLIC_BASE}/${fileName}`,
    },
  },
};
const manifestText = `${JSON.stringify(manifest, null, 2)}\n`;

async function dav(method, path, body, contentType) {
  const token = readFileSync(NC_TOKEN_FILE, "utf8").trim();
  const encodedPath = path.split("/").map(encodeURIComponent).join("/");
  const response = await fetch(`${DAV_BASE}/${encodedPath}`, {
    method,
    headers: {
      Authorization: `Basic ${Buffer.from(`${NC_USER}:${token}`).toString("base64")}`,
      ...(contentType ? { "Content-Type": contentType } : {}),
    },
    body,
  });
  if (![200, 201, 204, 405, 409].includes(response.status)) {
    fail(`${method} ${path}: HTTP ${response.status} ${(await response.text()).slice(0, 200)}`);
  }
  return response.status;
}

if (noUpload) {
  console.log(manifestText);
  process.exit(0);
}

await dav("MKCOL", `v${version}`);
await dav("MKCOL", "beta");

await dav("PUT", fileName, readFileSync(deb), "application/vnd.debian.binary-package");
await dav("PUT", `${fileName}.sig`, signature, "text/plain; charset=utf-8");
await dav("PUT", "latest.json", manifestText, "application/json; charset=utf-8");
await dav("PUT", `v${version}/latest.json`, manifestText, "application/json; charset=utf-8");
await dav("PUT", "beta/latest.json", manifestText, "application/json; charset=utf-8");

// Verify what unauthenticated clients will receive before reporting success.
const publicLatest = await fetch(`${PUBLIC_BASE}/latest.json`);
if (!publicLatest.ok) fail(`Öffentlicher Feed nicht erreichbar: HTTP ${publicLatest.status}`);
const publicJson = await publicLatest.json();
if (publicJson.version !== version) fail(`Öffentlicher Feed meldet ${publicJson.version} statt ${version}.`);

console.log(`Veröffentlicht: v${version}`);
console.log(`  Share:   https://ncp.benibensn.de/s/${SHARE_TOKEN}`);
console.log(`  Feed:    ${PUBLIC_BASE}/latest.json`);
console.log(`  Paket:   ${PUBLIC_BASE}/${fileName}`);
console.log(`  Signatur:${PUBLIC_BASE}/${fileName}.sig`);