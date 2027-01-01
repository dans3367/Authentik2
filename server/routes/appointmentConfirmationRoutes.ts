import { escapeEmailHtml as escape } from '@shared/emailFrame';
import { fetchCustomerHeader } from '../utils/newsletterEmailWrapper';
import { customerPage } from '../utils/customerPage';
import { appointmentViewPath } from '../utils/appointmentShare';
import { Router, Request, Response } from 'express';
import { db } from '../db';
import { appointments, emailContacts } from '@shared/schema';
import { eq, and } from 'drizzle-orm';
import { publicTokenRateLimiter } from '../middleware/security';

const router = Router();

const LOCKOUT_MINUTES = 5;

/**
 * Checks if an appointment status change is allowed.
 * Returns null if allowed, or an error object { title, message } if blocked.
 */
function checkStatusChangeLock(appointment: { appointmentDate: Date; confirmationReceivedAt: Date | null; confirmationReceived: boolean | null }): { title: string; message: string } | null {
  const now = new Date();

  // Block if appointment time has already passed
  const appointmentTime = new Date(appointment.appointmentDate);
  if (appointmentTime <= now) {
    return {
      title: 'Appointment Has Passed',
      message: 'This appointment has already occurred. Status changes are no longer allowed.'
    };
  }

  // Block if status was already changed within the lockout window
  if (appointment.confirmationReceived && appointment.confirmationReceivedAt) {
    const confirmedAt = new Date(appointment.confirmationReceivedAt);
    const lockoutExpiry = new Date(confirmedAt.getTime() + LOCKOUT_MINUTES * 60 * 1000);
    if (now >= lockoutExpiry) {
      return {
        title: 'Change Window Expired',
        message: `Your response was already recorded more than ${LOCKOUT_MINUTES} minutes ago. Status changes are no longer allowed.`
      };
    }
  }

  return null;
}

function cancellationForm(token: string, name: string) {
  return `
    <form id="formView">
      <label for="reason">Reason for cancellation <span>(optional)</span></label>
      <textarea id="reason" maxlength="500" rows="3" aria-describedby="count" placeholder="Let us know why you can’t make it"></textarea>
      <p id="count"><span id="charCount">0</span>/500 characters</p>
      <input type="hidden" id="confirmToken" value="${escape(token)}">
      <button type="submit" id="submitBtn">Confirm cancellation</button>
      <p role="alert" id="errorMsg"></p>
    </form>
    <div id="successView" hidden>
      <p class="note">Please contact us if you’d like to reschedule.</p>
      <p class="note" id="timestampText"></p>
    </div>
    <script>
      const form = document.getElementById('formView');
      const reason = document.getElementById('reason');
      const button = document.getElementById('submitBtn');
      const error = document.getElementById('errorMsg');
      reason.addEventListener('input', () => {
        document.getElementById('charCount').textContent = reason.value.length;
      });
      form.addEventListener('submit', async event => {
        event.preventDefault();
        button.disabled = true;
        button.textContent = 'Submitting…';
        error.textContent = '';
        try {
          const response = await fetch(location.pathname, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ token: document.getElementById('confirmToken').value, reason: reason.value.trim() })
          });
          const data = await response.json();
          if (!response.ok || !data.success) {
            error.textContent = data.error || 'Unable to cancel. Please try again.';
            return;
          }
          form.hidden = true;
          document.title = 'Appointment cancelled';
          document.querySelector('h1').textContent = document.title;
          document.querySelector('.message').textContent = document.getElementById('successMessage').textContent;
          document.getElementById('timestampText').textContent = 'Recorded on ' + new Date().toLocaleString('en-US');
          document.getElementById('successView').hidden = false;
          document.querySelector('h1').setAttribute('tabindex', '-1');
          document.querySelector('h1').focus();
        } catch {
          error.textContent = 'Unable to cancel. Please try again.';
        } finally {
          button.disabled = false;
          button.textContent = 'Confirm cancellation';
        }
      });
    </script>
    <span id="successMessage" hidden>Thank you for letting us know, ${escape(name)}. Your appointment has been cancelled.</span>`;
}

