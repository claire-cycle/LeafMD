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
    if (!document.getElementById("leafmd-katex-style")) {
      const style = document.createElement("style");
      style.id = "leafmd-katex-style";
      style.textContent = cachedKatexCss;
      document.head.appendChild(style);
    }
  }

  return katexMod;
}

function renderInlineError(container: HTMLElement, title: string, detail: string, rawSource: string): void {
  container.innerHTML = "";
  container.classList.add("leaf-render-error");

  const header = document.createElement("div");
  header.className = "leaf-render-error-title";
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
        const hljsMod = await import("highlight.js/lib/common");
        if (isStale()) return;
        const hljs = hljsMod.default;
        const codeNodes = root.querySelectorAll<HTMLElement>(".leaf-code-block pre code");
        for (const block of codeNodes) {
          if (block.dataset.highlighted === "yes") continue;
          try {
            hljs.highlightElement(block);
          } catch {
            // Fallback to plain code block if language is unknown
          }
        }
      })()
    );
  }

  if (flags.hasMath) {
    tasks.push(
      (async () => {
        const katexMod = await ensureKatexLoaded();
        if (isStale()) return;
        const katex = katexMod.default;
        const nodes = root.querySelectorAll<HTMLElement>("[data-math]");
        for (const el of nodes) {
          const expr = el.getAttribute("data-math") ?? "";
          const displayMode = el.classList.contains("leaf-math-block");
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
      })()
    );
  }

  if (flags.hasMermaid) {
    tasks.push(
      (async () => {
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

        const nodes = root.querySelectorAll<HTMLElement>(".leaf-mermaid[data-mermaid]");
        for (const el of nodes) {
          if (isStale()) return;
          const source = el.getAttribute("data-mermaid") ?? "";
          const id = `leafmd-mermaid-${++mermaidCounter}`;
          try {
            const { svg } = await mermaid.render(id, source);
            if (isStale()) return;
            el.innerHTML = svg;
            el.classList.add("leaf-mermaid-rendered");
          } catch (err) {
            const msg = err instanceof Error ? err.message : String(err);
            // Clean up any stray error container Mermaid may inject into body
            document.getElementById(`d${id}`)?.remove();
            renderInlineError(el, "Mermaid 图表语法错误", msg, source);
          }
        }
      })()
    );
  }

  await Promise.all(tasks);
}
