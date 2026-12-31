//! Linux updates for the installed package layout (`/usr/bin/zettel` + `/usr/lib/Zettel`).
//!
//! Tauri's updater knows how to replace an AppImage, a deb and an rpm, but the fork's Linux build is
//! installed by extracting the deb archive (also on Manjaro, where dpkg is not present). This module
//! therefore keeps Tauri's signed feed and download, and only replaces the installation step: the
//! package is verified again as root, unpacked into a staging directory and swapped in atomically.

use std::fs;
use std::path::{Component, Path, PathBuf};
use std::process::Command;

use base64::Engine;
use flate2::read::GzDecoder;
use minisign_verify::{PublicKey, Signature};
use semver::Version;
use serde::Serialize;
use tauri::{AppHandle, Manager, ResourceId, Webview};
#[cfg(not(target_os = "linux"))]
use tauri_plugin_updater::UpdaterExt;

use crate::updates::UPDATE_PUBKEY;

pub const HELPER_FLAG: &str = "--apply-update";
pub const CHECK_FLAG: &str = "--check-update";

/// Where the app finds its package directories when installed from the Linux bundle.
const INSTALLED_LIB: &str = "usr/lib/Zettel";
const INSTALLED_BIN: &str = "usr/bin/zettel";
const INSTALLED_DESKTOP: &str = "usr/share/applications/Zettel.desktop";
const CLI_LINK: &str = "usr/bin/zettel-cli";

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct PreparedUpdate {
    pub path: String,
    pub signature: String,
    pub version: String,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct PreparedVersion {
    pub version: String,
}

fn decode_base64_text(value: &str) -> Result<String, String> {
    let bytes = base64::engine::general_purpose::STANDARD
        .decode(value.trim().as_bytes())
        .map_err(|e| format!("Update-Signatur ist kein gültiges Base64: {e}"))?;
    String::from_utf8(bytes).map_err(|e| format!("Update-Signatur ist kein UTF-8-Text: {e}"))
}

fn parse_public_key() -> Result<PublicKey, String> {
    let text = decode_base64_text(UPDATE_PUBKEY)?;
    PublicKey::decode(&text).map_err(|e| format!("Update-Schlüssel konnte nicht gelesen werden: {e}"))
}

/// The version is embedded in the signed trusted comment by `tauri signer --app-version`.
fn signed_version(trusted_comment: &str) -> Option<Version> {
    let raw = trusted_comment
        .split('\t')
        .find_map(|field| field.strip_prefix("version:"))?;
    Version::parse(raw.trim().trim_start_matches('v')).ok()
}

fn current_version() -> Version {
    Version::parse(env!("CARGO_PKG_VERSION")).expect("package version is semver")
}

/// Verifies a `.deb` against the updater key and requires it to be a newer release than this app.
pub fn verify_package(bytes: &[u8], signature_base64: &str) -> Result<Version, String> {
    let public_key = parse_public_key()?;
    let signature_text = decode_base64_text(signature_base64)?;
    let signature = Signature::decode(&signature_text)
        .map_err(|e| format!("Update-Signatur konnte nicht gelesen werden: {e}"))?;
    public_key
        .verify(bytes, &signature, true)
        .map_err(|e| format!("Update-Signatur passt nicht zum Paket: {e}"))?;
    let version = signed_version(signature.trusted_comment())
        .ok_or_else(|| "Update-Signatur enthält keine Version.".to_string())?;
    if version <= current_version() {
        return Err(format!(
            "Das Paket ist für v{version} signiert, installiert ist bereits v{}.",
            current_version()
        ));
    }
    Ok(version)
}

/// Finds a named member in a small ar archive (Debian packages are ar archives).
fn ar_entry<'a>(bytes: &'a [u8], wanted: &str) -> Result<&'a [u8], String> {
    const MAGIC: &[u8] = b"!<arch>\n";
    if !bytes.starts_with(MAGIC) {
        return Err("Update-Paket ist kein Debian-Paket (kein ar-Archiv).".to_string());
    }
    let mut pos = MAGIC.len();
    while pos + 60 <= bytes.len() {
        let header = &bytes[pos..pos + 60];
        if &header[58..60] != b"`\n" {
            return Err("Update-Paket hat einen beschädigten ar-Kopf.".to_string());
        }
        let name = std::str::from_utf8(&header[0..16])
            .map_err(|_| "Update-Paket hat einen ungültigen ar-Namen.".to_string())?
            .trim()
            .trim_end_matches('/');
        let size_text = std::str::from_utf8(&header[48..58])
            .map_err(|_| "Update-Paket hat eine ungültige ar-Größe.".to_string())?
            .trim();
        let size: usize = size_text
            .parse()
            .map_err(|_| "Update-Paket hat eine ungültige ar-Größe.".to_string())?;
        let start = pos + 60;
        let end = start
            .checked_add(size)
            .filter(|end| *end <= bytes.len())
            .ok_or_else(|| "Update-Paket ist abgeschnitten.".to_string())?;
        if name == wanted {
            return Ok(&bytes[start..end]);
        }
        // ar members are aligned to two bytes (the second padding byte is a newline in GNU ar).
        pos = end + (size % 2);
    }
    Err(format!("Update-Paket enthält {wanted} nicht."))
}

