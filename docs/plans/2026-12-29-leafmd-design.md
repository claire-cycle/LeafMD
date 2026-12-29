# LeafMD Design Document

**Date:** 2026-12-29
**Product Name:** LeafMD (轻叶 Markdown)
**Goal:** Build an ultra-lightweight, fast-starting, cross-platform Markdown reader and editor that opens `.md` files instantaneously in reading mode and switches seamlessly into editing or split live-preview mode.

---

## 1. Core Requirements

- **Primary workflow (Read-first + 1-click Edit / Split):**
  - Double-clicking a `.md` file opens immediately in clean reading mode (similar to `mdview`).
  - Pressing `Ctrl+E` (or clicking the toolbar toggle) switches to Edit mode; `Ctrl+\` switches to Split mode (source on the left, live preview on the right).
  - Changes save cleanly back to disk with `Ctrl+S` (atomic write).
- **Cross-platform:** Single codebase targeting Windows, macOS, and Linux via system WebView.
- **MVP feature set:**
  - Full GFM rendering (tables, task lists, strikethrough, autolinks, footnotes/alerts) + syntax highlighting + collapsible TOC outline + Light/Dark theme toggle (auto-follows OS by default).
  - On-demand KaTeX math formulas (`$...$`, `$$...$$`) and Mermaid diagrams (```` ```mermaid ````).
  - Multi-tab workspace + collapsible left sidebar switching between **TOC Outline** and **Folder File Tree**.
  - Local relative image rendering (`./assets/...`), clipboard image paste-to-save (`./assets/img-YYYYMMDD-HHmmss.png`), and Export to standalone single-file HTML / vector PDF.

---

## 2. Architecture & Performance Strategy

### 2.1 Tech Stack
- **Desktop host:** Tauri v2 (Rust backend + OS-native WebView: Edge WebView2 on Windows, WKWebView on macOS, WebKitGTK on Linux).
- **Frontend:** Vite + TypeScript + Vanilla modular DOM (no heavy UI framework overhead).
- **Rendering:** `markdown-it` + GFM extensions + DOMPurify-equivalent HTML sanitization.
- **On-demand plugins:**
  - `highlight.js` (dynamic language loading only when fenced code blocks exist).
  - `katex` (dynamically imported only when math delimiters are detected).
  - `mermaid` (dynamically imported only when `mermaid` fenced blocks exist).
- **Editor:** `CodeMirror 6` (dynamically imported only when entering Split or Edit mode — zero editor JS cost during pure reading!).

### 2.2 Three-Tier Lazy Loading for Instant Startup
1. **Tier 1 — Cold Start (< 50ms frontend boot):** App shell, TabStore, `markdown-it` core, theme CSS. Text appears immediately.
2. **Tier 2 — Content-Triggered:** Code highlighting, KaTeX, and Mermaid load asynchronously only when the opened document contains them.
3. **Tier 3 — Interaction-Triggered:** CodeMirror 6 loads only on the first switch to Edit or Split mode (~100ms once, instant thereafter).

### 2.3 Native Host Integration (Rust)
- **CLI & File Association:** Startup args (`std::env::args`) capture double-clicked `.md` paths and expose them to the frontend on boot.
- **Single-Instance Multi-Tab (`tauri-plugin-single-instance`):** Double-clicking another `.md` file while LeafMD is already running focuses the existing window and emits an `open-files` event so it opens in a new tab instead of spawning a duplicate process.
- **Asset Protocol:** Local images resolve safely via Tauri's `asset://` protocol (`convertFileSrc`) without Base64 memory bloat.

---

## 3. UI Layout & Core Data Flows

### 3.1 Layout Structure
- **Top Bar:**
  - Left: Multi-tab strip (`TabBar`) showing filename, dirty dot (`●`), middle-click close, drag-and-drop `.md` support, and `+` new document button.
  - Right: Compact toolbar with mode segmented control (`阅读 / 分屏 / 编辑`), sidebar toggle (`Ctrl+B`), Open File / Open Folder, Export (`HTML / PDF`), and Theme toggle.
- **Collapsible Left Sidebar (`Ctrl+B`):**
  - Two tabs: **TOC Outline** (live heading tree with scroll-spy highlight & smooth jump) and **Folder Tree** (lazy directory listing highlighting `.md`/`.markdown` files).
