/**
 * Tasky look for the platform's own transactional emails (account, billing,
 * review and admin notices). Mirrors the app's Tasky palette from
 * client/src/components/newsletter/newsletter.css and the standalone
 * AccountPanel (account-panel.css): a white rounded panel on a cool grey
 * surface, an illustrated header, Jakarta type and dark pill buttons.
 *
 * Email clients ignore stylesheets and CSS variables, so everything is
 * table-based with inline styles.
 *
 * Transactional emails a tenant sends to its customers (customerEmails.ts) use
 * taskyCustomerPanel inside the tenant's own frame (emailFrame.ts), so the
 * tenant's logo, color and font stay. Newsletters, promotions and birthday
 * cards are designed by the tenant and don't use this file.
 */

/** Server and worker default. Preserve installations with their own branding. */
export const accountAppName = () => process.env.APP_NAME?.trim() || "ZIPP";

export const TASKY = {
  ink: "#14151c",
  surface: "#f6f7fa",
  muted: "#5b6075",
  faint: "#60667a",
  line: "#e1e3ea",
  panel: "#ffffff",
} as const;

/** Pastel fill and the darker ink used on it, as in .ts-panel[data-tone]. */
export const TASKY_TONES = {
  blue: { bg: "#cfe3ff", ink: "#2f5fb3" },
  green: { bg: "#d6f5d0", ink: "#14682e" },
  peach: { bg: "#ffe8ce", ink: "#93430e" },
  yellow: { bg: "#fff0b3", ink: "#765803" },
  pink: { bg: "#ffd9e6", ink: "#a3204a" },
  lilac: { bg: "#eedcff", ink: "#6040c4" },
} as const;

export type TaskyTone = keyof typeof TASKY_TONES;

const FONT = "'Plus Jakarta Sans',-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif";
const MONO = "'JetBrains Mono',ui-monospace,SFMono-Regular,Menlo,Consolas,monospace";

export function escapeHtml(value: unknown): string {
  return String(value ?? "").replace(/[&<>"']/g, (c) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
  })[c]!);
}

// ─── Building blocks ─────────────────────────────────────────────────────────

/** Paragraph of body copy. `html` is inserted as-is: escape user values first. */
export function taskyParagraph(html: string, opts: { muted?: boolean; size?: number; margin?: string } = {}): string {
  const color = opts.muted ? TASKY.muted : "#3a3e4d";
  return `<p style="margin:${opts.margin ?? "0 0 16px 0"};font-family:${FONT};font-size:${opts.size ?? 15}px;line-height:1.6;color:${color};">${html}</p>`;
}

/** Dark pill button, like .nl-btn[aria-pressed=true]. Bulletproof for Outlook via the cell background. */
export function taskyButton(
  label: string,
  url: string,
  opts: { tone?: TaskyTone; align?: "center" | "left"; arrow?: boolean; full?: boolean } = {},
): string {
  const full = opts.full ?? true;
  const bg = opts.tone ? TASKY_TONES[opts.tone].bg : TASKY.ink;
  const fg = opts.tone ? TASKY.ink : "#ffffff";
  const arrow = opts.arrow === false ? "" : "&nbsp;&nbsp;&rarr;";
  return `<table role="presentation" cellpadding="0" cellspacing="0" border="0"${full ? ` width="100%"` : ""} style="margin:${opts.align === "left" ? "0" : "0 auto"};">
  <tr>
    <td align="center" bgcolor="${bg}" style="background-color:${bg};border-radius:99px;">
      <a href="${escapeHtml(url)}" target="_blank" style="display:${full ? "block" : "inline-block"};padding:15px ${full ? "10px" : "30px"};font-family:${FONT};font-size:15px;font-weight:700;line-height:1.25;color:${fg};text-align:center;text-decoration:none;border-radius:99px;">${escapeHtml(label)}${arrow}</a>
    </td>
  </tr>
</table>`;
}

/** Two equal pill buttons side by side, e.g. confirm / decline. */
export function taskyButtonPair(first: string, second: string): string {
  return `<table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%">
  <tr>
    <td width="50%" valign="top" style="padding-right:5px;">${first}</td>
    <td width="50%" valign="top" style="padding-left:5px;">${second}</td>
  </tr>
</table>`;
}

/** Vertical space. Margins on tables are unreliable in Outlook. */
export function taskyGap(height = 8): string {
  return `<div style="height:${height}px;line-height:${height}px;font-size:0;">&nbsp;</div>`;
}

