import { useRef, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Check, Copy, Globe, Loader2 } from "lucide-react";
import { useTranslation } from "react-i18next";
import { parseEmbedOrigins } from "@shared/formEmbed";
import { formEmbedSnippet } from "@/lib/formUrl";
import { apiRequest } from "@/lib/queryClient";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";

interface Props {
  form: { id: string; title: string; isEmbeddable: boolean; embedOrigins: string[] };
  canEdit: boolean;
  onClose: () => void;
}

export function FormEmbedDialog({ form, canEdit, onClose }: Props) {
  const { t } = useTranslation(undefined, { keyPrefix: "formsPage.embed" });
  const client = useQueryClient();
  const [saved, setSaved] = useState(form.isEmbeddable ? form.embedOrigins ?? [] : []);
  const [sites, setSites] = useState(saved.join("\n"));
  const [editing, setEditing] = useState(!saved.length);
  const [copyStatus, setCopyStatus] = useState<"copy" | "copied" | "manual">("copy");
  const code = useRef<HTMLTextAreaElement>(null);
  const origins = parseEmbedOrigins(sites.split("\n").map(line => line.trim()).filter(Boolean));
  const save = useMutation({
    mutationFn: async (origins: string[]) => {
      const response = await apiRequest("PUT", `/api/forms/${form.id}/embed`, { origins });
      return (await response.json()).origins as string[];
    },
    onSuccess: origins => {
      setSaved(origins);
      setSites(origins.join("\n"));
      setEditing(!origins.length);
      setCopyStatus("copy");
      client.invalidateQueries({ queryKey: ["/api/forms"] });
    },
  });

  const snippet = formEmbedSnippet(form.id);
  async function copy() {
    try {
      await navigator.clipboard.writeText(snippet);
      setCopyStatus("copied");
    } catch {
      code.current?.select();
      setCopyStatus("manual");
    }
  }

  return (
    <Dialog open onOpenChange={open => !open && onClose()}>
      <DialogContent className="forms-dialog">
        <DialogHeader>
          <DialogTitle>{t("title")}</DialogTitle>
          <DialogDescription>{t("description", { title: form.title })}</DialogDescription>
        </DialogHeader>
        {editing && canEdit ? (
          <>
            <div className="grid gap-2">
              <label className="font-bold" htmlFor="embed-sites">{t("sites")}</label>
              <Textarea id="embed-sites" dir="ltr" rows={3} spellCheck={false}
                aria-describedby="embed-help" aria-invalid={!origins}
                placeholder="https://www.example.com" value={sites} disabled={save.isPending}
                onChange={event => { setSites(event.target.value); save.reset(); }} />
              <p id="embed-help" className={origins ? "text-muted-foreground" : "text-red-600"}>
                {t(origins ? "help" : "invalid")}
              </p>
            </div>
            {save.isError && <p role="alert" className="text-red-600">{t("error")}</p>}
            {save.isSuccess && !saved.length && <p role="status">{t("disabled")}</p>}
            <div className="flex flex-wrap justify-end gap-2">
              {saved.length > 0 && (
                <Button variant="outline" disabled={save.isPending} onClick={() => save.mutate([])}>
                  {t("disable")}
                </Button>
              )}
              <Button disabled={save.isPending || !origins?.length} onClick={() => origins && save.mutate(origins)}>
                {save.isPending ? <Loader2 className="animate-spin" /> : <Globe />}
                {t("save")}
              </Button>
            </div>
          </>
        ) : (
          <>
            <div className="grid gap-1">
              <span className="font-bold">{t("sites")}</span>
              {saved.map(site => <span key={site} dir="ltr">{site}</span>)}
            </div>
            <label className="grid gap-2">
              {t("instructions")}
              <Textarea dir="ltr" className="bg-muted font-mono text-xs md:text-xs" rows={8}
                ref={code} readOnly spellCheck={false} value={snippet} onFocus={event => event.target.select()} />
            </label>
            {copyStatus === "manual" && <p role="status">{t("manual")}</p>}
            <div className="flex flex-wrap justify-end gap-2">
              {canEdit && <Button variant="outline" onClick={() => setEditing(true)}>{t("manage")}</Button>}
              <Button onClick={copy} aria-live="polite">
                {copyStatus === "copied" ? <Check /> : <Copy />}
                {t(copyStatus === "copied" ? "copied" : "copy")}
              </Button>
            </div>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
