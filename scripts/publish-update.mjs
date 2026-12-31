#!/usr/bin/env node
// Builds the updater manifest for a signed Zettel-Einfach release and uploads it to the fork's update share.
//
//   node scripts/publish-update.mjs --version 0.32.1 --notes "Kurzbeschreibung" \
//     --deb Zettel_0.32.1_amd64.deb --deb-sig Zettel_0.32.1_amd64.deb.sig \
//     --windows Zettel_0.32.1_x64-setup.exe --windows-sig Zettel_0.32.1_x64-setup.exe.sig \
//     --macos Zettel_0.32.1_aarch64.app.tar.gz --macos-sig Zettel_0.32.1_aarch64.app.tar.gz.sig \
//     [--macos-x64 ... --macos-x64-sig ...] [--no-upload] [--allow-partial]
//
// All artifacts of a release must be signed with the fork key. The signature and the signed version
// are checked locally before anything is uploaded. Without --no-upload the script writes the package
// files and latest.json / beta/latest.json / v<version>/latest.json to the Nextcloud share.
//
// The public share token is not a secret; writes use the Nextcloud app token.

import { existsSync, readFileSync } from "node:fs";
import { basename } from "node:path";
import { fileURLToPath } from "node:url";

const SHARE_TOKEN = "xCQCyRrGP52zinG";
const PUBLIC_BASE = `https://ncp.benibensn.de/public.php/dav/files/${SHARE_TOKEN}`;
const DAV_BASE = "https://ncp.benibensn.de/remote.php/dav/files/bensn/Zettel-Updates";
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

const version = arg("version");
const notes = arg("notes", "Neue Version der Zettel-Einfach App.");
const noUpload = process.argv.includes("--no-upload");
const allowPartial = process.argv.includes("--allow-partial");

if (!version || !/^\d+\.\d+\.\d+(-[0-9A-Za-z.-]+)?$/.test(version)) {
  fail("Usage: node scripts/publish-update.mjs --version <x.y.z> [--notes <text>] [--deb <file> --deb-sig <file>] [--windows <file> --windows-sig <file>] [--macos <file> --macos-sig <file>] [--macos-x64 <file> --macos-x64-sig <file>] [--no-upload] [--allow-partial]");
}

const inputs = {
  linux: { file: arg("deb"), sig: arg("deb-sig"), label: "Linux-.deb", platform: "linux" },
  windows: { file: arg("windows"), sig: arg("windows-sig"), label: "Windows-Installer", platform: "windows" },
  macosArm: { file: arg("macos"), sig: arg("macos-sig"), label: "macOS-Apple-Silicon-Update", platform: "darwin-aarch64" },
  macosX64: { file: arg("macos-x64"), sig: arg("macos-x64-sig"), label: "macOS-Intel-Update", platform: "darwin-x86_64" },
};

function readSignature(sigPath, label) {
  const text = readFileSync(sigPath, "utf8").trim();
  let decoded = "";
  try {
    decoded = Buffer.from(text, "base64").toString("utf8");
  } catch {
    fail(`${label}: ${sigPath} ist kein gültiges Base64.`);
  }
  if (!decoded.includes("trusted comment:") || !decoded.includes(`version:${version}`)) {
    fail(`${label}: ${sigPath} ist keine passende Tauri-Signatur für Version ${version}.`);
  }
  return text;
}

const artifacts = {};
for (const [key, entry] of Object.entries(inputs)) {
  if (!entry.file && !entry.sig) continue;
  if (!entry.file || !entry.sig) fail(`${entry.label}: Datei und Signatur müssen gemeinsam angegeben werden.`);
  if (!existsSync(entry.file)) fail(`Datei fehlt: ${entry.file}`);
  if (!existsSync(entry.sig)) fail(`Signatur fehlt: ${entry.sig}`);
  const signature = readSignature(entry.sig, entry.label);
  let fileName = basename(entry.file);
  // Tauri names the macOS updater archive without its version. Keep permanent feed URLs versioned so
  // a later release cannot overwrite an older archive that clients may still be fetching.
  if (!fileName.includes(version)) {
    if (key === "macosArm") fileName = `Zettel_${version}_aarch64.app.tar.gz`;
    if (key === "macosX64") fileName = `Zettel_${version}_x86_64.app.tar.gz`;
  }
  artifacts[key] = {
    file: entry.file,
    signature,
    fileName,
    url: `${PUBLIC_BASE}/${fileName}`,
  };
}

