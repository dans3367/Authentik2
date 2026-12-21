/** Sends yearly contact emails that are due. Checks every 5 minutes. */

import { sendDueYearlyContacts } from '../services/yearlyContact';

const FIVE_MINUTES = 5 * 60 * 1000;

let timer: NodeJS.Timeout | null = null;
let running = false;

async function tick() {
  if (running) return;
  running = true;
  try {
    await sendDueYearlyContacts();
  } catch (error) {
    console.error('[Yearly contact] Worker error:', error);
  } finally {
    running = false;
  }
}

export function startYearlyContactWorker(): void {
  if (timer) return;
  timer = setInterval(tick, FIVE_MINUTES);
  timer.unref();
}

export function stopYearlyContactWorker(): void {
  if (timer) clearInterval(timer);
  timer = null;
}
