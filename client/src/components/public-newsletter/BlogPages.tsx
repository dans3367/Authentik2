import type { ReactNode } from "react";
import { ArrowLeft, ArrowRight, ArrowUpRight, Calendar, Eye, Newspaper, Feather, Layers } from "lucide-react";
import { GridOrbit, IssueCover, JournalLandscape } from "./BlogArtwork";
import {
  BlogLink,
  formatIssueDate,
  usesBanner,
  type PublicBranding,
  type PublicTenant,
} from "./PublicNewsletterShell";

export interface BlogIssue {
  id: string;
  title: string;
  subject: string;
  webSlug: string;
  publishedAt: string;
}

interface BlogPageProps {
  branding: PublicBranding;
  tenant: PublicTenant;
}

/** The editor supplies sample issues and keeps navigation inside the preview. */
export function BlogArchive({
  branding,
  tenant,
  issues,
  total,
  busy,
  onOpen,
}: BlogPageProps & {
  issues: BlogIssue[];
  total: number;
  busy?: boolean;
  onOpen?: (issue: BlogIssue) => void;
}) {
  const name = branding.companyName || tenant.name;
  const showName = branding.showCompanyName !== "false";
  const journal = branding.templateId === "journal";
  const banner = usesBanner(branding);
  const count = total > 0 && (
    <span className="pn-count" data-testid="text-issue-count">
      {total} {total === 1 ? "issue" : "issues"}
    </span>
  );
  return (
    <>
      <section className="pn-hero" data-align={branding.logoAlignment} aria-labelledby="publication-title">
        <div className="pn-hero-text">
          <div className="pn-edition">
            {showName && (
              <span className="pn-kicker">
                {!journal && <Layers size={16} aria-hidden />} Newsletter archive
              </span>
            )}
            {journal && (
              <span className="pn-fleuron" aria-hidden>
                <Feather size={18} />
              </span>
            )}
            {count}
          </div>
          <h1 id="publication-title">{showName ? name : "Newsletter archive"}</h1>
          {branding.headerText && <p>{branding.headerText}</p>}
        </div>
        {banner ? (
          <img className="pn-banner" src={branding.bannerUrl!} alt="" />
        ) : journal ? (
          <JournalLandscape />
        ) : (
          <GridOrbit />
        )}
      </section>

      {issues.length === 0 ? (
        <section className="pn-empty" data-testid="state-empty">
          <span aria-hidden>
            <Newspaper />
          </span>
          <h2>No newsletters published yet</h2>
          <p>Check back soon for updates.</p>
        </section>
      ) : (
        <ul className="pn-grid" aria-busy={busy || undefined} data-testid="list-newsletters">
          {issues.map((issue) => (
            <li key={issue.id}>
              <BlogLink
                href={`/n/${tenant.slug}/${issue.webSlug}`}
                onPreview={onOpen && (() => onOpen(issue))}
                className="pn-issue"
                data-testid={`link-newsletter-${issue.id}`}
              >
                {!journal && <IssueCover id={issue.id} />}
                <time dateTime={issue.publishedAt}>
                  {journal ? (
                    <>
                      <b>{formatIssueDate(issue.publishedAt, { day: "2-digit" })}</b>
                      {formatIssueDate(issue.publishedAt, { month: "short", year: "numeric" })}
                    </>
                  ) : (
                    formatIssueDate(issue.publishedAt)
                  )}
                </time>
                <h2>{issue.title}</h2>
                {issue.subject && issue.subject !== issue.title && <p>{issue.subject}</p>}
                <span className="pn-read">
                  <span>Read issue</span>
                  {journal ? <ArrowRight size={20} aria-hidden /> : <ArrowUpRight size={18} aria-hidden />}
                </span>
              </BlogLink>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

export function BlogArticle({
  branding,
  tenant,
  issue,
  unpublished,
  onHome,
  children,
}: BlogPageProps & {
  issue: BlogIssue;
  unpublished?: boolean;
  onHome?: () => void;
  children: ReactNode;
}) {
  return (
    <>
      <article className="pn-article pn-post" aria-labelledby="newsletter-title">
        {usesBanner(branding) ? (
          <img className="pn-banner pn-banner-wide" src={branding.bannerUrl!} alt="" />
        ) : branding.templateId === "journal" ? (
          <JournalLandscape />
        ) : (
          <IssueCover id={issue.id} />
        )}
        <header className="pn-article-head">
          <div className="pn-meta">
            <span className="pn-chip">
              <Calendar size={14} aria-hidden />
              <time dateTime={issue.publishedAt}>{formatIssueDate(issue.publishedAt)}</time>
            </span>
            {unpublished && (
              <span className="pn-chip pn-preview" data-testid="badge-preview">
                <Eye size={14} aria-hidden /> Preview
              </span>
            )}
          </div>
          <h1 id="newsletter-title" data-testid="text-newsletter-title">
            {issue.title}
          </h1>
          {issue.subject && issue.subject !== issue.title && <p>{issue.subject}</p>}
          {branding.templateId === "journal" && (
            <span className="pn-fleuron" aria-hidden>
              <Feather size={18} />
            </span>
          )}
        </header>
        {children}
      </article>
      <div className="pn-after">
        <BlogLink
          href={`/n/${tenant.slug}`}
          onPreview={onHome}
          className="nl-btn"
          data-testid="link-back-to-archive"
        >
          <ArrowLeft size={16} /> Back to all newsletters
        </BlogLink>
      </div>
    </>
  );
}
