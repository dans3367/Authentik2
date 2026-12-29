import "./base.css";
import { renderToStaticMarkup } from "react-dom/server.edge";
import { Router } from "wouter";
import { BLOG_DOMAIN, blogSubdomainSchema } from "../shared/blogAddress";
import { BlogArchive, BlogArticle, type BlogIssue } from "../client/src/components/public-newsletter/BlogPages";
import { PublicNewsletterShell, type PublicBranding, type PublicTenant } from "../client/src/components/public-newsletter/PublicNewsletterShell";

type Publication = {
  tenant: PublicTenant;
  branding: PublicBranding;
  newsletter?: BlogIssue & { content: string };
  newsletters?: BlogIssue[];
  pagination?: { total: number; totalPages: number };
};

function failure(status: number) {
  return new Response(status === 404 ? "Publication not found" : "Publication unavailable", {
    status, headers: { "Cache-Control": "no-store", "X-Robots-Tag": "noindex" },
  });
}

function pageHtml(data: Publication, page: number, dark: boolean) {
  const { tenant, branding, newsletter, newsletters, pagination } = data;
  const name = branding.companyName || tenant.name;
  const home = "/n/" + tenant.slug;
  const link = (path: string, number = 1, night = dark) => {
    const params = new URLSearchParams();
    if (number > 1) params.set("page", String(number));
    if (night) params.set("theme", "dark");
    return path + (params.size ? "?" + params : "");
  };
  const path = newsletter ? "/" + newsletter.webSlug : "/";
  const canonical = "https://" + tenant.slug + "." + BLOG_DOMAIN + link(path, page, false);
  return "<!doctype html>" + renderToStaticMarkup(
    <html className={dark ? "dark" : "light"}>
      <head>
        <meta charSet="utf-8" />
        <meta name="viewport" content="width=device-width,initial-scale=1" />
        <title>{newsletter ? newsletter.title + " — " + name : name + " — Newsletters"}</title>
        <link rel="canonical" href={canonical} />
        <link rel="stylesheet" href="/blog.css" />
      </head>
      <body>
        <Router ssrPath={path} hrefs={href => link(href.slice(home.length) || "/")}>
          <PublicNewsletterShell branding={branding} tenant={tenant} back={!!newsletter}
            dark={dark} themeHref={link(path, page, !dark)}>
            {newsletter ? (
              <BlogArticle branding={branding} tenant={tenant} issue={newsletter}>
                {/* Only the published endpoint's sanitized email HTML is rendered. */}
                <div className="pn-content" dangerouslySetInnerHTML={{ __html: newsletter.content }} />
              </BlogArticle>
            ) : pagination && newsletters && <>
              <BlogArchive branding={branding} tenant={tenant} issues={newsletters} total={pagination.total} />
              {pagination.totalPages > 1 && <nav className="pn-pages" aria-label="Pages">
                {page > 1 && <a className="nl-btn" href={link("/", page - 1)}>Previous</a>}
                <span>Page {page} of {pagination.totalPages}</span>
                {page < pagination.totalPages && <a className="nl-btn" href={link("/", page + 1)}>Next</a>}
              </nav>}
            </>}
          </PublicNewsletterShell>
        </Router>
      </body>
    </html>
  );
}

export default {
  async fetch(request: Request, env: { BLOG_API_ORIGIN?: string }) {
    const url = new URL(request.url);
    const suffix = "." + BLOG_DOMAIN;
    const name = url.hostname.slice(0, -suffix.length);
    if (!url.hostname.endsWith(suffix) || !blogSubdomainSchema.safeParse(name).success ||
        !/^\/[a-z0-9-]{0,100}$/.test(url.pathname)) return failure(404);
    if (request.method !== "GET" && request.method !== "HEAD") return failure(405);
    if (url.protocol === "http:") {
      url.protocol = "https:";
      return Response.redirect(url.href, 308);
    }
    if (!env.BLOG_API_ORIGIN) return failure(404);

    // Construct a fresh, read-only request. No browser credentials, arbitrary
    // paths, query strings or redirects may reach the application.
    const article = url.pathname !== "/";
    const page = article ? 1 : Number(url.searchParams.get("page") ?? 1);
    if (!Number.isSafeInteger(page) || page < 1 || page > 100000) return failure(404);
    try {
      const api = new URL(env.BLOG_API_ORIGIN);
      if (api.protocol !== "https:" || api.href !== api.origin + "/" || api.hostname.endsWith(suffix)) return failure(503);
      api.pathname = "/api/public/blogs/" + name + (article ? url.pathname : "");
      if (!article) api.searchParams.set("page", String(page));
      const response = await fetch(api, { redirect: "manual", headers: { Accept: "application/json" } });
      if (!response.ok) return failure([404, 429].includes(response.status) ? response.status : 502);
      const data: Publication = await response.json();
      if (data.tenant.slug !== name || (article
        ? !data.newsletter?.publishedAt || "/" + data.newsletter.webSlug !== url.pathname
        : !data.pagination || !data.newsletters || !!data.newsletter || page > Math.max(1, data.pagination.totalPages))) {
        return failure(404);
      }
      return new Response(request.method === "HEAD" ? null : pageHtml(data, page, url.searchParams.get("theme") === "dark"), {
        headers: {
          "Content-Type": "text/html; charset=utf-8",
          "Cache-Control": "no-store",
          "Content-Security-Policy": "default-src 'none'; style-src 'self' 'unsafe-inline'; img-src https: data:; font-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'",
          "X-Content-Type-Options": "nosniff",
          "Referrer-Policy": "strict-origin-when-cross-origin",
        },
      });
    } catch {
      return failure(502);
    }
  },
};