fn safe_entry_path(path: &Path) -> Result<(), String> {
    for component in path.components() {
        match component {
            Component::Normal(_) => {}
            _ => return Err(format!("Update-Paket enthält einen unsicheren Pfad: {}", path.display())),
        }
    }
    Ok(())
}

fn extract_package(bytes: &[u8], stage: &Path) -> Result<(), String> {
    let data = ar_entry(bytes, "data.tar.gz")?;
    let decoder = GzDecoder::new(data);
    let mut archive = tar::Archive::new(decoder);
    archive.set_preserve_permissions(true);
    let mut seen_bin = false;
    let mut seen_lib = false;
    let entries = archive
        .entries()
        .map_err(|e| format!("Update-Paket konnte nicht gelesen werden: {e}"))?;
    for entry in entries {
        let mut entry = entry.map_err(|e| format!("Update-Paket-Eintrag ist beschädigt: {e}"))?;
        let kind = entry.header().entry_type();
        if !kind.is_file() && !kind.is_dir() {
            return Err("Update-Paket enthält einen Link oder Sondertyp; das wird abgelehnt.".to_string());
        }
        let path = entry
            .path()
            .map_err(|e| format!("Update-Paket hat einen ungültigen Pfad: {e}"))?
            .into_owned();
        safe_entry_path(&path)?;
        let normalized = path.to_string_lossy().replace('\\', "/");
        if normalized == INSTALLED_BIN {
            seen_bin = true;
        }
        if normalized == format!("{INSTALLED_LIB}/") || normalized == INSTALLED_LIB || normalized.starts_with(&format!("{INSTALLED_LIB}/")) {
            seen_lib = true;
        }
        entry
            .unpack_in(stage)
            .map_err(|e| format!("Update-Paket konnte nicht entpackt werden: {e}"))?;
    }
    if !seen_bin || !seen_lib {
        return Err("Update-Paket enthält Zettel nicht vollständig (Programm oder Ressourcen fehlen).".to_string());
    }
    if !stage.join(INSTALLED_BIN).is_file() || !stage.join(INSTALLED_LIB).is_dir() {
        return Err("Update-Paket wurde nicht vollständig entpackt.".to_string());
    }
    Ok(())
}

fn copy_file_replace(source: &Path, target: &Path, temp_name: &str) -> Result<(), String> {
    let parent = target
        .parent()
        .ok_or_else(|| format!("Zielpfad ohne Ordner: {}", target.display()))?;
    fs::create_dir_all(parent).map_err(|e| format!("{} konnte nicht angelegt werden: {e}", parent.display()))?;
    let temp = parent.join(temp_name);
    let _ = fs::remove_file(&temp);
    let permissions = fs::metadata(source)
        .map_err(|e| format!("{} konnte nicht gelesen werden: {e}", source.display()))?
        .permissions();
    fs::copy(source, &temp).map_err(|e| format!("{} konnte nicht kopiert werden: {e}", source.display()))?;
    fs::set_permissions(&temp, permissions).map_err(|e| format!("Rechte konnten nicht gesetzt werden: {e}"))?;
    fs::rename(&temp, target).map_err(|e| format!("{} konnte nicht ersetzt werden: {e}", target.display()))?;
    Ok(())
}

