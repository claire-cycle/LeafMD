import "./styles/tokens.css";
import "./styles/app.css";
import "./styles/markdown.css";
import "./styles/print.css";

import { renderMarkdown, type TocItem } from "./core/markdown";
import { enhanceRenderedContent, getLoadedKatexCss } from "./core/lazyEnhancers";
import { buildStandaloneHtml } from "./core/exporter";
import { TabStore, type DocumentTab, type ViewMode } from "./state/tabStore";
import { SettingsStore } from "./state/settingsStore";
import { renderTabBar } from "./ui/tabBar";
import { renderToolbar } from "./ui/toolbar";
import { renderSidebar, updateActiveTocHighlight } from "./ui/sidebar";
import { renderWelcomeView } from "./ui/welcome";
import { ImageLightbox } from "./ui/lightbox";
import { showUnsavedConfirmModal } from "./ui/confirmModal";
import { attachScrollSync } from "./editor/scrollSync";
import type { MicaCodeEditor } from "./editor/codeEditor";
import {
  exportHtmlFile,
  getStartupFiles,
  isTauriRuntime,
  listFolder,
  listenCloseRequested,
  listenFileDrop,
  listenOpenFiles,
  openExternalUrl,
  openFolderDialog,
  openMarkdownDialog,
  readDocument,
  readLocalImageDataUri,
  resolveLocalImagePath,
  resolveLocalImageSrc,
  saveDocument,
  saveHtmlDialog,
  saveMarkdownDialog,
  savePastedImage,
  setWindowTheme,
  setWindowTitle,
  showNotice,
  type FileTreeNode,
} from "./bridge/tauriBridge";

const SAMPLE_MARKDOWN = `# 欢迎使用 MicaMD（云母 Markdown）

**MicaMD** 是一款主打**秒开阅读 + 无缝编辑**的超轻量跨平台 Markdown 工具。

> 双击 \`.md\` 文件默认以纯净阅读模式打开，按下 \`Ctrl+E\` 即可切入编辑，按下 \`Ctrl+\\\` 即可开启左右分屏实时预览。

## 核心快捷键

| 快捷键 | 功能说明 |
| --- | --- |
| \`Ctrl + E\` | 在「阅读」与「编辑」模式间切换 |
| \`Ctrl + \\\` | 开启 / 关闭「分屏实时预览」 |
| \`Ctrl + S\` | 保存当前文档（\`Ctrl+Shift+S\` 另存为） |
| \`Ctrl + O\` | 打开本地 Markdown 文件 |
| \`Alt + B\` | 展开 / 收起左侧目录大纲与文件夹 |
| \`Ctrl + Tab\` | 在已打开的标签页之间切换 |
| \`Ctrl + V\` | 编辑时直接粘贴截图并自动保存到 \`./assets/\` |

## 任务清单

- [x] GFM 表格、任务列表与代码一键复制
- [x] 仅在需要时动态加载语法高亮、KaTeX 与 Mermaid
- [x] 阅读模式下零编辑器开销，冷启动极快
- [ ] 点击右上角 **分屏** 或按 \`Ctrl+\\\` 立即试着改改这篇文档

## 数学公式（按需加载 KaTeX）

行内质能方程 $E = mc^2$ 与欧拉公式 $e^{i\\pi} + 1 = 0$，以及独立公式块：

$$
\\int_{-\\infty}^{\\infty} e^{-x^2}\\,dx = \\sqrt{\\pi}
$$

## 流程图（按需加载 Mermaid）

\`\`\`mermaid
flowchart LR
  A[双击 .md 文件] --> B[秒开纯阅读视图]
  B -->|按 Ctrl+E| C[按需加载 CodeMirror 6]
  B -->|"按 Ctrl+反斜杠"| D[分屏实时预览 + 滚动同步]
  C --> E[Ctrl+S 原子安全保存]
  D --> E
\`\`\`

## 代码高亮示例

\`\`\`typescript
export function greet(name: string): string {
  return \`Hello from \${name} — fast, calm, and lightweight.\`;
}
\`\`\`
`;

const tabStore = new TabStore();
const settingsStore = new SettingsStore();
const lightbox = new ImageLightbox();

