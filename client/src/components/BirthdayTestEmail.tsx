import { useId, useRef, useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { AlertCircle, ChevronDown, CircleCheck, Loader2, Mail, Send, X } from "lucide-react";
import { birthdayTestAddress } from "@shared/birthdayTest";
import type { AgeCardColor } from "@shared/ageCards";
import { defaultBirthdayMessage } from "@shared/cardEmail";
import { apiRequest } from "@/lib/queryClient";
import { Button } from "@/components/ui/button";
import type { DesignerData } from "./CardDesignerDialog";

export interface BirthdayTestRecipients {
  users: { id: string; email: string; firstName: string | null; lastName: string | null }[];
  loading: boolean;
}

type TeamUser = BirthdayTestRecipients["users"][number];

function nameOf(user: TeamUser) {
  return [user.firstName, user.lastName].filter(Boolean).join(" ");
}

function Initials({ user }: { user: TeamUser }) {
  const initials = [user.firstName?.[0], user.lastName?.[0]].join("") || user.email[0];
  return <span className="cd-test-avatar" aria-hidden>{initials.toUpperCase()}</span>;
}

export function BirthdayTestEmail({ users, loading, draft, uploading, colorPreview }: BirthdayTestRecipients & {
  colorPreview?: AgeCardColor;
  draft: DesignerData;
  uploading: boolean;
}) {
  const { t } = useTranslation(undefined, { keyPrefix: "birthdays.test" });
  const id = useId();
  const input = useRef<HTMLInputElement>(null);
  const [email, setEmail] = useState("");
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const [touched, setTouched] = useState(false);
  const query = email.trim().toLowerCase();
  const address = birthdayTestAddress.safeParse(email);
  const user = users.find((item) => item.email.toLowerCase() === query);
  const matches = users.filter((item) => !query || nameOf(item).toLowerCase().includes(query)
    || item.email.toLowerCase().includes(query));
  const expanded = open && !address.success;
  const invalid = touched && !!query && !address.success && !expanded;
  const split = !!draft.birthdayOffer?.promotionId && draft.birthdayOffer.splitPromotionalEmail;
  const send = useMutation({
    mutationFn: async (userEmail: string) => {
      const { themeId = "default", birthdayOffer, ...theme } = draft;
      const response = await apiRequest("POST", "/api/birthday-test", {
        userEmail,
        userFirstName: user?.firstName ?? undefined,
        userLastName: user?.lastName ?? undefined,
        emailTemplate: themeId,
        colorPreview,
        customThemeData: { themes: { [themeId]: { ...theme, message: theme.message || defaultBirthdayMessage } } },
        promotionId: birthdayOffer?.promotionId ?? null,
        splitPromotionalEmail: split,
      });
      const result = await response.json();
      if (!result.success) throw new Error(result.error || t("queueFailed"));
      return t(result.split ? "bothQueued" : "queued", { email: userEmail });
    },
  });

  function update(value: string) {
    setEmail(value);
    setTouched(false);
    setOpen(true);
    setActive(-1);
    send.reset();
  }

  function choose(item: TeamUser) {
    update(item.email);
    setOpen(false);
    input.current?.focus();
  }

  return (
    <form className="cd-test" noValidate onSubmit={(event) => {
      event.preventDefault();
      if (address.success && !send.isPending && !uploading) send.mutate(address.data);
    }}>
      <fieldset disabled={send.isPending}>
        <label htmlFor={id}>{t("recipient")}</label>
        <div className="cd-test-field" data-invalid={invalid}>
          {user ? <Initials user={user} /> : <Mail size={18} aria-hidden />}
          <input
            id={id} ref={input} role="combobox" inputMode="email" autoComplete="off"
            autoCapitalize="none" spellCheck={false} placeholder={t("findRecipient")}
            aria-autocomplete="list" aria-expanded={expanded} aria-invalid={invalid}
            aria-controls={expanded ? id + "-list" : undefined}
            aria-activedescendant={expanded && matches[active] ? id + "-" + active : undefined}
            aria-describedby={id + "-feedback"} value={email}
            onChange={(event) => update(event.target.value)}
            onFocus={() => setOpen(true)}
            onClick={() => setOpen(true)}
            onBlur={() => { setOpen(false); setActive(-1); setTouched(true); }}
            onKeyDown={(event) => {
              if (event.nativeEvent.isComposing) return;
              if (event.key === "Escape" && expanded) {
                event.preventDefault();
                setOpen(false);
                setActive(-1);
              } else if (event.key === "Enter" && expanded) {
                event.preventDefault();
                if (matches[active]) choose(matches[active]);
                else if (query && matches.length === 1) choose(matches[0]);
                else if (query) { setOpen(false); setTouched(true); }
              } else if (!address.success && matches.length && ["ArrowDown", "ArrowUp"].includes(event.key)) {
                event.preventDefault();
                setOpen(true);
                const next = event.key === "ArrowDown" ? active + 1 : active < 0 ? -1 : active - 1;
                setActive((next + matches.length) % matches.length);
              }
            }}
          />
          <button type="button" aria-label={t(email ? "clearRecipient" : "showTeam")}
            onMouseDown={(event) => event.preventDefault()}
            onClick={() => {
              input.current?.focus();
              if (email) update("");
              else setOpen(!expanded);
            }}>
            {email ? <X size={16} /> : <ChevronDown size={17} />}
          </button>
          {expanded && (
            <div className="cd-test-menu" onMouseDown={(event) => event.preventDefault()}>
              <strong id={id + "-team"}>{t("team")}</strong>
              <div role="listbox" id={id + "-list"} aria-labelledby={id + "-team"}>
                {matches.map((item, index) => (
                  <div key={item.id} id={id + "-" + index} role="option" aria-selected={index === active}
                    ref={(node) => { if (index === active) node?.scrollIntoView({ block: "nearest" }); }}
                    onClick={() => choose(item)}>
                    <Initials user={item} />
                    <div>
                      {nameOf(item) && <b>{nameOf(item)}</b>}
                      <span>{item.email}</span>
                    </div>
                  </div>
                ))}
              </div>
              {!matches.length && <div role="status">{t(loading ? "loadingUsers" : "noMatch")}</div>}
            </div>
          )}
        </div>
        <Button type="submit" disabled={!address.success || uploading || send.isPending}>
          {send.isPending ? <Loader2 className="animate-spin" /> : <Send />}
          {t(send.isPending ? "sending" : "sendTestEmail")}
        </Button>
      </fieldset>
      <div id={id + "-feedback"}>
        {send.isError || invalid ? (
          <p role="alert"><AlertCircle size={16} />{invalid ? t("invalidEmail") : send.error?.message.replace(/^\d+: /, "")}</p>
        ) : send.isSuccess ? (
          <p role="status" className="cd-test-success"><CircleCheck size={16} />{send.data}</p>
        ) : split && !send.isPending && <p>{t("splitHint")}</p>}
      </div>
    </form>
  );
}
