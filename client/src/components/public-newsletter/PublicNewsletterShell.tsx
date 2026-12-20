import { useCallback, useEffect, useState, type CSSProperties, type ReactNode } from "react";
import { Link } from "wouter";
import { ArrowLeft, Moon, Sun } from "lucide-react";
import "@/components/newsletter/newsletter.css";
import "./public-newsletter.css";

/**
 * Shared pieces of a shop's public newsletter site (/n/:tenantSlug and its issues).
 * The pages wear the shop's own branding (name, logo, banner, colour, font) on the
 * Tasky layout; Authentik itself stays out of sight.
 */

export interface PublicBranding {
  companyName: string;
  headerMode: string;
  logoUrl: string | null;
  logoSize: string;
  logoAlignment: string;
  bannerUrl: string | null;
  showCompanyName: string;
  primaryColor: string;
  secondaryColor: string;
  accentColor: string;
  pageBackgroundColor?: string;
  fontFamily: string;
  headerText: string | null;
  footerText: string | null;
  socialLinks: Record<string, string> | null;
  website: string | null;
}

export interface PublicTenant {
  name: string;
  slug: string;
}

export function formatIssueDate(dateStr?: string | null, options: Intl.DateTimeFormatOptions = { year: "numeric", month: "long", day: "numeric" }): string {
  if (!dateStr) return "Unpublished";
  const date = new Date(dateStr);
  if (Number.isNaN(date.getTime())) return "Unpublished";
  return date.toLocaleDateString("en-US", options);
}

/** True when the banner header is chosen and there is a banner to show. */
export function usesBanner(branding: PublicBranding) {
  return (branding.headerMode || "logo") === "banner" && !!branding.bannerUrl;
}

/**
 * The reader's light/dark choice for the public site, kept apart from the app's own
 * theme ("blog-theme"). The first visit follows whatever the page already shows
 * (the visitor's system setting). While the site is open it owns the <html> class,
 * so the toggle works even when the system is dark; leaving puts the class back.
 */
export function useBlogTheme() {
  const [dark, setDark] = useState(() => {
    try {
      const stored = localStorage.getItem("blog-theme");
      if (stored) return stored === "dark";
    } catch {}
    return document.documentElement.classList.contains("dark");
  });

  useEffect(() => {
    const root = document.documentElement;
    const had = { dark: root.classList.contains("dark"), light: root.classList.contains("light") };
    return () => {
      root.classList.toggle("dark", had.dark);
      root.classList.toggle("light", had.light);
    };
  }, []);

  useEffect(() => {
    const root = document.documentElement;
    root.classList.toggle("dark", dark);
    root.classList.toggle("light", !dark);
  }, [dark]);

  const toggle = useCallback(() => {
    setDark((prev) => {
      const next = !prev;
      try { localStorage.setItem("blog-theme", next ? "dark" : "light"); } catch {}
      return next;
    });
  }, []);

  return { dark, toggle };
}

const LOGO_HEIGHT: Record<string, number> = { small: 32, medium: 40, large: 48, xlarge: 56 };

/** The shop's logo, or its first letter on a tile tinted with the brand colour. */
function BrandMark({ branding, name }: { branding: PublicBranding; name: string }) {
  if (branding.logoUrl) {
    return (
      <img
        className="pn-logo"
        src={branding.logoUrl}
        alt={name}
        style={{ height: LOGO_HEIGHT[branding.logoSize] ?? 40 }}
      />
    );
  }
  return <span className="pn-initial" aria-hidden>{name.charAt(0).toUpperCase()}</span>;
}

export function PublicNewsletterShell({ branding, tenant, back, dark, onToggleTheme, children }: {
  branding: PublicBranding;
  tenant: PublicTenant;
  /** Show the "All newsletters" link back to the archive. */
  back?: boolean;
  dark: boolean;
  onToggleTheme: () => void;
  children: ReactNode;
}) {
  const name = branding.companyName || tenant.name;
  // A logo usually carries the name; without one, the name is the header.
  const showName = !branding.logoUrl || (branding.showCompanyName || "true") === "true";
  const style = {
    "--brand": branding.primaryColor || "#14151c",
    "--brand-font": branding.fontFamily || "inherit",
  } as CSSProperties;

  return (
    <main className="newsletter-shell pn-shell" style={style}>
      <header className="pn-top pn-width">
        <Link href={`/n/${tenant.slug}`} className="pn-brand" aria-label={`${name} newsletters`} data-testid="link-publication-home">
          <BrandMark branding={branding} name={name} />
          {showName && <span>{name}</span>}
        </Link>
        <div className="pn-top-actions">
          {back && (
            <Link href={`/n/${tenant.slug}`} className="nl-btn pn-back" aria-label="All newsletters" data-testid="link-all-newsletters">
              <ArrowLeft className="h-4 w-4" aria-hidden />
              <b>All newsletters</b>
            </Link>
          )}
          <button
            type="button"
            className="nl-btn pn-theme"
            onClick={onToggleTheme}
            aria-label={dark ? "Switch to light mode" : "Switch to dark mode"}
            title={dark ? "Switch to light mode" : "Switch to dark mode"}
            data-testid="button-toggle-theme"
          >
            {dark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </button>
        </div>
      </header>

      <div className="pn-width pn-main">{children}</div>

      <PublicFooter branding={branding} name={name} />
    </main>
  );
}

const SOCIAL: Array<[key: string, label: string]> = [
  ["facebook", "Facebook"],
  ["twitter", "Twitter"],
  ["instagram", "Instagram"],
  ["linkedin", "LinkedIn"],
];

function PublicFooter({ branding, name }: { branding: PublicBranding; name: string }) {
  const links = SOCIAL.filter(([key]) => branding.socialLinks?.[key]);
  return (
    <footer className="pn-footer pn-width">
      {(links.length > 0 || branding.website) && (
        <nav className="pn-social" aria-label="Follow us">
          {branding.website && (
            <a href={branding.website} target="_blank" rel="noopener noreferrer">Website</a>
          )}
          {links.map(([key, label]) => (
            <a key={key} href={branding.socialLinks![key]} target="_blank" rel="noopener noreferrer">{label}</a>
          ))}
        </nav>
      )}
      {/* A name like "Juniper & Co." already ends the sentence. */}
      <p>{branding.footerText || `© ${new Date().getFullYear()} ${name.replace(/\.+$/, "")}. All rights reserved.`}</p>
    </footer>
  );
}
