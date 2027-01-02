//! One-click export of issued invoices as `.eml` (RFC-5322 draft with ZUGFeRD-PDF
//! attached) or `.pdf` into a user-authorized target folder or removable USB drive.
//!
//! Security model (mirrors `picked_files.rs` / `local_reads.rs`):
//! - The webview can never write to arbitrary filesystem paths.
//! - Target folders are only authorized by the OS folder picker (`choose_export_folder`),
//!   by selecting a drive actually returned by `list_removable_drives()` (`select_removable_drive`),
//!   or by loading the previously confirmed folder from `app_config_dir/export-folder.txt`.
//! - Existing files are never silently overwritten; collisions get `-2`, `-3`, … suffixes.

use std::fs;
use std::path::{Component, Path, PathBuf};
use std::sync::Mutex;
use std::time::{SystemTime, UNIX_EPOCH};

use base64::Engine;
use rand::Rng;
use serde::{Deserialize, Serialize};
use tauri::{AppHandle, State, WebviewWindow};
use tauri_plugin_dialog::DialogExt;
use tauri_plugin_opener::OpenerExt;
use zettel_core::files;

use crate::core_download;
use crate::local_reads::{allow_resolve, reaches_beyond};
use crate::mail;
use crate::paths::app_config_dir;
use crate::process::run_blocking;
use crate::tenants;

const EXPORT_FOLDER_FILE: &str = "export-folder.txt";
const USB_EXPORT_SUBDIR: &str = "Zettel-Export";
const DEFAULT_EXPORT_STEM: &str = "Rechnung";
const MAX_AUTHORIZED_FOLDERS: usize = 64;

const WINDOWS_DEVICE_NAMES: &[&str] = &[
    "con", "prn", "aux", "nul", "com1", "com2", "com3", "com4", "com5", "com6", "com7", "com8",
    "com9", "lpt1", "lpt2", "lpt3", "lpt4", "lpt5", "lpt6", "lpt7", "lpt8", "lpt9",
];

#[derive(Clone, Debug, PartialEq, Eq, Serialize)]
pub struct RemovableDrive {
    pub path: String,
    pub label: String,
}

