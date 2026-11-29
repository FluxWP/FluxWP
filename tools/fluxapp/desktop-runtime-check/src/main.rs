include!("../../../../apps/desktop/src-tauri/fingerprint.rs");

fn main() {
    let root = std::path::PathBuf::from(env!("CARGO_MANIFEST_DIR")).join("../../../apps/desktop/src-tauri");
    let conf: serde_json::Value =
        serde_json::from_str(&std::fs::read_to_string(root.join("tauri.conf.json")).unwrap()).unwrap();
    println!("{}", desktop_runtime(&root, conf["app"]["security"]["csp"].as_str().unwrap_or("")));
}
