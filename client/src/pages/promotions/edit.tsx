import { useLocation, useRoute } from "wouter";
import { useTranslation } from "react-i18next";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { AlertCircle, ArrowLeft, Loader2 } from "lucide-react";
import { apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { PromotionBuilder, type PromotionValues, type SavedPromotion } from "@/components/promotions/PromotionBuilder";
import { PromotionsShell } from "@/components/promotions/PromotionsShell";

export default function EditPromotionPage() {
  const [, navigate] = useLocation();
  const [, params] = useRoute("/promotions/:id/edit");
  const { t } = useTranslation();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const id = params?.id;

  const { data: promotion, isLoading } = useQuery<SavedPromotion>({
    queryKey: [`/api/promotions/${id}`],
    queryFn: async () => (await apiRequest("GET", `/api/promotions/${id}`)).json(),
    enabled: !!id,
    retry: 1,
    // The form reads the offer once, so never start it from an older copy.
    gcTime: 0,
  });

  const save = useMutation({
    mutationFn: (data: PromotionValues) => apiRequest("PATCH", `/api/promotions/${id}`, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/promotions"] });
      queryClient.invalidateQueries({ queryKey: ["/api/promotion-stats"] });
      toast({ title: t("promotionsPage.toasts.success"), description: t("promotionsPage.toasts.promotionUpdated") });
      navigate("/promotions");
    },
    onError: (error) =>
      toast({
        title: t("promotionsPage.toasts.error"),
        description: error.message || t("promotionsPage.toasts.updateError"),
        variant: "destructive",
      }),
  });

  const back = (
    <button type="button" className="nl-btn" onClick={() => navigate("/promotions")}>
      <ArrowLeft size={16} />
      {t("promotionsPage.editPage.backToPromotions")}
    </button>
  );

  return (
    <PromotionsShell
      className="pb-page"
      title={t("promotionsPage.editPage.title")}
      intro={promotion && t("promotionsPage.editPage.subtitle")}
      actions={promotion && back}
    >
      {promotion ? (
        <PromotionBuilder
          key={id}
          promotion={promotion}
          pending={save.isPending}
          onCancel={() => navigate("/promotions")}
          onSubmit={(values) => save.mutate(values)}
        />
      ) : isLoading ? (
        <div className="ct-empty" role="status">
          <Loader2 className="animate-spin" />
          {t("promotionsPage.editPage.loading")}
        </div>
      ) : (
        <div className="ct-empty" role="alert">
          <AlertCircle />
          <h2>{t("promotionsPage.editPage.loadError")}</h2>
          {back}
        </div>
      )}
    </PromotionsShell>
  );
}
