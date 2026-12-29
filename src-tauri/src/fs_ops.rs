use chrono::Local;
use serde::{Deserialize, Serialize};
use std::fs;
use std::io::Write;
use std::path::{Component, Path, PathBuf};
use std::time::{SystemTime, UNIX_EPOCH};

const UTF8_BOM: [u8; 3] = [0xEF, 0xBB, 0xBF];
const IGNORED_DIRS: &[&str] = &[".git", "node_modules", "target", ".hg", ".svn", ".DS_Store"];

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct DocumentPayload {
    pub path: String,
    pub name: String,
    pub dir: String,
    pub content: String,
    pub eol: String,
    pub has_bom: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct FileTreeNode {
    pub name: String,
    pub path: String,
    pub is_dir: bool,
    pub is_markdown: bool,
    pub has_children: bool,
}

pub fn is_markdown_extension(path: &Path) -> bool {
    path.extension()
        .and_then(|e| e.to_str())
        .map(|ext| matches!(ext.to_ascii_lowercase().as_str(), "md" | "markdown" | "mdown" | "mkd"))
        .unwrap_or(false)
}

pub fn read_markdown_file(path: &Path) -> Result<DocumentPayload, String> {
    let raw = fs::read(path).map_err(|e| format!("无法读取文件 {}: {}", path.display(), e))?;
    let (has_bom, slice) = if raw.starts_with(&UTF8_BOM) {
        (true, &raw[3..])
    } else {
        (false, raw.as_slice())
    };

    let text = match std::str::from_utf8(slice) {
        Ok(s) => s.to_owned(),
        Err(_) => String::from_utf8_lossy(slice).into_owned(),
    };

    let eol = if text.contains("\r\n") { "crlf" } else { "lf" }.to_string();
    let normalized = if eol == "crlf" {
        text.replace("\r\n", "\n")
    } else {
        text
    };

    let canonical = fs::canonicalize(path).unwrap_or_else(|_| path.to_path_buf());
    let clean_path = strip_windows_verbatim_prefix(&canonical);
    let name = clean_path
        .file_name()
        .and_then(|n| n.to_str())
        .unwrap_or("untitled.md")
        .to_string();
    let dir = clean_path
        .parent()
        .map(|p| p.to_string_lossy().into_owned())
        .unwrap_or_default();

    Ok(DocumentPayload {
        path: clean_path.to_string_lossy().into_owned(),
        name,
        dir,
        content: normalized,
        eol,
        has_bom,
    })
}

pub fn write_markdown_file(
    path: &Path,
    content: &str,
    eol: &str,
    has_bom: bool,
) -> Result<(), String> {
    let parent = path
        .parent()
        .ok_or_else(|| format!("无效的保存路径: {}", path.display()))?;
    if !parent.as_os_str().is_empty() && !parent.exists() {
        fs::create_dir_all(parent)
            .map_err(|e| format!("无法创建目录 {}: {}", parent.display(), e))?;
    }

    let formatted = if eol == "crlf" {
        content.replace("\r\n", "\n").replace('\n', "\r\n")
    } else {
        content.replace("\r\n", "\n")
    };

    let mut bytes = Vec::with_capacity(formatted.len() + if has_bom { 3 } else { 0 });
    if has_bom {
        bytes.extend_from_slice(&UTF8_BOM);
    }
    bytes.extend_from_slice(formatted.as_bytes());

    atomic_write_bytes(path, &bytes)
}

pub fn write_text_file(path: &Path, content: &str) -> Result<(), String> {
    atomic_write_bytes(path, content.as_bytes())
}

fn atomic_write_bytes(path: &Path, bytes: &[u8]) -> Result<(), String> {
    let parent = path.parent().unwrap_or_else(|| Path::new("."));
    let nonce = SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|d| d.as_nanos())
        .unwrap_or(0);
    let pid = std::process::id();
    let file_name = path
        .file_name()
        .and_then(|n| n.to_str())
        .unwrap_or("file");
    let tmp_path = parent.join(format!(".{}.leafmd-tmp-{}-{}", file_name, pid, nonce));

    let write_result = (|| -> std::io::Result<()> {
        let mut file = fs::File::create(&tmp_path)?;
        file.write_all(bytes)?;
        file.sync_all()?;
        Ok(())
    })();

    if let Err(e) = write_result {
        let _ = fs::remove_file(&tmp_path);
        return Err(format!("写入临时文件失败: {}", e));
    }

    if let Err(e) = fs::rename(&tmp_path, path) {
        let _ = fs::remove_file(&tmp_path);
        return Err(format!("保存文件失败 {}: {}", path.display(), e));
    }

    Ok(())
}

