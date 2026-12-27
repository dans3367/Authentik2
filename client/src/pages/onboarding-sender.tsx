import { useEffect, useState } from "react";
import { ArrowLeft, ArrowRight, CheckCircle2, Loader2, Mail } from "lucide-react";
import type { SenderSettings } from "@shared/mail/types";
import { senderIssue } from "@/lib/senderPreview";
import { SenderFields } from "./sender-fields";
import { SenderDns } from "./sender-dns";
import "./management-sender.css";

type SenderAction = "alias" | "setup" | "check" | "activate" | "disconnect";
type Props = { onBack: () => void; onNext: (summary: string) => void };
type Availability = { local: string; available: boolean; message?: string };

async function senderRequest<T>(path: string, options: RequestInit = {}): Promise<T> {
  const response = await fetch("/api/email/sender" + path, { credentials: "include", ...options });
  const data = await response.json();
  if (!response.ok) throw new Error(data.message || "Couldn’t update the sender. Please try again.");
  return data;
}

function reviewLabel(saved?: SenderSettings) {
  if (!saved) return "Keep current sender";
  const current =
    saved.mode === "domain" ? saved.setup?.address : saved.mode === "alias" ? saved.alias : null;
  const address = current || (saved.provider === "ses" ? "noreply@" + saved.platform : "Zendwise default");
  return saved.mode !== "domain" && saved.setup
    ? address + " · Finish domain setup in Email Sender"
    : address;
}

export function OnboardingSender({ onBack, onNext }: Props) {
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
    senderRequest<SenderSettings & { suggestion: string }>("/onboarding", { signal: controller.signal })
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
  }, [loadAttempt]);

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
    if (busy) return;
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
            <p>We couldn’t load email settings. You can try again or skip this step.</p>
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
              if (!canProceed) return;
              if (sameAlias) onNext(reviewLabel(settings));
              else void submit(custom ? "setup" : "alias");
            }}
          >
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
                  <small>Customers will see</small>
                  <br />
                  <strong>
                    {value}@{settings.platform}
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
        {!sameAlias && (
          <button
            type="button"
            className="ob-text-action"
            disabled={!!busy}
            onClick={() => onNext(reviewLabel(settings))}
          >
            {showDns ? (active ? "Continue" : "Finish later") : "Skip for now"}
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
