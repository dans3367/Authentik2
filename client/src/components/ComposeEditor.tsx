import { useRef } from "react";
import { EditorContent, useEditor, type Editor } from "@tiptap/react";
import { StarterKit } from "@tiptap/starter-kit";
import { Image as TiptapImage } from "@tiptap/extension-image";
import { Placeholder } from "@tiptap/extension-placeholder";
import { TextAlign } from "@tiptap/extension-text-align";
import { useTranslation } from "react-i18next";
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  Bold,
  Code,
  Image,
  Italic,
  Link,
  List,
  ListOrdered,
  Redo,
  Sparkles,
  Underline,
  Undo,
  type LucideIcon,
} from "lucide-react";
import { apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";

type Props = {
  initialContent: string;
  onReady: (editor: Editor) => void;
  onChange: (html: string, text: string) => void;
  onUploading: (busy: boolean) => void;
};

type Tool = [LucideIcon, () => void, boolean?, boolean?];

export function ComposeEditor({ initialContent, onReady, onChange, onUploading }: Props) {
  const { t } = useTranslation(undefined, { keyPrefix: "emailCompose" });
  const { toast } = useToast();
  const picker = useRef<HTMLInputElement>(null);
  const uploading = useRef(false);
  const editor = useEditor({
    extensions: [
      StarterKit.configure({ link: { openOnClick: false, defaultProtocol: "https" } }),
      TextAlign.configure({ types: ["heading", "paragraph"] }),
      TiptapImage.configure({ HTMLAttributes: { style: "max-width: 100%; height: auto;" } }),
      Placeholder.configure({ placeholder: t("messagePrompt") }),
    ],
    shouldRerenderOnTransaction: true,
    content: initialContent,
    onCreate: ({ editor }) => {
      onReady(editor);
      onChange(editor.getHTML(), editor.getText());
    },
    onUpdate: ({ editor }) => onChange(editor.getHTML(), editor.getText()),
    editorProps: {
      attributes: {
        id: "content",
        role: "textbox",
        "aria-label": t("message"),
        "aria-multiline": "true",
        class: "ec-rich",
      },
      handlePaste: (_, event) => insertFiles(event.clipboardData?.files),
      handleDrop: (view, event, _slice, moved) => {
        if (moved || !event.dataTransfer?.files.length) return false;
        const position = view.posAtCoords({ left: event.clientX, top: event.clientY });
        if (position) editor?.commands.setTextSelection(position.pos);
        return insertFiles(event.dataTransfer.files);
      },
    },
  });

  function insertFiles(files?: FileList) {
    if (!files?.length || !editor) return false;
    if (!uploading.current) void uploadImages(editor, Array.from(files));
    return true;
  }

  async function uploadImages(target: Editor, files: File[]) {
    uploading.current = true;
    onUploading(true);
    target.setEditable(false, false);
    try {
      for (const file of files) {
        if (!["image/jpeg", "image/png", "image/webp"].includes(file.type) || file.size > 5 * 1024 * 1024) {
          throw new Error(t("imageLimit"));
        }
        const form = new FormData();
        form.append("file", file);
        const response = await apiRequest("POST", "/api/newsletter-images/upload", form);
        const { url } = await response.json();
        if (target.isDestroyed) return;
        if (!/^https?:\/\//i.test(url) || !target.commands.setImage({ src: url, alt: file.name })) {
          throw new Error(t("imageError"));
        }
      }
    } catch (error) {
      toast({ title: t("imageError"), description: (error as Error).message, variant: "destructive" });
    } finally {
      uploading.current = false;
      if (!target.isDestroyed) {
        target.setEditable(true, false);
        target.commands.focus();
        onUploading(false);
      }
    }
  }

  if (!editor) return null;
  const chain = () => editor.chain().focus();
  function editLink() {
    if (!editor) return;
    const current = editor.getAttributes("link").href ?? "";
    const value = window.prompt(t("linkPrompt"), current)?.trim();
    if (value === undefined) return;
    if (!value) return chain().extendMarkRange("link").unsetLink().run();
    const href = /^[\w+.-]+:/.test(value) ? value : "https://" + value;
    if (!/^(https?:\/\/|mailto:|tel:)\S+$/i.test(href) || !URL.canParse(href)) {
      toast({ title: t("linkError"), variant: "destructive" });
      return;
    }
    if (!current && editor.state.selection.empty) {
      chain()
        .insertContent({ type: "text", text: value, marks: [{ type: "link", attrs: { href } }] })
        .run();
    } else {
      chain().extendMarkRange("link").setLink({ href }).run();
    }
  }

  const tools: Tool[][] = [
    [
      [Bold, () => chain().toggleBold().run(), editor.isActive("bold")],
      [Italic, () => chain().toggleItalic().run(), editor.isActive("italic")],
      [Underline, () => chain().toggleUnderline().run(), editor.isActive("underline")],
    ],
    [
      [AlignLeft, () => chain().setTextAlign("left").run(), editor.isActive({ textAlign: "left" })],
      [AlignCenter, () => chain().setTextAlign("center").run(), editor.isActive({ textAlign: "center" })],
      [AlignRight, () => chain().setTextAlign("right").run(), editor.isActive({ textAlign: "right" })],
    ],
    [
      [List, () => chain().toggleBulletList().run(), editor.isActive("bulletList")],
      [ListOrdered, () => chain().toggleOrderedList().run(), editor.isActive("orderedList")],
    ],
    [
      [Link, editLink, editor.isActive("link")],
      [Image, () => picker.current?.click()],
      [Code, () => chain().toggleCode().run(), editor.isActive("code")],
    ],
    [
      [Undo, () => chain().undo().run(), undefined, !editor.can().undo()],
      [Redo, () => chain().redo().run(), undefined, !editor.can().redo()],
    ],
  ];

  return (
    <div className="ec-body">
      <div className="ec-tools" role="group" aria-label={t("format")}>
        {tools.map((group, i) => (
          <div key={i}>
            {group.map(([Icon, run, pressed, disabled], j) => {
              const name = t(`tools.${i}.${j}`);
              return (
                <button
                  type="button"
                  key={name}
                  title={name}
                  aria-label={name}
                  aria-pressed={pressed}
                  disabled={disabled || uploading.current}
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={run}
                >
                  <Icon size={16} />
                </button>
              );
            })}
          </div>
        ))}
        <button className="ec-ai" type="button" disabled>
          <Sparkles size={16} />
          {t("ai")}
        </button>
      </div>
      <input
        hidden
        type="file"
        ref={picker}
        multiple
        accept="image/jpeg,image/png,image/webp"
        onChange={(event) => {
          insertFiles(event.target.files ?? undefined);
          event.target.value = "";
        }}
      />
      {uploading.current && (
        <p className="ec-help" role="status">
          {t("uploading")}
        </p>
      )}
      <EditorContent editor={editor} />
    </div>
  );
}
