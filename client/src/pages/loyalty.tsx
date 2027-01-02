import { lazy, Suspense, useState } from "react";
import { PrintCard } from "@/components/loyalty/PrintCard";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { Link } from "wouter";
import { Inbox, ArrowRight, Camera, Check, Copy, Download, ExternalLink, Gift, Minus, Pencil, Plus, QrCode, Stamp, Users } from "lucide-react";
import { CustomerPicker } from "@/components/loyalty/CustomerPicker";
import { StampPush } from "@/components/loyalty/StampPush";
import { stampAlertEndpoint, usePendingStampCount } from "@/components/loyalty/StampNotifications";
import { cardLink, useQrImage } from "@/components/loyalty/cardQr";
import { checkoutPattern, formatCheckoutCode, maxGoal, themes, visibleStamps, type Balance, type Checkout, type Dashboard, type Program, type Settings } from "@shared/loyalty";
import { StampCard, ThemeSample } from "@/components/loyalty/StampCard";
import { usePermissions } from "@/hooks/usePermissions";
import { useAuth } from "@/hooks/useAuth";
import { apiRequest } from "@/lib/queryClient";
import "./loyalty.css";

const CardScanner = lazy(() => import("@/components/loyalty/CardScanner"));
const path = "/api/loyalty";
const useLoyaltyTranslation = () => useTranslation(undefined, { keyPrefix: "loyalty" }).t;
const message = (error: unknown) => error instanceof Error ? error.message.replace(/^\d+: /, "") : String(error);

function Designer({ data, onSave, onCancel }: { data: Dashboard; onSave: (program: Program) => void; onCancel: () => void }) {
  const t = useLoyaltyTranslation();
  const [program] = useState(data.program);
  const [reward, setReward] = useState(program?.reward ?? "");
  const [goal, setGoal] = useState(program?.goal ?? 10);
  const [theme, setTheme] = useState<Settings["theme"]>(program?.theme ?? "citrus");
  const [active, setActive] = useState(program?.active ?? true);
  const [progress, setProgress] = useState(Math.floor(goal * .6));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const draft = { reward: reward.trim(), goal, theme, active };
  const shown = Math.min(goal, progress);

  async function save() {
    setBusy(true);
    setError("");
    try {
      const response = await apiRequest("PUT", path, { ...draft, version: program?.version ?? 0 });
      onSave(await response.json());
    } catch (err) { setError(message(err)); }
    finally { setBusy(false); }
  }

  return <div className="ly-layout">
    <form className="ly-section" onSubmit={e => { e.preventDefault(); void save(); }}>
      <h2>{t("design")}</h2>
      <label>{t("reward")}
        <input required maxLength={70} placeholder={t("example")} value={reward} onChange={e => setReward(e.target.value)}/>
      </label>
      <div className="ly-row">
        <label htmlFor="ly-goal">{t("required")}</label>
        <div className="ly-counter">
          <button type="button" aria-label={t("decrease")} disabled={goal <= 1} onClick={() => setGoal(goal-1)}><Minus size={17}/></button>
          <input id="ly-goal" type="number" inputMode="numeric" min={1} max={maxGoal} required value={goal || ""}
            onChange={e => setGoal(Math.min(maxGoal, Math.max(0, Math.floor(Number(e.target.value)))))}/>
          <button type="button" aria-label={t("increase")} disabled={goal >= maxGoal} onClick={() => setGoal(goal+1)}><Plus size={17}/></button>
        </div>
      </div>
      {program && (program.goal !== goal || program.reward !== reward.trim()) && <p>{t("existing")}</p>}
      <fieldset>
        <legend>{t("theme")}</legend>
        <div className="ly-themes">{themes.map(key => <button key={key} type="button"
          onClick={() => setTheme(key)} aria-pressed={key === theme}>
          <ThemeSample theme={key}/>{t(key)}{theme === key && <Check size={20}/>}
        </button>)}</div>
      </fieldset>
      {program && <label className="ly-active"><input type="checkbox" checked={active} onChange={e => setActive(e.target.checked)}/>{t("enabled")}</label>}
      {!active && <p>{t("pausedInfo")}</p>}
      {error && <p role="alert">{error}</p>}
      <div className="nl-actions">
        <button className="nl-btn nl-primary" disabled={busy || !draft.reward || !goal}>
          {program ? t("save") : t("publish")}<ArrowRight size={17}/>
        </button>
        {program && <button className="nl-btn" type="button" onClick={onCancel} disabled={busy}>{t("cancel")}</button>}
      </div>
    </form>
    <div className="ly-stage">
      <h2>{t("preview")}</h2>
      <StampCard business={data.business} settings={{ ...draft, goal: goal || 1 }} stamps={shown} rewards={Number(shown === goal && !!goal)}/>
      <label>{t("previewCount")}<input type="range" min={0} max={goal} value={shown} onChange={e => setProgress(Number(e.target.value))}/></label>
    </div>
  </div>;
}

