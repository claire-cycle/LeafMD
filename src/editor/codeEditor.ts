import { Compartment, EditorState } from "@codemirror/state";
import { EditorView, keymap, lineNumbers, highlightActiveLine, drawSelection } from "@codemirror/view";
import { defaultKeymap, history, historyKeymap, indentWithTab } from "@codemirror/commands";
import { markdown, markdownLanguage } from "@codemirror/lang-markdown";
import { languages } from "@codemirror/language-data";
import { oneDark } from "@codemirror/theme-one-dark";
import { syntaxHighlighting, defaultHighlightStyle, bracketMatching } from "@codemirror/language";

export interface CodeEditorCallbacks {
  onChange: (value: string) => void;
  onPasteImage: (blob: Blob, extension: string) => Promise<string | null>;
  onSaveShortcut: () => void;
}

function wrapSelection(view: EditorView, before: string, after = before, placeholder = "文本"): boolean {
  const { from, to } = view.state.selection.main;
  const selected = view.state.sliceDoc(from, to);
  const inner = selected || placeholder;
  view.dispatch({
    changes: { from, to, insert: `${before}${inner}${after}` },
    selection: {
      anchor: from + before.length,
      head: from + before.length + inner.length,
    },
  });
  return true;
}

const lightTheme = EditorView.theme({
  "&": {
    backgroundColor: "var(--bg-editor)",
    color: "var(--text-primary)",
    height: "100%",
    fontSize: "14.5px",
  },
  ".cm-scroller": {
    fontFamily: "var(--font-mono)",
    lineHeight: "1.72",
    padding: "20px 0 80px",
  },
  ".cm-content": {
    padding: "0 24px",
    caretColor: "var(--accent)",
  },
  ".cm-gutters": {
    backgroundColor: "var(--bg-editor)",
    color: "var(--text-faint)",
    borderRight: "1px solid var(--border-subtle)",
    paddingLeft: "6px",
  },
  ".cm-activeLine": {
    backgroundColor: "var(--editor-active-line)",
  },
  ".cm-activeLineGutter": {
    backgroundColor: "transparent",
    color: "var(--text-secondary)",
  },
  "&.cm-focused": {
    outline: "none",
  },
});

const darkBaseOverride = EditorView.theme(
  {
    "&": {
      backgroundColor: "var(--bg-editor)",
      height: "100%",
      fontSize: "14.5px",
    },
    ".cm-scroller": {
      fontFamily: "var(--font-mono)",
      lineHeight: "1.72",
      padding: "20px 0 80px",
    },
    ".cm-content": {
      padding: "0 24px",
    },
    ".cm-gutters": {
      backgroundColor: "var(--bg-editor)",
      borderRight: "1px solid var(--border-subtle)",
      paddingLeft: "6px",
    },
    "&.cm-focused": {
      outline: "none",
    },
  },
  { dark: true }
);

export class LeafCodeEditor {
  private view: EditorView;
  private themeCompartment = new Compartment();
  private suppressChange = false;

  constructor(container: HTMLElement, initialDoc: string, theme: "light" | "dark", callbacks: CodeEditorCallbacks) {
    const mdKeymap = keymap.of([
      {
        key: "Mod-s",
        run: () => {
          callbacks.onSaveShortcut();
          return true;
        },
      },
      {
        key: "Mod-b",
        run: (v) => wrapSelection(v, "**", "**", "加粗文本"),
      },
      {
        key: "Mod-i",
        run: (v) => wrapSelection(v, "*", "*", "斜体文本"),
      },
      {
        key: "Mod-`",
        run: (v) => wrapSelection(v, "`", "`", "code"),
      },
      {
        key: "Mod-k",
        run: (v) => wrapSelection(v, "[", "](https://)", "链接文字"),
      },
      indentWithTab,
    ]);

    const pasteHandler = EditorView.domEventHandlers({
      paste(event, view) {
        const items = event.clipboardData?.items;
        if (!items) return false;
        for (const item of items) {
          if (item.type.startsWith("image/")) {
            const blob = item.getAsFile();
            if (!blob) continue;
            event.preventDefault();
            const ext = item.type.split("/")[1]?.replace("jpeg", "jpg") || "png";
            void callbacks.onPasteImage(blob, ext).then((relPath) => {
              if (!relPath) return;
              const { from, to } = view.state.selection.main;
              const insertText = `![](${relPath})`;
              view.dispatch({
                changes: { from, to, insert: insertText },
                selection: { anchor: from + insertText.length },
              });
            });
            return true;
          }
        }
        return false;
      },
    });

    const state = EditorState.create({
      doc: initialDoc,
      extensions: [
        lineNumbers(),
        highlightActiveLine(),
        drawSelection(),
        bracketMatching(),
        history(),
        EditorView.lineWrapping,
        markdown({ base: markdownLanguage, codeLanguages: languages }),
        this.themeCompartment.of(
          theme === "dark"
            ? [oneDark, darkBaseOverride]
            : [lightTheme, syntaxHighlighting(defaultHighlightStyle, { fallback: true })]
        ),
        mdKeymap,
        keymap.of([...defaultKeymap, ...historyKeymap]),
        pasteHandler,
        EditorView.updateListener.of((update) => {
          if (update.docChanged && !this.suppressChange) {
            callbacks.onChange(update.state.doc.toString());
          }
        }),
      ],
    });

    this.view = new EditorView({
      state,
      parent: container,
    });
  }

  setDoc(content: string): void {
    const current = this.view.state.doc.toString();
    if (current === content) return;
    this.suppressChange = true;
    this.view.dispatch({
      changes: { from: 0, to: current.length, insert: content },
    });
    this.suppressChange = false;
  }

  setTheme(theme: "light" | "dark"): void {
    this.view.dispatch({
      effects: this.themeCompartment.reconfigure(
        theme === "dark"
          ? [oneDark, darkBaseOverride]
          : [lightTheme, syntaxHighlighting(defaultHighlightStyle, { fallback: true })]
      ),
    });
  }

  focus(): void {
    this.view.focus();
  }

  getScrollElement(): HTMLElement {
    return this.view.scrollDOM;
  }

  destroy(): void {
    this.view.destroy();
  }
}
