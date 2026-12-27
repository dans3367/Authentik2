import { useState, useEffect } from "react";
import { ArrowRight, Check, ChevronDown, Mail, RotateCcw, Star } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { useCompanyProfile } from "@/hooks/useCompanyProfile";
import { apiRequest } from "@/lib/queryClient";
import type { SenderSettings } from "@shared/mail/types";
import { senderIssue } from "@/lib/senderPreview";
import { SenderFields } from "./sender-fields";
import { SenderDns } from "./sender-dns";
import "./management-sender.css";

function InboxPreview({ name, address }: { name: string; address: string }) {
  const initials = name
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0])
    .join("")
    .toUpperCase();
  return (
    <aside className="sender-inbox" aria-label="Inbox preview">
      <header>
        <Mail size={18} /> Inbox preview
      </header>
      <img src="/images/sender-letter.svg" width="224" height="126" alt="" />
      <div className="sender-message">
        <div className="sender-message-head">
          <span aria-hidden>{initials}</span>
          <div>
            <strong>{name}</strong>
            <p data-testid="preview-from">{address}</p>
          </div>
          <Star aria-hidden size={17} />
        </div>
        <strong>A little thank you from us</strong>
        <p>Thanks for being part of our community! We have something special for you.</p>
      </div>
      <p>
        Customers see your business name and From address. Replies go to the Reply-To address when one is set.
      </p>
    </aside>
  );
}

export default function ManagementSender() {
  const { user } = useAuth();
  const { data: company } = useCompanyProfile();
  if (!user?.tenantId || !user.id) return null;
  return <SenderLoader key={user.tenantId} name={company?.name?.trim() || "Your business"} />;
}

const endpoint = "/api/email/sender";

function SenderLoader({ name }: { name: string }) {
  const [initial, setInitial] = useState<SenderSettings>();
  const [retry, setRetry] = useState(0);
  const [error, setError] = useState(false);
  useEffect(() => {
    const controller = new AbortController();
    setError(false);
    apiRequest("GET", endpoint, undefined, { signal: controller.signal })
      .then((res) => res.json())
      .then((data) => {
        if (!controller.signal.aborted) setInitial(data);
      })
      .catch(() => {
        if (!controller.signal.aborted) setError(true);
      });
    return () => controller.abort();
  }, [retry]);
  if (error)
    return (
      <div role="alert">
        Couldn’t load sender settings.{" "}
        <button className="nl-btn" onClick={() => setRetry(retry + 1)}>
          Retry
        </button>
      </div>
    );
  if (!initial) return <p role="status">Loading sender settings…</p>;
  return <SenderEditor initial={initial} name={name} />;
}

type Action = "alias" | "setup" | "check" | "activate" | "disconnect" | "default";

