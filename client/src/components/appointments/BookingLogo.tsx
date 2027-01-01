import { useState, type ComponentType, type CSSProperties } from "react";
import type { BookingLogoSize, BookingLogoStyle } from "@shared/bookingTemplates";
import { isDarkHex } from "@/lib/isDarkHex";
import "./booking-logo.css";

export interface LogoBranding {
  companyName: string;
  logoUrl: string | null;
  /** The white version, for dark backgrounds. */
  darkLogoUrl?: string | null;
  showCompanyName?: string;
}

export interface LogoDisplay {
  style: BookingLogoStyle;
  size: BookingLogoSize;
  /** "auto", "transparent" or #rrggbb. */
  background?: string;
}

function initials(name: string) {
  const words = name.match(/[\p{L}\p{N}][\p{L}\p{N}'’]*/gu) ?? [];
  return words.slice(0, 2).map(word => [...word][0]).join("").toUpperCase();
}

/** The company's identity on a booking page, in the provider's chosen style and size. */
export function BookingLogo({ branding, display, Mark, dark = false, fallback = "icon" }: {
  branding: LogoBranding;
  display?: LogoDisplay;
  Mark: ComponentType;
  dark?: boolean;
  /** Used when no logo is uploaded, or it can't load. */
  fallback?: "icon" | "text";
}) {
  const { companyName, logoUrl, darkLogoUrl, showCompanyName } = branding;
  const [failed, setFailed] = useState<string[]>([]);
  const [ratio, setRatio] = useState<number>();
  const background = display?.background ?? "auto";
  const color = background.startsWith("#") ? background : undefined;
  const onDark = color ? isDarkHex(color) : dark;
  const logo = [onDark ? darkLogoUrl : null, logoUrl].find(url => url && !failed.includes(url));
  const letters = initials(companyName);

  let style = display?.style ?? "logo";
  const showLogo = style === "logo" || style === "logo-only";
  if (showLogo && !logo) style = fallback;
  if (style === "initials" && !letters) style = "text";
  // A wide logo already spells out the name.
  const showName = style === "icon" || style === "text"
    || style !== "logo-only" && showCompanyName !== "false" && (style === "initials" || !!ratio && ratio < 2.5);

  return (
    <span className="bk-brand" data-style={style} data-size={display?.size ?? "medium"}
      data-background={color ? "color" : background}
      style={color ? { "--logo-bg": color, "--logo-ink": onDark ? "#fff" : "#14151c" } as CSSProperties : undefined}>
      {style === "icon" && <span className="bk-icon" aria-hidden="true"><Mark /></span>}
      {style === "initials" && (
        <span className="bk-initials" {...(showName ? { "aria-hidden": true } : { role: "img", "aria-label": companyName })}>
          {letters}
        </span>
      )}
      {showLogo && logo && (
        <img
          key={logo}
          className="bk-logo"
          src={logo}
          alt={showName ? "" : companyName}
          // A standard logo is usually dark, so it needs a light panel here.
          data-panel={!!color || background === "auto" && dark && logo !== darkLogoUrl ? true : undefined}
          style={{ "--logo-ratio": ratio } as CSSProperties}
          onLoad={({ currentTarget: img }) => setRatio(img.naturalWidth / img.naturalHeight || 1)}
          onError={() => setFailed(urls => [...urls, logo])}
        />
      )}
      {showName && <span className="bk-name">{companyName}</span>}
    </span>
  );
}
