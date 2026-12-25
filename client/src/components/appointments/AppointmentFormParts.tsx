import "./appointment-dialogs.css";
import { useState, type ReactNode } from "react";
import { Bell, ContactRound, Users } from "lucide-react";
import { useTranslation } from "react-i18next";
import { ContactSection } from "@/components/ContactSection";
import ContactViewDrawer from "@/components/ContactViewDrawer";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { mergeDateAndTime, toLocalDateString, type AppointmentProvider } from "@/utils/appointment-utils";
import { AppointmentDatePicker } from "./AppointmentDatePicker";
import { AppointmentTimePicker } from "./AppointmentTimePicker";

/** The parts shared by the panels that create and edit an appointment. */

export type RecurrenceFrequency = 'none' | 'daily' | 'weekly' | 'monthly';

export interface AppointmentSchedule {
  appointmentDate: Date;
  duration: number;
  recurrenceFrequency: RecurrenceFrequency;
  recurrenceInterval: number;
  recurrenceCount: number | null;
  recurrenceEndDate: Date | null;
}

export function CustomerSection({ customerId, children }: { customerId?: string; children: ReactNode }) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  return (
    <ContactSection
      icon={Users}
      title={t('reminders.details.customerInfo')}
      action={customerId && (
        <ContactViewDrawer
          contactId={customerId}
          open={open}
          onOpenChange={setOpen}
          trigger={
            <Button type="button" variant="outline" size="sm">
              <ContactRound aria-hidden />
              {t('reminders.details.customerDetails')}
            </Button>
          }
        />
      )}
    >
      {children}
    </ContactSection>
  );
}

export function Field({ id, label, required, error, help, children }: {
  id: string;
  label: string;
  required?: boolean;
  error?: boolean;
  help?: string;
  children: ReactNode;
}) {
  return (
    <div className="min-w-0">
      <Label htmlFor={id} className={error ? "text-red-500 dark:text-red-400" : "text-muted-foreground"}>
        {label} {required && <span className="text-red-500 dark:text-red-400">*</span>}
      </Label>
      {children}
      {help && <p className="text-xs text-muted-foreground mt-1">{help}</p>}
    </div>
  );
}

export function ScheduleFields({ idPrefix, value, minDate, onChange }: {
  idPrefix: string;
  value: AppointmentSchedule;
  /** Days before this one can't be chosen. */
  minDate?: Date;
  onChange: (changes: Partial<AppointmentSchedule>) => void;
}) {
  const { t } = useTranslation();
  const { appointmentDate, duration, recurrenceFrequency, recurrenceInterval, recurrenceCount, recurrenceEndDate } = value;

  return (
    <>
      <div className="grid grid-cols-2 gap-x-3 gap-y-4">
        <Field id={`${idPrefix}-date`} label={t('reminders.appointments.calendar.date')}>
          <AppointmentDatePicker
            id={`${idPrefix}-date`}
            label={t('reminders.appointments.calendar.date')}
            min={minDate}
            value={appointmentDate}
            onChange={date => onChange({ appointmentDate: mergeDateAndTime(appointmentDate, toLocalDateString(date)) })}
          />
        </Field>
        <Field id={`${idPrefix}-time`} label={t('reminders.appointments.calendar.time')}>
          <AppointmentTimePicker
            id={`${idPrefix}-time`}
            label={t('reminders.appointments.calendar.time')}
            value={appointmentDate}
            onChange={time => onChange({ appointmentDate: mergeDateAndTime(appointmentDate, undefined, time) })}
          />
        </Field>
        <Field id={`${idPrefix}-duration`} label={t('reminders.appointments.duration')}>
          <Input
            id={`${idPrefix}-duration`}
            type="number"
            value={Number.isNaN(duration) ? '' : duration}
            onChange={(e) => onChange({ duration: parseInt(e.target.value) })}
            min="15"
            step="15"
            className="focus-visible:ring-0"
          />
        </Field>
        <Field id={`${idPrefix}-repeat`} label={t('reminders.appointments.repeat', { defaultValue: 'Repeat' })}>
          <Select
            value={recurrenceFrequency}
            onValueChange={(frequency: RecurrenceFrequency) => onChange({
              recurrenceFrequency: frequency,
              recurrenceInterval: frequency === 'none' ? 1 : recurrenceInterval || 1,
              recurrenceCount: frequency === 'none' ? null : recurrenceCount || 2,
              recurrenceEndDate: frequency === 'none' ? null : recurrenceEndDate,
            })}
          >
            <SelectTrigger id={`${idPrefix}-repeat`} className="focus-visible:ring-0 focus:ring-0">
              <SelectValue />
            </SelectTrigger>
            <SelectContent className="ct-pop">
              <SelectItem value="none">{t('reminders.appointments.repeatNone', { defaultValue: 'Does not repeat' })}</SelectItem>
              <SelectItem value="daily">{t('reminders.appointments.repeatDaily', { defaultValue: 'Daily' })}</SelectItem>
              <SelectItem value="weekly">{t('reminders.appointments.repeatWeekly', { defaultValue: 'Weekly' })}</SelectItem>
              <SelectItem value="monthly">{t('reminders.appointments.repeatMonthly', { defaultValue: 'Monthly' })}</SelectItem>
            </SelectContent>
          </Select>
        </Field>
      </div>

      {recurrenceFrequency !== 'none' && (
        <div className="ap-repeat">
          <Field id={`${idPrefix}-interval`} label={t('reminders.appointments.repeatEvery', { defaultValue: 'Every' })}>
            <Input
              id={`${idPrefix}-interval`}
              type="number"
              min="1"
              max="12"
              value={recurrenceInterval}
              onChange={(e) => onChange({ recurrenceInterval: Math.max(1, parseInt(e.target.value) || 1) })}
              className="focus-visible:ring-0"
            />
          </Field>
          <Field id={`${idPrefix}-occurrences`} label={t('reminders.appointments.occurrences', { defaultValue: 'Occurrences' })}>
            <Input
              id={`${idPrefix}-occurrences`}
              type="number"
              min="1"
              max="365"
              value={recurrenceCount ?? ''}
              onChange={(e) => onChange({
                recurrenceCount: e.target.value ? Math.max(1, parseInt(e.target.value) || 1) : null,
              })}
              className="focus-visible:ring-0"
            />
          </Field>
          <Field id={`${idPrefix}-ends`} label={t('reminders.appointments.endsOn', { defaultValue: 'Ends on' })}>
            <AppointmentDatePicker
              id={`${idPrefix}-ends`}
              label={t('reminders.appointments.endsOn', { defaultValue: 'Ends on' })}
              placeholder={t('reminders.appointments.calendar.noEndDate')}
              min={appointmentDate}
              value={recurrenceEndDate}
              onChange={date => onChange({ recurrenceEndDate: new Date(`${toLocalDateString(date)}T23:59:59`) })}
              onClear={() => onChange({ recurrenceEndDate: null })}
            />
          </Field>
        </div>
      )}
    </>
  );
}

