import { useState } from "react";
import { useLocation } from "wouter";
import { useTranslation } from "react-i18next";
import { ArrowRight, Check, Store } from "lucide-react";
import { useAppSelector } from "@/store";
import { useShops } from "@/components/ShopSelector";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { FormEditorPicker, type FormEditor } from "./form-editor-picker";
import "@/pages/forms.css";

/** Asks for an editor, and a shop when none is selected, then opens the form builder. */
export function NewFormDialog({ open, onOpenChange, category }: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  category?: string;
}) {
  const { t } = useTranslation();
  const [, navigate] = useLocation();
  const selectedShopId = useAppSelector((state) => state.shop.selectedShopId);
  const { shops } = useShops();
  const activeShops = shops.filter((shop) => shop.status === "active");
  const [shopPickerEditor, setShopPickerEditor] = useState<FormEditor | null>(null);
  const [shopChoice, setShopChoice] = useState<string | null>(null);

  const startForm = (editor: FormEditor, shopId?: string) => {
    const query = new URLSearchParams({ editor });
    if (category) query.set("category", category);
    if (shopId) query.set("shopId", shopId);
    navigate(`/forms/add?${query}`);
  };

  return (
    <>
      <FormEditorPicker
        open={open}
        onClose={() => onOpenChange(false)}
        onChoose={(editor) => {
          onOpenChange(false);
          if (!selectedShopId && shops.length > 1) {
            setShopChoice(null);
            setShopPickerEditor(editor);
          } else {
            startForm(editor);
          }
        }}
      />
      <Dialog open={!!shopPickerEditor} onOpenChange={(value) => !value && setShopPickerEditor(null)}>
        <DialogContent className="forms-dialog">
          <DialogHeader>
            <DialogTitle>{t("formsPage.chooseShop")}</DialogTitle>
            <DialogDescription>
              {t(activeShops.length ? "formsPage.chooseShopHint" : "formsPage.noShops")}
            </DialogDescription>
          </DialogHeader>
          <div className="forms-shops">
            {activeShops.map((shop) => (
              <button
                key={shop.id}
                aria-pressed={shopChoice === shop.id}
                onClick={() => setShopChoice(shop.id)}
              >
                <Store size={18} />
                {shop.name}
                {shopChoice === shop.id && <Check size={18} className="ml-auto" />}
              </button>
            ))}
          </div>
          <div className="forms-buttons">
            <button onClick={() => setShopPickerEditor(null)}>{t("common.cancel")}</button>
            <button
              disabled={!shopChoice}
              onClick={() => shopChoice && shopPickerEditor && startForm(shopPickerEditor, shopChoice)}
            >
              {t("common.next")}
              <ArrowRight size={16} />
            </button>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
