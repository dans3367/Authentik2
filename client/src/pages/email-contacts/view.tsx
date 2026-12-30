import { acceptsBirthdays } from '@shared/emailPreferences';
import type { ReactNode } from "react";
import { useParams, useLocation } from "wouter";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import EmailActivityTimeline from "@/components/EmailActivityTimeline";
import SendEmailModal from "@/components/SendEmailModal";
import ScheduleEmailModal from "@/components/ScheduleEmailModal";
import ManageContactTagsModal from "@/components/ManageContactTagsModal";
import { usePermissions } from "@/hooks/usePermissions";
import { useTenantPlan } from "@/hooks/useTenantPlan";
import {
  ArrowLeft,
  Mail,
  Calendar,
  CheckCircle2,
  XCircle,
  AlertCircle,
  AlertTriangle as AlertTriangleIcon,
  Edit,
  Trash2,
  Tag,
  Users,
  UserCheck,
  Eye,
  Send,
  TrendingUp,
  Clock,
  ShieldAlert,
  Settings2,
  ExternalLink,
  Store,
  Languages,
  MousePointerClick,
  Loader2,
  History,
  Repeat,
  type LucideIcon,
} from "lucide-react";
import { TaskyPage } from "@/components/TaskyPage";
import { ContactIllustration } from "@/components/tasky-illustrations";
import { Panel, StatusPill, formatCustomField } from "./contact-ui";

interface Contact {
  id: string;
  email: string;
  firstName: string | null;
  lastName: string | null;
  status: "active" | "unsubscribed" | "bounced" | "pending" | "suppressed";
  tags: ContactTag[];
  lists: EmailList[];
  addedDate: Date;
  lastActivity?: Date | null;
  emailsSent: number;
  emailsOpened: number;
  // Additional consent tracking fields
  consentGiven: boolean;
  consentDate?: Date | null;
  consentMethod?: string | null;
  consentIpAddress?: string | null;
  preferredLanguage?: string | null;
  // Email preferences (segmented unsubscribe)
  prefMarketing?: boolean;
  prefCustomerEngagement?: boolean;
  prefBirthdays?: boolean | null;
  birthdayUnsubscribedAt?: string | null;
  prefNewsletters?: boolean;
  prefSurveysForms?: boolean;
  addedByUserId?: string | null;
  shopId?: string | null;
  shopName?: string | null;
  createdAt: Date;
  updatedAt: Date;
}

interface ContactTag {
  id: string;
  name: string;
  color: string;
}

interface EmailList {
  id: string;
  name: string;
  description?: string | null;
}

function ContactState({
  icon: Icon,
  title,
  children,
  onBack,
}: {
  icon: LucideIcon;
  title: string;
  children?: ReactNode;
  onBack: () => void;
}) {
  return (
    <TaskyPage title="Contact" illustration={<ContactIllustration />} className="contact-page">
      <div className="ct-empty" role="alert">
        <Icon size={34} />
        <h2>{title}</h2>
        {children}
        <button className="nl-btn" onClick={onBack}>
          <ArrowLeft size={16} />
          Back to Contacts
        </button>
      </div>
    </TaskyPage>
  );
}

