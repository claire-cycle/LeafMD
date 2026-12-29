export type UnsavedChoice = "save" | "discard" | "cancel";

/**
 * Theme-aware 3-state confirmation modal ("保存" / "不保存" / "取消").
 * Pressing Escape or clicking the backdrop safely resolves to "cancel".
 */
export function showUnsavedConfirmModal(fileName: string): Promise<UnsavedChoice> {
  return new Promise((resolve) => {
    const backdrop = document.createElement("div");
    backdrop.className = "leaf-modal-backdrop";
    backdrop.setAttribute("role", "dialog");
    backdrop.setAttribute("aria-modal", "true");
    backdrop.setAttribute("aria-labelledby", "leaf-modal-title");

    const card = document.createElement("div");
    card.className = "leaf-modal-card";

    const title = document.createElement("h3");
    title.id = "leaf-modal-title";
    title.className = "leaf-modal-title";
    title.textContent = "保存更改？";

    const desc = document.createElement("p");
    desc.className = "leaf-modal-desc";
    desc.textContent = `文档「${fileName}」有未保存的修改。如果不保存，这些更改将会丢失。`;

    const actions = document.createElement("div");
    actions.className = "leaf-modal-actions";

    const cancelBtn = document.createElement("button");
    cancelBtn.type = "button";
    cancelBtn.className = "leaf-modal-btn";
    cancelBtn.textContent = "取消";

    const discardBtn = document.createElement("button");
    discardBtn.type = "button";
    discardBtn.className = "leaf-modal-btn danger";
    discardBtn.textContent = "不保存";

    const saveBtn = document.createElement("button");
    saveBtn.type = "button";
    saveBtn.className = "leaf-modal-btn primary";
    saveBtn.textContent = "保存";

    actions.appendChild(discardBtn);
    actions.appendChild(cancelBtn);
    actions.appendChild(saveBtn);

    card.appendChild(title);
    card.appendChild(desc);
    card.appendChild(actions);
    backdrop.appendChild(card);
    document.body.appendChild(backdrop);

    let settled = false;
    const finish = (choice: UnsavedChoice) => {
      if (settled) return;
      settled = true;
      window.removeEventListener("keydown", onKeyDown, true);
      backdrop.remove();
      resolve(choice);
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        e.stopPropagation();
        finish("cancel");
      } else if (e.key === "Enter") {
        e.preventDefault();
        e.stopPropagation();
        finish("save");
      }
    };

    window.addEventListener("keydown", onKeyDown, true);
    backdrop.addEventListener("click", (e) => {
      if (e.target === backdrop) finish("cancel");
    });
    cancelBtn.addEventListener("click", () => finish("cancel"));
    discardBtn.addEventListener("click", () => finish("discard"));
    saveBtn.addEventListener("click", () => finish("save"));

    saveBtn.focus();
  });
}
