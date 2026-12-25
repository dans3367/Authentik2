import { useMemo } from "react";
import { useTranslation } from "react-i18next";
import { Calendar, CirclePause, CirclePlay, Copy, Eye, MoreHorizontal, Pencil, Ticket, Trash2, Users } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useToast } from "@/hooks/use-toast";
import { sanitizeHtmlForPreview } from "@/utils/sanitize-html";
import { withSampleCustomer } from "@/components/promotions/PromotionStylePicker";
import { renderPromotionEmailWrapper, type PromotionType } from "@shared/promotionTypeTheme";
import { readPromotionDesign } from "@shared/promotionTemplates";
import type { PromotionStatus } from "@shared/promotionStatus";

export interface Promotion {
  id: string;
  title: string;
  description: string | null;
  content: string;
  type: PromotionType;
  targetAudience: string;
  isActive: boolean;
  usageCount: number;
  maxUses?: number | null;
  validFrom?: string | null;
  validTo?: string | null;
  promotionalCodes?: string[];
  termsContent?: string | null;
  metadata?: string | null;
  createdAt: string;
  updatedAt: string;
}

export function PromotionCard({ promotion, status, busy, onPreview, onEdit, onToggle, onDelete }: {
  promotion: Promotion;
  status: PromotionStatus;
  busy: boolean;
  onPreview: () => void;
  onEdit: () => void;
  onToggle: () => void;
  onDelete: () => void;
}) {
  const { t, i18n } = useTranslation();
  const { toast } = useToast();
  const { title, type, validFrom, validTo, maxUses, targetAudience } = promotion;
  const codes = promotion.promotionalCodes ?? [];
  const used = promotion.usageCount ?? 0;
  const number = (value: number) => value.toLocaleString(i18n.language);
  const formatDate = (value: string) => new Date(value).toLocaleDateString(i18n.language, { dateStyle: "medium" });

  const artwork = useMemo(() => withSampleCustomer(renderPromotionEmailWrapper({
    type,
    title,
    description: promotion.description,
    contentHtml: sanitizeHtmlForPreview(promotion.content || ""),
    code: promotion.promotionalCodes?.length === 1 ? promotion.promotionalCodes[0] : undefined,
    design: readPromotionDesign(promotion.metadata),
    validTo,
  })), [type, title, promotion.description, promotion.content, promotion.promotionalCodes, promotion.metadata, validTo]);

  async function copyCode() {
    try {
      await navigator.clipboard.writeText(codes[0]);
      toast({ title: t("promotionsPage.list.codeCopied", { code: codes[0] }) });
    } catch {
      toast({ title: t("promotionsPage.toasts.copyError"), variant: "destructive" });
    }
  }

  return (
    <article
      className="ct-entry pr-card"
      data-kind={type}
      data-status={status}
      aria-label={title}
      data-testid={`promotion-card-${promotion.id}`}
    >
      <div className="pr-art">
        {/* The real email markup, so its links must stay out of reach here. */}
        <div className="pr-art-email" inert dangerouslySetInnerHTML={{ __html: artwork }} />
        <button type="button" onClick={onPreview} aria-label={t("promotionsPage.list.previewOffer", { title })}>
          <span aria-hidden>
            <Eye size={16} />
            {t("promotionsPage.actions.preview")}
          </span>
        </button>
        <span className="pr-status">{t("promotionsPage.status." + status)}</span>
      </div>

      <div className="pr-info">
        <h3 title={title}>{title}</h3>
        <div className="pr-meta">
          <span className="pr-type">{t("promotionsPage.types." + type)}</span>
          {(validFrom || validTo) && (
            <span>
              <Calendar size={14} />
              {validFrom && validTo
                ? `${formatDate(validFrom)} – ${formatDate(validTo)}`
                : validFrom
                  ? t("promotionsPage.list.from", { date: formatDate(validFrom) })
                  : t("promotionsPage.list.until", { date: formatDate(validTo!) })}
            </span>
          )}
          {targetAudience && targetAudience !== "all" && (
            <span>
              <Users size={14} />
              {t("promotionsPage.createPage.targetOptions." + targetAudience, { defaultValue: targetAudience })}
            </span>
          )}
          {codes.length > 1 && (
            <span>
              <Ticket size={14} />
              {t("promotionsPage.list.codes", { count: codes.length })}
            </span>
          )}
          {codes.length === 1 && (
            <button type="button" className="pr-code" onClick={copyCode} title={t("promotionsPage.list.copyCode")}
              aria-label={`${t("promotionsPage.list.copyCode")}: ${codes[0]}`}>
              <code>{codes[0]}</code>
              <Copy size={13} />
            </button>
          )}
        </div>

        <div className="ct-entry-footer">
          <div className="pr-usage">
            <span className="ct-entry-count">
              <strong>{number(used)}</strong>
              {maxUses
                ? t("promotionsPage.list.usesOf", { max: number(maxUses) })
                : t("promotionsPage.list.uses", { count: used })}
            </span>
            {!!maxUses && (
              <span className="pr-bar" aria-hidden>
                <i style={{ width: `${Math.min(100, (used / maxUses) * 100)}%` }} />
              </span>
            )}
          </div>
          <div className="pr-tools">
            <button type="button" className="pr-edit" onClick={onEdit}>
              <Pencil size={14} />
              {t("promotionsPage.actions.edit")}
            </button>
            {/* A modal menu that opens the delete dialog leaves the page unclickable. */}
            <DropdownMenu modal={false}>
              <DropdownMenuTrigger asChild>
                <button type="button" className="pr-more" aria-label={t("promotionsPage.list.moreFor", { title })}>
                  <MoreHorizontal size={18} />
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="ct-pop">
                <DropdownMenuItem onSelect={onPreview}>
                  <Eye />
                  {t("promotionsPage.actions.preview")}
                </DropdownMenuItem>
                <DropdownMenuItem disabled={busy} onSelect={onToggle}>
                  {promotion.isActive ? <CirclePause /> : <CirclePlay />}
                  {t(promotion.isActive ? "promotionsPage.actions.deactivate" : "promotionsPage.actions.activate")}
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem className="pr-delete" disabled={busy} onSelect={onDelete}>
                  <Trash2 />
                  {t("promotionsPage.actions.delete")}
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>
      </div>
    </article>
  );
}
