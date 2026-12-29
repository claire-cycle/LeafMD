import { describe, expect, it } from "vitest";
import { isRelativeResourceUrl, renderMarkdown } from "../src/core/markdown";

describe("renderMarkdown", () => {
  it("renders GFM tables, task lists, and extracts deduplicated TOC", () => {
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
      { id: "项目概述", text: "项目概述", level: 1 },
      { id: "功能列表", text: "功能列表", level: 2 },
      { id: "功能列表-2", text: "功能列表", level: 2 },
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
    expect(res.html).toContain('<code class="leaf-math-source">a_1 &lt; b_2 + c_3</code>');
    expect(res.html).toContain('<code class="leaf-math-source">E = mc^2</code>');
    expect(res.html).toContain("普通价格 $5 到 $10");
    expect(res.html).toContain('class="leaf-mermaid"');
    expect(res.html).toContain("A --&gt; B");
    expect(res.html).toContain("leaf-copy-btn");
  });

  it("rewrites only relative image URLs and preserves data-original-src", () => {
    const md = "![local](./assets/pic.png) ![remote](https://example.com/a.png)";
    const res = renderMarkdown(md, {
      resolveImageSrc: (src) => `asset://local/${src}`,
    });

    expect(res.html).toContain('src="asset://local/./assets/pic.png"');
    expect(res.html).toContain('data-original-src="./assets/pic.png"');
    expect(res.html).toContain('src="https://example.com/a.png"');
    expect(isRelativeResourceUrl("./a.png")).toBe(true);
    expect(isRelativeResourceUrl("https://a.com/x.png")).toBe(false);
    expect(isRelativeResourceUrl("data:image/png;base64,abc")).toBe(false);
  });

  it("sanitizes malicious scripts and inline event handlers", () => {
    const md = `# Safe\n\n<script>alert('xss')</script><img src="x" onerror="alert(1)">`;
    const res = renderMarkdown(md);
    expect(res.html).not.toContain("<script>");
    expect(res.html).not.toContain("onerror");
  });
});