#[derive(Clone, Copy, Debug, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "lowercase")]
pub enum ExportFormat {
    Pdf,
    Eml,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ExportMailInfo {
    pub from_name: String,
    pub from_email: String,
    pub to: String,
    pub subject: String,
    pub body: String,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ExportInvoiceRequest {
    pub target_dir: String,
    pub format: ExportFormat,
    pub attachment_path: String,
    pub filename_base: String,
    pub mail: Option<ExportMailInfo>,
}

/// Export folders explicitly authorized for this session (picked in the OS dialog,
/// derived from a detected removable drive, or loaded from `export-folder.txt`).
#[derive(Default)]
pub struct ExportFolders {
    folders: Mutex<Vec<PathBuf>>,
}

impl ExportFolders {
    fn entries(&self) -> std::sync::MutexGuard<'_, Vec<PathBuf>> {
        self.folders.lock().unwrap_or_else(|e| e.into_inner())
    }

    pub fn authorize(&self, folder: PathBuf) -> Result<(), String> {
        if !folder.is_absolute() || has_dot_components(&folder) {
            return Err("Ungültiger Export-Ordner.".to_string());
        }
        if !folder.is_dir() {
            return Err(format!("Export-Ordner existiert nicht: {}", folder.display()));
        }
        let mut entries = self.entries();
        if !entries.iter().any(|existing| existing == &folder) {
            entries.push(folder);
            let surplus = entries.len().saturating_sub(MAX_AUTHORIZED_FOLDERS);
            entries.drain(..surplus);
        }
        Ok(())
    }

    pub fn allows(&self, raw_dir: &str) -> Result<PathBuf, String> {
        let path = Path::new(raw_dir);
        if !path.is_absolute() || has_dot_components(path) {
            return Err("Ungültiger Zielordner für den Export.".to_string());
        }
        let entries = self.entries();
        let authorized = entries.iter().any(|allowed| {
            allowed == path
                || (!reaches_beyond(path)
                    && !reaches_beyond(allowed)
                    && files::resolved(allowed) == files::resolved(path))
        });
        if !authorized {
            return Err(
                "Dieser Zielordner wurde noch nicht für den Export freigegeben. Bitte Ordner auswählen."
                    .to_string(),
            );
        }
        if !path.is_dir() {
            return Err(
                "Der Export-Ordner ist nicht mehr verfügbar. Bitte erneut auswählen.".to_string(),
            );
        }
        Ok(path.to_path_buf())
    }

    pub fn allows_file(&self, raw_file: &str) -> Result<PathBuf, String> {
        let path = Path::new(raw_file);
        if !path.is_absolute() || has_dot_components(path) {
            return Err("Ungültiger Dateipfad.".to_string());
        }
        let parent = path
            .parent()
            .ok_or_else(|| "Ungültiger Dateipfad.".to_string())?;
        self.allows(&parent.to_string_lossy())?;
        if !path.is_file() {
            return Err(format!("Export-Datei nicht gefunden: {}", path.display()));
        }
        Ok(path.to_path_buf())
    }
}

fn has_dot_components(path: &Path) -> bool {
    path.components()
        .any(|c| matches!(c, Component::ParentDir | Component::CurDir))
}

fn save_remembered_folder(config_dir: &Path, folder: &Path) -> Result<(), String> {
    fs::create_dir_all(config_dir).map_err(|e| e.to_string())?;
    fs::write(
        config_dir.join(EXPORT_FOLDER_FILE),
        folder.to_string_lossy().as_bytes(),
    )
    .map_err(|e| e.to_string())
}

fn load_remembered_folder(config_dir: &Path) -> Option<PathBuf> {
    let raw = fs::read_to_string(config_dir.join(EXPORT_FOLDER_FILE)).ok()?;
    let trimmed = raw.trim();
    if trimmed.is_empty() {
        return None;
    }
    let path = PathBuf::from(trimmed);
    if !path.is_absolute() || has_dot_components(&path) || reaches_beyond(&path) || !path.is_dir()
    {
        return None;
    }
    Some(path)
}

#[tauri::command]
pub async fn list_removable_drives() -> Result<Vec<RemovableDrive>, String> {
    run_blocking(|| Ok(platform::list_removable_drives())).await
}

#[tauri::command]
pub async fn choose_export_folder(
    window: WebviewWindow,
    app: AppHandle,
    state: State<'_, ExportFolders>,
    default_path: Option<String>,
) -> Result<Option<String>, String> {
    let mut dialog = window
        .dialog()
        .file()
        .set_parent(&window)
        .set_title("Export-Ordner wählen");
    let start_dir = default_path
        .as_deref()
        .map(Path::new)
        .filter(|p| p.is_absolute() && !has_dot_components(p) && !reaches_beyond(p) && p.is_dir())
        .map(Path::to_path_buf)
        .or_else(zettel_core::paths::documents_dir);
    if let Some(dir) = start_dir {
        dialog = dialog.set_directory(dir);
    }
    let chosen = tauri::async_runtime::spawn_blocking(move || dialog.blocking_pick_folder())
        .await
        .map_err(|e| e.to_string())?;
    let Some(folder) = chosen else {
        return Ok(None);
    };
    let path = folder.into_path().map_err(|e| e.to_string())?;
    state.authorize(path.clone())?;
    if !reaches_beyond(&path) {
        if let Ok(config_dir) = app_config_dir(&app) {
            let _ = save_remembered_folder(&config_dir, &path);
        }
    }
    Ok(Some(path.to_string_lossy().into_owned()))
}

#[tauri::command]
pub async fn select_removable_drive(
    app: AppHandle,
    state: State<'_, ExportFolders>,
    drive_path: String,
) -> Result<String, String> {
    let matched = run_blocking(move || {
        platform::list_removable_drives()
            .into_iter()
            .find(|d| d.path == drive_path)
            .ok_or_else(|| "Das gewählte USB-Laufwerk ist nicht mehr verfügbar.".to_string())
    })
    .await?;
    let export_dir = PathBuf::from(&matched.path).join(USB_EXPORT_SUBDIR);
    fs::create_dir_all(&export_dir)
        .map_err(|e| format!("Export-Ordner auf dem Laufwerk konnte nicht angelegt werden: {e}"))?;
    state.authorize(export_dir.clone())?;
    if let Ok(config_dir) = app_config_dir(&app) {
        let _ = save_remembered_folder(&config_dir, &export_dir);
    }
    Ok(export_dir.to_string_lossy().into_owned())
}

#[tauri::command]
pub async fn get_export_folder(
    app: AppHandle,
    state: State<'_, ExportFolders>,
) -> Result<Option<String>, String> {
    let config_dir = app_config_dir(&app)?;
    let Some(folder) = load_remembered_folder(&config_dir) else {
        return Ok(None);
    };
    state.authorize(folder.clone())?;
    Ok(Some(folder.to_string_lossy().into_owned()))
}

#[tauri::command]
pub async fn export_invoice_file(
    app: AppHandle,
    state: State<'_, ExportFolders>,
    request: ExportInvoiceRequest,
) -> Result<String, String> {
    allow_resolve(&app, &[&request.attachment_path]).await?;
    let documents_root = tenants::documents_root_of_run(&app)?;
    let downloads = core_download::downloads_dir(&app).ok();
    let roots: Vec<&Path> = std::iter::once(documents_root.as_path())
        .chain(downloads.as_deref())
        .collect();
    let attachment = mail::validate_pdf_attachment(&request.attachment_path, &roots)?;
    let target_dir = state.allows(&request.target_dir)?;
    run_blocking(move || export_to_folder(&request, &attachment, &target_dir)).await
}

#[tauri::command]
pub async fn reveal_export_file(
    app: AppHandle,
    state: State<'_, ExportFolders>,
    path: String,
) -> Result<(), String> {
    let file = state.allows_file(&path)?;
    app.opener()
        .reveal_item_in_dir(&file)
        .map_err(|e| e.to_string())
}

fn sanitize_filename_base(raw: &str) -> String {
    let clean = files::sanitize_segment(raw);
    if clean.is_empty() {
        return DEFAULT_EXPORT_STEM.to_string();
    }
    if WINDOWS_DEVICE_NAMES.contains(&clean.to_ascii_lowercase().as_str()) {
        return format!("_{clean}");
    }
    clean
}

fn export_to_folder(
    request: &ExportInvoiceRequest,
    attachment: &Path,
    target_dir: &Path,
) -> Result<String, String> {
    let safe_base = sanitize_filename_base(&request.filename_base);
    match request.format {
        ExportFormat::Pdf => {
            let dest = files::first_free_path(target_dir, &safe_base, "pdf");
            fs::copy(attachment, &dest)
                .map_err(|e| format!("PDF konnte nicht exportiert werden: {e}"))?;
            Ok(dest.to_string_lossy().into_owned())
        }
        ExportFormat::Eml => {
            let mail_info = request
                .mail
                .as_ref()
                .ok_or_else(|| "E-Mail-Daten für den .eml-Export fehlen.".to_string())?;
            let pdf_bytes = fs::read(attachment)
                .map_err(|e| format!("PDF konnte nicht gelesen werden: {e}"))?;
            let pdf_name = format!("{safe_base}.pdf");
            let eml_bytes = build_eml(mail_info, &pdf_name, &pdf_bytes, unix_now_secs())?;
            let dest = files::first_free_path(target_dir, &safe_base, "eml");
            fs::write(&dest, eml_bytes)
                .map_err(|e| format!("E-Mail-Datei konnte nicht geschrieben werden: {e}"))?;
            Ok(dest.to_string_lossy().into_owned())
        }
    }
}

fn unix_now_secs() -> u64 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map_or(0, |d| d.as_secs())
}