/// Replaces the installed package files from an already unpacked staging directory. `root` is `/`
/// in production and a temporary directory in tests.
pub fn swap_in(stage: &Path, root: &Path) -> Result<(), String> {
    let pid = std::process::id();
    let target_lib = root.join(INSTALLED_LIB);
    let staged_lib = stage.join(INSTALLED_LIB);
    let backup_lib = root.join(format!("usr/lib/Zettel.old-{pid}"));
    let _ = fs::remove_dir_all(&backup_lib);

    let had_lib = target_lib.exists();
    if had_lib {
        fs::rename(&target_lib, &backup_lib)
            .map_err(|e| format!("Bisherige Programmdateien konnten nicht gesichert werden: {e}"))?;
    }
    if let Err(e) = fs::rename(&staged_lib, &target_lib) {
        if had_lib {
            let _ = fs::rename(&backup_lib, &target_lib);
        }
        return Err(format!("Neue Programmdateien konnten nicht eingesetzt werden: {e}"));
    }

    let result = (|| -> Result<(), String> {
        copy_file_replace(&stage.join(INSTALLED_BIN), &root.join(INSTALLED_BIN), &format!(".zettel.new-{pid}"))?;
        if stage.join(INSTALLED_DESKTOP).is_file() {
            copy_file_replace(
                &stage.join(INSTALLED_DESKTOP),
                &root.join(INSTALLED_DESKTOP),
                &format!(".Zettel.desktop.new-{pid}"),
            )?;
        }
        let cli_link = root.join(CLI_LINK);
        let cli_binary = root.join(INSTALLED_LIB).join("cli/zettel-cli");
        if !cli_link.exists() && cli_binary.is_file() {
            #[cfg(unix)]
            std::os::unix::fs::symlink(&cli_binary, &cli_link)
                .map_err(|e| format!("zettel-cli-Verknüpfung konnte nicht angelegt werden: {e}"))?;
        }
        Ok(())
    })();

    if let Err(e) = result {
        // The old library directory is still intact in the backup; put it back if the new one is broken.
        let _ = fs::remove_dir_all(&target_lib);
        if had_lib {
            let _ = fs::rename(&backup_lib, &target_lib);
        }
        return Err(e);
    }
    if had_lib {
        let _ = fs::remove_dir_all(&backup_lib);
    }
    Ok(())
}

/// Unpacks a verified package into a staging directory and swaps it into `root`; used by the
/// root helper (which verifies first) and by tests.
pub fn install_package(bytes: &[u8], root: &Path) -> Result<(), String> {
    let pid = std::process::id();
    let stage = root.join(format!("usr/lib/.zettel-update-{pid}"));
    let _ = fs::remove_dir_all(&stage);
    fs::create_dir_all(&stage).map_err(|e| format!("Staging-Ordner konnte nicht angelegt werden: {e}"))?;
    let result = (|| -> Result<(), String> {
        extract_package(bytes, &stage)?;
        swap_in(&stage, root)
    })();
    let _ = fs::remove_dir_all(&stage);
    result
}

fn run_pkexec(path: &Path, signature: &str) -> Result<(), String> {
    let exe = std::env::current_exe().map_err(|e| format!("Programmpfad konnte nicht ermittelt werden: {e}"))?;
    let status = Command::new("pkexec")
        .arg(&exe)
        .arg(HELPER_FLAG)
        .arg(path)
        .arg(signature)
        .status()
        .map_err(|e| format!("pkexec konnte nicht gestartet werden: {e}"))?;
    if status.success() {
        return Ok(());
    }
    if matches!(status.code(), Some(126) | Some(127)) {
        return Err("Update nicht bestätigt oder abgebrochen (System-Passwort erforderlich).".to_string());
    }
    Err(format!(
        "Update-Installation fehlgeschlagen (Exit-Code {}).",
        status.code().map(|c| c.to_string()).unwrap_or_else(|| "unbekannt".to_string())
    ))
}

