# LeafMD（轻叶 Markdown）

超轻量、跨平台、阅读优先的 Markdown 文档阅读与编辑软件，基于 **Tauri v2 + TypeScript + CodeMirror 6** 构建。

## 核心特性

- **阅读优先 + 一键编辑/分屏**：双击 `.md` 文件秒开纯净阅读视图；按 `Ctrl+E` 切换编辑，按 `Ctrl+\` 开启双栏实时预览与双向滚动同步。
- **三层按需懒加载**：纯阅读模式零编辑器开销；语法高亮（highlight.js）、数学公式（KaTeX）、流程图（Mermaid）仅在文档包含对应内容时按需加载。
- **多标签与侧边栏**：支持单实例多标签（再双击新 `.md` 自动在新标签打开）、可折叠目录大纲（TOC）与文件夹目录树。
- **本地图片闭环**：支持相对路径本地图片渲染、点击灯箱放大预览，编辑时 `Ctrl+V` 粘贴截图自动保存至 `./assets/`。
- **离线导出**：支持导出单文件独立 HTML 与专用打印排版的矢量 PDF。

## 常用快捷键

| 快捷键 | 功能 |
| --- | --- |
| `Ctrl+O` | 打开本地 Markdown 文件 |
| `Ctrl+N` | 新建文档 |
| `Ctrl+S` | 保存当前文档 |
| `Ctrl+W` | 关闭当前标签页 |
| `Ctrl+E` | 切换「阅读 / 编辑」模式 |
| `Ctrl+\` | 切换「分屏实时预览」 |
| `Alt+B` | 展开 / 收起侧边栏 |

## 开发与构建

```bash
npm install
npm test
npm run typecheck
npx tauri dev
npx tauri build
```
