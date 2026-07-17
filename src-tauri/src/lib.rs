use serde::{Deserialize, Serialize};
use std::{
    fs::{self, OpenOptions},
    io::Write,
    path::{Path, PathBuf},
};
use tauri::{AppHandle, Manager};

#[derive(Clone, Deserialize, Serialize)]
#[serde(rename_all = "camelCase")]
struct StoredEnvelope {
    value: String,
    updated_at: u64,
}

#[derive(Serialize)]
struct StoredRecordBundle {
    primary: Option<StoredEnvelope>,
    backup: Option<StoredEnvelope>,
}

fn validate_record_key(key: &str) -> Result<(), String> {
    match key {
        "profile" | "run" => Ok(()),
        _ => Err("unsupported persistence record key".to_string()),
    }
}

fn persistence_directory(app: &AppHandle) -> Result<PathBuf, String> {
    app.path()
        .app_data_dir()
        .map(|path| path.join("persistence"))
        .map_err(|error| format!("failed to resolve app data directory: {error}"))
}

fn record_paths_in(directory: &Path, key: &str) -> Result<(PathBuf, PathBuf, PathBuf), String> {
    validate_record_key(key)?;
    Ok((
        directory.join(format!("{key}.json")),
        directory.join(format!("{key}.backup.json")),
        directory.join(format!("{key}.tmp")),
    ))
}

fn read_envelope(path: &Path) -> Option<StoredEnvelope> {
    let bytes = fs::read(path).ok()?;
    serde_json::from_slice(&bytes).ok()
}

fn load_record_bundle(directory: &Path, key: &str) -> Result<StoredRecordBundle, String> {
    let (primary_path, backup_path, _) = record_paths_in(directory, key)?;
    Ok(StoredRecordBundle {
        primary: read_envelope(&primary_path),
        backup: read_envelope(&backup_path),
    })
}

#[tauri::command]
fn load_persistence_record(app: AppHandle, key: String) -> Result<StoredRecordBundle, String> {
    let directory = persistence_directory(&app)?;
    load_record_bundle(&directory, &key)
}

fn save_record(directory: &Path, key: &str, value: String, updated_at: u64) -> Result<(), String> {
    let (primary_path, backup_path, temporary_path) = record_paths_in(directory, key)?;
    fs::create_dir_all(directory)
        .map_err(|error| format!("failed to create persistence directory: {error}"))?;

    if primary_path.exists() {
        fs::copy(&primary_path, &backup_path)
            .map_err(|error| format!("failed to rotate persistence backup: {error}"))?;
    }

    let envelope = StoredEnvelope { value, updated_at };
    let encoded = serde_json::to_vec(&envelope)
        .map_err(|error| format!("failed to serialize persistence record: {error}"))?;
    let mut temporary_file = OpenOptions::new()
        .create(true)
        .truncate(true)
        .write(true)
        .open(&temporary_path)
        .map_err(|error| format!("failed to create temporary persistence record: {error}"))?;
    temporary_file
        .write_all(&encoded)
        .and_then(|_| temporary_file.sync_all())
        .map_err(|error| format!("failed to flush temporary persistence record: {error}"))?;

    if primary_path.exists() {
        fs::remove_file(&primary_path)
            .map_err(|error| format!("failed to replace persistence record: {error}"))?;
    }
    fs::rename(&temporary_path, &primary_path)
        .map_err(|error| format!("failed to commit persistence record: {error}"))?;
    Ok(())
}

#[tauri::command]
fn save_persistence_record(
    app: AppHandle,
    key: String,
    value: String,
    updated_at: u64,
) -> Result<(), String> {
    let directory = persistence_directory(&app)?;
    save_record(&directory, &key, value, updated_at)
}

fn remove_record(directory: &Path, key: &str) -> Result<(), String> {
    let (primary_path, backup_path, temporary_path) = record_paths_in(directory, key)?;
    for path in [primary_path, backup_path, temporary_path] {
        match fs::remove_file(path) {
            Ok(()) => {}
            Err(error) if error.kind() == std::io::ErrorKind::NotFound => {}
            Err(error) => return Err(format!("failed to remove persistence record: {error}")),
        }
    }
    Ok(())
}

#[tauri::command]
fn remove_persistence_record(app: AppHandle, key: String) -> Result<(), String> {
    let directory = persistence_directory(&app)?;
    remove_record(&directory, &key)
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_opener::init())
        .invoke_handler(tauri::generate_handler![
            load_persistence_record,
            save_persistence_record,
            remove_persistence_record
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}

#[cfg(test)]
mod tests {
    use super::{load_record_bundle, remove_record, save_record, validate_record_key};
    use std::{
        fs, process,
        time::{SystemTime, UNIX_EPOCH},
    };

    #[test]
    fn only_accepts_known_record_keys() {
        assert!(validate_record_key("profile").is_ok());
        assert!(validate_record_key("run").is_ok());
        assert!(validate_record_key("../profile").is_err());
        assert!(validate_record_key("settings").is_err());
    }

    #[test]
    fn rotates_backup_and_removes_all_record_files() {
        let nonce = SystemTime::now()
            .duration_since(UNIX_EPOCH)
            .expect("system clock should be after epoch")
            .as_nanos();
        let directory =
            std::env::temp_dir().join(format!("palcraft-persistence-{}-{nonce}", process::id()));

        save_record(&directory, "run", "first".to_string(), 10).expect("first save should succeed");
        save_record(&directory, "run", "second".to_string(), 20)
            .expect("second save should succeed");
        let bundle = load_record_bundle(&directory, "run").expect("record should load");
        let primary = bundle.primary.expect("primary record should exist");
        let backup = bundle.backup.expect("backup record should exist");
        assert_eq!(primary.value, "second");
        assert_eq!(primary.updated_at, 20);
        assert_eq!(backup.value, "first");
        assert_eq!(backup.updated_at, 10);

        remove_record(&directory, "run").expect("record removal should succeed");
        let removed = load_record_bundle(&directory, "run")
            .expect("removed record should still resolve its paths");
        assert!(removed.primary.is_none());
        assert!(removed.backup.is_none());
        fs::remove_dir_all(&directory).expect("test directory should be removable");
    }
}
