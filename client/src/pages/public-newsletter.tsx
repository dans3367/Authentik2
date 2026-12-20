import { useEffect, useState } from "react";
import { Link, useParams } from "wouter";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { ArrowLeft, ArrowRight, Globe, Loader2, Newspaper } from "lucide-react";
import { StandaloneShell, StatePanel } from "@/components/TaskyStandalone";
import {
  PublicNewsletterShell,
  formatIssueDate,
  usesBanner,
  useBlogTheme,
  type PublicBranding,
  type PublicTenant,
} from "@/components/public-newsletter/PublicNewsletterShell";

interface NewsletterSummary {
  id: string;
  title: string;
  subject: string;
  webSlug: string;
  publishedAt: string;
  createdAt: string;
}

interface PublicNewsletterListResponse {
  tenant: PublicTenant;
  branding: PublicBranding;
  newsletters: NewsletterSummary[];
  pagination: { page: number; limit: number; total: number; totalPages: number };
}

const TONES = ["blue", "green", "peach", "lilac", "yellow", "pink"] as const;

/** /n/:tenantSlug: a shop's public archive of published newsletters. */
export default function PublicNewsletterHub() {
  const { tenantSlug } = useParams<{ tenantSlug: string }>();
  const [page, setPage] = useState(1);
  const { dark, toggle: toggleTheme } = useBlogTheme();

  const { data, isLoading, isError, isPlaceholderData } = useQuery<PublicNewsletterListResponse>({
    queryKey: ["public-newsletters", tenantSlug, page],
    queryFn: async () => {
      const res = await fetch(`/api/public/newsletters/${encodeURIComponent(tenantSlug)}?page=${page}&limit=12`);
      if (!res.ok) throw new Error("Not found");
      return res.json();
    },
    enabled: !!tenantSlug,
    // Keep the current page on screen while the next one loads.
    placeholderData: keepPreviousData,
  });

  useEffect(() => {
    if (data) document.title = `${data.branding.companyName || data.tenant.name} — Newsletters`;
  }, [data]);

  const goToPage = (next: number) => {
    setPage(next);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  if (isLoading) {
    return (
      <StandaloneShell hideBrand>
        <StatePanel tone="lilac" icon={<Loader2 className="animate-spin" />} title="Loading newsletters" text="Please wait..." testId="state-loading" />
      </StandaloneShell>
    );
  }

  if (isError || !data) {
    return (
      <StandaloneShell hideBrand>
        <StatePanel
          tone="peach"
          icon={<Globe />}
          title="Publication not found"
          text="The newsletter publication you're looking for doesn't exist or is no longer available."
          testId="state-not-found"
        />
      </StandaloneShell>
    );
  }

  const { branding, newsletters, pagination, tenant } = data;
  const name = branding.companyName || tenant.name;
  const align = branding.logoAlignment === "left" || branding.logoAlignment === "right" ? branding.logoAlignment : "center";

  return (
    <PublicNewsletterShell branding={branding} tenant={tenant} dark={dark} onToggleTheme={toggleTheme}>
      <section className="pn-hero" data-align={align} aria-labelledby="publication-title">
        {usesBanner(branding) && <img className="pn-banner" src={branding.bannerUrl!} alt="" />}
        <div className="pn-hero-text">
          <span className="pn-kicker"><Newspaper className="h-3.5 w-3.5" aria-hidden /> Newsletter archive</span>
          <h1 id="publication-title">{name}</h1>
          {branding.headerText && <p>{branding.headerText}</p>}
          {pagination.total > 0 && (
            <span className="pn-count" data-testid="text-issue-count">
              {pagination.total} {pagination.total === 1 ? "issue" : "issues"}
            </span>
          )}
        </div>
      </section>

      {newsletters.length === 0 ? (
        <section className="pn-empty" data-testid="state-empty">
          <span aria-hidden><Newspaper /></span>
          <h2>No newsletters published yet</h2>
          <p>Check back soon for updates.</p>
        </section>
      ) : (
        <>
          <ul className="pn-grid" aria-busy={isPlaceholderData || undefined} data-testid="list-newsletters">
            {newsletters.map((nl, index) => (
              <li key={nl.id}>
                <Link href={`/n/${tenant.slug}/${nl.webSlug}`} className="pn-issue" data-testid={`link-newsletter-${nl.id}`}>
                  <span className="pn-date" data-tone={TONES[index % TONES.length]} aria-hidden>
                    <small>{formatIssueDate(nl.publishedAt, { month: "short" })}</small>
                    <b>{formatIssueDate(nl.publishedAt, { day: "numeric" })}</b>
                  </span>
                  <time dateTime={nl.publishedAt}>{formatIssueDate(nl.publishedAt)}</time>
                  <h2>{nl.title}</h2>
                  {nl.subject && nl.subject !== nl.title && <p>{nl.subject}</p>}
                  <span className="pn-read">
                    Read issue <ArrowRight className="h-4 w-4" aria-hidden />
                  </span>
                </Link>
              </li>
            ))}
          </ul>

          {pagination.totalPages > 1 && (
            <nav className="pn-pages" aria-label="Pages">
              <button type="button" className="nl-btn" onClick={() => goToPage(Math.max(1, page - 1))} disabled={page <= 1 || isPlaceholderData} data-testid="button-previous-page">
                <ArrowLeft className="h-4 w-4" /> Previous
              </button>
              <span aria-live="polite">Page {page} of {pagination.totalPages}</span>
              <button type="button" className="nl-btn" onClick={() => goToPage(Math.min(pagination.totalPages, page + 1))} disabled={page >= pagination.totalPages || isPlaceholderData} data-testid="button-next-page">
                Next <ArrowRight className="h-4 w-4" />
              </button>
            </nav>
          )}
        </>
      )}
    </PublicNewsletterShell>
  );
}