// DOM references
const appRoot = document.getElementById("app")!;
appRoot.innerHTML = `
  <header class="topbar">
    <div id="tabbar-slot" class="tabbar-slot"></div>
    <div id="toolbar-slot" class="toolbar-slot"></div>
  </header>
  <div class="workspace">
    <aside id="sidebar" class="sidebar collapsed"></aside>
    <div id="sidebar-resizer" class="sidebar-resizer hidden" title="拖动调整侧边栏宽度"></div>
    <main class="main-stage">
      <div id="welcome-slot" class="welcome-slot"></div>
      <section id="editor-pane" class="editor-pane hidden"></section>
      <div id="split-resizer" class="split-resizer hidden" title="拖动调整分屏比例"></div>
      <section id="preview-pane" class="preview-pane hidden">
        <article id="markdown-body" class="markdown-body"></article>
      </section>
    </main>
  </div>
  <footer class="statusbar">
    <div class="statusbar-left">
      <span id="status-path" class="statusbar-path">MicaMD</span>
    </div>
    <div class="statusbar-right">
      <span id="status-stats"></span>
      <span id="status-mode"></span>
    </div>
  </footer>
  <div id="toast-container" class="toast-container"></div>
  <div id="drop-overlay" class="drop-overlay hidden">
    <div class="drop-overlay-pill">松开鼠标以在 MicaMD 中打开 Markdown 文件</div>
  </div>
`;

const tabbarSlot = document.getElementById("tabbar-slot")!;
const toolbarSlot = document.getElementById("toolbar-slot")!;
const sidebarEl = document.getElementById("sidebar")!;
const sidebarResizer = document.getElementById("sidebar-resizer")!;
const welcomeSlot = document.getElementById("welcome-slot")!;
const editorPane = document.getElementById("editor-pane")!;
const splitResizer = document.getElementById("split-resizer")!;
const previewPane = document.getElementById("preview-pane")!;
const markdownBody = document.getElementById("markdown-body")!;
const statusPathEl = document.getElementById("status-path")!;
const statusStatsEl = document.getElementById("status-stats")!;
const statusModeEl = document.getElementById("status-mode")!;
const toastContainer = document.getElementById("toast-container")!;
const dropOverlay = document.getElementById("drop-overlay")!;

// Runtime state
let currentToc: TocItem[] = [];
let activeHeadingId: string | null = null;
let folderRootNodes: FileTreeNode[] = [];
const expandedDirs = new Map<string, FileTreeNode[]>();

let codeEditor: MicaCodeEditor | null = null;
let editorLoadingPromise: Promise<MicaCodeEditor> | null = null;
let detachScrollSync: (() => void) | null = null;
let currentDisplayedTabId: string | null = null;
let lastRenderedTabId: string | null = null;
let lastRenderedContent: string | null = null;
let lastRenderedTheme: "light" | "dark" | null = null;
let lastRenderedDir: string | null = null;
let renderVersion = 0;
let previewDebounceTimer: number | null = null;
let tocClickLockUntil = 0;
let isClosingWindow = false;

function showToast(text: string, isError = false): void {
  const item = document.createElement("div");
  item.className = `toast-item${isError ? " error" : ""}`;
  item.textContent = text;
  toastContainer.appendChild(item);
  window.setTimeout(() => item.remove(), 2600);
}

function applyTheme(): void {
  const resolved = settingsStore.getResolvedTheme();
  document.documentElement.setAttribute("data-theme", resolved);
  document.documentElement.style.setProperty("--sidebar-width", `${settingsStore.get().sidebarWidth}px`);
  void setWindowTheme(resolved);
  codeEditor?.setTheme(resolved);
}

