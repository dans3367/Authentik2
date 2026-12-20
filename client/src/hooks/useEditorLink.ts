import type { Editor } from "@tiptap/react";
import { useTranslation } from "react-i18next";
import { useToast } from "@/hooks/use-toast";

export function useEditorLink() {
  const { t } = useTranslation(undefined, { keyPrefix: "emailCompose" });
  const { toast } = useToast();
  return (editor: Editor | null) => {
    if (!editor) return;
    const current = editor.getAttributes("link").href ?? "";
    const value = window.prompt(t("linkPrompt"), current)?.trim();
    if (value === undefined) return;
    if (!value) return editor.chain().focus().extendMarkRange("link").unsetLink().run();
    const href = /^[\w+.-]+:/.test(value) ? value : "https://" + value;
    if (!/^(https?:\/\/|mailto:|tel:)\S+$/i.test(href) || !URL.canParse(href)) {
      toast({ title: t("linkError"), variant: "destructive" });
      return;
    }
    if (!current && editor.state.selection.empty) {
      editor
        .chain()
        .focus()
        .insertContent({ type: "text", text: value, marks: [{ type: "link", attrs: { href } }] })
        .run();
    } else {
      editor.chain().focus().extendMarkRange("link").setLink({ href }).run();
    }
  };
}
