import { escapeHtml, accountAppName, taskyButton, taskyDetails, taskyNote } from './taskyEmail';
import { renderPlatformEmail } from './platformEmail';

const deletionFooter = 'Didn\u2019t request this? Contact support right away.';

export function deletionRequestedEmail(scheduledPurgeAt: Date, gracePeriodDays: number) {
  const dateStr = scheduledPurgeAt.toLocaleDateString('en-US', {
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });
  const appName = accountAppName();
  const baseUrl = process.env.BASE_URL || process.env.FRONTEND_URL || 'https://web.zendwise.work';
  return renderPlatformEmail({
    appName,
    baseUrl,
    title: 'Your account is scheduled for deletion',
    preheader: `Your account and all its data will be deleted on ${dateStr}. You can still cancel.`,
    tone: 'pink',
    eyebrow: 'Deletion scheduled',
    heading: 'Your account is scheduled for deletion',
    intro: 'We received a request to delete your account. Your subscription will cancel at the end of the current billing period, and every active session has been signed out.',
    body: [
      taskyDetails([{ label: 'Permanent deletion on', value: dateStr }]),
      taskyNote(
        'yellow',
        `Changed your mind? You have ${gracePeriodDays} days.`,
        'Sign back in and choose <strong>Cancel deletion</strong>.',
      ),
      '<div style="height:8px;line-height:8px;font-size:0;">&nbsp;</div>',
      taskyButton('Sign in to cancel', `${baseUrl}/auth`),
    ].join('\n'),
    signoff: `<strong style="color:#14151c;">The ${escapeHtml(appName)} Team</strong>`,
    footer: deletionFooter,
  }, [
    `Your ${appName} account is scheduled for deletion on ${dateStr}.`,
    'Your subscription will cancel at the end of this billing period. All active sessions have been signed out.',
    `To cancel deletion within ${gracePeriodDays} days, sign in and choose “Cancel deletion”: ${baseUrl}/auth`,
    deletionFooter,
  ].join('\n\n'));
}

export function deletionCancelledEmail() {
  const appName = accountAppName();
  return renderPlatformEmail({
    appName,
    title: 'Your account deletion was cancelled',
    preheader: 'Good news: your account is fully active again.',
    tone: 'green',
    eyebrow: 'Deletion cancelled',
    heading: 'Welcome back, your account is safe',
    intro: 'The pending deletion of your account has been cancelled. Everything is fully active again, exactly as you left it.',
    body: '',
    signoff: `<strong style="color:#14151c;">The ${escapeHtml(appName)} Team</strong>`,
    footer: deletionFooter,
  }, [
    `Your ${appName} account deletion was cancelled.`,
    'Your account is fully active again.',
    deletionFooter,
  ].join('\n\n'));
}

export function deletionCompletedEmail(accountName: string) {
  const appName = accountAppName();
  return renderPlatformEmail({
    appName,
    title: 'Your account has been permanently deleted',
    preheader: `${accountName} and all its data have been deleted.`,
    tone: 'lilac',
    eyebrow: 'Account deleted',
    heading: 'Your account has been deleted',
    intro: `This confirms that <strong style="color:#14151c;">${escapeHtml(accountName)}</strong> and all of its data have been permanently removed from our systems.`,
    body: '',
    signoff: `Thank you for being part of ${escapeHtml(appName)}.<br><strong style="color:#14151c;">The ${escapeHtml(appName)} Team</strong>`,
    footer: deletionFooter,
  }, [
    `Your ${appName} account has been permanently deleted.`,
    `We removed ${accountName} and all of its data from our systems.`,
    deletionFooter,
  ].join('\n\n'));
}
