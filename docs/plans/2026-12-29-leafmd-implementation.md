# LeafMD Implementation Plan

> **For Agent:** Execute task-by-task with TDD, clean commits, and verification at each milestone.

**Goal:** Build **LeafMD**, an ultra-lightweight cross-platform Markdown reader & editor built on Tauri v2 + Vite + TypeScript with read-first instant launch, lazy-loaded CodeMirror 6 / KaTeX / Mermaid / highlight.js, multi-tab workspace, sidebar TOC & folder tree, local image support, and HTML/PDF export.

**Architecture:** Thin Rust Tauri v2 backend handling OS file I/O, atomic writes, single-instance CLI argument forwarding, directory tree enumeration, and clipboard image saving; zero-framework modular TypeScript frontend using three-tier lazy loading so opening a `.md` file in reading mode loads only the minimal core.

**Tech Stack:** Tauri v2 (Rust), Vite 6, TypeScript 5, `markdown-it`, `DOMPurify`, `highlight.js`, `katex`, `mermaid`, `CodeMirror 6`, `Vitest`.

---

## Task 0: Toolchain Setup (Rust + VS C++ Build Tools)
- Verify or install `rustup` (stable-x86_64-pc-windows-msvc) and Visual Studio C++ Build Tools (`Microsoft.VisualStudio.2022.BuildTools` with `VCTools` workload) on Windows.
- Verify `rustc --version`, `cargo --version`, and `link.exe` availability.

## Task 1: Project Scaffold (Tauri v2 + Vite + TypeScript + Vitest)
**Files:**
- Create: `package.json`, `tsconfig.json`, `vite.config.ts`, `vitest.config.ts`, `index.html`
- Create: `src-tauri/Cargo.toml`, `src-tauri/build.rs`, `src-tauri/tauri.conf.json`, `src-tauri/capabilities/default.json`, `src-tauri/src/lib.rs`, `src-tauri/src/main.rs`
- Create: `src-tauri/icons/*` (generated crisp LeafMD icon set)
- Verify: `pnpm test` runs cleanly and `cargo check --manifest-path src-tauri/Cargo.toml` succeeds.

## Task 2: Rust Backend — File I/O, Directory Tree, Clipboard Images & CLI Forwarding (TDD)
**Files:**
- Create: `src-tauri/src/fs_ops.rs` (read/write Markdown with UTF-8 BOM & CRLF preservation, atomic temp-file save, folder tree listing filtered/sorted for Markdown files, clipboard PNG save with timestamp & collision counter)
- Modify: `src-tauri/src/lib.rs` (Tauri commands, `tauri-plugin-single-instance`, `tauri-plugin-dialog`, startup CLI args state, `open-files` event)
- Test: Unit tests in `src-tauri/src/fs_ops.rs` run via `cargo test`.

## Task 3: Frontend Core — Markdown Pipeline, Sanitization, TOC & Relative Image Rewriting (TDD)
**Files:**
- Create: `src/core/markdown.ts` (GFM rendering, heading slug & TOC extraction, relative image rewriting, safe DOMPurify sanitization, code copy wrapper)
- Create: `src/core/lazyEnhancers.ts` (on-demand `highlight.js`, `katex`, `mermaid` post-processors with isolated error fallback)
- Test: `tests/markdown.test.ts` via `pnpm test`.

## Task 4: Frontend State — TabStore, Persistence & Recent Files (TDD)
**Files:**
- Create: `src/state/tabStore.ts` (multi-tab CRUD, active tab, view mode `read | split | edit`, dirty tracking, deduplication by canonical path)
- Create: `src/state/settingsStore.ts` (theme `system | light | dark`, sidebar state/width, recent files capped at 10)
- Test: `tests/tabStore.test.ts` via `pnpm test`.

## Task 5: Frontend Exporters — Standalone HTML & Print-Ready PDF (TDD)
**Files:**
- Create: `src/core/exporter.ts` (self-contained HTML document generator with embedded theme CSS, KaTeX CSS when needed, and rendered Mermaid SVGs; print trigger for PDF)
- Test: `tests/exporter.test.ts` via `pnpm test`.

## Task 6: Lazy-Loaded CodeMirror 6 Editor & Scroll Sync
**Files:**
- Create: `src/editor/codeEditor.ts` (dynamically imported CodeMirror 6 with Markdown language support, light/dark theme sync, formatting shortcuts, clipboard image paste handler)
- Create: `src/editor/scrollSync.ts` (proportional bidirectional scroll sync with feedback-loop guard)

## Task 7: Polished UI Shell, Styling, Lightbox & Desktop Wiring
**Files:**
- Create: `src/bridge/tauriBridge.ts` (typed wrappers over Tauri `invoke`, `listen`, `dialog`, `convertFileSrc`, with graceful browser-dev fallback)
- Create: `src/styles/tokens.css`, `src/styles/app.css`, `src/styles/markdown.css`, `src/styles/print.css`
- Create: `src/ui/tabBar.ts`, `src/ui/toolbar.ts`, `src/ui/sidebar.ts`, `src/ui/welcome.ts`, `src/ui/lightbox.ts`, `src/main.ts`
- Features: Drag-and-drop `.md` files onto window, unsaved close confirmation (tab & window close), keyboard shortcuts (`Ctrl+E`, `Ctrl+\`, `Ctrl+S`, `Ctrl+O`, `Ctrl+N`, `Ctrl+W`, `Alt+B`, `Ctrl+B`), image zoom lightbox, responsive split divider drag.

## Task 8: Verification, Sample Document & Release Build
- Run full `pnpm test`, `pnpm typecheck`, `cargo test`.
- Build production binary with `pnpm tauri build`.
- Create a comprehensive sample Markdown test file (GFM tables, code blocks, KaTeX, Mermaid, local image) and verify startup speed, bundle size, and all core interactions.
