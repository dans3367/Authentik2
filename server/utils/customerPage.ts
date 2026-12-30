import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { CalendarCheck, CalendarX, CircleCheck, Link2Off, LockKeyhole, Mail } from 'lucide-react';
import { renderEmailHeader, escapeEmailHtml as escape, type EmailFrameDesign } from '@shared/emailFrame';
import { ZippFooter } from '@shared/ZippFooter';

const footer = renderToStaticMarkup(createElement(ZippFooter));
const icons = { mail: Mail, error: Link2Off, locked: LockKeyhole, confirmed: CalendarCheck, cancel: CalendarX, saved: CircleCheck };

interface CustomerPage {
  branding?: EmailFrameDesign | null;
  title: string;
  message: string;
  icon?: keyof typeof icons;
  reaction?: { emoji: string; label: string };
  /** Page template only. Escape any dynamic values included in the markup. */
  content?: string;
  css?: string;
}

// These links open directly in the browser, without the React app or a signed-in session.
export function customerPage({ branding, title, message, icon = 'error', reaction, content = '', css = '' }: CustomerPage) {
  const header = branding && renderEmailHeader(branding);
  const symbol = reaction ? escape(reaction.emoji) : renderToStaticMarkup(createElement(icons[icon], { size: 25 }));
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="referrer" content="no-referrer">
  <title>${escape(title)}</title>
  <style>
    @font-face { font-family: Jakarta; src: url('/fonts/jakarta/jakarta_medium.ttf'); font-weight: 500; font-display: swap }
    @font-face { font-family: Jakarta; src: url('/fonts/jakarta/jakarta_bold.ttf'); font-weight: 700; font-display: swap }
    * { box-sizing: border-box }
    body { --ink: #14151c; --muted: #5b6075; --line: #e1e3ea; --surface: #f6f7fa; --panel: #fff; --red: #ae2545;
      margin: 0; padding: clamp(18px, 4vh, 44px) 16px; color: var(--ink);
      background: radial-gradient(60rem 28rem at 50% -8rem, #eedcffb3, transparent 70%), var(--surface);
      font: 500 14px/1.5 Jakarta, system-ui, sans-serif; letter-spacing: -.018em;
      min-height: 100vh; min-height: 100dvh; display: flex; flex-direction: column; justify-content: center; align-items: center }
    main { width: min(510px,100%); background: var(--panel); border-radius: 28px; overflow: hidden;
      overflow-wrap: anywhere; box-shadow: 0 30px 60px -36px #3b2a4a55, 0 0 0 1px var(--line) }
    header img { height: auto }
    .email-hero-header, .email-hero-header-banner { padding: 20px 24px !important }
    section { padding: 28px 34px; text-align: center }
    .icon { display: grid; place-items: center; margin: 0 auto 14px; width: 52px; height: 52px; border-radius: 17px;
      transform: rotate(-4deg); background: #ffd9e6; color: #b12351; font-size: 26px }
    .mail, .reaction { background: #eedcff; color: #6040c4 }
    .locked { background: #ffe8ce; color: #914513 }
    .confirmed, .saved { background: #d6f5d0; color: #1d7738 }
    h1 { font: 700 27px/1.2 Jakarta, system-ui, sans-serif; letter-spacing: -.04em; margin: 0 0 9px; text-wrap: balance }
    p { color: var(--muted); margin: 0; text-wrap: pretty }
    .note { margin-top: 18px; font-size: 12.5px }
    strong { color: var(--ink) }
    form { margin-top: 20px; text-align: left }
    button { width: 100%; min-height: 48px; border: 0; border-radius: 24px; margin-top: 16px; cursor: pointer;
      background: var(--ink); color: var(--panel); font: inherit; font-weight: 700; padding: 10px 16px }
    button:hover { opacity: .87 }
    button:disabled { opacity: .6; cursor: wait }
    :focus-visible { outline: 3px solid #9775eb; outline-offset: 3px }
    @media (prefers-color-scheme: dark) {
      body { --surface: #1a1c24; --panel: #111218; --ink: #f2f3f7; --muted: #b4b8c8; --line: #323644; --red: #ff9db1;
        background: radial-gradient(60rem 28rem at 50% -8rem, #422c60, transparent 70%), var(--surface) }
    }
    @media (max-width: 560px) {
      body { padding-block: 18px }
      main { border-radius: 22px }
      section { padding: 22px 18px }
      h1 { font-size: 23px }
      .email-hero-logo { max-height: 72px !important }
      .email-hero-title { font-size: 19px !important }
    }
    ${css}
  </style>
</head>
<body>
  <main>
    ${header ? `<header>${header}</header>` : ''}
    <section>
      <div class="icon ${reaction ? 'reaction' : icon}" aria-hidden="true">${symbol}</div>
      ${reaction ? `<strong>${escape(reaction.label)}</strong>` : ''}
      <h1>${escape(title)}</h1>
      <p class="message">${escape(message)}</p>
      ${content}
    </section>
  </main>
  ${footer}
</body>
</html>`;
}
