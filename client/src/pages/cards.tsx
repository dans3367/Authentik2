"use client";

import { useState, useEffect, lazy, Suspense } from "react";
import { useLocation } from "wouter";
import { useLanguage } from "@/hooks/useLanguage";
import { useTenantPlan } from "@/hooks/useTenantPlan";
import { ShopSelector } from "@/components/ShopSelector";
import { Cake, Snowflake } from "lucide-react";
import "./cards.css";

// Lazy load the content components
const BirthdayCardsContent = lazy(() =>
  import("@/components/BirthdayCardsContent").then((mod) => ({ default: mod.BirthdayCardsContent })),
);
const ECardsContent = lazy(() =>
  import("@/components/ECardsContent").then((mod) => ({ default: mod.ECardsContent })),
);

type CardType = "birthday" | "ecard";

const ContentLoader = () => (
  <div className="flex items-center justify-center min-h-[400px]">
    <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-indigo-600"></div>
  </div>
);

export default function CardsPage() {
  const [, setLocation] = useLocation();
  const { t, currentLanguage } = useLanguage();
  const { isLight } = useTenantPlan(); // Birthday cards only

  // Initialize cardType based on URL parameter or default to "birthday"
  const [cardType, setCardType] = useState<CardType>(() => {
    const urlParams = new URLSearchParams(window.location.search);
    const type = urlParams.get("type");
    if (type && ["birthday", "ecard"].includes(type)) {
      return type as CardType;
    }
    return "birthday";
  });

  // Update URL when card type changes
  useEffect(() => {
    const urlParams = new URLSearchParams(window.location.search);
    const currentType = urlParams.get("type");

    if (currentType !== cardType) {
      urlParams.set("type", cardType);
      setLocation(`/cards?${urlParams.toString()}`, { replace: true });
    }
  }, [cardType, setLocation]);

  // Handle browser back/forward button navigation
  useEffect(() => {
    const handlePopState = () => {
      const urlParams = new URLSearchParams(window.location.search);
      const type = urlParams.get("type");
      if (type && ["birthday", "ecard"].includes(type)) {
        setCardType(type as CardType);
      } else {
        setCardType("birthday");
      }
    };

    window.addEventListener("popstate", handlePopState);
    return () => window.removeEventListener("popstate", handlePopState);
  }, []);

  return (
    <div className="nl-width nl-page gc-page">
      <div className="gc-hero">
        <div>
          <div className="nl-subtitle">
            {new Intl.DateTimeFormat(currentLanguage, { dateStyle: "full" }).format(new Date())}
            <ShopSelector />
          </div>
          <h1>
            {t("navigation.cards")}
            <svg
              aria-hidden
              viewBox="0 0 94 68"
              fill="none"
              strokeWidth="2.6"
              strokeLinejoin="round"
              strokeLinecap="round"
            >
              <g stroke="#14151c" transform="rotate(-12 47 35)">
                <path d="M47 22C16 13 40-12 47 22C58-9 78 15 47 22Z" fill="#ff9cb7" />
                <rect x="24" y="26" width="46" height="34" rx="5" fill="#c7aeff" />
                <rect x="20" y="20" width="54" height="12" rx="3" fill="#ebd7ff" />
                <path d="M42 20h10v40H42z" fill="#ff9cb7" />
                <path d="M75 45l3 6 6 2-6 3-3 6-2-6-6-3 6-2z" fill="#ffde63" />
              </g>
              <path d="M11 15v12m-6-6h12m61-11 5-5m-2 14 8-1M8 47l6-3" stroke="currentColor" />
            </svg>
          </h1>
        </div>
        {!isLight && <div className="gc-types" role="group" aria-label={t("navigation.cards")}>
          <button aria-pressed={cardType === "birthday"} onClick={() => setCardType("birthday")}>
            <Cake size={18} />
            {t("cards.selector.birthday")}
          </button>
          <button aria-pressed={cardType === "ecard"} onClick={() => setCardType("ecard")}>
            <Snowflake size={18} />
            {t("cards.selector.ecard")}
          </button>
        </div>}
      </div>
      <Suspense fallback={<ContentLoader />}>
        {isLight || cardType === "birthday" ? <BirthdayCardsContent /> : <ECardsContent />}
      </Suspense>
    </div>
  );
}
