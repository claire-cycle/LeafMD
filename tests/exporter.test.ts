import { describe, expect, it } from "vitest";
import { buildStandaloneHtml } from "../src/core/exporter";

describe("buildStandaloneHtml", () => {
  it("produces a self-contained HTML document with escaped title and optional KaTeX CSS", () => {
    const html = buildStandaloneHtml({
      title: 'Note <A & "B">',
      bodyHtml: "<h1>Hello</h1><p>World</p>",
      theme: "dark",
      katexCss: ".katex { font-size: 1em; }",
    });

    expect(html).toContain("<!doctype html>");
    expect(html).toContain('data-theme="dark"');
    expect(html).toContain("<title>Note &lt;A &amp; &quot;B&quot;&gt;</title>");
    expect(html).toContain('<style data-katex="true">.katex { font-size: 1em; }</style>');
    expect(html).toContain("<h1>Hello</h1><p>World</p>");
  });

  it("omits KaTeX style block when not provided", () => {
    const html = buildStandaloneHtml({
      title: "Plain",
      bodyHtml: "<p>Text</p>",
      theme: "light",
    });

    expect(html).not.toContain('data-katex="true"');
  });
});
