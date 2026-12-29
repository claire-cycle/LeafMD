import type { TocItem } from "../core/markdown";
import type { FileTreeNode } from "../bridge/tauriBridge";
import type { SidebarPanel } from "../state/settingsStore";

export interface SidebarProps {
  open: boolean;
  panel: SidebarPanel;
  toc: TocItem[];
  activeHeadingId: string | null;
  folderPath: string | null;
  rootNodes: FileTreeNode[];
  expandedDirs: Map<string, FileTreeNode[]>;
  activeFilePath: string | null;
}

export interface SidebarActions {
  onSwitchPanel: (panel: SidebarPanel) => void;
  onJumpToHeading: (item: TocItem) => void;
  onOpenFolder: () => void;
  onRefreshFolder: () => void;
  onToggleDir: (path: string) => void;
  onOpenFile: (path: string) => void;
}

export function updateActiveTocHighlight(container: HTMLElement, activeHeadingId: string | null): void {
  const items = container.querySelectorAll<HTMLButtonElement>(".toc-item[data-heading-id]");
  for (const btn of items) {
    const isActive = activeHeadingId !== null && btn.dataset.headingId === activeHeadingId;
    btn.classList.toggle("active", isActive);
  }
}

export function renderSidebar(
  container: HTMLElement,
  props: SidebarProps,
  actions: SidebarActions
): void {
  container.classList.toggle("collapsed", !props.open);
  if (!props.open) return;

  const prevBody = container.querySelector<HTMLElement>(".sidebar-body");
  const prevScrollTop = prevBody ? prevBody.scrollTop : 0;

  container.innerHTML = "";

  const header = document.createElement("div");
  header.className = "sidebar-tabs";

  const tocTab = document.createElement("button");
  tocTab.type = "button";
  tocTab.className = `sidebar-tab-btn${props.panel === "toc" ? " active" : ""}`;
  tocTab.textContent = "目录大纲";
  tocTab.addEventListener("click", () => actions.onSwitchPanel("toc"));

  const filesTab = document.createElement("button");
  filesTab.type = "button";
  filesTab.className = `sidebar-tab-btn${props.panel === "files" ? " active" : ""}`;
  filesTab.textContent = "文件夹";
  filesTab.addEventListener("click", () => actions.onSwitchPanel("files"));

  header.appendChild(tocTab);
  header.appendChild(filesTab);
  container.appendChild(header);

  const body = document.createElement("div");
  body.className = "sidebar-body";

  if (props.panel === "toc") {
    renderTocPanel(body, props.toc, props.activeHeadingId, actions.onJumpToHeading);
  } else {
    renderFilesPanel(
      body,
      props.folderPath,
      props.rootNodes,
      props.expandedDirs,
      props.activeFilePath,
      actions
    );
  }

  container.appendChild(body);
  body.scrollTop = prevScrollTop;
}

function renderTocPanel(
  container: HTMLElement,
  toc: TocItem[],
  activeHeadingId: string | null,
  onJump: (item: TocItem) => void
): void {
  if (toc.length === 0) {
    const empty = document.createElement("div");
    empty.className = "sidebar-empty";
    empty.textContent = "当前文档没有标题大纲";
    container.appendChild(empty);
    return;
  }

  const list = document.createElement("nav");
  list.className = "toc-list";
  list.setAttribute("aria-label", "文档目录");

  const minLevel = Math.min(...toc.map((t) => t.level));

  for (const item of toc) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.dataset.headingId = item.id;
    btn.className = `toc-item${item.id === activeHeadingId ? " active" : ""}`;
    btn.style.paddingLeft = `${12 + (item.level - minLevel) * 14}px`;
    btn.textContent = item.text;
    btn.title = item.text;
    btn.addEventListener("click", () => onJump(item));
    list.appendChild(btn);
  }

  container.appendChild(list);
}