async function ensureEditorMounted(tab: DocumentTab): Promise<MicaCodeEditor> {
  if (codeEditor) return codeEditor;
  if (editorLoadingPromise) return editorLoadingPromise;

  editorLoadingPromise = import("./editor/codeEditor").then(({ MicaCodeEditor }) => {
    const editor = new MicaCodeEditor(
      editorPane,
      tab.id,
      tab.content,
      settingsStore.getResolvedTheme(),
      {
        onChange: (nextVal) => {
          const active = tabStore.getActiveTab();
          if (!active) return;
          tabStore.updateContent(active.id, nextVal);
          schedulePreviewUpdate();
        },
        onPasteImage: async (blob, ext) => {
          const active = tabStore.getActiveTab();
          if (!active) return null;
          if (!active.path) {
            await showNotice(
              "请先保存文档",
              "新建文档尚未保存到本地磁盘，无法确定 assets 图片目录。请先按 Ctrl+S 保存文档后再粘贴图片。",
              "info"
            );
            return null;
          }
          if (!isTauriRuntime()) {
            showToast("浏览器预览模式不支持本地图片落盘", true);
            return null;
          }
          try {
            const buf = new Uint8Array(await blob.arrayBuffer());
            const relPath = await savePastedImage(active.path, buf, ext);
            showToast(`已保存图片至 ${relPath}`);
            return relPath;
          } catch (err) {
            showToast(`保存图片失败: ${String(err)}`, true);
            return null;
          }
        },
        onSaveShortcut: () => {
          void handleSaveActive();
        },
      }
    );
    codeEditor = editor;
    detachScrollSync?.();
    detachScrollSync = attachScrollSync(
      editor.getScrollElement(),
      previewPane,
      () => tabStore.getActiveTab()?.mode === "split"
    );
    return editor;
  });

  return editorLoadingPromise;
}

function schedulePreviewUpdate(): void {
  if (previewDebounceTimer !== null) {
    window.clearTimeout(previewDebounceTimer);
  }
  previewDebounceTimer = window.setTimeout(() => {
    previewDebounceTimer = null;
    const active = tabStore.getActiveTab();
    if (!active) return;
    if (active.mode === "edit") {
      // Keep TOC up to date even in pure Edit mode without rendering preview DOM
      const parsed = renderMarkdown(active.content);
      currentToc = parsed.toc;
      if (settingsStore.get().sidebarOpen && settingsStore.get().sidebarPanel === "toc") {
        renderSidebarUI();
      }
      return;
    }
    void renderActivePreview(false);
  }, 160);
}

async function renderActivePreview(force: boolean): Promise<void> {
  const active = tabStore.getActiveTab();
  if (!active || active.mode === "edit") return;

  const theme = settingsStore.getResolvedTheme();
  if (
    !force &&
    lastRenderedTabId === active.id &&
    lastRenderedContent === active.content &&
    lastRenderedTheme === theme &&
    lastRenderedDir === active.dir
  ) {
    return;
  }

  const isSameTab = lastRenderedTabId === active.id;
  const savedScrollTop = isSameTab ? previewPane.scrollTop : active.scrollTop;

  lastRenderedTabId = active.id;
  lastRenderedContent = active.content;
  lastRenderedTheme = theme;
  lastRenderedDir = active.dir;

  const version = ++renderVersion;
  const result = renderMarkdown(active.content, {
    resolveImageSrc: (rawSrc) => resolveLocalImageSrc(active.dir, rawSrc),
  });

  const prevTocKey = currentToc.map((t) => `${t.id}:${t.text}:${t.level}`).join("|");
  const nextTocKey = result.toc.map((t) => `${t.id}:${t.text}:${t.level}`).join("|");
  currentToc = result.toc;
  if (!activeHeadingId || !result.toc.some((t) => t.id === activeHeadingId)) {
    activeHeadingId = result.toc[0]?.id ?? null;
  }

  markdownBody.innerHTML = result.html;

  // Restore scroll position cleanly
  previewPane.scrollTop = savedScrollTop;

  // Bind broken image fallbacks gracefully
  const images = markdownBody.querySelectorAll<HTMLImageElement>("img");
  for (const img of images) {
    img.addEventListener("error", () => {
      const original = img.getAttribute("data-original-src") ?? img.src;
      const badge = document.createElement("span");
      badge.className = "mica-broken-img";
      badge.textContent = `图片加载失败: ${original}`;
      img.replaceWith(badge);
    });
  }

  // Only re-render sidebar if TOC structure changed or tab switched
  if (!isSameTab || prevTocKey !== nextTocKey) {
    renderSidebarUI();
  }

  await enhanceRenderedContent(
    markdownBody,
    {
      hasCodeBlocks: result.hasCodeBlocks,
      hasMath: result.hasMath,
      hasMermaid: result.hasMermaid,
    },
    theme,
    () => version !== renderVersion
  );
}

