import { useRef, useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useTrackingQuery } from "@/hooks/useTrackingQuery";
import { useAuth } from "@/hooks/useAuth";
import { apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetTitle,
} from "@/components/ui/sheet";
import ContactRecentActivity from "@/components/ContactRecentActivity";
import ContactScheduledEmails from "@/components/ContactScheduledEmails";
import ContactSentEmails from "@/components/ContactSentEmails";
import SendEmailModal from "@/components/SendEmailModal";
import ScheduleEmailModal from "@/components/ScheduleEmailModal";
import ManageContactTagsModal from "@/components/ManageContactTagsModal";
import CustomerAppointmentsTab from "@/components/CustomerAppointmentsTab";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { usePermissions } from "@/hooks/usePermissions";
import {
  AlertTriangle,
  Clock,
  Edit,
  Loader2,
  Mail,
  Send,
  Settings2,
  ShieldCheck,
  Tag,
  Trash2,
  UserCheck,
} from "lucide-react";
import { useLocation } from "wouter";
import { useTranslation } from "react-i18next";
import { formatPhoneForDisplay } from "@/lib/phone";
import { formatCustomField, Panel } from "@/pages/email-contacts/contact-ui";
import "./audience.css";
import "./contact-drawer.css";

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
  prefMarketing?: boolean;
  prefCustomerEngagement?: boolean;
  prefNewsletters?: boolean;
  prefSurveysForms?: boolean;
  addedByUserId?: string | null;
  shopId?: string | null;
  shopName?: string | null;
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