function Share({ program, business }: { program: Program; business: string }) {
  const t = useLoyaltyTranslation();
  const url = cardLink(program.id);
  const image = useQrImage(url, 1024);
  const ready = !!image && image !== "error";
  const [copy, setCopy] = useState("copy");
  return <section className="ly-section">
    <h2><QrCode size={22}/>{t("share")}</h2>
    <p>{t("shareInfo")}</p>
    <div className="ly-share">
      {image === "error" ? <p role="alert">{t("qrFailed")}</p> : image && <img src={image} alt={t("qr")}/>}
      <div>
        {ready && <>
          <PrintCard key={program.id + program.version} program={program} business={business}
            image={image} url={url}/>
          <a className="nl-btn" href={image} download="loyalty-qr.png"><Download size={17}/>{t("download")}</a>
        </>}
        <a className="nl-btn" href={url} target="_blank" rel="noreferrer"><ExternalLink size={17}/>{t("open")}</a>
        <button className="nl-btn" onClick={async () => {
          try { await navigator.clipboard.writeText(url); setCopy("copied"); }
          catch { setCopy("manual"); }
        }}><Copy size={17}/>{t(copy)}</button>
      </div>
    </div>
    {copy === "manual" && <input aria-label={t("open")} value={url} readOnly onFocus={e => e.target.select()}/>}
  </section>;
}

function Counter({ program, canBrowse, refresh }: { program: Program; canBrowse: boolean; refresh: () => void }) {
  const t = useLoyaltyTranslation();
  const [code, setCode] = useState("");
  const [mode, setMode] = useState<"code" | "scan" | "customer">("code");
  const [card, setCard] = useState<Checkout | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState("");
  function balanceText(balance: Balance) {
    return t("balance", { stamps: visibleStamps(balance, program.goal), rewards: balance.rewards, goal: program.goal });
  }
  async function submit(action: "lookup" | "stamp" | "redeem", checkoutCode = code) {
    setBusy(true);
    setError("");
    setResult("");
    try {
      const response = await apiRequest("POST", path + "/checkout", { action, code: checkoutCode, id: card?.id, version: program.version });
      if (action === "lookup") return setCard(await response.json());
      const next: Balance = await response.json();
      setResult(t(action === "stamp" ? "stamped" : "redeemed") + " " + balanceText(next));
      setCode("");
      setCard(null);
      refresh();
    } catch (err) {
      setError(message(err));
      setCard(null);
    } finally { setBusy(false); }
  }
  return <section className="ly-section">
    <h2><Stamp size={22}/>{t("checkout")}</h2>
    {mode === "customer" ? <CustomerPicker program={program} canBrowse={canBrowse} refresh={refresh} onCancel={() => setMode("code")}
      onStamped={(email, balance) => {
        setResult(t("customerStamped", { email }) + " " + balanceText(balance));
        setMode("code");
        setCode("");
        refresh();
      }}/> : mode === "scan" ? <Suspense fallback={<p>{t("loading")}</p>}>
      <CardScanner programId={program.id} onCancel={() => setMode("code")} onCode={value => {
        setMode("code");
        setCode(value);
        void submit("lookup", value);
      }}/>
    </Suspense> : !card ? <>
      <p>{t("checkoutInfo")}</p>
      <form className="ly-row" onSubmit={e => { e.preventDefault(); void submit("lookup"); }}>
        <input aria-label={t("code")} type="text" required pattern={checkoutPattern.source} placeholder="000 000" inputMode="numeric" autoComplete="off"
          value={code} disabled={busy} onChange={e => { setCode(e.target.value.replace(/\D/g,"")); setResult(""); setError(""); }}/>
        <button className="nl-btn nl-primary" disabled={busy || !checkoutPattern.test(code)}>{t("find")}</button>
      </form>
      <button className="nl-btn" disabled={busy} onClick={() => {
        setResult("");
        setError("");
        setMode("scan");
      }}><Camera size={18}/>{t("scan")}</button>
      <button className="nl-btn" disabled={busy} onClick={() => {
        setError("");
        setResult("");
        setMode("customer");
      }}><Users size={18}/>{t(canBrowse ? "chooseCustomer" : "stampByEmail")}</button>
    </> : <>
      <strong>{formatCheckoutCode(code)} · {balanceText(card)}</strong>
      <div className="nl-actions">
        <button className="nl-btn nl-primary" disabled={busy} onClick={() => submit("stamp")}><Plus size={17}/>{t("stamp")}</button>
        {card.rewards > 0 && !card.stampOnly && <button className="nl-btn" disabled={busy} onClick={() => submit("redeem")}><Gift size={17}/>{t("redeem")}</button>}
        <button disabled={busy} onClick={() => { setCard(null); setCode(""); }}>{t("cancel")}</button>
      </div>
    </>}
    {result && <strong role="status">{result}</strong>}
    {error && <p role="alert">{error}</p>}
  </section>;
}