/// Root helper: `zettel --apply-update <deb> <signature>` or `--check-update <deb> <signature>`.
/// Returns `Some(exit_code)` when the process was started as the helper, `None` for the normal app.
pub fn helper_exit_code() -> Option<i32> {
    let args: Vec<String> = std::env::args().collect();
    let mode = args.get(1).map(String::as_str)?;
    if mode != HELPER_FLAG && mode != CHECK_FLAG {
        return None;
    }
    let Some(path) = args.get(2) else {
        eprintln!("Aufruf: zettel {mode} <paket.deb> <signatur>");
        return Some(2);
    };
    let Some(signature) = args.get(3) else {
        eprintln!("Aufruf: zettel {mode} <paket.deb> <signatur>");
        return Some(2);
    };
    let bytes = match fs::read(path) {
        Ok(bytes) => bytes,
        Err(e) => {
            eprintln!("Update-Paket konnte nicht gelesen werden: {e}");
            return Some(1);
        }
    };
    let version = match verify_package(&bytes, signature) {
        Ok(version) => version,
        Err(e) => {
            eprintln!("Update abgelehnt: {e}");
            return Some(1);
        }
    };
    if mode == CHECK_FLAG {
        println!("Update v{version} ist gültig und neuer als v{}.", current_version());
        return Some(0);
    }
    match install_package(&bytes, Path::new("/")) {
        Ok(()) => {
            println!("Zettel v{version} wurde installiert.");
            Some(0)
        }
        Err(e) => {
            eprintln!("Update konnte nicht installiert werden: {e}");
            Some(1)
        }
    }
}

fn signature_from_raw(raw: &serde_json::Value) -> Result<String, String> {
    if let Some(platforms) = raw.get("platforms").and_then(|value| value.as_object()) {
        for target in ["linux-x86_64-deb", "linux-x86_64"] {
            if let Some(signature) = platforms
                .get(target)
                .and_then(|platform| platform.get("signature"))
                .and_then(|value| value.as_str())
            {
                return Ok(signature.to_string());
            }
        }
    }
    raw.get("signature")
        .and_then(|value| value.as_str())
        .map(str::to_string)
        .ok_or_else(|| "Update-Feed enthält keine Signatur für Linux.".to_string())
}

/// Downloads and verifies the update behind the updater resource; the caller installs the returned
/// file through `apply_update`, which asks for the system password with pkexec.
#[tauri::command]
pub async fn download_update(webview: Webview, rid: ResourceId) -> Result<PreparedUpdate, String> {
    let update = webview
        .resources_table()
        .get::<tauri_plugin_updater::Update>(rid)
        .map_err(|e| format!("Update konnte nicht geladen werden: {e}"))?
        .clone();
    let signature = signature_from_raw(&update.raw_json)?;
    let version = update.version.clone();
    let bytes = update
        .download(|_chunk_len, _total| {}, || {})
        .await
        .map_err(|e| format!("Update konnte nicht heruntergeladen werden: {e}"))?;
    let path = std::env::temp_dir().join(format!("Zettel_{}_amd64.deb", version.replace('/', "_")));
    fs::write(&path, &bytes).map_err(|e| format!("Update-Paket konnte nicht gespeichert werden: {e}"))?;
    #[cfg(unix)]
    {
        use std::os::unix::fs::PermissionsExt;
        let _ = fs::set_permissions(&path, fs::Permissions::from_mode(0o600));
    }
    Ok(PreparedUpdate {
        path: path.to_string_lossy().into_owned(),
        signature,
        version,
    })
}

