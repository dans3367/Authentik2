import { useEffect, useState } from "react";
import { ArrowLeft, ArrowRight, CheckCircle2, Loader2, Mail } from "lucide-react";
import { composeAddress } from "@shared/emailCompose";
import type { SenderSettings } from "@shared/mail/types";
import { senderIssue } from "@/lib/senderPreview";
import { SenderFields } from "./sender-fields";
import { SenderDns } from "./sender-dns";
import "./management-sender.css";

type SenderAction = "alias" | "setup" | "check" | "activate" | "disconnect";
type Props = {
  fromName: string;
  replyTo: string;
  onReplyToChange: (email: string) => void;
  onBack: () => void;
  onNext: (summary: string) => void;
};
type Availability = { local: string; available: boolean; message?: string };

async function senderRequest<T>(path: string, options: RequestInit = {}): Promise<T> {
  const response = await fetch("/api/email/sender" + path, { credentials: "include", ...options });
  const data = await response.json();
  if (!response.ok) throw new Error(data.message || "Couldn’t update the sender. Please try again.");
  return data;
}

function senderAddress(saved: SenderSettings) {
  const current =
    saved.mode === "domain" ? saved.setup?.address : saved.mode === "alias" ? saved.alias : null;
  return current || (saved.provider === "ses" ? "noreply@" + saved.platform : "Zendwise default");
}

function reviewLabel(saved: SenderSettings) {
  const address = senderAddress(saved);
  return saved.mode !== "domain" && saved.setup
    ? address + " · Finish domain setup in Email Sender"
    : address;
}

