# LeafMD 功能验收示例文档

这是一份用于验证 **LeafMD** 各项渲染与编辑能力的示例文档。

## 1. 本地相对路径图片

![LeafMD 本地相对路径图示](./assets/leaf-preview.svg)

## 2. GFM 表格与任务清单

| 维度 | LeafMD | 传统 Electron 编辑器 |
| --- | --- | --- |
| 渲染引擎 | 系统原生 WebView | 内置 Chromium |
| 阅读模式编辑器开销 | 零加载（按需懒加载） | 启动即全量加载 |
| 编辑收费 | 完全免费开源 | — |

- [x] GFM 表格渲染
- [x] 本地相对路径图片解析
- [x] 亮色纸感 / 深色墨砚主题切换
- [ ] 尝试按 `Ctrl+\` 进入分屏实时编辑

## 3. 数学公式（KaTeX）

行内公式：高斯分布密度函数 $f(x) = \frac{1}{\sigma\sqrt{2\pi}} e^{-\frac{1}{2}(\frac{x-\mu}{\sigma})^2}$。

独立公式块：

$$
\sum_{n=1}^{\infty} \frac{1}{n^2} = \frac{\pi^2}{6}
$$

## 4. 流程图（Mermaid）

```mermaid
flowchart TD
  Start[打开 Markdown] --> Read[毫秒级阅读视图]
  Read --> Edit[按 Ctrl+E 编辑]
  Read --> Split[按 Ctrl+反斜杠 分屏]
  Edit --> Save[Ctrl+S 原子保存]
  Split --> Save
```

## 5. 代码块语法高亮与复制

```rust
pub fn hello_leafmd(name: &str) -> String {
    format!("Welcome to LeafMD, {}!", name)
}
```
