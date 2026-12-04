//! Fenêtre de jeu de La Taverne : affiche l'interface dans une vraie fenêtre Windows (WebView2,
//! fourni avec Windows 10 et 11) au lieu d'un onglet du navigateur. Lancée par LaTaverne.exe :
//!
//!   TaverneFenetre.exe --url <adresse> --titre <titre> --donnees <dossier>
//!                      [--exclure clé1,clé2] [--mj <mot de passe>] [--icone <fichier RGBA 64×64>]
//!                      [--cacher-console]
//!
//! Le stockage du navigateur (options, musique…) est gardé dans `<dossier>\stockage.json`, et non
//! par adresse comme dans un navigateur : il suit le joueur même quand le lien du MJ change.
//! Les clés de `--exclure` (la session, propre à chaque serveur) ne sont pas gardées.
//!
//! Code de sortie : 0 quand le joueur ferme la fenêtre, 2 si elle n'a pas pu s'ouvrir
//! (WebView2 absent…) : LaTaverne.exe ouvre alors le navigateur.

#![windows_subsystem = "windows"]

use std::{
    collections::BTreeMap,
    path::PathBuf,
    sync::{Arc, Mutex},
};

use tao::{
    dpi::LogicalSize,
    event::{Event, WindowEvent},
    event_loop::{ControlFlow, EventLoop},
    window::{Icon, WindowBuilder},
};
use wry::{http::Request, NewWindowResponse, WebContext, WebViewBuilder};

struct Options {
    url: String,
    titre: String,
    donnees: PathBuf,
    exclure: Vec<String>,
    mj: Option<String>,
    icone: Option<PathBuf>,
    cacher_console: bool,
}

fn options() -> Option<Options> {
    let mut o = Options {
        url: String::new(),
        titre: "La Taverne".into(),
        donnees: std::env::temp_dir().join("LaTaverne"),
        exclure: Vec::new(),
        mj: None,
        icone: None,
        cacher_console: false,
    };
    let mut args = std::env::args().skip(1);
    while let Some(a) = args.next() {
        match a.as_str() {
            "--url" => o.url = args.next()?,
            "--titre" => o.titre = args.next()?,
            "--donnees" => o.donnees = PathBuf::from(args.next()?),
            "--exclure" => o.exclure = args.next()?.split(',').map(str::to_string).filter(|s| !s.is_empty()).collect(),
            "--mj" => o.mj = Some(args.next()?),
            "--icone" => o.icone = Some(PathBuf::from(args.next()?)),
            "--cacher-console" => o.cacher_console = true,
            _ => {}
        }
    }
    let bas = o.url.to_ascii_lowercase();
    (bas.starts_with("http://") || bas.starts_with("https://")).then_some(o)
}

fn lire_stockage(f: &PathBuf) -> BTreeMap<String, String> {
    std::fs::read_to_string(f).ok().and_then(|s| serde_json::from_str(&s).ok()).unwrap_or_default()
}

/// Script exécuté avant ceux de la page : recopie le stockage gardé sur le disque (une fois par
/// ouverture de la fenêtre) et renvoie chaque modification au programme pour l'enregistrer.
fn script(stockage: &BTreeMap<String, String>, exclure: &[String], mj: Option<&str>) -> String {
    let seance = std::time::SystemTime::now()
        .duration_since(std::time::UNIX_EPOCH)
        .map(|d| d.as_millis())
        .unwrap_or(0)
        .to_string();
    format!(
        r#"(() => {{
  const EXCLURE = {exclure}, snap = {snap}, seance = {seance}, MARQUE = '__fenetre-seance';
  const garder = (k) => k !== MARQUE && !EXCLURE.includes(k);
  try {{
    if (localStorage.getItem(MARQUE) !== seance) {{
      for (const k of Object.keys(snap)) if (garder(k)) localStorage.setItem(k, snap[k]);
      localStorage.setItem(MARQUE, seance);
    }}
  }} catch (e) {{}}
  const set = Storage.prototype.setItem, rm = Storage.prototype.removeItem;
  const envoyer = (k, v) => {{ try {{ window.ipc.postMessage(JSON.stringify({{ k, v }})); }} catch (e) {{}} }};
  Storage.prototype.setItem = function (k, v) {{ set.call(this, k, v); if (this === window.localStorage && garder(String(k))) envoyer(String(k), String(v)); }};
  Storage.prototype.removeItem = function (k) {{ rm.call(this, k); if (this === window.localStorage && garder(String(k))) envoyer(String(k), null); }};
  window.__fenetreDeJeu = true;
  window.__motDePasseMJ = {mj};
}})();"#,
        exclure = serde_json::to_string(exclure).unwrap(),
        snap = serde_json::to_string(stockage).unwrap(),
        seance = serde_json::to_string(&seance).unwrap(),
        mj = serde_json::to_string(&mj).unwrap(),
    )
}

