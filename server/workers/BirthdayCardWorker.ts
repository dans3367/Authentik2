/** Sends birthday cards that are due. Checks every 10 minutes. */

import { sendDueBirthdayCards } from '../services/birthdayCards';

const TEN_MINUTES = 10 * 60 * 1000;

let timer: NodeJS.Timeout | null = null;
let running = false;

/** A development server may hold real customers, so it only sends when asked to. */
export function birthdayCardsEnabled(env: NodeJS.ProcessEnv = process.env) {
  if (env.BIRTHDAY_DAILY_SEND) return env.BIRTHDAY_DAILY_SEND === 'true';
  return env.NODE_ENV === 'production';
}

async function tick() {
  if (running) return;
  running = true;
  try {
    await sendDueBirthdayCards();
  } catch (error) {
    console.error('[Birthday cards] Worker error:', error);
  } finally {
    running = false;
  }
}

export function startBirthdayCardWorker(): void {
  if (timer) return;
  if (!birthdayCardsEnabled()) {
    console.log('[Birthday cards] Daily sending is off here. Set BIRTHDAY_DAILY_SEND=true to turn it on.');
    return;
  }
  timer = setInterval(tick, TEN_MINUTES);
  timer.unref();
}

export function stopBirthdayCardWorker(): void {
  if (timer) clearInterval(timer);
  timer = null;
}
