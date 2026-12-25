import { useLocation } from "wouter";
import { useTranslation } from "react-i18next";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { CreatePromotionData } from "@shared/schema";
import { apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { PromotionBuilder } from "@/components/promotions/PromotionBuilder";
import { PromotionsShell } from "@/components/promotions/PromotionsShell";

export default function CreatePromotionPage() {
  const [, navigate] = useLocation();
  const { t } = useTranslation();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const create = useMutation({
    mutationFn: (data: CreatePromotionData) => apiRequest("POST", "/api/promotions", data),
    onSuccess: (_response, { isActive }) => {
      queryClient.invalidateQueries({ queryKey: ["/api/promotions"] });
      queryClient.invalidateQueries({ queryKey: ["/api/promotion-stats"] });
      toast({
        title: t("promotionsPage.toasts.promotionCreated"),
        description: t(isActive ? "promotionsPage.builder.saved" : "promotionsPage.builder.inactive"),
      });
      navigate("/promotions");
    },
    onError: (error) =>
      toast({ title: t("promotionsPage.toasts.createError"), description: error.message, variant: "destructive" }),
  });

  return (
    <PromotionsShell
      className="pb-page"
      title={t("promotionsPage.builder.title")}
      intro={t("promotionsPage.builder.intro")}
    >
      <PromotionBuilder
        pending={create.isPending}
        onCancel={() => navigate("/promotions")}
        onSubmit={(values) =>
          create.mutate({
            ...values,
            type: values.type ?? "sale",
            isActive: values.isActive ?? true,
            targetAudience: "all",
            // A new offer leaves out what was not filled in.
            termsContent: values.termsContent ?? undefined,
            validFrom: values.validFrom ?? undefined,
            validTo: values.validTo ?? undefined,
            maxUses: values.maxUses ?? undefined,
          })
        }
      />
    </PromotionsShell>
  );
}
