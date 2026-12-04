// MinGW (ce PC) : la fenêtre (WebView2) a besoin de WebView2Loader.dll à côté de l'exe ;
// on la dépose dans target/<profil>/. Avec MSVC (GitHub Actions), elle est intégrée à l'exe.
use std::{env, fs, path::PathBuf};

fn main() {
    println!("cargo:rerun-if-changed=build.rs");
    println!("cargo:rerun-if-changed=assets/WebView2Loader.dll");
    if env::var("CARGO_CFG_TARGET_ENV").as_deref() == Ok("msvc") {
        return;
    }
    let out = PathBuf::from(env::var("OUT_DIR").unwrap());
    let dll = PathBuf::from(env::var("CARGO_MANIFEST_DIR").unwrap()).join("assets").join("WebView2Loader.dll");
    if let Some(profil) = out.ancestors().find(|p| p.file_name().is_some_and(|n| n == "build")).and_then(|p| p.parent()) {
        if let Err(e) = fs::copy(&dll, profil.join("WebView2Loader.dll")) {
            println!("cargo:warning=WebView2Loader.dll non copiée vers {}: {e}", profil.display());
        }
    }
}
