import MarkdownIt from "markdown-it";
import DOMPurify from "dompurify";

export interface TocItem {
  id: string;
  text: string;
  level: number;
  line: number;
}

export interface RenderOptions {
  resolveImageSrc?: (rawSrc: string) => string;
}

export interface RenderResult {
  html: string;
  toc: TocItem[];
  hasCodeBlocks: boolean;
  hasMath: boolean;
  hasMermaid: boolean;
}

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function slugifyHeading(text: string, seen: Map<string, number>): string {
  const base =
    text
      .trim()
      .toLowerCase()
      .replace(/[^\p{L}\p{N}\s_-]/gu, "")
      .replace(/\s+/g, "-")
      .replace(/-+/g, "-")
      .replace(/^-|-$/g, "") || "section";

  const count = seen.get(base) ?? 0;
  seen.set(base, count + 1);
  return count === 0 ? base : `${base}-${count + 1}`;
}

export function isWindowsAbsolutePath(url: string): boolean {
  return /^[a-zA-Z]:(?:[\\/]|%5[cC])/.test(url.trim());
}

export function isRelativeResourceUrl(url: string): boolean {
  const trimmed = url.trim();
  if (!trimmed) return false;
  if (trimmed.startsWith("#") || trimmed.startsWith("//")) return false;
  if (isWindowsAbsolutePath(trimmed)) return false;
  if (/^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(trimmed)) return false;
  return true;
}

export function isLocalFilesystemImageUrl(url: string): boolean {
  const trimmed = url.trim();
  if (!trimmed) return false;
  return isRelativeResourceUrl(trimmed) || isWindowsAbsolutePath(trimmed);
}

/**
 * Custom markdown-it math plugin (inline `$...$` and block `$$...$$`)
 * Protects LaTeX from markdown emphasis/escape processing while emitting
 * lazy placeholder nodes for KaTeX hydration.
 */
function mathPlugin(md: MarkdownIt, onMathFound: () => void): void {
  // Block math: $$ ... $$
  md.block.ruler.after("blockquote", "leaf_math_block", (state, startLine, endLine, silent) => {
    const startPos = state.bMarks[startLine] + state.tShift[startLine];
    const maxPos = state.eMarks[startLine];

    if (startPos + 2 > maxPos) return false;
    if (state.src.slice(startPos, startPos + 2) !== "$$") return false;

    const firstLineRest = state.src.slice(startPos + 2, maxPos).trim();
    if (firstLineRest.endsWith("$$") && firstLineRest.length >= 2) {
      const content = firstLineRest.slice(0, -2).trim();
      if (!content) return false;
      if (silent) return true;
      const token = state.push("leaf_math_block", "div", 0);
      token.block = true;
      token.content = content;
      token.map = [startLine, startLine + 1];
      state.line = startLine + 1;
      return true;
    }

    let nextLine = startLine + 1;
    let foundClose = false;
    while (nextLine < endLine) {
      const lineStart = state.bMarks[nextLine] + state.tShift[nextLine];
      const lineEnd = state.eMarks[nextLine];
      const lineText = state.src.slice(lineStart, lineEnd).trim();
      if (lineText.endsWith("$$")) {
        foundClose = true;
        break;
      }
      nextLine++;
    }

    if (!foundClose) return false;
    if (silent) return true;

    const lines: string[] = [];
    if (firstLineRest) lines.push(firstLineRest);
    for (let i = startLine + 1; i < nextLine; i++) {
      lines.push(state.src.slice(state.bMarks[i], state.eMarks[i]));
    }
    const lastLineText = state.src
      .slice(state.bMarks[nextLine] + state.tShift[nextLine], state.eMarks[nextLine])
      .trim();
    const beforeClose = lastLineText.slice(0, -2).trim();
    if (beforeClose) lines.push(beforeClose);

    const token = state.push("leaf_math_block", "div", 0);
    token.block = true;
    token.content = lines.join("\n").trim();
    token.map = [startLine, nextLine + 1];
    state.line = nextLine + 1;
    return true;
  });

  // Inline math: $...$
  md.inline.ruler.after("escape", "leaf_math_inline", (state, silent) => {
    const start = state.pos;
    if (state.src.charCodeAt(start) !== 0x24 /* $ */) return false;
    if (state.src.charCodeAt(start + 1) === 0x24) return false;
    const nextChar = state.src.charCodeAt(start + 1);
    if (Number.isNaN(nextChar) || nextChar === 0x20 || nextChar === 0x09 || nextChar === 0x0a) {
      return false;
    }

    let pos = start + 1;
    while (pos < state.posMax) {
      const ch = state.src.charCodeAt(pos);
      if (ch === 0x5c /* \ */) {
        pos += 2;
        continue;
      }
      if (ch === 0x0a /* newline */) {
        return false;
      }
      if (ch === 0x24 /* $ */) {
        const prevChar = state.src.charCodeAt(pos - 1);
        const afterChar = state.src.charCodeAt(pos + 1);
        if (prevChar === 0x20 || prevChar === 0x09) return false;
        if (afterChar >= 0x30 && afterChar <= 0x39) return false;

        const expr = state.src.slice(start + 1, pos).trim();
        if (!expr) return false;

        if (!silent) {
          const token = state.push("leaf_math_inline", "span", 0);
          token.content = expr;
        }
        state.pos = pos + 1;
        return true;
      }
      pos++;
    }
    return false;
  });

  md.renderer.rules.leaf_math_block = (tokens, idx) => {
    onMathFound();
    const expr = tokens[idx].content;
    return `<div class="leaf-math-block"><code class="leaf-math-source">${escapeHtml(expr)}</code></div>\n`;
  };

  md.renderer.rules.leaf_math_inline = (tokens, idx) => {
    onMathFound();
    const expr = tokens[idx].content;
    return `<span class="leaf-math-inline"><code class="leaf-math-source">${escapeHtml(expr)}</code></span>`;
  };
}

