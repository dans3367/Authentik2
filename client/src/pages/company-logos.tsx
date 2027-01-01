import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { Image, Loader2, Save } from "lucide-react";
import { apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { LogoUpload, useLogoUpload } from "./management-design-logo";

type Logos = { logoUrl: string | null; darkLogoUrl: string | null };

export function CompanyLogos({ tenantId }: { tenantId: string }) {
  const { t } = useTranslation(undefined, { keyPrefix: "companyLogos" });
  const { toast } = useToast();
  const client = useQueryClient();
  const key = ["/api/company/logos", tenantId];
  const [changes, setChanges] = useState<Partial<Logos>>({});
  const { data, isError, refetch } = useQuery<Logos>({
    queryKey: key,
    queryFn: async ({ signal }) => (await apiRequest("GET", key[0], undefined, { signal })).json(),
    staleTime: 0,
    refetchOnWindowFocus: true,
  });
  const save = useMutation({
    mutationFn: async (patch: Partial<Logos>): Promise<Logos> =>
      (await apiRequest("PATCH", key[0], patch)).json(),
    onSuccess: async logos => {
      await client.cancelQueries({ queryKey: key });
      client.setQueryData(key, logos);
      setChanges({});
      for (const query of ["/api/master-email-design", "/api/blog-design", "/api/forms/branding", "/api/availability/branding", "public-newsletters", "public-newsletter"]) {
        void client.invalidateQueries({ queryKey: [query] });
      }
      toast({ title: t("saved") });
    },
  });
  const update = (field: keyof Logos, value: string | null) => {
    save.reset();
    setChanges(prev => ({ ...prev, [field]: value }));
  };
  const standard = useLogoUpload(url => update("logoUrl", url));
  const white = useLogoUpload(url => update("darkLogoUrl", url));
  const busy = standard.isPending || white.isPending || save.isPending;
  const draft = { ...data, ...changes };

  useEffect(() => {
    if (location.hash === "#company-logos") document.getElementById("company-logos")?.scrollIntoView();
  }, []);

  return (
    <section id="company-logos" className="cp-logos" aria-labelledby="company-logo-title">
      <h2 id="company-logo-title">{t("title")}</h2>
      <p>{t("description")}</p>
      {data ? (
        <>
          <div className="cp-logo-grid">
            {(["logoUrl", "darkLogoUrl"] as const).map(field => {
              const light = field === "darkLogoUrl";
              const version = light ? "white" : "dark";
              const url = draft[field];
              return (
                <div key={field} className="cp-logo-slot" role="group" aria-label={t(version + ".title")}>
                  <h3>{t(version + ".title")}</h3>
                  <p>{t(version + ".hint")}</p>
                  <LogoUpload
                    upload={light ? white : standard}
                    darkMode={light}
                    logoUrl={url && /^https?:\/\//i.test(url) ? url : null}
                    disabled={busy}
                    onRemove={() => update(field, null)}
                    labels={{
                      upload: t(version + (url ? ".replace" : ".upload")),
                      remove: t(version + ".remove"),
                      alt: t(version + ".title"),
                    }}
                    placeholder={<span className="cp-logo-placeholder"><Image size={28} aria-hidden /></span>}
                  />
                </div>
              );
            })}
          </div>
          {save.isError && <p role="alert">{t("error")}</p>}
          {!!Object.keys(changes).length && (
            <div className="cp-actions">
              <button className="nl-btn" disabled={busy} onClick={() => { setChanges({}); save.reset(); }}>{t("cancel")}</button>
              <button className="nl-btn nl-primary" disabled={busy} onClick={() => save.mutate(changes)}>
                {save.isPending ? <Loader2 className="animate-spin" size={16} /> : <Save size={16} />}
                {t("save")}
              </button>
            </div>
          )}
        </>
      ) : isError ? (
        <p role="alert">{t("loadError")} <button className="underline" onClick={() => refetch()}>{t("retry")}</button></p>
      ) : <Loader2 className="animate-spin" size={20} />}
    </section>
  );
}
