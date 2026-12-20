/**
 * Tasky look for the platform's own transactional emails (account, billing,
 * review and admin notices). Mirrors the app's Tasky palette from
 * client/src/components/newsletter/newsletter.css and the standalone
 * StatePanel (tasky-standalone.css): a white rounded panel on a cool grey
 * surface, a pastel icon tile, Inter Tight type and dark pill buttons.
 *
 * Email clients ignore stylesheets and CSS variables, so everything is
 * table-based with inline styles. Tenant-branded emails (newsletters,
 * reminders, birthday cards) keep using the tenant's own design instead.
 */

export const TASKY = {
  ink: "#14151c",
  surface: "#f6f7fa",
  muted: "#5b6075",
  faint: "#8a8fa3",
  line: "#e1e3ea",
  panel: "#ffffff",
} as const;

/** Pastel fill and the darker ink used on it, as in .ts-panel[data-tone]. */
export const TASKY_TONES = {
  blue: { bg: "#cfe3ff", ink: "#2f5fb3" },
  green: { bg: "#d6f5d0", ink: "#23893f" },
  peach: { bg: "#ffe8ce", ink: "#b85a1c" },
  yellow: { bg: "#fff0b3", ink: "#8a6a00" },
  pink: { bg: "#ffd9e6", ink: "#c02c5b" },
  lilac: { bg: "#eedcff", ink: "#6040c4" },
} as const;

export type TaskyTone = keyof typeof TASKY_TONES;

