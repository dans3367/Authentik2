import { Link, useLocation } from "wouter";
import { useTranslation } from "react-i18next";
import { ArrowLeft, LayoutDashboard } from "lucide-react";
import { NotFoundIllustration } from "@/components/tasky-illustrations";
import "./not-found.css";

export default function NotFound() {
  const { t } = useTranslation();
  const [location] = useLocation();

  return (
    <div className="nl-width nl-page nf-page">
      <section className="nf-panel" aria-labelledby="nf-title">
        <div className="nf-art">
          <NotFoundIllustration />
        </div>
        <span className="nf-code" aria-hidden>
          404
        </span>
        <h1 id="nf-title" data-testid="text-not-found-title">
          {t("notFound.title", "Page not found")}
        </h1>
        <p>{t("notFound.description", "The page you're looking for doesn't exist or has moved.")}</p>
        <dl className="nf-path">
          <dt>{t("notFound.requested", "Requested address")}</dt>
          <dd>{location}</dd>
        </dl>
        <div className="nl-actions">
          <button className="nl-btn" onClick={() => window.history.back()}>
            <ArrowLeft size={16} />
            {t("notFound.back", "Go Back")}
          </button>
          <Link href="/dashboard" className="nl-btn nl-primary">
            <LayoutDashboard size={16} />
            {t("notFound.dashboard", "Go to Dashboard")}
          </Link>
        </div>
      </section>
    </div>
  );
}