pub fn list_directory(dir: &Path) -> Result<Vec<FileTreeNode>, String> {
    let entries = fs::read_dir(dir)
        .map_err(|e| format!("无法读取目录 {}: {}", dir.display(), e))?;

    let mut nodes = Vec::new();

    for entry_res in entries {
        let Ok(entry) = entry_res else {
            continue;
        };
        let path = entry.path();
        let name = entry.file_name().to_string_lossy().into_owned();

        if IGNORED_DIRS.contains(&name.as_str()) {
            continue;
        }
        // Skip hidden dotfiles/dotfolders except .md files explicitly named with leading dot
        let is_dir = path.is_dir();
        if is_dir && name.starts_with('.') {
            continue;
        }

        let is_markdown = !is_dir && is_markdown_extension(&path);
        if !is_dir && !is_markdown {
            continue;
        }

        let has_children = if is_dir {
            directory_has_visible_entries(&path)
        } else {
            false
        };

        let clean_path = strip_windows_verbatim_prefix(&path);
        nodes.push(FileTreeNode {
            name,
            path: clean_path.to_string_lossy().into_owned(),
            is_dir,
            is_markdown,
            has_children,
        });
    }

    nodes.sort_by(|a, b| {
        b.is_dir
            .cmp(&a.is_dir)
            .then_with(|| a.name.to_ascii_lowercase().cmp(&b.name.to_ascii_lowercase()))
    });

    Ok(nodes)
}

fn directory_has_visible_entries(dir: &Path) -> bool {
    let Ok(entries) = fs::read_dir(dir) else {
        return false;
    };
    for entry in entries.flatten() {
        let name = entry.file_name().to_string_lossy().into_owned();
        if IGNORED_DIRS.contains(&name.as_str()) {
            continue;
        }
        let path = entry.path();
        if path.is_dir() && !name.starts_with('.') {
            return true;
        }
        if !path.is_dir() && is_markdown_extension(&path) {
            return true;
        }
    }
    false
}

pub fn save_clipboard_image(
    doc_path: &Path,
    image_bytes: &[u8],
    extension: &str,
) -> Result<String, String> {
    if image_bytes.is_empty() {
        return Err("剪贴板图片内容为空".to_string());
    }

    let doc_dir = doc_path
        .parent()
        .ok_or_else(|| "无法定位当前文档所在目录".to_string())?;
    let assets_dir = doc_dir.join("assets");
    fs::create_dir_all(&assets_dir)
        .map_err(|e| format!("无法创建 assets 目录: {}", e))?;

    let safe_ext = match extension.trim().trim_start_matches('.').to_ascii_lowercase().as_str() {
        "png" => "png",
        "jpg" | "jpeg" => "jpg",
        "webp" => "webp",
        "gif" => "gif",
        _ => "png",
    };

    let stamp = Local::now().format("%Y%m%d-%H%M%S").to_string();
    let mut candidate_name = format!("img-{}.{}", stamp, safe_ext);
    let mut candidate_path = assets_dir.join(&candidate_name);
    let mut counter = 1u32;

    while candidate_path.exists() {
        candidate_name = format!("img-{}-{}.{}", stamp, counter, safe_ext);
        candidate_path = assets_dir.join(&candidate_name);
        counter += 1;
    }

    atomic_write_bytes(&candidate_path, image_bytes)?;
    Ok(format!("assets/{}", candidate_name))
}

pub fn resolve_relative_path(base_dir: &Path, rel_path: &str) -> String {
    let joined = base_dir.join(rel_path);
    let normalized = normalize_path(&joined);
    strip_windows_verbatim_prefix(&normalized)
        .to_string_lossy()
        .into_owned()
}

pub fn extract_file_args(args: &[String]) -> Vec<String> {
    args.iter()
        .skip(1)
        .filter(|arg| !arg.starts_with('-') && !arg.trim().is_empty())
        .filter_map(|arg| {
            let path = PathBuf::from(arg);
            if path.is_file() {
                let canonical = fs::canonicalize(&path).unwrap_or(path);
                Some(
                    strip_windows_verbatim_prefix(&canonical)
                        .to_string_lossy()
                        .into_owned(),
                )
            } else {
                None
            }
        })
        .collect()
}