/// Installs a downloaded package after verifying it with the app key, then asks pkexec to run the
/// root helper; the app relaunches afterwards.
#[tauri::command]
pub async fn apply_update(path: String, signature: String) -> Result<(), String> {
    tauri::async_runtime::spawn_blocking(move || {
        let bytes = fs::read(&path).map_err(|e| format!("Update-Paket konnte nicht gelesen werden: {e}"))?;
        verify_package(&bytes, &signature)?;
        let result = run_pkexec(Path::new(&path), &signature);
        let _ = fs::remove_file(&path);
        result
    })
    .await
    .map_err(|e| format!("Update-Installation konnte nicht ausgeführt werden: {e}"))?
}

/// Offline update: the user picks a signed package; its `.sig` file must sit next to it.
/// Linux swaps its `.deb` archive itself (also on Manjaro); Windows/macOS hand the verified bytes
/// to Tauri's native installer, which knows NSIS/MSI and the macOS app-bundle swap.
#[tauri::command]
pub async fn apply_local_update(app: AppHandle, path: String) -> Result<PreparedVersion, String> {
    tauri::async_runtime::spawn_blocking(move || {
        #[cfg(target_os = "linux")]
        {
            let _ = app;
            return apply_local_linux(path);
        }
        #[cfg(not(target_os = "linux"))]
        {
            apply_local_native(app, path)
        }
    })
    .await
    .map_err(|e| format!("Offline-Update konnte nicht ausgeführt werden: {e}"))?
}

#[cfg(target_os = "linux")]
fn apply_local_linux(path: String) -> Result<PreparedVersion, String> {
    let package_path = PathBuf::from(&path);
    if package_path.extension().and_then(|ext| ext.to_str()) != Some("deb") {
        return Err("Bitte eine Zettel-Debian-Datei (.deb) auswählen.".to_string());
    }
    let signature_path = PathBuf::from(format!("{path}.sig"));
    let signature = fs::read_to_string(&signature_path).map_err(|_| {
        format!(
            "Die Signaturdatei fehlt. Bitte {} zusammen mit dem Paket bereitstellen.",
            signature_path.file_name().unwrap_or_default().to_string_lossy()
        )
    })?;
    let signature = signature.trim().to_string();
    let bytes = fs::read(&package_path).map_err(|e| format!("Update-Paket konnte nicht gelesen werden: {e}"))?;
    let version = verify_package(&bytes, &signature)?;
    run_pkexec(&package_path, &signature)?;
    Ok(PreparedVersion {
        version: version.to_string(),
    })
}

