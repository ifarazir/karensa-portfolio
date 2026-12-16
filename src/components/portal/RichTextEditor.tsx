"use client";

import { useEffect, useRef, useState } from "react";
import { NodeSelection } from "@tiptap/pm/state";
import type { EditorView } from "@tiptap/pm/view";
import Image from "@tiptap/extension-image";
import { toast } from "sonner";
import { useLocale, useTranslations } from "next-intl";
import { EditorContent, Extension, useEditor, useEditorState, type Editor } from "@tiptap/react";
import { BubbleMenu } from "@tiptap/react/menus";
import StarterKit from "@tiptap/starter-kit";
import TextAlign from "@tiptap/extension-text-align";
import { CharacterCount, Placeholder } from "@tiptap/extensions";
import {
  AlignCenter,
  AlignJustify,
  AlignLeft,
  AlignRight,
  Bold,
  Check,
  Code,
  Heading2,
  Heading3,
  Highlighter,
  ImagePlus,
  Italic,
  Loader2,
  Link2,
  List,
  ListOrdered,
  Minus,
  PilcrowLeft,
  PilcrowRight,
  Redo2,
  RemoveFormatting,
  SquareCode,
  Strikethrough,
  TextQuote,
  Underline,
  Undo2,
  Unlink,
  X,
  type LucideIcon,
} from "lucide-react";
import { cn } from "@/lib/utils";
import ImageAnnotator from "./ImageAnnotator";

const ALIGNS = ["right", "center", "left", "justify"] as const;
const ALIGN_ICON: Record<(typeof ALIGNS)[number], LucideIcon> = {
  right: AlignRight,
  center: AlignCenter,
  left: AlignLeft,
  justify: AlignJustify,
};

type Dir = "ltr" | "rtl";

export type RichTextControl = { setHtml: (html: string) => void };

declare module "@tiptap/core" {
  interface Commands<ReturnType> {
    blockDirection: {
      /** Pin the selected blocks to a direction, or `null` to detect it from the text again. */
      setBlockDirection: (dir: Dir | null) => ReturnType;
    };
  }
}

const TEXT_BLOCKS = ["paragraph", "heading"];
const CONTAINERS = ["bulletList", "orderedList", "listItem", "blockquote"];

/**
 * Text blocks carry dir="auto" so each paragraph follows its own language.
 * Containers carry a dir only when pinned: a dir="auto" list would ignore its
 * items' text (they have their own dir) and fall back to LTR. CSS lines an
 * unpinned list up with its first item instead (see .rich-text in globals.css).
 */
const BlockDirection = Extension.create({
  name: "blockDirection",
  addGlobalAttributes() {
    const parse = (el: HTMLElement) => {
      const dir = el.getAttribute("dir");
      return dir === "ltr" || dir === "rtl" ? dir : null;
    };
    return [
      {
        types: TEXT_BLOCKS,
        attributes: {
          dir: { default: null, parseHTML: parse, renderHTML: (a) => ({ dir: a.dir ?? "auto" }) },
        },
      },
      {
        types: CONTAINERS,
        attributes: {
          dir: { default: null, parseHTML: parse, renderHTML: (a) => (a.dir ? { dir: a.dir } : {}) },
        },
      },
    ];
  },
  addCommands() {
    return {
      setBlockDirection:
        (dir) =>
        ({ tr, state, dispatch }) => {
          if (dispatch) {
            const { from, to } = state.selection;
            tr.doc.nodesBetween(from, to, (node, pos) => {
              if ([...TEXT_BLOCKS, ...CONTAINERS].includes(node.type.name) && node.attrs.dir !== dir) {
                tr.setNodeMarkup(pos, undefined, { ...node.attrs, dir });
              }
            });
          }
          return true;
        },
    };
  },
});

const IMAGE_TYPES = ["image/png", "image/jpeg", "image/gif", "image/webp", "image/avif"];
const IMAGE_MAX_BYTES = 10 * 1024 * 1024;

