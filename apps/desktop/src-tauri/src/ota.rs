//! Panel bundle OTA (like Expo Updates): the Rust shell stays, the web bundle (dist) can come from the
//! update server. Same protocol and signing as the mobile app (FluxWP/updater `/v1/expo/<brand>/manifest`,
//! `expo-platform: macos|windows|linux`), verified with the brand's OTA certificate (RSA PKCS#1 v1.5 SHA-256).
//!
//! - The main window loads from the app's own `fluxapp://localhost` scheme (Windows: `http://fluxapp.localhost`),
//!   served from here: the active downloaded bundle, else the embedded one. The CSP is the one in
//!   tauri.conf.json (script-src 'self' is not relaxed). Tauri's own `tauri://` scheme is left untouched.
//! - Silent: a new bundle downloads in the background and is used from the next launch.
//! - A bundle that fails to start twice (no `ota_ready` from the page) is marked bad; the embedded one runs.
//! - Runtime = fingerprint of the Rust shell (fingerprint.rs); a new shell drops downloaded bundles.

use std::{
    collections::HashMap,
    fs,
    path::{Path, PathBuf},
    sync::{
        atomic::{AtomicBool, Ordering},
        Mutex, OnceLock,
    },
};

use base64::Engine;
use serde::{Deserialize, Serialize};
use tauri::{http, Emitter, Manager, Runtime, UriSchemeContext, UriSchemeResponder};

include!(concat!(env!("OUT_DIR"), "/ota_config.rs"));

/// Sent as the embedded update id: the server answers "no update" to a shell already on it.
const EMBEDDED_ID: &str = "00000000-0000-0000-0000-000000000000";
const MAX_FILES: usize = 4000;
const MAX_BYTES: u64 = 256 * 1024 * 1024;
const STATE: &str = "state.json";

#[derive(Default, Serialize, Deserialize)]
struct State {
    #[serde(default)]
    runtime: String,
    #[serde(default)]
    current: Option<String>,
    #[serde(default)]
    pending: Option<String>,
    /// The bundle that reached `ota_ready` at least once.
    #[serde(default)]
    confirmed: Option<String>,
    /// Launches of `current` without `ota_ready`.
    #[serde(default)]
    tries: u32,
    #[serde(default)]
    bad: Vec<String>,
    #[serde(default)]
    device: String,
    #[serde(default)]
    checked: u64,
    #[serde(default)]
    error: String,
}

struct Active {
    id: String,
    root: PathBuf,
    types: HashMap<String, String>,
}

struct Ota {
    dir: PathBuf,
    active: Option<Active>,
    state: Mutex<State>,
    busy: AtomicBool,
}

static OTA: OnceLock<Ota> = OnceLock::new();

pub const SCHEME: &str = "fluxapp";

/// Address of the panel on the app's scheme (wry maps custom schemes to http://<scheme>.localhost on Windows).
pub fn main_url() -> &'static str {
    if cfg!(windows) {
        "http://fluxapp.localhost/"
    } else {
        "fluxapp://localhost/"
    }
}

pub fn enabled() -> bool {
    !cfg!(debug_assertions) && !OTA_KEY.is_empty() && !OTA_URL.is_empty() && !OTA_BRAND.is_empty() && platform().is_some()
}

fn platform() -> Option<&'static str> {
    if cfg!(target_os = "macos") {
        Some("macos")
    } else if cfg!(target_os = "windows") {
        Some("windows")
    } else if cfg!(target_os = "linux") {
        Some("linux")
    } else {
        None
    }
}

fn get<R: Runtime>(app: &tauri::AppHandle<R>) -> &'static Ota {
    OTA.get_or_init(|| {
        let dir = app.path().app_data_dir().unwrap_or_else(|_| std::env::temp_dir().join("fluxapp")).join("ota");
        let _ = fs::create_dir_all(dir.join("bundles"));
        let mut state = read_state(&dir);
        let active = if enabled() { launch(&dir, &mut state) } else { None };
        if state.device.is_empty() {
            state.device = uuid::Uuid::new_v4().to_string();
        }
        write_state(&dir, &state);
        Ota { dir, active, state: Mutex::new(state), busy: AtomicBool::new(false) }
    })
}