export default function LoyaltyPage() {
  const t = useLoyaltyTranslation();
  const { user } = useAuth();
  const { hasPermission, isLoading } = usePermissions();
  const canEdit = hasPermission("loyalty.manage");
  const canCheckout = hasPermission("loyalty.checkout");
  const pending = usePendingStampCount(user?.tenantId, user?.id);
  const canBrowse = hasPermission("contacts.view");
  const [editing, setEditing] = useState(false);
  const cache = useQueryClient();
  const queryKey = [path, user?.tenantId];
  const { data, isPending, refetch, isError } = useQuery<Dashboard>({
    queryKey, enabled: canEdit || canCheckout, refetchOnWindowFocus: !editing, staleTime: 0,
    queryFn: async () => (await apiRequest("GET", path)).json(),
  });
  const program = data?.program;
  return <div className="nl-width nl-page ly">
    <div className="nl-title">
      <div><h1><Stamp/>{t("title")}</h1>
        <p className="nl-subtitle">{t("intro")}</p>
      </div>
      {program && !editing && <div className="nl-actions">
        {canEdit && <button className="nl-btn" onClick={() => setEditing(true)}><Pencil size={17}/>{t("edit")}</button>}
        {canCheckout && program.active && <Link className="nl-btn nl-primary" href="/loyalty/requests"
          aria-label={pending ? `${t("requests")}, ${t("pendingCount", { count: pending })}` : undefined}>
          <Inbox size={18}/>{t("requests")}
          {pending > 0 && <span className="ly-request-count" aria-hidden>{pending}</span>}
        </Link>}
      </div>}
    </div>
    {canCheckout && user && program?.active && !editing &&
      <StampPush key={`${user.tenantId}:${user.id}`} scope={`${user.tenantId}:${user.id}`}/>}
    {isLoading ? t("loading") : !canEdit && !canCheckout ? t("denied") : isPending ? t("loading") :
      isError || !data ? <button className="nl-btn" onClick={() => refetch()}>{t("retry")}</button> :
      canEdit && (editing || !program) ? <Designer key={user?.tenantId} data={data} onCancel={() => setEditing(false)} onSave={saved => {
        cache.setQueryData(queryKey, { ...data, program: saved });
        void cache.invalidateQueries({ queryKey: [stampAlertEndpoint] });
        setEditing(false);
        void refetch();
      }}/> : !program ? t("empty") :
      <div className="ly-layout">
        <div className="ly-stack">
          {!program.active ? <section className="ly-section"><h2>{t("paused")}</h2><p>{t("pausedInfo")}</p></section> :
            <>{canCheckout && <Counter key={`${program.id}-${program.version}-${canBrowse}`}
              program={program} canBrowse={canBrowse} refresh={refetch}/>}
              <Share business={data.business} program={program}/></>}
        </div>
        <div className="ly-stage">
          <h2>{t(program.active ? "live" : "paused")}</h2>
          <StampCard settings={program} business={data.business} stamps={0} rewards={0}/>
          <div className="ly-stats"><span><b>{data.members}</b>{t("members")}</span><span><b>{data.redeemed}</b>{t("total")}</span></div>
        </div>
      </div>}
  </div>;
}
