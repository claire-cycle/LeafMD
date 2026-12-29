import type { DocumentTab } from "../state/tabStore";

export interface TabBarActions {
  onSelect: (id: string) => void;
  onClose: (id: string) => void;
  onNewTab: () => void;
}

export function renderTabBar(
  container: HTMLElement,
  tabs: readonly DocumentTab[],
  activeId: string | null,
  actions: TabBarActions
): void {
  container.innerHTML = "";

  const strip = document.createElement("div");
  strip.className = "tab-strip";
  strip.setAttribute("role", "tablist");

  for (const tab of tabs) {
    const item = document.createElement("div");
    item.className = `tab-item${tab.id === activeId ? " active" : ""}`;
    item.setAttribute("role", "tab");
    item.setAttribute("aria-selected", tab.id === activeId ? "true" : "false");
    item.title = tab.path ?? tab.name;

    const label = document.createElement("span");
    label.className = "tab-label";
    label.textContent = tab.name;

    item.appendChild(label);

    if (tab.isDirty) {
      const dot = document.createElement("span");
      dot.className = "tab-dirty-dot";
      dot.title = "有未保存的修改";
      item.appendChild(dot);
    }

    const closeBtn = document.createElement("button");
    closeBtn.type = "button";
    closeBtn.className = "tab-close";
    closeBtn.setAttribute("aria-label", `关闭 ${tab.name}`);
    closeBtn.innerHTML = `<svg width="12" height="12" viewBox="0 0 12 12" fill="none"><path d="M3 3L9 9M9 3L3 9" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/></svg>`;
    closeBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      actions.onClose(tab.id);
    });

    item.appendChild(closeBtn);

    item.addEventListener("click", () => actions.onSelect(tab.id));
    item.addEventListener("auxclick", (e) => {
      if (e.button === 1) {
        e.preventDefault();
        actions.onClose(tab.id);
      }
    });

    strip.appendChild(item);
  }

  const addBtn = document.createElement("button");
  addBtn.type = "button";
  addBtn.className = "tab-add-btn";
  addBtn.title = "新建文档 (Ctrl+N)";
  addBtn.setAttribute("aria-label", "新建文档");
  addBtn.innerHTML = `<svg width="14" height="14" viewBox="0 0 14 14" fill="none"><path d="M7 2.5V11.5M2.5 7H11.5" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg>`;
  addBtn.addEventListener("click", actions.onNewTab);

  container.appendChild(strip);
  container.appendChild(addBtn);
}