function renderFilesPanel(
  container: HTMLElement,
  folderPath: string | null,
  rootNodes: FileTreeNode[],
  expandedDirs: Map<string, FileTreeNode[]>,
  activeFilePath: string | null,
  actions: SidebarActions
): void {
  const folderBar = document.createElement("div");
  folderBar.className = "folder-header";

  const nameSpan = document.createElement("span");
  nameSpan.className = "folder-name";
  if (folderPath) {
    const parts = folderPath.replace(/\\/g, "/").split("/").filter(Boolean);
    nameSpan.textContent = parts[parts.length - 1] ?? folderPath;
    nameSpan.title = folderPath;
  } else {
    nameSpan.textContent = "未打开文件夹";
  }

  const folderActions = document.createElement("div");
  folderActions.className = "folder-actions";

  if (folderPath) {
    const refreshBtn = document.createElement("button");
    refreshBtn.type = "button";
    refreshBtn.className = "folder-pick-btn";
    refreshBtn.textContent = "刷新";
    refreshBtn.title = "刷新目录树";
    refreshBtn.addEventListener("click", actions.onRefreshFolder);
    folderActions.appendChild(refreshBtn);
  }

  const pickBtn = document.createElement("button");
  pickBtn.type = "button";
  pickBtn.className = "folder-pick-btn";
  pickBtn.textContent = folderPath ? "切换" : "选择目录";
  pickBtn.addEventListener("click", actions.onOpenFolder);
  folderActions.appendChild(pickBtn);

  folderBar.appendChild(nameSpan);
  folderBar.appendChild(folderActions);
  container.appendChild(folderBar);

  if (!folderPath) {
    const empty = document.createElement("div");
    empty.className = "sidebar-empty";
    empty.textContent = "选择一个本地目录以浏览其中的 Markdown 文档";
    container.appendChild(empty);
    return;
  }

  if (rootNodes.length === 0) {
    const empty = document.createElement("div");
    empty.className = "sidebar-empty";
    empty.textContent = "该目录下暂无 Markdown 文件";
    container.appendChild(empty);
    return;
  }

  const tree = document.createElement("div");
  tree.className = "file-tree";
  appendTreeNodes(tree, rootNodes, 0, expandedDirs, activeFilePath, actions);
  container.appendChild(tree);
}

function normalizePath(p: string | null): string {
  return p ? p.replace(/\\/g, "/").toLowerCase() : "";
}

function appendTreeNodes(
  container: HTMLElement,
  nodes: FileTreeNode[],
  depth: number,
  expandedDirs: Map<string, FileTreeNode[]>,
  activeFilePath: string | null,
  actions: SidebarActions
): void {
  const activeNorm = normalizePath(activeFilePath);

  for (const node of nodes) {
    const row = document.createElement("button");
    row.type = "button";
    const isActive = !node.isDir && normalizePath(node.path) === activeNorm;
    const isExpanded = node.isDir && expandedDirs.has(node.path);

    row.className = `tree-row${node.isDir ? " is-dir" : " is-file"}${!node.hasChildren && node.isDir ? " is-empty-dir" : ""}${isActive ? " active" : ""}`;
    row.style.paddingLeft = `${10 + depth * 14}px`;
    row.title = node.path;

    const icon = document.createElement("span");
    icon.className = "tree-icon";
    if (node.isDir) {
      if (!node.hasChildren) {
        icon.innerHTML = `<svg width="12" height="12" viewBox="0 0 12 12" fill="none"><circle cx="6" cy="6" r="1.5" fill="currentColor" opacity="0.5"/></svg>`;
      } else {
        icon.innerHTML = isExpanded
          ? `<svg width="12" height="12" viewBox="0 0 12 12" fill="none"><path d="M3 4.5L6 7.5L9 4.5" stroke="currentColor" stroke-width="1.35" stroke-linecap="round" stroke-linejoin="round"/></svg>`
          : `<svg width="12" height="12" viewBox="0 0 12 12" fill="none"><path d="M4.5 3L7.5 6L4.5 9" stroke="currentColor" stroke-width="1.35" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
      }
    } else {
      icon.innerHTML = `<svg width="12" height="12" viewBox="0 0 12 12" fill="none"><path d="M3 1.8H7.2L9.5 4.1V10.2H3V1.8Z" stroke="currentColor" stroke-width="1.15" stroke-linejoin="round"/></svg>`;
    }

    const label = document.createElement("span");
    label.className = "tree-label";
    label.textContent = node.name;

    row.appendChild(icon);
    row.appendChild(label);

    row.addEventListener("click", () => {
      if (node.isDir) {
        if (node.hasChildren) {
          actions.onToggleDir(node.path);
        }
      } else {
        actions.onOpenFile(node.path);
      }
    });

    container.appendChild(row);

    if (isExpanded) {
      const children = expandedDirs.get(node.path) ?? [];
      appendTreeNodes(container, children, depth + 1, expandedDirs, activeFilePath, actions);
    }
  }
}