- **Main Content Area:**
  - **Read mode:** Centered editorial column (~780px), copy-code button, image lightbox zoom on click.
  - **Split mode (`Ctrl+\`):** Resizable split pane — CodeMirror 6 on the left, debounced (120ms) live preview on the right, proportional bidirectional scroll sync.
  - **Edit mode (`Ctrl+E`):** Full-width CodeMirror 6 with Markdown formatting shortcuts (`Ctrl+B` bold inside editor or `Ctrl+Shift+B` for sidebar — note: we resolve shortcut conflict cleanly: `Ctrl+Shift+B` or `F9` / sidebar button vs `Ctrl+B` when reading/editing: specifically `Ctrl+/` or `Alt+B` or `Ctrl+Shift+L`? Standard VS Code / Obsidian convention: `Ctrl+\` split, `Ctrl+E` edit/read toggle, `Ctrl+Shift+E` or `Ctrl+B` sidebar toggle when not focused in editor, or `Ctrl+B` bold in editor & `Ctrl+Shift+S`/icon for sidebar — let's standardize: `Ctrl+B` toggles sidebar globally, while Markdown bold uses `Ctrl+Shift+B` or toolbar, OR `Ctrl+B` bold inside CodeMirror and `Ctrl+Shift+B` toggles sidebar. Better yet: `Ctrl+\` split, `Ctrl+E` toggle Read/Edit, `Ctrl+Shift+L` or `Ctrl+1`? Actually in VS Code `Ctrl+B` toggles sidebar and `Ctrl+Shift+B` is build; in Markdown editors `Ctrl+B` is bold. Let's make `Ctrl+B` toggle sidebar in Read mode and toggle **Bold** when cursor is inside the editor, plus `Alt+B` always toggles sidebar anywhere!).

### 3.2 Key Data Flows
- **Open & Save:** File path -> Rust `read_markdown_file` (handles UTF-8, strips BOM, normalizes display while remembering original EOL `\r\n` vs `\n`) -> `TabStore` -> Renderer. Editing marks `isDirty = true`; `Ctrl+S` calls Rust `write_markdown_file` (atomic temp-file + rename).
- **Local Images:**
  - *Read:* Relative `src` (e.g. `./assets/pic.png`) resolves against the current document's parent directory via Rust/path utility and converts via `convertFileSrc`.
  - *Paste:* `Ctrl+V` with image data in editor -> frontend reads clipboard PNG/image bytes -> calls Rust `save_clipboard_image(doc_path, bytes)` -> saves to `<doc_dir>/assets/img-YYYYMMDD-HHmmss.png` -> inserts `![](assets/img-YYYYMMDD-HHmmss.png)` at cursor.
- **Export:**
  - *Standalone HTML:* Serializes rendered HTML + inlined typography CSS + KaTeX CSS (if used) + rendered Mermaid SVGs into a single self-contained `.html` file via native Save Dialog.
  - *PDF:* Dedicated `@media print` stylesheet hides chrome, preserves code backgrounds and clean page breaks, and invokes `window.print()`.

---

## 4. Persistence, Error Handling & Verification

### 4.1 Lightweight Persistence
- Persisted via `localStorage`: theme (`system | light | dark`), sidebar open/width/active-panel, recent files list (max 10, shown on Welcome screen).

### 4.2 Safety & Error Handling
- **Unsaved changes guard:** Closing a dirty tab or the window prompts native confirmation (`Save / Don't Save / Cancel`). Saving an untitled tab triggers `Save As`.
- **Atomic file writes:** Write to sibling temp file and rename to prevent corruption on crash.
- **Isolated render failures:** Invalid KaTeX or Mermaid syntax renders a localized inline error card with raw source rather than crashing the document.
- **Broken images:** Displays graceful fallback badge with the unresolved relative path.
- **Untitled clipboard paste:** Prompts user to save the document first so the relative `assets/` directory exists.
- **XSS sanitization:** Rendered HTML passes through `DOMPurify` (configured to allow safe GFM tags, KaTeX MathML/HTML, and Mermaid SVG while blocking `<script>` and inline event handlers).

### 4.3 Testing Strategy
- **Rust unit tests (`cargo test`):** Atomic file read/write, BOM & CRLF preservation, directory tree listing & Markdown filtering, clipboard image naming & collision avoidance, path resolution.
- **Frontend unit tests (`Vitest`):** Markdown/GFM rendering & XSS sanitization, TOC heading extraction & slug uniqueness, relative image URL rewriting, `TabStore` lifecycle & dirty-state transitions, standalone HTML exporter output.
- **Build & desktop verification:** Build Windows `.exe` / installer, verify cold-start speed, bundle size, single-instance double-click open, split scroll sync, KaTeX/Mermaid rendering, image paste, and HTML/PDF export.
