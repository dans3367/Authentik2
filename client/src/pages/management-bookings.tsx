import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { useQuery } from "@tanstack/react-query";
import { Link } from "wouter";
import { ArrowRight, Check, Copy, ExternalLink, Image, LayoutTemplate, Link2, RefreshCw } from "lucide-react";
import {
  BOOKING_LOGO_SIZES, BOOKING_LOGO_STYLES, COLOR_BOOKING_TEMPLATES, ILLUSTRATED_BOOKING_TEMPLATES,
  isColorBookingTemplate, resolveBookingTemplate, suggestedBookingTemplate, type BookingTemplate,
} from "@shared/bookingTemplates";
import { BookingArtwork } from "@/components/appointments/BookingTheme";
import type { LogoBranding, LogoDisplay } from "@/components/appointments/BookingLogo";
import { BookingPreview } from "@/components/appointments/BookingPreview";
import { apiRequest } from "@/lib/queryClient";
import { useAuth } from "@/hooks/useAuth";
import { useCompanyProfile } from "@/hooks/useCompanyProfile";
import { CalendarIllustration } from "@/components/appointments/CalendarIllustration";
import { useAvailability, type AvailabilityData } from "@/hooks/useAvailability";
import { useToast } from "@/hooks/use-toast";
import { PanelState } from "./management-panel-parts";

function BookingLink({ link, active }: { link: string; active: boolean }) {
  const { t } = useTranslation();
  const { toast } = useToast();
  const input = useRef<HTMLInputElement>(null);
  const description = !link
    ? "reminders.availability.linkUnavailable"
    : active ? "reminders.availability.settings.linkDescription" : "management.bookings.paused";
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(link);
      toast({ description: t("reminders.availability.linkCopied") });
    } catch {
      input.current?.select();
      toast({ description: t("management.bookings.copyManually") });
    }
  };

  return (
    <>
      <div>
        <h2 className="mp-title"><Link2 size={20} />{t("reminders.availability.bookingLink")}</h2>
        <p className="mp-sub">{t(description)}</p>
      </div>
      {link && (
        <div className="mg-booking-url">
          <input
            ref={input}
            readOnly
            value={link}
            aria-label={t("reminders.availability.bookingLink")}
            onFocus={(e) => e.currentTarget.select()}
          />
          <button type="button" className="nl-btn nl-primary" onClick={copy}>
            <Copy size={16} />{t("reminders.availability.copyLink")}
          </button>
          {active && (
            <a className="nl-btn" href={link} target="_blank" rel="noreferrer">
              <ExternalLink size={16} />{t("reminders.availability.settings.openLink")}
            </a>
          )}
        </div>
      )}
      <Link className="mg-link justify-self-start" href="/appointments?tab=availability">
        {t("management.bookings.manageAvailability")} <ArrowRight size={15} />
      </Link>
    </>
  );
}

function BackgroundColor({ value, label, selected, onSave }: {
  value: string;
  label: string;
  selected: boolean;
  onSave: (color: string) => void;
}) {
  const input = useRef<HTMLInputElement>(null);
  const save = useRef(onSave);
  save.current = onSave;
  const [draft, setDraft] = useState(value);
  useEffect(() => setDraft(value), [value]);
  // React's onChange fires on every drag; the native event fires once a color is picked.
  useEffect(() => {
    const element = input.current!;
    const picked = () => save.current(element.value);
    element.addEventListener("change", picked);
    return () => element.removeEventListener("change", picked);
  }, []);
  return (
    <label data-selected={selected}>
      <span className="mg-swatch" style={{ background: draft }} />
      <input ref={input} type="color" value={draft} onInput={event => setDraft(event.currentTarget.value)} onChange={() => {}} />
      {label}
    </label>
  );
}

type SaveAvailability = ReturnType<typeof useAvailability>["saveAvailability"];

function LogoSettings({ logo, missing, save }: { logo: Required<LogoDisplay>; missing: boolean; save: SaveAvailability }) {
  const { t } = useTranslation(undefined, { keyPrefix: "management.bookings.logo" });
  const presets = { auto: undefined, transparent: undefined, "#ffffff": "white", "#14151c": "black" } as Record<string, string | undefined>;
  const custom = !(logo.background in presets);

  return (
    <section className="mp-main">
      <div>
        <h2 className="mp-title"><Image size={20} />{t("title")}</h2>
        <p className="mp-sub">{t("description")}</p>
      </div>
      <fieldset className="mg-options" disabled={save.isPending}>
        <legend>{t("style")}</legend>
        {BOOKING_LOGO_STYLES.map(id => (
          <label key={id}>
            <input type="radio" name="booking-logo-style" value={id} checked={logo.style === id}
              onChange={() => save.mutate({ bookingLogoStyle: id })} />
            {t(`styles.${id}`)}
          </label>
        ))}
        {missing && (
          <p className="mp-sub">
            {t("missing")} <Link className="mg-link" href="/company#company-logos">{t("upload")}</Link>
          </p>
        )}
      </fieldset>
      <fieldset className="mg-options" disabled={save.isPending}>
        <legend>{t("size")}</legend>
        {BOOKING_LOGO_SIZES.map(id => (
          <label key={id}>
            <input type="radio" name="booking-logo-size" value={id} checked={logo.size === id}
              onChange={() => save.mutate({ bookingLogoSize: id })} />
            {t(`sizes.${id}`)}
          </label>
        ))}
      </fieldset>
      <fieldset className="mg-options" disabled={save.isPending}>
        <legend>{t("background")}</legend>
        {Object.entries(presets).map(([id, name]) => (
          <label key={id}>
            {id !== "auto" && <span className="mg-swatch" data-transparent={id === "transparent"} style={name ? { background: id } : undefined} />}
            <input type="radio" name="booking-logo-background" value={id} checked={logo.background === id}
              onChange={() => save.mutate({ bookingLogoBackground: id })} />
            {t(`backgrounds.${name ?? id}`)}
          </label>
        ))}
        <BackgroundColor value={custom ? logo.background : "#3b82f6"} label={t("backgrounds.custom")} selected={custom}
          onSave={color => save.mutate({ bookingLogoBackground: color })} />
      </fieldset>
    </section>
  );
}

