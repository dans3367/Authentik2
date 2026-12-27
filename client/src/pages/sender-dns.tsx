import { useEffect, useRef, useState } from "react";
import { Check, CircleAlert, Copy, Globe2, ShieldCheck } from "lucide-react";
import type { DnsRecord, DomainSetup } from "@shared/mail/types";

function CopyValue({ label, value }: { label: string; value: string }) {
  const [status, setStatus] = useState("");
  const timer = useRef<number | undefined>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  async function copy() {
    try {
      await navigator.clipboard.writeText(value);
      setStatus("Copied");
    } catch {
      setStatus("Select text to copy");
    }
    clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setStatus(""), 2000);
  }
  return (
    <div className="sender-value">
      <code>{value}</code>
      <button type="button" aria-label={"Copy " + label} title={"Copy " + label} onClick={copy}>
        {status === "Copied" ? <Check size={16} /> : <Copy size={16} />}
        {status && <span role="status">{status}</span>}
      </button>
    </div>
  );
}

function RecordRow({ record }: { record: DnsRecord }) {
  const { purpose, name, type, value, status, priority } = record;
  return (
    <div className="sender-record">
      <div>
        <strong>{purpose}</strong>
        <small>
          {type}
          {priority != null && " · Priority " + priority}
        </small>
      </div>
      <div>
        <small>Host</small>
        <CopyValue value={name} label={"host " + name} />
      </div>
      <div>
        <small>Value</small>
        <CopyValue value={value} label={"value for " + name} />
      </div>
      <b className="sender-status" data-state={status}>
        {status === "matched" ? (
          <>
            <Check size={14} /> Matched
          </>
        ) : status === "different" ? (
          "Mismatch"
        ) : status === "missing" ? (
          "Missing"
        ) : status === "unavailable" ? (
          "Unavailable"
        ) : (
          "Not checked"
        )}
      </b>
    </div>
  );
}

type Props = {
  setup: DomainSetup;
  active: boolean;
  busy?: string;
  onAction: (action: "check" | "activate") => void;
};

export function SenderDns({ setup, active, busy, onAction }: Props) {
  const { records, ready, checkedAt, incoming, domain } = setup;
  const matched = records.filter((record) => record.status === "matched").length;
  const Icon = ready ? ShieldCheck : checkedAt ? CircleAlert : Globe2;
  return (
    <section className="sender-dns" aria-labelledby="sender-dns">
      <header>
        <div>
          <h3 id="sender-dns" tabIndex={-1}>
            DNS setup for {domain}
          </h3>
          <p>Keep these records published for as long as you use this sender.</p>
        </div>
        <button
          type="button"
          className="nl-btn nl-primary"
          disabled={!!busy}
          onClick={() => onAction("check")}
        >
          {busy === "check" ? "Checking…" : "Check DNS and MX"}
        </button>
      </header>
      <ol className="sender-steps">
        <li>
          <strong>Open your DNS settings</strong>
          <p>Sign in to your DNS host and find the records for {domain}. Leave TTL on Auto.</p>
        </li>
        <li>
          <strong>Confirm ownership</strong>
          <p>
            Add the ownership TXT record, then check DNS to reveal your sending records. If your host appends
            the domain, enter only the prefix.
          </p>
        </li>
        <li>
          <strong>Authenticate sending</strong>
          <p>
            Add DKIM, SPF and the return-path MX record. Enter priority separately and turn off proxying for
            CNAMEs.
          </p>
        </li>
      </ol>
      {records.map((record) => (
        <RecordRow key={record.type + record.name} record={record} />
      ))}
      <div
        className="sender-check"
        data-state={ready ? "matched" : checkedAt ? "pending" : "unchecked"}
        role="status"
      >
        <Icon size={21} />
        <div>
          <strong>
            {ready
              ? "Domain verified"
              : !checkedAt
                ? "Waiting for your ownership record"
                : matched + " of " + records.length + " records match"}
          </strong>
          <p>
            {ready
              ? active
                ? "This domain is in use."
                : "Ready to use for customer email."
              : records[0].status !== "matched"
                ? "Publish the ownership record and check again. DNS changes can take time to appear."
                : matched === records.length
                  ? "Waiting for verification. Check again later."
                  : "Check the highlighted hosts, values and MX priority. Use only one SPF policy and one MX record on the return path."}
          </p>
          {checkedAt && (
            <small>
              Last checked {new Date(checkedAt).toLocaleString()}{" "}
              {setup.providerStatus && " · " + setup.providerStatus}
            </small>
          )}
        </div>
      </div>
      <div className="sender-footer">
        <div>
          <strong>Incoming mail · {domain}</strong>
          <p>Keep your existing inbox MX records. Only the return-path subdomain handles bounces.</p>
          {incoming && (
            <small>
              {incoming.unavailable
                ? "Inbox MX lookup unavailable."
                : incoming.exchanges.length
                  ? "Inbox MX · " + incoming.exchanges.join(", ")
                  : "No inbox MX found. Check your mail host if you expect replies here."}
            </small>
          )}
          {!!incoming?.unresolved.length && (
            <p role="alert">Unresolved mail servers · {incoming.unresolved.join(", ")}</p>
          )}
        </div>
        {!active && (
          <button
            type="button"
            className="nl-btn nl-primary"
            disabled={!ready || !!busy}
            onClick={() => onAction("activate")}
          >
            {busy === "activate" ? "Verifying…" : "Use verified domain"}
          </button>
        )}
      </div>
    </section>
  );
}