const appointmentCss = `
  dl { margin: 20px 0 0; padding: 8px 16px; background: var(--surface); border-radius: 16px; text-align: left }
  dl div { display: flex; justify-content: space-between; gap: 14px; padding: 10px 0 }
  dl div + div { border-top: 1px solid var(--line) }
  dt, label span, #count { color: var(--muted); font-weight: 500 }
  dd { text-align: right; margin: 0; font-weight: 700 }
  label { font-weight: 700 }
  textarea { display: block; width: 100%; padding: 12px; border: 1px solid var(--line); margin-top: 8px;
    border-radius: 14px; resize: vertical; background: var(--panel); color: var(--ink); font: inherit }
  #count { text-align: right; font-size: 12px; margin-top: 4px }
  #errorMsg:not(:empty) { margin-top: 10px; color: var(--red) }
  button { background: #b22349; color: white }
  .view-link { display: inline-block; margin-top: 18px; padding: 12px 20px; border-radius: 24px;
    background: var(--ink); color: var(--panel); font-weight: 700; text-decoration: none }
  @media (max-width: 400px) { dl div { display: block } dd { text-align: left } }
`;

// Both reminder links validate the same token. Only the confirm link changes status on GET.
function appointmentPage(action: 'confirm' | 'decline') {
  return async (req: Request, res: Response) => {
    res.set('Cache-Control', 'no-store');
    let branding = null;
    try {
      const appointmentId = req.params.id;
      const token = req.query.token;
      if (typeof token !== 'string' || !token) {
        return res.status(400).send(customerPage({
          title: 'Invalid link',
          message: 'Please use the link from your appointment reminder email.',
        }));
      }

      const match = and(eq(appointments.id, appointmentId), eq(appointments.confirmationToken, token));
      const [row] = await db.select({
        appointment: appointments,
        customer: { firstName: emailContacts.firstName, lastName: emailContacts.lastName },
      }).from(appointments)
        .leftJoin(emailContacts, and(eq(appointments.customerId, emailContacts.id), eq(appointments.tenantId, emailContacts.tenantId)))
        .where(match).limit(1);

      if (!row) {
        return res.status(404).send(customerPage({
          title: 'Appointment not found',
          message: 'The appointment may have been cancelled or the link may be invalid.',
        }));
      }

      const { appointment, customer } = row;
      const lock = checkStatusChangeLock(appointment);
      const confirming = action === 'confirm';
      const already = appointment.confirmationReceived && appointment.status === (confirming ? 'confirmed' : 'cancelled');
      if (!lock && confirming && !already) {
        await db.update(appointments).set({
          status: 'confirmed',
          confirmationReceived: true,
          confirmationReceivedAt: new Date(),
          statusChangedBy: 'Customer',
          updatedAt: new Date(),
        }).where(match);
        console.log(`✅ Appointment ${appointmentId} confirmed by customer`);
      }

      branding = await fetchCustomerHeader(appointment.tenantId);
      const viewPath = confirming && appointmentViewPath(appointment);
      const viewLink = viewPath ? `<a class="view-link" href="${escape(viewPath)}">View appointment &amp; QR code</a>` : '';
      if (lock) {
        return res.status(403).send(customerPage({
          ...lock, branding, icon: 'locked', css: appointmentCss,
          content: viewLink + '<p class="note">Please contact us directly if you need to make changes.</p>',
        }));
      }

      const name = customer?.firstName ? [customer.firstName, customer.lastName].filter(Boolean).join(' ') : 'Valued Customer';
      const date = new Date(appointment.appointmentDate);
      const details = `<dl>
        <div><dt>Appointment</dt><dd>${escape(appointment.title)}</dd></div>
        <div><dt>Date</dt><dd>${date.toLocaleDateString('en-US', { dateStyle: 'full' })}</dd></div>
        <div><dt>Time</dt><dd>${date.toLocaleTimeString('en-US', { timeStyle: 'short' })}</dd></div>
        ${appointment.location ? `<div><dt>Location</dt><dd>${escape(appointment.location)}</dd></div>` : ''}
        ${appointment.duration ? `<div><dt>Duration</dt><dd>${appointment.duration} minutes</dd></div>` : ''}
      </dl>`;

      if (confirming) {
        return res.send(customerPage({
          branding, icon: 'confirmed', css: appointmentCss,
          title: already ? 'Already confirmed' : 'Appointment confirmed!',
          message: already ? `Hi ${name}, your appointment is already confirmed.` : `Thank you, ${name}! We look forward to seeing you.`,
          content: details + viewLink + `<p class="note">Please contact us directly if you need to make changes.</p>
            ${already ? '' : `<p class="note">Recorded on ${new Date().toLocaleString('en-US')}</p>`}`,
        }));
      }

      return res.send(customerPage({
        branding, icon: 'cancel', css: appointmentCss,
        title: already ? 'Already cancelled' : 'Cancel appointment',
        message: already ? `Hi ${name}, this appointment was already cancelled.` : `Hi ${name}, please review the details before cancelling.`,
        content: details + (already
          ? '<p class="note">Please contact us if you’d like to reschedule.</p>'
          : cancellationForm(token, name)),
      }));
    } catch (error) {
      console.error('Error loading appointment response:', error);
      return res.status(500).send(customerPage({
        branding, title: 'Appointment unavailable', message: 'Please try again or contact us directly.',
      }));
    }
  };
}