export function OnboardingSender({ fromName, replyTo, onReplyToChange, onBack, onNext }: Props) {
  const [replyTouched, setReplyTouched] = useState(false);
  const validReply = composeAddress.safeParse(replyTo).success;
  function checkReply() {
    if (validReply) return true;
    setReplyTouched(true);
    document.getElementById("reply-to")?.focus();
    return false;
  }
  const [settings, setSettings] = useState<SenderSettings>();
  const [loadAttempt, setLoadAttempt] = useState(0);
  const [loadFailed, setLoadFailed] = useState(false);
  const [alias, setAlias] = useState("");
  const [custom, setCustom] = useState(false);
  const [address, setAddress] = useState("");
  const [availability, setAvailability] = useState<Availability>();
  const [busy, setBusy] = useState<SenderAction>();
  const [touched, setTouched] = useState(false);
  const [error, setError] = useState("");
  const [removing, setRemoving] = useState(false);
  const value = (custom ? address : alias).trim().toLowerCase();
  const issue = senderIssue(value, custom);
  const setup = settings?.setup;
  const showDns = custom && setup?.address === value;
  const active = settings?.mode === "domain";
  const sameAlias =
    !custom && settings?.mode === "alias" && settings.alias === value + "@" + settings.platform;
  const checked = availability?.local === value ? availability : undefined;

  useEffect(() => {
    const controller = new AbortController();
    setLoadFailed(false);
    // The new account name isn't persisted until the review step.
    const base = fromName.normalize("NFKD").toLowerCase().replace(/[^a-z0-9]/g, "").slice(0, 64);
    senderRequest<SenderSettings & { suggestion: string }>("/onboarding?base=" + base, { signal: controller.signal })
      .then((data) => {
        if (controller.signal.aborted) return;
        setSettings(data);
        setAlias(data.suggestion);
        setAvailability({ local: data.suggestion, available: true });
        setAddress(data.setup?.address || "");
        setCustom(!!data.setup && data.mode !== "alias");
      })
      .catch(() => {
        if (!controller.signal.aborted) setLoadFailed(true);
      });
    return () => controller.abort();
  }, [loadAttempt, fromName]);

  useEffect(() => {
    if (!settings || custom || issue || checked || sameAlias) return;
    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      try {
        const result = await senderRequest<Omit<Availability, "local">>(
          "/availability?local=" + encodeURIComponent(value),
          { signal: controller.signal },
        );
        if (!controller.signal.aborted) setAvailability({ ...result, local: value });
      } catch {
        if (!controller.signal.aborted)
          setAvailability({
            local: value,
            available: false,
            message: "Couldn’t check availability. Edit the name to try again.",
          });
      }
    }, 300);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [value, custom, issue, checked, settings, sameAlias]);

  function clearFeedback() {
    setError("");
    setTouched(false);
    setRemoving(false);
  }

  async function submit(action: SenderAction) {
    if (busy || (action === "activate" && !checkReply())) return;
    setBusy(action);
    clearFeedback();
    try {
      const body =
        action === "alias"
          ? { action, local: value }
          : action === "setup"
            ? { action, address: value }
            : { action };
      const result = await senderRequest<SenderSettings>("", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      setSettings(result);
      if (action === "alias" || (action === "activate" && result.mode === "domain" && result.setup?.ready)) {
        onNext(reviewLabel(result));
      } else if (action === "setup") {
        setAddress(result.setup!.address);
        requestAnimationFrame(() => document.getElementById("sender-dns")?.focus());
      } else if (action === "disconnect") {
        setAddress("");
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Couldn’t save your sender.");
      if (action === "alias") setAvailability(undefined);
    } finally {
      setBusy(undefined);
    }
  }

  const canProceed = !!settings && !busy && !issue && (custom ? !showDns : sameAlias || checked?.available);
  const hint =
    !custom && !issue ? (
      sameAlias ? (
        "This is your current address."
      ) : !checked ? (
        "Checking availability…"
      ) : checked.available ? (
        <span className="ob-available">
          <CheckCircle2 size={15} /> Available
        </span>
      ) : undefined
    ) : undefined;
  return (
    <div className="ob-sender">
      {!settings &&
        (loadFailed ? (
          <div role="alert" className="ob-note">
            <p>We couldn’t load available addresses. Please try again.</p>
            <button type="button" className="nl-btn" onClick={() => setLoadAttempt(loadAttempt + 1)}>
              Retry
            </button>
          </div>
        ) : (
          <p role="status">Finding an available address…</p>
        ))}
      {settings && (
        <div className="sender-page">
          <form
            id="onboarding-sender"
            className="sender-editor"
            noValidate
            onSubmit={(event) => {
              event.preventDefault();
              setTouched(true);
              if (!canProceed || !checkReply()) return;
              if (sameAlias) onNext(reviewLabel(settings));
              else void submit(custom ? "setup" : "alias");
            }}
          >
            <div className="sender-field">
              <label htmlFor="reply-to">Reply-to email</label>
              <div className="sender-input" data-invalid={replyTouched && !validReply}>
                <input id="reply-to" type="email" required autoComplete="email" maxLength={254}
                  value={replyTo} disabled={!!busy} onChange={event => onReplyToChange(event.target.value)}
                  onBlur={() => setReplyTouched(true)} aria-invalid={replyTouched && !validReply}
                  aria-describedby="reply-hint" placeholder="you@example.com" />
              </div>
              {replyTouched && !validReply
                ? <p id="reply-hint" role="alert">Enter a valid email address for replies.</p>
                : <p id="reply-hint">Use an inbox you check. Customers’ replies will go here.</p>}
            </div>
            <SenderFields
              custom={custom}
              platform={settings.platform}
              value={custom ? address : alias}
              busy={busy}
              error={(touched && issue) || (!custom && checked?.message) || ""}
              hint={hint}
              onMode={(own) => {
                clearFeedback();
                setCustom(own);
              }}
              onChange={(input) => {
                clearFeedback();
                if (custom) setAddress(input);
                else {
                  setAlias(input);
                  setAvailability(undefined);
                }
              }}
              onBlur={() => setTouched(true)}
            />
            {!custom && !issue && (sameAlias || checked?.available) && (
              <div className="ob-note">
                <Mail size={18} />
                <div>
                  <small>From</small>
                  <br />
                  <strong>
                    {fromName} &lt;{value}@{settings.platform}&gt;
                  </strong>
                </div>
              </div>
            )}
          </form>
          {showDns && setup && <SenderDns setup={setup} active={active} busy={busy} onAction={submit} />}
          {custom &&
            setup &&
            !active &&
            (removing ? (
              <div className="sender-reset">
                Remove the DNS setup for {setup.domain}?
                <button type="button" className="nl-btn" onClick={() => setRemoving(false)}>
                  Cancel
                </button>
                <button type="button" className="nl-btn" onClick={() => submit("disconnect")}>
                  Remove setup
                </button>
              </div>
            ) : (
              <button
                type="button"
                disabled={!!busy}
                className="ob-text-action"
                onClick={() => setRemoving(true)}
              >
                Set up a different domain
              </button>
            ))}
          {error && <p role="alert">{error}</p>}
          <p>
            {settings.mode === "default" && <>The default sender is {senderAddress(settings)}. </>}
            {setup && !active
              ? "You can finish DNS verification later in Management → Email Sender. Your current sender stays in use."
              : "You can change this later in Management → Email Sender. This doesn’t create an inbox."}
          </p>
        </div>
      )}
      <div className="ob-actions">
        <button type="button" className="nl-btn" disabled={!!busy} onClick={onBack} data-testid="button-back">
          <ArrowLeft size={16} /> Back
        </button>
        {settings && !sameAlias && (
          <button
            type="button"
            className="ob-text-action"
            disabled={!!busy}
            onClick={() => checkReply() && onNext(reviewLabel(settings))}
          >
            {showDns ? (active ? "Continue" : "Finish later") : settings.mode === "default" ? "Use default address" : "Keep current address"}
          </button>
        )}
        {settings && !showDns && (
          <button type="submit" form="onboarding-sender" className="nl-btn nl-primary" disabled={!canProceed}>
            {busy ? <Loader2 className="animate-spin" size={16} /> : null}
            {custom ? "Set up domain" : sameAlias ? "Continue" : "Use this address"} <ArrowRight size={16} />
          </button>
        )}
      </div>
    </div>
  );
}
