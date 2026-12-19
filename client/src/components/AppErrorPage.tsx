import { RotateCw } from "lucide-react";
import { useTranslation } from "react-i18next";
import logo from "@assets/logo.png";
import "./newsletter/newsletter.css";

export function AppErrorPage() {
  const { t } = useTranslation();

  return (
    <main className="newsletter-shell flex min-h-dvh flex-col">
      <div className="nl-width py-5 md:py-7">
        <div className="nl-brand">
          <span aria-hidden style={{ maskImage: `url(${logo})` }} />
          Authentik
        </div>
      </div>
      <div className="flex flex-1 flex-col items-center justify-center px-5 pt-8 pb-24 text-center">
        <svg
          aria-hidden
          className="mb-6 w-28"
          viewBox="0 0 112 88"
          fill="none"
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth="3"
        >
          <path stroke="currentColor" d="M72 3v6m22 4-5 5m13 16h6M50 13l5 5M8 20v12m-6-6h12" />
          <g stroke="#14151c">
            <circle cx="72" cy="34" r="19" fill="#ffdc62" />
            <path
              fill="#cfe3ff"
              d="M25 79a17 17 0 0 1-1-34 27 27 0 0 1 52-3 19 19 0 1 1 3 37Z"
            />
            <path d="M41 51v4m22-4v4M48 66q4-4 8 0" />
            <path stroke="#ff907f" strokeWidth="4" d="M34 60h3m30 0h3" />
          </g>
        </svg>
        <div role="alert">
          <h1 className="text-balance text-3xl font-extrabold tracking-[-0.055em] sm:text-5xl">
            {t("appError.title")}
          </h1>
          <p className="mt-3 text-base text-[var(--nl-muted)]">{t("appError.message")}</p>
        </div>
        <button type="button" className="nl-btn nl-primary mt-7" onClick={() => window.location.reload()}>
          <RotateCw size={16} aria-hidden />
          {t("appError.reload")}
        </button>
      </div>
    </main>
  );
}
