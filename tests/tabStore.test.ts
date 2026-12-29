import { describe, expect, it } from "vitest";
import { TabStore, type TabChangeReason } from "../src/state/tabStore";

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

  it("emits granular reasons so typing does not trigger full structural re-renders", () => {
    const store = new TabStore();
    const reasons: TabChangeReason[] = [];
    store.subscribe((r) => reasons.push(r));

    const tab = store.openDocument({
      path: "/tmp/a.md",
      dir: "/tmp",
      name: "a.md",
      content: "initial",
    });
    expect(reasons).toEqual(["structure"]);

    // First edit flips isDirty false -> true
    store.updateContent(tab.id, "changed");
    // Subsequent edits while already dirty emit "content" only
    store.updateContent(tab.id, "changed more");
    // Reverting flips isDirty true -> false
    store.updateContent(tab.id, "initial");

    expect(reasons).toEqual(["structure", "dirty", "content", "dirty"]);
    expect(store.getActiveTab()?.isDirty).toBe(false);

    store.updateContent(tab.id, "saved-v2");
    store.markSaved(tab.id);
    expect(store.getActiveTab()?.isDirty).toBe(false);
    expect(store.getActiveTab()?.savedContent).toBe("saved-v2");
  });

  it("toggles read/edit/split modes, cycles tabs, persists scrollTop, and updates active tab on close", () => {
    const store = new TabStore();
    const t1 = store.createUntitled();
    const t2 = store.openDocument({
      path: "/docs/b.md",
      dir: "/docs",
      name: "b.md",
      content: "# B",
    });
    const t3 = store.openDocument({
      path: "/docs/c.md",
      dir: "/docs",
      name: "c.md",
      content: "# C",
    });

    expect(t1.mode).toBe("split");
    expect(t2.mode).toBe("read");
    expect(store.getActiveTab()?.id).toBe(t3.id);

    store.cycleActiveTab(1);
    expect(store.getActiveTab()?.id).toBe(t1.id);
    store.cycleActiveTab(-1);
    expect(store.getActiveTab()?.id).toBe(t3.id);

    store.setScrollTop(t3.id, 420);
    expect(store.getTabById(t3.id)?.scrollTop).toBe(420);
    store.setScrollTop(t3.id, -50);
    expect(store.getTabById(t3.id)?.scrollTop).toBe(0);

    store.toggleReadEdit(t3.id);
    expect(store.getActiveTab()?.mode).toBe("edit");
    store.toggleSplit(t3.id);
    expect(store.getActiveTab()?.mode).toBe("split");

    store.closeTab(t3.id);
    expect(store.getActiveTab()?.id).toBe(t2.id);
  });
});
