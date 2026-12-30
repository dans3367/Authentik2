import { ZippFooter } from "@shared/ZippFooter";
import { useEffect, useMemo } from "react";
import { Link, useParams } from "wouter";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft, Globe, Loader2 } from "lucide-react";
import { StandaloneShell, StatePanel } from "@/components/TaskyStandalone";
import {
  PublicNewsletterShell,
  useBlogTheme,
  type PublicBranding,
  type PublicTenant,
} from "@/components/public-newsletter/PublicNewsletterShell";
import { BlogArticle, type BlogIssue } from "@/components/public-newsletter/BlogPages";

interface NewsletterDetail extends BlogIssue {
  content: string;
  createdAt: string;
}

interface PublicNewsletterViewResponse {
  tenant: PublicTenant;
  branding: PublicBranding;
  newsletter: NewsletterDetail;
}

/**
 * The stored content is a whole email document; keep only what goes inside <body>
 * so it renders inline. The server has already sanitized it (sanitizeEmailHtml).
 */
function emailBody(html: string) {
  return html
    .replace(/<!DOCTYPE[^>]*>/i, "")
    .replace(/<html[^>]*>/i, "").replace(/<\/html>/i, "")
    .replace(/<head[^>]*>[\s\S]*?<\/head>/i, "")
    .replace(/<body[^>]*>/i, "").replace(/<\/body>/i, "");
}

/**
 * /n/:tenantSlug/:newsletterSlug: one published issue on a shop's public site.
 * /n/preview/:tenantSlug/:newsletterId: the same page for an issue that isn't published yet.
 */
export default function PublicNewsletterView() {
  const { tenantSlug, newsletterSlug, newsletterId } = useParams<{ tenantSlug: string; newsletterSlug?: string; newsletterId?: string }>();
  const isPreviewRoute = Boolean(newsletterId);
  const { dark, toggle: toggleTheme } = useBlogTheme();

  const { data, isLoading, isError } = useQuery<PublicNewsletterViewResponse>({
    queryKey: ["public-newsletter", tenantSlug, newsletterSlug, newsletterId],
    queryFn: async () => {
      const endpoint = isPreviewRoute
        ? `/api/public/newsletters/preview/${encodeURIComponent(tenantSlug)}/${encodeURIComponent(newsletterId!)}`
        : `/api/public/newsletters/${encodeURIComponent(tenantSlug)}/${encodeURIComponent(newsletterSlug!)}`;
      const res = await fetch(endpoint);
      if (!res.ok) throw new Error("Not found");
      return res.json();
    },
    enabled: !!tenantSlug && (!!newsletterSlug || !!newsletterId),
  });

  useEffect(() => {
    if (data) document.title = `${data.newsletter.title} — ${data.branding.companyName || data.tenant.name}`;
  }, [data]);

  // Open each issue at the top, not where the archive was scrolled to.
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [newsletterSlug, newsletterId]);

  const html = useMemo(() => emailBody(data?.newsletter.content || ""), [data]);

  if (isLoading) {
    return (
      <StandaloneShell hideBrand>
        <StatePanel tone="lilac" icon={<Loader2 className="animate-spin" />} title="Loading newsletter" text="Please wait..." testId="state-loading" />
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
          title="Newsletter not found"
          text="This newsletter doesn't exist or is no longer available."
          testId="state-not-found"
        >
          {tenantSlug && (
            <Link href={`/n/${tenantSlug}`} className="nl-btn ts-ghost" data-testid="link-all-newsletters">
              <ArrowLeft className="h-4 w-4" /> See all newsletters
            </Link>
          )}
        </StatePanel>
        <ZippFooter />
      </StandaloneShell>
    );
  }

  const { branding, newsletter, tenant } = data;
  const displayDate = newsletter.publishedAt || newsletter.createdAt;

  return (
    <PublicNewsletterShell branding={branding} tenant={tenant} back dark={dark} onToggleTheme={toggleTheme}>
      <BlogArticle
        branding={branding}
        tenant={tenant}
        issue={{ ...newsletter, publishedAt: displayDate }}
        unpublished={isPreviewRoute}
      >
        <div className="pn-content" data-testid="newsletter-content" dangerouslySetInnerHTML={{ __html: html }} />
      </BlogArticle>
    </PublicNewsletterShell>
  );
}
