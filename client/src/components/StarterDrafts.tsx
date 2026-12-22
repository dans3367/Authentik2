import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { useMutation, useQueryClient, type QueryKey } from "@tanstack/react-query";
import { Loader2, XCircle } from "lucide-react";
import type { StarterKind, StarterStatus } from "@shared/starters";
import { apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { useStarterNotification } from "./newsletter/StarterNotification";
import "./starter-drafts.css";

type Options = {
  kind: StarterKind;
  libraryKey: QueryKey;
  starters?: StarterStatus | null;
  hasDrafts: boolean;
  canCreate: boolean;
  picker: (onGenerate: (style: string) => void) => ReactNode;
};

export function useStarterDrafts(options: Options) {
  const { kind, libraryKey, starters, hasDrafts, canCreate } = options;
  const { t } = useTranslation();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const prefix = kind === "form" ? "formsPage.starters" : "newsletter.starters";
  const generate = useMutation({
    mutationFn: async (request: { style: string } | { retry: true }) => {
      await apiRequest("POST", `/api/${kind}s/ai/starters`, request);
    },
    onSuccess: async () => {
      await queryClient.cancelQueries({ queryKey: libraryKey });
      queryClient.setQueryData(libraryKey, (data?: { starters?: StarterStatus | null }) => data && ({
        ...data, starters: { ready: data.starters?.ready ?? 0, failed: false },
      }));
      void queryClient.invalidateQueries({ queryKey: libraryKey.slice(0, 1) });
    },
    onError: (err: Error & { data?: { message?: string } }) => {
      toast({ title: t(`${prefix}.startError`), description: err.data?.message, variant: "destructive" });
      void queryClient.invalidateQueries({ queryKey: libraryKey });
    },
  });
  useStarterNotification(JSON.stringify(libraryKey), kind, starters ?? null, hasDrafts);
  const working = generate.isPending || (!!starters && !starters.failed);
  const progress = t(`${prefix}.progress`, { ready: starters?.ready ?? 0 });
  const retry = canCreate && <button className="nl-btn" onClick={() => generate.mutate({ retry: true })}>
    {t("newsletter.starters.retry")}
  </button>;
  const status = (working || starters?.failed) && (
    <div className="nl-starter-status" role="status">
      {working ? <Loader2 className="animate-spin" size={18}/> : <XCircle size={18}/>}
      <strong>{t(`${prefix}.${working ? "working" : "failed"}`)}</strong>
      {progress}
      {!working && retry}
    </div>
  );
  const onGenerate = (style: string) => generate.mutate({ style });
  let button: ReactNode;
  if (working) button = <button className="nl-btn" disabled><Loader2 className="animate-spin" size={18}/>{progress}</button>;
  else if (starters?.failed) button = retry;
  else if (canCreate) button = options.picker(onGenerate);
  return { button, status, working };
}