fn read_state(dir: &Path) -> State {
    fs::read(dir.join(STATE)).ok().and_then(|b| serde_json::from_slice(&b).ok()).unwrap_or_default()
}

fn write_state(dir: &Path, s: &State) {
    let tmp = dir.join("state.json.tmp");
    if let Ok(b) = serde_json::to_vec_pretty(s) {
        if fs::write(&tmp, b).is_ok() {
            let _ = fs::rename(&tmp, dir.join(STATE));
        }
    }
}

fn bundle_dir(dir: &Path, id: &str) -> PathBuf {
    dir.join("bundles").join(id)
}

fn complete(dir: &Path, id: &str) -> bool {
    bundle_dir(dir, id).join(".complete").is_file()
}

/// Picks the bundle for this launch and tidies the folder.
fn launch(dir: &Path, s: &mut State) -> Option<Active> {
    if s.runtime != RUNTIME {
        // New shell: bundles made for the old one may not fit it.
        *s = State { runtime: RUNTIME.into(), device: std::mem::take(&mut s.device), ..Default::default() };
    }
    if let Some(p) = s.pending.take() {
        if complete(dir, &p) && !s.bad.contains(&p) {
            s.current = Some(p);
            s.tries = 0;
        }
    }
    if let Some(c) = s.current.clone() {
        let ok = complete(dir, &c) && !s.bad.contains(&c);
        if ok && s.confirmed.as_deref() != Some(c.as_str()) && s.tries >= 2 {
            // Two launches and the page never said it started: back to the embedded bundle.
            s.bad.push(c.clone());
            s.current = None;
        } else if !ok {
            s.current = None;
        } else if s.confirmed.as_deref() != Some(c.as_str()) {
            s.tries += 1;
        }
    }
    if s.bad.len() > 20 {
        s.bad.drain(..s.bad.len() - 20);
    }
    // Remove bundles that are neither running nor waiting.
    if let Ok(rd) = fs::read_dir(dir.join("bundles")) {
        for e in rd.flatten() {
            let name = e.file_name().to_string_lossy().to_string();
            if s.current.as_deref() != Some(name.as_str()) {
                let _ = fs::remove_dir_all(e.path());
            }
        }
    }
    let id = s.current.clone()?;
    let root = bundle_dir(dir, &id);
    let types: HashMap<String, String> =
        fs::read(root.join(".types.json")).ok().and_then(|b| serde_json::from_slice(&b).ok()).unwrap_or_default();
    Some(Active { id, root, types })
}

/* ---------------------------------------------------------------------- */
/* fluxapp:// scheme                                                       */
/* ---------------------------------------------------------------------- */

/// Scheme the main window loads the panel from (lib.rs registers it and opens the window on it).
pub fn protocol<R: Runtime>(ctx: UriSchemeContext<'_, R>, req: http::Request<Vec<u8>>, responder: UriSchemeResponder) {
    let app = ctx.app_handle().clone();
    tauri::async_runtime::spawn_blocking(move || {
        let res = respond(&app, &req).unwrap_or_else(|| {
            http::Response::builder().status(404).header("Content-Type", "text/plain").body(b"not found".to_vec()).unwrap()
        });
        responder.respond(res);
    });
}

fn origin(req: &http::Request<Vec<u8>>) -> String {
    let u = req.uri();
    match (u.scheme_str(), u.host()) {
        (Some(s), Some(h)) => format!("{s}://{h}"),
        _ => main_url().trim_end_matches('/').into(),
    }
}