router.get('/:id/confirm', publicTokenRateLimiter, appointmentPage('confirm'));
router.get('/:id/decline', publicTokenRateLimiter, appointmentPage('decline'));

// POST /api/appointments/:id/decline - Submit decline with reason
// Security: Requires valid confirmationToken in request body
router.post('/:id/decline', publicTokenRateLimiter, async (req: Request, res: Response) => {
  try {
    const appointmentId = req.params.id;
    const { token, reason } = req.body;

    if (!token) {
      return res.status(400).json({ success: false, error: 'Missing confirmation token' });
    }

    // Sanitize reason: trim, limit to 500 chars
    const sanitizedReason = typeof reason === 'string' ? reason.trim().slice(0, 500) : null;

    // Fetch appointment validating the token
    const appointmentData = await db
      .select({
        appointment: appointments,
        customer: {
          firstName: emailContacts.firstName,
          lastName: emailContacts.lastName,
          email: emailContacts.email,
        }
      })
      .from(appointments)
      .leftJoin(emailContacts, eq(appointments.customerId, emailContacts.id))
      .where(and(
        eq(appointments.id, appointmentId),
        eq(appointments.confirmationToken, token)
      ))
      .limit(1);

    if (appointmentData.length === 0) {
      return res.status(404).json({ success: false, error: 'Appointment not found or invalid token' });
    }

    const { appointment } = appointmentData[0];

    // Block if appointment time has passed or lockout window expired
    const postDeclineLock = checkStatusChangeLock(appointment);
    if (postDeclineLock) {
      return res.status(403).json({ success: false, error: postDeclineLock.message });
    }

    // Idempotency: if already cancelled, still return success
    if (appointment.status === 'cancelled' && appointment.confirmationReceived) {
      return res.json({ success: true, alreadyCancelled: true });
    }

    // Update appointment status to cancelled with the decline reason
    await db
      .update(appointments)
      .set({
        status: 'cancelled',
        confirmationReceived: true,
        confirmationReceivedAt: new Date(),
        statusChangedBy: 'Customer',
        declineReason: sanitizedReason || null,
        updatedAt: new Date(),
      })
      .where(and(
        eq(appointments.id, appointmentId),
        eq(appointments.confirmationToken, token)
      ));

    console.log(`❌ Appointment ${appointmentId} declined by customer${sanitizedReason ? ` (reason: ${sanitizedReason})` : ''}`);

    return res.json({ success: true });
  } catch (error) {
    console.error('Error declining appointment:', error);
    return res.status(500).json({ success: false, error: 'Failed to cancel appointment' });
  }
});

export default router;
