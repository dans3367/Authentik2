import "./appointment-dialogs.css";
import { useState, useEffect, useMemo, useRef } from "react";
import { useTranslation } from 'react-i18next';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { ContactSection } from "@/components/ContactSection";
import { CustomerSection, Field, ProviderField, ReminderSection, ScheduleFields, type RecurrenceFrequency } from "./AppointmentFormParts";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Command, CommandInput, CommandList, CommandEmpty, CommandGroup, CommandItem } from "@/components/ui/command";
import { AlertTriangle, Calendar, CalendarPlus, Check, ChevronsUpDown, Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";
import {
  getCustomerName,
  TIMEZONE_OPTIONS,
  type AppointmentProvider,
} from "@/utils/appointment-utils";
import type { Customer } from "@/hooks/useAppointments";
import type { Appointment } from "@shared/schema";

/** The next quarter hour, so a new appointment doesn't start in the past. */
function nextStartTime() {
  const quarter = 15 * 60 * 1000;
  return new Date(Math.ceil((Date.now() + 1) / quarter) * quarter);
}

export interface NewAppointmentData {
  customerId: string;
  providerId: string | null;
  shopId?: string | null;
  title: string;
  description: string;
  appointmentDate: Date;
  duration: number;
  location: string;
  serviceType: string;
  status: Appointment['status'];
  notes: string;
  recurrenceFrequency: RecurrenceFrequency;
  recurrenceInterval: number;
  recurrenceCount: number | null;
  recurrenceEndDate: Date | null;
}

export interface ShopOption {
  id: string;
  name: string;
}

export interface ReminderData {
  reminderType: 'email' | 'sms' | 'push';
  reminderTiming: 'now' | '5m' | '30m' | '1h' | '5h' | '10h' | 'custom';
  customMinutesBefore?: number;
  timezone: string;
  content?: string;
}

interface AppointmentFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  customers: Customer[];
  providers?: AppointmentProvider[];
  shops?: ShopOption[];
  requireShopSelection?: boolean;
  userTimezone: string;
  onSubmit: (data: NewAppointmentData, reminderEnabled: boolean, reminderData: ReminderData) => void;
  isSubmitting: boolean;
  validateEmailReminder: (email: string) => Promise<string | null>;
  hideTrigger?: boolean;
  defaults?: Partial<NewAppointmentData>;
  seedCustomer?: Customer | null;
}