function SenderEditor({ initial, name }: { initial: SenderSettings; name: string }) {
  const [saved, setSaved] = useState(initial);
  const [custom, setCustom] = useState(!!initial.setup);
  const [alias, setAlias] = useState(initial.alias?.split("@")[0] ?? "");
  const [address, setAddress] = useState(initial.setup?.address ?? "");
  const [busy, setBusy] = useState<Action>();
  const [touched, setTouched] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [confirm, setConfirm] = useState<"default" | "disconnect">();
  const value = (custom ? address : alias).trim().toLowerCase();
  const issue = senderIssue(value, custom);
  const current =
    saved.mode === "domain" ? saved.setup?.address : saved.mode === "alias" ? saved.alias : null;
  const fallback = saved.provider === "ses" ? "noreply@" + saved.platform : "Zendwise default";
  const preview = issue ? current || fallback : custom ? value : value + "@" + saved.platform;
  const showDns = custom && saved.setup && value === saved.setup.address;
  const unchanged = !custom && saved.mode === "alias" && preview === current;
  function clearFeedback() {
    setNotice("");
    setError("");
    setConfirm(undefined);
    setTouched(false);
  }

  function focusDns() {
    requestAnimationFrame(() => {
      const heading = document.getElementById("sender-dns");
      heading?.focus();
      heading?.scrollIntoView({ block: "start" });
    });
  }
  async function submit(action: Action) {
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
      const result: SenderSettings = await (await apiRequest("POST", endpoint, body)).json();
      setSaved(result);
      if (action === "alias") setAlias(result.alias!.split("@")[0]);
      if (action === "setup") {
        setAddress(result.setup!.address);
        focusDns();
      }
      if (action === "disconnect") setAddress("");
      if (action === "default" || action === "disconnect") setCustom(false);
      setNotice(
        action === "setup"
          ? "Add the ownership record below to continue."
          : action === "check" || (action === "activate" && !result.setup?.ready)
            ? "DNS results updated."
            : action === "disconnect"
              ? "Domain disconnected."
              : "Sender updated for all shops.",
      );
    } catch (err) {
      setError(err instanceof Error ? err.message.replace(/^\d+: /, "") : "Couldn’t save sender settings.");
    } finally {
      setBusy(undefined);
    }
  }
  return (
    <div className="sender-page">
      <header className="sender-heading">
        <div>
          <h2>Outgoing email</h2>
          <p>Choose the address customers see when your business sends email.</p>
        </div>
      </header>
      {saved.paused && <p role="alert">Customer email is paused. Contact support for a sending review.</p>}
      {saved.mode === "domain" && !saved.setup?.ready && (
        <p role="alert">
          Sending is paused until your domain passes verification. Check DNS or switch to a Zendwise address.
        </p>
      )}
      <div className="sender-grid">
        <form
          className="sender-editor"
          id="sender-editor"
          noValidate
          onSubmit={(event) => {
            event.preventDefault();
            setTouched(true);
            if (issue || busy || unchanged) return;
            if (showDns) focusDns();
            else void submit(custom ? "setup" : "alias");
          }}
        >
          <SenderFields
            custom={custom}
            platform={saved.platform}
            value={custom ? address : alias}
            busy={busy}
            error={touched ? issue : ""}
            onMode={(own) => {
              clearFeedback();
              setCustom(own);
            }}
            onChange={(input) => {
              clearFeedback();
              if (custom) setAddress(input);
              else setAlias(input);
            }}
            onBlur={() => setTouched(true)}
          />
          <div className="sender-footer">
            <div>
              <small>Current sender</small>
              <strong>{current || fallback}</strong>
            </div>
            <button type="submit" className="nl-btn nl-primary" disabled={!!busy || !!issue || unchanged}>
              {busy === "setup" || busy === "alias" ? (
                "Saving…"
              ) : custom ? (
                <>
                  {showDns ? "View DNS setup" : "Set up domain"} <ArrowRight size={16} />
                </>
              ) : unchanged ? (
                <>
                  <Check size={16} /> Saved
                </>
              ) : (
                "Use this address"
              )}
            </button>
          </div>
        </form>
        <InboxPreview name={name} address={preview} />
      </div>
      {showDns && saved.setup && (
        <SenderDns setup={saved.setup} active={saved.mode === "domain"} busy={busy} onAction={submit} />
      )}
      <div className="sender-bottom">
        {error ? (
          <p role="alert">{error}</p>
        ) : (
          <p role="status">{notice || "One sender applies to all shops. This doesn’t create an inbox."}</p>
        )}
        {confirm ? (
          <div className="sender-reset">
            {confirm === "disconnect"
              ? "Disconnect " + saved.setup?.domain + " and remove its authorization?"
              : "Switch to the default sender?"}
            <button className="nl-btn" onClick={() => setConfirm(undefined)}>
              Cancel
            </button>
            <button className="nl-btn nl-primary" disabled={!!busy} onClick={() => submit(confirm)}>
              Confirm
            </button>
          </div>
        ) : (
          <>
            {saved.setup && custom && (
              <button disabled={!!busy} onClick={() => setConfirm("disconnect")}>
                Disconnect {saved.setup.domain}
              </button>
            )}
            {saved.mode !== "default" && (
              <button disabled={!!busy} onClick={() => setConfirm("default")}>
                <RotateCcw size={15} /> Use default
              </button>
            )}
          </>
        )}
      </div>
      <details className="sender-about">
        <summary>
          Which emails use this address? <ChevronDown size={17} />
        </summary>
        <p>
          This sender applies to customer messages across all shops, including newsletters, reminders, cards
          and promotions. Account and sign-in emails will keep their usual address.
        </p>
      </details>
    </div>
  );
}
