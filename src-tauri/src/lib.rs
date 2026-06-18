use std::fs;
use std::path::{Path, PathBuf};
use tauri::{AppHandle, Emitter, Manager};
use tauri_plugin_shell::ShellExt;
use tauri_plugin_shell::process::CommandEvent;
use walkdir::WalkDir;

async fn extract_archive_helper(
    app: &AppHandle,
    original_archive_path: PathBuf,
    target_dir: String,
    password: Option<String>,
) -> Result<String, String> {
    let mut current_archive_path = original_archive_path.clone();
    let archive_name = original_archive_path.file_stem().unwrap_or_default().to_string_lossy().to_string();
    
    let mut all_tmp_dirs = Vec::new();
    let mut addon_root = None;
    let mut depth = 0;
    
    let mut current_tmp_dir = Path::new(&target_dir).join(format!(".tmp_{}", archive_name));

    loop {
        if depth > 10 {
            break;
        }

        fs::create_dir_all(&current_tmp_dir).map_err(|e| e.to_string())?;
        all_tmp_dirs.push(current_tmp_dir.clone());

        let _ = app.emit("status", format!("Extracting {}...", current_archive_path.file_name().unwrap_or_default().to_string_lossy()));

        let mut extraction_args = vec![
            "x".to_string(), 
            "-y".to_string(), 
            format!("-o{}", current_tmp_dir.display())
        ];

        if let Some(ref pw) = password {
            if !pw.is_empty() {
                extraction_args.push(format!("-p{}", pw));
            }
        }

        extraction_args.push(current_archive_path.to_string_lossy().to_string());

        let resource_dir = app.path().resource_dir().map_err(|e| format!("Failed to get resource dir: {}", e))?;
        let _7z_path = resource_dir.join("bin").join("7z.exe");

        let output = app.shell()
            .command(_7z_path.to_string_lossy().to_string())
            .args(extraction_args)
            .output()
            .await
            .map_err(|e| format!("Failed to start 7z: {}", e))?;

        if !output.status.success() {
            for dir in &all_tmp_dirs {
                let _ = fs::remove_dir_all(dir);
            }
            return Err(format!("Extraction failed: {}", String::from_utf8_lossy(&output.stderr)));
        }

        // Smart folder detection
        let mut found_manifest = false;
        let mut inner_archive = None;

        for entry in WalkDir::new(&current_tmp_dir).into_iter().filter_map(|e| e.ok()) {
            let file_name = entry.file_name().to_string_lossy().to_lowercase();
            if file_name == "manifest.json" || file_name == "layout.json" {
                if let Some(parent) = entry.path().parent() {
                    addon_root = Some(parent.to_path_buf());
                    found_manifest = true;
                    break;
                }
            } else if inner_archive.is_none() && (file_name.ends_with(".zip") || file_name.ends_with(".rar") || file_name.ends_with(".7z")) {
                inner_archive = Some(entry.path().to_path_buf());
            }
        }

        if found_manifest {
            break;
        } else if let Some(inner) = inner_archive {
            current_archive_path = inner.clone();
            depth += 1;
            let inner_name = inner.file_stem().unwrap_or_default().to_string_lossy().to_string();
            current_tmp_dir = Path::new(&target_dir).join(format!(".tmp_{}_lvl{}", inner_name, depth));
        } else {
            break;
        }
    }

    let final_dest = if let Some(root) = addon_root {
        let dest_name = if all_tmp_dirs.contains(&root) {
            archive_name.clone()
        } else {
            root.file_name().unwrap_or_default().to_string_lossy().to_string()
        };
        
        let dest = Path::new(&target_dir).join(&dest_name);
        if dest.exists() {
            let _ = fs::remove_dir_all(&dest);
        }
        
        fs::rename(&root, &dest).map_err(|e| e.to_string())?;
        dest
    } else {
        // Fallback to legacy loose-files behavior
        let mut entries = fs::read_dir(&current_tmp_dir).map_err(|e| e.to_string())?;
        let mut first_entry = None;
        let mut count = 0;
        while let Some(Ok(entry)) = entries.next() {
            if count == 0 {
                first_entry = Some(entry);
            }
            count += 1;
        }

        let is_single_dir = count == 1 && first_entry.as_ref()
            .and_then(|e| e.file_type().ok())
            .map(|ft| ft.is_dir())
            .unwrap_or(false);

        if is_single_dir {
            let root_folder = first_entry.unwrap().path();
            let dest_name = root_folder.file_name().unwrap_or_default().to_string_lossy().to_string();
            let dest = Path::new(&target_dir).join(if dest_name.is_empty() { "Extracted".to_string() } else { dest_name });
            if dest.exists() {
                let _ = fs::remove_dir_all(&dest);
            }
            fs::rename(root_folder, &dest).map_err(|e| e.to_string())?;
            dest
        } else {
            let dest = Path::new(&target_dir).join(&archive_name);
            if dest.exists() {
                let _ = fs::remove_dir_all(&dest);
            }
            fs::rename(&current_tmp_dir, &dest).map_err(|e| e.to_string())?;
            dest
        }
    };

    for dir in &all_tmp_dirs {
        if dir.exists() {
            let _ = fs::remove_dir_all(dir);
        }
    }

    let _ = app.emit("status", "Done!");
    Ok(final_dest.to_string_lossy().to_string())
}

