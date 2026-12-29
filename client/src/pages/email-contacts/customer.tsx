import { useTranslation } from "react-i18next";
import { useParams, useLocation } from "wouter";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import EmailActivityTimeline from "@/components/EmailActivityTimeline";
import SendEmailModal from "@/components/SendEmailModal";
import ScheduleEmailModal from "@/components/ScheduleEmailModal";
import ManageContactTagsModal from "@/components/ManageContactTagsModal";
import CustomerAppointmentsTab from "@/components/CustomerAppointmentsTab";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { usePermissions } from "@/hooks/usePermissions";
import { formatPhoneForDisplay } from "@/lib/phone";
import {
  ArrowLeft,
  CheckCircle2,
  XCircle,
  AlertTriangle as AlertTriangleIcon,
  Edit,
  Trash2,
  Tag,
  UserCheck,
  Eye,
  Send,
  TrendingUp,
  Clock,
  Cake,
  Phone,
  MapPin,
  Settings2,
  History,
  Loader2,
  Users,
  MousePointerClick,
  ExternalLink,
  type LucideIcon,
} from "lucide-react";
import type { ReactNode } from "react";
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
  consentGiven: boolean;
  consentDate?: Date | null;
  consentMethod?: string | null;
  consentIpAddress?: string | null;
  addedByUserId?: string | null;
  address?: string | null;
  city?: string | null;
  state?: string | null;
  zipCode?: string | null;
  country?: string | null;
  phoneNumber?: string | null;
  dateOfBirth?: string | null;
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

