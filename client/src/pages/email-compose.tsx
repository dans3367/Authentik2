import { useEffect, useMemo, useRef, useState } from "react";
import { nanoid } from "nanoid";
import { useQuery } from "@tanstack/react-query";
import type { Editor } from "@tiptap/react";
import { insertPromotion, PromotionPicker } from "@/components/promotions/PromotionPicker";
import { ComposeEditor } from "@/components/ComposeEditor";
import { useReduxAuth } from "@/hooks/useReduxAuth";
import { useAppSelector } from "@/store";
import { apiRequest } from "@/lib/queryClient";
import { blankDraft, composeDraft, type ComposeDraft } from "@/lib/composeDraft";
import {
  attachmentBytes,
  composeAddress,
  parseRecipients,
  type ComposeOptions,
  type AudienceSummary,
} from "@shared/emailCompose";
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogCancel,
} from "@/components/ui/alert-dialog";
import { useTranslation } from "react-i18next";
import {
  ArrowUpRight,
  CalendarClock,
  Clock,
  Eye,
  FileText,
  FlaskConical,
  LetterText,
  Mail,
  Paperclip,
  PenLine,
  Plus,
  Save,
  Send,
  UserRound,
  Users,
  X,
} from "lucide-react";
import { ShopSelector } from "@/components/ShopSelector";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useToast } from "@/hooks/use-toast";
import "./email-compose.css";

function PencilArt() {
  return (
    <svg aria-hidden viewBox="0 0 98 64" fill="none" strokeLinecap="round" strokeLinejoin="round">
      <path
        d="M3 47c10 9 26 3 23-4s-17 6 4 11q8 2 16-2"
        stroke="currentColor"
        strokeWidth="2.3"
        strokeDasharray="4 5"
      />
      <g stroke="#14151c" strokeWidth="2.5" transform="rotate(42 65 31)">
        <rect x="55" y="1" width="20" height="16" rx="6" fill="#ffa5bd" />
        <path d="M55 15h20v32L65 62 55 47Z" fill="#ffe3c6" />
        <path d="M55 15h20v32l-5-3-5 3-5-3-5 3Z" fill="#ffdb58" />
        <path d="M61 56h8l-4 6Z" fill="#14151c" />
        <path d="M60 44V18m10 26V18" strokeWidth="1.7" />
        <path d="M54 11h22v7H54Z" fill="#caafff" />
      </g>
      <path d="M40 8v13m-6-7h12m37 23v9m-4-5h8" stroke="currentColor" strokeWidth="2.6" />
    </svg>
  );
}

function ChipInput({
  id,
  input,
  values,
  onChange,
  excluded,
}: {
  id: "recipients" | "tags";
  input: string;
  excluded?: Set<string>;
  values: string[];
  onChange: (values: string[], input: string) => void;
}) {
  const { t } = useTranslation(undefined, { keyPrefix: "emailCompose" });
  const email = id === "recipients";
  const label = t(email ? "addRecipient" : "addTag");
  const [error, setError] = useState(false);

  function add(text: string) {
    if (email) {
      const { addresses, invalid } = parseRecipients(text, values);
      onChange(addresses, invalid.join(", "));
      setError(invalid.length > 0);
    } else {
      onChange(Array.from(new Set([...values, text.trim()].filter(Boolean))), "");
    }
  }

  return (
    <>
      <div className="ec-add">
        <input
          id={id}
          inputMode={email ? "email" : "text"}
          aria-label={label}
          aria-invalid={error}
          value={input}
          onChange={(e) => {
            setError(false);
            onChange(values, e.target.value);
          }}
          placeholder={t(email ? "recipientPrompt" : "tagPrompt")}
          onPaste={(e) => {
            if (!email) return;
            const pasted = e.clipboardData.getData("text/plain");
            if (!pasted) return;
            e.preventDefault();
            const field = e.currentTarget;
            add(
              input.slice(0, field.selectionStart ?? input.length) +
                pasted +
                input.slice(field.selectionEnd ?? input.length),
            );
          }}
          onKeyDown={(e) => {
            if (e.nativeEvent.isComposing) return;
            if (e.key === "Enter" || (email && [",", ";"].includes(e.key))) {
              e.preventDefault();
              add(input);
            }
          }}
        />
        <button
          type="button"
          className="nl-round"
          onClick={() => add(input)}
          disabled={!input.trim()}
          aria-label={label}
        >
          <Plus size={19} />
        </button>
      </div>
      {error && (
        <p className="ec-help ec-error" role="alert">
          {t("invalidAddresses")}
        </p>
      )}
      {values.length > 0 && (
        <div className="ec-chips">
          {values.map((item) => (
            <button
              type="button"
              key={item}
              data-excluded={excluded?.has(item)}
              onClick={() =>
                onChange(
                  values.filter((v) => v !== item),
                  input,
                )
              }
              aria-label={t("remove", { item })}
            >
              {item} <X size={14} />
            </button>
          ))}
        </div>
      )}
    </>
  );
}

