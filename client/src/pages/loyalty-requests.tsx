import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { ArrowLeft, Cake, Check, Clock3, Gift, Inbox, Plus, RefreshCw, Stamp, X } from "lucide-react";
import { Link } from "wouter";
import { requestMinutes, type Program, type RequestBoard, type Visit } from "@shared/loyalty";
import { isBirthdayDate } from "@shared/birthdayDate";
import { usePermissions } from "@/hooks/usePermissions";
import { useAuth } from "@/hooks/useAuth";
import { apiRequest } from "@/lib/queryClient";
import { StampPush } from "@/components/loyalty/StampPush";
import { useSyncStampBadge } from "@/components/loyalty/StampNotifications";
import "./loyalty.css";

const path = "/api/loyalty/requests";
const useLabels = () => useTranslation(undefined, { keyPrefix: "loyalty" });

function VisitRow({ visit, program, canEdit, refresh }: {
  visit: Visit; program: Program; canEdit: boolean; refresh: () => Promise<unknown>;
}) {
  const { t, i18n } = useLabels();
  const [editing, setEditing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const pending = visit.status === "pending";
  const approved = visit.status === "approved";
  const names = [visit.firstName?.trim(), visit.lastName?.trim()].filter(Boolean);
  const name = names.join(" ");
  const initials = names.map(n => n?.[0]).join("") || visit.email[0];
  const time = visit.resolvedAt ?? visit.requestedAt;
  const locale = i18n.resolvedLanguage;
  const minutes = Math.max(0, Math.floor((Date.now() - Date.parse(time)) / 60000));
  const clock = new Date(time).toLocaleTimeString(locale, { hour: "numeric", minute: "2-digit" });

  async function submit(action: "approve" | "decline" | "birthday", birthday?: string) {
    setBusy(true);
    setError("");
    try {
      const url = path + "/" + visit.id;
      if (action === "birthday") {
        await apiRequest("POST", url + "/birthday", { birthday });
        setEditing(false);
      } else {
        await apiRequest("POST", url + "/review", { action, version: program.version });
      }
    } catch (err) {
      setError(t((err as { status?: number }).status === 409 ? "changed" : "failed"));
    } finally {
      await refresh();
      setBusy(false);
    }
  }

  return <article className={pending ? "lr-visit" : "lr-result"}>
    <div className="lr-person">
      <span aria-hidden className={"lr-avatar lr-" + visit.status}>
        {pending ? initials.toUpperCase() : approved ? <Check size={18}/> : <X size={18}/>}
      </span>
      <div>
        <h3>{name || visit.email}</h3>
        {name && <div>{visit.email}</div>}
      </div>
      {pending && <time dateTime={time} title={clock}><Clock3 size={14}/>{minutes ? t("ago", { minutes }) : t("now")}</time>}
    </div>
    <div className="lr-details">
      {visit.guest && <span>{t("guestVisit")}</span>}
      {pending ? <span><Stamp size={16}/>{t("progress", { count: visit.stamps, goal: program.goal })}</span> :
        <span>{t(approved ? "approved" : "declined")} · <time dateTime={time}>{clock}</time></span>}
      {pending && visit.stamps + 1 === program.goal && <span className="lr-reward"><Gift size={16}/>{t("earns", { reward: program.reward })}</span>}
      {isBirthdayDate(visit.birthday) ?
        <span><Cake size={16}/>{new Date(visit.birthday + "T00:00:00Z").toLocaleDateString(locale, {
          month: "short", day: "numeric", timeZone: "UTC",
        })}</span> :
        canEdit && !visit.birthday && !editing && <button className="lr-add" onClick={() => setEditing(true)}>
          <Cake size={16}/>{t("addBirthday")}<Plus size={14}/>
        </button>}
    </div>
    {editing && !visit.birthday && <form className="lr-birthday" onSubmit={event => {
      event.preventDefault();
      void submit("birthday", String(new FormData(event.currentTarget).get("birthday")));
    }}>
      <label>{t("birthday")}
        <input autoFocus name="birthday" type="date" required min="1000-01-01" max={new Date().toISOString().slice(0, 10)}/>
      </label>
      <p>{t("askFirst")}</p>
      <div className="nl-actions">
        <button className="nl-btn" disabled={busy}>{t("saveBirthday")}</button>
        <button type="button" disabled={busy} onClick={() => setEditing(false)}>{t("cancel")}</button>
      </div>
    </form>}
    {pending && <div className="nl-actions lr-actions">
      <button className="nl-btn" disabled={busy} onClick={() => submit("decline")}>{t("decline")}</button>
      <button className="nl-btn nl-primary" disabled={busy} onClick={() => submit("approve")}><Check size={17}/>{t("approve")}</button>
    </div>}
    {error && <p role="alert">{error}</p>}
  </article>;
}

export default function LoyaltyRequests() {
  const { t } = useLabels();
  const { user } = useAuth();
  const { hasPermission, isLoading } = usePermissions();
  const allowed = hasPermission("loyalty.checkout");
  const canEdit = hasPermission("contacts.view") && hasPermission("contacts.edit");
  const { data, isPending, isError, isPaused, refetch } = useQuery<RequestBoard>({
    queryKey: [path, user?.tenantId, user?.id], enabled: allowed, gcTime: 0, staleTime: 0,
    refetchOnWindowFocus: true, refetchInterval: 3000, refetchIntervalInBackground: true, retry: false,
    queryFn: async ({ signal }) => (await apiRequest("GET", path, undefined, { signal })).json(),
  });
  useSyncStampBadge(data, user?.tenantId, user?.id);
  const program = data?.program;
  const row = (visit: Visit) => program && <VisitRow key={visit.id} visit={visit} program={program} canEdit={canEdit} refresh={refetch}/>;
  return <div className="nl-width nl-page ly">
    <div className="nl-title">
      <div>
        <Link href="/loyalty" className="lr-back"><ArrowLeft size={16}/>{t("title")}</Link>
        <h1><Inbox/>{t("requests")}</h1>
      </div>
      {allowed && <div className="nl-actions">
        {program?.active && !isError && !isPaused && <span className="lr-live">{t("connected")}</span>}
        <button className="nl-btn" onClick={() => refetch()}><RefreshCw size={16}/>{t("refreshRequests")}</button>
      </div>}
    </div>
    {allowed && user && <StampPush board key={`${user.tenantId}:${user.id}`} scope={`${user.tenantId}:${user.id}`}/>}
    {isLoading ? t("loading") : !allowed ? t("denied") : isError || isPaused ?
      <p role="alert">{t("disconnected")}</p> : isPending ? t("loading") : !program ? t("empty") : !program.active ? t("paused") :
      <div className="lr-board">
        <section className="lr-queue">
          <div className="lr-heading">
            <h2 aria-live="polite">{t("pending")} <span>{data.pending.length}</span></h2>
            <p>{t("reviewInfo", { minutes: requestMinutes })}</p>
          </div>
          {data.pending.length ? data.pending.map(row) : <div className="lr-empty">
            <span><Stamp size={30}/></span>
            <h3>{t("caughtUp")}</h3>
            <p>{t("noRequests")}</p>
          </div>}
        </section>
        <section className="ly-section lr-recent">
          <h2>{t("recent")}</h2>
          {data.recent.length ? data.recent.map(row) : <p>{t("noRecent")}</p>}
        </section>
      </div>}
  </div>;
}