fn reject_control_chars(value: &str, field: &str) -> Result<(), String> {
    if value.chars().any(char::is_control) {
        return Err(format!("Ungültige Steuerzeichen im Feld {field}."));
    }
    Ok(())
}

/// Encodes non-ASCII header text as UTF-8 Base64 RFC-2047 encoded-words (<= 75 chars each).
fn encode_rfc2047(text: &str) -> String {
    if text.is_empty() {
        return String::new();
    }
    if text.is_ascii() && !text.contains("=?") {
        return text.to_string();
    }
    // `=?UTF-8?B?` (10) + `?=` (2) = 12 chars; 45 raw bytes encode to 60 base64 chars -> 72 total.
    const MAX_RAW_BYTES: usize = 45;
    let mut words = Vec::new();
    let mut start = 0;
    while start < text.len() {
        let mut end = (start + MAX_RAW_BYTES).min(text.len());
        while end > start && !text.is_char_boundary(end) {
            end -= 1;
        }
        let encoded = base64::engine::general_purpose::STANDARD.encode(&text.as_bytes()[start..end]);
        words.push(format!("=?UTF-8?B?{encoded}?="));
        start = end;
    }
    words.join("\r\n ")
}

fn format_from_header(from_name: &str, from_email: &str) -> Option<String> {
    let email = from_email.trim();
    if email.is_empty() {
        return None;
    }
    let name = from_name.trim();
    if name.is_empty() {
        return Some(format!("<{email}>"));
    }
    if name.is_ascii() && !name.contains("=?") {
        let escaped = name.replace('\\', "\\\\").replace('"', "\\\"");
        Some(format!("\"{escaped}\" <{email}>"))
    } else {
        Some(format!("{} <{email}>", encode_rfc2047(name)))
    }
}

