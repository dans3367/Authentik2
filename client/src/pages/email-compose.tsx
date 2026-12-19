import { useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  ArrowUpRight,
  Bold,
  CalendarClock,
  Clock,
  Code,
  Eye,
  FileText,
  FlaskConical,
  Image,
  Italic,
  LetterText,
  Link,
  List,
  ListOrdered,
  Mail,
  Paperclip,
  PenLine,
  Plus,
  Redo,
  Save,
  Send,
  Sparkles,
  Underline,
  Undo,
  UserRound,
  Users,
  X,
} from "lucide-react";
import { ShopSelector } from "@/components/ShopSelector";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useToast } from "@/hooks/use-toast";
import "./email-compose.css";

const mockLists = [
  { id: "all", count: 2847 },
  { id: "premium", count: 342 },
  { id: "leads", count: 1205 },
  { id: "trial", count: 89 },
];
const mockTemplates = ["blank", "newsletter", "promotional", "welcome"];

const toolGroups = [
  [Bold, Italic, Underline],
  [AlignLeft, AlignCenter, AlignRight],
  [List, ListOrdered],
  [Link, Image, Code],
  [Undo, Redo],
];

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
  values,
  onChange,
}: {
  id: "recipients" | "tags";
  values: string[];
  onChange: (values: string[]) => void;
}) {
  const { t } = useTranslation(undefined, { keyPrefix: "emailCompose" });
  const [input, setInput] = useState("");
  const email = id === "recipients";
  const label = t(email ? "addRecipient" : "addTag");
  const value = input.trim();
  const canAdd = value && (!email || value.includes("@")) && !values.includes(value);

  function add() {
    if (!canAdd) return;
    onChange([...values, value]);
    setInput("");
  }

  return (
    <>
      <div className="ec-add">
        <input
          id={id}
          inputMode={email ? "email" : "text"}
          aria-label={label}
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder={t(email ? "recipientPrompt" : "tagPrompt")}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.nativeEvent.isComposing) add();
          }}
        />
        <button type="button" className="nl-round" onClick={add} disabled={!canAdd} aria-label={label}>
          <Plus size={19} />
        </button>
      </div>
      {values.length > 0 && (
        <div className="ec-chips">
          {values.map((item) => (
            <button
              type="button"
              key={item}
              onClick={() => onChange(values.filter((v) => v !== item))}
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
  const { t, i18n } = useTranslation(undefined, { keyPrefix: "emailCompose" });
  const { toast } = useToast();
  const subject = useRef<HTMLInputElement>(null);
  const [activeTab, setActiveTab] = useState("write");
  const [isScheduled, setIsScheduled] = useState(false);
  const [testEmail, setTestEmail] = useState("");
  const [draft, setDraft] = useState({
    to: [] as string[],
    list: "",
    subject: "",
    template: "",
    content: "",
    tags: [] as string[],
    fromName: "Your Company",
    fromEmail: "noreply@company.com",
    replyTo: "support@company.com",
    scheduleDate: "",
    scheduleTime: "",
  });

  const audience = mockLists.find((list) => list.id === draft.list);
  const number = new Intl.NumberFormat(i18n.language);
  const schedule =
    isScheduled && draft.scheduleDate && draft.scheduleTime
      ? new Date(`${draft.scheduleDate}T${draft.scheduleTime}`).toLocaleString(i18n.language, {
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
      value: number.format((audience?.count ?? 0) + draft.to.length),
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
      value: number.format(draft.content.match(/\S+/g)?.length ?? 0),
      target: "content",
    },
    { label: t("delivery"), icon: Clock, value: schedule, target: "schedule-toggle" },
  ];

  function focusField(id: string) {
    if (id !== "schedule-toggle") setActiveTab("write");
    requestAnimationFrame(() => {
      const field = document.getElementById(id);
      field?.focus({ preventScroll: true });
      field?.scrollIntoView({ block: "center" });
    });
  }

  // These controls are placeholders in the existing composer. Never report a successful send or save.
  function unavailable() {
    toast({ title: t("unavailable"), description: t("localOnly") });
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
          <button className="nl-btn" onClick={unavailable}>
            <Save size={18} />
            {t("save")}
          </button>
          <button className="nl-btn nl-primary" onClick={unavailable}>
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
                <Select value={draft.list} onValueChange={(list) => setDraft({ ...draft, list })}>
                  <SelectTrigger aria-label={t("list")}>
                    <Users size={18} />
                    <SelectValue placeholder={t("list")} />
                  </SelectTrigger>
                  <SelectContent className="ec-options">
                    {mockLists.map((list) => (
                      <SelectItem key={list.id} value={list.id}>
                        {t("lists." + list.id)} ({number.format(list.count)})
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <ChipInput id="recipients" values={draft.to} onChange={(to) => setDraft({ ...draft, to })} />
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
                      "{first_name}",
                      input.selectionStart ?? draft.subject.length,
                      input.selectionEnd ?? draft.subject.length,
                      "end",
                    );
                    setDraft({ ...draft, subject: input.value });
                    input.focus();
                  }}
                >
                  <Plus size={14} />
                  {"{first_name}"}
                </button>
              </div>
              <input
                ref={subject}
                id="subject"
                placeholder={t("subjectPrompt")}
                value={draft.subject}
                onChange={(e) => setDraft({ ...draft, subject: e.target.value })}
              />
            </div>

            <div>
              <div className="ec-bar">
                <label htmlFor="content">{t("message")}</label>
                <Select value={draft.template} onValueChange={(template) => setDraft({ ...draft, template })}>
                  <SelectTrigger className="ec-template" aria-label={t("template")}>
                    <FileText size={16} />
                    <SelectValue placeholder={t("template")} />
                  </SelectTrigger>
                  <SelectContent className="ec-options">
                    {mockTemplates.map((id) => (
                      <SelectItem key={id} value={id}>
                        {t("templates." + id)}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="ec-body">
                <div className="ec-tools" role="group" aria-label={t("format")}>
                  {toolGroups.map((group, i) => (
                    <div key={i}>
                      {group.map((Icon, j) => {
                        const name = t(`tools.${i}.${j}`);
                        return (
                          <button key={name} onClick={unavailable} title={name} aria-label={name}>
                            <Icon size={16} />
                          </button>
                        );
                      })}
                    </div>
                  ))}
                  <button className="ec-ai" onClick={unavailable}>
                    <Sparkles size={16} />
                    {t("ai")}
                  </button>
                </div>
                <textarea
                  id="content"
                  placeholder={t("messagePrompt")}
                  value={draft.content}
                  onChange={(e) => setDraft({ ...draft, content: e.target.value })}
                />
              </div>
            </div>
            <div>
              <label htmlFor="tags">{t("tags")}</label>
              <ChipInput id="tags" values={draft.tags} onChange={(tags) => setDraft({ ...draft, tags })} />
            </div>
          </TabsContent>

          <TabsContent value="preview" className="ec-preview">
            <article>
              <h2>{draft.subject || t("subjectPrompt")}</h2>
              <p>
                {draft.fromName} &lt;{draft.fromEmail}&gt;
              </p>
              <div>{draft.content || t("previewPrompt")}</div>
              <footer>
                <p>{t("reason")}</p>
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
              type="email"
              aria-label={t("testPrompt")}
              placeholder={t("testPrompt")}
              value={testEmail}
              onChange={(e) => setTestEmail(e.target.value)}
            />
            <button className="nl-btn nl-primary" onClick={unavailable}>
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
                  value={draft[key]}
                  onChange={(e) => setDraft({ ...draft, [key]: e.target.value })}
                />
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
              <Switch id="schedule-toggle" checked={isScheduled} onCheckedChange={setIsScheduled} />
            </div>
            {isScheduled && (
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
            )}
          </section>
          <section className="ec-card ec-attachments">
            <h2>
              <span className="ec-icon">
                <Paperclip size={20} />
              </span>
              {t("attachments")}
            </h2>
            <button onClick={unavailable}>
              <Plus size={19} />
              {t("attach")}
              <small>{t("fileLimit")}</small>
            </button>
          </section>
        </aside>
      </div>
    </div>
  );
}
