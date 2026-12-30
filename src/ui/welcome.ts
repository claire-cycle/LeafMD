import type { RecentFileItem } from "../state/settingsStore";

export interface WelcomeActions {
  onOpenFile: () => void;
  onOpenFolder: () => void;
  onNewFile: () => void;
  onOpenRecent: (path: string) => void;
  onRemoveRecent: (path: string) => void;
  onOpenSample: () => void;
}

export function renderWelcomeView(
  container: HTMLElement,
  recentFiles: RecentFileItem[],
  actions: WelcomeActions
): void {
  container.innerHTML = "";

  const wrapper = document.createElement("div");
  wrapper.className = "welcome-view";

  wrapper.innerHTML = `
    <div class="welcome-card">
      <div class="welcome-brand">
        <div class="welcome-emblem" aria-hidden="true">
          <svg width="28" height="28" viewBox="0 0 28 28" fill="none">
            <rect x="4" y="6" width="14" height="17" rx="3" transform="rotate(-8 11 14.5)" fill="currentColor" fill-opacity="0.22" stroke="currentColor" stroke-opacity="0.45" stroke-width="1.2"/>
            <path d="M10 4.5H18.5L23.5 9.5V22C23.5 23.1 22.6 24 21.5 24H10C8.9 24 8 23.1 8 22V6.5C8 5.4 8.9 4.5 10 4.5Z" fill="var(--bg-surface)" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/>
            <path d="M18.5 4.5V8.5C18.5 9.05 18.95 9.5 19.5 9.5H23.5" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round"/>
            <path d="M11.5 18.5V12.5L14.5 16L17.5 12.5V18.5" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round"/>
          </svg>
        </div>
        <div>
          <h1 class="welcome-title">MicaMD</h1>
          <p class="welcome-subtitle">薄如云母 · 秒开阅读 · 随时编辑</p>
        </div>
      </div>

      <div class="welcome-actions">
        <button class="welcome-btn primary" data-action="open-file" type="button">
          <span>打开 Markdown</span>
          <kbd>Ctrl+O</kbd>
        </button>
        <button class="welcome-btn" data-action="new-file" type="button">
          <span>新建文档</span>
          <kbd>Ctrl+N</kbd>
        </button>
        <button class="welcome-btn" data-action="open-folder" type="button">
          <span>打开文件夹</span>
          <kbd>目录树</kbd>
        </button>
        <button class="welcome-btn subtle" data-action="open-sample" type="button">
          <span>查看示例文档</span>
          <kbd>Demo</kbd>
        </button>
      </div>

      <div class="welcome-hints">
        <span><kbd>Ctrl+E</kbd> 阅读 / 编辑</span>
        <span><kbd>Ctrl+\\</kbd> 分屏预览</span>
        <span><kbd>Alt+B</kbd> 侧边栏</span>
        <span><kbd>Ctrl+Tab</kbd> 切标签</span>
        <span>支持拖入 <code>.md</code> 文件直接阅读</span>
      </div>
    </div>
  `;

  if (recentFiles.length > 0) {
    const recentSection = document.createElement("div");
    recentSection.className = "welcome-recent";

    const heading = document.createElement("div");
    heading.className = "welcome-recent-title";
    heading.textContent = "最近打开";
    recentSection.appendChild(heading);

    const list = document.createElement("div");
    list.className = "welcome-recent-list";

    for (const item of recentFiles) {
      const row = document.createElement("div");
      row.className = "welcome-recent-row";

      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "welcome-recent-item";

      const nameSpan = document.createElement("span");
      nameSpan.className = "welcome-recent-name";
      nameSpan.textContent = item.name;

      const pathSpan = document.createElement("span");
      pathSpan.className = "welcome-recent-path";
      pathSpan.textContent = item.path;

      btn.appendChild(nameSpan);
      btn.appendChild(pathSpan);
      btn.addEventListener("click", () => actions.onOpenRecent(item.path));

      const removeBtn = document.createElement("button");
      removeBtn.type = "button";
      removeBtn.className = "welcome-recent-remove";
      removeBtn.title = "从最近列表移除";
      removeBtn.setAttribute("aria-label", `移除 ${item.name}`);
      removeBtn.innerHTML = `<svg width="12" height="12" viewBox="0 0 12 12" fill="none"><path d="M3 3L9 9M9 3L3 9" stroke="currentColor" stroke-width="1.35" stroke-linecap="round"/></svg>`;
      removeBtn.addEventListener("click", (e) => {
        e.stopPropagation();
        actions.onRemoveRecent(item.path);
      });

      row.appendChild(btn);
      row.appendChild(removeBtn);
      list.appendChild(row);
    }

    recentSection.appendChild(list);
    wrapper.querySelector(".welcome-card")?.appendChild(recentSection);
  }

  wrapper.querySelector('[data-action="open-file"]')?.addEventListener("click", actions.onOpenFile);
  wrapper.querySelector('[data-action="new-file"]')?.addEventListener("click", actions.onNewFile);
  wrapper.querySelector('[data-action="open-folder"]')?.addEventListener("click", actions.onOpenFolder);
  wrapper.querySelector('[data-action="open-sample"]')?.addEventListener("click", actions.onOpenSample);

  container.appendChild(wrapper);
}