#[cfg(not(target_os = "linux"))]
fn apply_local_native(app: AppHandle, path: String) -> Result<PreparedVersion, String> {
    let package_path = PathBuf::from(&path);
    let lower = path.to_lowercase();
    #[cfg(target_os = "windows")]
    if !lower.ends_with(".exe") && !lower.ends_with(".msi") {
        return Err("Bitte einen Zettel-Installer (.exe oder .msi) auswählen.".to_string());
    }
    #[cfg(target_os = "macos")]
    if !lower.ends_with(".app.tar.gz") {
        return Err("Bitte das Zettel-Update-Paket (.app.tar.gz) auswählen.".to_string());
    }

    let signature_path = PathBuf::from(format!("{path}.sig"));
    let signature = fs::read_to_string(&signature_path).map_err(|_| {
        format!(
            "Die Signaturdatei fehlt. Bitte {} zusammen mit dem Paket bereitstellen.",
            signature_path.file_name().unwrap_or_default().to_string_lossy()
        )
    })?;
    let signature = signature.trim().to_string();
    let bytes = fs::read(&package_path).map_err(|e| format!("Update-Paket konnte nicht gelesen werden: {e}"))?;
    let version = verify_package(&bytes, &signature)?;

    // Hand the verified bytes to the updater's own installer. The local manifest only supplies the
    // target keys and the signature; no network request is made for the dummy https URL.
    let entry = serde_json::json!({ "signature": signature, "url": "https://ncp.benibensn.de/offline-update" });
    let platforms = serde_json::json!({
        "windows-x86_64": entry,
        "windows-x86_64-nsis": entry,
        "windows-x86_64-msi": entry,
        "darwin-aarch64": entry,
        "darwin-x86_64": entry,
        "darwin-aarch64-app": entry,
        "darwin-x86_64-app": entry,
    });
    let raw = serde_json::json!({
        "version": version.to_string(),
        "notes": "",
        "platforms": platforms,
    });
    let updater = app
        .updater_builder()
        .build()
        .map_err(|e| format!("Update konnte nicht vorbereitet werden: {e}"))?;
    let update = updater
        .restore_update(raw)
        .map_err(|e| format!("Update konnte nicht vorbereitet werden: {e}"))?
        .ok_or_else(|| "Update wurde vom Installer nicht angenommen.".to_string())?;
    update
        .install(&bytes)
        .map_err(|e| format!("Update konnte nicht installiert werden: {e}"))?;
    Ok(PreparedVersion {
        version: version.to_string(),
    })
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::io::Write;

    fn ar_member(name: &str, data: &[u8]) -> Vec<u8> {
        let mut out = Vec::new();
        write!(out, "{:<16}{:<12}{:<6}{:<6}{:<8}{:<10}`\n", name, "0", "0", "0", "100644", data.len()).unwrap();
        out.extend_from_slice(data);
        if data.len() % 2 == 1 {
            out.push(b'\n');
        }
        out
    }

    fn tiny_deb(files: &[(&str, &[u8])]) -> Vec<u8> {
        let mut tar_bytes = Vec::new();
        {
            let mut tar = tar::Builder::new(&mut tar_bytes);
            for (path, data) in files {
                let mut header = tar::Header::new_gnu();
                header.set_size(data.len() as u64);
                header.set_mode(0o755);
                header.set_cksum();
                tar.append_data(&mut header, path, *data).unwrap();
            }
            tar.finish().unwrap();
        }
        let mut gz = flate2::write::GzEncoder::new(Vec::new(), flate2::Compression::default());
        gz.write_all(&tar_bytes).unwrap();
        let mut archive = b"!<arch>\n".to_vec();
        archive.extend(ar_member("debian-binary", b"2.0\n"));
        archive.extend(ar_member("data.tar.gz", &gz.finish().unwrap()));
        archive
    }

    #[test]
    fn finds_the_data_member_in_an_ar_archive() {
        let bytes = tiny_deb(&[("usr/bin/zettel", b"new"), ("usr/lib/Zettel/new.txt", b"res")]);
        let data = ar_entry(&bytes, "data.tar.gz").unwrap();
        assert!(data.starts_with(&[0x1f, 0x8b]));
    }

    #[test]
    fn rejects_unsafe_paths() {
        assert!(safe_entry_path(Path::new("../etc/passwd")).is_err());
        assert!(safe_entry_path(Path::new("/etc/passwd")).is_err());
        assert!(safe_entry_path(Path::new("usr/bin/zettel")).is_ok());
    }

    #[test]
    fn installs_into_a_root_without_touching_other_files() {
        let base = std::env::temp_dir().join(format!("zettel-update-test-{}", std::process::id()));
        let _ = fs::remove_dir_all(&base);
        fs::create_dir_all(base.join("usr/lib/Zettel")).unwrap();
        fs::write(base.join("usr/lib/Zettel/old.txt"), b"old").unwrap();
        fs::create_dir_all(base.join("usr/bin")).unwrap();
        fs::write(base.join("usr/bin/zettel"), b"old-bin").unwrap();
        let bytes = tiny_deb(&[
            ("usr/bin/zettel", b"new-bin"),
            ("usr/lib/Zettel/new.txt", b"new-res"),
            ("usr/lib/Zettel/cli/zettel-cli", b"cli"),
        ]);
        install_package(&bytes, &base).unwrap();
        assert_eq!(fs::read(base.join("usr/bin/zettel")).unwrap(), b"new-bin");
        assert_eq!(fs::read(base.join("usr/lib/Zettel/new.txt")).unwrap(), b"new-res");
        assert!(!base.join("usr/lib/Zettel/old.txt").exists());
        assert!(base.join("usr/bin/zettel-cli").exists());
        let _ = fs::remove_dir_all(&base);
    }
}