export default function EmailCompose() {
  const { user } = useReduxAuth();
  const shop = useAppSelector((state) => state.shop.selectedShopId);
  const { t } = useTranslation(undefined, { keyPrefix: "emailCompose" });
  const scope = JSON.stringify([user?.tenantId, user?.id, shop]);
  const setup = useQuery({
    queryKey: ["email-compose", scope],
    queryFn: async () => {
      const [response, draft] = await Promise.all([
        apiRequest("GET", "/api/email-compose"),
        composeDraft(scope).catch(() => undefined),
      ]);
      const options: ComposeOptions = await response.json();
      return { options, initial: draft ?? blankDraft(options) };
    },
    enabled: !!user,
    gcTime: 0,
    refetchOnWindowFocus: "always",
  });
  if (setup.isError && !setup.data && setup.error.message.startsWith("409:")) {
    return <p role="alert">
      {setup.error.message.slice(4)}{" "}
      {(user?.role === "Owner" || user?.role === "Administrator") &&
        <a className="underline" href="/management?tab=sender">Preview sender settings</a>}
    </p>;
  }
  if (setup.isError && !setup.data)
    return (
      <button className="nl-btn" onClick={() => setup.refetch()}>
        {t("retry")}
      </button>
    );
  if (!setup.data) return <p role="status">{t("loading")}</p>;
  return <Composer key={scope} scope={scope} {...setup.data} />;
}