/** Rounded grey card, like the app's surface blocks. */
export function taskyCard(innerHtml: string, opts: { tone?: TaskyTone; padding?: string } = {}): string {
  const bg = opts.tone ? TASKY_TONES[opts.tone].bg : TASKY.surface;
  return `<table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="border-collapse:separate;margin:0 0 16px 0;">
  <tr><td bgcolor="${bg}" style="background-color:${bg};border-radius:18px;padding:${opts.padding ?? "18px 20px"};">${innerHtml}</td></tr>
</table>`;
}

/** Small uppercase label above a value. */
export function taskyLabel(text: string, color: string = TASKY.faint): string {
  return `<p style="margin:0 0 4px 0;font-family:${FONT};font-size:11px;font-weight:700;letter-spacing:0.08em;text-transform:uppercase;color:${color};">${escapeHtml(text)}</p>`;
}

/** Label / value rows inside a grey card. Values are escaped unless `html` is set. */
export function taskyDetails(rows: Array<{ label: string; value: string; mono?: boolean; html?: boolean } | null | false | undefined>): string {
  const items = rows.filter(Boolean) as Array<{ label: string; value: string; mono?: boolean; html?: boolean }>;
  const body = items.map((row, i) => `<tr>
      <td valign="top" style="padding:${i ? "10px" : "0"} 12px 0 0;width:38%;font-family:${FONT};font-size:13px;color:${TASKY.muted};">${escapeHtml(row.label)}</td>
      <td valign="top" style="padding:${i ? "10px" : "0"} 0 0 0;font-family:${row.mono ? MONO : FONT};font-size:${row.mono ? 12 : 14}px;font-weight:600;color:${TASKY.ink};word-break:break-word;">${row.html ? row.value : escapeHtml(row.value)}</td>
    </tr>`).join("");
  return taskyCard(`<table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%">${body}</table>`);
}

/** Label / value rows with a pastel icon tile, inside a grey card. Icons are HTML entities; values are escaped. */
export function taskyFacts(rows: Array<{ icon: string; tone: TaskyTone; label: string; value: string } | null | false | undefined>): string {
  const items = rows.filter(Boolean) as Array<{ icon: string; tone: TaskyTone; label: string; value: string }>;
  const body = items.map((row, i) => {
    const top = i ? "14px" : "0";
    const bg = TASKY_TONES[row.tone].bg;
    return `<tr>
      <td valign="middle" width="54" style="width:54px;padding:${top} 0 0 0;">
        <table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr>
          <td align="center" valign="middle" width="40" height="40" bgcolor="${bg}" style="width:40px;height:40px;background-color:${bg};border-radius:13px;font-size:18px;line-height:40px;">${row.icon}</td>
        </tr></table>
      </td>
      <td valign="middle" style="padding:${top} 0 0 0;">
        ${taskyLabel(row.label, TASKY.muted)}
        <p style="margin:0;font-family:${FONT};font-size:15px;font-weight:600;line-height:1.4;color:${TASKY.ink};word-break:break-word;">${escapeHtml(row.value)}</p>
      </td>
    </tr>`;
  }).join("");
  return taskyCard(`<table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%">${body}</table>`);
}

/** Pastel note strip, like .ts-note. `html` is inserted as-is. */
export function taskyNote(tone: TaskyTone, title: string, html?: string): string {
  const t = TASKY_TONES[tone];
  return taskyCard(
    `<p style="margin:0${html ? " 0 4px 0" : ""};font-family:${FONT};font-size:14px;font-weight:700;color:${t.ink};">${escapeHtml(title)}</p>`
    + (html ? `<p style="margin:0;font-family:${FONT};font-size:14px;line-height:1.55;color:${TASKY.ink};">${html}</p>` : ""),
    { tone, padding: "14px 18px" },
  );
}

/** Rows with pastel tiles: numbered steps, or a list of perks when `marker` (an HTML entity) is set. */
export function taskySteps(steps: Array<{ title: string; text: string; tone: TaskyTone; marker?: string }>): string {
  return `<table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="margin:0 0 8px 0;">${steps.map((s, i) => `
  <tr>
    <td valign="top" width="48" style="padding:0 0 16px 0;width:48px;">
      <table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr>
        <td align="center" valign="middle" width="34" height="34" bgcolor="${TASKY_TONES[s.tone].bg}" style="width:34px;height:34px;background-color:${TASKY_TONES[s.tone].bg};border-radius:11px;font-family:${FONT};font-size:14px;font-weight:700;color:${TASKY_TONES[s.tone].ink};">${s.marker ?? i + 1}</td>
      </tr></table>
    </td>
    <td valign="top" style="padding:2px 0 16px 0;">
      <p style="margin:0 0 3px 0;font-family:${FONT};font-size:15px;font-weight:700;color:${TASKY.ink};">${escapeHtml(s.title)}</p>
      <p style="margin:0;font-family:${FONT};font-size:14px;line-height:1.55;color:${TASKY.muted};">${escapeHtml(s.text)}</p>
    </td>
  </tr>`).join("")}
</table>`;
}

