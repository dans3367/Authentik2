import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { format } from "date-fns";
import { useTranslation } from "react-i18next";
import { isBirthdayDate } from "@shared/birthdayDate";
import { genderField, type ContactGender } from "@shared/contactGender";
import { ContactGenderSelect } from "./ContactGenderSelect";
import { personName, type BirthdayContact } from "@/hooks/useUpcoming";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";

interface DialogProps {
  date: Date;
  contact?: BirthdayContact;
  shopId: string | null;
  canCreate: boolean;
  canEdit: boolean;
  onClose: () => void;
  onSaved: (month: number) => void;
}

function CustomerSearch({ shopId, onSelect }: Pick<DialogProps, "shopId"> & { onSelect: (contact: BirthdayContact) => void }) {
  const { t } = useTranslation();
  const [value, setValue] = useState("");
  const [search, setSearch] = useState("");
  useEffect(() => {
    const timer = setTimeout(() => setSearch(value.trim()), 250);
    return () => clearTimeout(timer);
  }, [value]);
  const { data, isLoading, isError, refetch } = useQuery<{ contacts: BirthdayContact[] }>({
    queryKey: ["/api/email-contacts", "birthday-search", shopId, search],
    queryFn: async ({ signal }) => (await apiRequest("GET",
      `/api/email-contacts?search=${encodeURIComponent(search)}&limit=10`, undefined, { signal })).json(),
    enabled: !!search,
  });
  return (
    <div className="space-y-2">
      <label>{t("birthdays.calendar.find")}
        <Input type="search" value={value} onChange={event => setValue(event.target.value)} />
      </label>
      {search && search === value.trim() && <div className="max-h-40 overflow-y-auto" aria-live="polite">
        {isLoading ? t("common.loading") : isError ? (
          <button type="button" className="underline" onClick={() => refetch()}>{t("birthdays.calendar.retrySearch")}</button>
        ) : data?.contacts.length ? data.contacts.map(contact => (
          <button type="button" key={contact.id} className="bc-match" onClick={() => onSelect(contact)}>
            <strong>{personName(contact)}</strong> · {contact.email}
          </button>
        )) : t("birthdays.calendar.noMatch")}
      </div>}
    </div>
  );
}