/**
 * Lightweight GFM task-list plugin (`- [ ]` / `- [x]`)
 */
function taskListPlugin(md: MarkdownIt): void {
  md.core.ruler.after("inline", "leaf_task_lists", (state) => {
    const tokens = state.tokens;
    for (let i = 2; i < tokens.length; i++) {
      if (
        tokens[i].type === "inline" &&
        tokens[i - 1].type === "paragraph_open" &&
        tokens[i - 2].type === "list_item_open"
      ) {
        const inlineToken = tokens[i];
        const match = inlineToken.content.match(/^\[([ xX])\]\s+/);
        if (!match) continue;

        const checked = match[1].toLowerCase() === "x";
        const children = inlineToken.children;
        if (!children || children.length === 0) continue;

        if (children[0].type === "text" && children[0].content.startsWith(match[0])) {
          children[0].content = children[0].content.slice(match[0].length);
        }
        inlineToken.content = inlineToken.content.slice(match[0].length);

        const checkboxToken = new state.Token("html_inline", "", 0);
        checkboxToken.content = `<input class="leaf-task-checkbox" type="checkbox" disabled${checked ? " checked" : ""} /> `;
        children.unshift(checkboxToken);

        tokens[i - 2].attrJoin("class", "leaf-task-item");
      }
    }
  });
}