/** Large one-time code on a tinted background. */
export function taskyCode(code: string, caption: string, tone: TaskyTone = "yellow"): string {
  const t = TASKY_TONES[tone];
  return `<table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="border-collapse:separate;margin:0 0 16px 0;">
  <tr><td align="center" bgcolor="${t.bg}" style="background-color:${t.bg};border-radius:18px;padding:20px;">
    ${taskyLabel("Your approval code", t.ink)}
    <p style="margin:2px 0 6px 0;font-family:${MONO};font-size:30px;font-weight:700;letter-spacing:0.13em;color:${TASKY.ink};">${escapeHtml(code)}</p>
    <p style="margin:0;font-family:${FONT};font-size:13px;color:${TASKY.muted};">${escapeHtml(caption)}</p>
  </td></tr>
</table>`;
}

/** Keep the complete destination copyable without showing a long single-use token. */
export function taskyLinkFallback(url: string): string {
  return `<p style="margin:18px 0 0;font-family:${FONT};font-size:13px;line-height:1.6;color:${TASKY.muted};text-align:center;">
  Button not working? Copy <a href="${escapeHtml(url)}" target="_blank" style="color:${TASKY.ink};font-weight:600;text-decoration:underline;">this link</a> into your browser.
</p>`;
}

export function taskyDivider(): string {
  return `<table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="margin:24px 0 20px 0;"><tr><td height="1" bgcolor="${TASKY.line}" style="height:1px;line-height:1px;font-size:0;background-color:${TASKY.line};">&nbsp;</td></tr></table>`;
}

// ─── Page layout ─────────────────────────────────────────────────────────────

export interface TaskyPanelOptions {
  tone: TaskyTone;
  /** Category or status displayed above the heading. */
  eyebrow: string;
  /** Panel heading (plain text, escaped). */
  heading: string;
  /** Lead line under the heading (HTML: escape user values first). */
  intro?: string;
  /** Main panel content (HTML). */
  body: string;
  /** Sign-off inside the panel, e.g. "The ZIPP Team". */
  signoff?: string;
}

export interface TaskyEmailOptions extends TaskyPanelOptions {
  /** Brand shown above the panel and in the footer. */
  appName: string;
  /** Public application URL for the illustrated header. */
  baseUrl?: string;
  /** CID sources when the sender includes the header artwork inline. */
  headerImages?: { logo: string; letter: string };
  /** Document <title>. Defaults to the heading. */
  title?: string;
  /** Hidden inbox preview line. */
  preheader?: string;
  /** Small print under the panel (HTML: escape user values first). */
  footer?: string;
}

/** Shared by the platform card and the inside of a tenant’s own frame. */
function taskyPanel(o: TaskyPanelOptions): string {
  const tone = TASKY_TONES[o.tone];
  return `<table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr>
    <td bgcolor="${tone.bg}" style="background-color:${tone.bg};padding:6px 13px;border-radius:99px;font-family:${FONT};font-size:12px;line-height:1.35;font-weight:700;color:${TASKY.ink};">${escapeHtml(o.eyebrow)}</td>
  </tr></table>
  <h1 class="tk-heading" style="margin:14px 0 10px;font-family:${FONT};font-size:32px;line-height:1.16;font-weight:800;letter-spacing:-0.04em;color:${TASKY.ink};overflow-wrap:anywhere;">${escapeHtml(o.heading)}</h1>
  ${o.intro ? `<p style="margin:0 0 24px 0;font-family:${FONT};font-size:15px;line-height:1.6;color:${TASKY.muted};">${o.intro}</p>` : `<div style="height:14px;line-height:14px;font-size:0;">&nbsp;</div>`}
  ${o.body}
  ${o.signoff ? `${taskyDivider()}<p style="margin:0;font-family:${FONT};font-size:14px;line-height:1.6;color:${TASKY.muted};">${o.signoff}</p>` : ""}`;
}

/**
 * Panel content for wrapInEmailDesign, which supplies the card, padding and
 * tenant branding. Our font is dropped so text inherits the tenant's choice.
 */
export function taskyCustomerPanel(o: TaskyPanelOptions): string {
  return taskyPanel(o).split(`font-family:${FONT};`).join("");
}

