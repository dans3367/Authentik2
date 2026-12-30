import { ZippFooter } from "@shared/ZippFooter";
import { useCallback, useEffect, useState, type CSSProperties, type ReactNode } from "react";
import { Link } from "wouter";
import { ArrowLeft, Moon, Sun } from "lucide-react";
import { resolveBlogTemplate, type BlogTemplate } from "@shared/blogTemplates";
import { LOGO_HEIGHT } from "@/lib/designLogo";
import "@/components/newsletter/newsletter.css";
import "./public-newsletter.css";

/**
 * Shared pieces of a shop's public newsletter site (/n/:tenantSlug and its issues).
 * The pages wear the shop's own branding (name, logo, banner, colour, font) on the
 * Tasky layout with a small Zipp credit after the publication footer.
 */

export interface PublicBranding {
  templateId?: BlogTemplate;
  companyName: string;
  headerMode: string;
  logoUrl: string | null;
  darkLogoUrl?: string | null;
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
  website?: string | null;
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

// Choose readable foregrounds for text that sits directly on a custom background.
function isDarkHex(color = "") {
  if (!/^#([a-f\d]{3}|[a-f\d]{6}|[a-f\d]{8})$/i.test(color)) return false;
  const hex = color.length === 4 ? color.slice(1).replace(/./g, "$&$&") : color.slice(1);
  const alpha = hex.length === 8 ? parseInt(hex.slice(6), 16) / 255 : 1;
  const [r, g, b] = [0, 2, 4].map(offset => {
    const c = (parseInt(hex.slice(offset, offset + 2), 16) / 255) * alpha + 1 - alpha;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b < 0.179;
}

/** Sample issues are buttons, so even modified clicks stay in the designer. */
export function BlogLink({ href, onPreview, ...props }: {
  href: string;
  onPreview?: () => void;
  className: string;
  children: ReactNode;
  "aria-label"?: string;
  "data-testid"?: string;
}) {
  return onPreview
    ? <button type="button" onClick={onPreview} {...props} />
    : <Link href={href} {...props} />;
}

export function PublicNewsletterShell({ branding, tenant, back, dark, themeHref, onToggleTheme, onPreviewHome, children }: {
  branding: PublicBranding;
  tenant: PublicTenant;
  /** Show the "All newsletters" link back to the archive. */
  back?: boolean;
  dark: boolean;
  onToggleTheme?: () => void;
  themeHref?: string;
  onPreviewHome?: () => void;
  children: ReactNode;
}) {
  const name = branding.companyName || tenant.name;
  const showName = branding.showCompanyName !== "false";
  // Remember both failures so broken dark and standard URLs cannot alternate forever.
  const [failedLogos, setFailedLogos] = useState<string[]>([]);
  const logo = [dark ? branding.darkLogoUrl : null, branding.logoUrl].find(
    url => url && !failedLogos.includes(url),
  );
  const ThemeControl = themeHref ? "a" : "button";
  const Shell = onPreviewHome ? "div" : "main";
  const style = {
    "--brand": branding.primaryColor || "#14151c",
    "--brand-on-primary": isDarkHex(branding.primaryColor || "#14151c") ? "#fff" : "#101010",
    "--brand-on-page": !dark && isDarkHex(branding.pageBackgroundColor) ? "#fff" : undefined,
    "--brand-secondary": branding.secondaryColor || "#1E40AF",
    "--brand-accent": branding.accentColor || "#10B981",
    "--brand-page": dark ? undefined : branding.pageBackgroundColor,
    "--brand-font": branding.fontFamily || "system-ui",
    "--logo-height": `${LOGO_HEIGHT[branding.logoSize] ?? LOGO_HEIGHT.medium}px`,
  } as CSSProperties;

  return (
    <Shell className="newsletter-shell pn-shell" style={style} data-template={resolveBlogTemplate(branding.templateId)} data-dark={dark}>
      <header
        className="pn-top pn-width"
        data-align={logo ? branding.logoAlignment || "center" : undefined}
        data-logo-size={logo ? branding.logoSize || "medium" : undefined}
      >
        <BlogLink onPreview={onPreviewHome} href={`/n/${tenant.slug}`} className="pn-brand" aria-label={`${name} newsletters`} data-testid="link-publication-home">
          {logo ? (
            <img
              key={logo}
              className="pn-logo"
              src={logo}
              alt={showName ? "" : name}
              onLoad={({ currentTarget: img }) => {
                // Size by height until the available width limits a wide wordmark.
                if (!img.naturalHeight) return;
                const ratio = img.naturalWidth / img.naturalHeight;
                img.style.setProperty("--logo-ratio", String(ratio));
                img.toggleAttribute("data-wide", ratio >= 2.5);
              }}
              onError={() => setFailedLogos(previous => [...previous, logo])}
            />
          ) : (
            <span className="pn-initial" aria-hidden>{name.charAt(0).toUpperCase()}</span>
          )}
          {showName && <span className="pn-brand-name">{name}</span>}
        </BlogLink>
        <div className="pn-top-actions">
          {back && (
            <BlogLink onPreview={onPreviewHome} href={`/n/${tenant.slug}`} className="nl-btn pn-back" aria-label="All newsletters" data-testid="link-all-newsletters">
              <ArrowLeft className="h-4 w-4" aria-hidden />
              <b>All newsletters</b>
            </BlogLink>
          )}
          <ThemeControl
            href={themeHref}
            type={themeHref ? undefined : "button"}
            className="nl-btn pn-theme"
            onClick={onToggleTheme}
            aria-label={dark ? "Switch to light mode" : "Switch to dark mode"}
            title={dark ? "Switch to light mode" : "Switch to dark mode"}
            data-testid="button-toggle-theme"
          >
            {dark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </ThemeControl>
        </div>
      </header>

      <div className="pn-width pn-main">{children}</div>

      <PublicFooter branding={branding} name={name} />
    </Shell>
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
      <ZippFooter inline />
    </footer>
  );
}
