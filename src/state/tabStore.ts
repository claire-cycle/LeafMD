export type ViewMode = "read" | "split" | "edit";

export interface DocumentTab {
  id: string;
  path: string | null;
  dir: string | null;
  name: string;
  content: string;
  savedContent: string;
  eol: "crlf" | "lf";
  hasBom: boolean;
  isDirty: boolean;
  mode: ViewMode;
  scrollTop: number;
}

export interface OpenDocumentInput {
  path: string | null;
  dir?: string | null;
  name: string;
  content: string;
  eol?: "crlf" | "lf";
  hasBom?: boolean;
  mode?: ViewMode;
}

type Listener = () => void;

function normalizePathKey(path: string): string {
  return path.replace(/\\/g, "/").toLowerCase();
}

export class TabStore {
  private tabs: DocumentTab[] = [];
  private activeId: string | null = null;
  private listeners = new Set<Listener>();
  private untitledCounter = 1;
  private idCounter = 1;

  subscribe(listener: Listener): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private emit(): void {
    for (const listener of this.listeners) {
      listener();
    }
  }

  getTabs(): readonly DocumentTab[] {
    return this.tabs;
  }

  getActiveTab(): DocumentTab | null {
    if (!this.activeId) return null;
    return this.tabs.find((t) => t.id === this.activeId) ?? null;
  }

  getTabById(id: string): DocumentTab | null {
    return this.tabs.find((t) => t.id === id) ?? null;
  }

  hasDirtyTabs(): boolean {
    return this.tabs.some((t) => t.isDirty);
  }

  openDocument(input: OpenDocumentInput): DocumentTab {
    if (input.path) {
      const targetKey = normalizePathKey(input.path);
      const existing = this.tabs.find(
        (t) => t.path !== null && normalizePathKey(t.path) === targetKey
      );
      if (existing) {
        this.activeId = existing.id;
        this.emit();
        return existing;
      }
    }

    const tab: DocumentTab = {
      id: `tab-${this.idCounter++}`,
      path: input.path,
      dir: input.dir ?? null,
      name: input.name,
      content: input.content,
      savedContent: input.content,
      eol: input.eol ?? "lf",
      hasBom: input.hasBom ?? false,
      isDirty: false,
      mode: input.mode ?? "read",
      scrollTop: 0,
    };

    this.tabs.push(tab);
    this.activeId = tab.id;
    this.emit();
    return tab;
  }

  createUntitled(): DocumentTab {
    const name = `未命名-${this.untitledCounter++}.md`;
    return this.openDocument({
      path: null,
      dir: null,
      name,
      content: "",
      eol: "lf",
      hasBom: false,
      mode: "split",
    });
  }

  setActiveTab(id: string): void {
    if (this.activeId === id) return;
    if (!this.tabs.some((t) => t.id === id)) return;
    this.activeId = id;
    this.emit();
  }

  updateContent(id: string, nextContent: string): void {
    const tab = this.tabs.find((t) => t.id === id);
    if (!tab || tab.content === nextContent) return;
    tab.content = nextContent;
    tab.isDirty = tab.content !== tab.savedContent;
    this.emit();
  }

  setMode(id: string, mode: ViewMode): void {
    const tab = this.tabs.find((t) => t.id === id);
    if (!tab || tab.mode === mode) return;
    tab.mode = mode;
    this.emit();
  }

  toggleReadEdit(id: string): void {
    const tab = this.tabs.find((t) => t.id === id);
    if (!tab) return;
    tab.mode = tab.mode === "read" ? "edit" : "read";
    this.emit();
  }

  toggleSplit(id: string): void {
    const tab = this.tabs.find((t) => t.id === id);
    if (!tab) return;
    tab.mode = tab.mode === "split" ? "read" : "split";
    this.emit();
  }

  markSaved(id: string, savedPath?: string, savedDir?: string, savedName?: string): void {
    const tab = this.tabs.find((t) => t.id === id);
    if (!tab) return;
    if (savedPath !== undefined) tab.path = savedPath;
    if (savedDir !== undefined) tab.dir = savedDir;
    if (savedName !== undefined) tab.name = savedName;
    tab.savedContent = tab.content;
    tab.isDirty = false;
    this.emit();
  }

  setScrollTop(id: string, scrollTop: number): void {
    const tab = this.tabs.find((t) => t.id === id);
    if (tab) {
      tab.scrollTop = scrollTop;
    }
  }

  closeTab(id: string): void {
    const idx = this.tabs.findIndex((t) => t.id === id);
    if (idx === -1) return;
    this.tabs.splice(idx, 1);

    if (this.activeId === id) {
      if (this.tabs.length === 0) {
        this.activeId = null;
      } else {
        const nextIdx = Math.min(idx, this.tabs.length - 1);
        this.activeId = this.tabs[nextIdx].id;
      }
    }
    this.emit();
  }
}
