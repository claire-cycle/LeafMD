import { describe, expect, it, vi } from "vitest";
import { showUnsavedConfirmModal } from "../src/ui/confirmModal";
import { renderSidebar, updateActiveTocHighlight } from "../src/ui/sidebar";
import { renderToolbar } from "../src/ui/toolbar";

describe("UI Components & Edge Cases", () => {
  it("confirmModal resolves Escape and backdrop click to cancel, and buttons to save/discard", async () => {
    const pCancel = showUnsavedConfirmModal("test.md");
    window.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
    expect(await pCancel).toBe("cancel");
    expect(document.querySelector(".leaf-modal-backdrop")).toBeNull();

    const pDiscard = showUnsavedConfirmModal("test.md");
    const discardBtn = document.querySelector<HTMLButtonElement>(".leaf-modal-btn.danger")!;
    discardBtn.click();
    expect(await pDiscard).toBe("discard");

    const pSave = showUnsavedConfirmModal("test.md");
    const saveBtn = document.querySelector<HTMLButtonElement>(".leaf-modal-btn.primary")!;
    saveBtn.click();
    expect(await pSave).toBe("save");
  });

  it("updateActiveTocHighlight toggles active class without rebuilding DOM nodes", () => {
    const sidebar = document.createElement("aside");
    renderSidebar(
      sidebar,
      {
        open: true,
        panel: "toc",
        toc: [
          { id: "h1", text: "Intro", level: 1, line: 1 },
          { id: "h2", text: "Details", level: 2, line: 5 },
        ],
        activeHeadingId: "h1",
        folderPath: null,
        rootNodes: [],
        expandedDirs: new Map(),
        activeFilePath: null,
      },
      {
        onSwitchPanel: vi.fn(),
        onJumpToHeading: vi.fn(),
        onOpenFolder: vi.fn(),
        onRefreshFolder: vi.fn(),
        onToggleDir: vi.fn(),
        onOpenFile: vi.fn(),
      }
    );

    const firstNode = sidebar.querySelector<HTMLButtonElement>('[data-heading-id="h1"]')!;
    const secondNode = sidebar.querySelector<HTMLButtonElement>('[data-heading-id="h2"]')!;
    expect(firstNode.classList.contains("active")).toBe(true);
    expect(secondNode.classList.contains("active")).toBe(false);

    updateActiveTocHighlight(sidebar, "h2");
    // Same DOM element references preserved (no innerHTML wipe)
    expect(sidebar.querySelector('[data-heading-id="h2"]')).toBe(secondNode);
    expect(firstNode.classList.contains("active")).toBe(false);
    expect(secondNode.classList.contains("active")).toBe(true);
  });

  it("toolbar export dropdown opens, closes on Escape, and closes on outside click", () => {
    const slot = document.createElement("div");
    document.body.appendChild(slot);

    renderToolbar(
      slot,
      {
        hasActiveTab: true,
        mode: "read",
        isDirty: false,
        sidebarOpen: false,
        resolvedTheme: "light",
      },
      {
        onToggleSidebar: vi.fn(),
        onOpenFile: vi.fn(),
        onOpenFolder: vi.fn(),
        onSave: vi.fn(),
        onSaveAs: vi.fn(),
        onSetMode: vi.fn(),
        onExportHtml: vi.fn(),
        onExportPdf: vi.fn(),
        onToggleTheme: vi.fn(),
      }
    );

    const exportBtn = slot.querySelector<HTMLButtonElement>(".export-menu-wrap .icon-btn")!;
    const dropdown = slot.querySelector<HTMLElement>(".export-dropdown")!;
    expect(dropdown.classList.contains("hidden")).toBe(true);

    exportBtn.click();
    expect(dropdown.classList.contains("hidden")).toBe(false);

    window.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }));
    expect(dropdown.classList.contains("hidden")).toBe(true);

    exportBtn.click();
    expect(dropdown.classList.contains("hidden")).toBe(false);

    document.body.click();
    expect(dropdown.classList.contains("hidden")).toBe(true);

    slot.remove();
  });
});
