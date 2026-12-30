# MicaMD（云母 Markdown）

[![License: MIT](https://img.shields.io/badge/License-MIT-1f6f50.svg)](./LICENSE)
[![CI](https://github.com/claire-cycle/MicaMD/actions/workflows/ci.yml/badge.svg)](https://github.com/claire-cycle/MicaMD/actions/workflows/ci.yml)
[![Tauri v2](https://img.shields.io/badge/Tauri-v2-24C8DB.svg)](https://v2.tauri.app/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6.svg)](https://www.typescriptlang.org/)
[![Platform](https://img.shields.io/badge/Platform-Windows%20%7C%20macOS%20%7C%20Linux-5c574f.svg)](#跨平台构建)

> **薄如云母 · 秒开阅读 · 随时编辑**
> 一款面向日常文档查看与轻量编辑的超轻量跨平台 Markdown 桌面软件。

代码编辑器启动太慢、Electron 应用动辄几百兆，而很多超轻量 Markdown 阅读器不支持免费编辑。**MicaMD** 基于 **Tauri v2 + 系统原生 WebView + 极简无框架 TypeScript + 按需懒加载 CodeMirror 6**，在保持双击秒开与极小体积的同时，提供完整的阅读、分屏编辑、公式/流程图渲染与离线导出能力。

---

## 为什么选择 MicaMD？

| 指标 | MicaMD（实测） |
| --- | --- |
| Windows 单文件便携版体积 | **~5.5 MB**（已内置全部离线前端资源、KaTeX 字体、Mermaid、highlight.js 与 CodeMirror 6） |
| 首屏冷启动核心 JS | **~70 KB (gzip)**（纯阅读模式零编辑器开销） |
| 主进程内存占用 | **~29 MB** |
| 授权方式 | **完全免费 · MIT 开源** |

---

## 核心特性

### 1. 阅读优先，一键切换编辑与分屏
- **三态无缝切换**：默认纯净阅读视图（居中舒适版心），按 `Ctrl+E` 切入专注编辑，按 `Ctrl+\` 开启双栏实时预览。
- **丝滑双向滚动同步**：分屏模式下无论滑动编辑区还是预览区都即时跟手，支持拖拽中间分割线自由调整比例。
- **独立标签隔离**：支持多标签页与 `Ctrl+Tab` 快捷切换；每个标签独立维护撤销栈（`Ctrl+Z`）、光标选区与滚动位置。
- **单实例文件关联**：已打开窗口时再双击新的 `.md` 文件，自动聚焦已有窗口并在新标签打开；支持直接将 `.md` 文件拖入窗口。

### 2. 三层按需懒加载架构
```mermaid
flowchart LR
  A[打开 .md 文件] --> B[Tier 1 首屏必载<br/>外壳 + markdown-it + 主题<br/>~70 KB gzip]
  B -->|检测到代码块 / 公式 / 图表| C[Tier 2 内容按需加载<br/>highlight.js / KaTeX / Mermaid]
  B -->|按下 Ctrl+E 或 Ctrl+反斜杠| D[Tier 3 交互按需加载<br/>CodeMirror 6 编辑器]
```
- 打开普通笔记时完全不加载编辑器、KaTeX 与 Mermaid，确保毫秒级首屏呈现。

### 3. 完整 Markdown 渲染与本地图片闭环
- **GFM 完整支持**：表格、任务清单、代码块语法高亮与一键复制、外链安全打开、HTML 内容 `DOMPurify` 安全净化。
- **数学公式与图表**：支持行内 `$...$` 与块级 `$$...$$`（KaTeX），支持 `mermaid` 流程图/时序图等矢量渲染；单块语法错误隔离提示，不阻塞整篇文档。
- **本地图片闭环**：支持相对路径（含中文/空格编码）与 Windows 绝对路径图片渲染、点击灯箱放大预览、失效图片占位提示；编辑时按 `Ctrl+V` 粘贴剪贴板截图，自动保存至同级 `./assets/img-YYYYMMDD-HHmmss.png` 并插入引用。

### 4. 侧边栏、主题与防丢稿安全
- **可折叠可拖拽侧边栏**：自由切换 **目录大纲（TOC 实时高亮，阅读/编辑模式均可点击跳转）** 与 **文件夹目录树（按需懒展开、支持刷新）**，侧边栏宽度可拖拽调节并自动持久化。
- **温润纸感 / 墨砚深色双主题**：默认跟随系统主题，支持一键切换，同步切换 Windows 原生窗口标题栏深浅色与自定义暗色滚动条。
- **原子保存与防丢稿保护**：采用「临时文件写入 + 原子替换」策略，完整保留原文件 UTF-8 BOM 与 `CRLF / LF` 换行符；关闭未保存标签或窗口时弹出三态确认框（`保存 / 不保存 / 取消`）。
- **离线导出**：
  - **导出独立 HTML**：内联样式、KaTeX CSS、Mermaid 矢量 SVG 及本地图片（Base64 Data URI，单图 ≤ 5MB），单文件离线分享完整可见。
  - **导出 / 打印 PDF**：内置专用 `@media print` 排版样式，自动隐藏顶栏/边栏并优化分页与代码背景。

---

## 快捷键一览

### 全局与文档操作
| 快捷键 | 功能 |
| --- | --- |
| `Ctrl + O` | 打开本地 Markdown 文件（支持多选） |
| `Ctrl + N` | 新建空白文档 |
| `Ctrl + S` | 保存当前文档 |
| `Ctrl + Shift + S` | 另存为 Markdown 文件 |
| `Ctrl + W` | 关闭当前标签页 |
| `Ctrl + Tab` / `Ctrl + Shift + Tab` | 在已打开的标签页之间切换 |
| `Ctrl + E` | 切换「阅读 / 编辑」模式 |
| `Ctrl + \` | 切换「分屏实时预览」 |
| `Alt + B`（阅读模式下亦支持 `Ctrl + B`） | 展开 / 收起左侧边栏 |

### 编辑器内快捷排版
| 快捷键 | 功能 |
| --- | --- |
| `Ctrl + B` | 加粗（`**文本**`） |
| `Ctrl + I` | 斜体（`*文本*`） |
| `Ctrl + \`` | 行内代码（`` `code` ``） |
| `Ctrl + K` | 插入链接（`[链接文字](https://)`） |
| `Ctrl + V` | 粘贴剪贴板截图并自动保存至 `./assets/` |

---

## 快速开始与跨平台构建

### 环境要求
- **Node.js** `>= 20`（推荐 22/24）
- **Rust** `stable` 工具链（`rustc` + `cargo`）
- **平台系统依赖**（遵循 [Tauri v2 官方环境要求](https://v2.tauri.app/start/prerequisites/)）：
  - **Windows**：Edge WebView2（Windows 10/11 通常已自带）+ Visual Studio C++ Build Tools
  - **macOS**：Xcode Command Line Tools
  - **Linux**：`webkit2gtk`、`libayatana-appindicator` 等基础开发包

### 安装依赖与本地开发
```bash
# 1. 安装前端与 Tauri CLI 依赖
npm install

# 2. 启动桌面开发模式（支持前端热更新）
npx tauri dev
```

### 打包发布版
```bash
# 构建当前平台的安装包（Windows NSIS/MSI、macOS DMG/App、Linux AppImage/Deb）
npx tauri build

# 仅编译独立便携可执行文件（跳过安装器打包）
npx tauri build --no-bundle
```
Windows 便携版输出路径：`src-tauri/target/release/micamd.exe`。

### 自动构建三端 Release 安装包（GitHub Actions）
仓库已内置 [CI](.github/workflows/ci.yml) 与 [Release](.github/workflows/release.yml) 工作流：
- 推送任意 `v*` 标签（例如 `git tag v0.1.1 && git push origin v0.1.1`），或在 GitHub 仓库的 **Actions → Release → Run workflow** 中手动触发，即可自动完成测试并构建上传全平台安装包：
  - **Windows x64**：NSIS 安装包（`-setup.exe`）、MSI 安装包、独立便携版（`-portable.exe`）
  - **macOS**：Apple Silicon（`aarch64`）与 Intel（`x64`）`.dmg` 安装包
  - **Linux x64**：`.AppImage`、`.deb`、`.rpm`

### 设为 Windows 默认 `.md` 打开方式（免管理员权限）
项目内置了用户级注册表关联脚本 [scripts/associate-md.ps1](./scripts/associate-md.ps1)，可将 `.md` / `.markdown` / `.mdown` / `.mkd` 关联到 MicaMD：

```powershell
# 使用默认构建路径
powershell -ExecutionPolicy Bypass -File .\scripts\associate-md.ps1

# 或指定你复制存放 micamd.exe 的自定义路径
powershell -ExecutionPolicy Bypass -File .\scripts\associate-md.ps1 -ExePath "D:\Tools\MicaMD\micamd.exe"
```

---

## 测试与质量验证

```bash
# 运行前端单元测试与 UI 集成测试（Vitest）
npm test

# TypeScript 严格类型检查
npm run typecheck

# 运行 Rust 后端单元测试（文件原子读写、BOM/CRLF、目录树、剪贴板图片、CLI 路径解析、图片内联编码）
cargo test --manifest-path src-tauri/Cargo.toml
```

---

## 项目结构

```text
micamd/
├── src/                        # 前端源码（Vite + TypeScript）
│   ├── bridge/tauriBridge.ts   # Tauri IPC、原生对话框、图片路径解析与事件监听
│   ├── core/
│   │   ├── markdown.ts         # GFM 渲染、数学公式保护、TOC 提取与 DOMPurify 净化
│   │   ├── lazyEnhancers.ts    # highlight.js / KaTeX / Mermaid 按需懒加载渲染器
│   │   └── exporter.ts         # 单文件独立 HTML 导出拼装
│   ├── editor/
│   │   ├── codeEditor.ts       # 按需加载的 CodeMirror 6（独立多标签 EditorState）
│   │   └── scrollSync.ts       # 零延迟双向比例滚动同步
│   ├── state/                  # TabStore（细粒度订阅）与 SettingsStore（轻量持久化）
│   ├── styles/                 # 纸感/墨砚主题令牌、应用样式、排版与打印样式
│   ├── ui/                     # 标签栏、工具栏、侧边栏、欢迎页、灯箱、三态确认弹窗
│   └── main.ts                 # 应用装配与主控逻辑
├── src-tauri/                  # Rust 原生宿主层（Tauri v2）
│   ├── src/lib.rs              # Tauri 命令注册、单实例唤醒、原生标题栏主题同步
│   ├── src/fs_ops.rs           # 原子文件读写、BOM/CRLF 保留、目录树、剪贴板存图、图片 Base64
│   └── tauri.conf.json         # 窗口、asset 协议与跨平台文件关联配置
├── tests/                      # Vitest 单元测试与 UI 集成测试
├── samples/                    # 内置验收示例文档与本地示例图
└── scripts/                    # Windows `.md` 文件关联脚本
```

---

## 参与贡献

欢迎通过 Issue 反馈问题或提交 Pull Request 共同完善 MicaMD：
1. Fork 本仓库并创建特性分支（`git checkout -b feat/your-feature`）
2. 提交变更前请确保 `npm test`、`npm run typecheck` 和 `cargo test --manifest-path src-tauri/Cargo.toml` 全部通过
3. 发起 Pull Request 并简述修改动机与验证方式

## 开源协议

本项目基于 [MIT License](./LICENSE) 开源，你可以自由使用、修改与分发。