/// Cache la console noire de LaTaverne.exe (programme parent) : la fenêtre de jeu la remplace.
fn cacher_console_parente() {
    use windows_sys::Win32::System::Console::{AttachConsole, FreeConsole, GetConsoleWindow, ATTACH_PARENT_PROCESS};
    use windows_sys::Win32::UI::WindowsAndMessaging::{ShowWindow, SW_HIDE};
    unsafe {
        if AttachConsole(ATTACH_PARENT_PROCESS) != 0 {
            let hwnd = GetConsoleWindow();
            if !hwnd.is_null() {
                ShowWindow(hwnd, SW_HIDE);
            }
            FreeConsole();
        }
    }
}

fn main() {
    let Some(o) = options() else { std::process::exit(2) };
    if let Err(e) = ouvrir(o) {
        eprintln!("Fenêtre de jeu impossible : {e}");
        std::process::exit(2);
    }
}

fn ouvrir(o: Options) -> Result<(), String> {
    let _ = std::fs::create_dir_all(&o.donnees);
    let fichier = o.donnees.join("stockage.json");
    let stockage = Arc::new(Mutex::new(lire_stockage(&fichier)));

    let event_loop = EventLoop::new();
    let mut fen = WindowBuilder::new()
        .with_title(&o.titre)
        .with_inner_size(LogicalSize::new(1280.0, 800.0))
        .with_min_inner_size(LogicalSize::new(800.0, 540.0))
        .with_maximized(true);
    if let Some(rgba) = o.icone.as_ref().and_then(|f| std::fs::read(f).ok()) {
        if let Ok(icone) = Icon::from_rgba(rgba, 64, 64) {
            fen = fen.with_window_icon(Some(icone));
        }
    }
    let window = fen.build(&event_loop).map_err(|e| e.to_string())?;

    let mut contexte = WebContext::new(Some(o.donnees.join("WebView2")));
    let (s, exclure) = (stockage.clone(), o.exclure.clone());
    let webview = WebViewBuilder::new_with_web_context(&mut contexte)
        .with_url(&o.url)
        .with_initialization_script(script(&stockage.lock().unwrap(), &o.exclure, o.mj.as_deref()))
        .with_ipc_handler(move |req: Request<String>| {
            let Ok(m) = serde_json::from_str::<serde_json::Value>(req.body()) else { return };
            let Some(k) = m["k"].as_str().filter(|k| !exclure.iter().any(|x| x == k)) else { return };
            let mut st = s.lock().unwrap();
            match m["v"].as_str() {
                Some(v) => st.insert(k.to_string(), v.to_string()),
                None => st.remove(k),
            };
            let _ = std::fs::write(&fichier, serde_json::to_string_pretty(&*st).unwrap_or_default());
        })
        .with_new_window_req_handler(|lien, _| {
            // un lien externe s'ouvre dans le navigateur, pas dans une fenêtre de plus
            if lien.starts_with("https://") || lien.starts_with("http://") {
                use std::os::windows::process::CommandExt;
                let _ = std::process::Command::new("cmd")
                    .args(["/c", "start", ""])
                    .arg(&lien)
                    .creation_flags(0x0800_0000)
                    .spawn();
            }
            NewWindowResponse::Deny
        })
        .build(&window)
        .map_err(|e| e.to_string())?;

    if o.cacher_console {
        cacher_console_parente();
    }

    event_loop.run(move |event, _, control_flow| {
        *control_flow = ControlFlow::Wait;
        let _ = &webview;
        if let Event::WindowEvent { event: WindowEvent::CloseRequested, .. } = event {
            std::process::exit(0);
        }
    })
}