fn normalize_path(path: &Path) -> PathBuf {
    let mut out = PathBuf::new();
    for comp in path.components() {
        match comp {
            Component::CurDir => {}
            Component::ParentDir => {
                out.pop();
            }
            other => out.push(other.as_os_str()),
        }
    }
    out
}

pub fn strip_windows_verbatim_prefix(path: &Path) -> PathBuf {
    #[cfg(windows)]
    {
        let s = path.to_string_lossy();
        if let Some(stripped) = s.strip_prefix(r"\\?\") {
            return PathBuf::from(stripped);
        }
    }
    path.to_path_buf()
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::time::{SystemTime, UNIX_EPOCH};

    fn make_temp_dir(label: &str) -> PathBuf {
        let nanos = SystemTime::now()
            .duration_since(UNIX_EPOCH)
            .unwrap()
            .as_nanos();
        let dir = std::env::temp_dir().join(format!("leafmd-test-{}-{}", label, nanos));
        fs::create_dir_all(&dir).unwrap();
        dir
    }

    #[test]
    fn preserves_bom_and_crlf_on_roundtrip() {
        let dir = make_temp_dir("bom-crlf");
        let file = dir.join("note.md");
        let mut raw = vec![0xEF, 0xBB, 0xBF];
        raw.extend_from_slice(b"# Title\r\n\r\nHello\r\n");
        fs::write(&file, raw).unwrap();

        let doc = read_markdown_file(&file).unwrap();
        assert!(doc.has_bom);
        assert_eq!(doc.eol, "crlf");
        assert_eq!(doc.content, "# Title\n\nHello\n");

        write_markdown_file(&file, "# Updated\nWorld\n", &doc.eol, doc.has_bom).unwrap();
        let saved = fs::read(&file).unwrap();
        assert!(saved.starts_with(&UTF8_BOM));
        assert_eq!(&saved[3..], b"# Updated\r\nWorld\r\n");

        let _ = fs::remove_dir_all(&dir);
    }

    #[test]
    fn lists_only_directories_and_markdown_sorted() {
        let dir = make_temp_dir("tree");
        fs::create_dir_all(dir.join("docs")).unwrap();
        fs::create_dir_all(dir.join(".git")).unwrap();
        fs::create_dir_all(dir.join("node_modules")).unwrap();
        fs::write(dir.join("docs").join("guide.md"), "# guide").unwrap();
        fs::write(dir.join("README.md"), "# readme").unwrap();
        fs::write(dir.join("alpha.markdown"), "# alpha").unwrap();
        fs::write(dir.join("ignore.txt"), "plain").unwrap();

        let nodes = list_directory(&dir).unwrap();
        let names: Vec<&str> = nodes.iter().map(|n| n.name.as_str()).collect();
        assert_eq!(names, vec!["docs", "alpha.markdown", "README.md"]);
        assert!(nodes[0].is_dir);
        assert!(nodes[0].has_children);
        assert!(nodes[1].is_markdown);

        let _ = fs::remove_dir_all(&dir);
    }

    #[test]
    fn saves_clipboard_image_with_collision_avoidance() {
        let dir = make_temp_dir("paste");
        let doc = dir.join("article.md");
        fs::write(&doc, "# article").unwrap();

        let first = save_clipboard_image(&doc, &[137, 80, 78, 71], "PNG").unwrap();
        let second = save_clipboard_image(&doc, &[137, 80, 78, 71], "png").unwrap();

        assert!(first.starts_with("assets/img-"));
        assert!(first.ends_with(".png"));
        assert_ne!(first, second);
        assert!(dir.join(&first).exists());
        assert!(dir.join(&second).exists());

        let _ = fs::remove_dir_all(&dir);
    }

    #[test]
    fn resolves_relative_image_path() {
        let dir = make_temp_dir("rel");
        let sub = dir.join("notes");
        let resolved = resolve_relative_path(&sub, "../assets/cover.png");
        assert!(resolved.ends_with("assets\\cover.png") || resolved.ends_with("assets/cover.png"));
        let _ = fs::remove_dir_all(&dir);
    }
}
