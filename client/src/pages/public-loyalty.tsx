import { useEffect, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { ArrowLeft, ArrowRight, WifiOff, CheckCircle2, Clock3, QrCode, Gift, LogOut, Mail, RefreshCw, Stamp } from "lucide-react";
import { useRoute } from "wouter";
import { checkoutPayload, useQrImage } from "@/components/loyalty/cardQr";
import { useWallet } from "@/components/loyalty/useWallet";
import { LoyaltyTerms } from "@/components/loyalty/LoyaltyTerms";
import { HomeScreenGuide } from "@/components/loyalty/HomeScreenGuide";
import { StampCard } from "@/components/loyalty/StampCard";
import { buildApiUrl } from "@/lib/apiConfig";
import { LoyaltyHead } from "@shared/loyaltyHead";
import { formatCheckoutCode, loyaltyTermsVersion, type RequestStatus } from "@shared/loyalty";
import { signupPassword } from "@shared/registration";
import "./loyalty.css";

export default function PublicLoyaltyPage() {
  const [, params] = useRoute("/rewards/:id");
  const { t, i18n } = useTranslation(undefined, { keyPrefix: "loyalty" });
  const id = params?.id ?? "";
  // The laptop tunnel serves a static shell without the server-rendered card metadata.
  const [staticShell] = useState(() => !document.querySelector('link[rel="manifest"]'));
  const url = buildApiUrl("/api/public/loyalty/" + encodeURIComponent(id));
  const [mode, setMode] = useState<"email" | "password" | "verify">("email");
  const [email, setEmail] = useState("");
  const [visitToken, setVisitToken] = useState("");
  const [visit, setVisit] = useState<RequestStatus | null>(null);
  const [secret, setSecret] = useState("");
  const [passwordOpen, setPasswordOpen] = useState(false);
  const [otp, setOtp] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const cache = useQueryClient();
  const queryKey = ["wallet", id];
  const [showing, setShowing] = useState("");
  const { data: wallet, saved, offline, offlinePass, code, seconds, isPending, isError, refetch } = useWallet(id, url, showing);
  const data = wallet ?? saved;
  const member = wallet?.member;
  useEffect(() => {
    if (showing && !code) setShowing("");
  }, [showing, code]);

  // Poll just this visit. The public wallet remains anonymous until login.
  useEffect(() => {
    if (offline || visit !== "pending" || !visitToken || member) return;
    const controller = new AbortController();
    let timer: number;
    async function status() {
      try {
        const response = await fetch(url + "/visit", {
          method: "POST", credentials: "include", signal: controller.signal,
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action: "status", email, visitToken }),
        });
        if (response.status === 409 || response.status === 404) return setVisit("expired");
        if (response.ok) {
          const result = await response.json();
          if (!controller.signal.aborted && result.status !== "pending") return setVisit(result.status);
        }
      } catch { /* A short outage must not submit another visit. */ }
      if (!controller.signal.aborted) timer = window.setTimeout(status, 4000);
    }
    timer = window.setTimeout(status, 2500);
    return () => { window.clearTimeout(timer); controller.abort(); };
  }, [url, email, visitToken, visit, member, offline]);

  function switchTo(next: typeof mode) {
    setMode(next);
    if (next !== "verify") {
      setVisit(null);
      setVisitToken("");
    }
    setSecret("");
    setPasswordOpen(false);
    setOtp("");
    setError("");
  }

  async function send(action: "visit" | "email" | "login" | "checkout" | "requests" | "cancel" | "logout") {
    if (offline) return;
    setError("");
    if (action === "login" && mode === "verify" && secret && !signupPassword.safeParse(secret).success) {
      return setError(t("passwordHint"));
    }
    setBusy(true);
    try {
      const body = action === "cancel" ? { requestId: member?.request?.id } :
        action === "visit" ? { email, visitToken, action: "request" } :
        action === "email" ? { email, language: i18n.resolvedLanguage === "es" ? "es" : "en", termsVersion: loyaltyTermsVersion } :
        action !== "login" ? {} : mode === "password" ? { email, password: secret } :
        { email, code: otp, newPassword: secret || undefined };
      const response = await fetch(url + "/" + action, {
        method: "POST", credentials: "include", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body),
      });
      if (!response.ok) {
        if (response.status === 409 && action === "visit") return setError(t("visitConflict"));
        if (response.status === 409) { await refetch(); return; }
        if (response.status === 401 || response.status === 404) await refetch();
        if (response.status === 429) return setError(t("wait"));
        return setError(response.status === 400 && action === "login"
          ? t(mode === "password" ? "badPassword" : "badCode") : t("failed"));
      }
      if (action === "email") {
        setVisitToken((await response.json()).visitToken);
        setEmail(email.trim().toLowerCase());
        return switchTo("verify");
      }
      if (action === "visit") {
        setSecret("");
        setOtp("");
        return setVisit((await response.json()).status);
      }
      if (action === "logout" || action === "login") {
        switchTo("email");
        setEmail("");
        if (action === "logout") cache.setQueryData(queryKey, { ...data, member: null });
      }
      const updated = await refetch();
      if (action === "checkout") setShowing(updated.data?.member?.code ?? "");
      if (updated.isError || (action === "login" && !updated.data?.member)) setError(t("failed"));
    } catch {
      if (action === "checkout" && offlinePass) {
        setShowing(offlinePass.code);
        if (navigator.onLine) void refetch();
      } else if (navigator.onLine) setError(t("failed"));
    }
    finally { setBusy(false); }
  }

  const checkoutQr = useQrImage(code ? checkoutPayload(id, code) : "", 512);
  function showCheckout() {
    setError("");
    if (offline) setShowing(offlinePass?.code ?? "");
    else if (member?.code && seconds) setShowing(member.code);
    else void send("checkout");
  }
  return <main className="ly-wallet">
    <div>
      {isPending && !offline ? <p>{t("loading")}</p> : !data ? <section className="ly-section">
        <h1>{t(offline ? "offlineUnavailable" : isError ? "failed" : "unavailable")}</h1>
        <button className="ly-submit" onClick={() => refetch()}>{t("retry")}</button>
      </section> : <>
        {staticShell && <LoyaltyHead program={data.program} business={data.business}/>}
        <header className="ly-wallet-head">
          <h1><Stamp size={20}/>{t("card")}</h1>
          <HomeScreenGuide business={data.business} program={data.program}/>
        </header>
        <div aria-live="polite">
          <StampCard preview={!member} settings={data.program} business={data.business}
            stamps={member?.stamps ?? 0} rewards={member?.rewards ?? 0} stampDetails={member?.stampDetails}/>
        </div>
        {member || saved ? <section className="ly-section">
          {offline && <div className="ly-offline" role="status"><WifiOff size={18}/>{t(
            member?.request?.status === "pending" ? "offlinePending" : offlinePass ? "offline" : "offlineUnavailable"
          )}</div>}
          {!!member?.rewards && <h2><Gift size={21}/>{t("ready", { count: member.rewards })}</h2>}
          {member?.request?.status === "pending" ? <>
            <h2 role="status"><Clock3 size={21}/>{t("waiting")}</h2>
            <p>{t("waitingInfo", { business: data.business })}</p>
            <button className="ly-submit ly-secondary" disabled={busy || offline} onClick={() => send("cancel")}>{t("cancelRequest")}</button>
          </> : code ? <>
            <button type="button" className="ly-code-back" onClick={() => setShowing("")}><ArrowLeft size={18}/>{t("checkoutBack")}</button>
            <p>{t(checkoutQr === "error" ? "manualOnly" : "showInfo", { count: code.length })}</p>
            {checkoutQr && checkoutQr !== "error" &&
              <img className="ly-checkout-qr" src={checkoutQr} alt={t("checkoutQr")}
                onLoad={event => event.currentTarget.closest("section")?.scrollIntoView({ block: "nearest" })}/>}
            <strong className="ly-code">{formatCheckoutCode(code)}</strong>
            <p>{code === offlinePass?.code
              ? t("stampOnly", { time: new Date(offlinePass.expiresAt).toLocaleString(i18n.language, { dateStyle: "short", timeStyle: "short" }) })
              : t("expires", { count: Math.ceil(seconds / 60) })}</p>
          </> : <>
            {!offline && (member?.request?.status === "approved" ? <h2 role="status"><CheckCircle2 size={21}/>{t("stamped")}</h2>
              : <p role="status">{t(member?.request?.status === "declined" ? "notApproved" :
                member?.request?.status === "expired" ? "requestExpired" : "collect")}</p>)}
            <button className="ly-submit" disabled={busy || offline} onClick={() => send("requests")}><Stamp size={18}/>{t("request")}</button>
            <button className={"ly-submit" + (offline ? "" : " ly-secondary")} disabled={busy || (offline && !offlinePass)} onClick={showCheckout}><QrCode size={18}/>{t("show")}</button>
          </>}
          {member && <div className="ly-row">
            <span>{member.email}</span>
            <button aria-label={t("refresh")} disabled={offline} onClick={() => refetch()}><RefreshCw size={17}/></button>
            <button disabled={busy || offline} onClick={() => send("logout")}><LogOut size={16}/>{t("logout")}</button>
          </div>}
        </section> : offline ? <section className="ly-section"><p role="status">{t("offlineUnavailable")}</p></section> : <form className="ly-section" onSubmit={e => {
          e.preventDefault();
          void send(mode === "email" ? "email" : "login");
        }}>
          {visit ? <div className="ly-guest" role="status">
            <h2>{visit === "approved" ? <CheckCircle2 size={21}/> : <Clock3 size={21}/>}
              {t(visit === "approved" ? "stamped" : visit === "pending" ? "waiting" : visit === "declined" ? "declined" : "expiredTitle")}
            </h2>
            <p>{t(visit === "approved" ? "guestApproved" : visit === "pending" ? "guestPending" :
              visit === "declined" ? "notApproved" : "requestExpired", { email, business: data.business })}</p>
          </div> : <h2>{t(mode === "verify" ? "checkEmail" : mode === "email" ? "join" : "signIn")}</h2>}
          {mode === "verify" ? <>
            {!visit && <>
              <p>{t("laterInfo", { email })}</p>
              <button type="button" className="ly-submit" disabled={busy} onClick={() => send("visit")}>
                <Stamp size={18}/>{t("later")}
              </button>
            </>}
            <p className="ly-verify-info">{t("sent", { email })}</p>
            <label>{t("emailCode")}
              <input key="otp" required inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" maxLength={6}
                value={otp} onChange={e => setOtp(e.target.value)}/>
            </label>
            <p className="ly-consent">{t("marketingConfirm", { business: data.business })}</p>
            <details onToggle={e => {
              setPasswordOpen(e.currentTarget.open);
              if (!e.currentTarget.open) setSecret("");
            }}>
              <summary>{t("optional")}</summary>
              {passwordOpen && <label>{t("newPassword")}<input type="password" autoComplete="new-password" maxLength={128}
                value={secret} onChange={e => setSecret(e.target.value)}/></label>}
              <p>{t("passwordHint")}</p>
            </details>
          </> : <>
            {mode === "email" && <p>{t("emailInfo")}</p>}
            <label>{t("email")}<input type="email" inputMode="email" required autoComplete="email" maxLength={254}
              disabled={busy} value={email} placeholder="you@example.com" onChange={e => setEmail(e.target.value)}/></label>
            {mode === "email" &&
              <p className="ly-consent">{t("bySending")} <LoyaltyTerms business={data.business} program={data.program}/>.</p>
            }
            {mode === "password" && <label>{t("password")}
              <input required type="password" autoComplete="current-password" maxLength={128} value={secret} onChange={e => setSecret(e.target.value)}/>
            </label>}
          </>}
          <button className={"ly-submit" + (mode === "verify" && !visit ? " ly-secondary" : "")} disabled={busy}>
            {mode === "email" ? <Mail size={18}/> : <ArrowRight size={18}/>}
            {t(busy ? "loading" : mode === "email" ? "send" : "open")}
          </button>
          <button className="ly-link" type="button" disabled={busy} onClick={() => switchTo(mode === "email" ? "password" : "email")}>
            {t(mode === "email" ? "usePassword" : mode === "verify" ? "back" : "useEmail")}
          </button>
        </form>}
        {mode !== "email" || member ? <div className="ly-consent ly-terms-link"><LoyaltyTerms business={data.business} program={data.program}/></div> : null}
        {!offline && (error || isError) && <p role="alert">{error || t("failed")}</p>}
      </>}
    </div>
  </main>;
}
