export interface EnhanceFlags {
  hasCodeBlocks: boolean;
  hasMath: boolean;
  hasMermaid: boolean;
}

let cachedKatexCss: string | null = null;
let mermaidCounter = 0;

export function getLoadedKatexCss(): string | null {
  return cachedKatexCss;
}

async function ensureKatexLoaded(): Promise<typeof import("katex")> {
  const [katexMod, cssMod] = await Promise.all([
    import("katex"),
    cachedKatexCss === null ? import("katex/dist/katex.min.css?inline") : Promise.resolve(null),
  ]);

  if (cssMod && typeof document !== "undefined") {
    cachedKatexCss = cssMod.default;
    if (!document.getElementById("micamd-katex-style")) {
      const style = document.createElement("style");
      style.id = "micamd-katex-style";
      style.textContent = cachedKatexCss;
      document.head.appendChild(style);
    }
  }

  return katexMod;
}

function renderInlineError(container: HTMLElement, title: string, detail: string, rawSource: string): void {
  container.innerHTML = "";
  container.classList.add("mica-render-error");

  const header = document.createElement("div");
  header.className = "mica-render-error-title";
  header.textContent = `${title}: ${detail}`;

  const pre = document.createElement("pre");
  const code = document.createElement("code");
  code.textContent = rawSource;
  pre.appendChild(code);

  container.appendChild(header);
  container.appendChild(pre);
}

export async function enhanceRenderedContent(
  root: HTMLElement,
  flags: EnhanceFlags,
  theme: "light" | "dark",
  isStale: () => boolean
): Promise<void> {
  const tasks: Promise<void>[] = [];

  if (flags.hasCodeBlocks) {
    tasks.push(
      (async () => {
        try {
          const hljsMod = await import("highlight.js/lib/common");
          if (isStale()) return;
          const hljs = hljsMod.default;
          const codeNodes = root.querySelectorAll<HTMLElement>(".mica-code-block pre code");
          for (const block of codeNodes) {
            if (block.dataset.highlighted === "yes") continue;
            try {
              hljs.highlightElement(block);
            } catch {
              // Fallback to plain code block if language is unknown
            }
          }
        } catch (err) {
          console.error("Failed to load highlight.js:", err);
        }
      })()
    );
  }

  if (flags.hasMath) {
    tasks.push(
      (async () => {
        try {
          const katexMod = await ensureKatexLoaded();
          if (isStale()) return;
          const katex = katexMod.default;
          const nodes = root.querySelectorAll<HTMLElement>(".mica-math-block, .mica-math-inline");
          for (const el of nodes) {
            const sourceEl = el.querySelector<HTMLElement>(".mica-math-source");
            if (!sourceEl) continue;
            const expr = sourceEl.textContent ?? "";
            const displayMode = el.classList.contains("mica-math-block");
            try {
              katex.render(expr, el, {
                displayMode,
                throwOnError: true,
                strict: "ignore",
              });
            } catch (err) {
              const msg = err instanceof Error ? err.message : String(err);
              renderInlineError(el, "公式语法错误", msg, expr);
            }
          }
        } catch (err) {
          console.error("Failed to load KaTeX:", err);
        }
      })()
    );
  }

  if (flags.hasMermaid) {
    tasks.push(
      (async () => {
        const nodes = Array.from(root.querySelectorAll<HTMLElement>(".mica-mermaid"));
        if (nodes.length === 0) return;

        try {
          const mermaidMod = await import("mermaid");
          if (isStale()) return;
          const mermaid = mermaidMod.default;
          mermaid.initialize({
            startOnLoad: false,
            securityLevel: "strict",
            theme: theme === "dark" ? "dark" : "neutral",
            fontFamily:
              '"Segoe UI Variable Text", "PingFang SC", "Microsoft YaHei UI", sans-serif',
          });

          for (const el of nodes) {
            if (isStale()) return;
            const sourceCode = el.querySelector<HTMLElement>(".mica-mermaid-source code");
            if (!sourceCode) continue;
            const source = (sourceCode.textContent ?? "").trim();
            if (!source) continue;

            const id = `micamd-mermaid-${++mermaidCounter}`;
            try {
              const { svg } = await mermaid.render(id, source);
              if (isStale()) return;
              el.innerHTML = svg;
              el.classList.add("mica-mermaid-rendered");
            } catch (err) {
              const msg = err instanceof Error ? err.message : String(err);
              document.getElementById(`d${id}`)?.remove();
              renderInlineError(el, "Mermaid 图表语法错误", msg, source);
            }
          }
        } catch (err) {
          const msg = err instanceof Error ? err.message : String(err);
          for (const el of nodes) {
            const raw = el.querySelector("code")?.textContent ?? "";
            renderInlineError(el, "Mermaid 模块加载失败", msg, raw);
          }
        }
      })()
    );
  }

  await Promise.all(tasks);
}