function updateStatusBar(tab: DocumentTab | null): void {
  if (!tab) {
    statusPathEl.textContent = "MicaMD · 薄如云母";
    statusStatsEl.textContent = "";
    statusModeEl.textContent = "";
    void setWindowTitle("MicaMD");
    return;
  }

  statusPathEl.textContent = tab.path ?? `${tab.name}（未保存）`;
  const chars = tab.content.replace(/\s+/g, "").length;
  const lines = tab.content ? tab.content.split("\n").length : 0;
  statusStatsEl.textContent = `${chars} 字 · ${lines} 行 · ${tab.eol.toUpperCase()}`;

  const modeLabels: Record<ViewMode, string> = {
    read: "阅读模式",
    split: "分屏预览",
    edit: "编辑模式",
  };
  statusModeEl.textContent = modeLabels[tab.mode];
  void setWindowTitle(`${tab.isDirty ? "● " : ""}${tab.name} — MicaMD`);
}

function renderSidebarUI(): void {
  const settings = settingsStore.get();
  const active = tabStore.getActiveTab();
  sidebarResizer.classList.toggle("hidden", !settings.sidebarOpen);

  renderSidebar(
    sidebarEl,
    {
      open: settings.sidebarOpen,
      panel: settings.sidebarPanel,
      toc: currentToc,
      activeHeadingId,
      folderPath: settings.lastFolder,
      rootNodes: folderRootNodes,
      expandedDirs,
      activeFilePath: active?.path ?? null,
    },
    {
      onSwitchPanel: (panel) => {
        settingsStore.setSidebarPanel(panel);
      },
      onJumpToHeading: (item) => {
        const currentTab = tabStore.getActiveTab();
        if (!currentTab) return;

        activeHeadingId = item.id;
        tocClickLockUntil = performance.now() + 700;
        updateActiveTocHighlight(sidebarEl, activeHeadingId);

        if (currentTab.mode === "edit") {
          codeEditor?.scrollToLine(item.line);
          return;
        }
        const target = markdownBody.querySelector<HTMLElement>(`[id="${CSS.escape(item.id)}"]`);
        if (target) {
          target.scrollIntoView({ behavior: "smooth", block: "start" });
        }
      },
      onOpenFolder: () => {
        void handleOpenFolder();
      },
      onRefreshFolder: () => {
        const folder = settingsStore.get().lastFolder;
        if (folder) void loadRootFolder(folder);
      },
      onToggleDir: (dirPath) => {
        void handleToggleFolderNode(dirPath);
      },
      onOpenFile: (filePath) => {
        void openFileByPath(filePath);
      },
    }
  );
}

function renderChrome(active: DocumentTab | null): void {
  const tabs = tabStore.getTabs();
  const settings = settingsStore.get();

  renderTabBar(tabbarSlot, tabs, active?.id ?? null, {
    onSelect: (id) => tabStore.setActiveTab(id),
    onClose: (id) => {
      void handleCloseTab(id);
    },
    onNewTab: () => tabStore.createUntitled(),
  });

  renderToolbar(
    toolbarSlot,
    {
      hasActiveTab: active !== null,
      mode: active?.mode ?? "read",
      isDirty: active?.isDirty ?? false,
      sidebarOpen: settings.sidebarOpen,
      resolvedTheme: settingsStore.getResolvedTheme(),
    },
    {
      onToggleSidebar: () => settingsStore.toggleSidebar(),
      onOpenFile: () => {
        void handleOpenFileDialog();
      },
      onOpenFolder: () => {
        void handleOpenFolder();
      },
      onSave: () => {
        void handleSaveActive();
      },
      onSaveAs: () => {
        void handleSaveAsActive();
      },
      onSetMode: (mode) => {
        if (active) tabStore.setMode(active.id, mode);
      },
      onExportHtml: () => {
        void handleExportHtml();
      },
      onExportPdf: () => {
        void handleExportPdf();
      },
      onToggleTheme: () => settingsStore.cycleTheme(),
    }
  );

  updateStatusBar(active);
}

