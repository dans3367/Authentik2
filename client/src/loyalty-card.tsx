// Standalone customer card for the laptop tunnel. Do not load staff auth or dashboard APIs.
import { createRoot } from "react-dom/client";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import i18n from "i18next";
import { initReactI18next } from "react-i18next";
import LanguageDetector from "i18next-browser-languagedetector";
import { loyalty as en } from "./locales/en/translation.json";
import { loyalty as es } from "../public/locales/es/translation.json";
import "./loyalty-card.css";
import PublicLoyaltyPage from "./pages/public-loyalty";

if ("serviceWorker" in navigator) {
  void navigator.serviceWorker.register("/rewards/card-worker.js").catch(() => {
    // Storage may be unavailable. The open card still supports offline checkout.
  });
}

void i18n.use(LanguageDetector).use(initReactI18next).init({
  resources: { en: { translation: { loyalty: en } }, es: { translation: { loyalty: es } } },
  fallbackLng: "en",
  detection: { order: ["localStorage", "navigator"], lookupLocalStorage: "preferred-language" },
  interpolation: { escapeValue: false },
});

createRoot(document.getElementById("card")!).render(
  <QueryClientProvider client={new QueryClient()}>
    <PublicLoyaltyPage />
  </QueryClientProvider>,
);
