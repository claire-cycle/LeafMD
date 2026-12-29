import { describe, expect, it } from "vitest";
import { TabStore } from "../src/state/tabStore";

describe("TabStore", () => {
  it("deduplicates tabs opened for the same canonical path", () => {
    const store = new TabStore();
    const first = store.openDocument({
      path: "C:\\Docs\\Note.md",
      dir: "C:\\Docs",
      name: "Note.md",
      content: "# Hello",
    });
    const second = store.openDocument({
      path: "c:/docs/note.md",
      dir: "c:/docs",
      name: "Note.md",
      content: "# Hello",
    });

    expect(first.id).toBe(second.id);
    expect(store.getTabs()).toHaveLength(1);
    expect(store.getActiveTab()?.mode).toBe("read");
  });

  it("tracks dirty state accurately and clears on save or revert", () => {
    const store = new TabStore();
    const tab = store.openDocument({
      path: "/tmp/a.md",
      dir: "/tmp",
      name: "a.md",
      content: "initial",
    });

    expect(tab.isDirty).toBe(false);
    store.updateContent(tab.id, "changed");
    expect(store.getActiveTab()?.isDirty).toBe(true);
    expect(store.hasDirtyTabs()).toBe(true);

    // Reverting to saved content clears dirty state
    store.updateContent(tab.id, "initial");
    expect(store.getActiveTab()?.isDirty).toBe(false);

    store.updateContent(tab.id, "saved-v2");
    store.markSaved(tab.id);
    expect(store.getActiveTab()?.isDirty).toBe(false);
    expect(store.getActiveTab()?.savedContent).toBe("saved-v2");
  });

  it("toggles read/edit/split modes and updates active tab on close", () => {
    const store = new TabStore();
    const t1 = store.createUntitled();
    const t2 = store.openDocument({
      path: "/docs/b.md",
      dir: "/docs",
      name: "b.md",
      content: "# B",
    });

    expect(t1.mode).toBe("split");
    expect(t2.mode).toBe("read");

    store.toggleReadEdit(t2.id);
    expect(store.getActiveTab()?.mode).toBe("edit");
    store.toggleSplit(t2.id);
    expect(store.getActiveTab()?.mode).toBe("split");

    store.closeTab(t2.id);
    expect(store.getActiveTab()?.id).toBe(t1.id);
  });
});