export function AppointmentFormDialog({
  open,
  onOpenChange,
  customers: customersProp,
  providers = [],
  shops = [],
  requireShopSelection = false,
  userTimezone,
  onSubmit,
  isSubmitting,
  validateEmailReminder,
  hideTrigger = false,
  defaults,
  seedCustomer,
}: AppointmentFormDialogProps) {
  // Inject the seedCustomer into the customers list if it's not already present
  // — fixes the case where the prefilled customerId points to a customer that
  // isn't on the paginated first page returned by /api/email-contacts.
  const customers = useMemo<Customer[]>(() => {
    if (!seedCustomer) return customersProp;
    if (customersProp.some(c => c.id === seedCustomer.id)) return customersProp;
    return [seedCustomer, ...customersProp];
  }, [customersProp, seedCustomer]);
  const { t } = useTranslation();
  const formRef = useRef<HTMLDivElement>(null);

  const [appointmentData, setAppointmentData] = useState<NewAppointmentData>({
    customerId: "",
    providerId: null,
    shopId: null,
    title: "",
    description: "",
    appointmentDate: nextStartTime(),
    duration: 60,
    location: "",
    serviceType: "",
    status: 'scheduled',
    notes: "",
    recurrenceFrequency: 'none',
    recurrenceInterval: 1,
    recurrenceCount: null,
    recurrenceEndDate: null,
  });

  const [errors, setErrors] = useState<{
    customerId?: boolean;
    title?: boolean;
    shopId?: boolean;
    customMinutesBefore?: boolean;
  }>({});

  const [reminderEnabled, setReminderEnabled] = useState(false);
  const [reminderModalOpen, setReminderModalOpen] = useState(false);
  const [reminderData, setReminderData] = useState<ReminderData>({
    reminderType: 'email',
    reminderTiming: '1h',
    customMinutesBefore: undefined,
    timezone: userTimezone,
    content: '',
  });

  const [reminderValidationError, setReminderValidationError] = useState<string | null>(null);
  const [customerSearchOpen, setCustomerSearchOpen] = useState(false);
  const [customerSearchQuery, setCustomerSearchQuery] = useState("");

  // Update timezone when userTimezone changes
  useEffect(() => {
    if (userTimezone) {
      setReminderData(prev => ({ ...prev, timezone: userTimezone }));
    }
  }, [userTimezone]);

  // Reset form when dialog closes; seed with `defaults` when it opens
  useEffect(() => {
    if (!open) {
      setAppointmentData({
        customerId: "",
        providerId: null,
        shopId: null,
        title: "",
        description: "",
        appointmentDate: nextStartTime(),
        duration: 60,
        location: "",
        serviceType: "",
        status: 'scheduled',
        notes: "",
        recurrenceFrequency: 'none',
        recurrenceInterval: 1,
        recurrenceCount: null,
        recurrenceEndDate: null,
      });
      setErrors({});
      setReminderEnabled(false);
      setReminderModalOpen(false);
      setReminderData({
        reminderType: 'email',
        reminderTiming: '1h',
        customMinutesBefore: undefined,
        timezone: userTimezone,
        content: '',
      });
      setReminderValidationError(null);
    } else {
      setAppointmentData(prev => ({ ...prev, appointmentDate: nextStartTime(), ...defaults }));
    }
  }, [open, userTimezone, defaults]);

  const runEmailValidation = async (email?: string | null) => {
    if (!email) {
      setReminderValidationError(null);
      return;
    }
    const errorMessage = await validateEmailReminder(email);
    setReminderValidationError(errorMessage);
  };

  const handleSubmit = () => {
    const newErrors: typeof errors = {};

    if (!appointmentData.customerId) {
      newErrors.customerId = true;
    }
    if (!appointmentData.title) {
      newErrors.title = true;
    }
    if (requireShopSelection && !appointmentData.shopId) {
      newErrors.shopId = true;
    }
    if (reminderEnabled && reminderData.reminderTiming === 'custom' && !reminderData.customMinutesBefore) {
      newErrors.customMinutesBefore = true;
    }

    // Validate that the selected customer actually exists
    if (appointmentData.customerId) {
      const selectedCustomer = customers.find(c => c.id === appointmentData.customerId);
      if (!selectedCustomer) {
        newErrors.customerId = true;
      }
    }

    if (Object.keys(newErrors).length > 0) {
      setErrors(newErrors);
      // The form scrolls inside the sheet, so bring the first problem into view.
      requestAnimationFrame(() => formRef.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus());
      return;
    }

    setErrors({});
    onSubmit(appointmentData, reminderEnabled, reminderData);
    };

  const filteredCustomers = useMemo(() => {
    if (!customerSearchQuery.trim()) return customers;
    const q = customerSearchQuery.toLowerCase();
    return customers.filter((c) => {
      const name = getCustomerName(c).toLowerCase();
      const email = (c.email || "").toLowerCase();
      return name.includes(q) || email.includes(q);
    });
  }, [customers, customerSearchQuery]);

  const selectedCustomer = customers.find(c => c.id === appointmentData.customerId);
  const isCustomerBlocked = selectedCustomer &&
    reminderData.reminderType === 'email' &&
    (selectedCustomer.status === 'unsubscribed' || selectedCustomer.status === 'bounced');

  return (
  <>
  <Sheet open={open} onOpenChange={onOpenChange}>
    {!hideTrigger && (
      <SheetTrigger asChild>
        <Button>
          <CalendarPlus className="h-4 w-4 mr-2" />
          {t('reminders.appointments.newAppointment')}
        </Button>
      </SheetTrigger>
    )}
    <SheetContent className="ap-sheet ap-orange flex flex-col overflow-hidden p-0">
      <div className="ap-sheet-body flex-1 overflow-y-auto">
        <SheetHeader className="ap-sheet-heading">
          <SheetTitle className="flex items-center gap-2">
            <CalendarPlus className="h-5 w-5" />
            {t('reminders.appointments.createAppointment')}
          </SheetTitle>
          <SheetDescription>
            {t('reminders.appointments.scheduleDescription')}
          </SheetDescription>
        </SheetHeader>

        <div ref={formRef} className="ap-sheet-form mt-6 space-y-6">
          <CustomerSection customerId={selectedCustomer?.id}>
            <Field
              id="new-appointment-customer"
              label={t('reminders.appointments.customer')}
              required
              error={errors.customerId}
            >
              <Popover open={customerSearchOpen} onOpenChange={setCustomerSearchOpen}>
                <PopoverTrigger asChild>
                  <Button
                    id="new-appointment-customer"
                    variant="outline"
                    role="combobox"
                    aria-expanded={customerSearchOpen}
                    aria-invalid={!!errors.customerId}
                    className={cn(
                      "w-full justify-between font-normal",
                      !appointmentData.customerId && "text-muted-foreground",
                      errors.customerId && "border-red-500 dark:border-red-400"
                    )}
                  >
                    {selectedCustomer
                      ? `${getCustomerName(selectedCustomer)} (${selectedCustomer.email})`
                      : t('reminders.appointments.selectCustomer')}
                    <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                  </Button>
                </PopoverTrigger>
                  <PopoverContent
                    className="w-[--radix-popover-trigger-width] p-0"
                    align="start"
                    usePortal={false}
                  >
                    <Command shouldFilter={false}>
                      <CommandInput
                        placeholder="Search by name or email..."
                        value={customerSearchQuery}
                        onValueChange={setCustomerSearchQuery}
                      />
                      <CommandList className="max-h-[300px] overflow-y-auto">
                        <CommandEmpty>No customers found.</CommandEmpty>
                        <CommandGroup>
                          {filteredCustomers.map((customer) => (
                            <CommandItem
                              key={customer.id}
                              value={customer.id}
                              onSelect={(value) => {
                                setAppointmentData(prev => ({ ...prev, customerId: value }));
                                setErrors(prev => ({ ...prev, customerId: false }));
                                setCustomerSearchOpen(false);
                                setCustomerSearchQuery("");

                                if (reminderEnabled && reminderData.reminderType === 'email') {
                                  const c = customers.find(c => c.id === value);
                                  runEmailValidation(c?.email);
                                }
                              }}
                            >
                              <Check
                                className={cn(
                                  "mr-2 h-4 w-4",
                                  appointmentData.customerId === customer.id ? "opacity-100" : "opacity-0"
                                )}
                              />
                              <div className="flex flex-col">
                                <span className="text-sm font-medium">{getCustomerName(customer)}</span>
                                <span className="text-xs text-muted-foreground">{customer.email}</span>
                              </div>
                            </CommandItem>
                          ))}
                        </CommandGroup>
                      </CommandList>
                    </Command>
                  </PopoverContent>
              </Popover>
            </Field>
          </CustomerSection>

          <ContactSection icon={Calendar} title={t('reminders.details.appointmentDetails')}>
            <div className="space-y-4">
              <Field
                id="new-appointment-title"
                label={t('reminders.appointments.title')}
                required
                error={errors.title}
              >
                <Input
                  id="new-appointment-title"
                  value={appointmentData.title}
                  aria-invalid={!!errors.title}
                  onChange={(e) => {
                    setAppointmentData(prev => ({ ...prev, title: e.target.value }));
                    setErrors(prev => ({ ...prev, title: false }));
                  }}
                  placeholder={t('reminders.appointments.titlePlaceholder')}
                  className={`focus-visible:ring-0 ${errors.title ? 'border-red-500 dark:border-red-400' : ''}`}
                />
              </Field>

              {/* Past days stay available: submitting one asks for confirmation. */}
              <ScheduleFields
                idPrefix="new-appointment"
                value={appointmentData}
                onChange={(changes) => setAppointmentData(prev => ({ ...prev, ...changes }))}
              />

              <Field id="new-appointment-location" label={t('reminders.appointments.location')}>
                <Input
                  id="new-appointment-location"
                  value={appointmentData.location}
                  onChange={(e) => setAppointmentData(prev => ({ ...prev, location: e.target.value }))}
                  placeholder={t('reminders.appointments.locationPlaceholder')}
                  className="focus-visible:ring-0"
                />
              </Field>

              {requireShopSelection && (
                <Field
                  id="new-appointment-shop"
                  label={t('reminders.appointments.shop', { defaultValue: 'Shop' })}
                  required
                  error={errors.shopId}
                  help={t('reminders.appointments.shopHelp', {
                    defaultValue: 'You have "All Shops" selected — pick which shop this appointment belongs to.',
                  })}
                >
                  <Select
                    value={appointmentData.shopId ?? ""}
                    onValueChange={(value) => {
                      setAppointmentData(prev => ({ ...prev, shopId: value }));
                      setErrors(prev => ({ ...prev, shopId: false }));
                    }}
                  >
                    <SelectTrigger
                      id="new-appointment-shop"
                      aria-invalid={!!errors.shopId}
                      className={cn(
                        "focus-visible:ring-0 focus:ring-0",
                        errors.shopId && "border-red-500 dark:border-red-400",
                      )}
                    >
                      <SelectValue
                        placeholder={t('reminders.appointments.selectShop', {
                          defaultValue: 'Select a shop',
                        })}
                      />
                    </SelectTrigger>
                    <SelectContent className="ct-pop">
                      {shops.map((s) => (
                        <SelectItem key={s.id} value={s.id}>
                          {s.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </Field>
              )}

              <ProviderField
                id="new-appointment-provider"
                value={appointmentData.providerId}
                providers={providers}
                help={t('reminders.appointments.providerHelp', { defaultValue: 'Assign this appointment to a team member.' })}
                onChange={(providerId) => setAppointmentData(prev => ({ ...prev, providerId }))}
              />
            </div>
          </ContactSection>

          <ReminderSection
            id="new-reminder-enabled"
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
              : <CalendarPlus className="h-4 w-4 mr-2" />}
            {t('reminders.appointments.createAppointment')}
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
  <Dialog open={reminderModalOpen} onOpenChange={(open) => {
    setReminderModalOpen(open);
    if (!open) {
      setReminderValidationError(null);
    } else {
      // Force validation check when opening
      if (appointmentData.customerId && reminderData.reminderType === 'email') {
        const customer = customers.find(c => c.id === appointmentData.customerId);
        runEmailValidation(customer?.email);
      } else {
        runEmailValidation(null);
      }
    }
  }}>
    <DialogContent className="ap-dialog ap-orange max-w-lg">
      <DialogHeader>
        <DialogTitle>{t('reminders.scheduleReminder.title')}</DialogTitle>
        <DialogDescription>
          {t('reminders.appointments.scheduleDescription')}
        </DialogDescription>
      </DialogHeader>

      {isCustomerBlocked ? (
        <>
          <div className="space-y-4">
            <div>
              <Label>{t('reminders.scheduleReminder.reminderType')}</Label>
              <Select
                value={reminderData.reminderType}
                onValueChange={(value: "email" | "sms" | "push") => {
                  setReminderData((prev) => ({ ...prev, reminderType: value }));
                  if (value === 'email' && appointmentData.customerId) {
                    const customer = customers.find(c => c.id === appointmentData.customerId);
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

            <div className="bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 rounded-lg p-4">
              <div className="flex items-start gap-3">
                <AlertTriangle className="h-5 w-5 text-amber-600 dark:text-amber-500 mt-0.5 shrink-0" />
                <div className="space-y-1">
                  <p className="font-medium text-amber-800 dark:text-amber-400">
                    {t('reminders.emailUnavailable.title')}
                  </p>
                  <p className="text-sm text-amber-700 dark:text-amber-500">
                    {t('reminders.emailUnavailable.reason', {
                      reason: selectedCustomer?.status === 'unsubscribed'
                        ? t('reminders.emailUnavailable.unsubscribed')
                        : t('reminders.emailUnavailable.bounced')
                    })}
                  </p>
                  <p className="text-xs text-amber-600 dark:text-amber-600 mt-2">
                    {t('reminders.emailUnavailable.resolution')}
                  </p>
                </div>
              </div>
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-4">
            <Button variant="outline" onClick={() => {
              setReminderModalOpen(false);
              setReminderEnabled(false);
            }}>
              {t('reminders.appointments.cancel')}
            </Button>
          </div>
        </>
      ) : (
        <>
          <div className="space-y-4">
            <div>
              <Label>{t('reminders.scheduleReminder.reminderType')}</Label>
              <Select
                value={reminderData.reminderType}
                onValueChange={(value: "email" | "sms" | "push") => {
                  setReminderData((prev) => ({ ...prev, reminderType: value }));
                  if (value === 'email' && appointmentData.customerId) {
                    const customer = customers.find(c => c.id === appointmentData.customerId);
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
                onValueChange={(value: 'now' | '5m' | '30m' | '1h' | '5h' | '10h' | 'custom') =>
                  setReminderData(prev => ({ ...prev, reminderTiming: value }))
                }
              >
                <SelectTrigger className="focus-visible:ring-0 focus:ring-0">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent className="ct-pop">
                  <SelectItem value="now">{t('reminders.scheduleReminder.sendNow')}</SelectItem>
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
            <Button
              onClick={() => setReminderModalOpen(false)}
              disabled={!!reminderValidationError && reminderData.reminderType === 'email'}
            >
              {t('common.save')}
            </Button>
          </div>
        </>
      )}
    </DialogContent>
  </Dialog>
  </>
);
}

export default AppointmentFormDialog;
