import "./appointment-dialogs.css";
import { useState, useEffect } from "react";
import { isPast } from "date-fns";
import { useTranslation } from 'react-i18next';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { ContactSection } from "@/components/ContactSection";
import { CustomerSection, Field, ProviderField, ReminderSection, ScheduleFields, type RecurrenceFrequency } from "./AppointmentFormParts";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { AlertTriangle, Calendar, Check, Edit, Loader2, StickyNote } from "lucide-react";
import { getCustomerName, TIMEZONE_OPTIONS } from "@/utils/appointment-utils";
import type { AppointmentWithCustomer, Customer, Appointment, AppointmentReminder, AppointmentProvider } from "@/utils/appointment-utils";

export interface EditReminderData {
  reminderType: 'email' | 'sms' | 'push';
  reminderTiming: '5m' | '30m' | '1h' | '5h' | '10h' | 'custom';
  customMinutesBefore?: number;
  timezone: string;
  content?: string;
}

interface AppointmentEditDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  appointment: AppointmentWithCustomer | null;
  customers: Customer[];
  providers?: AppointmentProvider[];
  reminders: AppointmentReminder[];
  userTimezone: string;
  onSubmit: (appointment: AppointmentWithCustomer, reminderEnabled: boolean, reminderData: EditReminderData) => void;
  isSubmitting: boolean;
  validateEmailReminder: (email: string) => Promise<string | null>;
}

