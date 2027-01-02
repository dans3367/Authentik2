import { useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { useQuery } from "@tanstack/react-query";
import { Link } from "wouter";
import { ArrowRight, Check, Copy, ExternalLink, Image, LayoutTemplate, Link2, Loader2, Maximize2, RefreshCw, RotateCcw, Save } from "lucide-react";
import {
  BOOKING_LOGO_SIZES, BOOKING_LOGO_STYLES, COLOR_BOOKING_TEMPLATES, ILLUSTRATED_BOOKING_TEMPLATES,
  isColorBookingTemplate, resolveBookingTemplate, suggestedBookingTemplate, type BookingTemplate,
} from "@shared/bookingTemplates";
import { BookingArtwork } from "@/components/appointments/BookingTheme";
import type { LogoBranding, LogoDisplay } from "@/components/appointments/BookingLogo";
import { BookingPreview } from "@/components/appointments/BookingPreview";
import { Dialog, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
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

/** What this tab edits. Nothing reaches the booking page until it is saved. */
type BookingDesign = Pick<AvailabilityData, "bookingTemplate" | "bookingLogoStyle" | "bookingLogoSize" | "bookingLogoBackground">;

type SaveAvailability = ReturnType<typeof useAvailability>["saveAvailability"];

function LogoSettings({ logo, missing, disabled, onChange }: {
  logo: Required<LogoDisplay>;
  missing: boolean;
  disabled: boolean;
  onChange: (change: Partial<BookingDesign>) => void;
}) {
  const { t } = useTranslation(undefined, { keyPrefix: "management.bookings.logo" });
  const presets = { auto: undefined, transparent: undefined, "#ffffff": "white", "#14151c": "black" } as Record<string, string | undefined>;
  const custom = !(logo.background in presets);
  const color = custom ? logo.background : "#3b82f6";

  return (
    <section className="mp-main">
      <div>
        <h2 className="mp-title"><Image size={20} />{t("title")}</h2>
        <p className="mp-sub">{t("description")}</p>
      </div>
      <fieldset className="mg-options" disabled={disabled}>
        <legend>{t("style")}</legend>
        {BOOKING_LOGO_STYLES.map(id => (
          <label key={id}>
            <input type="radio" name="booking-logo-style" value={id} checked={logo.style === id}
              onChange={() => onChange({ bookingLogoStyle: id })} />
            {t(`styles.${id}`)}
          </label>
        ))}
        {missing && (
          <p className="mp-sub">
            {t("missing")} <Link className="mg-link" href="/company#company-logos">{t("upload")}</Link>
          </p>
        )}
      </fieldset>
      <fieldset className="mg-options" disabled={disabled}>
        <legend>{t("size")}</legend>
        {BOOKING_LOGO_SIZES.map(id => (
          <label key={id}>
            <input type="radio" name="booking-logo-size" value={id} checked={logo.size === id}
              onChange={() => onChange({ bookingLogoSize: id })} />
            {t(`sizes.${id}`)}
          </label>
        ))}
      </fieldset>
      <fieldset className="mg-options" disabled={disabled}>
        <legend>{t("background")}</legend>
        {Object.entries(presets).map(([id, name]) => (
          <label key={id}>
            {id !== "auto" && <span className="mg-swatch" data-transparent={id === "transparent"} style={name ? { background: id } : undefined} />}
            <input type="radio" name="booking-logo-background" value={id} checked={logo.background === id}
              onChange={() => onChange({ bookingLogoBackground: id })} />
            {t(`backgrounds.${name ?? id}`)}
          </label>
        ))}
        <label data-selected={custom}>
          <span className="mg-swatch" style={{ background: color }} />
          <input type="color" value={color} onClick={() => onChange({ bookingLogoBackground: color })}
            onChange={event => onChange({ bookingLogoBackground: event.target.value })} />
          {t("backgrounds.custom")}
        </label>
      </fieldset>
    </section>
  );
}

/** The real booking page at full size, in the design being edited. */
function FullPreview({ link, design }: { link: string; design: BookingDesign }) {
  const { t } = useTranslation(undefined, { keyPrefix: "management.bookings" });
  const [open, setOpen] = useState(false);
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <button type="button" className="mg-link">{t("fullPreview")} <Maximize2 size={15} /></button>
      </DialogTrigger>
      <DialogContent className="mp-dialog mg-full-preview">
        <div>
          <DialogTitle>{t("fullPreview")}</DialogTitle>
          <DialogDescription>{t("fullPreviewHint")}</DialogDescription>
        </div>
        <iframe
          src={link}
          title={t("fullPreview")}
          // Read by the booking page, see previewedDesign().
          data-booking-design={JSON.stringify({
            bookingTemplate: design.bookingTemplate,
            logo: { style: design.bookingLogoStyle, size: design.bookingLogoSize, background: design.bookingLogoBackground },
          })}
          // Escape closes the dialog from inside the page too.
          onLoad={event => event.currentTarget.contentWindow?.addEventListener("keydown", key => {
            if (key.key === "Escape") setOpen(false);
          })}
        />
      </DialogContent>
    </Dialog>
  );
}

function TemplateSettings({ availability, save, link }: {
  availability: AvailabilityData;
  save: SaveAvailability;
  /** Empty while customers can't open the page. */
  link: string;
}) {
  const { t } = useTranslation(undefined, { keyPrefix: "management.bookings" });
  const { t: tr } = useTranslation();
  const { data: company } = useCompanyProfile(true);
  const { user } = useAuth();
  const { data } = useQuery<LogoBranding>({
    queryKey: ["/api/availability/branding"],
    queryFn: async () => (await apiRequest("GET", "/api/availability/branding")).json(),
  });
  const branding = data ?? { companyName: company?.name ?? "", logoUrl: null };
  const [draft, setDraft] = useState<Partial<BookingDesign>>({});
  const saved: BookingDesign = {
    bookingTemplate: resolveBookingTemplate(availability.bookingTemplate),
    bookingLogoStyle: availability.bookingLogoStyle ?? "logo",
    bookingLogoSize: availability.bookingLogoSize ?? "medium",
    bookingLogoBackground: availability.bookingLogoBackground ?? "auto",
  };
  const design = { ...saved, ...draft };
  // Going back to the saved choice is not a change.
  const changes = Object.fromEntries(Object.entries(draft)
    .filter(([key, value]) => value !== saved[key as keyof BookingDesign])) as Partial<BookingDesign>;
  const dirty = Object.keys(changes).length > 0;
  const saving = save.isPending;
  const change = (next: Partial<BookingDesign>) => setDraft(current => ({ ...current, ...next }));
  const selected = design.bookingTemplate;
  const logo = { style: design.bookingLogoStyle, size: design.bookingLogoSize, background: design.bookingLogoBackground };
  const suggested = suggestedBookingTemplate(company?.businessType);
  const provider = user?.firstName || user?.name;
  const choice = (id: BookingTemplate) => (
    <label key={id}>
      <input
        type="radio"
        name="booking-template"
        value={id}
        checked={selected === id}
        disabled={saving}
        onChange={() => change({ bookingTemplate: id })}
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
        {id === "drift" && <small>{t("animated")}</small>}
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
        <LogoSettings logo={logo} missing={!!data && !data.logoUrl} disabled={saving} onChange={change} />
      </div>
      <div className="mg-booking-side">
        <div className="mg-booking-save" data-dirty={dirty}>
          <p role="status">{dirty ? tr("reviewAndSend.unsaved") : t("saveHint")}</p>
          <button type="button" className="nl-btn" disabled={!dirty || saving} onClick={() => setDraft({})}>
            <RotateCcw size={16} />{tr("newsletterReviewer.discard")}
          </button>
          <button type="button" className="nl-btn nl-primary" disabled={!dirty || saving}
            onClick={() => save.mutate(changes, { onSuccess: () => setDraft({}) })}>
            {saving ? <Loader2 size={16} className="animate-spin" /> : <Save size={16} />}
            {tr(saving ? "newsletterReviewer.saving" : "newsletterReviewer.saveChanges")}
          </button>
        </div>
        <aside className="mp-main mg-booking-aside" aria-labelledby="booking-preview-title">
          <div className="mg-booking-heading">
            <h2 className="mp-title" id="booking-preview-title">{t("preview")}</h2>
            {link && <FullPreview link={link} design={design} />}
          </div>
          <BookingPreview template={selected} branding={branding} logo={logo}
            provider={user?.name || provider || branding.companyName} minutes={availability.slotLengthMinutes || 30} />
        </aside>
      </div>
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
