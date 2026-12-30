import { ZippFooter } from "@shared/ZippFooter";
import { useEffect, useState } from "react";
import { useParams } from "wouter";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { ArrowLeft, ArrowRight, Globe, Loader2 } from "lucide-react";
import { StandaloneShell, StatePanel } from "@/components/TaskyStandalone";
import {
  PublicNewsletterShell,
  useBlogTheme,
  type PublicBranding,
  type PublicTenant,
} from "@/components/public-newsletter/PublicNewsletterShell";
import { BlogArchive, type BlogIssue } from "@/components/public-newsletter/BlogPages";

interface PublicNewsletterListResponse {
  tenant: PublicTenant;
  branding: PublicBranding;
  newsletters: BlogIssue[];
  pagination: { page: number; limit: number; total: number; totalPages: number };
}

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
          title="Publication not found"
          text="The newsletter publication you're looking for doesn't exist or is no longer available."
          testId="state-not-found"
        />
        <ZippFooter />
      </StandaloneShell>
    );
  }

  const { branding, newsletters, pagination, tenant } = data;

  return (
    <PublicNewsletterShell branding={branding} tenant={tenant} dark={dark} onToggleTheme={toggleTheme}>
      <BlogArchive
        branding={branding}
        tenant={tenant}
        issues={newsletters}
        total={pagination.total}
        busy={isPlaceholderData}
      />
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
    </PublicNewsletterShell>
  );
}
