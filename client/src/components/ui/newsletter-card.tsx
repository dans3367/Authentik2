import { useState } from "react";
import { Card } from "@/components/ui/card";
import { useLocation } from "wouter";
import { Plus, ArrowUpRight, Newspaper } from "lucide-react";
import { useTranslation } from "react-i18next";
import { EditorPickerModal } from "@/components/EditorPickerModal";

export function NewsletterCard() {
  const [, setLocation] = useLocation();
  const { t } = useTranslation();
  const [showEditorPicker, setShowEditorPicker] = useState(false);

  const handleCreateNewsletter = () => {
    setShowEditorPicker(true);
  };

  return (
    <>
      <Card className="db-card db-start">
        <span className="db-icon bg-[var(--soft)]">
          <Newspaper />
        </span>
        <h2>{t("dashboard.newsletterCard.title")}</h2>
        <p>{t("dashboard.newsletterCard.description")}</p>
        <div className="nl-actions">
          <button
            onClick={handleCreateNewsletter}
            className="nl-btn nl-primary"
            data-testid="button-create-newsletter"
          >
            <Plus size={17} />
            {t("dashboard.newsletterCard.create")}
          </button>
          <button
            onClick={() => setLocation("/newsletter")}
            className="nl-btn"
            data-testid="button-view-all-newsletters"
          >
            {t("dashboard.newsletterCard.viewAll")}
            <ArrowUpRight size={17} />
          </button>
        </div>
      </Card>
      <EditorPickerModal open={showEditorPicker} onOpenChange={setShowEditorPicker} />
    </>
  );
}