/// Formats a Unix timestamp (UTC) as an RFC-5322 `Date` header value.
fn format_rfc5322_date(unix_secs: u64) -> String {
    const WEEKDAYS: [&str; 7] = ["Thu", "Fri", "Sat", "Sun", "Mon", "Tue", "Wed"];
    const MONTHS: [&str; 12] = [
        "Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec",
    ];
    let days = (unix_secs / 86_400) as i64;
    let rem = unix_secs % 86_400;
    let hour = rem / 3_600;
    let min = (rem % 3_600) / 60;
    let sec = rem % 60;
    let wday = WEEKDAYS[(days.rem_euclid(7)) as usize];

    // Howard Hinnant's civil-from-days algorithm.
    let z = days + 719_468;
    let era = if z >= 0 { z } else { z - 146_096 } / 146_097;
    let doe = z - era * 146_097;
    let yoe = (doe - doe / 1_460 + doe / 36_524 - doe / 146_096) / 365;
    let y = yoe + era * 400;
    let doy = doe - (365 * yoe + yoe / 4 - yoe / 100);
    let mp = (5 * doy + 2) / 153;
    let day = doy - (153 * mp + 2) / 5 + 1;
    let month = mp + if mp < 10 { 3 } else { -9 };
    let year = y + if month <= 2 { 1 } else { 0 };
    let mon = MONTHS[(month - 1) as usize];

    format!("{wday}, {day:02} {mon} {year:04} {hour:02}:{min:02}:{sec:02} +0000")
}

fn random_boundary() -> String {
    let mut bytes = [0u8; 12];
    rand::rng().fill_bytes(&mut bytes);
    let hex: String = bytes.iter().map(|b| format!("{b:02x}")).collect();
    format!("----=_Zettel_{hex}")
}

fn build_eml(
    mail: &ExportMailInfo,
    pdf_name: &str,
    pdf_bytes: &[u8],
    unix_secs: u64,
) -> Result<Vec<u8>, String> {
    reject_control_chars(&mail.from_name, "Absendername")?;
    reject_control_chars(&mail.from_email, "Absender-E-Mail")?;
    reject_control_chars(&mail.to, "Empfänger")?;
    reject_control_chars(&mail.subject, "Betreff")?;
    reject_control_chars(pdf_name, "Dateiname")?;

    let boundary = random_boundary();
    let mut out = String::with_capacity(pdf_bytes.len() * 4 / 3 + 1024);

    if let Some(from) = format_from_header(&mail.from_name, &mail.from_email) {
        out.push_str("From: ");
        out.push_str(&from);
        out.push_str("\r\n");
    }
    let to = mail.to.trim();
    if !to.is_empty() {
        out.push_str("To: ");
        out.push_str(to);
        out.push_str("\r\n");
    }
    out.push_str("Subject: ");
    out.push_str(&encode_rfc2047(mail.subject.trim()));
    out.push_str("\r\n");
    out.push_str("Date: ");
    out.push_str(&format_rfc5322_date(unix_secs));
    out.push_str("\r\n");
    out.push_str("MIME-Version: 1.0\r\n");
    out.push_str("X-Unsent: 1\r\n");
    out.push_str("Content-Type: multipart/mixed; boundary=\"");
    out.push_str(&boundary);
    out.push_str("\"\r\n\r\n");

    // Text part
    out.push_str("--");
    out.push_str(&boundary);
    out.push_str("\r\n");
    out.push_str("Content-Type: text/plain; charset=\"utf-8\"\r\n");
    out.push_str("Content-Transfer-Encoding: 8bit\r\n\r\n");
    let body_crlf = mail.body.replace("\r\n", "\n").replace('\n', "\r\n");
    out.push_str(&body_crlf);
    if !body_crlf.ends_with("\r\n") {
        out.push_str("\r\n");
    }

    // PDF attachment part
    let encoded_name = if pdf_name.is_ascii() {
        pdf_name.replace('\\', "\\\\").replace('"', "\\\"")
    } else {
        encode_rfc2047(pdf_name)
    };
    out.push_str("--");
    out.push_str(&boundary);
    out.push_str("\r\n");
    out.push_str("Content-Type: application/pdf; name=\"");
    out.push_str(&encoded_name);
    out.push_str("\"\r\n");
    out.push_str("Content-Transfer-Encoding: base64\r\n");
    out.push_str("Content-Disposition: attachment; filename=\"");
    out.push_str(&encoded_name);
    out.push_str("\"\r\n\r\n");

    let encoded_pdf = base64::engine::general_purpose::STANDARD.encode(pdf_bytes);
    for chunk in encoded_pdf.as_bytes().chunks(76) {
        out.push_str(std::str::from_utf8(chunk).expect("base64 is valid ASCII"));
        out.push_str("\r\n");
    }

    out.push_str("--");
    out.push_str(&boundary);
    out.push_str("--\r\n");

    Ok(out.into_bytes())
}