fn respond<R: Runtime>(app: &tauri::AppHandle<R>, req: &http::Request<Vec<u8>>) -> Option<http::Response<Vec<u8>>> {
    let raw = req.uri().path();
    let path = percent_encoding::percent_decode_str(raw).decode_utf8_lossy().trim_start_matches('/').to_string();
    let path = if path.is_empty() || path.ends_with('/') { format!("{path}index.html") } else { path };
    let base = || http::Response::builder().header("Access-Control-Allow-Origin", origin(req));

    let ota = get(app);
    if let Some(a) = &ota.active {
        if let Some((key, file)) = resolve(a, &path) {
            let bytes = fs::read(&file).ok()?;
            let ty = a.types.get(&key).cloned().unwrap_or_else(|| mime(&key).into());
            let mut b = base().header("Content-Type", ty);
            if key.ends_with(".html") {
                if let Some(csp) = &app.config().app.security.csp {
                    b = b.header("Content-Security-Policy", csp.to_string());
                }
            }
            return b.body(bytes).ok();
        }
    }
    let asset = app.asset_resolver().get(path)?;
    let mut b = base().header("Content-Type", asset.mime_type.as_str());
    if let Some(csp) = &asset.csp_header {
        b = b.header("Content-Security-Policy", csp.as_str());
    }
    b.body(asset.bytes).ok()
}

/// Same lookup as Tauri's own assets: exact, `.html`, `/index.html`, then the app's index.html.
fn resolve(a: &Active, path: &str) -> Option<(String, PathBuf)> {
    let candidates = [path.to_string(), format!("{path}.html"), format!("{path}/index.html"), "index.html".into()];
    for c in candidates {
        if !safe_key(&c) {
            continue;
        }
        let f = a.root.join(&c);
        if f.is_file() {
            return Some((c, f));
        }
    }
    None
}

fn safe_key(k: &str) -> bool {
    !k.is_empty()
        && k.len() < 512
        && !k.starts_with('/')
        && !k.contains('\\')
        && !k.contains(':')
        && k.split('/').all(|p| !p.is_empty() && p != "." && p != ".." && !p.starts_with(".complete") && !p.starts_with(".types"))
}

fn mime(key: &str) -> &'static str {
    match key.rsplit('.').next().unwrap_or("") {
        "html" => "text/html",
        "js" | "mjs" => "text/javascript",
        "css" => "text/css",
        "json" | "map" => "application/json",
        "svg" => "image/svg+xml",
        "png" => "image/png",
        "jpg" | "jpeg" => "image/jpeg",
        "gif" => "image/gif",
        "webp" => "image/webp",
        "avif" => "image/avif",
        "ico" => "image/x-icon",
        "woff" => "font/woff",
        "woff2" => "font/woff2",
        "ttf" => "font/ttf",
        "otf" => "font/otf",
        "wasm" => "application/wasm",
        "mp3" => "audio/mpeg",
        "mp4" => "video/mp4",
        "txt" => "text/plain",
        _ => "application/octet-stream",
    }
}

/* ---------------------------------------------------------------------- */
/* Commands                                                                */
/* ---------------------------------------------------------------------- */

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Status {
    enabled: bool,
    runtime: &'static str,
    channel: &'static str,
    update: Option<String>,
    pending: Option<String>,
    device: String,
    checked: u64,
    error: String,
}

fn status_of(ota: &Ota) -> Status {
    let s = ota.state.lock().unwrap();
    Status {
        enabled: enabled(),
        runtime: RUNTIME,
        channel: channel(),
        update: ota.active.as_ref().map(|a| a.id.clone()),
        pending: s.pending.clone(),
        device: s.device.clone(),
        checked: s.checked,
        error: s.error.clone(),
    }
}

fn channel() -> &'static str {
    if OTA_CHANNEL.is_empty() {
        "production"
    } else {
        OTA_CHANNEL
    }
}

#[tauri::command]
pub fn ota_status(app: tauri::AppHandle) -> Status {
    status_of(get(&app))
}