fn cleanup_tmp_dirs(target_dir: &str) {
    if let Ok(entries) = fs::read_dir(target_dir) {
        for entry in entries.flatten() {
            if let Ok(file_type) = entry.file_type() {
                if file_type.is_dir() {
                    let name = entry.file_name().to_string_lossy().to_string();
                    if name.starts_with(".tmp_") {
                        let _ = fs::remove_dir_all(entry.path());
                    }
                }
            }
        }
    }
}

#[tauri::command]
async fn extract_local(
    app: AppHandle,
    file_path: String,
    password: Option<String>,
    target_dir: String,
    delete_archive: bool,
) -> Result<String, String> {
    let archive_path = PathBuf::from(&file_path);
    if !archive_path.exists() {
        return Err("File does not exist.".to_string());
    }
    
    cleanup_tmp_dirs(&target_dir);

    let result = extract_archive_helper(&app, archive_path.clone(), target_dir, password).await;

    if delete_archive {
        let _ = fs::remove_file(&archive_path);
    }

    result
}

#[tauri::command]
async fn download_and_extract(
    app: AppHandle,
    url: String,
    password: Option<String>,
    target_dir: String,
    delete_archive: bool,
) -> Result<String, String> {
    let shell = app.shell();
    
    cleanup_tmp_dirs(&target_dir);

    // 1. Download
    let _ = app.emit("status", "Starting download...");
    let mut args = vec!["--seed-time=0".to_string(), "-d".to_string(), target_dir.clone()];
    
    if !url.starts_with("magnet:") && !url.ends_with(".torrent") {
        args.push("-x".to_string());
        args.push("16".to_string());
        args.push("-s".to_string());
        args.push("16".to_string());
    }
    args.push(url.clone());

    let (mut rx, _child) = shell
        .sidecar("aria2c")
        .map_err(|e| format!("Failed to start aria2c: {}", e))?
        .args(args)
        .spawn()
        .map_err(|e| format!("Failed to spawn aria2c: {}", e))?;

    while let Some(event) = rx.recv().await {
        if let CommandEvent::Stdout(line) = event {
            let line_str = String::from_utf8_lossy(&line).into_owned();
            let _ = app.emit("download-progress", line_str.clone());
        }
    }
    
    let _ = app.emit("status", "Download complete. Finding archive...");
    
    let mut latest_archive: Option<(PathBuf, std::time::SystemTime)> = None;
    if let Ok(entries) = fs::read_dir(&target_dir) {
        for entry in entries.flatten() {
            let path = entry.path();
            if let Some(ext) = path.extension().and_then(|e| e.to_str()) {
                if ext == "zip" || ext == "7z" || ext == "rar" {
                    if let Ok(metadata) = entry.metadata() {
                        if let Ok(modified) = metadata.modified() {
                            if let Some((_, latest_mod)) = latest_archive {
                                if modified > latest_mod {
                                    latest_archive = Some((path, modified));
                                }
                            } else {
                                latest_archive = Some((path, modified));
                            }
                        }
                    }
                }
            }
        }
    }

    let archive_path = match latest_archive {
        Some((p, _)) => p,
        None => return Ok("Download finished, but no archive found to extract.".to_string()),
    };

    let result = extract_archive_helper(&app, archive_path.clone(), target_dir, password).await;
    
    if delete_archive {
        let _ = fs::remove_file(&archive_path);
    }
    
    result
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_store::Builder::new().build())
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_shell::init())
        .plugin(tauri_plugin_opener::init())
        .invoke_handler(tauri::generate_handler![download_and_extract, extract_local])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