function renderAll(): void {
  const active = tabStore.getActiveTab();
  const settings = settingsStore.get();

  // Save outgoing tab's preview scroll position before switching
  if (currentDisplayedTabId && currentDisplayedTabId !== active?.id) {
    tabStore.setScrollTop(currentDisplayedTabId, previewPane.scrollTop);
  }
  currentDisplayedTabId = active?.id ?? null;

  renderChrome(active);

  if (!active) {
    currentToc = [];
    activeHeadingId = null;
    lastRenderedTabId = null;
    lastRenderedContent = null;
    lastRenderedDir = null;
    welcomeSlot.classList.remove("hidden");
    editorPane.classList.add("hidden");
    splitResizer.classList.add("hidden");
    previewPane.classList.add("hidden");

    renderWelcomeView(welcomeSlot, settings.recentFiles, {
      onOpenFile: () => void handleOpenFileDialog(),
      onOpenFolder: () => void handleOpenFolder(),
      onNewFile: () => tabStore.createUntitled(),
      onOpenRecent: (p) => void openFileByPath(p),
      onRemoveRecent: (p) => settingsStore.removeRecentFile(p),
      onOpenSample: () => openSampleDoc(),
    });
    renderSidebarUI();
    return;
  }

  welcomeSlot.classList.add("hidden");

  const showEditor = active.mode === "edit" || active.mode === "split";
  const showPreview = active.mode === "read" || active.mode === "split";

  editorPane.classList.toggle("hidden", !showEditor);
  previewPane.classList.toggle("hidden", !showPreview);
  splitResizer.classList.toggle("hidden", active.mode !== "split");

  if (!showEditor) {
    editorPane.style.flex = "";
    previewPane.style.flex = "";
  }

  if (showEditor) {
    const targetTabId = active.id;
    const targetContent = active.content;
    const targetMode = active.mode;
    void ensureEditorMounted(active).then((editor) => {
      // Guard against tab switch while editor chunk was loading
      const current = tabStore.getActiveTab();
      if (!current || current.id !== targetTabId) return;
      editor.switchTab(targetTabId, current.content || targetContent);
      if (targetMode === "edit") {
        editor.focus();
      }
    });
  }

  if (showPreview) {
    renderSidebarUI();
    void renderActivePreview(false);
  } else {
    // Keep TOC accurate when entering Edit mode directly on another tab
    if (lastRenderedTabId !== active.id || lastRenderedContent !== active.content) {
      const parsed = renderMarkdown(active.content);
      currentToc = parsed.toc;
      activeHeadingId = parsed.toc[0]?.id ?? null;
    }
    renderSidebarUI();
  }
}

function openSampleDoc(): void {
  tabStore.openDocument({
    path: null,
    dir: null,
    name: "MicaMD-快速上手.md",
    content: SAMPLE_MARKDOWN,
    mode: "read",
  });
}

async function openFileByPath(path: string): Promise<void> {
  if (!isTauriRuntime()) {
    showToast("当前在浏览器预览模式，请通过桌面端打开本地文件", true);
    return;
  }
  try {
    const doc = await readDocument(path);
    tabStore.openDocument({
      path: doc.path,
      dir: doc.dir,
      name: doc.name,
      content: doc.content,
      eol: doc.eol,
      hasBom: doc.hasBom,
      mode: "read",
    });
    settingsStore.addRecentFile(doc.path, doc.name);
  } catch (err) {
    showToast(`打开失败: ${String(err)}`, true);
  }
}

async function handleOpenFileDialog(): Promise<void> {
  const paths = await openMarkdownDialog();
  if (!paths || paths.length === 0) return;
  for (const p of paths) {
    await openFileByPath(p);
  }
}

async function handleOpenFolder(): Promise<void> {
  const folder = await openFolderDialog();
  if (!folder) return;
  await loadRootFolder(folder);
  settingsStore.setLastFolder(folder);
  settingsStore.setSidebarPanel("files");
}

async function loadRootFolder(folder: string): Promise<void> {
  if (!isTauriRuntime()) return;
  try {
    expandedDirs.clear();
    folderRootNodes = await listFolder(folder);
    renderSidebarUI();
  } catch (err) {
    showToast(`无法读取目录: ${String(err)}`, true);
  }
}

async function handleToggleFolderNode(dirPath: string): Promise<void> {
  if (expandedDirs.has(dirPath)) {
    expandedDirs.delete(dirPath);
    renderSidebarUI();
    return;
  }
  try {
    const children = await listFolder(dirPath);
    expandedDirs.set(dirPath, children);
    renderSidebarUI();
  } catch (err) {
    showToast(`展开目录失败: ${String(err)}`, true);
  }
}

