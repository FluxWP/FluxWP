// Desktop OTA runtime: fingerprint of the Rust shell. A panel bundle published for this runtime runs only
// on shells built from the same native code, capabilities and CSP. Used by build.rs (include!) and
// mirrored in tools/fluxapp/desktop-runtime.mjs: change both together (the test compares them).
//
// Inputs (relative to src-tauri, sorted, "\r\n" → "\n"): Cargo.toml without the package version line,
// Cargo.lock without the fluxapp version line, build.rs, fingerprint.rs, src/**, capabilities/**,
// permissions/**, plus tauri.conf.json app.security.csp. Brand outputs (icons, tauri.brand.conf.json,
// ota.brand.json) and the app version are left out: a version bump alone must not cut off OTA.

fn fp_files(root: &std::path::Path) -> Vec<String> {
    fn walk(root: &std::path::Path, rel: &str, out: &mut Vec<String>) {
        let Ok(rd) = std::fs::read_dir(root.join(rel)) else { return };
        for e in rd.flatten() {
            let name = e.file_name().to_string_lossy().to_string();
            if name.starts_with('.') {
                continue;
            }
            let child = format!("{rel}/{name}");
            match e.file_type() {
                Ok(t) if t.is_dir() => walk(root, &child, out),
                Ok(t) if t.is_file() => out.push(child),
                _ => {}
            }
        }
    }
    let mut out: Vec<String> = ["Cargo.toml", "Cargo.lock", "build.rs", "fingerprint.rs"]
        .iter()
        .filter(|f| root.join(f).is_file())
        .map(|f| f.to_string())
        .collect();
    for d in ["src", "capabilities", "permissions"] {
        walk(root, d, &mut out);
    }
    out.sort();
    out
}

fn fp_normalize(rel: &str, text: &str) -> String {
    let text = text.replace("\r\n", "\n");
    let lines: Vec<&str> = text.split('\n').collect();
    let mut keep: Vec<&str> = Vec::with_capacity(lines.len());
    let mut dropped = false;
    for (i, l) in lines.iter().enumerate() {
        let skip = !dropped
            && match rel {
                "Cargo.toml" => l.starts_with("version"),
                "Cargo.lock" => i > 0 && lines[i - 1] == "name = \"fluxapp\"" && l.starts_with("version"),
                _ => false,
            };
        if skip {
            dropped = true;
        } else {
            keep.push(l);
        }
    }
    keep.join("\n")
}

/// `desktop-<24 hex>`; `csp` is tauri.conf.json app.security.csp ("" when unset).
pub fn desktop_runtime(root: &std::path::Path, csp: &str) -> String {
    use sha2::{Digest, Sha256};
    let mut all = Sha256::new();
    for rel in fp_files(root) {
        let raw = std::fs::read(root.join(&rel)).unwrap_or_default();
        let text = fp_normalize(&rel, &String::from_utf8_lossy(&raw));
        let h = Sha256::digest(text.as_bytes());
        all.update(format!("{rel}\0{}\n", hex(&h)).as_bytes());
    }
    all.update(format!("csp\0{csp}\n").as_bytes());
    format!("desktop-{}", &hex(&all.finalize())[..24])
}

fn hex(b: &[u8]) -> String {
    b.iter().map(|x| format!("{x:02x}")).collect()
}