export function BirthdayCalendarDialog({ date, contact, shopId, canCreate, canEdit, onClose, onSaved }: DialogProps) {
  const { t, i18n } = useTranslation();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [mode, setMode] = useState(contact || !canCreate ? "existing" : "new");
  const [customer, setCustomer] = useState(contact);
  const [gender, setGender] = useState<ContactGender | null>();
  const savedFields = useQuery<{ customFields: { name: string; label: string; value: string | null }[] }>({
    queryKey: ["/api/email-contacts", customer?.id, "custom-fields"],
    enabled: !!customer,
  });
  const savedGender = genderField(savedFields.data?.customFields ?? [])?.value;
  // An observed Feb 28 birthday may actually be a Feb 29 birth.
  const initial = contact?.birthday || format(date, "yyyy-MM-dd");
  const [month, setMonth] = useState(initial.slice(5, 7));
  const [day, setDay] = useState(initial.slice(8));
  const [year, setYear] = useState(contact?.birthday?.slice(0, 4) ?? "");
  const birthday = `${year}-${month}-${day}`;
  const validDate = isBirthdayDate(birthday) && birthday <= format(new Date(), "yyyy-MM-dd");
  const selectedDate = new Date(2000, Number(month) - 1, Number(day));
  const creating = mode === "new";

  const save = useMutation({
    mutationFn: async (form: FormData) => {
      if (creating) {
        const field = (key: string) => String(form.get(key) ?? "").trim();
        await apiRequest("POST", "/api/email-contacts", {
          firstName: field("firstName"), lastName: field("lastName"),
          email: field("email"), phoneNumber: field("phoneNumber"),
          dateOfBirth: birthday, gender, skipAutoBirthdayCard: true,
        });
      } else if (customer) {
        await apiRequest("PUT", `/api/email-contacts/${customer.id}`, { birthday, gender });
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/email-contacts"] });
      if (gender) queryClient.invalidateQueries({ queryKey: ["/api/contact-custom-fields"] });
      if (creating) queryClient.invalidateQueries({ queryKey: ["/api/email-contacts-stats"] });
      toast({ title: t("birthdays.toasts.birthdayUpdated") });
      onSaved(Number(month));
    },
  });

  return (
    <Dialog open onOpenChange={open => { if (!open && !save.isPending) onClose(); }}>
      <DialogContent className="gc-dialog bc-dialog">
        <DialogHeader>
          <DialogTitle>{t(contact?.birthday ? "birthdays.modal.editTitle" : "birthdays.modal.addTitle")}</DialogTitle>
          <DialogDescription>
            {contact ? personName(contact) : selectedDate.getDate() === Number(day) &&
              selectedDate.toLocaleDateString(i18n.language, { month: "long", day: "numeric" })}
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={event => {
          event.preventDefault();
          if (validDate && !save.isPending && (creating || customer)) save.mutate(new FormData(event.currentTarget));
        }}>
          <fieldset className="grid min-w-0 gap-4" disabled={save.isPending}>
            {!contact && canCreate && canEdit && <Tabs value={mode} onValueChange={value => {
              setMode(value);
              setCustomer(undefined);
              setGender(undefined);
              setYear("");
              save.reset();
            }}>
              <TabsList className="grid w-full grid-cols-2">
                <TabsTrigger value="new">{t("birthdays.calendar.new")}</TabsTrigger>
                <TabsTrigger value="existing">{t("birthdays.calendar.existing")}</TabsTrigger>
              </TabsList>
            </Tabs>}
            {creating ? (
              <div className="grid grid-cols-2 gap-3">
                <label>{t("contactDrawer.contactInfo.firstName")} *
                  <Input name="firstName" autoComplete="off" pattern=".*\S.*" required />
                </label>
                <label>{t("contactDrawer.contactInfo.lastName")}<Input name="lastName" autoComplete="off" /></label>
                <label className="col-span-2">{t("contactDrawer.contactInfo.emailAddress")} *
                  <Input name="email" type="email" autoComplete="off" required />
                </label>
                <label className="col-span-2 sm:col-span-1">{t("contactDrawer.contactInfo.phoneNumber")}
                  <Input name="phoneNumber" type="tel" autoComplete="off" />
                </label>
                <div className="col-span-2 sm:col-span-1">
                  <ContactGenderSelect value={gender} onChange={setGender} />
                </div>
              </div>
            ) : customer ? (
              <div className="gc-note break-words">
                {!contact && <div className="flex items-center justify-between gap-2">
                  <strong>{personName(customer)}</strong>
                  <button type="button" className="underline" onClick={() => { setCustomer(undefined); setGender(undefined); setYear(""); }}>
                    {t("birthdays.calendar.change")}
                  </button>
                </div>}
                {customer.email}
                {!contact && customer.birthday && <p>{t("birthdays.calendar.current", { date: customer.birthday })}</p>}
              </div>
            ) : <CustomerSearch shopId={shopId} onSelect={selected => {
              setCustomer(selected);
              setYear(selected.birthday?.slice(0, 4) ?? "");
            }} />}
            {customer && <ContactGenderSelect
              value={gender === undefined ? savedGender : gender}
              disabled={savedFields.isLoading}
              onChange={setGender}
            />}
            <fieldset>
              <legend>{t("contactDrawer.contactInfo.dateOfBirth")} *</legend>
              <div className="bc-date">
                <select aria-label={t("birthdays.calendar.monthLabel")} value={month} onChange={event => setMonth(event.target.value)}>
                  {Array.from({ length: 12 }, (_, index) => (
                    <option key={index} value={String(index + 1).padStart(2, "0")}>
                      {new Date(2000, index, 1).toLocaleDateString(i18n.language, { month: "long" })}
                    </option>
                  ))}
                </select>
                <select aria-label={t("birthdays.calendar.day")} value={day} onChange={event => setDay(event.target.value)}>
                  {Array.from({ length: 31 }, (_, index) => (
                    <option key={index} value={String(index + 1).padStart(2, "0")}>{index + 1}</option>
                  ))}
                </select>
                <Input aria-label={t("birthdays.calendar.year")} placeholder={t("birthdays.calendar.year")}
                  inputMode="numeric" maxLength={4} pattern="[0-9]{4}" required value={year}
                  onChange={event => setYear(event.target.value.replace(/\D/g, ""))} />
              </div>
              {(selectedDate.getDate() !== Number(day) || (year.length === 4 && !validDate)) &&
                <p role="alert">{t("birthdays.calendar.invalid")}</p>}
            </fieldset>
            {save.isError && <p role="alert">{save.error.message.includes("Contact already exists")
              ? t("birthdays.calendar.duplicate") : t("birthdays.toasts.birthdayUpdateError")}</p>}
            <div className="gc-footer flex justify-end">
              <Button type="button" variant="outline" onClick={onClose}>{t("common.cancel")}</Button>
              <Button className="gc-save" type="submit" disabled={!validDate || (!creating && !customer)}>
                {t(save.isPending ? "common.loading" : "birthdays.calendar.save")}
              </Button>
            </div>
          </fieldset>
        </form>
      </DialogContent>
    </Dialog>
  );
}