export function renderMarkdown(source: string, options: RenderOptions = {}): RenderResult {
  const toc: TocItem[] = [];
  const slugMap = new Map<string, number>();
  let hasCodeBlocks = false;
  let hasMath = false;
  let hasMermaid = false;

  const md = new MarkdownIt({
    html: true,
    linkify: true,
    breaks: false,
    typographer: false,
  });

  mathPlugin(md, () => {
    hasMath = true;
  });
  taskListPlugin(md);

  // Heading IDs + TOC extraction (with 1-based source line numbers for Edit-mode jumping)
  md.core.ruler.after("leaf_task_lists", "leaf_toc", (state) => {
    const tokens = state.tokens;
    for (let i = 0; i < tokens.length; i++) {
      if (tokens[i].type === "heading_open") {
        const level = Number(tokens[i].tag.slice(1));
        const line = (tokens[i].map?.[0] ?? 0) + 1;
        const inline = tokens[i + 1];
        const text = inline?.children
          ? inline.children
              .filter((c) => c.type === "text" || c.type === "code_inline")
              .map((c) => c.content)
              .join("")
          : inline?.content ?? "";
        const id = slugifyHeading(text, slugMap);
        tokens[i].attrSet("id", id);
        toc.push({ id, text: text.trim() || id, level, line });
      }
    }
  });

  // Fenced code blocks & Mermaid blocks
  md.renderer.rules.fence = (tokens, idx) => {
    const token = tokens[idx];
    const info = token.info.trim();
    const lang = info.split(/\s+/)[0]?.toLowerCase() ?? "";
    const code = token.content;

    if (lang === "mermaid") {
      hasMermaid = true;
      return `<div class="leaf-mermaid"><pre class="leaf-mermaid-source"><code>${escapeHtml(code)}</code></pre></div>\n`;
    }

    hasCodeBlocks = true;
    const displayLang = lang || "text";
    const langClass = lang ? ` class="language-${escapeHtml(lang)}"` : "";
    return (
      `<div class="leaf-code-block">` +
      `<div class="leaf-code-header">` +
      `<span class="leaf-code-lang">${escapeHtml(displayLang)}</span>` +
      `<button class="leaf-copy-btn" type="button" data-copy-code="true">复制</button>` +
      `</div>` +
      `<pre><code${langClass}>${escapeHtml(code)}</code></pre>` +
      `</div>\n`
    );
  };

  // Local image path resolution & original-src metadata
  const defaultImageRender =
    md.renderer.rules.image ||
    ((tokens, idx, opts, _env, self) => self.renderToken(tokens, idx, opts));

  md.renderer.rules.image = (tokens, idx, opts, env, self) => {
    const token = tokens[idx];
    const rawSrc = token.attrGet("src") ?? "";
    if (rawSrc) {
      token.attrSet("data-original-src", rawSrc);
      if (isLocalFilesystemImageUrl(rawSrc) && options.resolveImageSrc) {
        token.attrSet("src", options.resolveImageSrc(rawSrc));
      }
    }
    token.attrSet("loading", "lazy");
    return defaultImageRender(tokens, idx, opts, env, self);
  };

  // External links open safely
  const defaultLinkOpen =
    md.renderer.rules.link_open ||
    ((tokens, idx, opts, _env, self) => self.renderToken(tokens, idx, opts));

  md.renderer.rules.link_open = (tokens, idx, opts, env, self) => {
    const token = tokens[idx];
    const href = token.attrGet("href") ?? "";
    if (/^https?:\/\//i.test(href)) {
      token.attrSet("target", "_blank");
      token.attrSet("rel", "noopener noreferrer");
    }
    return defaultLinkOpen(tokens, idx, opts, env, self);
  };

  const rawHtml = md.render(source);
  const cleanHtml = DOMPurify.sanitize(rawHtml, {
    USE_PROFILES: { html: true, svg: true, mathMl: true },
    ALLOWED_URI_REGEXP:
      /^(?:(?:https?|asset|mailto|tel):|data:image\/(?:png|jpeg|jpg|gif|webp|svg\+xml);|[^a-z]|[a-z+.-]+(?:[^a-z+.-:]|$))/i,
    ADD_TAGS: ["input"],
    ADD_ATTR: [
      "target",
      "rel",
      "type",
      "checked",
      "disabled",
      "loading",
      "data-original-src",
      "data-copy-code",
    ],
  });

  return {
    html: cleanHtml,
    toc,
    hasCodeBlocks,
    hasMath,
    hasMermaid,
  };
}