const FONT = "'Inter Tight','Inter',-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif";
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
export function taskyButton(label: string, url: string, opts: { tone?: TaskyTone; align?: "center" | "left" } = {}): string {
  const bg = opts.tone ? TASKY_TONES[opts.tone].bg : TASKY.ink;
  const fg = opts.tone ? TASKY.ink : "#ffffff";
  return `<table role="presentation" cellpadding="0" cellspacing="0" border="0" align="${opts.align ?? "center"}" style="margin:${opts.align === "left" ? "0" : "0 auto"};">
  <tr>
    <td align="center" bgcolor="${bg}" style="background-color:${bg};border-radius:99px;">
      <a href="${escapeHtml(url)}" target="_blank" style="display:inline-block;padding:15px 30px;font-family:${FONT};font-size:15px;font-weight:700;line-height:1;color:${fg};text-decoration:none;border-radius:99px;">${escapeHtml(label)}&nbsp;&nbsp;&rarr;</a>
    </td>
  </tr>
</table>`;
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

/** Pastel note strip, like .ts-note. `html` is inserted as-is. */
export function taskyNote(tone: TaskyTone, title: string, html?: string): string {
  const t = TASKY_TONES[tone];
  return taskyCard(
    `<p style="margin:0${html ? " 0 4px 0" : ""};font-family:${FONT};font-size:14px;font-weight:700;color:${t.ink};">${escapeHtml(title)}</p>`
    + (html ? `<p style="margin:0;font-family:${FONT};font-size:14px;line-height:1.55;color:${TASKY.ink};">${html}</p>` : ""),
    { tone, padding: "14px 18px" },
  );
}

/** Numbered step rows with pastel number tiles (welcome checklists). */
export function taskySteps(steps: Array<{ title: string; text: string; tone: TaskyTone }>): string {
  return `<table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="margin:0 0 8px 0;">${steps.map((s, i) => `
  <tr>
    <td valign="top" width="48" style="padding:0 0 16px 0;width:48px;">
      <table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr>
        <td align="center" valign="middle" width="34" height="34" bgcolor="${TASKY_TONES[s.tone].bg}" style="width:34px;height:34px;background-color:${TASKY_TONES[s.tone].bg};border-radius:11px;font-family:${FONT};font-size:14px;font-weight:700;color:${TASKY_TONES[s.tone].ink};">${i + 1}</td>
      </tr></table>
    </td>
    <td valign="top" style="padding:2px 0 16px 0;">
      <p style="margin:0 0 3px 0;font-family:${FONT};font-size:15px;font-weight:700;color:${TASKY.ink};">${escapeHtml(s.title)}</p>
      <p style="margin:0;font-family:${FONT};font-size:14px;line-height:1.55;color:${TASKY.muted};">${escapeHtml(s.text)}</p>
    </td>
  </tr>`).join("")}
</table>`;
}

/** Large one-time code in a tinted, dashed box. */
export function taskyCode(code: string, caption: string, tone: TaskyTone = "yellow"): string {
  const t = TASKY_TONES[tone];
  return `<table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="border-collapse:separate;margin:0 0 16px 0;">
  <tr><td align="center" bgcolor="${t.bg}" style="background-color:${t.bg};border:2px dashed ${t.ink};border-radius:18px;padding:20px;">
    ${taskyLabel("Your approval code", t.ink)}
    <p style="margin:2px 0 6px 0;font-family:${MONO};font-size:34px;font-weight:700;letter-spacing:0.18em;color:${TASKY.ink};">${escapeHtml(code)}</p>
    <p style="margin:0;font-family:${FONT};font-size:13px;color:${TASKY.muted};">${escapeHtml(caption)}</p>
  </td></tr>
</table>`;
}

/** "Button not working?" fallback with the raw link. */
export function taskyLinkFallback(url: string): string {
  return `<p style="margin:20px 0 0 0;font-family:${FONT};font-size:12px;line-height:1.6;color:${TASKY.faint};text-align:center;">
  Button not working? Paste this link into your browser:<br>
  <a href="${escapeHtml(url)}" target="_blank" style="color:${TASKY.muted};text-decoration:underline;word-break:break-all;">${escapeHtml(url)}</a>
</p>`;
}

export function taskyDivider(): string {
  return `<table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="margin:8px 0 20px 0;"><tr><td height="1" bgcolor="${TASKY.line}" style="height:1px;line-height:1px;font-size:0;background-color:${TASKY.line};">&nbsp;</td></tr></table>`;
}

// ─── Page layout ─────────────────────────────────────────────────────────────

export interface TaskyEmailOptions {
  /** Brand shown above the panel and in the footer. */
  appName: string;
  /** Document <title>. Defaults to the heading. */
  title?: string;
  /** Hidden inbox preview line. */
  preheader?: string;
  /** Pastel tone of the icon tile. */
  tone: TaskyTone;
  /** A single emoji or short glyph for the icon tile. */
  icon: string;
  /** Small uppercase line above the heading. */
  eyebrow?: string;
  /** Panel heading (plain text, escaped). */
  heading: string;
  /** Lead line under the heading (HTML: escape user values first). */
  intro?: string;
  /** Main panel content (HTML). */
  body: string;
  /** Sign-off inside the panel, e.g. "The Zendwise Team". */
  signoff?: string;
  /** Small print under the panel (HTML: escape user values first). */
  footer?: string;
}

export function renderTaskyEmail(o: TaskyEmailOptions): string {
  const tone = TASKY_TONES[o.tone];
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
  <link href="https://fonts.googleapis.com/css2?family=Inter+Tight:wght@400;500;600;700&amp;family=JetBrains+Mono:wght@500;700&amp;display=swap" rel="stylesheet">
  <style>
    body { margin:0; padding:0; -webkit-text-size-adjust:100%; }
    a { color:${TASKY.ink}; }
    @media (max-width: 560px) {
      .tk-outer { padding:20px 10px !important; }
      .tk-panel-pad { padding:30px 22px 24px !important; }
      .tk-heading { font-size:24px !important; }
    }
  </style>
  <!--[if mso]><style>body, table, td, p, a, h1 { font-family: Arial, sans-serif !important; }</style><![endif]-->
</head>
<body style="margin:0;padding:0;background-color:${TASKY.surface};font-family:${FONT};color:${TASKY.ink};-webkit-font-smoothing:antialiased;">
  ${o.preheader ? `<div style="display:none;max-height:0;overflow:hidden;mso-hide:all;font-size:1px;line-height:1px;color:${TASKY.surface};opacity:0;">${escapeHtml(o.preheader)}&#8203;&nbsp;&#8203;&nbsp;&#8203;&nbsp;&#8203;&nbsp;</div>` : ""}
  <table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" bgcolor="${TASKY.surface}" style="background-color:${TASKY.surface};">
    <tr>
      <td align="center" class="tk-outer" style="padding:36px 16px 40px 16px;">
        <table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="max-width:560px;">

          <!-- Brand -->
          <tr>
            <td style="padding:0 6px 18px 6px;">
              <table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr>
                <td valign="middle" width="30" height="30" bgcolor="${TASKY.ink}" style="width:30px;height:30px;background-color:${TASKY.ink};border-radius:10px;text-align:center;font-family:${FONT};font-size:15px;font-weight:700;color:#ffffff;">${escapeHtml(o.appName.trim().charAt(0).toUpperCase() || "•")}</td>
                <td valign="middle" style="padding-left:10px;font-family:${FONT};font-size:20px;font-weight:800;letter-spacing:-0.04em;color:${TASKY.ink};">${app}</td>
              </tr></table>
            </td>
          </tr>

          <!-- Panel -->
          <tr>
            <td bgcolor="${TASKY.panel}" style="background-color:${TASKY.panel};border:1px solid ${TASKY.line};border-radius:28px;box-shadow:0 30px 60px -36px rgba(59,42,74,0.33),0 2px 6px -2px rgba(34,40,67,0.07);">
              <table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%">
                <tr>
                  <td class="tk-panel-pad" style="padding:38px 38px 30px 38px;">
                    <table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr>
                      <td align="center" valign="middle" width="60" height="60" bgcolor="${tone.bg}" style="width:60px;height:60px;background-color:${tone.bg};border-radius:20px;font-size:28px;line-height:60px;color:${tone.ink};">${o.icon}</td>
                    </tr></table>
                    ${o.eyebrow ? `<p style="margin:22px 0 0 0;font-family:${FONT};font-size:11px;font-weight:700;letter-spacing:0.1em;text-transform:uppercase;color:${tone.ink};">${escapeHtml(o.eyebrow)}</p>` : ""}
                    <h1 class="tk-heading" style="margin:${o.eyebrow ? "6px" : "22px"} 0 10px 0;font-family:${FONT};font-size:28px;line-height:1.18;font-weight:600;letter-spacing:-0.035em;color:${TASKY.ink};">${escapeHtml(o.heading)}</h1>
                    ${o.intro ? `<p style="margin:0 0 24px 0;font-family:${FONT};font-size:15px;line-height:1.6;color:${TASKY.muted};">${o.intro}</p>` : `<div style="height:14px;line-height:14px;font-size:0;">&nbsp;</div>`}
                    ${o.body}
                    ${o.signoff ? `${taskyDivider()}<p style="margin:0;font-family:${FONT};font-size:14px;line-height:1.6;color:${TASKY.muted};">${o.signoff}</p>` : ""}
                  </td>
                </tr>
              </table>
            </td>
          </tr>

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