const imagesIn = (files: FileList | null | undefined) =>
  Array.from(files ?? []).filter((f) => f.type.startsWith("image/"));

/** Position of the image with this src: only for a fresh upload, whose URL is unique in the doc. */
function findImage(view: EditorView, src: string): number | null {
  let found: number | null = null;
  view.state.doc.descendants((node, pos) => {
    if (found !== null) return false;
    if (node.type.name === "image" && node.attrs.src === src) found = pos;
  });
  return found;
}

/**
 * Rich-text field for long descriptions. Posts its HTML in a hidden input
 * named `name`; the server sanitizes it (lib/portal/richtext.ts). Every block
 * paragraph reads in its own language's direction, and the toolbar can pin
 * blocks to RTL or LTR.
 */
export default function RichTextEditor({
  name,
  id,
  defaultValue = "",
  placeholder,
  label,
  minHeight = 220,
  invalid = false,
  stickyToolbar = true,
  uploadUrl,
  onChange,
  controlRef,
}: {
  name: string;
  id?: string;
  /** Safe HTML (from toRichHtml) to start with. */
  defaultValue?: string;
  placeholder?: string;
  /** Accessible name for the editing area. */
  label?: string;
  minHeight?: number;
  invalid?: boolean;
  /** Pin the toolbar under the page header while a long text scrolls. Off inside dialogs. */
  stickyToolbar?: boolean;
  /** Where pasted, dropped or picked images are uploaded; no images without it. */
  uploadUrl?: string;
  /** Called with the editor's HTML ("" when empty) after every change. */
  onChange?: (html: string) => void;
  /** Lets the parent replace the whole text, as one step Ctrl+Z can undo. */
  controlRef?: React.RefObject<RichTextControl | null>;
}) {
  const t = useTranslations("portal.editor");
  const [html, setHtml] = useState(defaultValue);
  const [uploading, setUploading] = useState(0);
  const [annotating, setAnnotating] = useState<{ src: string } | null>(null);
  /** Where the image being marked up sits, kept up to date through edits made while the dialog is open. */
  const annotatingPos = useRef<number | null>(null);
  /** Marked-up versions uploaded by this editor; the ones no longer in the text get deleted. */
  const markupUploads = useRef(new Set<string>());
  const htmlRef = useRef(html);
  htmlRef.current = html;
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;

  // An image marked up twice, or marked up and then undone, leaves uploads nothing points to.
  // Only this editor's own markup uploads are removed, and only those absent from its final text,
  // which is what gets submitted or kept as a draft. Originals are never touched.
  useEffect(() => {
    const sweep = () => {
      for (const url of markupUploads.current) {
        if (htmlRef.current.includes(url)) continue;
        markupUploads.current.delete(url);
        if (url.startsWith("/api/portal/files/")) void fetch(url, { method: "DELETE", keepalive: true }).catch(() => {});
      }
    };
    window.addEventListener("pagehide", sweep);
    return () => {
      window.removeEventListener("pagehide", sweep);
      sweep();
    };
  }, []);

  async function uploadImage(file: File): Promise<string> {
    const body = new FormData();
    body.append("file", file);
    const res = await fetch(uploadUrl!, { method: "POST", body });
    if (!res.ok) throw new Error(String(res.status));
    const { url } = (await res.json()) as { url: string };
    return url;
  }

  /** Swaps the annotated image in for the original, keeping its place and alt text. */
  async function saveAnnotated(blob: Blob, type: string) {
    if (!editor || !annotating) return;
    const ext = type === "image/png" ? "png" : "jpg";
    const at = () => {
      const pos = annotatingPos.current;
      const node = pos === null ? null : editor.state.doc.nodeAt(pos);
      return node?.type.name === "image" && node.attrs.src === annotating.src ? { pos: pos!, node } : null;
    };
    const base = (at()?.node.attrs.alt as string | undefined) || "image";
    const url = await uploadImage(new File([blob], `${base}-annotated.${ext}`, { type }));
    markupUploads.current.add(url);
    // Look again: the text may have changed during the upload.
    const target = at();
    if (target) {
      const tr = editor.state.tr.setNodeMarkup(target.pos, undefined, { ...target.node.attrs, src: url });
      tr.setSelection(NodeSelection.create(tr.doc, target.pos));
      editor.view.dispatch(tr);
    }
    closeAnnotator();
  }

  function openAnnotator(view: EditorView, pos: number) {
    const node = view.state.doc.nodeAt(pos);
    if (!uploadUrl || node?.type.name !== "image") return;
    annotatingPos.current = pos;
    setAnnotating({ src: node.attrs.src as string });
  }

  function closeAnnotator() {
    annotatingPos.current = null;
    setAnnotating(null);
  }

  /** Uploads each image and inserts it at `pos` (or the selection) as soon as it is stored. */
  async function addImages(view: EditorView, files: File[], pos?: number) {
    if (!uploadUrl) return;
    for (const file of files) {
      if (!IMAGE_TYPES.includes(file.type)) {
        toast.error(t("imageType"));
        continue;
      }
      if (file.size > IMAGE_MAX_BYTES) {
        toast.error(t("imageTooLarge", { mb: IMAGE_MAX_BYTES / 1024 / 1024 }));
        continue;
      }
      setUploading((n) => n + 1);
      try {
        const url = await uploadImage(file);
        const node = view.state.schema.nodes.image.create({ src: url, alt: file.name.replace(/\.[^.]+$/, "") });
        const tr =
          pos === undefined
            ? view.state.tr.replaceSelectionWith(node)
            : view.state.tr.insert(Math.min(pos, view.state.doc.content.size), node);
        view.dispatch(tr.scrollIntoView());
        // Offer markup without selecting the image: a selected node is replaced by
        // the next keystroke or by the next image of the same paste.
        toast(t("annotate.offer"), {
          id: "image-annotate-offer",
          action: {
            label: t("annotate.open"),
            onClick: () => {
              const placed = findImage(view, url);
              if (placed !== null) openAnnotator(view, placed);
            },
          },
        });
        // Later images in the same drop go after this one.
        if (pos !== undefined) pos += node.nodeSize;
      } catch {
        toast.error(t("imageFailed"));
      } finally {
        setUploading((n) => n - 1);
      }
    }
  }

  const editor = useEditor({
    immediatelyRender: false,
    extensions: [
      BlockDirection,
      StarterKit.configure({
        heading: { levels: [2, 3] },
        link: { openOnClick: false, autolink: true, defaultProtocol: "https" },
      }),
      TextAlign.configure({ types: ["heading", "paragraph"], alignments: [...ALIGNS] }),
      Image.configure({ inline: false, allowBase64: false }),
      Placeholder.configure({ placeholder: placeholder ?? "" }),
      CharacterCount,
    ],
    content: defaultValue,
    editorProps: {
      attributes: {
        ...(id ? { id } : {}),
        role: "textbox",
        "aria-multiline": "true",
        ...(label ? { "aria-label": label } : {}),
        class: "rich-text px-3 py-3 outline-none",
        style: `min-height:${minHeight}px`,
      },
      handlePaste: (view, event) => {
        const data = event.clipboardData;
        const all = Array.from(data?.files ?? []);
        const images = imagesIn(data?.files);
        const html = data?.getData("text/html") ?? "";
        // Word, Excel and PowerPoint put a picture of the copied text next to the text itself: paste the text.
        const officeCopy = html !== "" && (data?.getData("text/plain") ?? "").trim() !== "";
        if (images.length && !officeCopy) {
          if (!uploadUrl) return false;
          void addImages(view, images);
          return true;
        }
        // A copied file (a .docx from Finder or Explorer) has nothing that can go in the text.
        if (all.length && !images.length && !html) {
          toast.error(t("notImage"));
          return true;
        }
        return false;
      },
      handleDoubleClickOn: (view, _pos, node, nodePos) => {
        if (node.type.name !== "image" || !uploadUrl) return false;
        openAnnotator(view, nodePos);
        return true;
      },
      handleDrop: (view, event, _slice, moved) => {
        const files = imagesIn(event.dataTransfer?.files);
        if (!moved && event.dataTransfer?.files.length && !files.length) {
          // Otherwise the browser opens the dropped file in place of the page, and the text is lost.
          event.preventDefault();
          toast.error(t("notImage"));
          return true;
        }
        if (moved || !uploadUrl || !files.length) return false;
        event.preventDefault();
        const at = view.posAtCoords({ left: event.clientX, top: event.clientY });
        void addImages(view, files, at?.pos);
        return true;
      },
    },
    onUpdate: ({ editor }) => {
      const value = editor.isEmpty ? "" : editor.getHTML();
      setHtml(value);
      onChangeRef.current?.(value);
    },
    onTransaction: ({ transaction }) => {
      // Content inserted right before the image (assoc 1) pushes it along rather than replacing it.
      if (annotatingPos.current !== null && transaction.docChanged) {
        annotatingPos.current = transaction.mapping.map(annotatingPos.current, 1);
      }
    },
  });

  useEffect(() => {
    if (!controlRef || !editor) return;
    controlRef.current = {
      setHtml: (value) => {
        editor.chain().focus().setContent(value, { emitUpdate: true }).run();
      },
    };
    return () => {
      controlRef.current = null;
    };
  }, [controlRef, editor]);

  return (
    <div
      className={cn(
        "rounded-md border border-input bg-transparent shadow-sm transition-shadow focus-within:ring-1 focus-within:ring-ring",
        invalid && "border-destructive",
      )}
    >
      <input type="hidden" name={name} value={html} />
      {editor ? (
        <Toolbar
          editor={editor}
          sticky={stickyToolbar}
          onImages={uploadUrl ? (files) => addImages(editor.view, files) : undefined}
        />
      ) : (
        <div className="h-[42px] rounded-t-md border-b bg-muted/40" aria-hidden />
      )}
      {editor && uploadUrl && (
        <BubbleMenu
          editor={editor}
          pluginKey="imageAnnotate"
          shouldShow={({ editor: e, state }) =>
            e.isEditable && state.selection instanceof NodeSelection && state.selection.node.type.name === "image"
          }
          options={{ placement: "top" }}
          className="z-20"
        >
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => {
              const sel = editor.state.selection;
              if (sel instanceof NodeSelection) openAnnotator(editor.view, sel.from);
            }}
            className="inline-flex h-8 items-center gap-1.5 rounded-md border bg-popover px-2.5 text-xs font-medium text-popover-foreground shadow-md transition-colors hover:bg-accent focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
          >
            <Highlighter className="size-3.5" aria-hidden />
            {t("annotate.open")}
          </button>
        </BubbleMenu>
      )}
      {editor ? (
        <EditorContent editor={editor} />
      ) : (
        <div style={{ minHeight }} aria-hidden />
      )}
      {editor && (
        <Footer
          editor={editor}
          words={t("words")}
          chars={t("chars")}
          status={uploading > 0 ? t("imageUploading") : null}
        />
      )}
      {uploadUrl && (
        <ImageAnnotator
          src={annotating?.src ?? null}
          open={annotating !== null}
          onOpenChange={(open) => !open && closeAnnotator()}
          onSave={saveAnnotated}
        />
      )}
    </div>
  );
}