#[cfg(any(target_os = "linux", test))]
fn unescape_proc_mounts(raw: &str) -> String {
    let bytes = raw.as_bytes();
    let mut out = Vec::with_capacity(bytes.len());
    let mut i = 0;
    while i < bytes.len() {
        if bytes[i] == b'\\' && i + 3 < bytes.len() {
            let oct = &bytes[i + 1..i + 4];
            if oct.iter().all(|b| (b'0'..=b'7').contains(b)) {
                let val = (oct[0] - b'0') * 64 + (oct[1] - b'0') * 8 + (oct[2] - b'0');
                out.push(val);
                i += 4;
                continue;
            }
        }
        out.push(bytes[i]);
        i += 1;
    }
    String::from_utf8_lossy(&out).into_owned()
}

#[cfg(any(target_os = "linux", test))]
fn parse_linux_mounts(mounts: &str, user: Option<&str>) -> Vec<RemovableDrive> {
    const IGNORED_FS: &[&str] = &[
        "autofs",
        "tmpfs",
        "devtmpfs",
        "proc",
        "sysfs",
        "overlay",
        "squashfs",
        "tracefs",
        "cgroup",
        "cgroup2",
        "fuse.portal",
    ];

    let mut drives = Vec::new();
    for line in mounts.lines() {
        let mut parts = line.split_whitespace();
        let Some(device) = parts.next() else {
            continue;
        };
        let Some(mount_raw) = parts.next() else {
            continue;
        };
        let Some(fstype) = parts.next() else {
            continue;
        };
        if IGNORED_FS.contains(&fstype) {
            continue;
        }
        let mount_point = unescape_proc_mounts(mount_raw);
        let is_media = is_linux_removable_mount(&mount_point, device, user);
        if !is_media {
            continue;
        }
        if drives.iter().any(|d: &RemovableDrive| d.path == mount_point) {
            continue;
        }
        let name = Path::new(&mount_point)
            .file_name()
            .and_then(|n| n.to_str())
            .filter(|n| !n.is_empty())
            .unwrap_or(&mount_point);
        drives.push(RemovableDrive {
            label: format!("{name} ({mount_point})"),
            path: mount_point,
        });
    }
    drives
}

#[cfg(any(target_os = "linux", test))]
fn is_linux_removable_mount(mount_point: &str, device: &str, user: Option<&str>) -> bool {
    if let Some(u) = user.filter(|u| !u.is_empty()) {
        let run_prefix = format!("/run/media/{u}/");
        let media_prefix = format!("/media/{u}/");
        if mount_point
            .strip_prefix(&run_prefix)
            .is_some_and(|rest| !rest.is_empty() && !rest.contains('/'))
            || mount_point
                .strip_prefix(&media_prefix)
                .is_some_and(|rest| !rest.is_empty() && !rest.contains('/'))
        {
            return true;
        }
    }
    if let Some(rest) = mount_point.strip_prefix("/media/") {
        if !rest.is_empty() && !rest.contains('/') && user != Some(rest) {
            return true;
        }
    }
    if let Some(rest) = mount_point.strip_prefix("/mnt/") {
        return !rest.is_empty() && !rest.contains('/');
    }
    mount_point == "/mnt" && device.starts_with("/dev/")
}

#[cfg(windows)]
mod platform {
    use super::RemovableDrive;
    use std::path::Path;

    const DRIVE_REMOVABLE: u32 = 2;

    #[link(name = "kernel32")]
    extern "system" {
        fn GetLogicalDrives() -> u32;
        fn GetDriveTypeW(lp_root_path_name: *const u16) -> u32;
        fn GetVolumeInformationW(
            lp_root_path_name: *const u16,
            lp_volume_name_buffer: *mut u16,
            n_volume_name_size: u32,
            lp_volume_serial_number: *mut u32,
            lp_maximum_component_length: *mut u32,
            lp_file_system_flags: *mut u32,
            lp_file_system_name_buffer: *mut u16,
            n_file_system_name_size: u32,
        ) -> i32;
    }

