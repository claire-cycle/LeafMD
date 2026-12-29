mod fs_ops;

use fs_ops::{
    extract_file_args, list_directory, read_markdown_file, resolve_relative_path,
    save_clipboard_image, write_markdown_file, write_text_file, DocumentPayload, FileTreeNode,
};
use std::path::Path;
use std::sync::Mutex;
use tauri::{Emitter, Manager, State};

struct StartupFiles(Mutex<Vec<String>>);

#[tauri::command]
fn get_startup_files(state: State<'_, StartupFiles>) -> Vec<String> {
    let mut guard = state.0.lock().unwrap();
    std::mem::take(&mut *guard)
}

#[tauri::command]
fn read_document(path: String) -> Result<DocumentPayload, String> {
    read_markdown_file(Path::new(&path))
}

#[tauri::command]
fn save_document(
    path: String,
    content: String,
    eol: String,
    has_bom: bool,
) -> Result<(), String> {
    write_markdown_file(Path::new(&path), &content, &eol, has_bom)
}

#[tauri::command]
fn export_html_file(path: String, html: String) -> Result<(), String> {
    write_text_file(Path::new(&path), &html)
}

#[tauri::command]
fn list_folder(path: String) -> Result<Vec<FileTreeNode>, String> {
    list_directory(Path::new(&path))
}

#[tauri::command]
fn save_pasted_image(
    doc_path: String,
    bytes: Vec<u8>,
    extension: String,
) -> Result<String, String> {
    save_clipboard_image(Path::new(&doc_path), &bytes, &extension)
}

#[tauri::command]
fn resolve_local_path(base_dir: String, rel_path: String) -> String {
    resolve_relative_path(Path::new(&base_dir), &rel_path)
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let initial_args: Vec<String> = std::env::args().collect();
    let initial_files = extract_file_args(&initial_args);

    tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_single_instance::init(|app, argv, _cwd| {
            let files = extract_file_args(&argv);
            if let Some(window) = app.get_webview_window("main") {
                let _ = window.unminimize();
                let _ = window.set_focus();
            }
            if !files.is_empty() {
                let _ = app.emit("leafmd://open-files", files);
            }
        }))
        .manage(StartupFiles(Mutex::new(initial_files)))
        .invoke_handler(tauri::generate_handler![
            get_startup_files,
            read_document,
            save_document,
            export_html_file,
            list_folder,
            save_pasted_image,
            resolve_local_path
        ])
        .run(tauri::generate_context!())
        .expect("error while running LeafMD");
}
