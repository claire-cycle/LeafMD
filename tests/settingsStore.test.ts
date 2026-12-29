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
  it("deduplicates recent files case-insensitively and caps list at 10", () => {
    const storage = createMemoryStorage();
    const store = new SettingsStore(storage);

    for (let i = 1; i <= 12; i++) {
      store.addRecentFile(`C:\\Docs\\doc-${i}.md`, `doc-${i}.md`);
    }
    expect(store.get().recentFiles).toHaveLength(10);
    expect(store.get().recentFiles[0].name).toBe("doc-12.md");

    // Re-opening an older file moves it to top without duplicating
    store.addRecentFile("c:/docs/doc-5.md", "doc-5.md");
    expect(store.get().recentFiles).toHaveLength(10);
    expect(store.get().recentFiles[0].name).toBe("doc-5.md");

    // Persists cleanly to a fresh SettingsStore instance
    const reloaded = new SettingsStore(storage);
    expect(reloaded.get().recentFiles[0].name).toBe("doc-5.md");
  });

  it("persists theme and sidebar panel transitions", () => {
    const storage = createMemoryStorage();
    const store = new SettingsStore(storage);

    store.setTheme("dark");
    store.setSidebarPanel("files");
    expect(store.getResolvedTheme()).toBe("dark");
    expect(store.get().sidebarOpen).toBe(true);
    expect(store.get().sidebarPanel).toBe("files");

    const reloaded = new SettingsStore(storage);
    expect(reloaded.get().theme).toBe("dark");
    expect(reloaded.get().sidebarPanel).toBe("files");
  });
});
