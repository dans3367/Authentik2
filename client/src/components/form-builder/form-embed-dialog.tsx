import { useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Check, Copy, Globe, Loader2 } from "lucide-react";
import { useTranslation } from "react-i18next";
import { parseEmbedOrigins } from "@shared/formEmbed";
import { formEmbedSnippet } from "@/lib/formUrl";
import { useReduxAuth } from "@/hooks/useReduxAuth";
import { apiRequest } from "@/lib/queryClient";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";

const embedWebsitesUrl = "/api/forms/embed/websites";

interface Props {
  form: { id: string; title: string };
  canEdit: boolean;
  onClose: () => void;
}

export function FormEmbedDialog({ form, canEdit, onClose }: Props) {
  const { t } = useTranslation(undefined, { keyPrefix: "formsPage.embed" });
  const { user } = useReduxAuth();
  const queryClient = useQueryClient();
  // The website list belongs to the account, even when the library is filtered by shop.
  const websitesKey = [embedWebsitesUrl, user?.tenantId];
  const websites = useQuery({
    queryKey: websitesKey,
    queryFn: async ({ signal }): Promise<string[]> => {
      const response = await apiRequest("GET", embedWebsitesUrl, undefined, { signal });
      return (await response.json()).origins;
    },
    staleTime: 0,
    refetchOnWindowFocus: true,
  });
  const saved = websites.data;
  const [draft, setDraft] = useState<string | null>(null);
  const [confirmDisable, setConfirmDisable] = useState(false);
  const sites = draft ?? saved?.join("\n") ?? "";
  const editing = canEdit && saved !== undefined && draft !== null;
  const [copyStatus, setCopyStatus] = useState<"copy" | "copied" | "manual">("copy");
  const code = useRef<HTMLTextAreaElement>(null);
  const origins = parseEmbedOrigins(sites.split("\n").map(line => line.trim()).filter(Boolean));
  const save = useMutation({
    mutationFn: async (origins: string[]) => {
      const response = await apiRequest("PUT", embedWebsitesUrl, { origins });
      return (await response.json()).origins as string[];
    },
    onSuccess: async origins => {
      await queryClient.cancelQueries({ queryKey: websitesKey });
      queryClient.setQueryData(websitesKey, origins);
      setDraft(null);
      setConfirmDisable(false);
      setCopyStatus("copy");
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
          <DialogTitle>{t(editing ? "manage" : "title")}</DialogTitle>
          <DialogDescription>
            {editing ? t("scope") : t("description", { title: form.title })}
          </DialogDescription>
        </DialogHeader>
        {save.isSuccess && saved?.length === 0 && <p role="status">{t("disabled")}</p>}
        {confirmDisable ? (
          <>
            <p>{t("confirmDisable")}</p>
            {save.isError && <p role="alert" className="text-red-600">{t("error")}</p>}
            <div className="flex flex-wrap justify-end gap-2">
              <Button variant="outline" disabled={save.isPending} onClick={() => setConfirmDisable(false)}>
                {t("cancel")}
              </Button>
              <Button variant="destructive" disabled={save.isPending} onClick={() => save.mutate([])}>
                {t("disableAll")}
              </Button>
            </div>
          </>
        ) : editing ? (
          <>
            <div className="grid gap-2">
              <label className="font-bold" htmlFor="embed-sites">{t("sites")}</label>
              <Textarea id="embed-sites" dir="ltr" rows={3} spellCheck={false}
                aria-describedby="embed-help" aria-invalid={!origins}
                placeholder="https://www.example.com" value={sites} disabled={save.isPending}
                onChange={event => { setDraft(event.target.value); save.reset(); }} />
              <p id="embed-help" className={origins ? "text-muted-foreground" : "text-red-600"}>
                {t(origins ? "help" : "invalid")}
              </p>
            </div>
            {save.isError && <p role="alert" className="text-red-600">{t("error")}</p>}
            <div className="flex flex-wrap justify-end gap-2">
              <Button variant="ghost" disabled={save.isPending} onClick={() => { save.reset(); setDraft(null); }}>
                {t("cancel")}
              </Button>
              {saved.length > 0 && (
                <Button variant="outline" disabled={save.isPending} onClick={() => { save.reset(); setConfirmDisable(true); }}>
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
              {saved ? (
                saved.length ? saved.map(site => <span key={site} dir="ltr">{site}</span>) : <p>{t("empty")}</p>
              ) : websites.isError ? (
                <div role="alert">
                  {t("loadError")} <button className="underline" onClick={() => websites.refetch()}>{t("retry")}</button>
                </div>
              ) : <Loader2 className="size-4 animate-spin" />}
            </div>
            <label className="grid gap-2">
              {t("instructions")}
              <Textarea dir="ltr" className="bg-muted font-mono text-xs md:text-xs" rows={8}
                ref={code} readOnly spellCheck={false} value={snippet} onFocus={event => event.target.select()} />
            </label>
            {copyStatus === "manual" && <p role="status">{t("manual")}</p>}
            <div className="flex flex-wrap justify-end gap-2">
              {canEdit && (
                <Button variant="outline" disabled={!saved} onClick={() => setDraft(sites)}>
                  {t("manage")}
                </Button>
              )}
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