async function saveTab(tab: DocumentTab, forceSaveAs = false): Promise<boolean> {
  if (!isTauriRuntime()) {
    tabStore.markSaved(tab.id);
    showToast("已保存（预览模式）");
    return true;
  }

  let targetPath = forceSaveAs ? null : tab.path;
  if (!targetPath) {
    targetPath = await saveMarkdownDialog(tab.name);
    if (!targetPath) return false;
  }

  try {
    const prevDir = tab.dir;
    await saveDocument(targetPath, tab.content, tab.eol, tab.hasBom);
    const normalized = targetPath.replace(/\\/g, "/");
    const lastSlash = normalized.lastIndexOf("/");
    const savedName = lastSlash >= 0 ? normalized.slice(lastSlash + 1) : normalized;
    const savedDir = lastSlash >= 0 ? targetPath.slice(0, lastSlash) : "";
    tabStore.markSaved(tab.id, targetPath, savedDir, savedName);
    settingsStore.addRecentFile(targetPath, savedName);

    // If directory changed (e.g. untitled -> saved), re-resolve relative images
    if (prevDir !== savedDir) {
      lastRenderedDir = null;
      void renderActivePreview(true);
    }

    // Auto-refresh open folder tree if saved inside it
    const openFolder = settingsStore.get().lastFolder;
    if (openFolder && normalized.toLowerCase().startsWith(openFolder.replace(/\\/g, "/").toLowerCase())) {
      void loadRootFolder(openFolder);
    }

    showToast(`已保存 ${savedName}`);
    return true;
  } catch (err) {
    showToast(`保存失败: ${String(err)}`, true);
    return false;
  }
}

async function handleSaveActive(): Promise<boolean> {
  const active = tabStore.getActiveTab();
  if (!active) return false;
  return saveTab(active, false);
}

async function handleSaveAsActive(): Promise<boolean> {
  const active = tabStore.getActiveTab();
  if (!active) return false;
  return saveTab(active, true);
}

async function handleCloseTab(id: string): Promise<boolean> {
  const tab = tabStore.getTabById(id);
  if (!tab) return true;

  if (tab.isDirty) {
    const choice = await showUnsavedConfirmModal(tab.name);
    if (choice === "cancel") return false;
    if (choice === "save") {
      const saved = await saveTab(tab, false);
      if (!saved) return false;
    }
  }

  codeEditor?.disposeTab(id);
  tabStore.closeTab(id);
  return true;
}

async function buildExportBodyHtml(tab: DocumentTab, theme: "light" | "dark"): Promise<string> {
  // Always render into a detached container so pure Edit mode never flickers
  // and local images can be cleanly inlined as Data URIs for offline sharing.
  const container = document.createElement("div");
  const result = renderMarkdown(tab.content);
  container.innerHTML = result.html;

  await enhanceRenderedContent(
    container,
    {
      hasCodeBlocks: result.hasCodeBlocks,
      hasMath: result.hasMath,
      hasMermaid: result.hasMermaid,
    },
    theme,
    () => false
  );

  if (isTauriRuntime()) {
    const images = Array.from(container.querySelectorAll<HTMLImageElement>("img"));
    await Promise.all(
      images.map(async (img) => {
        const orig = img.getAttribute("data-original-src") ?? img.getAttribute("src") ?? "";
        if (!orig || /^(?:https?:|data:|blob:)/i.test(orig)) return;
        const absPath = resolveLocalImagePath(tab.dir, orig);
        if (!absPath) return;
        const dataUri = await readLocalImageDataUri(absPath);
        if (dataUri) {
          img.setAttribute("src", dataUri);
        }
      })
    );
  }

  return container.innerHTML;
}

