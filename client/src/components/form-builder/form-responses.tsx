import { lazy, Suspense, useEffect, useMemo, useRef, useState, type KeyboardEvent } from "react";
import { keepPreviousData, useInfiniteQuery, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import Papa from "papaparse";
import {
  AlertTriangle,
  ArrowLeft,
  ChartNoAxesColumn,
  ChevronDown,
  ChevronUp,
  Copy,
  Download,
  Globe,
  Inbox,
  Loader2,
  Mail,
  Monitor,
  Search,
  Star,
  Trash2,
  X,
} from "lucide-react";
import { apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { parseFields } from "@/components/form-builder/form-cover";
import { readAnswers, respondent, type Answer, type ResponseField, type ResponseSummary } from "@shared/formResponses";
import "./form-responses.css";

// The charts are only needed once someone opens the summary.
const FormResponsesSummary = lazy(() => import("./form-responses-summary"));

interface FormResponse {
  id: string;
  responseData: string;
  submittedAt: string;
  ipAddress?: string | null;
  userAgent?: string | null;
}
interface ResponsePage {
  responses: FormResponse[];
  pagination: { page: number; pages: number; total: number };
}
interface FormResponsesProps {
  form: { id: string; title: string; formData: string };
  canDelete: boolean;
  onClose: () => void;
}

const periods = { all: 0, today: 1, week: 7, month: 30, quarter: 90 };
export type Period = keyof typeof periods;
const tones = ["blue", "lilac", "peach", "mint"];

/** Start of the first day in the period, in the viewer's own time zone. */
function periodStart(period: Period) {
  if (period === "all") return "";
  const start = new Date();
  start.setHours(0, 0, 0, 0);
  start.setDate(start.getDate() - periods[period] + 1);
  return start.toISOString();
}

function describeDevice(userAgent?: string | null) {
  if (!userAgent) return "";
  const match = (names: [RegExp, string][]) => names.find(([test]) => test.test(userAgent))?.[1];
  // Edge, Opera and Chrome also claim to be the browsers listed after them.
  const browser = match([
    [/Edg/, "Edge"],
    [/OPR|Opera/, "Opera"],
    [/SamsungBrowser/, "Samsung Internet"],
    [/Firefox|FxiOS/, "Firefox"],
    [/Chrome|CriOS/, "Chrome"],
    [/Safari/, "Safari"],
  ]);
  const system = match([
    [/iPhone/, "iPhone"],
    [/iPad/, "iPad"],
    [/Android/, "Android"],
    [/Windows/, "Windows"],
    [/Mac OS X|Macintosh/, "Mac"],
    [/CrOS/, "ChromeOS"],
    [/Linux/, "Linux"],
  ]);
  return [browser, system].filter(Boolean).join(" · ");
}

export function FormResponses({ form, canDelete, onClose }: FormResponsesProps) {
  const { t, i18n } = useTranslation();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [view, setView] = useState<"list" | "summary">("list");
  const [typed, setTyped] = useState("");
  const [search, setSearch] = useState("");
  const [period, setPeriod] = useState<Period>("all");
  const [sort, setSort] = useState("newest");
  const [picked, setPicked] = useState<string | null>(null);
  // On narrow screens the list and the open response take turns.
  const [reading, setReading] = useState(false);
  const [confirming, setConfirming] = useState<FormResponse | null>(null);
  const [exporting, setExporting] = useState(false);
  const exportJob = useRef<AbortController | null>(null);
  const list = useRef<HTMLUListElement>(null);
  const text = (key: string, options?: Record<string, unknown>) => t(`formsPage.inbox.${key}`, options);

  useEffect(() => {
    const timer = setTimeout(() => setSearch(typed.trim()), 250);
    return () => clearTimeout(timer);
  }, [typed]);
  useEffect(() => () => exportJob.current?.abort(), []);

  const fields = useMemo<ResponseField[]>(() => parseFields(form.formData), [form.formData]);
  const from = useMemo(() => periodStart(period), [period]);
  const filters = useMemo(() => {
    const params = new URLSearchParams();
    if (search) params.set("search", search);
    if (from) params.set("from", from);
    return params;
  }, [search, from]);

  const key = `/api/forms/${form.id}/responses`;
  const loadPage = async (page: number, limit: number, order: string, signal: AbortSignal): Promise<ResponsePage> => {
    const params = new URLSearchParams(filters);
    params.set("page", String(page));
    params.set("limit", String(limit));
    params.set("sort", order);
    return (await apiRequest("GET", `${key}?${params}`, undefined, { signal })).json();
  };
  const responsesQuery = useInfiniteQuery({
    queryKey: [key, "list", filters.toString(), sort],
    queryFn: ({ pageParam, signal }) => loadPage(pageParam, 30, sort, signal),
    initialPageParam: 1,
    getNextPageParam: ({ pagination }) => (pagination.page < pagination.pages ? pagination.page + 1 : undefined),
    placeholderData: keepPreviousData,
  });
  const summaryQuery = useQuery<ResponseSummary>({
    queryKey: [key, "summary", filters.toString()],
    queryFn: async ({ signal }) => {
      const params = new URLSearchParams(filters);
      params.set("timeZone", Intl.DateTimeFormat().resolvedOptions().timeZone);
      return (await apiRequest("GET", `${key}/summary?${params}`, undefined, { signal })).json();
    },
    placeholderData: keepPreviousData,
  });

  const rows = useMemo(() => {
    // A response that arrives between pages pushes the last one onto the next page too.
    const unique = new Map<string, FormResponse>();
    responsesQuery.data?.pages.forEach((page) => page.responses.forEach((row) => unique.set(row.id, row)));
    return [...unique.values()].map((row) => {
      const answers = readAnswers(fields, row.responseData);
      const { name, email } = respondent(answers);
      const other = answers.filter(({ value }) => typeof value === "string" && value !== name && value !== email);
      return { ...row, answers, name, email, title: name || email, preview: (name && email) || (other[0]?.value as string) };
    });
  }, [responsesQuery.data, fields]);
  const total = responsesQuery.data?.pages.at(-1)?.pagination.total ?? 0;
  const index = Math.max(0, rows.findIndex((row) => row.id === picked));
  const selected = rows[index];
  const filtered = !!search || period !== "all";
  const overview = summaryQuery.data?.overview;
  const { hasNextPage, isFetchingNextPage, fetchNextPage } = responsesQuery;

  const formatDate = (date: string, options: Intl.DateTimeFormatOptions = { dateStyle: "long", timeStyle: "short" }) =>
    new Intl.DateTimeFormat(i18n.language, options).format(new Date(date));
  const shortDate = (date: string) => {
    const then = new Date(date);
    const now = new Date();
    if (then.toDateString() === now.toDateString()) return formatDate(date, { timeStyle: "short" });
    return formatDate(date, {
      month: "short",
      day: "numeric",
      ...(then.getFullYear() !== now.getFullYear() && { year: "numeric" }),
    });
  };
  const labelOf = (answer: Answer) =>
    answer.label ?? (answer.extra ? text("removedQuestion") : text("untitled"));
  const plain = ({ value }: Answer) =>
    value === null ? "" : typeof value === "boolean" ? text(value ? "yes" : "no")
      : Array.isArray(value) ? value.join(", ") : String(value);

  const remove = useMutation({
    mutationFn: (id: string) => apiRequest("DELETE", `${key}/${id}`),
    onSuccess: (_, id) => {
      const next = rows[index + 1] ?? rows[index - 1];
      if (selected?.id === id) {
        setPicked(next?.id ?? null);
        setReading(false);
      }
      setConfirming(null);
      queryClient.invalidateQueries({ queryKey: [key] });
      queryClient.invalidateQueries({ queryKey: ["/api/forms"] });
      toast({ title: text("deleted") });
    },
    onError: (error) => toast({ title: text("deleteError"), description: error.message, variant: "destructive" }),
  });

  const move = async (step: number, focus = false) => {
    let target = rows[index + step];
    if (!target && step > 0 && hasNextPage && !isFetchingNextPage) {
      const seen = new Set(rows.map((row) => row.id));
      const result = await fetchNextPage();
      target = result.data?.pages.at(-1)?.responses.find((row) => !seen.has(row.id)) as typeof target;
    }
    if (!target) return;
    setPicked(target.id);
    requestAnimationFrame(() => {
      const button = list.current?.querySelector<HTMLElement>(`[data-id="${target.id}"]`);
      button?.scrollIntoView({ block: "nearest" });
      if (focus) button?.focus({ preventScroll: true });
    });
  };
  const onListKey = (event: KeyboardEvent) => {
    const step = { ArrowDown: 1, ArrowUp: -1 }[event.key];
    if (!step) return;
    event.preventDefault();
    void move(step, true);
  };

  const copyAnswers = async () => {
    try {
      await navigator.clipboard.writeText([
        formatDate(selected.submittedAt),
        ...selected.answers.map((answer) => `${labelOf(answer)}: ${plain(answer) || "—"}`),
      ].join("\n"));
      toast({ title: text("copied") });
    } catch {
      toast({ title: text("copyError"), variant: "destructive" });
    }
  };

  const exportCsv = async () => {
    const job = new AbortController();
    exportJob.current = job;
    setExporting(true);
    try {
      const all = new Map<string, FormResponse>();
      for (let page = 1, pages = 1; page <= pages; page++) {
        const data = await loadPage(page, 100, "newest", job.signal);
        data.responses.forEach((row) => all.set(row.id, row));
        pages = data.pagination.pages;
      }
      const parsed = [...all.values()].map((row) => ({ row, answers: readAnswers(fields, row.responseData) }));
      // Current questions first, then a column for each answer to a removed one.
      const columns = new Map<string, string>();
      readAnswers(fields, "{}").forEach((answer) => columns.set(answer.id, labelOf(answer)));
      parsed.forEach(({ answers }) => answers.forEach((answer) => {
        if (answer.extra) columns.set(answer.id, `${text("removedQuestion")} (${answer.id})`);
      }));
      const csv = Papa.unparse({
        fields: [text("submitted"), ...columns.values(), text("device"), text("ip")],
        data: parsed.map(({ row, answers }) => {
          const values = new Map(answers.map((answer) => [answer.id, plain(answer)]));
          return [
            formatDate(row.submittedAt, { dateStyle: "short", timeStyle: "medium" }),
            ...[...columns.keys()].map((id) => values.get(id) ?? ""),
            describeDevice(row.userAgent),
            row.ipAddress ?? "",
          ];
        }),
        // Answers come from the public, so never let a spreadsheet run one as a formula.
      }, { escapeFormulae: true });
      // Excel needs the byte order mark to read accented letters.
      const url = URL.createObjectURL(new Blob(["\ufeff", csv], { type: "text/csv;charset=utf-8" }));
      const link = document.createElement("a");
      link.href = url;
      link.download = `${form.title.replace(/[^\p{L}\p{N}]+/gu, "-").replace(/^-|-$/g, "") || "form"}-responses.csv`;
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      toast({ title: text("exported", { count: all.size }) });
    } catch (error) {
      if (job.signal.aborted) return;
      toast({
        title: text("exportError"),
        description: error instanceof Error ? error.message : undefined,
        variant: "destructive",
      });
    } finally {
      setExporting(false);
    }
  };

  const clearFilters = () => {
    setTyped("");
    setSearch("");
    setPeriod("all");
  };
  const loading = (
    <div className="fr-state" role="status">
      <Loader2 className="animate-spin" />
      {t("common.loading")}
    </div>
  );
  const failed = (retry: () => void) => (
    <div className="fr-state" role="alert">
      <AlertTriangle />
      <h3>{t("formsPage.responseError")}</h3>
      <button className="fr-button" onClick={retry}>{t("emailContacts.retry")}</button>
    </div>
  );
  const empty = (
    <div className="fr-state" role="status">
      {filtered ? <Search /> : <Inbox />}
      <h3>{filtered ? text("noMatches") : t("formsPage.noResponses")}</h3>
      {filtered
        ? <button className="fr-button" onClick={clearFilters}>{text("clear")}</button>
        : <p>{t("formsPage.responseHint")}</p>}
    </div>
  );

  const stats = [
    [text("total"), overview?.total.toLocaleString(i18n.language)],
    [text("thisWeek"), overview?.week.toLocaleString(i18n.language)],
    [text("today"), overview?.today.toLocaleString(i18n.language)],
    [text("latest"), overview && (overview.latest ? shortDate(overview.latest) : "—")],
  ];

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="forms-dialog forms-responses" onOpenAutoFocus={(event) => {
        // Focus the dialog itself so opening it on a phone does not raise the keyboard.
        event.preventDefault();
        (event.currentTarget as HTMLElement).focus();
      }}>
        <header className="fr-head">
          <div>
            <DialogTitle>{form.title}</DialogTitle>
            <DialogDescription>{text("description")}</DialogDescription>
          </div>
          <button className="fr-button" disabled={exporting || !total} onClick={exportCsv}
            title={filtered ? text("exportFiltered") : undefined}>
            {exporting ? <Loader2 size={16} className="animate-spin" /> : <Download size={16} />}
            <span>{text("export")}</span>
          </button>
        </header>

        <dl className="fr-stats">
          {stats.map(([label, value]) => (
            <div key={label}>
              <dt>{label}</dt>
              <dd>{value ?? (summaryQuery.isError ? "—" : <i aria-hidden />)}</dd>
            </div>
          ))}
        </dl>

        <div className="fr-tools">
          <div className="fr-views" role="group" aria-label={text("view")}>
            <button aria-pressed={view === "list"} onClick={() => setView("list")}>
              <Inbox size={16} />{text("responses")}
            </button>
            <button aria-pressed={view === "summary"} onClick={() => setView("summary")}>
              <ChartNoAxesColumn size={16} />{text("summary")}
            </button>
          </div>
          <div className="fr-search">
            <Search size={16} aria-hidden />
            <input value={typed} maxLength={200} placeholder={text("search")} aria-label={text("search")}
              onChange={(event) => setTyped(event.target.value)} />
            {typed && (
              <button aria-label={t("formsPage.clearSearch")} onClick={() => setTyped("")}><X size={15} /></button>
            )}
          </div>
          <Select value={period} onValueChange={(value) => setPeriod(value as Period)}>
            <SelectTrigger className="fr-select" aria-label={text("period")}><SelectValue /></SelectTrigger>
            <SelectContent className="ct-pop">
              {Object.keys(periods).map((value) => (
                <SelectItem key={value} value={value}>{text(`periods.${value}`)}</SelectItem>
              ))}
            </SelectContent>
          </Select>
          {view === "list" && (
            <Select value={sort} onValueChange={setSort}>
              <SelectTrigger className="fr-select" aria-label={text("sort")}><SelectValue /></SelectTrigger>
              <SelectContent className="ct-pop">
                <SelectItem value="newest">{text("newest")}</SelectItem>
                <SelectItem value="oldest">{text("oldest")}</SelectItem>
              </SelectContent>
            </Select>
          )}
        </div>

        {view === "summary" ? (
          <div className="fr-main" aria-busy={summaryQuery.isPlaceholderData}>
            {summaryQuery.isPending ? loading
              : summaryQuery.isError ? failed(() => summaryQuery.refetch())
              : !summaryQuery.data.matching ? empty
              : (
                <Suspense fallback={loading}>
                  <FormResponsesSummary summary={summaryQuery.data} period={period} from={from} />
                </Suspense>
              )}
          </div>
        ) : (
          <div className="fr-main" aria-busy={responsesQuery.isPlaceholderData}>
            {responsesQuery.isPending ? loading
              : responsesQuery.isError && !rows.length ? failed(() => responsesQuery.refetch())
              : !rows.length ? empty
              : (
                <div className="fr-inbox" data-reading={reading}>
                  <div className="fr-list">
                    <ul ref={list} onKeyDown={onListKey} aria-label={text("responses")}>
                      {rows.map((row) => {
                        const title = row.title || text("anonymous");
                        return (
                          <li key={row.id}>
                            <button data-id={row.id} aria-current={row.id === selected.id}
                              onClick={() => { setPicked(row.id); setReading(true); }}>
                              <Avatar id={row.id} name={row.title} />
                              <span>
                                <strong>{title}</strong>
                                {row.preview && row.preview !== title && <small>{row.preview}</small>}
                              </span>
                              <time dateTime={row.submittedAt}>{shortDate(row.submittedAt)}</time>
                            </button>
                          </li>
                        );
                      })}
                    </ul>
                    {hasNextPage && (
                      <button className="fr-button" disabled={isFetchingNextPage} onClick={() => fetchNextPage()}>
                        {isFetchingNextPage && <Loader2 size={15} className="animate-spin" />}
                        {text("loadMore")}
                      </button>
                    )}
                  </div>

                  <article className="fr-detail" aria-label={selected.title || text("anonymous")}>
                    <div className="fr-bar">
                      <button className="fr-icon fr-back" aria-label={text("back")} onClick={() => setReading(false)}>
                        <ArrowLeft size={17} />
                      </button>
                      <button className="fr-icon" disabled={index === 0} aria-label={t("common.previous")}
                        title={t("common.previous")} onClick={() => move(-1)}><ChevronUp size={17} /></button>
                      <button className="fr-icon" disabled={index + 1 >= rows.length && (!hasNextPage || isFetchingNextPage)}
                        aria-label={t("common.next")} title={t("common.next")} onClick={() => move(1)}>
                        <ChevronDown size={17} />
                      </button>
                      <span>{text("position", {
                        index: (index + 1).toLocaleString(i18n.language), total: total.toLocaleString(i18n.language),
                      })}</span>
                      {selected.email && (
                        <a className="fr-icon" aria-label={text("reply")} title={text("reply")}
                          href={`mailto:${encodeURIComponent(selected.email)}?subject=${encodeURIComponent(form.title)}`}>
                          <Mail size={16} />
                        </a>
                      )}
                      <button className="fr-icon" aria-label={text("copy")} title={text("copy")} onClick={copyAnswers}>
                        <Copy size={16} />
                      </button>
                      {canDelete && (
                        <button className="fr-icon fr-delete" aria-label={text("delete")} title={text("delete")}
                          onClick={() => setConfirming(selected)}><Trash2 size={16} /></button>
                      )}
                    </div>
                    <div className="fr-body" key={selected.id}>
                      <div className="fr-person">
                        <Avatar id={selected.id} name={selected.title} />
                        <div>
                          <h3>{selected.title || text("anonymous")}</h3>
                          <time dateTime={selected.submittedAt}>{formatDate(selected.submittedAt)}</time>
                        </div>
                      </div>
                      <dl className="fr-answers">
                        {selected.answers.map((answer) => (
                          <div key={answer.id}>
                            <dt>{labelOf(answer)}{answer.extra && <small>{answer.id}</small>}</dt>
                            <dd><AnswerView answer={answer} field={fields.find(({ id }) => id === answer.id)}
                              text={plain(answer)} missing={text("noAnswer")} /></dd>
                          </div>
                        ))}
                      </dl>
                      <div className="fr-meta">
                        {describeDevice(selected.userAgent) && (
                          <span><Monitor size={14} />{describeDevice(selected.userAgent)}</span>
                        )}
                        {selected.ipAddress && <span><Globe size={14} />{selected.ipAddress}</span>}
                      </div>
                    </div>
                  </article>
                </div>
              )}
          </div>
        )}

        <AlertDialog open={!!confirming} onOpenChange={(open) => !open && setConfirming(null)}>
          <AlertDialogContent className="forms-dialog">
            <AlertDialogHeader>
              <AlertDialogTitle>{text("confirmDelete")}</AlertDialogTitle>
              <AlertDialogDescription>{text("deleteWarning")}</AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>{t("common.cancel")}</AlertDialogCancel>
              <AlertDialogAction className="bg-red-600 hover:bg-red-700" disabled={remove.isPending}
                onClick={(event) => {
                  // Stay open until the server confirms, so a failure can be retried.
                  event.preventDefault();
                  if (confirming) remove.mutate(confirming.id);
                }}>
                {text("delete")}
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </DialogContent>
    </Dialog>
  );
}

function Avatar({ id, name }: { id: string; name?: string }) {
  const initials = name?.split(/[\s@]+/).slice(0, name.includes("@") ? 1 : 2).map((part) => [...part][0]).join("");
  // The same person keeps the same colour across their responses.
  const tone = [...(name ?? id)].reduce((sum, char) => sum + char.codePointAt(0)!, 0) % tones.length;
  return (
    <span className="fr-avatar" aria-hidden style={{ background: `var(--${tones[tone]})` }}>
      {initials?.toLocaleUpperCase() || "?"}
    </span>
  );
}

function AnswerView({ answer, field, text, missing }: {
  answer: Answer; field?: ResponseField; text: string; missing: string;
}) {
  if (answer.value === null) return <span className="fr-missing">{missing}</span>;
  if (Array.isArray(answer.value)) {
    return <span className="fr-chips">{answer.value.map((item, i) => <span key={i}>{item}</span>)}</span>;
  }
  if (["select", "radio", "boolean-switch", "checkbox"].includes(answer.type)) {
    return <span className="fr-chips"><span>{text}</span></span>;
  }
  if (answer.type === "rate-scale") {
    const max = Math.min(10, field?.validation?.max || 10);
    return (
      <span className="fr-rating">
        {field?.rateVariant === "stars" && Array.from({ length: max }, (_, i) => (
          <Star key={i} size={18} aria-hidden data-filled={i < Number(answer.value)} />
        ))}
        <strong>{text}</strong> / {max}
      </span>
    );
  }
  if (answer.type === "email-input") return <a href={`mailto:${encodeURIComponent(text)}`}>{text}</a>;
  return <>{text}</>;
}
