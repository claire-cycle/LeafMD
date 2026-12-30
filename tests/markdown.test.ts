import { describe, expect, it } from "vitest";
import {
  isLocalFilesystemImageUrl,
  isRelativeResourceUrl,
  isWindowsAbsolutePath,
  renderMarkdown,
} from "../src/core/markdown";
import { resolveLocalImagePath } from "../src/bridge/tauriBridge";

describe("renderMarkdown", () => {
  it("renders GFM tables, task lists, and extracts deduplicated TOC with line numbers", () => {
    const md = [
      "# 项目概述",
      "",
      "## 功能列表",
      "- [x] 极速阅读",
      "- [ ] 分屏编辑",
      "",
      "| 列1 | 列2 |",
      "| --- | --- |",
      "| A | B |",
      "",
      "## 功能列表",
    ].join("\n");

    const res = renderMarkdown(md);
    expect(res.toc).toEqual([
      { id: "项目概述", text: "项目概述", level: 1, line: 1 },
      { id: "功能列表", text: "功能列表", level: 2, line: 3 },
      { id: "功能列表-2", text: "功能列表", level: 2, line: 11 },
    ]);
    expect(res.html).toContain('id="功能列表-2"');
    expect(res.html).toContain('type="checkbox"');
    expect(res.html).toContain("<table>");
    expect(res.hasCodeBlocks).toBe(false);
    expect(res.hasMath).toBe(false);
    expect(res.hasMermaid).toBe(false);
  });

  it("detects math without mangling underscores/angle-brackets and preserves mermaid arrows", () => {
    const md = [
      "行内公式 $a_1 < b_2 + c_3$ 与普通价格 $5 到 $10。",
      "",
      "$$",
      "E = mc^2",
      "$$",
      "",
      "```mermaid",
      "graph LR",
      "  A --> B",
      "```",
      "",
      "```ts",
      "const x = 1;",
      "```",
    ].join("\n");

    const res = renderMarkdown(md);
    expect(res.hasMath).toBe(true);
    expect(res.hasMermaid).toBe(true);
    expect(res.hasCodeBlocks).toBe(true);
    expect(res.html).toContain('<code class="mica-math-source">a_1 &lt; b_2 + c_3</code>');
    expect(res.html).toContain('<code class="mica-math-source">E = mc^2</code>');
    expect(res.html).toContain("普通价格 $5 到 $10");
    expect(res.html).toContain('class="mica-mermaid"');
    expect(res.html).toContain("A --&gt; B");
    expect(res.html).toContain("mica-copy-btn");
  });

  it("rewrites relative and Windows absolute image URLs while preserving remote URLs", () => {
    const md =
      "![local](./assets/pic.png) ![win](C:\\img\\a.png) ![remote](https://example.com/a.png)";
    const res = renderMarkdown(md, {
      resolveImageSrc: (src) => `asset://local/${decodeURIComponent(src).replace(/\\/g, "/")}`,
    });

    expect(res.html).toContain('src="asset://local/./assets/pic.png"');
    expect(res.html).toContain('data-original-src="./assets/pic.png"');
    expect(res.html).toContain('src="asset://local/C:/img/a.png"');
    expect(res.html).toContain('src="https://example.com/a.png"');
    expect(isRelativeResourceUrl("./a.png")).toBe(true);
    expect(isWindowsAbsolutePath("C:\\img\\a.png")).toBe(true);
    expect(isLocalFilesystemImageUrl("C:/img/a.png")).toBe(true);
    expect(isLocalFilesystemImageUrl("https://a.com/x.png")).toBe(false);
    expect(isLocalFilesystemImageUrl("data:image/png;base64,abc")).toBe(false);
  });

  it("decodes URI-encoded spaces/Chinese and strips query/hash in resolveLocalImagePath", () => {
    expect(resolveLocalImagePath("C:\\Docs\\notes", "./assets/%E6%B5%8B%E8%AF%95%201.png?v=2#top")).toBe(
      "C:/Docs/notes/assets/测试 1.png"
    );
    expect(resolveLocalImagePath("C:\\Docs\\notes", "../shared/pic.svg")).toBe(
      "C:/Docs/shared/pic.svg"
    );
    expect(resolveLocalImagePath(null, "D:\\Images\\a%20b.png")).toBe("D:/Images/a b.png");
  });

  it("sanitizes malicious scripts and inline event handlers", () => {
    const md = `# Safe\n\n<script>alert('xss')</script><img src="x" onerror="alert(1)">`;
    const res = renderMarkdown(md);
    expect(res.html).not.toContain("<script>");
    expect(res.html).not.toContain("onerror");
  });
});
