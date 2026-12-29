export interface ExportHtmlOptions {
  title: string;
  bodyHtml: string;
  theme: "light" | "dark";
  katexCss?: string;
}

function escapeHtmlText(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

const STANDALONE_CSS = `
:root {
  --bg: #faf8f4;
  --surface: #ffffff;
  --text: #1c1b18;
  --muted: #66615a;
  --border: #e5dfd5;
  --accent: #1f6f50;
  --code-bg: #f2eee6;
}
:root[data-theme="dark"] {
  --bg: #151614;
  --surface: #1c1e1b;
  --text: #eae7df;
  --muted: #98948b;
  --border: #2c2f29;
  --accent: #4fb88a;
  --code-bg: #222520;
}
* { box-sizing: border-box; }
body {
  margin: 0;
  padding: 40px 24px 72px;
  background: var(--bg);
  color: var(--text);
  font-family: "Segoe UI Variable Text", "PingFang SC", "Microsoft YaHei UI", -apple-system, sans-serif;
  line-height: 1.78;
}
article.leaf-export-doc {
  max-width: 800px;
  margin: 0 auto;
}
h1, h2, h3, h4 { line-height: 1.32; margin-top: 1.6em; margin-bottom: 0.6em; }
h1 { font-size: 2rem; border-bottom: 1px solid var(--border); padding-bottom: 0.35em; }
h2 { font-size: 1.48rem; border-bottom: 1px solid var(--border); padding-bottom: 0.25em; }
a { color: var(--accent); text-decoration: none; }
a:hover { text-decoration: underline; }
blockquote {
  margin: 1.2em 0;
  padding: 0.6em 1em;
  border-left: 3px solid var(--accent);
  background: var(--code-bg);
  color: var(--muted);
  border-radius: 0 6px 6px 0;
}
code {
  font-family: "Cascadia Code", "JetBrains Mono", Consolas, monospace;
  font-size: 0.9em;
  background: var(--code-bg);
  padding: 0.15em 0.4em;
  border-radius: 4px;
}
pre {
  background: var(--code-bg);
  padding: 14px 16px;
  border-radius: 8px;
  overflow-x: auto;
  border: 1px solid var(--border);
}
pre code { background: transparent; padding: 0; }
.leaf-copy-btn { display: none; }
.leaf-code-header {
  font-size: 12px;
  color: var(--muted);
  margin-bottom: -8px;
  padding: 6px 12px 0;
}
table { border-collapse: collapse; width: 100%; margin: 1.2em 0; }
th, td { border: 1px solid var(--border); padding: 8px 12px; text-align: left; }
th { background: var(--code-bg); }
img { max-width: 100%; border-radius: 6px; }
hr { border: none; border-top: 1px solid var(--border); margin: 2em 0; }
.leaf-mermaid { text-align: center; margin: 1.5em 0; }
.leaf-mermaid svg { max-width: 100%; height: auto; }
.leaf-math-block { overflow-x: auto; text-align: center; margin: 1.2em 0; }
`;

export function buildStandaloneHtml(options: ExportHtmlOptions): string {
  const safeTitle = escapeHtmlText(options.title || "LeafMD Document");
  const katexStyleTag = options.katexCss
    ? `<style data-katex="true">${options.katexCss}</style>`
    : "";

  return `<!doctype html>
<html lang="zh-CN" data-theme="${options.theme}">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${safeTitle}</title>
  <style>${STANDALONE_CSS}</style>
  ${katexStyleTag}
</head>
<body>
  <article class="leaf-export-doc">
${options.bodyHtml}
  </article>
</body>
</html>
`;
}