    pub fn list_removable_drives() -> Vec<RemovableDrive> {
        // SAFETY: `GetLogicalDrives` takes no pointers and returns a bitmask of drives A..Z.
        let mask = unsafe { GetLogicalDrives() };
        let mut drives = Vec::new();
        for idx in 0..26u8 {
            if mask & (1u32 << idx) == 0 {
                continue;
            }
            let byte = b'A' + idx;
            let letter = byte as char;
            let root = format!("{letter}:\\");
            let root_wide = [u16::from(byte), u16::from(b':'), u16::from(b'\\'), 0];
            // SAFETY: `root_wide` is a nul-terminated UTF-16 drive root string.
            let drive_type = unsafe { GetDriveTypeW(root_wide.as_ptr()) };
            if drive_type != DRIVE_REMOVABLE {
                continue;
            }
            if !Path::new(&root).is_dir() {
                continue;
            }
            let label = match read_volume_name(&root_wide) {
                Some(name) => format!("{root} ({name})"),
                None => format!("{root} (USB-Stick)"),
            };
            drives.push(RemovableDrive { path: root, label });
        }
        drives
    }

    fn read_volume_name(root_wide: &[u16; 4]) -> Option<String> {
        let mut buf = [0u16; 261];
        // SAFETY: `root_wide` is nul-terminated and `buf` holds 261 UTF-16 units.
        let ok = unsafe {
            GetVolumeInformationW(
                root_wide.as_ptr(),
                buf.as_mut_ptr(),
                261,
                std::ptr::null_mut(),
                std::ptr::null_mut(),
                std::ptr::null_mut(),
                std::ptr::null_mut(),
                0,
            )
        };
        if ok == 0 {
            return None;
        }
        let end = buf.iter().position(|&c| c == 0).unwrap_or(buf.len());
        let name = String::from_utf16_lossy(&buf[..end]).trim().to_string();
        if name.is_empty() {
            None
        } else {
            Some(name)
        }
    }
}

#[cfg(target_os = "linux")]
mod platform {
    use super::{parse_linux_mounts, RemovableDrive};
    use std::fs;

    pub fn list_removable_drives() -> Vec<RemovableDrive> {
        let Ok(mounts) = fs::read_to_string("/proc/mounts") else {
            return Vec::new();
        };
        let user = std::env::var("USER").ok();
        parse_linux_mounts(&mounts, user.as_deref())
    }
}

#[cfg(target_os = "macos")]
mod platform {
    use super::RemovableDrive;
    use std::fs;

    pub fn list_removable_drives() -> Vec<RemovableDrive> {
        let Ok(entries) = fs::read_dir("/Volumes") else {
            return Vec::new();
        };
        let mut drives = Vec::new();
        for entry in entries.flatten() {
            let path = entry.path();
            let Ok(meta) = fs::symlink_metadata(&path) else {
                continue;
            };
            if meta.file_type().is_symlink() || !meta.is_dir() {
                continue;
            }
            let Some(name) = path.file_name().and_then(|n| n.to_str()) else {
                continue;
            };
            let path_str = path.to_string_lossy().into_owned();
            drives.push(RemovableDrive {
                label: format!("{name} ({path_str})"),
                path: path_str,
            });
        }
        drives.sort_by(|a, b| a.label.cmp(&b.label));
        drives
    }
}

#[cfg(not(any(windows, target_os = "linux", target_os = "macos")))]
mod platform {
    use super::RemovableDrive;