const availablePlatforms = [];
const platforms = {};

function platformEntry(artifact) {
  return { signature: artifact.signature, url: artifact.url };
}
if (artifacts.linux) {
  availablePlatforms.push("linux");
  platforms["linux-x86_64-deb"] = platformEntry(artifacts.linux);
  platforms["linux-x86_64"] = platformEntry(artifacts.linux);
}
if (artifacts.windows) {
  availablePlatforms.push("windows");
  // The Tauri updater tries the installer-specific key first and falls back to the generic key.
  platforms["windows-x86_64-nsis"] = platformEntry(artifacts.windows);
  platforms["windows-x86_64-msi"] = platformEntry(artifacts.windows);
  platforms["windows-x86_64"] = platformEntry(artifacts.windows);
}
if (artifacts.macosArm) {
  availablePlatforms.push("darwin-aarch64");
  platforms["darwin-aarch64"] = platformEntry(artifacts.macosArm);
}
if (artifacts.macosX64) {
  availablePlatforms.push("darwin-x86_64");
  platforms["darwin-x86_64"] = platformEntry(artifacts.macosX64);
}

if (availablePlatforms.length === 0) fail("Keine Update-Pakete angegeben.");
const required = ["linux", "windows", "darwin-aarch64"];
const missing = required.filter((platform) => !availablePlatforms.includes(platform));
if (missing.length > 0 && !allowPartial) {
  fail(`Unvollständiger Release: es fehlen ${missing.join(", ")}. Für einen Test --allow-partial nutzen; sonst keine unvollständigen Feeds veröffentlichen.`);
}
if (missing.length > 0) console.warn(`WARNUNG: unvollständiger Feed, es fehlen: ${missing.join(", ")}`);

const manifest = {
  version,
  notes,
  pub_date: new Date().toISOString().replace(/\.\d{3}Z$/, "Z"),
  platforms,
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

for (const artifact of Object.values(artifacts)) {
  const contentType = artifact.file.endsWith(".deb")
    ? "application/vnd.debian.binary-package"
    : artifact.file.endsWith(".exe") || artifact.file.endsWith(".msi")
      ? "application/octet-stream"
      : "application/gzip";
  await dav("PUT", artifact.fileName, readFileSync(artifact.file), contentType);
  await dav("PUT", `${artifact.fileName}.sig`, artifact.signature, "text/plain; charset=utf-8");
}

await dav("PUT", "latest.json", manifestText, "application/json; charset=utf-8");
await dav("PUT", `v${version}/latest.json`, manifestText, "application/json; charset=utf-8");
await dav("PUT", "beta/latest.json", manifestText, "application/json; charset=utf-8");

const publicLatest = await fetch(`${PUBLIC_BASE}/latest.json`);
if (!publicLatest.ok) fail(`Öffentlicher Feed nicht erreichbar: HTTP ${publicLatest.status}`);
const publicJson = await publicLatest.json();
if (publicJson.version !== version) fail(`Öffentlicher Feed meldet ${publicJson.version} statt ${version}.`);
for (const platform of Object.keys(platforms)) {
  if (!publicJson.platforms?.[platform]) fail(`Öffentlicher Feed enthält ${platform} nicht.`);
}

console.log(`Veröffentlicht: v${version} (${availablePlatforms.join(", ")})`);
console.log(`  Share:   https://ncp.benibensn.de/s/${SHARE_TOKEN}`);
console.log(`  Feed:    ${PUBLIC_BASE}/latest.json`);
for (const artifact of Object.values(artifacts)) {
  console.log(`  Paket:   ${PUBLIC_BASE}/${artifact.fileName}`);
  console.log(`  Signatur:${PUBLIC_BASE}/${artifact.fileName}.sig`);
}