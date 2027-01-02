import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { ChevronRight, Plus, UserPlus } from "lucide-react";
import { Link } from "wouter";
import { visibleStamps, type Balance, type CustomerMatches, type LoyaltyCustomer, type Program } from "@shared/loyalty";
import { apiRequest } from "@/lib/queryClient";

const path = "/api/loyalty/customers";

export function CustomerPicker({ program, canBrowse, refresh, onCancel, onStamped }: {
  program: Program;
  canBrowse: boolean;
  refresh: () => void;
  onCancel: () => void;
  onStamped: (email: string, balance: Balance) => void;
}) {
  const { t } = useTranslation(undefined, { keyPrefix: "loyalty" });
  const [query, setQuery] = useState("");
  const [matches, setMatches] = useState<CustomerMatches>();
  const [selected, setSelected] = useState<LoyaltyCustomer>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    if (selected || (!canBrowse && !query)) return;
    const controller = new AbortController();
    const { signal } = controller;
    const timer = setTimeout(async () => {
      try {
        const response = await apiRequest("POST", path + "/search", { query }, { signal });
        const data: CustomerMatches = await response.json();
        if (!signal.aborted) setMatches(data);
      } catch (err) {
        if (signal.aborted) return;
        if ((err as { status?: number }).status === 409) refresh();
        setError("failed");
      }
    }, query ? 250 : 0);
    return () => { clearTimeout(timer); controller.abort(); };
  }, [query, canBrowse, selected, retry, refresh]);

  async function stamp(customer: LoyaltyCustomer) {
    setBusy(true);
    setError("");
    try {
      const response = await apiRequest("POST", path + "/stamp", {
        version: program.version, email: customer.email, card: customer.card,
      });
      onStamped(customer.email, await response.json());
    } catch (err) {
      const failure = err as { status?: number; data?: { reason?: string } };
      if (failure.status === 409) refresh();
      setError(failure.data?.reason === "pending" ? "customerPending" : failure.status === 409 ? "cardChanged" : "failed");
    } finally { setBusy(false); }
  }

  function summary({ name, email, card }: LoyaltyCustomer) {
    return <span className="ly-customer">
      <strong>{name || email}</strong>
      {name && <span>{email}</span>}
      <small>{card ? t("balance", { stamps: visibleStamps(card, program.goal), rewards: card.rewards, goal: program.goal })
        : t("newCard")}</small>
    </span>;
  }

  return <>
    {selected ? <>
      {summary(selected)}
      {!selected.card && <p>{t("startInfo")}</p>}
      <div className="nl-actions">
        {!error && <button className="nl-btn nl-primary" disabled={busy} onClick={() => stamp(selected)}>
          <Plus size={17}/>{t(selected.card ? "stamp" : "startCard")}
        </button>}
        {error === "customerPending" && <Link className="nl-btn nl-primary" href="/loyalty/requests">{t("requests")}</Link>}
        <button className="nl-btn" disabled={busy} onClick={() => {
          setMatches(undefined); setSelected(undefined); setError("");
        }}>{t("changeCustomer")}</button>
      </div>
    </> : <>
      <label>{t(canBrowse ? "customerSearch" : "email")}
        <input autoFocus type="search" autoComplete="off" autoCapitalize="none" spellCheck={false} maxLength={254}
          placeholder={t(canBrowse ? "customerHint" : "email")} value={query}
          onChange={e => { setQuery(e.target.value); setMatches(undefined); setError(""); }}/>
      </label>
      {matches?.customers.length ? <div className="ly-customers">
        {matches.customers.map(customer => <button key={customer.email} onClick={() => setSelected(customer)}>
          {summary(customer)}
          {customer.card ? <ChevronRight size={19}/> : <UserPlus size={19}/>}
        </button>)}
      </div> : matches ? <p>{t(query ? "noCustomer" : "noCustomers")}</p>
        : !error && (canBrowse || query) && <p role="status">{t("loading")}</p>}
      {matches?.more && <p>{t("moreCustomers")}</p>}
      <div className="nl-actions">
        {error && <button className="nl-btn" onClick={() => { setError(""); setRetry(retry + 1); }}>{t("retry")}</button>}
        <button className="nl-btn" onClick={onCancel}>{t("cancel")}</button>
      </div>
    </>}
    {error && <p role="alert">{t(error)}</p>}
  </>;
}