function TemplateSettings({ availability, save, link }: {
  availability: AvailabilityData;
  save: SaveAvailability;
  /** Empty while customers can't open the page. */
  link: string;
}) {
  const { t } = useTranslation(undefined, { keyPrefix: "management.bookings" });
  const { data: company } = useCompanyProfile(true);
  const { user } = useAuth();
  const { data } = useQuery<LogoBranding>({
    queryKey: ["/api/availability/branding"],
    queryFn: async () => (await apiRequest("GET", "/api/availability/branding")).json(),
  });
  const branding = data ?? { companyName: company?.name ?? "", logoUrl: null };
  // Show a choice at once, while it is still being saved.
  const shown = save.isPending ? { ...availability, ...save.variables } : availability;
  const selected = resolveBookingTemplate(shown.bookingTemplate);
  const logo = {
    style: shown.bookingLogoStyle ?? "logo",
    size: shown.bookingLogoSize ?? "medium",
    background: shown.bookingLogoBackground ?? "auto",
  };
  const suggested = suggestedBookingTemplate(company?.businessType);
  const provider = user?.firstName || user?.name;
  const choice = (id: BookingTemplate) => (
    <label key={id}>
      <input
        type="radio"
        name="booking-template"
        value={id}
        checked={selected === id}
        disabled={save.isPending}
        onChange={() => save.mutate({ bookingTemplate: id })}
      />
      <span className="mg-booking-preview" data-template={id} aria-hidden="true">
        {isColorBookingTemplate(id) ? (
          <>
            <strong className="mg-color-title">{provider ? t("bookWith", { provider }) : t("chooseTime")}</strong>
            <span>{["9:00", "9:30", "10:00"].map(time => <span key={time}>{time}</span>)}</span>
          </>
        ) : id === "classic" ? <CalendarIllustration /> : <BookingArtwork theme={id} />}
      </span>
      <span className="mg-template-name">
        {t(`templates.${id}`)}
        {suggested === id && <small>{t("suggested")}</small>}
      </span>
      <span className="mg-template-check" aria-hidden="true"><Check size={14} strokeWidth={3} /></span>
    </label>
  );

  return (
    <div className="mg-booking-layout">
      <div className="mp-stack">
        <section className="mp-main">
          <div>
            <h2 className="mp-title" id="booking-template-title"><LayoutTemplate size={20} />{t("templateTitle")}</h2>
            <p className="mp-sub">{t("templateDescription")}</p>
          </div>
          <div className="mg-template-gallery" role="radiogroup" aria-labelledby="booking-template-title">
            <h3>{t("colors")}</h3>
            <div className="mg-booking-templates mg-color-templates">{COLOR_BOOKING_TEMPLATES.map(choice)}</div>
            <h3>{t("illustrated")}</h3>
            <div className="mg-booking-templates">{ILLUSTRATED_BOOKING_TEMPLATES.map(choice)}</div>
          </div>
        </section>
        <LogoSettings logo={logo} missing={!!data && !data.logoUrl} save={save} />
      </div>
      <aside className="mp-main mg-booking-aside" aria-labelledby="booking-preview-title">
        <div className="mg-booking-heading">
          <h2 className="mp-title" id="booking-preview-title">{t("preview")}</h2>
          {link && (
            <a className="mg-link" href={link} target="_blank" rel="noreferrer">
              {t("viewPage")} <ExternalLink size={15} />
            </a>
          )}
        </div>
        <BookingPreview template={selected} branding={branding} logo={logo}
          provider={user?.name || provider || branding.companyName} minutes={availability.slotLengthMinutes || 30} />
        <p className="mp-sub">{t("autosave")}</p>
      </aside>
    </div>
  );
}

function BookingSettings({ template = false }: { template?: boolean }) {
  const { t } = useTranslation();
  const { availability, isLoading, refetch, saveAvailability } = useAvailability();
  if (isLoading) return <div className="mp-skeleton h-52" aria-busy="true" />;
  if (!availability) {
    return (
      <PanelState icon={RefreshCw} tone="warn" title={t("management.bookings.loadError")}>
        <button type="button" className="nl-btn" onClick={() => refetch()}>
          {t("management.plans.retry")}
        </button>
      </PanelState>
    );
  }

  const link = availability.bookingSlug ? `${window.location.origin}/book/${availability.bookingSlug}` : "";
  const active = availability.isEnabled && availability.isBookable;
  return template
    ? <TemplateSettings availability={availability} save={saveAvailability} link={active ? link : ""} />
    : <section className="mp-main"><BookingLink link={link} active={active} /></section>;
}

export function BookingLinkPanel() {
  return <BookingSettings />;
}

export function BookingTemplatePanel() {
  return <BookingSettings template />;
}