interface ContactViewDrawerProps {
  contactId: string | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

// Keep contact details usable when engagement tracking is unavailable.
export default function ContactViewDrawer(props: ContactViewDrawerProps) {
  const { open } = props;
  // Callers clear contactId to close the drawer. Keep the last one on screen while it slides out.
  const [lastContactId, setLastContactId] = useState(props.contactId);
  if (props.contactId && props.contactId !== lastContactId) setLastContactId(props.contactId);
  const contactId = props.contactId ?? (open ? null : lastContactId);
  const { data: response, isLoading, error } = useQuery({
    queryKey: ['/api/email-contacts', contactId],
    queryFn: async () => {
      if (!contactId) return null;
      const apiResponse = await apiRequest('GET', `/api/email-contacts/${contactId}`);

      if (!apiResponse.ok) {
        throw new Error(`Failed to fetch contact: ${apiResponse.status} ${apiResponse.statusText}`);
      }

      const data = await apiResponse.json();
      return data;
    },
    enabled: !!contactId && open,
  });

  const drawer = { ...props, contactId, contact: response?.contact, isLoading, error };
  return <LiveContactDrawer {...drawer} />;
}

interface DrawerProps extends ContactViewDrawerProps {
  contact?: Contact;
  isLoading: boolean;
  error: Error | null;
}

function LiveContactDrawer(props: DrawerProps) {
  const { user } = useAuth();
  const tenantId = user?.tenantId;
  const email = props.contact?.email;
  const liveEngagement = useTrackingQuery("getRecipientEngagement",
    props.open && tenantId && email ? { tenantId, recipientEmail: email } : "skip",
  );
  return <ContactDrawer {...props} liveEngagement={liveEngagement} />;
}

function ContactDrawer({
  contactId, open, onOpenChange, contact, isLoading, error, liveEngagement,
}: DrawerProps & {
  liveEngagement?: { sent: number; opened: number; clicked: number; bounced: number } | null;
}) {
  const { t } = useTranslation();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const scrollRef = useRef<HTMLDivElement>(null);
  const [, setLocation] = useLocation();
  const { hasPermission, isLoading: permissionsLoading } = usePermissions();
  const canEditContacts = !permissionsLoading && hasPermission('contacts.edit');
  const canViewEmails = !permissionsLoading && hasPermission('emails.view');

  // Fetch real-time engagement statistics
  const { data: statsResponse, isLoading: statsLoading } = useQuery({
    queryKey: ['/api/email-contacts', contactId, 'stats'],
    queryFn: async () => {
      if (!contactId) return null;
      const apiResponse = await apiRequest('GET', `/api/email-contacts/${contactId}/stats`);
      const data = await apiResponse.json();
      return data;
    },
    enabled: !!contactId && open,
  });

  // Fetch custom fields for this contact
  const { data: customFieldsResponse } = useQuery({
    queryKey: ['/api/email-contacts', contactId, 'custom-fields'],
    queryFn: async () => {
      if (!contactId) return null;
      const apiResponse = await apiRequest('GET', `/api/email-contacts/${contactId}/custom-fields`);
      const data = await apiResponse.json();
      return data;
    },
    enabled: !!contactId && open,
  });

  const customFields = customFieldsResponse?.customFields;

  // Global suppression check (bounced/spam complaints) for this email
  const emailForCheck = contact?.email;
  const { data: bouncedCheck } = useQuery({
    queryKey: ['/api/bounced-emails/check', emailForCheck],
    enabled: !!emailForCheck && open,
    queryFn: async ({ queryKey }) => {
      const res = await apiRequest('GET', `/api/bounced-emails/check/${encodeURIComponent(String(queryKey[1]))}`);
      return res.json();
    },
  });

  const baseStats = statsResponse?.stats;

  const engagementStats = baseStats
    ? {
        ...baseStats,
        emailsSent: Math.max(baseStats.emailsSent ?? 0, liveEngagement?.sent ?? 0),
        emailsOpened: Math.max(baseStats.emailsOpened ?? 0, liveEngagement?.opened ?? 0),
        emailsClicked: Math.max(baseStats.emailsClicked ?? 0, liveEngagement?.clicked ?? 0),
        emailsBounced: Math.max(baseStats.emailsBounced ?? 0, liveEngagement?.bounced ?? 0),
        openRate: (() => {
          const sent = Math.max(baseStats.emailsSent ?? 0, liveEngagement?.sent ?? 0);
          const opened = Math.max(baseStats.emailsOpened ?? 0, liveEngagement?.opened ?? 0);
          return sent > 0 ? Math.round((opened / sent) * 100) : 0;
        })(),
        clickRate: (() => {
          const sent = Math.max(baseStats.emailsSent ?? 0, liveEngagement?.sent ?? 0);
          const clicked = Math.max(baseStats.emailsClicked ?? 0, liveEngagement?.clicked ?? 0);
          return sent > 0 ? Math.round((clicked / sent) * 100) : 0;
        })(),
        bounceRate: (() => {
          const sent = Math.max(baseStats.emailsSent ?? 0, liveEngagement?.sent ?? 0);
          const bounced = Math.max(baseStats.emailsBounced ?? 0, liveEngagement?.bounced ?? 0);
          return sent > 0 ? Math.round((bounced / sent) * 100) : 0;
        })(),
      }
    : liveEngagement
      ? {
          emailsSent: liveEngagement.sent,
          emailsOpened: liveEngagement.opened,
          emailsClicked: liveEngagement.clicked,
          emailsBounced: liveEngagement.bounced,
          openRate: liveEngagement.sent > 0
            ? Math.round((liveEngagement.opened / liveEngagement.sent) * 100)
            : 0,
          clickRate: liveEngagement.sent > 0
            ? Math.round((liveEngagement.clicked / liveEngagement.sent) * 100)
            : 0,
          bounceRate: liveEngagement.sent > 0
            ? Math.round((liveEngagement.bounced / liveEngagement.sent) * 100)
            : 0,
        }
      : undefined;

  // Delete contact mutation
  const deleteContactMutation = useMutation({
    mutationFn: async (contactId: string) => {
      const response = await apiRequest('DELETE', `/api/email-contacts/${contactId}`);
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/email-contacts'] });
      queryClient.invalidateQueries({ queryKey: ['/api/email-contacts-stats'] });
      queryClient.invalidateQueries({ queryKey: ['/api/email-contacts', contactId, 'stats'] });
      toast({
        title: t('contactDrawer.toasts.success'),
        description: t('contactDrawer.toasts.deleteSuccess'),
      });
      onOpenChange(false);
    },
    onError: (error: any) => {
      toast({
        title: t('contactDrawer.toasts.error'),
        description: error.message || t('contactDrawer.toasts.deleteError'),
        variant: "destructive",
      });
    },
  });

  const handleDeleteContact = () => {
    if (!contact) return;

    if (window.confirm(t('contactDrawer.toasts.deleteConfirm'))) {
      deleteContactMutation.mutate(contact.id);
    }
  };

  const getInitials = (firstName: string | null, lastName: string | null) => {
    const first = firstName?.[0] || '';
    const last = lastName?.[0] || '';
    return `${first}${last}`.toUpperCase() || '??';
  };

  const formatDateShort = (date: Date | string | null) => {
    if (!date) return t('contactDrawer.timeline.notSet');
    const dateObj = typeof date === 'string' ? new Date(date) : date;
    return dateObj.toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric"
    });
  };

  const getFullName = (contact: Contact) => {
    if (contact.firstName || contact.lastName) {
      return `${contact.firstName || ''} ${contact.lastName || ''}`.trim();
    }
    return contact.email?.split('@')[0] || t('contactDrawer.status.unknown');
  };

  const handleEmailSent = () => {
    queryClient.invalidateQueries({ queryKey: ['/api/email-contacts'] });
    queryClient.invalidateQueries({ queryKey: ['/api/email-contacts', contactId] });
    queryClient.invalidateQueries({ queryKey: ['/api/email-contacts', contactId, 'stats'] });
  };

  // Guard against unsubscribed/bounced/suppressed contacts to prevent server 403s
  const isEmailSuppressed = contact ? (contact.status === 'suppressed' || !!bouncedCheck?.isSuppressed || (!!bouncedCheck?.isBounced && bouncedCheck?.bounceType === 'suppressed')) : false;
  const isSendEmailDisabled = contact ? (contact.status === 'unsubscribed' || contact.status === 'bounced' || !!bouncedCheck?.isBounced || isEmailSuppressed) : false;

  const suppressedSinceFormatted = bouncedCheck?.suppressedSince
    ? new Date(bouncedCheck.suppressedSince).toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' })
    : null;

  const suppressedText = suppressedSinceFormatted
    ? t('contactDrawer.alerts.suppressedSince', { date: suppressedSinceFormatted })
    : t('contactDrawer.status.suppressed').toLowerCase();

  const sendEmailDisabledReason = isSendEmailDisabled
    ? (isEmailSuppressed
      ? `${t('contactDrawer.alerts.suppressedDesc')} ${suppressedText}${bouncedCheck?.suppressionReason ? ` ${t('contactDrawer.alerts.suppressedDueTo', { reason: bouncedCheck.suppressionReason })}` : ''}.`
      : contact?.status === 'bounced' || !!bouncedCheck?.isBounced
        ? t('contactDrawer.alerts.cannotSendBounced')
        : t('contactDrawer.alerts.cannotSendUnsubscribed'))
    : undefined;

  const isUnsubscribedOrBounced = contact?.status === 'unsubscribed' || contact?.status === 'bounced' || !!bouncedCheck?.isBounced;

  const sent = engagementStats?.emailsSent ?? contact?.emailsSent ?? 0;
  const opened = engagementStats?.emailsOpened ?? contact?.emailsOpened ?? 0;
  const metrics = [
    { key: 'sent', value: sent },
    { key: 'opened', value: opened, rate: engagementStats?.openRate ?? (sent > 0 ? Math.round((opened / sent) * 100) : 0) },
    { key: 'clicked', value: engagementStats?.emailsClicked ?? 0, rate: engagementStats?.clickRate },
    { key: 'bounced', value: engagementStats?.emailsBounced ?? 0, rate: engagementStats?.bounceRate },
  ];

  const filledCustomFields = Array.isArray(customFields)
    ? customFields.filter((f: any) => f.value !== null && f.value !== undefined && f.value !== '')
    : [];

  const customFieldValue = (field: any) => {
    if (field.fieldType === 'boolean') {
      return field.value === 'true' ? t('contactDrawer.contactInfo.yes') : t('contactDrawer.contactInfo.no');
    }
    if (field.fieldType === 'url') {
      return (
        <a
          href={field.value}
          target="_blank"
          rel="noopener noreferrer"
          data-testid={`link-custom-field-${field.id}`}
        >
          {field.value}
        </a>
      );
    }
    return formatCustomField(field);
  };

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="right" className="cd-sheet">
        {isLoading ? (
          <div className="cd-state" role="status">
            <Loader2 className="animate-spin" />
            <SheetTitle className="sr-only">{t('contactDrawer.contactInfo.title')}</SheetTitle>
            <SheetDescription>{t('contactDrawer.loading')}</SheetDescription>
          </div>
        ) : error ? (
          <div className="cd-state" role="alert">
            <SheetTitle>{t('contactDrawer.errorTitle')}</SheetTitle>
            <SheetDescription>{error.message}</SheetDescription>
          </div>
        ) : !contact ? (
          <div className="cd-state">
            <SheetTitle>{t('contactDrawer.notFoundTitle')}</SheetTitle>
            <SheetDescription>{t('contactDrawer.notFoundDesc')}</SheetDescription>
          </div>
        ) : (
          <Tabs
            defaultValue="profile"
            className="cd-tabs"
            ref={scrollRef}
            onValueChange={() => scrollRef.current?.scrollTo(0, 0)}
          >
            <div className="cd-head">
              <div className="cd-identity">
                <span className="cd-avatar" aria-hidden>
                  {getInitials(contact.firstName, contact.lastName)}
                </span>
                <div>
                  <SheetTitle>{getFullName(contact)}</SheetTitle>
                  <SheetDescription>
                    <a href={`mailto:${contact.email}`}>{contact.email}</a>
                    <span className="cd-status" data-status={contact.status}>
                      {t(`contactDrawer.status.${contact.status}`, { defaultValue: contact.status })}
                    </span>
                  </SheetDescription>
                </div>
              </div>

              <div className="cd-actions">
                <SendEmailModal
                  contactId={contact.id}
                  contactEmail={contact.email}
                  contactName={getFullName(contact)}
                  disabled={isSendEmailDisabled}
                  disabledReason={sendEmailDisabledReason}
                  onEmailSent={handleEmailSent}
                  trigger={
                    <button type="button" className="cd-btn" data-variant="primary" disabled={isSendEmailDisabled}>
                      <Send size={16} />
                      {t('contactDrawer.actions.sendEmail')}
                    </button>
                  }
                />
                <ScheduleEmailModal
                  contactId={contact.id}
                  contactEmail={contact.email}
                  contactName={getFullName(contact)}
                  disabled={isSendEmailDisabled}
                  disabledReason={sendEmailDisabledReason}
                  onScheduled={handleEmailSent}
                  trigger={
                    <button type="button" className="cd-btn" disabled={isSendEmailDisabled}>
                      <Clock size={16} />
                      {t('contactDrawer.actions.scheduleSend')}
                    </button>
                  }
                />
                {canEditContacts && (
                  <button
                    type="button"
                    className="cd-btn"
                    onClick={() => {
                      onOpenChange(false);
                      setLocation(`/contacts/edit/${contact.id}`);
                    }}
                  >
                    <Edit size={16} />
                    {t('contactDrawer.actions.edit')}
                  </button>
                )}
                <button
                  type="button"
                  className="cd-btn"
                  data-variant="delete"
                  onClick={handleDeleteContact}
                  disabled={deleteContactMutation.isPending}
                  aria-label={t('contactDrawer.actions.deleteContact')}
                  title={t('contactDrawer.actions.deleteContact')}
                >
                  {deleteContactMutation.isPending
                    ? <Loader2 size={16} className="animate-spin" />
                    : <Trash2 size={16} />}
                </button>
              </div>

              <TabsList>
                <TabsTrigger value="profile">{t('contactDrawer.tabs.profile')}</TabsTrigger>
                <TabsTrigger value="activity">{t('contactDrawer.tabs.activity')}</TabsTrigger>
                <TabsTrigger value="appointments">{t('contactDrawer.tabs.appointments')}</TabsTrigger>
              </TabsList>
            </div>

            <div className="cd-body">
              {isEmailSuppressed ? (
                <div className="cv-alert" data-tone="danger" role="alert">
                  <AlertTriangle size={18} />
                  <div>
                    <h3>{t('contactDrawer.alerts.suppressedTitle')}</h3>
                    <p>
                      {t('contactDrawer.alerts.suppressedDesc')} <strong>{suppressedText}</strong>
                      {bouncedCheck?.suppressionReason ? <> {t('contactDrawer.alerts.suppressedDueTo', { reason: bouncedCheck.suppressionReason })}</> : null}.
                      {' '}{t('contactDrawer.alerts.suppressedWarning')}
                    </p>
                  </div>
                </div>
              ) : isUnsubscribedOrBounced && (
                <div className="cv-alert" data-tone="warning" role="status">
                  <AlertTriangle size={18} />
                  <div>
                    <h3>{t('contactDrawer.alerts.unsubscribedTitle')}</h3>
                    <p>{t('contactDrawer.alerts.unsubscribedDesc')}</p>
                  </div>
                </div>
              )}

              <TabsContent value="profile" className="cd-profile">
                <dl className="cd-metrics" aria-label={t('contactDrawer.engagement.title')} aria-busy={statsLoading}>
                  {metrics.map(({ key, value, rate }) => (
                    <div key={key}>
                      <dt>{t(`contactDrawer.engagement.${key}`)}</dt>
                      <dd>
                        {statsLoading ? '—' : Number(value).toLocaleString()}
                        {!statsLoading && value > 0 && rate !== undefined && <small>{rate}%</small>}
                      </dd>
                    </div>
                  ))}
                </dl>

                {canViewEmails && (
                  <>
                    <ContactScheduledEmails contactId={contact.id} canCancel={canEditContacts} />
                    <ContactSentEmails key={contact.id} contactId={contact.id} />
                  </>
                )}

                <Panel icon={UserCheck} title={t('contactDrawer.contactInfo.title')}>
                  <dl className="cv-fields">
                    <Field
                      label={t('contactDrawer.contactInfo.phoneNumber')}
                      value={contact.phoneNumber ? formatPhoneForDisplay(contact.phoneNumber) : null}
                    />
                    <Field
                      label={t('contactDrawer.contactInfo.dateOfBirth')}
                      value={contact.dateOfBirth ? formatDateShort(`${contact.dateOfBirth}T12:00:00`) : null}
                    />
                    <Field label={t('contactDrawer.contactInfo.address')} value={formatAddress(contact)} wide />
                    {contact.shopName && (
                      <Field label={t('contactDrawer.contactInfo.shop', 'Shop')} value={contact.shopName} />
                    )}
                    <Field label={t('contactDrawer.timeline.addedDate')} value={formatDateShort(contact.addedDate)} />
                  </dl>
                </Panel>

                <Panel
                  icon={Tag}
                  title={t('contactDrawer.tags.title')}
                  aside={
                    <ManageContactTagsModal
                      contactId={contact.id}
                      currentTagIds={Array.isArray(contact.tags) ? contact.tags.map((tag) => tag.id) : []}
                      contactName={getFullName(contact)}
                      onUpdated={() => {
                        queryClient.invalidateQueries({ queryKey: ['/api/email-contacts', contactId] });
                      }}
                      trigger={
                        <button type="button" className="cd-btn" data-variant="small">
                          {t('contactDrawer.actions.manageTags')}
                        </button>
                      }
                    />
                  }
                >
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
                    <p className="cv-muted">{t('contactDrawer.tags.noTags')}</p>
                  )}
                </Panel>

                {filledCustomFields.length > 0 && (
                  <Panel icon={Settings2} title={t('contactDrawer.contactInfo.customFields')}>
                    <dl className="cv-fields">
                      {filledCustomFields.map((field: any) => (
                        <div key={field.id} data-testid={`custom-field-${field.id}`}>
                          <dt>{field.label}</dt>
                          <dd>{customFieldValue(field)}</dd>
                        </div>
                      ))}
                    </dl>
                  </Panel>
                )}

                <div className="cv-pair">
                  <Panel icon={Mail} title={t('contactDrawer.preferences.title')}>
                    <dl className="cv-rows">
                      {([
                        ['marketing', contact.prefMarketing],
                        ['customerEngagement', contact.prefCustomerEngagement],
                        ['newsletters', contact.prefNewsletters],
                        ['surveysForms', contact.prefSurveysForms],
                      ] as const).map(([key, value]) => (
                        <div key={key}>
                          <dt>{t(`contactDrawer.preferences.${key}`)}</dt>
                          <dd>
                            {value === true
                              ? t('contactDrawer.preferences.optedIn')
                              : value === false
                                ? t('contactDrawer.preferences.optedOut')
                                : t('contactDrawer.preferences.notSet')}
                          </dd>
                        </div>
                      ))}
                    </dl>
                  </Panel>

                  <Panel icon={ShieldCheck} title={t('contactDrawer.consent.title')}>
                    <dl className="cv-rows">
                      <div>
                        <dt>{t('contactDrawer.consent.consentGiven')}</dt>
                        <dd>{contact.consentGiven ? t('contactDrawer.consent.yes') : t('contactDrawer.consent.no')}</dd>
                      </div>
                      {contact.consentGiven && (
                        <div>
                          <dt>{t('contactDrawer.consent.consentDate')}</dt>
                          <dd>{formatDateShort(contact.consentDate || null)}</dd>
                        </div>
                      )}
                      {contact.consentGiven && contact.consentMethod && (
                        <div>
                          <dt>{t('contactDrawer.consent.consentMethod')}</dt>
                          <dd className="cv-capitalize">{contact.consentMethod.replace(/_/g, ' ')}</dd>
                        </div>
                      )}
                    </dl>
                  </Panel>
                </div>
              </TabsContent>

              <TabsContent value="activity">
                <ContactRecentActivity
                  contactId={contact.id}
                  addedDate={contact.addedDate as unknown as string | Date | null}
                />
              </TabsContent>

              <TabsContent value="appointments">
                <CustomerAppointmentsTab customerId={contact.id} />
              </TabsContent>
            </div>
          </Tabs>
        )}
      </SheetContent>
    </Sheet>
  );
}

function Field({ label, value, wide }: { label: string; value: string | null; wide?: boolean }) {
  const { t } = useTranslation();
  return (
    <div className={wide ? "cv-wide" : undefined}>
      <dt>{label}</dt>
      <dd data-empty={value ? undefined : ""}>{value || t('contactDrawer.contactInfo.notProvided')}</dd>
    </div>
  );
}

/** "12 Main St, Toronto, ON M5V 1A1, Canada", skipping whatever is missing. */
function formatAddress({ address, city, state, zipCode, country }: Contact) {
  const region = [state, zipCode].filter(Boolean).join(' ');
  return [address, city, region, country].filter(Boolean).join(', ') || null;
}
