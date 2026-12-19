import "./dashboard.css";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { Link } from "wouter";
import { Activity, ArrowLeft, LayoutDashboard, Pause, Play } from "lucide-react";
import { ShopSelector } from "@/components/ShopSelector";
import { LiveStatsCard } from "@/components/ui/live-stats-card";
import { LIVE_PAUSED_STORAGE_KEY, LiveIndicator, readLivePaused } from "@/components/ui/live-indicator";
import { useSetBreadcrumbs } from "@/contexts/PageTitleContext";
import { useReduxAuth } from "@/hooks/useReduxAuth";
import { useAppSelector } from "@/store";

export default function LiveActivity() {
  const { t } = useTranslation();
  const { user } = useReduxAuth();
  const shopId = useAppSelector((state) => state.shop.selectedShopId);
  const [paused, setPaused] = useState(readLivePaused);

  useEffect(() => {
    try {
      localStorage.setItem(LIVE_PAUSED_STORAGE_KEY, String(paused));
    } catch {
      // The toggle still works when storage is disabled.
    }
  }, [paused]);

  useSetBreadcrumbs([
    { label: t("navigation.dashboard"), icon: LayoutDashboard, href: "/dashboard" },
    { label: t("dashboard.home.live"), icon: Activity },
  ]);

  return (
    <div className="nl-width nl-page">
      <div className="db-hero">
        <div>
          <div className="nl-subtitle">
            <Link href="/dashboard" className="inline-flex items-center gap-1 hover:underline">
              <ArrowLeft size={15} aria-hidden />
              {t("navigation.dashboard")}
            </Link>
            <ShopSelector />
          </div>
          <h1>
            {t("dashboard.home.live")}
            <LiveIndicator paused={paused} />
          </h1>
        </div>
        <div className="flex items-center gap-3">
          {paused && <span>{t("dashboard.home.paused")}</span>}
          <button
            type="button"
            className="nl-btn"
            onClick={() => setPaused((value) => !value)}
            data-testid="live-stats-pause-toggle"
          >
            {paused ? <Play size={15} aria-hidden /> : <Pause size={15} aria-hidden />}
            {t(paused ? "dashboard.activity.resume" : "dashboard.activity.pause")}
          </button>
        </div>
      </div>
      {user?.tenantId && (
        <div className="db-slot">
          <LiveStatsCard
            key={`${user.tenantId}:${shopId}`}
            tenantId={user.tenantId}
            shopId={shopId}
            paused={paused}
          />
        </div>
      )}
    </div>
  );
}
