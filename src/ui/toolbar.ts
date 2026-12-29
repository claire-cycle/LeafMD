import type { ViewMode } from "../state/tabStore";

export interface ToolbarState {
  hasActiveTab: boolean;
  mode: ViewMode;
  isDirty: boolean;
  sidebarOpen: boolean;
  resolvedTheme: "light" | "dark";
}

export interface ToolbarActions {
  onToggleSidebar: () => void;
  onOpenFile: () => void;
  onOpenFolder: () => void;
  onSave: () => void;
  onSaveAs: () => void;
  onSetMode: (mode: ViewMode) => void;
  onExportHtml: () => void;
  onExportPdf: () => void;
  onToggleTheme: () => void;
}

let activeDropdownCleanup: (() => void) | null = null;

export function closeToolbarMenus(): void {
  activeDropdownCleanup?.();
  activeDropdownCleanup = null;
}

export function renderToolbar(
  container: HTMLElement,
  state: ToolbarState,
  actions: ToolbarActions
): void {
  closeToolbarMenus();
  container.innerHTML = "";

  const group = document.createElement("div");
  group.className = "toolbar-actions";

  // Sidebar toggle
  const sidebarBtn = makeIconBtn(
    state.sidebarOpen ? "收起侧边栏 (Alt+B)" : "展开侧边栏 (Alt+B)",
    `<svg width="16" height="16" viewBox="0 0 16 16" fill="none"><rect x="2" y="2.5" width="12" height="11" rx="2" stroke="currentColor" stroke-width="1.3"/><path d="M6 2.5V13.5" stroke="currentColor" stroke-width="1.3"/></svg>`,
    state.sidebarOpen
  );
  sidebarBtn.addEventListener("click", actions.onToggleSidebar);
  group.appendChild(sidebarBtn);

  // Open file
  const openBtn = makeIconBtn(
    "打开文件 (Ctrl+O)",
    `<svg width="16" height="16" viewBox="0 0 16 16" fill="none"><path d="M2.5 4.5C2.5 3.67 3.17 3 4 3H6.4L7.8 4.5H12C12.83 4.5 13.5 5.17 13.5 6V11.5C13.5 12.33 12.83 13 12 13H4C3.17 13 2.5 12.33 2.5 11.5V4.5Z" stroke="currentColor" stroke-width="1.3" stroke-linejoin="round"/></svg>`,
    false
  );
  openBtn.addEventListener("click", actions.onOpenFile);
  group.appendChild(openBtn);

  if (state.hasActiveTab) {
    // Save button
    const saveBtn = makeIconBtn(
      "保存 (Ctrl+S，另存为 Ctrl+Shift+S)",
      `<svg width="16" height="16" viewBox="0 0 16 16" fill="none"><path d="M3 3.5C3 2.95 3.45 2.5 4 2.5H10.6L13 4.9V12.5C13 13.05 12.55 13.5 12 13.5H4C3.45 13.5 3 13.05 3 12.5V3.5Z" stroke="currentColor" stroke-width="1.3" stroke-linejoin="round"/><path d="M5.5 2.5V6H10V2.5" stroke="currentColor" stroke-width="1.2"/><path d="M5.5 13.5V9.5H10.5V13.5" stroke="currentColor" stroke-width="1.2"/></svg>`,
      state.isDirty
    );
    if (state.isDirty) saveBtn.classList.add("accent-dot");
    saveBtn.addEventListener("click", actions.onSave);
    group.appendChild(saveBtn);

    // Mode segmented control: 阅读 / 分屏 / 编辑
    const seg = document.createElement("div");
    seg.className = "mode-segmented";
    seg.setAttribute("role", "group");
    seg.setAttribute("aria-label", "视图模式");

    const modes: Array<{ key: ViewMode; label: string; title: string }> = [
      { key: "read", label: "阅读", title: "纯阅读模式 (Ctrl+E)" },
      { key: "split", label: "分屏", title: "分屏实时预览 (Ctrl+\\)" },
      { key: "edit", label: "编辑", title: "专注源码编辑 (Ctrl+E)" },
    ];

    for (const m of modes) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = `mode-btn${state.mode === m.key ? " active" : ""}`;
      btn.textContent = m.label;
      btn.title = m.title;
      btn.addEventListener("click", () => actions.onSetMode(m.key));
      seg.appendChild(btn);
    }
    group.appendChild(seg);

    // Export & Save As dropdown
    const exportWrap = document.createElement("div");
    exportWrap.className = "export-menu-wrap";

    const exportBtn = makeIconBtn(
      "另存为 / 导出 HTML / PDF",
      `<svg width="16" height="16" viewBox="0 0 16 16" fill="none"><path d="M8 2.5V9.5M8 2.5L5.2 5.3M8 2.5L10.8 5.3" stroke="currentColor" stroke-width="1.35" stroke-linecap="round" stroke-linejoin="round"/><path d="M3 10.5V12C3 12.83 3.67 13.5 4.5 13.5H11.5C12.33 13.5 13 12.83 13 12V10.5" stroke="currentColor" stroke-width="1.3" stroke-linecap="round"/></svg>`,
      false
    );

    const dropdown = document.createElement("div");
    dropdown.className = "export-dropdown hidden";

    const saveAsItem = document.createElement("button");
    saveAsItem.type = "button";
    saveAsItem.className = "dropdown-item";
    saveAsItem.textContent = "另存为 Markdown…";
    saveAsItem.addEventListener("click", () => {
      closeToolbarMenus();
      actions.onSaveAs();
    });

    const htmlItem = document.createElement("button");
    htmlItem.type = "button";
    htmlItem.className = "dropdown-item";
    htmlItem.textContent = "导出独立 HTML";
    htmlItem.addEventListener("click", () => {
      closeToolbarMenus();
      actions.onExportHtml();
    });

    const pdfItem = document.createElement("button");
    pdfItem.type = "button";
    pdfItem.className = "dropdown-item";
    pdfItem.textContent = "导出 / 打印 PDF";
    pdfItem.addEventListener("click", () => {
      closeToolbarMenus();
      actions.onExportPdf();
    });

    dropdown.appendChild(saveAsItem);
    dropdown.appendChild(htmlItem);
    dropdown.appendChild(pdfItem);

    exportBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      const willOpen = dropdown.classList.contains("hidden");
      closeToolbarMenus();
      if (willOpen) {
        dropdown.classList.remove("hidden");
        const onOutsideClick = (ev: MouseEvent) => {
          if (!exportWrap.contains(ev.target as Node)) {
            closeToolbarMenus();
          }
        };
        const onEsc = (ev: KeyboardEvent) => {
          if (ev.key === "Escape") {
            closeToolbarMenus();
          }
        };
        window.addEventListener("click", onOutsideClick);
        window.addEventListener("keydown", onEsc);
        activeDropdownCleanup = () => {
          dropdown.classList.add("hidden");
          window.removeEventListener("click", onOutsideClick);
          window.removeEventListener("keydown", onEsc);
        };
      }
    });

    exportWrap.appendChild(exportBtn);
    exportWrap.appendChild(dropdown);
    group.appendChild(exportWrap);
  }

  // Theme toggle
  const themeIcon =
    state.resolvedTheme === "dark"
      ? `<svg width="16" height="16" viewBox="0 0 16 16" fill="none"><circle cx="8" cy="8" r="3.2" stroke="currentColor" stroke-width="1.3"/><path d="M8 1.8V3.2M8 12.8V14.2M1.8 8H3.2M12.8 8H14.2M3.6 3.6L4.6 4.6M11.4 11.4L12.4 12.4M12.4 3.6L11.4 4.6M4.6 11.4L3.6 12.4" stroke="currentColor" stroke-width="1.3" stroke-linecap="round"/></svg>`
      : `<svg width="16" height="16" viewBox="0 0 16 16" fill="none"><path d="M12.8 9.8A5.2 5.2 0 0 1 6.2 3.2A5.3 5.3 0 1 0 12.8 9.8Z" stroke="currentColor" stroke-width="1.3" stroke-linejoin="round"/></svg>`;

  const themeBtn = makeIconBtn(
    state.resolvedTheme === "dark" ? "切换到浅色纸感主题" : "切换到深色墨砚主题",
    themeIcon,
    false
  );
  themeBtn.addEventListener("click", actions.onToggleTheme);
  group.appendChild(themeBtn);

  container.appendChild(group);
}

function makeIconBtn(title: string, svg: string, active: boolean): HTMLButtonElement {
  const btn = document.createElement("button");
  btn.type = "button";
  btn.className = `icon-btn${active ? " active" : ""}`;
  btn.title = title;
  btn.setAttribute("aria-label", title);
  btn.innerHTML = svg;
  return btn;
}