export default function ViewContact() {
  const { id } = useParams();
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const { hasPermission, isLoading: permissionsLoading } = usePermissions();
  const { isLight } = useTenantPlan();
  const canEditContacts = !permissionsLoading && hasPermission('contacts.edit');

  // Get return URL from query parameters
  const urlParams = new URLSearchParams(window.location.search);
  const returnUrl = urlParams.get('return') || '/contacts';

  const { data: response, isLoading, error } = useQuery({
    queryKey: ['/api/email-contacts', id],
    queryFn: async () => {
      console.log(`Fetching contact with ID: ${id}`);
      const apiResponse = await apiRequest('GET', `/api/email-contacts/${id}`);

      if (!apiResponse.ok) {
        console.error('API response not ok:', apiResponse.status, apiResponse.statusText);
        throw new Error(`Failed to fetch contact: ${apiResponse.status} ${apiResponse.statusText}`);
      }

      const data = await apiResponse.json();
      console.log('API response for contact:', data);
      return data;
    },
    enabled: !!id,
    retry: (failureCount, error) => {
      console.log('Query retry attempt:', failureCount, error);
      return failureCount < 3;
    },
  });

  // Fetch real-time engagement statistics
  const { data: statsResponse, isLoading: statsLoading } = useQuery({
    queryKey: ['/api/email-contacts', id, 'stats'],
    queryFn: async () => {
      const apiResponse = await apiRequest('GET', `/api/email-contacts/${id}/stats`);
      const data = await apiResponse.json();
      console.log('API response for contact stats:', data);
      return data;
    },
    enabled: !!id,
  });

  // Global suppression check (bounced/spam complaints) for this email
  const emailForCheck = response?.contact?.email as string | undefined;
  const { data: bouncedCheck } = useQuery({
    queryKey: ['/api/bounced-emails/check', emailForCheck],
    enabled: !!emailForCheck,
    queryFn: async ({ queryKey }) => {
      const res = await apiRequest('GET', `/api/bounced-emails/check/${encodeURIComponent(String(queryKey[1]))}`);
      return res.json();
    },
  });

  // Fetch custom field values for this contact
  const { data: customFieldsData } = useQuery({
    queryKey: ['/api/email-contacts', id, 'custom-fields'],
    queryFn: async () => {
      const res = await apiRequest('GET', `/api/email-contacts/${id}/custom-fields`);
      return res.json();
    },
    enabled: !!id && !!response?.contact,
  });

  const customFields = customFieldsData?.customFields || [];

  // Extract contact from response - the API returns { contact: ... }
  const contact: Contact | undefined = response?.contact;
  const engagementStats = statsResponse?.stats;

  console.log('Processed contact data:', contact);
  console.log('Engagement stats:', engagementStats);

  // Delete contact mutation
  const deleteContactMutation = useMutation({
    mutationFn: async (contactId: string) => {
      const response = await apiRequest('DELETE', `/api/email-contacts/${contactId}`);
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/email-contacts'] });
      queryClient.invalidateQueries({ queryKey: ['/api/email-contacts-stats'] });
      queryClient.invalidateQueries({ queryKey: ['/api/email-contacts', id, 'stats'] });
      toast({
        title: "Success",
        description: "Contact deleted successfully",
      });
      setLocation(returnUrl);
    },
    onError: (error: any) => {
      const is403 = error instanceof Error && error.message?.startsWith('403:');
      toast({
        title: is403 ? "Permission Denied" : "Error",
        description: is403
          ? "You do not have permission to delete contacts. Contact your administrator to request access."
          : (error.message || "Failed to delete contact"),
        variant: "destructive",
      });
    },
  });

  // Handle contact delete
  const handleDeleteContact = () => {
    if (!contact) return;

    if (window.confirm('Are you sure you want to delete this contact? This action cannot be undone.')) {
      deleteContactMutation.mutate(contact.id);
    }
  };

  const getInitials = (firstName: string | null, lastName: string | null) => {
    const first = firstName?.[0] || '';
    const last = lastName?.[0] || '';
    return `${first}${last}`.toUpperCase() || '??';
  };

  const formatDate = (date: Date | string | null) => {
    if (!date) return 'Never';
    const dateObj = typeof date === 'string' ? new Date(date) : date;
    return dateObj.toLocaleDateString("en-US", {
      weekday: 'short',
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  const formatDateShort = (date: Date | string | null) => {
    if (!date) return 'Not set';
    const dateObj = typeof date === 'string' ? new Date(date) : date;
    return dateObj.toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric"
    });
  };

  const getEngagementRate = (sent: number, opened: number) => {
    if (sent === 0) return 0;
    return Math.round((opened / sent) * 100);
  };

  const getFullName = (contact: Contact) => {
    if (contact.firstName || contact.lastName) {
      return `${contact.firstName || ''} ${contact.lastName || ''}`.trim();
    }
    return contact.email?.split('@')[0] || 'Unknown Contact';
  };

  const handleEmailSent = () => {
    queryClient.invalidateQueries({ queryKey: ['/api/email-contacts'] });
    queryClient.invalidateQueries({ queryKey: ['/api/email-contacts', id] });
    queryClient.invalidateQueries({ queryKey: ['/api/email-contacts', id, 'stats'] });
  };

  // Debug logging
  console.log('ViewContact render:', {
    id,
    isLoading,
    error,
    contact,
    response,
    hasEmail: contact?.email,
    contactEmail: contact?.email,
    responseData: response,
    statsData: statsResponse
  });

  if (isLoading) {
    return (
      <TaskyPage title="Contact" illustration={<ContactIllustration />} className="contact-page">
        <div className="ct-empty" role="status">
          <Loader2 className="animate-spin" />
          Loading contact...
        </div>
      </TaskyPage>
    );
  }

  if (error) {
    console.error('Contact fetch error:', error);
    const is403 = error instanceof Error && error.message?.startsWith('403:');
    if (is403) {
      return (
        <ContactState icon={ShieldAlert} title="Permission Denied" onBack={() => setLocation(returnUrl)}>
          <p>You do not have permission to view this contact. Contact your administrator to request access.</p>
        </ContactState>
      );
    }
    return (
      <ContactState icon={AlertTriangleIcon} title="Error Loading Contact" onBack={() => setLocation(returnUrl)}>
        <p>There was an error loading the contact: {error.message || 'Unknown error'}</p>
      </ContactState>
    );
  }

  if (!contact) {
    console.log('Contact not found:', { contact, response, responseExists: !!response });
    return (
      <ContactState icon={Users} title="Contact Not Found" onBack={() => setLocation(returnUrl)}>
        <p>The contact you're looking for doesn't exist or you don't have permission to view it.</p>
        <p className="cv-muted">Contact ID: {id}</p>
      </ContactState>
    );
  }

  if (!contact.email) {
    console.log('Contact missing email:', { contact });
    return (
      <ContactState icon={AlertTriangleIcon} title="Invalid Contact Data" onBack={() => setLocation('/contacts')}>
        <p>This contact has missing or invalid email data.</p>
      </ContactState>
    );
  }

  // Guard against unsubscribed/bounced/suppressed contacts to prevent server 403s
  const isEmailSuppressed = contact.status === 'suppressed' || !!bouncedCheck?.isSuppressed || (!!bouncedCheck?.isBounced && bouncedCheck?.bounceType === 'suppressed');
  const isSendEmailDisabled = contact.status === 'unsubscribed' || contact.status === 'bounced' || !!bouncedCheck?.isBounced || isEmailSuppressed;

  const suppressedSinceFormatted = bouncedCheck?.suppressedSince
    ? new Date(bouncedCheck.suppressedSince).toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' })
    : null;

  const sendEmailDisabledReason = isSendEmailDisabled
    ? (isEmailSuppressed
      ? `This email has been suppressed${suppressedSinceFormatted ? ` since ${suppressedSinceFormatted}` : ''}${bouncedCheck?.suppressionReason ? ` due to: ${bouncedCheck.suppressionReason}` : ''}. No outgoing communication can be sent to this address.`
      : contact.status === 'bounced' || !!bouncedCheck?.isBounced
        ? "Cannot send email to a bounced contact."
        : "Cannot send email to an unsubscribed contact.")
    : undefined;

  const fullName = getFullName(contact);
  const isUnsubscribedOrBounced = contact.status === 'unsubscribed' || contact.status === 'bounced' || !!bouncedCheck?.isBounced;
  const stats = engagementStats ?? {
    emailsSent: contact.emailsSent || 0,
    emailsOpened: contact.emailsOpened || 0,
    openRate: getEngagementRate(contact.emailsSent || 0, contact.emailsOpened || 0),
    emailsClicked: 0,
    clickRate: 0,
    emailsBounced: 0,
    bounceRate: 0,
  };
  const metrics: { icon: LucideIcon; label: string; value: string; caption?: string }[] = [
    {
      icon: Send,
      label: "Emails Sent",
      value: Number(stats.emailsSent ?? 0).toLocaleString(),
      caption: stats.emailsBounced > 0 ? `${stats.emailsBounced} bounced · ${stats.bounceRate}% bounce rate` : undefined,
    },
    { icon: Eye, label: "Emails Opened", value: Number(stats.emailsOpened ?? 0).toLocaleString() },
    { icon: TrendingUp, label: "Open Rate", value: `${stats.openRate ?? 0}%` },
    {
      icon: MousePointerClick,
      label: "Emails Clicked",
      value: Number(stats.emailsClicked ?? 0).toLocaleString(),
      caption: stats.emailsClicked > 0 ? `${stats.clickRate}% click rate` : undefined,
    },
  ];
  const filledCustomFields = customFields.filter((cf: any) => cf.value !== null && cf.value !== '');
  const preferences = [
    { label: 'Marketing', value: contact.prefMarketing, desc: 'Promotions & offers' },
    { label: 'Birthdays', value: contact.status !== 'unsubscribed' && acceptsBirthdays(contact), desc: 'Birthday cards & invitations' },
    { label: 'Personal messages', value: contact.prefCustomerEngagement, desc: 'Annual check-ins & loyalty' },
    { label: 'Newsletters', value: contact.prefNewsletters, desc: 'Updates & digests' },
    { label: 'Surveys & Forms', value: contact.prefSurveysForms, desc: 'Feedback requests' },
  ];

  return (
    <TaskyPage
      title={fullName}
      titleTestId="text-contact-name"
      illustration={<ContactIllustration />}
      className="contact-page"
      actions={
        <>
          <button className="nl-btn" onClick={() => setLocation(returnUrl)}>
            <ArrowLeft size={16} />
            Back to Contacts
          </button>
          {canEditContacts && (
            <button className="nl-btn nl-primary" onClick={() => setLocation(`/contacts/edit/${contact.id}`)}>
              <Edit size={16} />
              Edit
            </button>
          )}
        </>
      }
    >
      <section className="cv-profile" aria-label="Contact summary">
        <span className="cv-avatar" aria-hidden>
          {getInitials(contact.firstName, contact.lastName)}
        </span>
        <div className="cv-identity">
          <a className="cv-email" href={`mailto:${contact.email}`}>
            {contact.email}
          </a>
          <div className="cv-badges">
            <StatusPill status={contact.status} />
            {contact.shopName && (
              <span>
                <Store size={14} />
                {contact.shopName}
              </span>
            )}
            {contact.preferredLanguage && (
              <span>
                <Languages size={14} />
                {{ en: 'English', es: 'Español' }[contact.preferredLanguage] || contact.preferredLanguage}
              </span>
            )}
            <span>
              <Calendar size={14} />
              Added {formatDateShort(contact.addedDate)}
            </span>
          </div>
        </div>
        <div className="cv-actions">
          {!isLight && <><SendEmailModal
            contactId={contact.id}
            contactEmail={contact.email}
            contactName={fullName}
            disabled={isSendEmailDisabled}
            disabledReason={sendEmailDisabledReason}
            onEmailSent={handleEmailSent}
            trigger={
              <button className="nl-btn nl-primary" disabled={isSendEmailDisabled}>
                <Send size={16} />
                Send Email
              </button>
            }
          />
          <ScheduleEmailModal
            contactId={contact.id}
            contactEmail={contact.email}
            contactName={fullName}
            disabled={isSendEmailDisabled}
            disabledReason={sendEmailDisabledReason}
            onScheduled={handleEmailSent}
            trigger={
              <button className="nl-btn" disabled={isSendEmailDisabled}>
                <Clock size={16} />
                Schedule Email
              </button>
            }
          /></>}
          <button
            className={isLight ? "nl-btn nl-primary" : "nl-btn"}
            disabled={isSendEmailDisabled}
            title={isSendEmailDisabled ? sendEmailDisabledReason : undefined}
            onClick={() => setLocation(`/contacts/view/${contact.id}/schedule?repeat=yearly`)}
          >
            <Repeat size={16} />
            Yearly Email
          </button>
          <button className="nl-btn" onClick={() => setLocation(`/contacts/view/${contact.id}/scheduled`)}>
            <Calendar size={16} />
            View Scheduled
          </button>
          <ManageContactTagsModal
            contactId={contact.id}
            currentTagIds={Array.isArray(contact.tags) ? contact.tags.map((t) => t.id) : []}
            contactName={fullName}
            onUpdated={() => {
              queryClient.invalidateQueries({ queryKey: ['/api/email-contacts', id] });
            }}
            trigger={
              <button className="nl-btn">
                <Tag size={16} />
                Manage Tags
              </button>
            }
          />
          <button
            className="nl-btn cv-danger"
            onClick={handleDeleteContact}
            disabled={deleteContactMutation.isPending}
          >
            <Trash2 size={16} />
            {deleteContactMutation.isPending ? 'Deleting...' : 'Delete Contact'}
          </button>
        </div>
      </section>

      {/* Suppressed Email Warning */}
      {isEmailSuppressed && (
        <div className="cv-alert" data-tone="danger" role="alert">
          <AlertTriangleIcon size={20} />
          <div>
            <h3>Suppressed Email Address</h3>
            <p>
              This email address has been marked as <strong>suppressed{suppressedSinceFormatted ? ` since ${suppressedSinceFormatted}` : ''}</strong>
              {bouncedCheck?.suppressionReason ? <> due to: <em>{bouncedCheck.suppressionReason}</em></> : null}.
              No outgoing communication of any kind (individual emails, scheduled emails, birthday letters, or newsletters) can be sent to this address. The email provider has flagged this address and further sending attempts may harm your sender reputation.
            </p>
          </div>
        </div>
      )}

      {/* Unsubscribed/Bounced Contact Warning (only show if NOT suppressed) */}
      {!isEmailSuppressed && isUnsubscribedOrBounced && (
        <div className="cv-alert" data-tone="warning" role="status">
          <AlertTriangleIcon size={20} />
          <div>
            <h3>Unsubscribed Contact</h3>
            <p>
              This customer has unsubscribed from the mailing list. Please do not send marketing or promotional emails to this contact. You may still send direct or scheduled messages if needed.
            </p>
          </div>
        </div>
      )}

      {/* Engagement Stats */}
      <div className="nl-summary ct-overview cv-metrics" aria-busy={statsLoading}>
        {metrics.map(({ icon: Icon, label, value, caption }) => (
          <section key={label}>
            <span className="ct-icon">
              <Icon size={21} />
            </span>
            <div>
              <h3>{label}</h3>
              <strong>{statsLoading ? '—' : value}</strong>
              {caption && !statsLoading && <span>{caption}</span>}
            </div>
          </section>
        ))}
      </div>

      <div className="cv-layout">
        <div className="cv-main">
          <Panel icon={UserCheck} title="Contact Information">
            <dl className="cv-fields">
              <div>
                <dt>First Name</dt>
                <dd>{contact.firstName || 'Not provided'}</dd>
              </div>
              <div>
                <dt>Last Name</dt>
                <dd>{contact.lastName || 'Not provided'}</dd>
              </div>
              <div className="cv-wide">
                <dt>Email Address</dt>
                <dd className="cv-mono">{contact.email}</dd>
              </div>
              {contact.preferredLanguage && (
                <div>
                  <dt>Preferred Language</dt>
                  <dd>{{ en: 'English', es: 'Español' }[contact.preferredLanguage] || contact.preferredLanguage}</dd>
                </div>
              )}
              {contact.shopName && (
                <div>
                  <dt>Shop</dt>
                  <dd>{contact.shopName}</dd>
                </div>
              )}
            </dl>
          </Panel>

          <div className="cv-pair">
            <Panel icon={Tag} title="Tags" tone="lilac">
              {Array.isArray(contact.tags) && contact.tags.length > 0 ? (
                <ul className="cv-tags">
                  {contact.tags.map((tag) => (
                    <li key={tag.id}>
                      <i style={{ background: tag.color }} />
                      {tag.name}
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="cv-muted">No tags assigned</p>
              )}
            </Panel>

            <Panel icon={Users} title="Lists" tone="blue">
              {Array.isArray(contact.lists) && contact.lists.length > 0 ? (
                <ul className="cv-lists">
                  {contact.lists.map((list) => (
                    <li key={list.id}>
                      <strong>{list.name}</strong>
                      {list.description && <span>{list.description}</span>}
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="cv-muted">Not in any lists</p>
              )}
            </Panel>
          </div>

          {/* Email Activity Timeline */}
          <div className="tasky-form cv-timeline" data-component="email-activity-timeline">
            <EmailActivityTimeline contactId={contact.id} />
          </div>
        </div>

        <aside className="cv-side">
          <Panel icon={History} title="Key Dates">
            <dl className="cv-rows">
              <div>
                <dt>Added Date</dt>
                <dd>{formatDateShort(contact.addedDate)}</dd>
              </div>
              <div>
                <dt>Last Activity</dt>
                <dd>{formatDateShort(contact.lastActivity || null)}</dd>
              </div>
              <div>
                <dt>Last Updated</dt>
                <dd>{formatDateShort(contact.updatedAt)}</dd>
              </div>
            </dl>
          </Panel>

          <Panel icon={Mail} title="Email Preferences">
            <ul className="cv-prefs">
              {preferences.map((pref) => (
                <li key={pref.label}>
                  <div>
                    <strong>{pref.label}</strong>
                    <span>{pref.desc}</span>
                  </div>
                  <b data-on={pref.value !== false}>{pref.value !== false ? 'Opted In' : 'Opted Out'}</b>
                </li>
              ))}
            </ul>
          </Panel>

          {/* Custom Fields */}
          {customFields.length > 0 && (
            <Panel icon={Settings2} title="Custom Fields">
              {filledCustomFields.length > 0 ? (
                <dl className="cv-rows cv-stack">
                  {filledCustomFields.map((cf: any) => (
                    <div key={cf.id}>
                      <dt>{cf.label}</dt>
                      <dd className={cf.fieldType === 'text' && cf.mask === 'multi_line' ? 'cv-multiline' : undefined}>
                        {cf.fieldType === 'url' ? (
                          <a
                            href={cf.value.startsWith('http') ? cf.value : `https://${cf.value}`}
                            target="_blank"
                            rel="noopener noreferrer"
                          >
                            {cf.value}
                            <ExternalLink size={12} />
                          </a>
                        ) : (
                          formatCustomField(cf)
                        )}
                      </dd>
                    </div>
                  ))}
                </dl>
              ) : (
                <p className="cv-muted">No custom field values set</p>
              )}
            </Panel>
          )}

          {/* Consent Information */}
          <Panel
            icon={CheckCircle2}
            title="Consent Information"
            tone={contact.consentGiven ? "green" : "peach"}
          >
            <dl className="cv-rows">
              <div>
                <dt>Consent Given</dt>
                <dd className="cv-consent" data-on={!!contact.consentGiven}>
                  {contact.consentGiven ? <CheckCircle2 size={16} /> : <XCircle size={16} />}
                  {contact.consentGiven ? 'Yes' : 'No'}
                </dd>
              </div>
              {contact.consentGiven && (
                <div>
                  <dt>Consent Date</dt>
                  <dd>{formatDateShort(contact.consentDate || null)}</dd>
                </div>
              )}
              {contact.consentGiven && contact.consentMethod && (
                <div>
                  <dt>Consent Method</dt>
                  <dd className="cv-capitalize">{contact.consentMethod.replace(/_/g, ' ')}</dd>
                </div>
              )}
            </dl>
          </Panel>
        </aside>
      </div>
    </TaskyPage>
  );
}
