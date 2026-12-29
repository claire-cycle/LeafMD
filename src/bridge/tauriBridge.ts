import { convertFileSrc, invoke } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import { getCurrentWindow } from "@tauri-apps/api/window";
import { open, save, message } from "@tauri-apps/plugin-dialog";
import { openUrl } from "@tauri-apps/plugin-opener";
import { isWindowsAbsolutePath } from "../core/markdown";

export interface DocumentPayload {
  path: string;
  name: string;
  dir: string;
  content: string;
  eol: "crlf" | "lf";
  hasBom: boolean;
}

export interface FileTreeNode {
  name: string;
  path: string;
  isDir: boolean;
  isMarkdown: boolean;
  hasChildren: boolean;
}

export function isTauriRuntime(): boolean {
  return typeof window !== "undefined" && "__TAURI_INTERNALS__" in window;
}

export async function getStartupFiles(): Promise<string[]> {
  if (!isTauriRuntime()) return [];
  return invoke<string[]>("get_startup_files");
}

export async function readDocument(path: string): Promise<DocumentPayload> {
  return invoke<DocumentPayload>("read_document", { path });
}

export async function saveDocument(
  path: string,
  content: string,
  eol: "crlf" | "lf",
  hasBom: boolean
): Promise<void> {
  return invoke<void>("save_document", { path, content, eol, hasBom });
}

export async function exportHtmlFile(path: string, html: string): Promise<void> {
  return invoke<void>("export_html_file", { path, html });
}

export async function listFolder(path: string): Promise<FileTreeNode[]> {
  return invoke<FileTreeNode[]>("list_folder", { path });
}

export async function savePastedImage(
  docPath: string,
  bytes: Uint8Array,
  extension: string
): Promise<string> {
  return invoke<string>("save_pasted_image", {
    docPath,
    bytes: Array.from(bytes),
    extension,
  });
}

export async function readLocalImageDataUri(absPath: string): Promise<string | null> {
  if (!isTauriRuntime()) return null;
  try {
    return await invoke<string>("read_local_image_data_uri", { path: absPath });
  } catch {
    return null;
  }
}

function safeDecodePath(raw: string): string {
  const withoutQueryHash = raw.split(/[?#]/)[0] ?? raw;
  try {
    return decodeURIComponent(withoutQueryHash);
  } catch {
    return withoutQueryHash;
  }
}

export function resolveLocalImagePath(baseDir: string | null, rawSrc: string): string | null {
  const decoded = safeDecodePath(rawSrc.trim());
  if (!decoded) return null;

  if (isWindowsAbsolutePath(decoded)) {
    return decoded.replace(/\\/g, "/");
  }
  if (decoded.startsWith("/")) {
    return decoded;
  }
  if (!baseDir) return null;

  const normalizedBase = baseDir.replace(/\\/g, "/").replace(/\/+$/, "");
  const cleanRel = decoded.replace(/\\/g, "/");
  const baseParts = normalizedBase.split("/");
  const relParts = cleanRel.split("/");
  const stack = [...baseParts];
  for (const part of relParts) {
    if (!part || part === ".") continue;
    if (part === "..") {
      if (stack.length > 1) stack.pop();
    } else {
      stack.push(part);
    }
  }
  return stack.join("/");
}

export function resolveLocalImageSrc(baseDir: string | null, rawSrc: string): string {
  if (!isTauriRuntime()) return rawSrc;
  const absPath = resolveLocalImagePath(baseDir, rawSrc);
  if (!absPath) return rawSrc;
  return convertFileSrc(absPath);
}

export async function openMarkdownDialog(): Promise<string[] | null> {
  if (!isTauriRuntime()) return null;
  const selected = await open({
    multiple: true,
    title: "打开 Markdown 文件",
    filters: [{ name: "Markdown", extensions: ["md", "markdown", "mdown", "mkd", "txt"] }],
  });
  if (!selected) return null;
  return Array.isArray(selected) ? selected : [selected];
}

export async function openFolderDialog(): Promise<string | null> {
  if (!isTauriRuntime()) return null;
  const selected = await open({
    directory: true,
    multiple: false,
    title: "打开文件夹",
  });
  return typeof selected === "string" ? selected : null;
}

export async function saveMarkdownDialog(defaultName: string): Promise<string | null> {
  if (!isTauriRuntime()) return null;
  const target = await save({
    title: "保存 Markdown 文件",
    defaultPath: defaultName.endsWith(".md") ? defaultName : `${defaultName}.md`,
    filters: [{ name: "Markdown", extensions: ["md", "markdown"] }],
  });
  return target ?? null;
}

export async function saveHtmlDialog(defaultName: string): Promise<string | null> {
  if (!isTauriRuntime()) return null;
  const base = defaultName.replace(/\.(md|markdown|mdown|mkd)$/i, "");
  const target = await save({
    title: "导出独立 HTML",
    defaultPath: `${base}.html`,
    filters: [{ name: "HTML Document", extensions: ["html", "htm"] }],
  });
  return target ?? null;
}

export async function showNotice(
  title: string,
  text: string,
  kind: "info" | "warning" | "error" = "info"
): Promise<void> {
  if (!isTauriRuntime()) {
    window.alert(`${title}\n${text}`);
    return;
  }
  await message(text, { title, kind });
}

export async function openExternalUrl(url: string): Promise<void> {
  if (isTauriRuntime()) {
    try {
      await openUrl(url);
      return;
    } catch {
      // fallback
    }
  }
  window.open(url, "_blank", "noopener,noreferrer");
}

export async function setWindowTitle(title: string): Promise<void> {
  document.title = title;
  if (!isTauriRuntime()) return;
  try {
    await getCurrentWindow().setTitle(title);
  } catch {
    // ignore
  }
}

export async function setWindowTheme(theme: "light" | "dark"): Promise<void> {
  if (!isTauriRuntime()) return;
  try {
    await invoke<void>("set_native_window_theme", { theme });
  } catch {
    try {
      await getCurrentWindow().setTheme(theme);
    } catch {
      // ignore
    }
  }
}

export async function listenOpenFiles(handler: (paths: string[]) => void): Promise<() => void> {
  if (!isTauriRuntime()) return () => {};
  return listen<string[]>("leafmd://open-files", (event) => {
    if (Array.isArray(event.payload) && event.payload.length > 0) {
      handler(event.payload);
    }
  });
}

export interface FileDropHandlers {
  onEnter?: () => void;
  onLeave?: () => void;
  onDrop: (paths: string[]) => void;
}

export async function listenFileDrop(handlers: FileDropHandlers): Promise<() => void> {
  if (!isTauriRuntime()) return () => {};
  const win = getCurrentWindow();
  return win.onDragDropEvent((event) => {
    if (event.payload.type === "enter") {
      handlers.onEnter?.();
    } else if (event.payload.type === "leave") {
      handlers.onLeave?.();
    } else if (event.payload.type === "drop") {
      handlers.onLeave?.();
      const mdPaths = event.payload.paths.filter((p) =>
        /\.(md|markdown|mdown|mkd|txt)$/i.test(p)
      );
      if (mdPaths.length > 0) {
        handlers.onDrop(mdPaths);
      }
    }
  });
}

export async function listenCloseRequested(handler: () => Promise<boolean>): Promise<() => void> {
  if (!isTauriRuntime()) return () => {};
  const win = getCurrentWindow();
  return win.onCloseRequested(async (event) => {
    const allowClose = await handler();
    if (!allowClose) {
      event.preventDefault();
    }
  });
}