/// The page started with this bundle: keep it (otherwise two failed launches fall back to embedded).
#[tauri::command]
pub fn ota_ready(app: tauri::AppHandle) {
    let ota = get(&app);
    let Some(a) = &ota.active else { return };
    let mut s = ota.state.lock().unwrap();
    if s.current.as_deref() == Some(a.id.as_str()) && s.confirmed.as_deref() != Some(a.id.as_str()) {
        s.confirmed = Some(a.id.clone());
        s.tries = 0;
        write_state(&ota.dir, &s);
    }
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct CheckArgs {
    #[serde(default)]
    accounts: Vec<String>,
    #[serde(default)]
    device_name: String,
}

/// Asks the update server and downloads a new bundle in the background. The page calls this at start,
/// hourly and when accounts change. Never applies anything to the running page.
#[tauri::command]
pub async fn ota_check(app: tauri::AppHandle, args: CheckArgs) -> Result<Status, String> {
    let ota = get(&app);
    if !enabled() {
        return Ok(status_of(ota));
    }
    if ota.busy.swap(true, Ordering::SeqCst) {
        return Ok(status_of(ota));
    }
    let res = check(&app, ota, &args).await;
    ota.busy.store(false, Ordering::SeqCst);
    {
        let mut s = ota.state.lock().unwrap();
        s.checked = now();
        s.error = res.as_ref().err().cloned().unwrap_or_default();
        write_state(&ota.dir, &s);
    }
    if let Ok(Some(id)) = &res {
        let _ = app.emit("ota://downloaded", id.clone());
    }
    res.map(|_| status_of(ota))
}

fn now() -> u64 {
    std::time::SystemTime::now().duration_since(std::time::UNIX_EPOCH).map(|d| d.as_secs()).unwrap_or(0)
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct Asset {
    hash: String,
    key: String,
    #[serde(default)]
    content_type: String,
    url: String,
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct Manifest {
    id: String,
    runtime_version: String,
    launch_asset: Asset,
    #[serde(default)]
    assets: Vec<Asset>,
}

fn clean_accounts(list: &[String]) -> String {
    list.iter()
        .map(|a| a.trim().to_lowercase())
        .filter(|a| !a.is_empty() && a.len() < 200 && a.chars().all(|c| c.is_ascii_alphanumeric() || ".:/_~-#".contains(c)))
        .take(10)
        .collect::<Vec<_>>()
        .join(",")
}

/// Returns the id of a newly downloaded bundle.
async fn check<R: Runtime>(app: &tauri::AppHandle<R>, ota: &Ota, args: &CheckArgs) -> Result<Option<String>, String> {
    use tauri_plugin_http::reqwest;
    let (device, current, pending) = {
        let s = ota.state.lock().unwrap();
        (s.device.clone(), s.current.clone(), s.pending.clone())
    };
    let running = ota.active.as_ref().map(|a| a.id.clone()).unwrap_or_else(|| EMBEDDED_ID.into());
    let name: String = args
        .device_name
        .chars()
        .filter(|c| c.is_alphanumeric() || " ._,()+-".contains(*c))
        .take(60)
        .collect();
    let client = reqwest::Client::builder()
        .timeout(std::time::Duration::from_secs(60))
        .user_agent(format!("FluxWP-Desktop/{} ({})", app.package_info().version, platform().unwrap_or("")))
        .build()
        .map_err(|e| e.to_string())?;
    let url = format!("{OTA_URL}/v1/expo/{OTA_BRAND}/manifest");
    let res = client
        .get(&url)
        .header("expo-protocol-version", "1")
        .header("expo-platform", platform().unwrap_or(""))
        .header("expo-runtime-version", RUNTIME)
        .header("expo-channel-name", channel())
        .header("expo-current-update-id", running.as_str())
        .header("expo-embedded-update-id", EMBEDDED_ID)
        .header("expo-expect-signature", "sig, keyid=\"main\", alg=\"rsa-v1_5-sha256\"")
        .header("accept", "multipart/mixed")
        .header("flux-device", device.as_str())
        .header("flux-device-name", name)
        .header("flux-accounts", clean_accounts(&args.accounts))
        .send()
        .await
        .map_err(|e| e.to_string())?;
    if res.status().as_u16() == 404 {
        return Ok(None);
    }
    if !res.status().is_success() {
        return Err(format!("HTTP {}", res.status().as_u16()));
    }
    let ctype = res.headers().get("content-type").and_then(|v| v.to_str().ok()).unwrap_or("").to_string();
    let body = res.bytes().await.map_err(|e| e.to_string())?;
    let parts = multipart(&ctype, &body).ok_or("bad multipart")?;

    if let Some(d) = parts.iter().find(|p| p.name == "directive") {
        verify(&d.body, &d.signature)?;
        let v: serde_json::Value = serde_json::from_slice(&d.body).map_err(|e| e.to_string())?;
        if v["type"] == "rollBackToEmbedded" {
            let mut s = ota.state.lock().unwrap();
            s.current = None;
            s.pending = None;
            write_state(&ota.dir, &s);
        }
        return Ok(None);
    }
    let Some(m) = parts.iter().find(|p| p.name == "manifest") else { return Ok(None) };
    verify(&m.body, &m.signature)?;
    let man: Manifest = serde_json::from_slice(&m.body).map_err(|e| format!("manifest: {e}"))?;
    let id = man.id.to_lowercase();
    if man.runtime_version != RUNTIME || uuid::Uuid::parse_str(&id).is_err() {
        return Err("manifest does not fit this app".into());
    }
    if Some(&id) == current.as_ref() || Some(&id) == pending.as_ref() || id == running {
        return Ok(None);
    }
    if ota.state.lock().unwrap().bad.contains(&id) {
        return Ok(None);
    }
    download(app, ota, &client, &id, &man).await?;
    let mut s = ota.state.lock().unwrap();
    // A rollback or another check may have raced us; the newest download wins.
    if let Some(old) = s.pending.replace(id.clone()) {
        if old != id {
            let _ = fs::remove_dir_all(bundle_dir(&ota.dir, &old));
        }
    }
    write_state(&ota.dir, &s);
    Ok(Some(id))
}

async fn download<R: Runtime>(
    app: &tauri::AppHandle<R>,
    ota: &Ota,
    client: &tauri_plugin_http::reqwest::Client,
    id: &str,
    man: &Manifest,
) -> Result<(), String> {
    let all: Vec<&Asset> = std::iter::once(&man.launch_asset).chain(man.assets.iter()).collect();
    if all.len() > MAX_FILES || man.launch_asset.key != "index.html" {
        return Err("manifest: unexpected layout".into());
    }
    let part = ota.dir.join("bundles").join(format!(".{id}.part"));
    let _ = fs::remove_dir_all(&part);
    fs::create_dir_all(&part).map_err(|e| e.to_string())?;
    let mut types: HashMap<String, String> = HashMap::new();
    let mut total: u64 = 0;
    for a in all {
        if !safe_key(&a.key) {
            return Err(format!("manifest: bad path {}", a.key));
        }
        let want = base64::engine::general_purpose::URL_SAFE_NO_PAD.decode(a.hash.trim_end_matches('=')).map_err(|_| "manifest: bad hash")?;
        let bytes = match local_copy(app, ota, &a.key, &want) {
            Some(b) => b,
            None => {
                if !a.url.starts_with(&format!("{OTA_URL}/v1/expo/")) {
                    return Err("manifest: asset is not on the update server".into());
                }
                let r = client.get(&a.url).send().await.map_err(|e| e.to_string())?;
                if !r.status().is_success() {
                    return Err(format!("{}: HTTP {}", a.key, r.status().as_u16()));
                }
                r.bytes().await.map_err(|e| e.to_string())?.to_vec()
            }
        };
        if sha256(&bytes) != want {
            let _ = fs::remove_dir_all(&part);
            return Err(format!("{}: hash mismatch", a.key));
        }
        total += bytes.len() as u64;
        if total > MAX_BYTES {
            let _ = fs::remove_dir_all(&part);
            return Err("bundle too large".into());
        }
        let f = part.join(&a.key);
        if let Some(p) = f.parent() {
            fs::create_dir_all(p).map_err(|e| e.to_string())?;
        }
        fs::write(&f, &bytes).map_err(|e| e.to_string())?;
        if !a.content_type.is_empty() && a.content_type.len() < 100 {
            types.insert(a.key.clone(), a.content_type.clone());
        }
    }
    fs::write(part.join(".types.json"), serde_json::to_vec(&types).unwrap_or_default()).map_err(|e| e.to_string())?;
    fs::write(part.join(".complete"), id).map_err(|e| e.to_string())?;
    let dest = bundle_dir(&ota.dir, id);
    let _ = fs::remove_dir_all(&dest);
    fs::rename(&part, &dest).map_err(|e| e.to_string())
}

/// Same file already on disk (running bundle) or embedded in the app: no download.
fn local_copy<R: Runtime>(app: &tauri::AppHandle<R>, ota: &Ota, key: &str, want: &[u8]) -> Option<Vec<u8>> {
    if let Some(a) = &ota.active {
        if let Ok(b) = fs::read(a.root.join(key)) {
            if sha256(&b) == want {
                return Some(b);
            }
        }
    }
    // Embedded HTML is rewritten for the CSP, so it never matches; everything else is byte for byte.
    if !key.ends_with(".html") {
        if let Some(asset) = app.asset_resolver().get(key.to_string()) {
            if sha256(&asset.bytes) == want {
                return Some(asset.bytes);
            }
        }
    }
    None
}

fn sha256(b: &[u8]) -> Vec<u8> {
    ring::digest::digest(&ring::digest::SHA256, b).as_ref().to_vec()
}

/// RFC 8941 `sig="…"` from the expo-signature header, checked against the brand's OTA certificate key.
fn verify(body: &[u8], header: &str) -> Result<(), String> {
    verify_with(OTA_KEY, body, header)
}

fn verify_with(key_b64: &str, body: &[u8], header: &str) -> Result<(), String> {
    let sig = header
        .split(',')
        .map(str::trim)
        .find_map(|p| p.strip_prefix("sig=\""))
        .and_then(|p| p.strip_suffix('"'))
        .ok_or("unsigned update")?;
    let sig = base64::engine::general_purpose::STANDARD.decode(sig).map_err(|_| "bad signature")?;
    let key = base64::engine::general_purpose::STANDARD.decode(key_b64).map_err(|_| "bad OTA key")?;
    ring::signature::UnparsedPublicKey::new(&ring::signature::RSA_PKCS1_2048_8192_SHA256, key)
        .verify(body, &sig)
        .map_err(|_| "signature does not match".to_string())
}

struct Part {
    name: String,
    signature: String,
    body: Vec<u8>,
}

/// Minimal multipart/mixed reader for the update server's answer (manifest/directive/extensions parts).
fn multipart(ctype: &str, body: &[u8]) -> Option<Vec<Part>> {
    let boundary = ctype
        .split(';')
        .map(str::trim)
        .find_map(|p| p.strip_prefix("boundary="))?
        .trim_matches('"')
        .to_string();
    let delim = format!("--{boundary}");
    let d = delim.as_bytes();
    let mut out = Vec::new();
    let mut idx: Vec<usize> = Vec::new();
    let mut i = 0;
    while i + d.len() <= body.len() {
        if &body[i..i + d.len()] == d {
            idx.push(i);
            i += d.len();
        } else {
            i += 1;
        }
    }
    for w in idx.windows(2) {
        let mut chunk = &body[w[0] + d.len()..w[1]];
        chunk = chunk.strip_prefix(b"\r\n").unwrap_or(chunk);
        chunk = chunk.strip_suffix(b"\r\n").unwrap_or(chunk);
        let sep = chunk.windows(4).position(|x| x == b"\r\n\r\n")?;
        let head = String::from_utf8_lossy(&chunk[..sep]).to_string();
        let mut name = String::new();
        let mut signature = String::new();
        for line in head.split("\r\n") {
            let Some((k, v)) = line.split_once(':') else { continue };
            let k = k.trim().to_ascii_lowercase();
            let v = v.trim();
            if k == "content-disposition" {
                if let Some(n) = v.split(';').map(str::trim).find_map(|p| p.strip_prefix("name=")) {
                    name = n.trim_matches('"').to_string();
                }
            } else if k == "expo-signature" {
                signature = v.to_string();
            }
        }
        out.push(Part { name, signature, body: chunk[sep + 4..].to_vec() });
    }
    Some(out)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn reads_multipart() {
        let body = b"--b1\r\nContent-Disposition: form-data; name=\"manifest\"\r\nContent-Type: application/json\r\nexpo-signature: sig=\"AA==\", keyid=\"main\"\r\n\r\n{\"a\":1}\r\n--b1\r\nContent-Disposition: form-data; name=\"extensions\"\r\n\r\n{}\r\n--b1--\r\n";
        let p = multipart("multipart/mixed; boundary=b1", body).unwrap();
        assert_eq!(p.len(), 2);
        assert_eq!(p[0].name, "manifest");
        assert_eq!(p[0].body, b"{\"a\":1}");
        assert_eq!(p[0].signature, "sig=\"AA==\", keyid=\"main\"");
    }

    #[test]
    fn verifies_signature() {
        // Signed with node:crypto the way tools/fluxapp/ota-publish.mjs signs (RSA PKCS#1 v1.5, SHA-256).
        let key = "MIIBCgKCAQEAuV4VrnpeBlaIcujbNGB6twx5UiDXyqXyLL7Pv/9bS2sz9vWq9/IJ9MsITC61boIpVTVvSRKjftAh4/8xEzpW+gyTAxxVM5oYJmCjkXHG0s3pElrdAVCxyoYSYLll2gknZbAs3VcCIaH0pyD3VAixiedoZd85wNvMRnWyhXokSpMVpuT2XK/IojDwOgkwVPrIKHKmrdBi8B/DLXvf9UqmRBcJJtMxMLDzrc3dLiSjpH6Dnh+d1xEnvHnC5fEE4WH2znVQIbYnsNrmSULZGp5gdsIhwBDhckicwTE22sGTxdaGBCdnPQfWVzm07bWt+o7x/os0OdJ3oFxZqg+7HfFp6wIDAQAB";
        let body = r#"{"id":"11111111-2222-4333-8444-555555555555","runtimeVersion":"x"}"#;
        let header = format!("sig=\"Ibllzad2NfqSx+4R/msMUa/IffLEFtIgc2Tor3YnXAwrgJv00iFLPyvtB5nG2xHuUq3dV7Z0C9PYT94aCmMFmAApJuCxQY3SxhQ0T6r48RKq9TJI0AcUYdVn7TLUKe8zP7PNCuTBExRm+Fb5ee0Uj7lw7DfIVBYTdvENlCj8Py6KSdMvpioDQFPKHVgb8YcHNNfVnY5qTdSfTDo4aF6ZVjm/dHTIU/OprTq3YIJjy10L6zY24z/+weOkFluU6rv881Ac4AE/UHvMpN6w8xzuLnUpHIbeGA5fTj8Rc3UQvZqTZF6A+zNn+n8+MfKnC+qM15msQ7c5f84MCP62YSQVHQ==\", keyid=\"main\"");
        assert!(verify_with(key, body.as_bytes(), &header).is_ok());
        assert!(verify_with(key, b"{}", &header).is_err(), "other body");
        assert!(verify_with(key, body.as_bytes(), "keyid=\"main\"").is_err(), "unsigned");
    }

    #[test]
    fn rejects_unsafe_paths() {
        assert!(safe_key("assets/index-1.js"));
        assert!(!safe_key("../x"));
        assert!(!safe_key("a/../../x"));
        assert!(!safe_key("/etc/passwd"));
        assert!(!safe_key("a\\b"));
        assert!(!safe_key(".complete"));
        assert!(!safe_key("C:/x"));
    }

    #[test]
    fn launch_falls_back_after_two_silent_starts() {
        let dir = std::env::temp_dir().join(format!("flx-ota-{}", uuid::Uuid::new_v4()));
        let id = "11111111-2222-4333-8444-555555555555".to_string();
        fs::create_dir_all(bundle_dir(&dir, &id)).unwrap();
        fs::write(bundle_dir(&dir, &id).join(".complete"), &id).unwrap();
        let mut s = State { runtime: RUNTIME.into(), pending: Some(id.clone()), ..Default::default() };
        assert_eq!(launch(&dir, &mut s).map(|a| a.id), Some(id.clone()), "pending becomes current");
        assert_eq!(launch(&dir, &mut s).map(|a| a.id), Some(id.clone()), "second try");
        assert!(launch(&dir, &mut s).is_none(), "third launch without ota_ready runs embedded");
        assert!(s.bad.contains(&id));
        let mut s = State { runtime: "other".into(), current: Some(id.clone()), device: "d".into(), ..Default::default() };
        assert!(launch(&dir, &mut s).is_none(), "a new shell drops old bundles");
        assert_eq!(s.device, "d");
        let _ = fs::remove_dir_all(&dir);
    }
}