    pub fn list_removable_drives() -> Vec<RemovableDrive> {
        Vec::new()
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::testutil::TempDir;

    fn sample_mail() -> ExportMailInfo {
        ExportMailInfo {
            from_name: "Muster Büro GmbH".to_string(),
            from_email: "info@muster.de".to_string(),
            to: "kunde@example.com".to_string(),
            subject: "Rechnung RE-2026-0001 für Müller & Söhne".to_string(),
            body: "Guten Tag,\nanbei erhalten Sie die Rechnung.\n\nViele Grüße".to_string(),
        }
    }

    #[test]
    fn builds_valid_rfc5322_eml_with_utf8_subject_and_base64_pdf_attachment() {
        let pdf_bytes = b"%PDF-1.4\nhello world\n%%EOF\n";
        let eml = build_eml(&sample_mail(), "RE-2026-0001.pdf", pdf_bytes, 1_767_268_800).unwrap();
        let text = String::from_utf8(eml).unwrap();

        assert!(text.contains("From: =?UTF-8?B?"));
        assert!(text.contains("<info@muster.de>\r\n"));
        assert!(text.contains("To: kunde@example.com\r\n"));
        assert!(text.contains("Subject: =?UTF-8?B?"));
        assert!(text.contains("Date: Thu, 01 Jan 2026 12:00:00 +0000\r\n"));
        assert!(text.contains("MIME-Version: 1.0\r\n"));
        assert!(text.contains("X-Unsent: 1\r\n"));
        assert!(text.contains("Content-Type: multipart/mixed; boundary=\"----=_Zettel_"));
        assert!(text.contains("Content-Type: text/plain; charset=\"utf-8\"\r\n"));
        assert!(text.contains("Guten Tag,\r\nanbei erhalten Sie die Rechnung.\r\n\r\nViele Grüße\r\n"));
        assert!(text.contains("Content-Type: application/pdf; name=\"RE-2026-0001.pdf\"\r\n"));
        assert!(text.contains("Content-Disposition: attachment; filename=\"RE-2026-0001.pdf\"\r\n"));

        let expected_b64 = base64::engine::general_purpose::STANDARD.encode(pdf_bytes);
        assert!(text.contains(&expected_b64));
    }

    #[test]
    fn rfc2047_splits_long_utf8_strings_cleanly_at_char_boundaries() {
        let long_subject = "Rechnung RE-2026-0001 für Übermaß-Beratungsleistungen äöüß€ und mehr Text";
        let encoded = encode_rfc2047(long_subject);
        let words: Vec<&str> = encoded.split("\r\n ").collect();
        assert!(words.len() >= 2);
        let mut decoded = Vec::new();
        for word in words {
            assert!(word.len() <= 75, "word too long: {}", word.len());
            let inner = word
                .strip_prefix("=?UTF-8?B?")
                .and_then(|s| s.strip_suffix("?="))
                .unwrap();
            decoded.extend(base64::engine::general_purpose::STANDARD.decode(inner).unwrap());
        }
        assert_eq!(String::from_utf8(decoded).unwrap(), long_subject);
    }

    #[test]
    fn rejects_header_injection_newlines_and_control_characters() {
        let mut bad_to = sample_mail();
        bad_to.to = "kunde@example.com\r\nBcc: evil@attacker.test".to_string();
        assert!(build_eml(&bad_to, "RE-1.pdf", b"%PDF", 0).is_err());

        let mut bad_subject = sample_mail();
        bad_subject.subject = "Rechnung\nX-Injected: yes".to_string();
        assert!(build_eml(&bad_subject, "RE-1.pdf", b"%PDF", 0).is_err());

        let mut bad_from = sample_mail();
        bad_from.from_email = "a@b.de\0".to_string();
        assert!(build_eml(&bad_from, "RE-1.pdf", b"%PDF", 0).is_err());

        let mut bad_name = sample_mail();
        bad_name.from_name = "Firma\rX: 1".to_string();
        assert!(build_eml(&bad_name, "RE-1.pdf", b"%PDF", 0).is_err());
    }

    #[test]
    fn omits_empty_from_and_to_headers_instead_of_emitting_invalid_syntax() {
        let mail = ExportMailInfo {
            from_name: "Muster".to_string(),
            from_email: "  ".to_string(),
            to: "".to_string(),
            subject: "Rechnung RE-1".to_string(),
            body: "Text".to_string(),
        };
        let eml = String::from_utf8(build_eml(&mail, "RE-1.pdf", b"%PDF", 0).unwrap()).unwrap();
        assert!(!eml.contains("\nFrom:"));
        assert!(!eml.starts_with("From:"));
        assert!(!eml.contains("\nTo:"));
        assert!(eml.contains("Subject: Rechnung RE-1\r\n"));
        assert!(eml.contains("Date: Thu, 01 Jan 1970 00:00:00 +0000\r\n"));
    }

    #[test]
    fn wraps_base64_attachment_at_76_characters() {
        let pdf_bytes = vec![b'A'; 200];
        let eml = String::from_utf8(build_eml(&sample_mail(), "RE-1.pdf", &pdf_bytes, 0).unwrap())
            .unwrap();
        let after_disp = eml
            .split("Content-Disposition: attachment; filename=\"RE-1.pdf\"\r\n\r\n")
            .nth(1)
            .unwrap();
        let b64_lines: Vec<&str> = after_disp
            .split("\r\n")
            .take_while(|line| !line.starts_with("--"))
            .collect();
        assert!(b64_lines.len() >= 3);
        assert!(b64_lines[..b64_lines.len() - 1].iter().all(|l| l.len() == 76));
    }

    #[test]
    fn export_to_folder_never_overwrites_existing_files_and_supports_pdf_and_eml() {
        let src_dir = TempDir::new("export-src");
        let target_dir = TempDir::new("export-dst");
        let pdf = src_dir.path().join("RE-2026-0001.pdf");
        fs::write(&pdf, b"%PDF-1.4\ncontent").unwrap();

        let eml_req = ExportInvoiceRequest {
            target_dir: target_dir.path().to_string_lossy().into_owned(),
            format: ExportFormat::Eml,
            attachment_path: pdf.to_string_lossy().into_owned(),
            filename_base: "RE-2026/0001".to_string(),
            mail: Some(sample_mail()),
        };
        let first_eml = export_to_folder(&eml_req, &pdf, target_dir.path()).unwrap();
        let second_eml = export_to_folder(&eml_req, &pdf, target_dir.path()).unwrap();
        assert!(first_eml.ends_with("RE-2026_0001.eml"));
        assert!(second_eml.ends_with("RE-2026_0001-2.eml"));
        assert!(Path::new(&first_eml).is_file());
        assert!(Path::new(&second_eml).is_file());

        let pdf_req = ExportInvoiceRequest {
            target_dir: target_dir.path().to_string_lossy().into_owned(),
            format: ExportFormat::Pdf,
            attachment_path: pdf.to_string_lossy().into_owned(),
            filename_base: "RE-2026/0001".to_string(),
            mail: None,
        };
        let first_pdf = export_to_folder(&pdf_req, &pdf, target_dir.path()).unwrap();
        let second_pdf = export_to_folder(&pdf_req, &pdf, target_dir.path()).unwrap();
        assert!(first_pdf.ends_with("RE-2026_0001.pdf"));
        assert!(second_pdf.ends_with("RE-2026_0001-2.pdf"));
        assert_eq!(fs::read(&first_pdf).unwrap(), b"%PDF-1.4\ncontent");
    }

    #[test]
    fn export_folders_rejects_unauthorized_dirs_and_traversal() {
        let allowed = TempDir::new("export-allowed");
        let other = TempDir::new("export-other");
        let state = ExportFolders::default();

        assert!(state.allows(&allowed.path().to_string_lossy()).is_err());

        state.authorize(allowed.path().to_path_buf()).unwrap();
        assert!(state.allows(&allowed.path().to_string_lossy()).is_ok());
        assert!(state.allows(&other.path().to_string_lossy()).is_err());

        let traversal = allowed
            .path()
            .join("..")
            .join(other.path().file_name().unwrap());
        assert!(state.allows(&traversal.to_string_lossy()).is_err());
        assert!(state.allows("relative/path").is_err());
    }

    #[test]
    fn remembered_export_folder_roundtrips_and_ignores_invalid_paths() {
        let config = TempDir::new("export-cfg");
        let target = TempDir::new("export-remembered");

        assert_eq!(load_remembered_folder(config.path()), None);
        save_remembered_folder(config.path(), target.path()).unwrap();
        assert_eq!(
            load_remembered_folder(config.path()),
            Some(target.path().to_path_buf())
        );

        fs::write(config.path().join(EXPORT_FOLDER_FILE), b"../escape").unwrap();
        assert_eq!(load_remembered_folder(config.path()), None);
    }

    #[test]
    fn parses_linux_proc_mounts_and_unescapes_spaces() {
        let mounts = "\
/dev/nvme0n1p2 / ext4 rw 0 0
tmpfs /run tmpfs rw 0 0
systemd-1 /run/media/bensn autofs rw 0 0
/dev/sdb1 /run/media/bensn/USB\\040Stick vfat rw 0 0
/dev/sdc1 /mnt/backup ext4 rw 0 0
/dev/sdd1 /mnt exfat rw 0 0
";
        let drives = parse_linux_mounts(mounts, Some("bensn"));
        assert_eq!(
            drives,
            vec![
                RemovableDrive {
                    path: "/run/media/bensn/USB Stick".to_string(),
                    label: "USB Stick (/run/media/bensn/USB Stick)".to_string(),
                },
                RemovableDrive {
                    path: "/mnt/backup".to_string(),
                    label: "backup (/mnt/backup)".to_string(),
                },
                RemovableDrive {
                    path: "/mnt".to_string(),
                    label: "mnt (/mnt)".to_string(),
                },
            ]
        );
    }
}
