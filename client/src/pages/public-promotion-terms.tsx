import { ZippFooter } from "@shared/ZippFooter";
import { useEffect } from "react";
import { useTranslation } from "react-i18next";
import { Link, useParams } from "wouter";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft, Clock, Globe, Loader2, ScrollText } from "lucide-react";
import { StandaloneShell, StatePanel } from "@/components/TaskyStandalone";
import {
  PublicNewsletterShell,
  formatIssueDate,
  usesBanner,
  useBlogTheme,
  type PublicBranding,
  type PublicTenant,
} from "@/components/public-newsletter/PublicNewsletterShell";

interface PromotionTerms {
  id: string;
  title: string;
  termsContent: string;
  updatedAt: string | null;
}

interface PublicPromotionTermsResponse {
  tenant: PublicTenant;
  branding: PublicBranding;
  promotion: PromotionTerms;
}

/**
 * /p/:tenantSlug/:promotionId/terms: a promotion's terms & conditions on the shop's
 * public site, linked from promotion emails. Shares the newsletter site's shell.
 */
export default function PublicPromotionTerms() {
  const { t } = useTranslation(undefined, { keyPrefix: "loyalty" });
  const { tenantSlug, promotionId } = useParams<{ tenantSlug: string; promotionId: string }>();
  const { dark, toggle: toggleTheme } = useBlogTheme();

  const { data, isLoading, isError } = useQuery<PublicPromotionTermsResponse>({
    queryKey: ["public-promotion-terms", tenantSlug, promotionId],
    queryFn: async () => {
      const res = await fetch(`/api/public/promotions/${encodeURIComponent(tenantSlug)}/${encodeURIComponent(promotionId)}/terms`);
      if (!res.ok) throw new Error("Not found");
      return res.json();
    },
    enabled: !!tenantSlug && !!promotionId,
  });

  useEffect(() => {
    if (data) {
      document.title = `Terms & Conditions — ${data.promotion.title} — ${data.branding.companyName || data.tenant.name}`;
    }
  }, [data]);

  if (isLoading) {
    return (
      <StandaloneShell hideBrand>
        <StatePanel tone="lilac" icon={<Loader2 className="animate-spin" />} title="Loading terms" text="Please wait..." testId="state-loading" />
        <ZippFooter />
      </StandaloneShell>
    );
  }

  if (isError || !data) {
    return (
      <StandaloneShell hideBrand>
        <StatePanel
          tone="peach"
          icon={<Globe />}
          title="Terms not found"
          text="These terms don't exist or are no longer available."
          testId="state-not-found"
        />
        <ZippFooter />
      </StandaloneShell>
    );
  }

  const { branding, promotion, tenant } = data;
  // The server sends the terms already sanitized (sanitizeEmailHtml), or "" when there are none.
  const terms = promotion.termsContent || "";
  const hasTerms = terms.replace(/<[^>]*>/g, "").trim().length > 0;
  const updated = promotion.updatedAt ? formatIssueDate(promotion.updatedAt) : "";

  return (
    <PublicNewsletterShell branding={branding} tenant={tenant} back dark={dark} onToggleTheme={toggleTheme}>
      {usesBanner(branding) && <img className="pn-banner pn-banner-wide" src={branding.bannerUrl!} alt="" />}

      <article className="pn-article" aria-labelledby="terms-title">
        <header className="pn-article-head">
          <div className="pn-meta">
            <span className="pn-chip">
              <ScrollText className="h-3.5 w-3.5" aria-hidden /> Terms &amp; Conditions
            </span>
            {updated && updated !== "Unpublished" && (
              <span className="pn-chip pn-chip-plain" data-testid="text-terms-updated">
                <Clock className="h-3.5 w-3.5" aria-hidden />
                Last updated <time dateTime={promotion.updatedAt!}>{updated}</time>
              </span>
            )}
          </div>
          <h1 id="terms-title" data-testid="text-promotion-title">{promotion.title}</h1>
        </header>

        {hasTerms && <div className="pn-content pn-terms" data-testid="terms-content" dangerouslySetInnerHTML={{ __html: terms }} />}
        <section className="pn-content pn-terms">
          <h2>{t("termsOffers")}</h2>
          <p>{t("termsOfferRules", { business: branding.companyName || tenant.name })}</p>
          <h2>{t("termsEmail")}</h2>
          <p>{t("termsMarketing", { business: branding.companyName || tenant.name })}</p>
        </section>
      </article>

      <div className="pn-after">
        <Link href={`/n/${tenant.slug}`} className="nl-btn" data-testid="link-back-to-archive">
          <ArrowLeft className="h-4 w-4" /> Back to all newsletters
        </Link>
      </div>
    </PublicNewsletterShell>
  );
}