function Footer({
  editor,
  words,
  chars,
  status,
}: {
  editor: Editor;
  words: string;
  chars: string;
  status: string | null;
}) {
  const count = useEditorState({
    editor,
    selector: ({ editor }) => ({
      words: editor.storage.characterCount.words() as number,
      chars: editor.storage.characterCount.characters() as number,
    }),
  });
  const nf = new Intl.NumberFormat(useLocale() === "fa" ? "fa-IR" : "en-US");
  return (
    <div className="flex items-center justify-end gap-3 border-t px-3 py-1.5 text-xs text-muted-foreground">
      {status && (
        <span className="me-auto inline-flex items-center gap-1.5" role="status">
          <Loader2 className="size-3.5 animate-spin" aria-hidden />
          {status}
        </span>
      )}
      <span>
        {nf.format(count.words)} {words}
      </span>
      <span>
        {nf.format(count.chars)} {chars}
      </span>
    </div>
  );
}

function Toolbar({
  editor,
  sticky,
  onImages,
}: {
  editor: Editor;
  sticky: boolean;
  onImages?: (files: File[]) => void;
}) {
  const t = useTranslations("portal.editor");
  const fileRef = useRef<HTMLInputElement>(null);
  const [linkOpen, setLinkOpen] = useState(false);
  const [url, setUrl] = useState("");
  const urlRef = useRef<HTMLInputElement>(null);

  const s = useEditorState({
    editor,
    selector: ({ editor: e }) => ({
      bold: e.isActive("bold"),
      italic: e.isActive("italic"),
      underline: e.isActive("underline"),
      strike: e.isActive("strike"),
      code: e.isActive("code"),
      h2: e.isActive("heading", { level: 2 }),
      h3: e.isActive("heading", { level: 3 }),
      bullet: e.isActive("bulletList"),
      ordered: e.isActive("orderedList"),
      quote: e.isActive("blockquote"),
      codeBlock: e.isActive("codeBlock"),
      link: e.isActive("link"),
      align: ALIGNS.find((a) => e.isActive({ textAlign: a })) ?? null,
      dir: (e.state.selection.$from.parent.attrs.dir as Dir | null) ?? null,
      canUndo: e.can().undo(),
      canRedo: e.can().redo(),
    }),
  });

  const chain = () => editor.chain().focus();

  function openLink() {
    setUrl((editor.getAttributes("link").href as string | undefined) ?? "");
    setLinkOpen(true);
    requestAnimationFrame(() => urlRef.current?.focus());
  }

  function applyLink() {
    const value = url.trim();
    if (!value) {
      chain().extendMarkRange("link").unsetLink().run();
    } else {
      const href = /^(https?:|mailto:|tel:)/i.test(value) ? value : `https://${value}`;
      chain().extendMarkRange("link").setLink({ href }).run();
    }
    setLinkOpen(false);
  }

  return (
    <div
      className={cn(
        "rounded-t-md border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/85",
        sticky && "sticky top-14 z-10",
      )}
    >
      <div role="toolbar" aria-label={t("toolbar")} className="flex flex-wrap items-center gap-0.5 p-1">
        <Btn icon={Undo2} label={t("undo")} keys="Ctrl+Z" disabled={!s.canUndo} onClick={() => chain().undo().run()} />
        <Btn icon={Redo2} label={t("redo")} keys="Ctrl+Shift+Z" disabled={!s.canRedo} onClick={() => chain().redo().run()} />
        <Sep />
        <Btn icon={Heading2} label={t("heading2")} active={s.h2} onClick={() => chain().toggleHeading({ level: 2 }).run()} />
        <Btn icon={Heading3} label={t("heading3")} active={s.h3} onClick={() => chain().toggleHeading({ level: 3 }).run()} />
        <Sep />
        <Btn icon={Bold} label={t("bold")} keys="Ctrl+B" active={s.bold} onClick={() => chain().toggleBold().run()} />
        <Btn icon={Italic} label={t("italic")} keys="Ctrl+I" active={s.italic} onClick={() => chain().toggleItalic().run()} />
        <Btn icon={Underline} label={t("underline")} keys="Ctrl+U" active={s.underline} onClick={() => chain().toggleUnderline().run()} />
        <Btn icon={Strikethrough} label={t("strike")} active={s.strike} onClick={() => chain().toggleStrike().run()} />
        <Btn icon={Code} label={t("code")} active={s.code} onClick={() => chain().toggleCode().run()} />
        <Btn icon={Link2} label={t("link")} active={s.link || linkOpen} onClick={openLink} />
        {onImages && (
          <>
            <Btn icon={ImagePlus} label={t("image")} onClick={() => fileRef.current?.click()} />
            <input
              ref={fileRef}
              type="file"
              accept={IMAGE_TYPES.join(",")}
              multiple
              hidden
              // No name: the picked files must not be posted with the form.
              onChange={(e) => {
                const files = imagesIn(e.target.files);
                e.target.value = "";
                if (files.length) onImages(files);
              }}
            />
          </>
        )}
        <Sep />
        <Btn icon={List} label={t("bulletList")} active={s.bullet} onClick={() => chain().toggleBulletList().run()} />
        <Btn icon={ListOrdered} label={t("orderedList")} active={s.ordered} onClick={() => chain().toggleOrderedList().run()} />
        <Btn icon={TextQuote} label={t("quote")} active={s.quote} onClick={() => chain().toggleBlockquote().run()} />
        <Btn icon={SquareCode} label={t("codeBlock")} active={s.codeBlock} onClick={() => chain().toggleCodeBlock().run()} />
        <Btn icon={Minus} label={t("divider")} onClick={() => chain().setHorizontalRule().run()} />
        <Sep />
        {ALIGNS.map((a) => (
          <Btn
            key={a}
            icon={ALIGN_ICON[a]}
            label={t(`align.${a}`)}
            active={s.align === a}
            onClick={() => (s.align === a ? chain().unsetTextAlign().run() : chain().setTextAlign(a).run())}
          />
        ))}
        <Sep />
        <Btn
          icon={PilcrowLeft}
          label={t("rtl")}
          active={s.dir === "rtl"}
          onClick={() => chain().setBlockDirection(s.dir === "rtl" ? null : "rtl").run()}
        />
        <Btn
          icon={PilcrowRight}
          label={t("ltr")}
          active={s.dir === "ltr"}
          onClick={() => chain().setBlockDirection(s.dir === "ltr" ? null : "ltr").run()}
        />
        <Sep />
        <Btn icon={RemoveFormatting} label={t("clear")} onClick={() => chain().unsetAllMarks().clearNodes().unsetTextAlign().setBlockDirection(null).run()} />
      </div>

      {linkOpen && (
        <div className="flex items-center gap-1 border-t p-1.5">
          <input
            ref={urlRef}
            type="url"
            dir="ltr"
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                applyLink();
              } else if (e.key === "Escape") {
                e.preventDefault();
                setLinkOpen(false);
                editor.commands.focus();
              }
            }}
            placeholder="https://"
            aria-label={t("linkUrl")}
            className="h-8 min-w-0 flex-1 rounded-md border border-input bg-transparent px-2 text-sm outline-none focus-visible:ring-1 focus-visible:ring-ring"
          />
          <Btn icon={Check} label={t("linkApply")} onClick={applyLink} />
          {s.link && (
            <Btn
              icon={Unlink}
              label={t("linkRemove")}
              onClick={() => {
                chain().extendMarkRange("link").unsetLink().run();
                setLinkOpen(false);
              }}
            />
          )}
          <Btn
            icon={X}
            label={t("linkCancel")}
            onClick={() => {
              setLinkOpen(false);
              editor.commands.focus();
            }}
          />
        </div>
      )}
    </div>
  );
}

function Btn({
  icon: Icon,
  label,
  keys,
  active = false,
  disabled = false,
  onClick,
}: {
  icon: LucideIcon;
  label: string;
  keys?: string;
  active?: boolean;
  disabled?: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      title={keys ? `${label} (${keys})` : label}
      aria-label={label}
      aria-pressed={active}
      disabled={disabled}
      // Keep the selection in the editor when a button is pressed.
      onMouseDown={(e) => e.preventDefault()}
      onClick={onClick}
      className={cn(
        "inline-flex size-8 shrink-0 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-accent hover:text-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-40",
        active && "bg-accent text-foreground",
      )}
    >
      <Icon className="size-4" aria-hidden />
    </button>
  );
}

function Sep() {
  return <span className="mx-0.5 h-5 w-px shrink-0 bg-border" aria-hidden />;
}
