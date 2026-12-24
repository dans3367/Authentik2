import html from "./test-form.html";
import sampleSite from "./test-form-2.html";

const pages = new Map([
  ["/test-form.html", html],
  ["/test-form-2.html", sampleSite],
]);

export default {
  fetch(request) {
    if (request.method !== "GET" && request.method !== "HEAD") {
      return new Response(null, { status: 405, headers: { Allow: "GET, HEAD" } });
    }
    const page = pages.get(new URL(request.url).pathname);
    if (!page) return new Response(null, { status: 404 });
    return new Response(request.method === "HEAD" ? null : page, {
      headers: {
        "Content-Type": "text/html; charset=utf-8",
        "Cache-Control": "no-store",
        "Content-Security-Policy": "default-src 'none'; script-src https://apiz.tabrik.app/api/forms/js/embed-v1.js; frame-src https://apiz.tabrik.app; style-src 'unsafe-inline'; base-uri 'none'; frame-ancestors 'none'",
        "Referrer-Policy": "no-referrer",
        "X-Content-Type-Options": "nosniff",
        "X-Robots-Tag": "noindex, nofollow",
      },
    });
  },
};