function Composer({ scope, options, initial }: { scope: string; options: ComposeOptions; initial: ComposeDraft }) {
  const { t, i18n } = useTranslation(undefined, { keyPrefix: "emailCompose" });
  const { toast } = useToast();
  const { user } = useReduxAuth();
  const subject = useRef<HTMLInputElement>(null);
  const editor = useRef<Editor | null>(null);
  const filePicker = useRef<HTMLInputElement>(null);
  const [activeTab, setActiveTab] = useState("write");
  const [testEmail, setTestEmail] = useState("");
  const [draft, setDraft] = useState(initial);
  const [text, setText] = useState("");
  const [uploading, setUploading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [requestId, setRequestId] = useState(() => nanoid());
  const [editorVersion, setEditorVersion] = useState(0);
  const isScheduled = draft.scheduled;
  const recipients = useMemo(
    () => parseRecipients(draft.recipientsInput, draft.to),
    [draft.to, draft.recipientsInput],
  );
  const [checked, setChecked] = useState(recipients);
  useEffect(() => {
    const timer = setTimeout(() => setChecked(recipients), 250);
    return () => clearTimeout(timer);
  }, [recipients]);
  const needsCheck = !!draft.list || !!checked.addresses.length;
  const audienceQuery = useQuery<AudienceSummary>({
    queryKey: ["compose-audience", scope, draft.list, checked.addresses],
    queryFn: async () =>
      (
        await apiRequest("POST", "/api/email-compose/audience", { list: draft.list, to: checked.addresses })
      ).json(),
    enabled: needsCheck,
    staleTime: 0,
    gcTime: 0,
    refetchOnWindowFocus: false,
    retry: false,
  });
  const audience =
    needsCheck && checked === recipients && !audienceQuery.isFetching && !audienceQuery.isError
      ? audienceQuery.data
      : undefined;
  const excluded = useMemo(() => new Set(audience?.excludedManual), [audience]);
  const blocked = busy || uploading;

  function change(fields: Partial<ComposeDraft>) {
    setDraft((previous) => ({ ...previous, ...fields }));
  }

  function error(title: string, target?: string) {
    toast({ title, variant: "destructive" });
    if (target) focusField(target);
  }

  async function save() {
    setBusy(true);
    try {
      await composeDraft(scope, draft);
      toast({ title: t("saved") });
    } catch {
      error(t("saveError"));
    } finally {
      setBusy(false);
    }
  }

  function applyTemplate(id: string) {
    const template = options.templates.find((item) => item.id === id);
    if (!editor.current || (!template && id !== "blank")) return;
    if ((draft.subject || !editor.current.isEmpty) && !window.confirm(t("replaceTemplate"))) return;
    let body = template?.body || "";
    if (!/<[a-z][^>]*>/i.test(body)) {
      const div = document.createElement("div");
      div.textContent = body;
      body = div.innerHTML.replace(/\r?\n/g, "<br>");
    }
    editor.current.commands.setContent(body);
    change({ template: id, subject: template?.subjectLine || "" });
  }

  function validate(test: boolean) {
    if (!draft.subject.trim()) return error(t("subjectPrompt"), "subject");
    if (!text.trim() && !draft.content.includes("<img")) return error(t("messagePrompt"), "content");
    if (
      draft.tags.length + Number(!!draft.tagsInput.trim()) > 50 ||
      [...draft.tags, draft.tagsInput].some((tag) => tag.length > 100)
    )
      return error(t("tagLimit"), "tags");
    if (draft.replyTo.trim() && !composeAddress.safeParse(draft.replyTo).success)
      return error(t("invalidAddresses"), "reply-to");
    if (test) {
      if (!composeAddress.safeParse(testEmail).success) return error(t("invalidAddresses"), "test-email");
    } else {
      if (recipients.invalid.length) return error(t("invalidAddresses"), "recipients");
      if (!audience?.count) return error(t("noRecipients"), "recipients");
      if (
        isScheduled &&
        (!draft.scheduleDate ||
          !draft.scheduleTime ||
          !(new Date(`${draft.scheduleDate}T${draft.scheduleTime}`).getTime() > Date.now()))
      ) {
        return error(t("future"), "schedule-date");
      }
    }
    return true;
  }

  async function submit(test: boolean) {
    if (blocked) return;
    if (!validate(test)) {
      setConfirming(false);
      return;
    }
    setBusy(true);
    const form = new FormData();
    const tags = Array.from(new Set([...draft.tags, draft.tagsInput.trim()].filter(Boolean)));
    form.append(
      "message",
      JSON.stringify({
        subject: draft.subject,
        content: draft.content,
        fromEmail: options.fromEmail,
        replyTo: draft.replyTo.trim(),
        tags,
        ...(test
          ? { mode: "test", testEmail }
          : {
              mode: "campaign",
              to: recipients.addresses,
              list: draft.list,
              revision: audience!.revision,
              addContacts: !!audience!.newContacts,
              requestId,
              scheduledFor: isScheduled
                ? new Date(`${draft.scheduleDate}T${draft.scheduleTime}`).toISOString()
                : undefined,
            }),
      }),
    );
    draft.files.forEach((file) => form.append("attachments", file));
    try {
      const response = await apiRequest("POST", "/api/email-compose/send", form);
      const { count } = await response.json();
      if (test) {
        toast({ title: t("testSent", { email: testEmail }) });
      } else {
        toast({ title: t(isScheduled ? "scheduled" : "queued", { count }) });
        setRequestId(nanoid());
        editor.current = null;
        setEditorVersion((version) => version + 1);
        setText("");
        setDraft(blankDraft(options));
        setActiveTab("write");
        await composeDraft(scope, null).catch(() => error(t("clearError")));
      }
    } catch (err) {
      error((err as Error).message || t("sendError"));
      if (!test) {
        if ((err as { status?: number }).status === 503) setRequestId(nanoid());
        void audienceQuery.refetch();
      }
    } finally {
      setBusy(false);
      setConfirming(false);
    }
  }

  const number = new Intl.NumberFormat(i18n.language);
  const schedule =
    isScheduled && draft.scheduleDate && draft.scheduleTime
      ? new Date(`${draft.scheduleDate}T${draft.scheduleTime}`).toLocaleString(i18n.language, {
          year: "numeric",
          month: "short",
          day: "numeric",
          hour: "numeric",
          minute: "2-digit",
        })
      : t(isScheduled ? "later" : "now");
  const summary = [
    {
      label: t("recipients"),
      icon: Users,
      value: audience
        ? number.format(audience.count)
        : audienceQuery.isError
          ? "—"
          : needsCheck || recipients.addresses.length
            ? "…"
            : "0",
      target: "recipients",
    },
    {
      label: t("subjectLength"),
      icon: LetterText,
      value: number.format(draft.subject.length),
      target: "subject",
    },
    {
      label: t("words"),
      icon: FileText,
      value: number.format(text.match(/\S+/g)?.length ?? 0),
      target: "content",
    },
    { label: t("delivery"), icon: Clock, value: schedule, target: "schedule-toggle" },
  ];

  function focusField(id: string) {
    if (["recipients", "subject", "content", "tags"].includes(id)) setActiveTab("write");
    requestAnimationFrame(() => {
      const field = document.getElementById(id);
      field?.focus({ preventScroll: true });
      field?.scrollIntoView({ block: "center" });
    });
  }

  return (
    <div className="nl-width nl-page ec-page">
      <div className="ec-hero">
        <div>
          <div className="nl-subtitle">
            {new Intl.DateTimeFormat(i18n.language, { dateStyle: "full" }).format(new Date())}
            <ShopSelector />
          </div>
          <h1>
            {t("title")}
            <PencilArt />
          </h1>
        </div>
        <div className="nl-actions">
          <button className="nl-btn" disabled={blocked} onClick={save}>
            <Save size={18} />
            {t("save")}
          </button>
          <button
            className="nl-btn nl-primary"
            disabled={blocked || checked !== recipients || audienceQuery.isFetching}
            onClick={() => {
              if (validate(false)) setConfirming(true);
            }}
          >
            {isScheduled ? <CalendarClock size={18} /> : <Send size={18} />}
            {t(isScheduled ? "scheduleCampaign" : "send")}
          </button>
        </div>
      </div>

      <div className="nl-summary ec-summary" role="group" aria-label={t("summary")}>
        {summary.map(({ label, icon: Icon, value, target }) => (
          <section key={target}>
            <button onClick={() => focusField(target)}>
              <span className="ec-icon">
                <Icon size={21} />
              </span>
              <span className="ec-value">
                {label}
                <strong>{value}</strong>
              </span>
              <ArrowUpRight size={18} />
            </button>
          </section>
        ))}
      </div>

      <div className="ec-layout">
        <Tabs value={activeTab} onValueChange={setActiveTab} className="ec-card ec-editor">
          <div className="ec-bar">
            <TabsList aria-label={t("title")}>
              <TabsTrigger value="write">
                <PenLine />
                {t("write")}
              </TabsTrigger>
              <TabsTrigger value="preview">
                <Eye />
                {t("preview")}
              </TabsTrigger>
              <TabsTrigger value="test">
                <FlaskConical />
                {t("test")}
              </TabsTrigger>
            </TabsList>
            <span className="ec-status">{t("draft")}</span>
          </div>

          <TabsContent forceMount value="write" className="ec-fields">
            <div>
              <label htmlFor="recipients">{t("recipients")}</label>
              <div className="ec-audience">
                <Select value={draft.list} onValueChange={(list) => change({ list: list === "none" ? "" : list })}>
                  <SelectTrigger aria-label={t("list")}>
                    <Users size={18} />
                    <SelectValue placeholder={t("list")} />
                  </SelectTrigger>
                  <SelectContent className="ec-options">
                    <SelectItem value="none">{t("noList")}</SelectItem>
                    <SelectItem value="all">{t("lists.all")}</SelectItem>
                    {options.lists.map((list) => (
                      <SelectItem key={list.id} value={list.id}>
                        {list.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <ChipInput
                  id="recipients"
                  excluded={excluded}
                  values={draft.to}
                  input={draft.recipientsInput}
                  onChange={(to, recipientsInput) => change({ to, recipientsInput })}
                />
                <p className="ec-help">{t("pasteHelp")}</p>
                {!!audience?.excluded && (
                  <p className="ec-help ec-error" role="status">
                    {t("excluded", { count: audience.excluded })}
                  </p>
                )}
                {audienceQuery.isError && (
                  <button className="ec-help ec-error" onClick={() => audienceQuery.refetch()}>
                    {t("retry")}
                  </button>
                )}
              </div>
            </div>

            <div>
              <div className="ec-bar">
                <label htmlFor="subject">{t("subject")}</label>
                <button
                  className="ec-token"
                  onClick={() => {
                    const input = subject.current;
                    if (!input) return;
                    input.setRangeText(
                      "{{first_name}}",
                      input.selectionStart ?? draft.subject.length,
                      input.selectionEnd ?? draft.subject.length,
                      "end",
                    );
                    change({ subject: input.value });
                    input.focus();
                  }}
                >
                  <Plus size={14} />
                  {"{{first_name}}"}
                </button>
              </div>
              <input
                ref={subject}
                id="subject"
                placeholder={t("subjectPrompt")}
                value={draft.subject}
                maxLength={500}
                onChange={(e) => setDraft({ ...draft, subject: e.target.value })}
              />
            </div>

            <div>
              <div className="ec-bar">
                <label htmlFor="content" onClick={() => editor.current?.commands.focus()}>
                  {t("message")}
                </label>
                <PromotionPicker
                  className="ml-auto inline-flex items-center gap-1.5 font-semibold text-sm"
                  disabled={blocked}
                  onSelect={offer => insertPromotion(editor.current, offer)}
                />
                <Select value={draft.template} onValueChange={applyTemplate} disabled={blocked}>
                  <SelectTrigger className="ec-template" aria-label={t("template")}>
                    <FileText size={16} />
                    <SelectValue placeholder={t("template")} />
                  </SelectTrigger>
                  <SelectContent className="ec-options">
                    <SelectItem value="blank">{t("templates.blank")}</SelectItem>
                    {options.templates.map((item) => (
                      <SelectItem key={item.id} value={item.id}>
                        {item.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <ComposeEditor
                key={editorVersion}
                initialContent={editorVersion ? "" : initial.content}
                onReady={(instance) => {
                  editor.current = instance;
                }}
                onChange={(content, plain) => {
                  change({ content });
                  setText(plain);
                }}
                onUploading={setUploading}
              />
            </div>
            <div>
              <label htmlFor="tags">{t("tags")}</label>
              <ChipInput
                id="tags"
                values={draft.tags}
                input={draft.tagsInput}
                onChange={(tags, tagsInput) => change({ tags, tagsInput })}
              />
            </div>
          </TabsContent>

          <TabsContent value="preview" className="ec-preview">
            <article>
              <h2>{draft.subject || t("subjectPrompt")}</h2>
              <p>
                {options.fromName} &lt;{options.fromEmail}&gt;
              </p>
              {editor.current && (text.trim() || draft.content.includes("<img")) ? (
                <div className="ec-rich" dangerouslySetInnerHTML={{ __html: editor.current.getHTML() }} />
              ) : (
                <div>{t("previewPrompt")}</div>
              )}
              {draft.files.map((file, i) => (
                <p key={i}>{file.name}</p>
              ))}
              <footer>
                <span>{t("unsubscribe")}</span> · <span>{t("preferences")}</span>
              </footer>
            </article>
          </TabsContent>

          <TabsContent value="test" className="ec-test">
            <span className="ec-icon">
              <Mail size={24} />
            </span>
            <h2>{t("testTitle")}</h2>
            <p>{t("testHelp")}</p>
            <input
              id="test-email"
              type="email"
              aria-label={t("testPrompt")}
              placeholder={t("testPrompt")}
              value={testEmail}
              onChange={(e) => setTestEmail(e.target.value)}
            />
            <button className="nl-btn nl-primary" disabled={blocked} onClick={() => submit(true)}>
              <Send size={17} />
              {t("sendTest")}
            </button>
          </TabsContent>
        </Tabs>

        <aside>
          <section className="ec-card ec-settings">
            <h2>
              <span className="ec-icon">
                <UserRound size={20} />
              </span>
              {t("settings")}
            </h2>
            {(
              [
                ["fromName", "from-name"],
                ["fromEmail", "from-email"],
                ["replyTo", "reply-to"],
              ] as const
            ).map(([key, id]) => (
              <div key={key}>
                <label htmlFor={id}>{t(key)}</label>
                <input
                  id={id}
                  type={key === "fromName" ? "text" : "email"}
                  maxLength={254}
                  readOnly={key !== "replyTo"}
                  aria-describedby={key === "fromName" ? "from-name-hint" : undefined}
                  value={key === "replyTo" ? draft.replyTo : options[key]}
                  onChange={(e) => key === "replyTo" && setDraft({ ...draft, replyTo: e.target.value })}
                />
                {key === "fromEmail" && (user?.role === "Owner" || user?.role === "Administrator") && (
                  <a className="ec-hint underline" href="/management?tab=sender" target="_blank" rel="noopener noreferrer">
                    Preview sender settings <ArrowUpRight className="inline" size={13} />
                  </a>
                )}
                {key === "fromName" && (
                  <small id="from-name-hint" className="ec-hint">
                    {t("fromNameHint")}
                  </small>
                )}
              </div>
            ))}
          </section>
          <section className="ec-card ec-schedule">
            <h2>
              <span className="ec-icon">
                <CalendarClock size={20} />
              </span>
              {t("schedule")}
            </h2>
            <div className="ec-bar">
              <label htmlFor="schedule-toggle">{t("scheduleLater")}</label>
              <Switch
                id="schedule-toggle"
                checked={isScheduled}
                onCheckedChange={(scheduled) => change({ scheduled })}
              />
            </div>
            {isScheduled && (
              <>
                <div className="ec-dates">
                  <div>
                    <label htmlFor="schedule-date">{t("date")}</label>
                    <input
                      id="schedule-date"
                      type="date"
                      value={draft.scheduleDate}
                      onChange={(e) => setDraft({ ...draft, scheduleDate: e.target.value })}
                    />
                  </div>
                  <div>
                    <label htmlFor="schedule-time">{t("time")}</label>
                    <input
                      id="schedule-time"
                      type="time"
                      value={draft.scheduleTime}
                      onChange={(e) => setDraft({ ...draft, scheduleTime: e.target.value })}
                    />
                  </div>
                </div>
                <p className="ec-help">{Intl.DateTimeFormat().resolvedOptions().timeZone}</p>
              </>
            )}
          </section>
          <section className="ec-card ec-attachments">
            <h2>
              <span className="ec-icon">
                <Paperclip size={20} />
              </span>
              {t("attachments")}
            </h2>
            <input
              hidden
              type="file"
              multiple
              ref={filePicker}
              accept=".pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.txt,.text,.csv,.jpg,.jpeg,.png,.gif,.webp,.zip,.json"
              onChange={(event) => {
                const files = [...draft.files, ...Array.from(event.target.files ?? [])];
                event.target.value = "";
                if (files.length > 10 || files.reduce((n, f) => n + f.size, 0) > attachmentBytes)
                  return error(t("fileLimit"));
                change({ files });
              }}
            />
            {draft.files.map((file, index) => (
              <button
                className="ec-file"
                key={index}
                aria-label={t("remove", { item: file.name })}
                onClick={() => change({ files: draft.files.filter((_, i) => i !== index) })}
              >
                {file.name} <X size={16} />
              </button>
            ))}
            <button onClick={() => filePicker.current?.click()}>
              <Plus size={19} />
              {t("attach")}
              <small>{t("fileLimit")}</small>
            </button>
          </section>
        </aside>
      </div>
      <AlertDialog open={confirming} onOpenChange={setConfirming}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t(isScheduled ? "scheduleCampaign" : "send")}</AlertDialogTitle>
            <AlertDialogDescription className="break-words">
              {t("confirm", { count: audience?.count, schedule, subject: draft.subject })}
              {draft.list && (
                <span className="block mt-2 font-medium">
                  {draft.list === "all" ? t("lists.all") : options.lists.find((l) => l.id === draft.list)?.name}
                </span>
              )}
              {!!audience?.excluded && " " + t("excluded", { count: audience.excluded })}
              {!!audience?.newContacts && (
                <span className="block mt-2">{t("consent", { count: audience.newContacts })}</span>
              )}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={busy}>{t("cancel")}</AlertDialogCancel>
            <Button className="ec-confirm" disabled={blocked || !audience?.count} onClick={() => submit(false)}>
              {t(isScheduled ? "scheduleCampaign" : "send")}
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
