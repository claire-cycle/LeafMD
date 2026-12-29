export type ThemePreference = "system" | "light" | "dark";
export type SidebarPanel = "toc" | "files";

export interface RecentFileItem {
  path: string;
  name: string;
  openedAt: number;
}

export interface AppSettings {
  theme: ThemePreference;
  sidebarOpen: boolean;
  sidebarPanel: SidebarPanel;
  sidebarWidth: number;
  recentFiles: RecentFileItem[];
  lastFolder: string | null;
}

const STORAGE_KEY = "leafmd.settings.v1";
const MAX_RECENT = 10;

const DEFAULT_SETTINGS: AppSettings = {
  theme: "system",
  sidebarOpen: false,
  sidebarPanel: "toc",
  sidebarWidth: 256,
  recentFiles: [],
  lastFolder: null,
};

export class SettingsStore {
  private state: AppSettings;
  private listeners = new Set<() => void>();

  constructor(private storage: Storage | null = typeof window !== "undefined" ? window.localStorage : null) {
    this.state = this.load();
  }

  private load(): AppSettings {
    if (!this.storage) return { ...DEFAULT_SETTINGS };
    try {
      const raw = this.storage.getItem(STORAGE_KEY);
      if (!raw) return { ...DEFAULT_SETTINGS };
      const parsed = JSON.parse(raw) as Partial<AppSettings>;
      return {
        theme:
          parsed.theme === "light" || parsed.theme === "dark" || parsed.theme === "system"
            ? parsed.theme
            : "system",
        sidebarOpen: Boolean(parsed.sidebarOpen),
        sidebarPanel: parsed.sidebarPanel === "files" ? "files" : "toc",
        sidebarWidth:
          typeof parsed.sidebarWidth === "number" && parsed.sidebarWidth >= 190 && parsed.sidebarWidth <= 420
            ? parsed.sidebarWidth
            : 256,
        recentFiles: Array.isArray(parsed.recentFiles) ? parsed.recentFiles.slice(0, MAX_RECENT) : [],
        lastFolder: typeof parsed.lastFolder === "string" ? parsed.lastFolder : null,
      };
    } catch {
      return { ...DEFAULT_SETTINGS };
    }
  }

  private persist(): void {
    if (!this.storage) return;
    try {
      this.storage.setItem(STORAGE_KEY, JSON.stringify(this.state));
    } catch {
      // Ignore storage quota errors
    }
  }

  private emit(): void {
    this.persist();
    for (const listener of this.listeners) {
      listener();
    }
  }

  subscribe(listener: () => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  get(): AppSettings {
    return this.state;
  }

  getResolvedTheme(): "light" | "dark" {
    if (this.state.theme === "light" || this.state.theme === "dark") {
      return this.state.theme;
    }
    if (typeof window !== "undefined" && window.matchMedia) {
      return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
    }
    return "light";
  }

  setTheme(theme: ThemePreference): void {
    this.state = { ...this.state, theme };
    this.emit();
  }

  cycleTheme(): void {
    const current = this.getResolvedTheme();
    this.setTheme(current === "dark" ? "light" : "dark");
  }

  toggleSidebar(): void {
    this.state = { ...this.state, sidebarOpen: !this.state.sidebarOpen };
    this.emit();
  }

  setSidebarOpen(open: boolean): void {
    if (this.state.sidebarOpen === open) return;
    this.state = { ...this.state, sidebarOpen: open };
    this.emit();
  }

  setSidebarPanel(panel: SidebarPanel): void {
    this.state = { ...this.state, sidebarPanel: panel, sidebarOpen: true };
    this.emit();
  }

  setSidebarWidth(width: number): void {
    const clamped = Math.round(Math.min(420, Math.max(190, width)));
    if (clamped === this.state.sidebarWidth) return;
    this.state = { ...this.state, sidebarWidth: clamped };
    this.persist();
  }

  setLastFolder(folder: string | null): void {
    this.state = { ...this.state, lastFolder: folder };
    this.emit();
  }

  addRecentFile(path: string, name: string): void {
    const key = path.replace(/\\/g, "/").toLowerCase();
    const filtered = this.state.recentFiles.filter(
      (item) => item.path.replace(/\\/g, "/").toLowerCase() !== key
    );
    const updated: RecentFileItem[] = [{ path, name, openedAt: Date.now() }, ...filtered].slice(
      0,
      MAX_RECENT
    );
    this.state = { ...this.state, recentFiles: updated };
    this.emit();
  }

  removeRecentFile(path: string): void {
    const key = path.replace(/\\/g, "/").toLowerCase();
    const filtered = this.state.recentFiles.filter(
      (item) => item.path.replace(/\\/g, "/").toLowerCase() !== key
    );
    if (filtered.length === this.state.recentFiles.length) return;
    this.state = { ...this.state, recentFiles: filtered };
    this.emit();
  }
}
