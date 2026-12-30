import { useState, useEffect, type FormEvent } from "react";
import { format } from "date-fns";
import { CalendarIcon, Gift, PartyPopper, Mail, Sparkles, CheckCircle2, Link2Off, Loader2, Cake, ShieldCheck } from "lucide-react";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { StatePanel } from "@/components/TaskyStandalone";
import { CustomerShell } from "@/components/CustomerShell";
import type { EmailFrameDesign } from "@shared/emailFrame";
import "./update-profile.css";

/**
 * /update-profile?token=…: the public page a contact reaches from a birthday invitation
 * email. It needs no sign-in; the token names the contact and the shop.
 */

const PERKS = [
  { icon: Gift, text: "Exclusive birthday discounts", tone: "pink" },
  { icon: PartyPopper, text: "Special birthday promotions", tone: "peach" },
  { icon: Mail, text: "Personalized birthday messages", tone: "blue" },
  { icon: Sparkles, text: "Early access to birthday-themed content", tone: "lilac" },
] as const;

const EARLIEST_BIRTHDAY = new Date(1900, 0, 1);

interface Contact {
  id: string;
  email: string;
  firstName: string | null;
  lastName: string | null;
  birthday: string | null;
}

export default function UpdateProfilePage() {
  const [profile, setProfile] = useState<{ contact: Contact; branding: EmailFrameDesign | null } | null>(null);
  const contact = profile?.contact;
  const [birthday, setBirthday] = useState<Date | undefined>(undefined);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [success, setSuccess] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pickerOpen, setPickerOpen] = useState(false);

  // Extract token from URL
  const urlParams = new URLSearchParams(window.location.search);
  const token = urlParams.get('token');

  useEffect(() => {
    if (!token) {
      setError('Invalid link - missing token');
      setLoading(false);
      return;
    }

    fetchContactInfo();
  }, [token]);

  const fetchContactInfo = async () => {
    try {
      const response = await fetch(`/api/profile-form?token=${encodeURIComponent(token ?? '')}`);
      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || 'Failed to load profile information');
      }

      setProfile(data);
      if (data.contact.birthday) {
        // Parse date as local to avoid timezone shifts
        const [year, month, day] = data.contact.birthday.split('-').map(Number);
        setBirthday(new Date(year, month - 1, day));
      }
    } catch (err: any) {
      setError(err.message || 'Failed to load profile information');
    } finally {
      setLoading(false);
    }
  };

  const pickBirthday = (date: Date | undefined) => {
    setBirthday(date);
    if (date) {
      setError(null);
      setPickerOpen(false);
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    
    if (!birthday) {
      setError('Please select your birthday');
      return;
    }

    setSubmitting(true);
    setError(null);

    try {
      const formattedBirthday = format(birthday, 'yyyy-MM-dd');
      
      const response = await fetch('/api/update-profile', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          token,
          birthday: formattedBirthday,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || 'Failed to update birthday');
      }

      setSuccess(true);
    } catch (err: any) {
      setError(err.message || 'Failed to update birthday');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <CustomerShell>
        <StatePanel tone="lilac" icon={<Loader2 className="animate-spin" />} title="Loading your invitation" text="Please wait..." testId="state-loading" />
      </CustomerShell>
    );
  }

  if (error && !contact) {
    return (
      <CustomerShell>
        <StatePanel tone="pink" icon={<Link2Off />} title="This link doesn't work" testId="state-invalid-link"
          text={<><span className="up-reason" data-testid="text-link-error">{error}</span> Links in birthday invitations expire after a while: ask the sender for a new invitation.</>}
        />
      </CustomerShell>
    );
  }

  if (success) {
    return (
      <CustomerShell branding={profile?.branding}>
        <StatePanel tone="green" icon={<CheckCircle2 />} title="Birthday added!" testId="state-success"
          text="Thank you! You'll now receive special offers and birthday surprises."
        >
          <p className="up-saved" data-testid="text-saved-birthday">
            <Cake className="h-4 w-4" aria-hidden />
            <span>Your birthday</span>
            <strong>{birthday && format(birthday, "MMMM d, yyyy")}</strong>
          </p>
        </StatePanel>
      </CustomerShell>
    );
  }

  const name = contact?.firstName
    ? `${contact.firstName}${contact.lastName ? ` ${contact.lastName}` : ""}`
    : contact?.email;

  return (
    <CustomerShell branding={profile?.branding}>
      <StatePanel
        tone="pink"
        icon={<Cake />}
        title={<>Add your <mark>birthday</mark></>}
        text={<span className="up-hello" data-testid="text-contact-greeting">
          Hi <strong>{name}</strong>! We'd love to send you special birthday offers and promotions.
        </span>}
        testId="state-add-birthday"
      >
        <form className="up-form" onSubmit={handleSubmit} noValidate>
          <div className="ts-field">
            <label id="birthday-label" htmlFor="birthday">Your birthday</label>
            <Popover open={pickerOpen} onOpenChange={setPickerOpen}>
              <PopoverTrigger asChild>
                <button
                  id="birthday"
                  type="button"
                  className="up-date"
                  data-empty={!birthday || undefined}
                  aria-labelledby="birthday-label birthday"
                  aria-invalid={!!error || undefined}
                  data-testid="button-pick-birthday"
                >
                  <CalendarIcon className="h-4 w-4" aria-hidden />
                  {birthday ? format(birthday, "PPP") : "Select your birthday"}
                </button>
              </PopoverTrigger>
              <PopoverContent className="up-pop w-auto p-0 border-0 bg-transparent shadow-none" align="start" sideOffset={8}>
                <Calendar
                  className="up-calendar"
                  selected={birthday}
                  onSelect={pickBirthday}
                  disabled={{ after: new Date(), before: EARLIEST_BIRTHDAY }}
                />
              </PopoverContent>
            </Popover>
          </div>

          {error && <p className="up-error" role="alert" data-testid="text-error">{error}</p>}

          <div className="up-perks">
            <p>What you'll receive</p>
            <ul>
              {PERKS.map(({ icon: Icon, text, tone }) => (
                <li key={text} data-tone={tone}>
                  <span aria-hidden><Icon className="h-4 w-4" /></span>
                  {text}
                </li>
              ))}
            </ul>
          </div>

          <button type="submit" className="nl-btn nl-primary" disabled={submitting || !birthday} aria-busy={submitting || undefined} data-testid="button-add-birthday">
            {submitting ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Adding birthday...
              </>
            ) : (
              <>
                <Cake className="h-4 w-4" />
                Add my birthday
              </>
            )}
          </button>
        </form>

        <p className="up-privacy">
          <ShieldCheck className="h-3.5 w-3.5" aria-hidden />
          Your privacy is important to us. We'll only use your birthday to send you special offers and birthday wishes.
        </p>
      </StatePanel>
    </CustomerShell>
  );
}
