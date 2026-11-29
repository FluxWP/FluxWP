include!("fingerprint.rs");

fn main() {
    let root = std::path::PathBuf::from(std::env::var("CARGO_MANIFEST_DIR").unwrap());
    let conf: serde_json::Value =
        serde_json::from_str(&std::fs::read_to_string(root.join("tauri.conf.json")).unwrap_or_default())
            .unwrap_or_default();
    let csp = conf["app"]["security"]["csp"].as_str().unwrap_or("");
    let mut runtime = desktop_runtime(&root, csp);
    // The Mac App Store build runs a different web bundle (VITE_APP_STORE, no updater), so it has its own runtime.
    if std::env::var_os("CARGO_FEATURE_APP_STORE").is_some() {
        runtime.push_str("-mas");
    }

    // Brand OTA settings, written by tools/fluxapp/brand.mjs. Missing file or key: OTA is off.
    let ota: serde_json::Value = std::fs::read_to_string(root.join("ota.brand.json"))
        .ok()
        .and_then(|s| serde_json::from_str(&s).ok())
        .unwrap_or_default();
    let s = |k: &str| ota[k].as_str().unwrap_or("").to_string();
    let out = std::path::PathBuf::from(std::env::var("OUT_DIR").unwrap()).join("ota_config.rs");
    std::fs::write(
        &out,
        format!(
            "pub const RUNTIME: &str = {:?};\npub const OTA_URL: &str = {:?};\npub const OTA_BRAND: &str = {:?};\npub const OTA_CHANNEL: &str = {:?};\npub const OTA_KEY: &str = {:?};\n",
            runtime,
            s("url").trim_end_matches('/'),
            s("brand"),
            s("channel"),
            s("key"),
        ),
    )
    .unwrap();
    for p in ["ota.brand.json", "tauri.conf.json", "fingerprint.rs", "src", "capabilities", "permissions", "Cargo.lock"] {
        println!("cargo:rerun-if-changed={p}");
    }
    println!("cargo:rustc-env=FLUX_DESKTOP_RUNTIME={runtime}");

    tauri_build::build()
}
