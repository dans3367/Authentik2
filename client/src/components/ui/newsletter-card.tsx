import { useState } from "react";
import { Card } from "@/components/ui/card";
import { Link } from "wouter";
import { Plus, Sparkles, Newspaper } from "lucide-react";
import { useTranslation } from "react-i18next";
import { EditorPickerModal } from "@/components/EditorPickerModal";
import { usePermissions } from "@/hooks/usePermissions";

export function NewsletterCard() {
  const { t } = useTranslation();
  const { hasPermission } = usePermissions();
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
          {hasPermission("newsletters.create") && (
            <Link
              href="/newsletter?generate=1"
              className="nl-btn"
              data-testid="link-generate-newsletters"
            >
              <Sparkles size={17} />
              {t("newsletter.starters.generate")}
            </Link>
          )}
        </div>
      </Card>
      <EditorPickerModal open={showEditorPicker} onOpenChange={setShowEditorPicker} />
    </>
  );
}
