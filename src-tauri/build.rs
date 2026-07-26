fn main() {
    println!("cargo:rerun-if-changed=icons/app-icon-macos.png");
    println!("cargo:rerun-if-changed=icons/icon.icns");
    tauri_build::build()
}