async function handleExportHtml(): Promise<void> {
  const active = tabStore.getActiveTab();
  if (!active) return;

  const theme = settingsStore.getResolvedTheme();
  const bodyHtml = await buildExportBodyHtml(active, theme);

  const standalone = buildStandaloneHtml({
    title: active.name.replace(/\.(md|markdown|mdown|mkd)$/i, ""),
    bodyHtml,
    theme,
    katexCss: getLoadedKatexCss() ?? undefined,
  });

  if (!isTauriRuntime()) {
    const blob = new Blob([standalone], { type: "text/html;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${active.name.replace(/\.(md|markdown|mdown|mkd)$/i, "")}.html`;
    a.click();
    URL.revokeObjectURL(url);
    showToast("已导出独立 HTML 文档");
    return;
  }

  const target = await saveHtmlDialog(active.name);
  if (!target) return;
  try {
    await exportHtmlFile(target, standalone);
    showToast("已导出独立 HTML 文档");
  } catch (err) {
    showToast(`导出 HTML 失败: ${String(err)}`, true);
  }
}

async function handleExportPdf(): Promise<void> {
  const active = tabStore.getActiveTab();
  if (!active) return;
  if (active.mode === "edit") {
    tabStore.setMode(active.id, "read");
    await renderActivePreview(true);
  }
  window.print();
}

// Event delegation inside Markdown preview (copy code, image zoom, external links)
markdownBody.addEventListener("click", (e) => {
  const target = e.target as HTMLElement | null;
  if (!target) return;

  const copyBtn = target.closest<HTMLButtonElement>("[data-copy-code]");
  if (copyBtn) {
    const codeText = copyBtn.closest(".mica-code-block")?.querySelector("pre code")?.textContent ?? "";
    void navigator.clipboard.writeText(codeText).then(() => {
      copyBtn.textContent = "已复制";
      window.setTimeout(() => {
        copyBtn.textContent = "复制";
      }, 1400);
    });
    return;
  }

  const img = target.closest<HTMLImageElement>("img");
  if (img && img.src) {
    lightbox.open(img.src, img.alt);
    return;
  }

  const link = target.closest<HTMLAnchorElement>("a[href]");
  if (link) {
    const href = link.getAttribute("href") ?? "";
    if (/^https?:\/\//i.test(href)) {
      e.preventDefault();
      void openExternalUrl(href);
    } else if (href.startsWith("#")) {
      e.preventDefault();
      const heading = markdownBody.querySelector<HTMLElement>(`[id="${CSS.escape(href.slice(1))}"]`);
      heading?.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }
});

// Lightweight TOC scroll-spy (only toggles active class, never destroys sidebar DOM)
previewPane.addEventListener(
  "scroll",
  () => {
    const active = tabStore.getActiveTab();
    if (active) {
      tabStore.setScrollTop(active.id, previewPane.scrollTop);
    }
    if (currentToc.length === 0 || performance.now() < tocClickLockUntil) return;
    const headings = Array.from(
      markdownBody.querySelectorAll<HTMLElement>("h1[id],h2[id],h3[id],h4[id],h5[id],h6[id]")
    );
    if (headings.length === 0) return;

    const topOffset = previewPane.getBoundingClientRect().top + 64;
    let current = headings[0].id;
    for (const h of headings) {
      if (h.getBoundingClientRect().top <= topOffset) {
        current = h.id;
      } else {
        break;
      }
    }
    if (current !== activeHeadingId) {
      activeHeadingId = current;
      updateActiveTocHighlight(sidebarEl, activeHeadingId);
    }
  },
  { passive: true }
);

// Sidebar width drag resizer
sidebarResizer.addEventListener("mousedown", (e) => {
  e.preventDefault();
  sidebarResizer.classList.add("dragging");

  const onMove = (ev: MouseEvent) => {
    const nextWidth = Math.min(420, Math.max(190, ev.clientX));
    document.documentElement.style.setProperty("--sidebar-width", `${nextWidth}px`);
    settingsStore.setSidebarWidth(nextWidth);
  };

  const onUp = () => {
    sidebarResizer.classList.remove("dragging");
    window.removeEventListener("mousemove", onMove);
    window.removeEventListener("mouseup", onUp);
  };

  window.addEventListener("mousemove", onMove);
  window.addEventListener("mouseup", onUp);
});

// Split pane drag resizer
splitResizer.addEventListener("mousedown", (e) => {
  e.preventDefault();
  splitResizer.classList.add("dragging");
  const stageRect = editorPane.parentElement!.getBoundingClientRect();

  const onMove = (ev: MouseEvent) => {
    const ratio = Math.min(0.75, Math.max(0.25, (ev.clientX - stageRect.left) / stageRect.width));
    editorPane.style.flex = `0 0 ${(ratio * 100).toFixed(2)}%`;
    previewPane.style.flex = "1 1 0%";
  };

  const onUp = () => {
    splitResizer.classList.remove("dragging");
    window.removeEventListener("mousemove", onMove);
    window.removeEventListener("mouseup", onUp);
  };

  window.addEventListener("mousemove", onMove);
  window.addEventListener("mouseup", onUp);
});

// Global keyboard shortcuts
window.addEventListener("keydown", (e) => {
  const mod = e.ctrlKey || e.metaKey;

  if (mod && e.key.toLowerCase() === "o") {
    e.preventDefault();
    void handleOpenFileDialog();
    return;
  }

  if (mod && e.key.toLowerCase() === "n") {
    e.preventDefault();
    tabStore.createUntitled();
    return;
  }

  if (mod && e.shiftKey && e.key.toLowerCase() === "s") {
    e.preventDefault();
    void handleSaveAsActive();
    return;
  }

  if (mod && e.key.toLowerCase() === "s") {
    e.preventDefault();
    void handleSaveActive();
    return;
  }

  if (mod && e.key.toLowerCase() === "w") {
    const active = tabStore.getActiveTab();
    if (active) {
      e.preventDefault();
      void handleCloseTab(active.id);
    }
    return;
  }

  if (mod && e.key === "Tab") {
    e.preventDefault();
    tabStore.cycleActiveTab(e.shiftKey ? -1 : 1);
    return;
  }

  if (mod && e.key.toLowerCase() === "e") {
    const active = tabStore.getActiveTab();
    if (active) {
      e.preventDefault();
      tabStore.toggleReadEdit(active.id);
    }
    return;
  }

  if (mod && e.key === "\\") {
    const active = tabStore.getActiveTab();
    if (active) {
      e.preventDefault();
      tabStore.toggleSplit(active.id);
    }
    return;
  }

  if (e.altKey && e.key.toLowerCase() === "b") {
    e.preventDefault();
    settingsStore.toggleSidebar();
    return;
  }

  // In Read mode (outside editor), Ctrl+B also toggles sidebar conveniently
  if (mod && e.key.toLowerCase() === "b") {
    const active = tabStore.getActiveTab();
    if (!active || active.mode === "read") {
      e.preventDefault();
      settingsStore.toggleSidebar();
    }
  }
});

// Granular store subscriptions: NEVER nuke chrome/preview on normal typing keystrokes
tabStore.subscribe((reason) => {
  const active = tabStore.getActiveTab();
  if (reason === "content") {
    updateStatusBar(active);
    return;
  }
  if (reason === "dirty") {
    renderChrome(active);
    return;
  }
  renderAll();
});

settingsStore.subscribe(() => {
  applyTheme();
  renderAll();
});

window.matchMedia?.("(prefers-color-scheme: dark)").addEventListener("change", () => {
  if (settingsStore.get().theme === "system") {
    applyTheme();
    renderAll();
  }
});

// Bootstrap
async function bootstrap(): Promise<void> {
  applyTheme();
  renderAll();

  const lastFolder = settingsStore.get().lastFolder;
  if (lastFolder && isTauriRuntime()) {
    void loadRootFolder(lastFolder);
  }

  await listenOpenFiles((paths) => {
    for (const p of paths) {
      void openFileByPath(p);
    }
  });

  await listenFileDrop({
    onEnter: () => dropOverlay.classList.remove("hidden"),
    onLeave: () => dropOverlay.classList.add("hidden"),
    onDrop: (paths) => {
      for (const p of paths) {
        void openFileByPath(p);
      }
    },
  });

  await listenCloseRequested(async () => {
    if (isClosingWindow) return false;
    isClosingWindow = true;
    try {
      for (const tab of [...tabStore.getTabs()]) {
        if (tab.isDirty) {
          tabStore.setActiveTab(tab.id);
          const choice = await showUnsavedConfirmModal(tab.name);
          if (choice === "cancel") return false;
          if (choice === "save") {
            const ok = await saveTab(tab, false);
            if (!ok) return false;
          }
        }
      }
      return true;
    } finally {
      isClosingWindow = false;
    }
  });

  const startupFiles = await getStartupFiles();
  for (const filePath of startupFiles) {
    await openFileByPath(filePath);
  }
}

void bootstrap();