const PROVIDER_UNASSIGNED = "__unassigned__";

export function ProviderField({ id, value, providers, help, onChange }: {
  id: string;
  value: string | null;
  providers: AppointmentProvider[];
  help?: string;
  onChange: (providerId: string | null) => void;
}) {
  const { t } = useTranslation();
  return (
    <Field id={id} label={t('reminders.appointments.provider', { defaultValue: 'Provider' })} help={help}>
      <Select
        value={value ?? PROVIDER_UNASSIGNED}
        onValueChange={next => onChange(next === PROVIDER_UNASSIGNED ? null : next)}
      >
        <SelectTrigger id={id} className="focus-visible:ring-0 focus:ring-0">
          <SelectValue placeholder={t('reminders.appointments.selectProvider', { defaultValue: 'Select a provider (optional)' })} />
        </SelectTrigger>
        <SelectContent className="ct-pop">
          <SelectItem value={PROVIDER_UNASSIGNED}>
            {t('reminders.appointments.unassigned', { defaultValue: 'Unassigned' })}
          </SelectItem>
          {providers.map((p) => {
            const suffix = [p.role, p.isActive === false ? 'inactive' : null].filter(Boolean).join(' · ');
            return (
              <SelectItem key={p.id} value={p.id}>
                <span>{p.name || p.email || p.id}</span>
                {suffix && <span className="ml-2 text-xs text-muted-foreground">({suffix})</span>}
              </SelectItem>
            );
          })}
        </SelectContent>
      </Select>
    </Field>
  );
}

const REMINDER_TIMING_LABELS = {
  now: 'sendNow',
  '5m': '5mBefore',
  '30m': '30mBefore',
  '1h': '1hBefore',
  '5h': '5hBefore',
  '10h': '10hBefore',
  custom: 'customTime',
};

export function ReminderSection({ id, enabled, reminder, invalid, onToggle, onModify }: {
  id: string;
  enabled: boolean;
  reminder: {
    reminderType: 'email' | 'sms' | 'push';
    reminderTiming: keyof typeof REMINDER_TIMING_LABELS;
    customMinutesBefore?: number;
  };
  invalid?: boolean;
  onToggle: (enabled: boolean) => void;
  onModify: () => void;
}) {
  const { t } = useTranslation(undefined, { keyPrefix: 'reminders.scheduleReminder' });
  const { t: common } = useTranslation(undefined, { keyPrefix: 'common' });
  return (
    <ContactSection
      icon={Bell}
      title={<label htmlFor={id}>{t('title')}</label>}
      action={<Switch id={id} checked={enabled} onCheckedChange={onToggle} className="focus-visible:ring-0" />}
    >
      {enabled && (
        <div className="flex items-center justify-between gap-3 text-sm">
          <p className={invalid ? "text-red-500 dark:text-red-400" : "text-muted-foreground"}>
            {t(reminder.reminderType)}
            {' · '}
            {reminder.reminderTiming === 'custom' && reminder.customMinutesBefore
              ? `${t('customMinutesLabel')}: ${reminder.customMinutesBefore}`
              : t(REMINDER_TIMING_LABELS[reminder.reminderTiming])}
          </p>
          <button
            type="button"
            aria-invalid={!!invalid}
            onClick={onModify}
            className="shrink-0 underline text-muted-foreground hover:text-foreground"
          >
            {common('modify')}
          </button>
        </div>
      )}
    </ContactSection>
  );
}