export function AppointmentEditDialog({
  open,
  onOpenChange,
  appointment: initialAppointment,
  customers,
  providers = [],
  reminders,
  userTimezone,
  onSubmit,
  isSubmitting,
  validateEmailReminder,
}: AppointmentEditDialogProps) {
  const { t } = useTranslation();

  const [editingAppointment, setEditingAppointment] = useState<AppointmentWithCustomer | null>(null);
  const [reminderEnabled, setReminderEnabled] = useState(false);
  const [reminderModalOpen, setReminderModalOpen] = useState(false);
  const [reminderData, setReminderData] = useState<EditReminderData>({
    reminderType: 'email',
    reminderTiming: '1h',
    customMinutesBefore: undefined,
    timezone: userTimezone,
    content: '',
  });
  const [errors, setErrors] = useState<{ customMinutesBefore?: boolean }>({});
  const [reminderValidationError, setReminderValidationError] = useState<string | null>(null);
  const [reminderSaveRef, setReminderSaveRef] = useState(false);

  // Initialize form when appointment changes
  useEffect(() => {
    if (initialAppointment && open) {
      setEditingAppointment({
        ...initialAppointment,
        recurrenceFrequency: initialAppointment.recurrenceFrequency ?? 'none',
        recurrenceInterval: initialAppointment.recurrenceInterval ?? 1,
        recurrenceCount: initialAppointment.recurrenceCount ?? null,
        recurrenceEndDate: initialAppointment.recurrenceEndDate ?? null,
      });

      const existingReminder = reminders.find(
        r => r.appointmentId === initialAppointment.id && r.status === 'pending'
      );

      if (existingReminder) {
        setReminderEnabled(true);
        setReminderData({
          reminderType: existingReminder.reminderType,
          reminderTiming: existingReminder.reminderTiming,
          customMinutesBefore: existingReminder.customMinutesBefore || undefined,
          timezone: (existingReminder as any).timezone || userTimezone,
          content: existingReminder.content || '',
        });
      } else {
        setReminderEnabled(false);
        setReminderData({
          reminderType: 'email',
          reminderTiming: '1h',
          customMinutesBefore: undefined,
          timezone: userTimezone,
          content: '',
        });
      }
      setErrors({});
      setReminderModalOpen(false);
    }
  }, [initialAppointment, open, reminders, userTimezone]);

  const runEmailValidation = async (email?: string | null) => {
    if (!email) {
      setReminderValidationError(null);
      return;
    }
    const errorMessage = await validateEmailReminder(email);
    setReminderValidationError(errorMessage);
  };

  const handleSubmit = () => {
    if (!editingAppointment) return;

    const newErrors: typeof errors = {};
    if (reminderEnabled && reminderData.reminderTiming === 'custom' && !reminderData.customMinutesBefore) {
      newErrors.customMinutesBefore = true;
    }

    if (Object.keys(newErrors).length > 0) {
      setErrors(newErrors);
      return;
    }

    setErrors({});
    onSubmit(editingAppointment, reminderEnabled, reminderData);
  };

  if (!editingAppointment) return null;

  const schedule = {
    appointmentDate: new Date(editingAppointment.appointmentDate),
    duration: editingAppointment.duration,
    recurrenceFrequency: (editingAppointment.recurrenceFrequency ?? 'none') as RecurrenceFrequency,
    recurrenceInterval: editingAppointment.recurrenceInterval ?? 1,
    recurrenceCount: editingAppointment.recurrenceCount ?? null,
    recurrenceEndDate: editingAppointment.recurrenceEndDate ? new Date(editingAppointment.recurrenceEndDate) : null,
  };
  // Saving doesn't warn about past dates, so only an appointment that is already past can move to another past day.
  const wasPast = !!initialAppointment && isPast(new Date(initialAppointment.appointmentDate));

  return (
    <>
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className="ap-sheet ap-orange flex flex-col overflow-hidden p-0">
        <div className="ap-sheet-body flex-1 overflow-y-auto">
          <SheetHeader className="ap-sheet-heading">
            <SheetTitle className="flex items-center gap-2">
              <Edit className="h-5 w-5" />
              {t('reminders.appointments.editAppointment')}
            </SheetTitle>
            <SheetDescription>
              {t('reminders.appointments.editDescription')}
            </SheetDescription>
          </SheetHeader>

          <div className="ap-sheet-form mt-6 space-y-6">
            <CustomerSection customerId={editingAppointment.customerId || editingAppointment.customer?.id}>
              <div>
                <p className="font-medium text-foreground">{getCustomerName(editingAppointment.customer)}</p>
                <p className="text-sm text-muted-foreground">{editingAppointment.customer?.email || 'N/A'}</p>
              </div>
            </CustomerSection>

            <ContactSection icon={Calendar} title={t('reminders.details.appointmentDetails')}>
              <div className="space-y-4">
                <Field id="edit-appointment-title" label={t('reminders.appointments.title')}>
                  <Input
                    id="edit-appointment-title"
                    value={editingAppointment.title}
                    onChange={(e) => setEditingAppointment(prev => prev ? { ...prev, title: e.target.value } : null)}
                    placeholder={t('reminders.appointments.titlePlaceholder')}
                    className="focus-visible:ring-0"
                  />
                </Field>

                <ScheduleFields
                  idPrefix="edit-appointment"
                  value={schedule}
                  minDate={wasPast ? undefined : new Date()}
                  onChange={(changes) => setEditingAppointment(prev => prev ? {
                    ...prev,
                    ...changes,
                    // An appointment that stops repeating leaves its series.
                    ...(changes.recurrenceFrequency === 'none' && { recurrenceSeriesId: null, recurrenceParentId: null }),
                  } : null)}
                />

                <Field id="edit-appointment-location" label={t('reminders.appointments.location')}>
                  <Input
                    id="edit-appointment-location"
                    value={editingAppointment.location || ''}
                    onChange={(e) => setEditingAppointment(prev => prev ? { ...prev, location: e.target.value } : null)}
                    placeholder={t('reminders.appointments.locationPlaceholder')}
                    className="focus-visible:ring-0"
                  />
                </Field>

                <div className="grid grid-cols-2 gap-3">
                  <ProviderField
                    id="edit-appointment-provider"
                    value={editingAppointment.providerId ?? null}
                    providers={providers}
                    onChange={(providerId) => setEditingAppointment(prev => prev ? {
                      ...prev,
                      providerId,
                      provider: providerId ? providers.find(p => p.id === providerId) ?? prev.provider ?? null : null,
                    } : null)}
                  />
                  <Field id="edit-appointment-status" label={t('reminders.appointments.status')}>
                    <Select
                      value={editingAppointment.status}
                      onValueChange={(value) => setEditingAppointment(prev => prev ? { ...prev, status: value as Appointment['status'] } : null)}
                    >
                      <SelectTrigger id="edit-appointment-status" className="focus-visible:ring-0 focus:ring-0">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent className="ct-pop">
                        {!isPast(schedule.appointmentDate) && (
                          <>
                            <SelectItem value="scheduled">{t('reminders.appointments.scheduled')}</SelectItem>
                            <SelectItem value="confirmed">{t('reminders.appointments.confirmed')}</SelectItem>
                          </>
                        )}
                        <SelectItem value="cancelled">{t('reminders.appointments.cancelled')}</SelectItem>
                        <SelectItem value="completed">{t('reminders.appointments.completed')}</SelectItem>
                        <SelectItem value="no_show">{t('reminders.appointments.noShow')}</SelectItem>
                      </SelectContent>
                    </Select>
                  </Field>
                </div>
              </div>
            </ContactSection>

            <ContactSection
              icon={StickyNote}
              title={<label htmlFor="edit-appointment-notes">{t('reminders.appointments.notes')}</label>}
            >
              <Textarea
                id="edit-appointment-notes"
                value={editingAppointment.notes || ''}
                onChange={(e) => setEditingAppointment(prev => prev ? { ...prev, notes: e.target.value } : null)}
                placeholder={t('reminders.appointments.notesPlaceholder')}
                rows={3}
                className="focus-visible:ring-0"
              />
            </ContactSection>

            <ReminderSection
              id="edit-reminder-enabled"
              enabled={reminderEnabled}
              reminder={reminderData}
              invalid={errors.customMinutesBefore}
              onToggle={(enabled) => {
                setReminderEnabled(enabled);
                setReminderModalOpen(enabled);
                if (!enabled) setErrors(prev => ({ ...prev, customMinutesBefore: false }));
              }}
              onModify={() => setReminderModalOpen(true)}
            />
          </div>
        </div>

        <div className="ap-sheet-actions">
          <div className="ap-form-actions">
            <Button onClick={handleSubmit} disabled={isSubmitting}>
              {isSubmitting
                ? <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                : <Check className="h-4 w-4 mr-2" />}
              {isSubmitting ? t('reminders.appointments.saving') : t('reminders.appointments.saveChanges')}
            </Button>
            <Button variant="outline" onClick={() => {
              onOpenChange(false);
              setReminderModalOpen(false);
            }}>
              {t('reminders.appointments.cancel')}
            </Button>
          </div>
        </div>
      </SheetContent>
    </Sheet>

    {/* Reminder Configuration Modal - separate from the sheet to avoid nested dialog pointer-events issues */}
    <Dialog open={reminderModalOpen} onOpenChange={(modalOpen) => {
      setReminderModalOpen(modalOpen);
      if (!modalOpen) {
        if (!reminderSaveRef) {
          setReminderEnabled(false);
        }
        setReminderSaveRef(false);
        setReminderValidationError(null);
      } else {
        if (reminderData.reminderType === 'email') {
          const customer = customers.find(c => c.id === editingAppointment.customerId) || editingAppointment.customer;
          runEmailValidation(customer?.email);
        }
      }
    }}>
      <DialogContent className="ap-dialog ap-orange max-w-lg">
        <DialogHeader>
          <DialogTitle>{t('reminders.scheduleReminder.title')}</DialogTitle>
          <DialogDescription>
            {t('reminders.appointments.editDescription')}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div>
            <Label>{t('reminders.scheduleReminder.reminderType')}</Label>
            <Select
              value={reminderData.reminderType}
              onValueChange={(value: 'email' | 'sms' | 'push') => {
                setReminderData(prev => ({ ...prev, reminderType: value }));
                if (value === 'email') {
                  const customer = customers.find(c => c.id === editingAppointment.customerId) || editingAppointment.customer;
                  runEmailValidation(customer?.email);
                } else {
                  runEmailValidation(null);
                }
              }}
            >
              <SelectTrigger className="focus-visible:ring-0 focus:ring-0">
                <SelectValue />
              </SelectTrigger>
              <SelectContent className="ct-pop">
                <SelectItem value="email">{t('reminders.scheduleReminder.email')}</SelectItem>
                <SelectItem value="sms" disabled>{t('reminders.scheduleReminder.sms')}</SelectItem>
                <SelectItem value="push" disabled>{t('reminders.scheduleReminder.push')}</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div>
            <Label>{t('reminders.scheduleReminder.timing')}</Label>
            <Select
              value={reminderData.reminderTiming}
              onValueChange={(value: '5m' | '30m' | '1h' | '5h' | '10h' | 'custom') =>
                setReminderData(prev => ({ ...prev, reminderTiming: value }))
              }
            >
              <SelectTrigger className="focus-visible:ring-0 focus:ring-0">
                <SelectValue />
              </SelectTrigger>
              <SelectContent className="ct-pop">
                <SelectItem value="5m">{t('reminders.scheduleReminder.5mBefore')}</SelectItem>
                <SelectItem value="30m">{t('reminders.scheduleReminder.30mBefore')}</SelectItem>
                <SelectItem value="1h">{t('reminders.scheduleReminder.1hBefore')}</SelectItem>
                <SelectItem value="5h">{t('reminders.scheduleReminder.5hBefore')}</SelectItem>
                <SelectItem value="10h">{t('reminders.scheduleReminder.10hBefore')}</SelectItem>
                <SelectItem value="custom">{t('reminders.scheduleReminder.customTime')}</SelectItem>
              </SelectContent>
            </Select>
          </div>

          {reminderData.reminderTiming === 'custom' && (
            <div>
              <Label className={errors.customMinutesBefore ? "text-red-500 dark:text-red-400" : ""}>
                {t('reminders.scheduleReminder.customMinutesLabel')} <span className="text-red-500 dark:text-red-400">*</span>
              </Label>
              <Input
                type="number"
                min="1"
                max="10080"
                placeholder={t('reminders.scheduleReminder.customMinutesPlaceholder')}
                value={reminderData.customMinutesBefore || ''}
                onChange={(e) => {
                  setReminderData(prev => ({
                    ...prev,
                    customMinutesBefore: e.target.value ? parseInt(e.target.value) : undefined
                  }));
                  setErrors(prev => ({ ...prev, customMinutesBefore: false }));
                }}
                className={`focus-visible:ring-0 ${errors.customMinutesBefore ? 'border-red-500 dark:border-red-400' : ''}`}
              />
              <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">{t('reminders.scheduleReminder.customMinutesHelp')}</p>
            </div>
          )}

          <div>
            <Label>Timezone</Label>
            <Select
              value={reminderData.timezone}
              onValueChange={(value) => setReminderData(prev => ({ ...prev, timezone: value }))}
            >
              <SelectTrigger className="focus-visible:ring-0 focus:ring-0">
                <SelectValue placeholder="Select timezone" />
              </SelectTrigger>
              <SelectContent className="ct-pop max-h-[300px]">
                {TIMEZONE_OPTIONS.map(tz => (
                  <SelectItem key={tz.value} value={tz.value}>{tz.label}</SelectItem>
                ))}
              </SelectContent>
            </Select>
            <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
              The reminder will be sent at the scheduled time in this timezone
            </p>
          </div>

          <div>
            <Label>{t('reminders.scheduleReminder.message')}</Label>
            <Textarea
              placeholder={t('reminders.scheduleReminder.messagePlaceholder')}
              value={reminderData.content}
              onChange={(e) => setReminderData(prev => ({ ...prev, content: e.target.value }))}
              rows={4}
              className="focus-visible:ring-0"
            />
          </div>

          {reminderValidationError && reminderData.reminderType === 'email' && (
            <div className="bg-destructive/15 text-destructive text-sm p-3 rounded-md flex items-start gap-2">
              <AlertTriangle className="h-4 w-4 mt-0.5 shrink-0" />
              <span>{reminderValidationError}</span>
            </div>
          )}
        </div>

        <div className="flex justify-end gap-2 pt-4">
          <Button variant="outline" onClick={() => {
            setReminderModalOpen(false);
            setReminderEnabled(false);
          }}>
            {t('reminders.appointments.cancel')}
          </Button>
          <Button onClick={() => {
            setReminderSaveRef(true);
            setReminderModalOpen(false);
          }} disabled={!!reminderValidationError && reminderData.reminderType === 'email'}>
            {t('common.save')}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
    </>
  );
}

export default AppointmentEditDialog;