export default function CustomerViewPage() {
  const { t } = useTranslation();
  const { id } = useParams();
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const { hasPermission, isLoading: permissionsLoading } = usePermissions();
  const canEditContacts = !permissionsLoading && hasPermission('contacts.edit');

  // Get return URL from query parameters
  const urlParams = new URLSearchParams(window.location.search);
  const returnUrl = urlParams.get('return') || '/contacts';

  const { data: response, isLoading, error } = useQuery({
    queryKey: ['/api/email-contacts', id],
    queryFn: async () => {
      if (!id) return null;
      const apiResponse = await apiRequest('GET', `/api/email-contacts/${id}`);

      if (!apiResponse.ok) {
        throw new Error(`Failed to fetch contact: ${apiResponse.status} ${apiResponse.statusText}`);
      }

      const data = await apiResponse.json();
      return data;
    },
    enabled: !!id,
  });

  // Fetch real-time engagement statistics
  const { data: statsResponse, isLoading: statsLoading } = useQuery({
    queryKey: ['/api/email-contacts', id, 'stats'],
    queryFn: async () => {
      if (!id) return null;
      const apiResponse = await apiRequest('GET', `/api/email-contacts/${id}/stats`);
      const data = await apiResponse.json();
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

  // Extract contact from response
  const contact: Contact | undefined = response?.contact;
  const engagementStats = statsResponse?.stats;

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
      toast({
        title: "Error",
        description: error.message || "Failed to delete contact",
        variant: "destructive",
      });
    },
  });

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

  // Guard against unsubscribed/bounced/suppressed contacts to prevent server 403s
  const isEmailSuppressed = contact ? (contact.status === 'suppressed' || !!bouncedCheck?.isSuppressed || (!!bouncedCheck?.isBounced && bouncedCheck?.bounceType === 'suppressed')) : false;
  const isSendEmailDisabled = contact ? (contact.status === 'unsubscribed' || contact.status === 'bounced' || !!bouncedCheck?.isBounced || isEmailSuppressed) : false;

  const suppressedSinceFormatted = bouncedCheck?.suppressedSince
    ? new Date(bouncedCheck.suppressedSince).toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' })
    : null;

  const sendEmailDisabledReason = isSendEmailDisabled
    ? (isEmailSuppressed
      ? `This email has been suppressed${suppressedSinceFormatted ? ` since ${suppressedSinceFormatted}` : ''}${bouncedCheck?.suppressionReason ? ` due to: ${bouncedCheck.suppressionReason}` : ''}. No outgoing communication can be sent to this address.`
      : contact?.status === 'bounced' || !!bouncedCheck?.isBounced
        ? "Cannot send email to a bounced contact."
        : "Cannot send email to an unsubscribed contact.")
    : undefined;

  const statePage = (icon: LucideIcon, title: string, children: ReactNode) => {
    const Icon = icon;
    return (
      <TaskyPage title="Customer" illustration={<ContactIllustration />} className="contact-page">
        <div className="ct-empty" role="alert">
          <Icon size={34} />
          <h2>{title}</h2>
          {children}
          <button className="nl-btn" onClick={() => setLocation(returnUrl)}>
            <ArrowLeft size={16} />
            Back to Contacts
          </button>
        </div>
      </TaskyPage>
    );
  };

  if (isLoading) {
    return (
      <TaskyPage title="Customer" illustration={<ContactIllustration />} className="contact-page">
        <div className="ct-empty" role="status">
          <Loader2 className="animate-spin" />
          Loading contact...
        </div>
      </TaskyPage>
    );
  }

  if (error) {
    return statePage(AlertTriangleIcon, "Error Loading Contact", <p>{error instanceof Error ? error.message : 'Unknown error'}</p>);
  }

  if (!contact) {
    return statePage(
      Users,
      "Contact Not Found",
      <p>The contact you're looking for doesn't exist or you don't have permission to view it.</p>,
    );
  }

  const fullName = getFullName(contact);
  const isBounced = contact.status === 'bounced' || !!bouncedCheck?.isBounced;
  const isUnsubscribed = contact.status === 'unsubscribed';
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
      label: "Sent",
      value: Number(stats.emailsSent ?? 0).toLocaleString(),
      caption: stats.emailsBounced > 0 ? `${stats.emailsBounced} bounced (${stats.bounceRate}%)` : undefined,
    },
    { icon: Eye, label: "Opened", value: Number(stats.emailsOpened ?? 0).toLocaleString() },
    { icon: TrendingUp, label: "Open Rate", value: `${stats.openRate ?? 0}%` },
    {
      icon: MousePointerClick,
      label: "Clicked",
      value: Number(stats.emailsClicked ?? 0).toLocaleString(),
      caption: stats.emailsClicked > 0 ? `${stats.clickRate}% click rate` : undefined,
    },
  ];
  const birthday = contact.dateOfBirth
    ? new Date(contact.dateOfBirth + 'T12:00:00').toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" })
    : null;
  const hasAddress = !!(contact.address || contact.city || contact.state || contact.zipCode || contact.country || contact.phoneNumber || contact.dateOfBirth);

  return (
    <TaskyPage
      title={fullName}
      titleTestId="text-customer-name"
      illustration={<ContactIllustration />}
      className="tasky-form contact-page"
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
      <section className="cv-profile" aria-label="Customer summary">
        <span className="cv-avatar" aria-hidden>
          {getInitials(contact.firstName, contact.lastName)}
        </span>
        <div className="cv-identity">
          <a className="cv-email" href={`mailto:${contact.email}`}>
            {contact.email}
          </a>
          <div className="cv-badges">
            <StatusPill status={contact.status} />
            {contact.phoneNumber && (
              <span>
                <Phone size={14} />
                {formatPhoneForDisplay(contact.phoneNumber)}
              </span>
            )}
            {birthday && (
              <span>
                <Cake size={14} />
                {birthday}
              </span>
            )}
          </div>
        </div>
        <div className="cv-actions">
          <SendEmailModal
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
                Send Later
              </button>
            }
          />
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
          <button className="nl-btn cv-danger" onClick={handleDeleteContact} disabled={deleteContactMutation.isPending}>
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
      {!isEmailSuppressed && (isBounced || isUnsubscribed) && (
        <div className="cv-alert" data-tone="warning" role="status">
          <AlertTriangleIcon size={20} />
          <div>
            <h3>{isBounced ? "Bounced Contact" : "Unsubscribed Contact"}</h3>
            <p>
              {isBounced
                ? "This contact's email address has bounced. Future emails may not be delivered."
                : "This customer has unsubscribed from the mailing list. Please do not send marketing or promotional emails to this contact. You may still send direct or scheduled messages if needed."}
            </p>
          </div>
        </div>
      )}

      {/* Tabs for Profile and Appointments */}
      <Tabs defaultValue="profile" className="cu-tabs">
        <TabsList>
          <TabsTrigger value="profile">Profile</TabsTrigger>
          <TabsTrigger value="appointments">{t("contactDrawer.tabs.appointments")}</TabsTrigger>
        </TabsList>

        <TabsContent value="profile">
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
                </dl>
              </Panel>

              {hasAddress && (
                <Panel icon={MapPin} title="Address & Contact">
                  <dl className="cv-fields">
                    {contact.address && (
                      <div className="cv-wide">
                        <dt>Street Address</dt>
                        <dd>{contact.address}</dd>
                      </div>
                    )}
                    {contact.city && (
                      <div>
                        <dt>City</dt>
                        <dd>{contact.city}</dd>
                      </div>
                    )}
                    {contact.state && (
                      <div>
                        <dt>State/Province</dt>
                        <dd>{contact.state}</dd>
                      </div>
                    )}
                    {contact.zipCode && (
                      <div>
                        <dt>Zip/Postal Code</dt>
                        <dd>{contact.zipCode}</dd>
                      </div>
                    )}
                    {contact.country && (
                      <div>
                        <dt>Country</dt>
                        <dd>{contact.country}</dd>
                      </div>
                    )}
                    {contact.phoneNumber && (
                      <div>
                        <dt>Phone Number</dt>
                        <dd className="cv-mono">{formatPhoneForDisplay(contact.phoneNumber)}</dd>
                      </div>
                    )}
                    {birthday && (
                      <div>
                        <dt>Customer's Date of Birth</dt>
                        <dd>{birthday}</dd>
                      </div>
                    )}
                  </dl>
                </Panel>
              )}

              {customFields.length > 0 && (
                <Panel icon={Settings2} title="Custom Fields">
                  <dl className="cv-fields">
                    {customFields.map((cf: any) => (
                      <div key={cf.id}>
                        <dt>{cf.label}</dt>
                        <dd className={cf.fieldType === 'text' && cf.mask === 'multi_line' ? 'cv-multiline' : undefined}>
                          {cf.value === null || cf.value === '' ? (
                            <span className="cv-muted">Not set</span>
                          ) : cf.fieldType === 'url' ? (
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
                </Panel>
              )}

              {/* Email Activity Timeline */}
              <div className="cv-timeline">
                <EmailActivityTimeline contactId={contact.id} pageSize={10} />
              </div>
            </div>

            <aside className="cv-side">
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

              <Panel icon={CheckCircle2} title="Consent Information" tone={contact.consentGiven ? "green" : "peach"}>
                <dl className="cv-rows">
                  <div>
                    <dt>Consent Given</dt>
                    <dd className="cv-consent">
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
        </TabsContent>

        <TabsContent value="appointments">
          <CustomerAppointmentsTab customerId={contact.id} />
        </TabsContent>
      </Tabs>
    </TaskyPage>
  );
}
