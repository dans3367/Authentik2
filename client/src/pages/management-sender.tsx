import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { AtSign, Check, Copy, Globe2, RefreshCw, ShieldCheck } from "lucide-react";
import type { DnsRecord, SenderSettings } from "@shared/mail/types";
import { apiRequest } from "@/lib/queryClient";
import { useAuth } from "@/hooks/useAuth";
import "./management-sender.css";

const endpoint = "/api/email/sender";
const labels = { matched: "Matched", missing: "Missing", different: "Mismatch", unavailable: "Lookup failed" };

function CopyValue({ label, value }: { label: string; value: string }) {
  const [status, setStatus] = useState("");
  async function copy() {
    try {
      await navigator.clipboard.writeText(value);
      setStatus("Copied");
    } catch {
      setStatus("Select the text to copy");
    }
    setTimeout(() => setStatus(""), 2000);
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
        <CopyValue value={name} label={purpose + " host"} />
      </div>
      <div>
        <small>Value</small>
        <CopyValue value={value} label={purpose + " value"} />
      </div>
      <b className="sender-status" data-state={status}>
        {status ? labels[status] : "Not checked"}
      </b>
    </div>
  );
}

export default function ManagementSender() {
  const { user } = useAuth();
  const client = useQueryClient();
  const queryKey = [endpoint, user?.tenantId];
  const { data, isError, refetch } = useQuery<SenderSettings>({
    queryKey,
    queryFn: async () => (await apiRequest("GET", endpoint)).json(),
    staleTime: 0,
  });
  const [local, setLocal] = useState<string>();
  const [address, setAddress] = useState<string>();
  const [notice, setNotice] = useState("");
  const mutation = useMutation({
    mutationFn: async (body: { action: string; local?: string; address?: string }): Promise<SenderSettings> =>
      (await apiRequest("POST", endpoint, body)).json(),
    onMutate: async () => {
      setNotice("");
      await client.cancelQueries({ queryKey });
    },
    onSuccess: (state, { action }) => {
      client.setQueryData(queryKey, state);
      client.invalidateQueries({ queryKey: ["email-compose"] });
      if (action === "alias") setLocal(undefined);
      if (action === "setup" || action === "disconnect") setAddress(undefined);
      setNotice(
        action === "check" || action === "activate"
          ? state.setup?.ready
            ? state.mode === "domain"
              ? "Your domain is active."
              : "Verified. You can now use this address."
            : "Verification is incomplete. Review the records below."
          : action === "setup"
            ? "Address saved. Follow the DNS steps below."
            : "Sender settings saved.",
      );
    },
  });
  if (isError)
    return (
      <button className="nl-btn" onClick={() => refetch()}>
        Retry loading sender settings
      </button>
    );
  if (!data) return <p role="status">Loading sender settings…</p>;
  const { mode, alias, setup, platform } = data;
  const provider = data.provider === "ses" ? "Amazon SES" : "Resend";
  const current = mode === "alias" ? alias : mode === "domain" ? setup?.address : "Default Zendwise addresses";
  const paused = mode === "domain" && !setup?.ready;
  const busy = mutation.isPending;
  const { mutate } = mutation;
  const aliasName = local ?? alias?.split("@")[0] ?? "";
  const domainAddress = address ?? setup?.address ?? "";
  const ownership = setup?.records[0].status === "matched";
  return (
    <div className="sender-page">
      <div className="sender-top">
        <div>
          <small>
            {paused ? "Sending paused" : "Current sender"} · {provider}
          </small>
          <h2>{current}</h2>
          <p>Applies to customer email across all shops. Account and sign-in emails keep their usual address.</p>
        </div>
        {mode !== "default" && (
          <button className="nl-btn" disabled={busy} onClick={() => mutate({ action: "default" })}>
            Use defaults
          </button>
        )}
      </div>
      <div className="sender-options">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            mutate({ action: "alias", local: aliasName });
          }}
        >
          <h3>
            <AtSign size={20} /> Use a Zendwise address
          </h3>
          <p>Pick a unique name. You can send right away without changing DNS.</p>
          <label htmlFor="sender-local">Address name</label>
          <div className="sender-input">
            <input
              id="sender-local"
              required
              maxLength={64}
              value={aliasName}
              placeholder="bakeryshop.store1"
              onChange={(e) => setLocal(e.target.value)}
              disabled={busy}
              autoCapitalize="none"
            />
            <span>@{platform}</span>
          </div>
          <button
            className="nl-btn nl-primary"
            disabled={busy || (mode === "alias" && alias === aliasName + "@" + platform)}
          >
            {mode === "alias" && alias === aliasName + "@" + platform ? "In use" : "Use this address"}
          </button>
        </form>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            mutate({ action: "setup", address: domainAddress });
          }}
        >
          <h3>
            <Globe2 size={20} /> Send from your domain
          </h3>
          <p>Use your business address. You’ll need access to the DNS settings for your domain.</p>
          <label htmlFor="sender-domain">Business email address</label>
          <div className="sender-input">
            <input
              required
              type="email"
              id="sender-domain"
              maxLength={254}
              placeholder="news@bakery.com"
              value={domainAddress}
              onChange={(e) => setAddress(e.target.value)}
              disabled={busy}
            />
          </div>
          <button className="nl-btn nl-primary" disabled={busy || domainAddress === setup?.address}>
            {setup ? "Save address" : "Set up domain"}
          </button>
        </form>
      </div>
      <p>
        These addresses are for outgoing mail. Use a working inbox for replies. Creating a sender doesn’t create a
        mailbox.
      </p>
      {mutation.error && (
        <p className="sender-alert" role="alert">
          {mutation.error.message.replace(/^\d+: /, "")}
        </p>
      )}
      <strong role="status">{busy ? "Updating sender settings…" : notice}</strong>
      {setup && (
        <section className="sender-dns">
          <div className="sender-top">
            <h3>
              <ShieldCheck size={22} /> DNS setup for {setup.domain}
            </h3>
            <b className="sender-status" data-state={setup.ready ? "matched" : undefined}>
              {setup.ready ? "Verified" : ownership ? "Pending verification" : "Proof required"}
            </b>
          </div>
          <ol>
            <li>
              Sign in to your DNS host and open the DNS records for <strong>{setup.domain}</strong>. Choose Add
              record and leave TTL on Auto.
            </li>
            <li>
              Add the ownership TXT record first, then check DNS to reveal your sending records. Keep the ownership
              record in place.
            </li>
            <li>
              Copy each host and value exactly. If your DNS host appends the zone name, omit that suffix from the
              host. Turn off proxying for CNAME records.
            </li>
            <li>
              Set MX priority separately. Keep your existing inbox MX records. The return path uses a separate
              subdomain for bounces.
            </li>
          </ol>
          {setup.records.map((record) => (
            <RecordRow key={record.type + record.name} record={record} />
          ))}
          <div className="sender-detail">
            {setup.incoming && (
              <p>
                <strong>Incoming MX · {setup.domain}</strong>
                <br />
                {setup.incoming.unavailable
                  ? "Lookup unavailable. Check again later."
                  : setup.incoming.exchanges.join(" · ") ||
                    "No incoming mail server found. Check with your inbox provider if you expect replies."}
                {!!setup.incoming.unresolved?.length && (
                  <>
                    <br />
                    No IP address found for {setup.incoming.unresolved.join(", ")}. Check the MX target for typos.
                  </>
                )}{" "}
                This check is informational. Compare the servers with your inbox provider’s instructions.
              </p>
            )}
            <p>
              <strong>{provider}</strong> · {setup.providerStatus || "Waiting for ownership proof"}
              {setup.checkedAt && <> · Last checked {new Date(setup.checkedAt).toLocaleString()}</>}
            </p>
            {!setup.ready && (
              <p>DNS changes and provider approval can take time. If all records match, check again later.</p>
            )}
            {paused && (
              <p role="alert">Verify the domain again or switch to a Zendwise sender to resume sending.</p>
            )}
          </div>
          <div className="sender-buttons">
            <button className="nl-btn" disabled={busy} onClick={() => mutate({ action: "check" })}>
              <RefreshCw size={16} className={busy ? "animate-spin" : ""} /> Check DNS and MX
            </button>
            {mode !== "domain" && (
              <button
                className="nl-btn nl-primary"
                disabled={busy || !setup.ready || domainAddress !== setup.address}
                onClick={() => mutate({ action: "activate" })}
              >
                Use verified domain
              </button>
            )}
            <button
              className="sender-remove"
              disabled={busy}
              onClick={() => {
                if (
                  window.confirm(
                    "Disconnect " +
                      setup.domain +
                      "? If active, it will be replaced by the default sender. DNS records will stay in place.",
                  )
                )
                  mutate({ action: "disconnect" });
              }}
            >
              Disconnect domain
            </button>
          </div>
        </section>
      )}
    </div>
  );
}