// Email clients need absolute image URLs. A plain-text brand works without
// a public origin, and image blocking never hides instructions or actions.
function accountHeader(o: TaskyEmailOptions): string {
  const app = escapeHtml(o.appName);
  const bg = TASKY_TONES[o.tone].bg;
  const base = process.env.FRONTEND_URL || process.env.BASE_URL || o.baseUrl;
  let assets = "";
  if (base && /^https?:\/\//i.test(base) && URL.canParse(base)) {
    assets = new URL("/images/account/", base).href;
  }
  const images = o.headerImages ?? (assets && { logo: `${assets}zipp.png`, letter: `${assets}letter.png` });
  const logo = images && app === "ZIPP"
    ? `<img src="${escapeHtml(images.logo)}" alt="ZIPP" width="124" style="display:block;width:70%;max-width:124px;height:auto;border:0;font:800 26px/1.4 ${FONT};color:${TASKY.ink};">`
    : app;
  return `<tr><td class="tk-banner" align="left" bgcolor="${bg}" style="padding:16px 38px;background-color:${bg};border-radius:28px 28px 0 0;">
    <table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="table-layout:fixed;">
      <tr>
        <td valign="middle" style="padding:12px 0;font-family:${FONT};font-weight:800;letter-spacing:-0.04em;font-size:26px;color:${TASKY.ink};overflow-wrap:anywhere;">${logo}</td>
        ${images ? `<td width="40%" align="right" valign="middle"><img src="${escapeHtml(images.letter)}" width="166" alt="" style="display:block;width:100%;max-width:166px;height:auto;border:0;"></td>` : ""}
      </tr>
    </table>
  </td></tr>`;
}

export function renderTaskyEmail(o: TaskyEmailOptions): string {
  const app = escapeHtml(o.appName);
  const title = escapeHtml(o.title ?? o.heading);

  return `<!DOCTYPE html>
<html lang="en" xmlns="http://www.w3.org/1999/xhtml">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <meta name="x-apple-disable-message-reformatting">
  <meta name="color-scheme" content="light">
  <meta name="supported-color-schemes" content="light">
  <title>${title}</title>
  <link href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700;800&amp;family=JetBrains+Mono:wght@500;700&amp;display=swap" rel="stylesheet">
  <style>
    body { margin:0; padding:0; -webkit-text-size-adjust:100%; }
    a { color:${TASKY.ink}; }
    .tk-panel-pad td, .tk-panel-pad p { overflow-wrap:anywhere; }
    .tk-panel-pad img { max-width:100%; height:auto; }
    @media (max-width: 560px) {
      .tk-outer { padding:20px 10px !important; }
      .tk-banner { padding:12px 22px !important; }
      .tk-panel-pad { padding:24px 22px !important; }
      .tk-heading { font-size:26px !important; }
    }
  </style>
  <!--[if mso]><style>body, table, td, p, a, h1 { font-family: Arial, sans-serif !important; }</style><![endif]-->
</head>
<body style="margin:0;padding:0;background-color:${TASKY.surface};font-family:${FONT};color:${TASKY.ink};-webkit-font-smoothing:antialiased;">
  ${o.preheader ? `<div style="display:none;max-height:0;overflow:hidden;mso-hide:all;font-size:1px;line-height:1px;color:${TASKY.surface};opacity:0;">${escapeHtml(o.preheader)}&#8203;&nbsp;&#8203;&nbsp;&#8203;&nbsp;&#8203;&nbsp;</div>` : ""}
  <table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" bgcolor="${TASKY.surface}" style="background-color:${TASKY.surface};">
    <tr>
      <td align="center" class="tk-outer" style="padding:36px 16px 40px 16px;">
        <table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="max-width:560px;table-layout:fixed;border-collapse:separate;border-radius:28px;box-shadow:0 24px 55px -36px rgba(38,32,58,.27);">

          ${accountHeader(o)}
          <tr>
            <td class="tk-panel-pad" align="left" bgcolor="${TASKY.panel}" style="padding:32px 38px 34px;background-color:${TASKY.panel};border-radius:0 0 28px 28px;overflow-wrap:anywhere;word-break:break-word;">
              ${taskyPanel(o)}
            </td>
          </tr>

        </table>
        <table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="max-width:560px;table-layout:fixed;">
          <!-- Footer -->
          <tr>
            <td align="center" style="padding:22px 24px 0 24px;font-family:${FONT};font-size:12px;line-height:1.65;color:${TASKY.faint};">
              ${o.footer ? `${o.footer}<br>` : ""}&copy; ${new Date().getFullYear()} ${app}
            </td>
          </tr>

        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}
