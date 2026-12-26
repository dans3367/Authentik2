import type { Editor } from "@tiptap/react";
import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { Check, ChevronLeft, ChevronRight, Loader2, Plus, Ticket, Trash2 } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { apiRequest } from "@/lib/queryClient";
import { offerSchema, type NewsletterOffer } from "@shared/newsletterV1";
import type { AttachedPromotion } from "@shared/promotionTypeTheme";
import "@/components/tasky-forms.css";

export function insertPromotion(editor: Editor | null, { html }: AttachedPromotion) {
  // The email wrapper is indented for readability. Avoid inserting its layout
  // whitespace as blank paragraphs between the headline, offer and code.
  editor
    ?.chain()
    .focus("end")
    .insertContent(html, { parseOptions: { preserveWhitespace: false } })
    .run();
}

type Props = ({
  onSelect: (promotion: AttachedPromotion) => void;
  onLink?: never;
  onBlock?: never;
} | {
  onBlock: (offer: NewsletterOffer) => void;
  onSelect?: never;
  onLink?: never;
} | {
  onBlock?: never;
  // Forms link the live template and count usage only on submission.
  onLink: (id: string) => void;
  onSelect?: never;
}) & {
  current?: Pick<AttachedPromotion, "title">;
  addLabel?: string;
  onRemove?: () => void;
  disabled?: boolean;
  className?: string;
}

export function PromotionPicker({ onSelect, onBlock, onLink, current, onRemove, disabled, className, addLabel }: Props) {
  const { t, i18n } = useTranslation();
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const { data, isLoading, isError, refetch } = useQuery<{
    promotions: { id: string; type: string; title: string; validFrom?: string; remaining: number | null }[];
    pagination: { pages: number };
  }>({
    queryKey: ["/api/promotions", onLink ? "form" : "available", search, page],
    enabled: open,
    staleTime: 0,
    queryFn: async ({ signal }) => {
      const params = new URLSearchParams({ available: "true", search, page: String(page), limit: "10" });
      if (onLink) params.set("includeScheduled", "true");
      return (await apiRequest("GET", "/api/promotions?" + params, undefined, { signal })).json();
    },
  });
  function close() {
    setOpen(false);
    setSearch("");
    setPage(1);
  }
  const add = useMutation({
    mutationFn: async (id: string) => {
      const response = await apiRequest("POST", "/api/promotions/" + encodeURIComponent(id) + "/use",
        onBlock ? { format: "block" } : undefined);
      const { promotion } = await response.json();
      return onBlock ? offerSchema.parse(promotion) : promotion as AttachedPromotion;
    },
    onSuccess: (offer) => {
      if ("html" in offer) onSelect?.(offer);
      else onBlock?.(offer);
      close();
      queryClient.invalidateQueries({ queryKey: ["/api/promotions"] });
      queryClient.invalidateQueries({ queryKey: ["/api/promotion-stats"] });
    },
    onError: () => {
      void refetch();
    },
  });
  const action = addLabel ?? t("promotionsPage.builder.add");
  const label = current ? current.title : action;
  return (
    <Dialog
      open={open}
      onOpenChange={(value) => {
        if (add.isPending) return;
        add.reset();
        if (value) setOpen(true);
        else close();
      }}
    >
      <DialogTrigger asChild>
        <button
          type="button"
          className={className ?? "inline-flex items-center gap-1.5 text-sm font-semibold"}
          disabled={disabled}
          title={label}
          aria-label={label}
        >
          {current ? <Check size={16} /> : <Ticket size={16} />}
          <span className={onLink || onBlock ? undefined : "nc-label max-w-36 truncate"}>{label}</span>
        </button>
      </DialogTrigger>
      <DialogContent className="tasky-dialog">
        <DialogHeader>
          <DialogTitle>{action}</DialogTitle>
          <DialogDescription>
            {t(onLink ? "formBuilder.properties.successPromotionHint" : onBlock ? "promotionsPage.builder.blockHint" : onRemove ? "promotionsPage.builder.append" : "promotionsPage.builder.insert")}
          </DialogDescription>
        </DialogHeader>
        {current && (
          <button
            type="button"
            className="flex items-center gap-2 text-left font-semibold"
            disabled={add.isPending}
            onClick={() => {
              onRemove?.();
              close();
            }}
          >
            <Trash2 size={16} />
            {t("promotionsPage.builder.remove", { title: current.title })}
          </button>
        )}
        <Input
          type="search"
          aria-label={t("promotionsPage.list.search")}
          placeholder={t("promotionsPage.list.search")}
          value={search}
          onChange={(e) => {
            setSearch(e.target.value);
            setPage(1);
          }}
        />
        {add.isError && <p role="alert">{t("promotionsPage.builder.addError")}</p>}
        <div className="max-h-[45vh] overflow-y-auto divide-y">
          {isLoading && <Loader2 className="animate-spin mx-auto" />}
          {isError && (
            <button type="button" onClick={() => refetch()}>
              {t("promotionsPage.toasts.loadError")}
            </button>
          )}
          {data?.promotions?.length === 0 && (
            <p>{t(search ? "promotionsPage.list.noResults" : "promotionsPage.builder.none")}</p>
          )}
          {data?.promotions?.map(({ id, title, type, remaining, validFrom }) => (
            <button
              type="button"
              key={id}
              className="flex w-full items-center text-left gap-3 px-2 py-3 hover:bg-muted"
              disabled={add.isPending}
              onClick={() => {
                if (!onLink) return add.mutate(id);
                onLink(id);
                close();
              }}
            >
              <Ticket size={18} className="shrink-0" />
              <span className="min-w-0 grow font-bold">
                {title}
                <small className="block text-muted-foreground font-medium">
                  {t("promotionsPage.types." + type)}
                  {validFrom && new Date(validFrom) > new Date() && " · " + t("promotionsPage.list.from", {
                    date: new Date(validFrom).toLocaleDateString(i18n.language),
                  })}
                  {remaining != null && " · " + t("promotionsPage.builder.remaining", { count: remaining })}
                </small>
              </span>
              {add.isPending && add.variables === id ? (
                <Loader2 size={17} className="animate-spin" />
              ) : (
                <Plus size={17} className="shrink-0" />
              )}
            </button>
          ))}
        </div>
        {data?.pagination && data.pagination.pages > 1 && (
          <div className="flex items-center justify-center gap-3">
            <button
              type="button"
              disabled={page === 1}
              aria-label={t("common.previous")}
              onClick={() => setPage(page - 1)}
            >
              <ChevronLeft />
            </button>
            {page} / {data.pagination.pages}
            <button
              type="button"
              disabled={page === data.pagination.pages}
              aria-label={t("common.next")}
              onClick={() => setPage(page + 1)}
            >
              <ChevronRight />
            </button>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
