import { useTranslation } from "react-i18next";
import { ShopsShell } from "@/components/ShopsShell";
import ManagementTags from "@/pages/management-tags";

// /shops/tags shows the same Tags panel as the Management tab, inside the Shops page frame.
export default function ShopTagsPage() {
  const { t } = useTranslation();
  return (
    <ShopsShell title={t("navigation.shopTags")} icon="tags">
      <ManagementTags />
    </ShopsShell>
  );
}
