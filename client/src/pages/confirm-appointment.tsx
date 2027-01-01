import { useTranslation } from "react-i18next";
import { useState, useEffect } from "react";
import { useRoute } from "wouter";
import { CalendarCheck, CheckCircle, Link2Off, Loader2 } from "lucide-react";
import type { EmailFrameDesign } from "@shared/emailFrame";
import { CustomerShell } from "@/components/CustomerShell";
import { StatePanel } from "@/components/TaskyStandalone";
import { AppointmentQRCode } from "@/components/appointments/AppointmentQRCode";

interface AppointmentData {
  id: string;
  title: string;
  description?: string;
  appointmentDate: string;
  duration: number;
  location?: string;
  serviceType?: string;
  status: string;
  customer: {
    email: string;
    firstName?: string;
    lastName?: string;
  };
}

export default function ConfirmAppointmentPage() {
  const { t } = useTranslation();
  const [, params] = useRoute("/confirm-appointment/:id");
  const [appointment, setAppointment] = useState<AppointmentData | null>(null);
  const [viewPath, setViewPath] = useState<string | null>(null);
  const [branding, setBranding] = useState<EmailFrameDesign | null>(null);
  const [loading, setLoading] = useState(true);
  const [confirming, setConfirming] = useState(false);
  const [confirmed, setConfirmed] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const appointmentId = params?.id;
  const urlParams = new URLSearchParams(window.location.search);
  const token = urlParams.get('token');

  useEffect(() => {
    if (!appointmentId || !token) {
      setBranding(null);
      setError('Invalid confirmation link');
      setLoading(false);
      return;
    }

    fetchAppointment();
  }, [appointmentId, token]);

  const fetchAppointment = async () => {
    try {
      setLoading(true);
      setError(null);
      setBranding(null);
      setConfirmed(false);
      const response = await fetch(`/api/appointments/${appointmentId}?token=${encodeURIComponent(token ?? "")}`);
      
      if (!response.ok) {
        throw new Error('This link is invalid or has expired.');
      }
      
      const data = await response.json();
      setAppointment(data.appointment);
      setViewPath(data.viewPath);
      setBranding(data.branding);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load the details.');
    } finally {
      setLoading(false);
    }
  };

  const handleConfirm = async () => {
    if (!appointmentId || !token) return;
    
    try {
      setConfirming(true);
      const response = await fetch(`/api/appointments/${appointmentId}/confirm`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ token }),
      });

      if (!response.ok) {
        throw new Error('Could not confirm. Please try again.');
      }

      setConfirmed(true);
      if (appointment) {
        setAppointment({ ...appointment, status: 'confirmed' });
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not confirm. Please try again.');
    } finally {
      setConfirming(false);
    }
  };

  const formatDateTime = (dateString: string) => {
    const date = new Date(dateString);
    return date.toLocaleDateString('en-US', {
      weekday: 'long',
      year: 'numeric',
      month: 'long',
      day: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
      hour12: true
    });
  };

  if (loading) {
    return (
      <CustomerShell>
        <StatePanel tone="lilac" icon={<Loader2 className="animate-spin" />} title="Loading appointment" />
      </CustomerShell>
    );
  }

  if (error || !appointment) {
    return (
      <CustomerShell branding={branding}>
        <StatePanel tone="pink" icon={<Link2Off />} title="Appointment unavailable"
          text={error || "The requested details could not be found."}>
          <button className="nl-btn" onClick={() => window.close()}>Close</button>
        </StatePanel>
      </CustomerShell>
    );
  }

  const isConfirmed = appointment.status === "confirmed";
  const name = [appointment.customer?.firstName, appointment.customer?.lastName].filter(Boolean).join(" ");
  return (
    <CustomerShell branding={branding}>
      <StatePanel tone={isConfirmed ? "green" : "lilac"} icon={<CalendarCheck />}
        title={isConfirmed ? "Appointment confirmed" : t("reminders.actions.confirm")}
        text={confirmed ? "Thank you for confirming. You will receive a confirmation email shortly."
          : isConfirmed ? "Your appointment is already confirmed." : "Please review the details below."}>
        <div className="rounded-2xl bg-[var(--nl-surface)] p-4 space-y-2 [overflow-wrap:anywhere]">
          <strong>{appointment.title}</strong>
          {appointment.description && <p>{appointment.description}</p>}
          <dl className="space-y-2">
            <div><dt>Status</dt><dd className="capitalize">{appointment.status}</dd></div>
            <div><dt>Date and time</dt><dd>{formatDateTime(appointment.appointmentDate)}</dd></div>
            <div><dt>Duration</dt><dd>{appointment.duration} minutes</dd></div>
            {appointment.location && <div><dt>Location</dt><dd>{appointment.location}</dd></div>}
            {appointment.serviceType && <div><dt>Service</dt><dd>{appointment.serviceType}</dd></div>}
            {appointment.customer && (
              <div>
                <dt>Contact</dt>
                <dd>{name && <>{name}<br /></>}{appointment.customer.email}</dd>
              </div>
            )}
          </dl>
        </div>
        {appointment.status === "scheduled" && !confirmed && (
          <button onClick={handleConfirm} disabled={confirming} className="nl-btn nl-primary">
            {confirming ? <><Loader2 className="h-4 w-4 animate-spin" />Confirming…</>
              : <><CheckCircle className="h-4 w-4" />{t("reminders.actions.confirm")}</>}
          </button>
        )}
        {viewPath && <AppointmentQRCode viewPath={viewPath} />}
        <button className="nl-btn" onClick={() => window.close()}>Close</button>
        <p className="text-center text-xs text-[var(--nl-muted)]">Need to reschedule or have questions? Please contact us directly.</p>
      </StatePanel>
    </CustomerShell>
  );
}
