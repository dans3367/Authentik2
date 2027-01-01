import { createHmac, timingSafeEqual } from 'node:crypto';
import type { Appointment } from '@shared/schema';
import { getAuthSecret } from '../auth';

type ShareableAppointment = Pick<Appointment,
  'id' | 'tenantId' | 'customerId' | 'confirmationToken' | 'appointmentDate' | 'duration'>;

// Bind the link to the customer, but keep it working through a reschedule.
// A reminder token can change status and must never appear in the shared URL.
function viewToken(appointment: ShareableAppointment) {
  const { id, tenantId, customerId, confirmationToken, appointmentDate, duration } = appointment;
  const end = appointmentDate.getTime() + (duration ?? 60) * 60_000;
  if (Date.now() >= end + 24 * 60 * 60_000) return null;
  return createHmac('sha256', getAuthSecret())
    .update(JSON.stringify(['appointment-view-v1', tenantId, id, customerId, confirmationToken]))
    .digest('base64url');
}

export function appointmentViewPath(appointment: ShareableAppointment) {
  const token = viewToken(appointment);
  // Fragments stay out of request URLs, access logs and referrers.
  return token ? `/book/view/${encodeURIComponent(appointment.id)}#${token}` : null;
}

export function canViewAppointment(appointment: ShareableAppointment, token: string) {
  const expected = viewToken(appointment);
  return !!expected && /^[\w-]{43}$/.test(token) && timingSafeEqual(Buffer.from(token), Buffer.from(expected));
}
