import { describe, expect, it } from "vitest";
import { SettingsStore } from "../src/state/settingsStore";

function createMemoryStorage(): Storage {
  const map = new Map<string, string>();
  return {
    get length() {
      return map.size;
    },
    clear: () => map.clear(),
    getItem: (k: string) => map.get(k) ?? null,
    key: (i: number) => Array.from(map.keys())[i] ?? null,
    removeItem: (k: string) => {
      map.delete(k);
    },
    setItem: (k: string, v: string) => {
      map.set(k, v);
    },
  };
}

describe("SettingsStore", () => {
  it("deduplicates recent files, caps list at 10, and supports removal", () => {
    const storage = createMemoryStorage();
    const store = new SettingsStore(storage);

    for (let i = 1; i <= 12; i++) {
      store.addRecentFile(`C:\\Docs\\doc-${i}.md`, `doc-${i}.md`);
    }
    expect(store.get().recentFiles).toHaveLength(10);
    expect(store.get().recentFiles[0].name).toBe("doc-12.md");

    store.addRecentFile("c:/docs/doc-5.md", "doc-5.md");
    expect(store.get().recentFiles).toHaveLength(10);
    expect(store.get().recentFiles[0].name).toBe("doc-5.md");

    store.removeRecentFile("C:\\DOCS\\DOC-5.MD");
    expect(store.get().recentFiles).toHaveLength(9);
    expect(store.get().recentFiles.some((f) => f.name === "doc-5.md")).toBe(false);

    const reloaded = new SettingsStore(storage);
    expect(reloaded.get().recentFiles).toHaveLength(9);
  });

  it("persists theme, sidebar panel, and clamped sidebar width", () => {
    const storage = createMemoryStorage();
    const store = new SettingsStore(storage);

    store.setTheme("dark");
    store.setSidebarPanel("files");
    store.setSidebarWidth(999);
    expect(store.get().sidebarWidth).toBe(420);
    store.setSidebarWidth(100);
    expect(store.get().sidebarWidth).toBe(190);
    store.setSidebarWidth(300);

    expect(store.getResolvedTheme()).toBe("dark");
    expect(store.get().sidebarOpen).toBe(true);
    expect(store.get().sidebarPanel).toBe("files");

    const reloaded = new SettingsStore(storage);
    expect(reloaded.get().theme).toBe("dark");
    expect(reloaded.get().sidebarPanel).toBe("files");
    expect(reloaded.get().sidebarWidth).toBe(300);
  });
});
