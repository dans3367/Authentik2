import { acceptsBirthdays } from '@shared/emailPreferences';
import "./appointments/appointment-dialogs.css";
import { useState, type ReactElement } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useTrackingQuery } from "@/hooks/useTrackingQuery";
import { useAuth } from "@/hooks/useAuth";
import { apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { ContactField, ContactSection } from "@/components/ContactSection";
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
  Mail,
  CheckCircle2,
  XCircle,
  AlertCircle,
  AlertTriangle as AlertTriangleIcon,
  Edit,
  Trash2,
  Tag,
  BarChart3,
  UserCheck,
  UserCircle2,
  Send,
  Clock,
  Cake,
  Store,
  MapPin,
  ListPlus,
  Loader2,
} from "lucide-react";
import { useLocation } from "wouter";
import { useTranslation } from "react-i18next";
import { formatPhoneForDisplay } from "@/lib/phone";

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
  prefBirthdays?: boolean | null;
  birthdayUnsubscribedAt?: string | null;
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
  trigger?: ReactElement;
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
  contactId, open, onOpenChange, trigger, contact, isLoading, error, liveEngagement,
}: DrawerProps & {
  liveEngagement?: { sent: number; opened: number; clicked: number; bounced: number } | null;
}) {
  const { t } = useTranslation();
  const { toast } = useToast();
  const queryClient = useQueryClient();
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

  const getStatusBadge = (status: any) => {
    let color = "bg-slate-100 text-slate-700 dark:bg-slate-900/30 dark:text-slate-400";
    let Icon = AlertCircle;
    let label = status ? String(status) : t('contactDrawer.status.unknown');

    if (status === "active") {
      color = "bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400";
      Icon = CheckCircle2;
      label = t('contactDrawer.status.active');
    } else if (status === "unsubscribed") {
      color = "bg-gray-100 text-gray-700 dark:bg-gray-900/30 dark:text-gray-400";
      Icon = XCircle;
      label = t('contactDrawer.status.unsubscribed');
    } else if (status === "bounced") {
      color = "bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400";
      Icon = AlertCircle;
      label = t('contactDrawer.status.bounced');
    } else if (status === "suppressed") {
      color = "bg-red-100 text-red-800 dark:bg-red-900/40 dark:text-red-300";
      Icon = AlertCircle;
      label = t('contactDrawer.status.suppressed');
    } else if (status === "pending") {
      color = "bg-yellow-100 text-yellow-700 dark:bg-yellow-900/30 dark:text-yellow-400";
      Icon = AlertCircle;
      label = t('contactDrawer.status.pending');
    }

    if (!Icon) {
      Icon = AlertCircle;
    }

    return (
      <Badge className={`${color} gap-1`}>
        <Icon className="w-3 h-3" />
        {label}
      </Badge>
    );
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

  const getEngagementRate = (sent: number, opened: number) => {
    if (sent === 0) return 0;
    return Math.round((opened / sent) * 100);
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

  const stats = engagementStats ?? {
    emailsSent: contact?.emailsSent || 0,
    emailsOpened: contact?.emailsOpened || 0,
    emailsClicked: 0,
    emailsBounced: 0,
    openRate: getEngagementRate(contact?.emailsSent || 0, contact?.emailsOpened || 0),
    clickRate: 0,
    bounceRate: 0,
  };
  const statTiles = [
    { label: t('contactDrawer.engagement.sent'), value: stats.emailsSent },
    { label: t('contactDrawer.engagement.opened'), value: stats.emailsOpened },
    { label: t('contactDrawer.engagement.rate'), value: `${stats.openRate}%` },
    ...(stats.emailsClicked > 0
      ? [{ label: `${t('contactDrawer.engagement.clicked')} (${stats.clickRate}%)`, value: stats.emailsClicked }]
      : []),
    ...(stats.emailsBounced > 0
      ? [{ label: `${t('contactDrawer.engagement.bounced')} (${stats.bounceRate}%)`, value: stats.emailsBounced }]
      : []),
  ];

  const filledCustomFields = (Array.isArray(customFields) ? customFields : [])
    .filter((f: any) => f.value !== null && f.value !== undefined && f.value !== '');

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      {trigger && <SheetTrigger asChild>{trigger}</SheetTrigger>}
      <SheetContent className="ap-sheet flex flex-col overflow-hidden p-0">
        {isLoading ? (
          <div className="flex flex-1 flex-col items-center justify-center gap-4">
            <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
            <SheetDescription>{t('contactDrawer.loading')}</SheetDescription>
          </div>
        ) : error || !contact ? (
          <div className="ap-sheet-body flex-1 overflow-y-auto">
            <SheetHeader className="ap-sheet-heading">
              <SheetTitle>
                {error ? t('contactDrawer.errorTitle') : t('contactDrawer.notFoundTitle')}
              </SheetTitle>
              <SheetDescription>
                {error ? error.message : t('contactDrawer.notFoundDesc')}
              </SheetDescription>
            </SheetHeader>
          </div>
        ) : (
          <>
            <div className="ap-sheet-body flex-1 overflow-y-auto">
              <SheetHeader className="ap-sheet-heading">
                <SheetTitle className="flex items-center gap-2">
                  <UserCircle2 className="h-5 w-5 shrink-0" />
                  <span className="min-w-0">{getFullName(contact)}</span>
                </SheetTitle>
                <SheetDescription>{contact.email}</SheetDescription>
              </SheetHeader>

              {/* Suppressed Email Warning */}
              {isEmailSuppressed && (
                <Alert className="mt-6 border-red-300 bg-red-50 text-red-800 dark:border-red-800 dark:bg-red-950/30 dark:text-red-200 [&>svg]:text-red-600 dark:[&>svg]:text-red-400">
                  <AlertTriangleIcon className="h-4 w-4 mt-0.5 flex-shrink-0" />
                  <AlertTitle className="text-sm font-semibold">{t('contactDrawer.alerts.suppressedTitle')}</AlertTitle>
                  <AlertDescription className="text-red-700 dark:text-red-300 text-sm leading-relaxed">
                    {t('contactDrawer.alerts.suppressedDesc')} <strong>{suppressedText}</strong>
                    {bouncedCheck?.suppressionReason ? <> {t('contactDrawer.alerts.suppressedDueTo', { reason: bouncedCheck.suppressionReason })}</> : null}.
                    <br className="my-1" />
                    {t('contactDrawer.alerts.suppressedWarning')}
                  </AlertDescription>
                </Alert>
              )}

              {/* Unsubscribed/Bounced Contact Warning (only show if NOT suppressed) */}
              {!isEmailSuppressed && isSendEmailDisabled && (
                <Alert className="mt-6 border-yellow-200 bg-yellow-50 text-yellow-800 dark:border-yellow-800 dark:bg-yellow-950/30 dark:text-yellow-200 [&>svg]:text-yellow-600 dark:[&>svg]:text-yellow-400">
                  <AlertTriangleIcon className="h-4 w-4 mt-0.5 flex-shrink-0" />
                  <AlertTitle className="text-sm font-medium">{t('contactDrawer.alerts.unsubscribedTitle')}</AlertTitle>
                  <AlertDescription className="text-yellow-700 dark:text-yellow-300 text-sm leading-relaxed">
                    {t('contactDrawer.alerts.unsubscribedDesc')}
                  </AlertDescription>
                </Alert>
              )}

              <Tabs defaultValue="profile" className="mt-6">
                <TabsList className="grid w-full grid-cols-3">
                  <TabsTrigger value="profile">{t('contactDrawer.tabs.profile')}</TabsTrigger>
                  <TabsTrigger value="activity">{t('contactDrawer.tabs.activity')}</TabsTrigger>
                  <TabsTrigger value="appointments">{t('contactDrawer.tabs.appointments')}</TabsTrigger>
                </TabsList>

                <TabsContent value="profile" className="space-y-6 mt-6 focus-visible:outline-none focus-visible:ring-0">
                  {/* Contact Details */}
                  <ContactSection icon={UserCheck} title={t('contactDrawer.contactInfo.title')}>
                    <div className="grid grid-cols-2 gap-4">
                      <ContactField label={t('contactDrawer.contactInfo.firstName')}>
                        {contact.firstName || t('contactDrawer.contactInfo.notProvided')}
                      </ContactField>
                      <ContactField label={t('contactDrawer.contactInfo.lastName')}>
                        {contact.lastName || t('contactDrawer.contactInfo.notProvided')}
                      </ContactField>
                      <ContactField label={t('contactDrawer.contactInfo.emailAddress')}>
                        {contact.email}
                      </ContactField>
                      <ContactField label={t('reminders.appointments.status')}>
                        {getStatusBadge(contact.status)}
                      </ContactField>
                      {contact.shopName && (
                        <ContactField label={t('contactDrawer.contactInfo.shop', 'Shop')}>
                          <span className="flex items-center gap-1.5">
                            <Store className="h-3 w-3 shrink-0 text-muted-foreground" />
                            {contact.shopName}
                          </span>
                        </ContactField>
                      )}
                    </div>
                  </ContactSection>

                  {/* Address Information */}
                  {(contact.address || contact.city || contact.state || contact.zipCode || contact.country || contact.phoneNumber || contact.dateOfBirth) && (
                    <ContactSection icon={MapPin} title={t('contactDrawer.contactInfo.addressContact')}>
                      <div className="grid grid-cols-2 gap-4">
                        {contact.address && (
                          <ContactField className="col-span-2" label={t('contactDrawer.contactInfo.streetAddress')}>
                            {contact.address}
                          </ContactField>
                        )}
                        {contact.city && (
                          <ContactField label={t('contactDrawer.contactInfo.city')}>{contact.city}</ContactField>
                        )}
                        {contact.state && (
                          <ContactField label={t('contactDrawer.contactInfo.stateProvince')}>{contact.state}</ContactField>
                        )}
                        {contact.zipCode && (
                          <ContactField label={t('contactDrawer.contactInfo.zipPostalCode')}>{contact.zipCode}</ContactField>
                        )}
                        {contact.country && (
                          <ContactField label={t('contactDrawer.contactInfo.country')}>{contact.country}</ContactField>
                        )}
                        {contact.phoneNumber && (
                          <ContactField label={t('contactDrawer.contactInfo.phoneNumber')}>
                            {formatPhoneForDisplay(contact.phoneNumber)}
                          </ContactField>
                        )}
                        {contact.dateOfBirth && (
                          <ContactField label={t('contactDrawer.contactInfo.dateOfBirth')}>
                            <span className="flex items-center gap-1.5">
                              <Cake className="h-3 w-3 shrink-0 text-muted-foreground" />
                              {new Date(contact.dateOfBirth + 'T12:00:00').toLocaleDateString("en-US", {
                                month: "long",
                                day: "numeric",
                                year: "numeric"
                              })}
                            </span>
                          </ContactField>
                        )}
                      </div>
                    </ContactSection>
                  )}

                  {/* Custom Fields */}
                  {filledCustomFields.length > 0 && (
                    <ContactSection icon={ListPlus} title={t('contactDrawer.contactInfo.customFields')}>
                      <div className="grid grid-cols-2 gap-4">
                        {filledCustomFields.map((field: any) => {
                          let displayValue = field.value;
                          if (field.fieldType === 'boolean') {
                            displayValue = field.value === 'true' ? t('contactDrawer.contactInfo.yes') : t('contactDrawer.contactInfo.no');
                          } else if (field.fieldType === 'date') {
                            displayValue = formatDateShort(field.value);
                          } else if (field.fieldType === 'url') {
                            displayValue = (
                              <a
                                href={field.value}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="text-blue-600 dark:text-blue-400 hover:underline break-all"
                                data-testid={`link-custom-field-${field.id}`}
                              >
                                {field.value}
                              </a>
                            );
                          }
                          return (
                            <ContactField key={field.id} label={field.label} data-testid={`custom-field-${field.id}`}>
                              {displayValue}
                            </ContactField>
                          );
                        })}
                      </div>
                    </ContactSection>
                  )}

                  {/* Engagement Stats */}
                  <ContactSection icon={BarChart3} title={t('contactDrawer.engagement.title')}>
                    {statsLoading ? (
                      <div className="flex items-center justify-center gap-2 py-4 text-sm text-muted-foreground">
                        <Loader2 className="h-4 w-4 animate-spin" />
                        {t('contactDrawer.engagement.loadingStats')}
                      </div>
                    ) : (
                      <div className="grid grid-cols-3 gap-2">
                        {statTiles.map(({ label, value }) => (
                          <div key={label} className="bg-gray-50 dark:bg-gray-800 rounded-lg p-3">
                            <p className="text-lg font-semibold text-foreground">{value}</p>
                            <p className="text-xs text-muted-foreground">{label}</p>
                          </div>
                        ))}
                      </div>
                    )}
                  </ContactSection>

                  {canViewEmails && (
                    <>
                      <ContactScheduledEmails contactId={contact.id} canCancel={canEditContacts} />
                      <ContactSentEmails key={contact.id} contactId={contact.id} />
                    </>
                  )}

                  {/* Tags */}
                  <ContactSection
                    icon={Tag}
                    title={t('contactDrawer.tags.title')}
                    action={
                      <ManageContactTagsModal
                        contactId={contact.id}
                        currentTagIds={Array.isArray(contact.tags) ? contact.tags.map((tag) => tag.id) : []}
                        contactName={getFullName(contact)}
                        onUpdated={() => {
                          queryClient.invalidateQueries({ queryKey: ['/api/email-contacts', contactId] });
                        }}
                        trigger={
                          <Button variant="ghost" size="sm" className="h-7 text-xs text-muted-foreground hover:text-primary transition-colors">
                            <Edit className="h-3 w-3 mr-1" />
                            {t('contactDrawer.actions.manageTags')}
                          </Button>
                        }
                      />
                    }
                  >
                    {Array.isArray(contact.tags) && contact.tags.length > 0 ? (
                      <div className="flex flex-wrap gap-2">
                        {contact.tags.map((tag) => (
                          <Badge
                            key={tag.id}
                            variant="outline"
                            className="text-xs"
                            style={{
                              backgroundColor: tag.color + '20',
                              borderColor: tag.color,
                              color: tag.color
                            }}
                          >
                            {tag.name}
                          </Badge>
                        ))}
                      </div>
                    ) : (
                      <p className="text-sm text-muted-foreground">{t('contactDrawer.tags.noTags')}</p>
                    )}
                  </ContactSection>

                  {/* Consent Information */}
                  <ContactSection icon={CheckCircle2} title={t('contactDrawer.consent.title')}>
                    <div className="space-y-2">
                      <div className="flex items-center justify-between">
                        <p className="text-sm text-foreground">{t('contactDrawer.consent.consentGiven')}</p>
                        {contact.consentGiven ? (
                          <span className="text-xs text-green-600 dark:text-green-400 flex items-center gap-1">
                            <CheckCircle2 className="h-3 w-3" />
                            {t('contactDrawer.consent.yes')}
                          </span>
                        ) : (
                          <span className="text-xs text-muted-foreground flex items-center gap-1">
                            <XCircle className="h-3 w-3" />
                            {t('contactDrawer.consent.no')}
                          </span>
                        )}
                      </div>
                      {contact.consentGiven && (
                        <div className="flex items-center justify-between py-1">
                          <p className="text-xs text-muted-foreground">{t('contactDrawer.consent.consentDate')}</p>
                          <p className="text-xs text-foreground">{formatDateShort(contact.consentDate || null)}</p>
                        </div>
                      )}
                      {contact.consentGiven && contact.consentMethod && (
                        <div className="flex items-center justify-between py-1">
                          <p className="text-xs text-muted-foreground">{t('contactDrawer.consent.consentMethod')}</p>
                          <p className="text-xs text-foreground capitalize">{contact.consentMethod.replace(/_/g, ' ')}</p>
                        </div>
                      )}
                    </div>
                  </ContactSection>

                  {/* Email Preferences */}
                  <ContactSection icon={Mail} title={t('contactDrawer.preferences.title')}>
                    <div className="space-y-3">
                      {[
                        { label: t('contactDrawer.preferences.marketing'), value: contact.prefMarketing, field: 'prefMarketing', desc: t('contactDrawer.preferences.marketingDesc') },
                        { label: t('contactDrawer.preferences.birthdays'), value: contact.status !== 'unsubscribed' && acceptsBirthdays(contact), field: 'prefBirthdays', desc: t('contactDrawer.preferences.birthdaysDesc') },
                        { label: t('contactDrawer.preferences.customerEngagement'), value: contact.prefCustomerEngagement, field: 'prefCustomerEngagement', desc: t('contactDrawer.preferences.customerEngagementDesc') },
                        { label: t('contactDrawer.preferences.newsletters'), value: contact.prefNewsletters, field: 'prefNewsletters', desc: t('contactDrawer.preferences.newslettersDesc') },
                        { label: t('contactDrawer.preferences.surveysForms'), value: contact.prefSurveysForms, field: 'prefSurveysForms', desc: t('contactDrawer.preferences.surveysFormsDesc') },
                      ].map((pref) => (
                        <div key={pref.field} className="flex items-center justify-between gap-3">
                          <div className="min-w-0">
                            <p className="text-sm text-foreground">{pref.label}</p>
                            <p className="text-xs text-muted-foreground">{pref.desc}</p>
                          </div>
                          {pref.value === true ? (
                            <span className="shrink-0 text-xs text-green-600 dark:text-green-400 flex items-center gap-1">
                              <CheckCircle2 className="h-3 w-3" />
                              {t('contactDrawer.preferences.optedIn')}
                            </span>
                          ) : pref.value === false ? (
                            <span className="shrink-0 text-xs text-red-600 dark:text-red-400 flex items-center gap-1">
                              <XCircle className="h-3 w-3" />
                              {t('contactDrawer.preferences.optedOut')}
                            </span>
                          ) : (
                            <span className="shrink-0 text-xs text-muted-foreground">
                              {t('contactDrawer.preferences.notSet')}
                            </span>
                          )}
                        </div>
                      ))}
                    </div>
                  </ContactSection>

                  <div className="pt-4 border-t">
                    <Button
                      variant="ghost"
                      size="sm"
                      className="-ml-3 text-red-600 hover:text-red-700 hover:bg-red-50 dark:text-red-400 dark:hover:text-red-300 dark:hover:bg-red-950/30"
                      onClick={handleDeleteContact}
                      disabled={deleteContactMutation.isPending}
                    >
                      <Trash2 className="h-4 w-4 mr-2" />
                      {deleteContactMutation.isPending ? t('contactDrawer.actions.deleting') : t('contactDrawer.actions.deleteContact')}
                    </Button>
                  </div>
                </TabsContent>

                <TabsContent value="activity" className="mt-6 focus-visible:outline-none focus-visible:ring-0">
                  <ContactRecentActivity
                    contactId={contact.id}
                    addedDate={contact.addedDate as unknown as string | Date | null}
                  />
                </TabsContent>

                <TabsContent value="appointments" className="mt-6 focus-visible:outline-none focus-visible:ring-0">
                  <CustomerAppointmentsTab customerId={contact.id} />
                </TabsContent>
              </Tabs>
            </div>

            {/* Actions */}
            <div className="ap-sheet-actions">
              <div>
                {canEditContacts && (
                  <Button
                    onClick={() => {
                      onOpenChange(false);
                      setLocation(`/contacts/edit/${contact.id}`);
                    }}
                  >
                    <Edit className="h-4 w-4 mr-2" />
                    {t('contactDrawer.actions.edit')}
                  </Button>
                )}
                <SendEmailModal
                  contactId={contact.id}
                  contactEmail={contact.email}
                  contactName={getFullName(contact)}
                  disabled={isSendEmailDisabled}
                  disabledReason={sendEmailDisabledReason}
                  onEmailSent={handleEmailSent}
                  trigger={
                    <Button variant="secondary" className="w-full">
                      <Send className="h-4 w-4 mr-2" />
                      {t('contactDrawer.actions.sendEmail')}
                    </Button>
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
                    <Button variant="outline" className="w-full">
                      <Clock className="h-4 w-4 mr-2" />
                      {t('contactDrawer.actions.scheduleSend')}
                    </Button>
                  }
                />
                <Button variant="outline" onClick={() => onOpenChange(false)}>
                  {t('reminders.details.close')}
                </Button>
              </div>
            </div>
          </>
        )}
      </SheetContent>
    </Sheet>
  );
}
