import { escapeEmailHtml, type EmailFrameDesign } from '@shared/emailFrame';
import { emailCategories, type EmailPreferences } from '@shared/emailPreferences';
import { customerPage } from '../../utils/customerPage';

export function preferencesPage(token: string, email: string, preferences: EmailPreferences, branding: EmailFrameDesign | null, type?: string, saved = false) {
  const address = email.replace(/^(.{1,2})[^@]*@/, '$1***@');
  const rows = emailCategories.map(({ key, type: category, name, description }) => `
    <label>
      <span><strong>${name}</strong>${category === type ? '<small>This email</small>' : ''}
        <span class="description">${description}</span>
      </span>
      <input type="hidden" name="previous_${key}" value="${preferences[key] ? 'on' : 'off'}">
      <input type="checkbox" role="switch" name="${key}" aria-label="${name}" ${preferences[key] ? 'checked' : ''}>
    </label>`).join('');
  const notice = Object.values(preferences).some(Boolean)
    ? 'Your email preferences have been saved.'
    : 'You’re unsubscribed from all optional emails.';

  return customerPage({
    branding,
    title: 'Email preferences',
    icon: saved ? 'saved' : 'mail',
    message: `Choose which emails to receive at ${address}.`,
    css: `
      p[role=status] { margin-top: 16px; padding: 12px; background: #d6f5d0; color: #14532d; border-radius: 14px }
      label { display: flex; align-items: center; justify-content: space-between; gap: 14px; padding: 13px 0;
        border-top: 1px solid var(--line); cursor: pointer }
      small { display: inline-block; margin-left: 8px; padding: 2px 8px; font-size: 11px;
        border-radius: 12px; background: #eedcff; color: #5032a4 }
      .description { display: block; margin-top: 2px; font-size: 12.5px; color: var(--muted) }
      input[type=checkbox] { appearance: none; cursor: pointer; margin: 0; flex: 0 0 46px; height: 26px;
        border: 0; border-radius: 20px; background: #767b8d; padding: 3px }
      input:checked { background: #6743c4 }
      input::before { content: ""; display: block; width: 20px; height: 20px; border-radius: 50%; background: white }
      input:checked::before { transform: translateX(20px) }
      @media (forced-colors: active) { input[type=checkbox] { appearance: auto } input::before { display: none } }
      button[value=all] { margin-top: 6px; color: var(--red); background: transparent; font-size: 13px }
      button[value=all]:hover { background: var(--surface) }
      .note { margin-top: 6px }`,
    content: `
      ${saved ? `<p role="status">${notice}</p>` : ''}
      <form method="post" action="/api/email/unsubscribe/preferences">
        <input type="hidden" name="token" value="${escapeEmailHtml(token)}">
        ${rows}
        <button name="action" value="save">Save preferences</button>
        <button name="action" value="all">Unsubscribe from all optional emails</button>
      </form>
      <p class="note">Essential emails such as receipts and account alerts are unaffected.</p>`,
  });
}

export function preferencesError(message: string) {
  return customerPage({ title: 'Email preferences unavailable', message });
}
