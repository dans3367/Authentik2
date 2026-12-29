import { useTranslation } from "react-i18next";
import { CalendarIllustration } from "@/components/appointments/CalendarIllustration";
import "@/components/newsletter/newsletter.css";
import "@/components/audience.css";
import "@/components/appointments/appointment-dialogs.css";
import "./appointment-public.css";
import { useState, useEffect } from "react";
import { useRoute } from "wouter";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { 
  CheckCircle, 
  XCircle, 
  Calendar, 
  Clock, 
  MapPin, 
  User,
  AlertTriangle,
  Loader2
} from "lucide-react";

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
  const [loading, setLoading] = useState(true);
  const [confirming, setConfirming] = useState(false);
  const [confirmed, setConfirmed] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const appointmentId = params?.id;
  const urlParams = new URLSearchParams(window.location.search);
  const token = urlParams.get('token');

  useEffect(() => {
    if (!appointmentId || !token) {
      setError('Invalid confirmation link');
      setLoading(false);
      return;
    }

    fetchAppointment();
  }, [appointmentId, token]);

  const fetchAppointment = async () => {
    try {
      setLoading(true);
      const response = await fetch(`/api/appointments/${appointmentId}?token=${token}`);
      
      if (!response.ok) {
        throw new Error('This link is invalid or has expired.');
      }
      
      const data = await response.json();
      setAppointment(data.appointment);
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

  const getCustomerName = (customer: AppointmentData['customer']) => {
    if (customer.firstName && customer.lastName) {
      return `${customer.firstName} ${customer.lastName}`;
    } else if (customer.firstName) {
      return customer.firstName;
    } else if (customer.lastName) {
      return customer.lastName;
    }
    return customer.email;
  };

  if (loading) {
    return (
      <main className="newsletter-shell ap-public ap-centered">
        <Card className="w-full max-w-md">
          <CardContent className="p-8 text-center">
            <Loader2 className="h-8 w-8 animate-spin mx-auto mb-4 text-blue-600" />
            <p className="text-muted-foreground">Loading details...</p>
          </CardContent>
        </Card>
      </main>
    );
  }

  if (error) {
    return (
      <main className="newsletter-shell ap-public ap-centered">
        <Card className="w-full max-w-md">
          <CardContent className="p-8 text-center">
            <XCircle className="h-16 w-16 text-red-500 mx-auto mb-4" />
            <h2 className="text-xl font-semibold text-foreground mb-2">Invalid Link</h2>
            <p className="text-muted-foreground mb-6">{error}</p>
            <Button onClick={() => window.close()} variant="outline">
              Close
            </Button>
          </CardContent>
        </Card>
      </main>
    );
  }

  if (!appointment) {
    return (
      <main className="newsletter-shell ap-public ap-centered">
        <Card className="w-full max-w-md">
          <CardContent className="p-8 text-center">
            <AlertTriangle className="h-16 w-16 text-yellow-500 mx-auto mb-4" />
            <h2 className="text-xl font-semibold text-foreground mb-2">Link Unavailable</h2>
            <p className="text-muted-foreground mb-6">
              The requested details could not be found.
            </p>
            <Button onClick={() => window.close()} variant="outline">
              Close
            </Button>
          </CardContent>
        </Card>
      </main>
    );
  }

  return (
    <main className="newsletter-shell ap-public">
      <div className="container mx-auto px-4 py-8">
        <div className="max-w-2xl mx-auto">
          {/* Header */}
          <div className="text-center mb-8">
            <h1 className="text-3xl font-bold text-foreground mb-2">
              {t("reminders.actions.confirm")} <CalendarIllustration />
            </h1>
            <p className="text-muted-foreground">
              {appointment.status === "confirmed" ? "You’re confirmed." : "Please review and confirm the details below."}
            </p>
          </div>

          {/* Confirmation Success */}
          {confirmed && (
            <Card className="mb-6 ap-confirmed">
              <CardContent className="p-6">
                <div className="flex items-center gap-3">
                  <CheckCircle className="h-6 w-6 text-green-600 dark:text-green-300" />
                  <div>
                    <h3 className="font-semibold text-green-800 dark:text-green-200">
                      Confirmed!
                    </h3>
                    <p className="text-green-700 dark:text-green-200">
                      Thank you for confirming. You will receive a confirmation email shortly.
                    </p>
                  </div>
                </div>
              </CardContent>
            </Card>
          )}

          {/* Appointment Details */}
          <Card className="mb-6">
            <CardHeader>
              <div className="flex flex-wrap gap-3 items-center justify-between">
                <CardTitle className="flex items-center gap-2 text-xl font-extrabold">
                  <Calendar className="h-5 w-5" />
                  {t("reminders.details.title")}
                </CardTitle>
                <Badge className="ap-confirm-status" data-status={appointment.status}>
                  {appointment.status.charAt(0).toUpperCase() + appointment.status.slice(1)}
                </Badge>
              </div>
            </CardHeader>
            <CardContent className="space-y-6">
              {/* Title and Description */}
              <div>
                <h3 className="text-lg font-semibold text-foreground mb-1">
                  {appointment.title}
                </h3>
                {appointment.description && (
                  <p className="text-muted-foreground">{appointment.description}</p>
                )}
              </div>

              <Separator />

              {/* Appointment Details Grid */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="flex items-center gap-3">
                  <Calendar className="h-5 w-5 text-muted-foreground" />
                  <div>
                    <p className="text-sm text-muted-foreground">Date & Time</p>
                    <p className="font-medium">{formatDateTime(appointment.appointmentDate)}</p>
                  </div>
                </div>

                <div className="flex items-center gap-3">
                  <Clock className="h-5 w-5 text-muted-foreground" />
                  <div>
                    <p className="text-sm text-muted-foreground">Duration</p>
                    <p className="font-medium">{appointment.duration} minutes</p>
                  </div>
                </div>

                {appointment.location && (
                  <div className="flex items-center gap-3">
                    <MapPin className="h-5 w-5 text-muted-foreground" />
                    <div>
                      <p className="text-sm text-muted-foreground">Location</p>
                      <p className="font-medium">{appointment.location}</p>
                    </div>
                  </div>
                )}

                {appointment.serviceType && (
                  <div className="flex items-center gap-3">
                    <User className="h-5 w-5 text-muted-foreground" />
                    <div>
                      <p className="text-sm text-muted-foreground">Service Type</p>
                      <p className="font-medium">{appointment.serviceType}</p>
                    </div>
                  </div>
                )}
              </div>

              <Separator />

              {/* Customer Information */}
              <div>
                <h4 className="font-medium text-foreground mb-2">Contact Information</h4>
                <div className="bg-muted rounded-2xl p-3">
                  <p className="font-medium">{getCustomerName(appointment.customer)}</p>
                  <p className="text-muted-foreground">{appointment.customer.email}</p>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Action Buttons */}
          <div className="flex flex-col sm:flex-row gap-3">
            {appointment.status === 'scheduled' && !confirmed && (
              <Button 
                onClick={handleConfirm}
                disabled={confirming}
                className="flex-1"
                size="lg"
              >
                {confirming ? (
                  <>
                    <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                    Confirming...
                  </>
                ) : (
                  <>
                    <CheckCircle className="h-4 w-4 mr-2" />
                    {t("reminders.actions.confirm")}
                  </>
                )}
              </Button>
            )}
            
            {appointment.status === 'confirmed' && (
              <Button disabled className="flex-1" size="lg">
                <CheckCircle className="h-4 w-4 mr-2" />
                Already Confirmed
              </Button>
            )}

            <Button 
              variant="outline" 
              onClick={() => window.close()}
              className="flex-1 sm:flex-none"
              size="lg"
            >
              Close
            </Button>
          </div>

          {/* Help Text */}
          <div className="mt-8 text-center">
            <p className="text-sm text-muted-foreground">
              Need to reschedule or have questions? Please contact us directly.
            </p>
          </div>
        </div>
      </div>
    </main>
  );
}
