import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { Link, useLocation } from "wouter";
import { Lock } from "lucide-react";
import { AppLayout } from "@/components/AppLayout";
import { useTenantPlan } from "@/hooks/useTenantPlan";
import { useReduxAuth } from "@/hooks/useReduxAuth";
import { lightPlanPageBlock } from "@shared/planFeatures";

function Gate({ feature, children }: { feature: string; children: ReactNode }) {
  const { t } = useTranslation();
  const { user } = useReduxAuth();
  const { isLight, isLoading } = useTenantPlan();
  if (isLoading) return null;
  if (!isLight) return <>{children}</>;
  return (
    <AppLayout>
      <div className="nl-width nl-page">
        <div className="ct-empty" data-testid="light-plan-upgrade">
          <Lock size={34} />
          <h2>{t("lightPlan.title", { feature })}</h2>
          <p>{t(user?.role === "Owner" ? "lightPlan.description" : "lightPlan.askOwner")}</p>
          {user?.role === "Owner" && (
            <Link href="/subscribe" className="nl-btn nl-primary">
              {t("lightPlan.action")}
            </Link>
          )}
        </div>
      </div>
    </AppLayout>
  );
}

/** Shows an upgrade prompt instead of pages the Light plan does not include. */
export function LightPlanGate({ children }: { children: ReactNode }) {
  const [location] = useLocation();
  const feature = lightPlanPageBlock(location);
  return feature ? <Gate feature={feature}>{children}</Gate> : <>{children}</>;
}
