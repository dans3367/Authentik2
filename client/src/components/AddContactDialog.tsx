import { useState, useEffect } from "react";
import { contactGenders, genderField } from "@shared/contactGender";
import { ContactGenderSelect } from "./ContactGenderSelect";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { useLanguage } from "@/hooks/useLanguage";
import { useTenantPlan } from "@/hooks/useTenantPlan";
import { useAppSelector } from "@/store";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { PhoneInput } from "@/components/ui/phone-input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  UserPlus,
  MapPin,
  ChevronDown,
  Tag,
  List,
  Loader2,
  Settings2,
  CalendarIcon,
} from "lucide-react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Calendar as CalendarComponent } from "@/components/ui/calendar";
import { format } from "date-fns";
import { cn } from "@/lib/utils";
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import "./audience.css";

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

interface AddContactDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onCreated?: (contactId: string) => void;
}

export function AddContactDialog({ open, onOpenChange, onCreated }: AddContactDialogProps) {
  const { toast } = useToast();
  const { t } = useLanguage();
  const queryClient = useQueryClient();
  const selectedShopId = useAppSelector((state) => state.shop.selectedShopId);
  const [selectedTags, setSelectedTags] = useState<string[]>([]);
  const [selectedLists, setSelectedLists] = useState<string[]>([]);
  const [customFieldValues, setCustomFieldValues] = useState<Record<string, string>>({});

  // The shops API answers 403 on plans without shops, so skip it and hide the field.
  // maxShops is null while the plan is loading and on plans with unlimited shops.
  const { maxShops } = useTenantPlan();
  const planHasShops = maxShops !== 0;

  const {
    data: shopsData,
    isPending: shopsLoading,
    isError: shopsFailed,
    refetch: retryShops,
  } = useQuery({
    queryKey: ["/api/shops", { limit: 100 }],
    enabled: open && planHasShops,
    queryFn: async () => {
      const res = await apiRequest("GET", "/api/shops?limit=100");
      return res.json();
    },
  });
  const allShops: { id: string; name: string; status: string }[] = (planHasShops && shopsData?.shops) || [];
  const activeShops = allShops.filter((shop) => shop.status === "active");
  const defaultShopId = activeShops.length === 1
    ? activeShops[0].id
    : activeShops.find((shop) => shop.id === selectedShopId)?.id ?? "";
  const showShop = planHasShops && (shopsLoading || shopsFailed || allShops.length > 0);
  const shopsUnavailable = showShop && (shopsFailed || !activeShops.length);

  const addContactSchema = z.object({
    shopId: z.string().refine(
      (id) => !showShop || activeShops.some((shop) => shop.id === id),
      t("emailContacts.newContact.form.shopPlaceholder"),
    ),
    email: z.string().email(t("emailContacts.newContact.form.emailRequired")),
    firstName: z.string().optional(),
    lastName: z.string().optional(),
    dateOfBirth: z.date().nullable().optional(),
    gender: z.enum(contactGenders).nullable(),
    status: z.enum(['active', 'unsubscribed', 'bounced', 'pending']).default('active'),
    tags: z.array(z.string()).optional(),
    lists: z.array(z.string()).optional(),
    consentGiven: z.boolean().refine(Boolean, t("emailContacts.newContact.form.consentRequired")),
    consentMethod: z.string().default('manual_add'),
    address: z.string().optional(),
    city: z.string().optional(),
    state: z.string().optional(),
    zipCode: z.string().optional(),
    country: z.string().optional(),
    phoneNumber: z.string().optional(),
    preferredLanguage: z.string().optional(),
  });

  type AddContactForm = z.infer<typeof addContactSchema>;

  const form = useForm<AddContactForm>({
    resolver: zodResolver(addContactSchema),
    defaultValues: {
      shopId: defaultShopId,
      email: "",
      firstName: "",
      lastName: "",
      dateOfBirth: null,
      gender: null,
      status: "active",
      tags: [],
      lists: [],
      consentGiven: false,
      consentMethod: "manual_add",
      address: "",
      city: "",
      state: "",
      zipCode: "",
      country: "",
      phoneNumber: "",
      preferredLanguage: "en",
    },
  });

  // Keep this choice local so adding a contact never changes the page filter.
  const { resetField } = form;
  useEffect(() => {
    if (open) resetField("shopId", { defaultValue: defaultShopId });
  }, [open, defaultShopId, resetField]);

  const contactShopId = form.watch("shopId");
  useEffect(() => {
    setSelectedTags([]);
  }, [contactShopId]);

  // Fetch email lists
  const { data: listsData } = useQuery({
    queryKey: ['/api/email-lists'],
    enabled: open,
    queryFn: async () => {
      const response = await apiRequest('GET', '/api/email-lists');
      return response.json();
    },
  });

  // Fetch contact tags
  const { data: tagsData } = useQuery({
    queryKey: ['/api/contact-tags', contactShopId],
    enabled: open && (!showShop || !!contactShopId),
    queryFn: async () => {
      const response = await apiRequest("GET", "/api/contact-tags", undefined, {
        headers: { "x-shop-id": contactShopId },
      });
      return response.json();
    },
  });

  const lists: EmailList[] = Array.isArray(listsData) ? listsData : listsData?.lists || [];
  const tags: ContactTag[] = tagsData?.tags || [];

  // Fetch custom field definitions
  const { data: customFieldsData } = useQuery({
    queryKey: ['/api/contact-custom-fields'],
    enabled: open,
    queryFn: async () => {
      const response = await apiRequest('GET', '/api/contact-custom-fields');
      return response.json();
    },
  });

  const fields: any[] = customFieldsData?.fields || [];
  const genderDefinition = genderField(fields);
  const customFieldDefs = fields.filter(field => field !== genderDefinition);

  // Create contact mutation
  const createContactMutation = useMutation({
    mutationFn: async (data: AddContactForm) => {
      const payload = {
        ...data,
        gender: data.gender || undefined,
        dateOfBirth: data.dateOfBirth ? format(data.dateOfBirth, 'yyyy-MM-dd') : undefined,
        tags: selectedTags,
        lists: selectedLists,
        shopId: data.shopId || undefined,
        consentIpAddress: window.location.hostname,
        consentUserAgent: navigator.userAgent,
      };
      const response = await apiRequest("POST", "/api/email-contacts", payload, {
        headers: { "x-shop-id": data.shopId },
      });
      return response.json();
    },
    onSuccess: async (data, variables) => {
      // Save custom field values for the newly created contact
      if (data?.id && customFieldDefs.length > 0) {
        const cfValues = Object.entries(customFieldValues)
          .filter(([_, value]) => value)
          .map(([fieldId, value]) => ({ fieldId, value }));
        if (cfValues.length > 0) {
          try {
            await apiRequest('PUT', `/api/email-contacts/${data.id}/custom-fields`, { values: cfValues });
          } catch (err) {
            console.error('Failed to save custom field values:', err);
          }
        }
      }

      toast({
        title: t('emailContacts.toasts.success'),
        description: t('emailContacts.newContact.toasts.createSuccess', { 
          name: variables.firstName || variables.lastName || variables.email.split('@')[0] 
        }),
        duration: 3000,
      });

      // Invalidate and refetch
      queryClient.invalidateQueries({ queryKey: ['/api/email-contacts'] });
      queryClient.invalidateQueries({ queryKey: ['/api/email-contacts-stats'] });
      if (variables.gender) queryClient.invalidateQueries({ queryKey: ['/api/contact-custom-fields'] });

      // Reset form and close dialog
      form.reset();
      setSelectedTags([]);
      setSelectedLists([]);
      setCustomFieldValues({});
      onOpenChange(false);
      if (data?.id) onCreated?.(data.id);
    },
    onError: (err: any) => {
      toast({
        title: t('emailContacts.toasts.error'),
        description: err?.message || t('emailContacts.newContact.toasts.createError'),
        variant: "destructive",
      });
    },
  });

  const onSubmit = (data: AddContactForm) => {
    if (!shopsUnavailable) createContactMutation.mutate(data);
  };

  const toggleTag = (tagId: string) => {
    setSelectedTags(prev => 
      prev.includes(tagId) 
        ? prev.filter(id => id !== tagId)
        : [...prev, tagId]
    );
  };

  const toggleList = (listId: string) => {
    setSelectedLists(prev => 
      prev.includes(listId) 
        ? prev.filter(id => id !== listId)
        : [...prev, listId]
    );
  };

  const textField = (
    name: "firstName" | "lastName" | "email" | "phoneNumber"
      | "address" | "city" | "state" | "zipCode" | "country",
    autoComplete: string,
  ) => (
    <FormField
      control={form.control}
      name={name}
      render={({ field }) => (
        <FormItem className={name === "address" ? "sm:col-span-2" : undefined}>
          <FormLabel>
            {t(`emailContacts.newContact.form.${name}Label`)}{name === "email" && " *"}
          </FormLabel>
          <FormControl>
            {name === "phoneNumber" ? (
              <PhoneInput
                name={field.name}
                ref={field.ref}
                value={field.value ?? ""}
                onChange={field.onChange}
                onBlur={field.onBlur}
                autoComplete={autoComplete}
              />
            ) : (
              <Input
                {...field}
                inputMode={name === "email" ? "email" : undefined}
                autoComplete={autoComplete}
                placeholder={t(`emailContacts.newContact.form.${name}Placeholder`)}
              />
            )}
          </FormControl>
          <FormMessage />
        </FormItem>
      )}
    />
  );

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="ct-add-dialog flex flex-col gap-0 overflow-clip p-0 shadow-2xl">
        <DialogHeader className="ct-add-header shrink-0 flex-row items-center gap-3 space-y-0 border-b text-left">
          <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-[#cfe3ff] text-[#14151c]">
            <UserPlus className="h-5 w-5" aria-hidden="true" />
          </span>
          <div>
            <DialogTitle className="text-[22px] font-extrabold leading-tight tracking-[-0.04em]">
              {t("emailContacts.addContact")}
            </DialogTitle>
            <DialogDescription className="mt-1 text-[13px]">
              {t("emailContacts.newContact.subtitle")}
            </DialogDescription>
          </div>
        </DialogHeader>

        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="flex min-h-0 flex-col">
            <div className="ct-add-fields relative space-y-5 overflow-y-auto overscroll-contain">
              <div className="grid gap-4 sm:grid-cols-2">
                {textField("firstName", "given-name")}
                {textField("lastName", "family-name")}
                {textField("email", "email")}
                {textField("phoneNumber", "tel")}
                {showShop && (
                  <FormField
                    control={form.control}
                    name="shopId"
                    render={({ field }) => (
                      <FormItem className="sm:col-span-2">
                        <FormLabel>{t("emailContacts.newContact.form.shopLabel")} *</FormLabel>
                        {shopsFailed ? (
                          <p role="alert" className="text-sm text-destructive">
                            {t("shops.toasts.fetchError")}{" "}
                            <button type="button" className="underline" onClick={() => retryShops()}>
                              {t("emailContacts.retry")}
                            </button>
                          </p>
                        ) : (
                          <Select value={field.value} onValueChange={field.onChange} disabled={shopsUnavailable}>
                            <FormControl>
                              <SelectTrigger ref={field.ref}>
                                <SelectValue placeholder={
                                  shopsLoading ? t("shops.loading") :
                                  !activeShops.length ? t("formsPage.noShops") :
                                  t("emailContacts.newContact.form.shopPlaceholder")
                                } />
                              </SelectTrigger>
                            </FormControl>
                            <SelectContent className="ct-pop">
                              {activeShops.map((shop) => (
                                <SelectItem key={shop.id} value={shop.id}>
                                  {shop.name}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        )}
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                )}
                <FormField
                  control={form.control}
                  name="dateOfBirth"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>{t("emailContacts.newContact.form.birthDateLabel")}</FormLabel>
                      <Popover>
                        <PopoverTrigger asChild>
                          <FormControl>
                            <Button
                              variant="outline"
                              type="button"
                              className={cn("w-full justify-between", !field.value && "text-muted-foreground")}
                            >
                              {field.value ? format(field.value, "PPP") : t("emailContacts.newContact.form.birthDatePlaceholder")}
                              <CalendarIcon className="opacity-60" />
                            </Button>
                          </FormControl>
                        </PopoverTrigger>
                        <PopoverContent className="ct-pop z-[20001] w-auto max-w-[96vw] rounded-2xl border-0 p-0" align="start">
                          <CalendarComponent
                            selected={field.value ?? undefined}
                            onSelect={field.onChange}
                            disabled={{ after: new Date(), before: new Date("1900-01-01") }}
                            fromYear={1920}
                            toYear={new Date().getFullYear()}
                          />
                        </PopoverContent>
                      </Popover>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="gender"
                  render={({ field }) => <ContactGenderSelect value={field.value} onChange={field.onChange} />}
                />
                <FormField
                  control={form.control}
                  name="preferredLanguage"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>{t("emailContacts.newContact.form.preferredLanguageLabel")}</FormLabel>
                      <Select onValueChange={field.onChange} value={field.value || "en"}>
                        <FormControl>
                          <SelectTrigger>
                            <SelectValue placeholder={t("emailContacts.newContact.form.preferredLanguagePlaceholder")} />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent className="ct-pop">
                          <SelectItem value="en">English</SelectItem>
                          <SelectItem value="es">Español</SelectItem>
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                {/* Status Field */}
                <FormField
                  control={form.control}
                  name="status"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>{t('emailContacts.newContact.form.statusLabel')}</FormLabel>
                      <Select onValueChange={field.onChange} defaultValue={field.value}>
                        <FormControl>
                          <SelectTrigger>
                            <SelectValue placeholder={t('emailContacts.newContact.form.statusPlaceholder')} />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent className="ct-pop">
                          <SelectItem value="active">{t('emailContacts.filters.active')}</SelectItem>
                          <SelectItem value="inactive">{t('emailContacts.filters.inactive')}</SelectItem>
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>

              <details className="group rounded-2xl border">
                <summary className="flex cursor-pointer items-center gap-2 rounded-2xl p-4 font-bold hover:bg-muted">
                  <MapPin className="h-4 w-4 shrink-0" />
                  {t("emailContacts.newContact.form.addressSectionTitle")}
                  <ChevronDown className="ml-auto h-4 w-4 shrink-0 transition-transform group-open:rotate-180" />
                </summary>
                <div className="grid gap-4 p-4 pt-1 sm:grid-cols-2">
                  {textField("address", "street-address")}
                  {textField("city", "address-level2")}
                  {textField("state", "address-level1")}
                  {textField("zipCode", "postal-code")}
                  {textField("country", "country-name")}
                </div>
              </details>

              {/* Custom Fields */}
              {customFieldDefs.length > 0 && (
                <div className="space-y-4 border-t pt-5">
                  <h3 className="text-base font-extrabold tracking-tight flex items-center gap-2">
                    <Settings2 className="w-4 h-4" />
                    {t("contactDrawer.contactInfo.customFields")}
                  </h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    {customFieldDefs.map((cf: any) => {
                      const mask = cf.mask;
                      return (
                      <div key={cf.id} className={`space-y-1.5${mask === 'multi_line' ? ' sm:col-span-2' : ''}`}>
                        <Label>
                          {cf.label}
                          {cf.isRequired && <span className="text-red-500 dark:text-red-400 ml-1">*</span>}
                        </Label>
                        {cf.fieldType === 'text' && mask === 'multi_line' && (
                          <Textarea
                            placeholder={cf.placeholder || `Enter ${cf.label.toLowerCase()}...`}
                            value={customFieldValues[cf.id] || ''}
                            rows={3}
                            onChange={(e) => setCustomFieldValues(prev => ({ ...prev, [cf.id]: e.target.value }))}
                          />
                        )}
                        {cf.fieldType === 'text' && mask !== 'multi_line' && (
                          <Input
                            placeholder={cf.placeholder || `Enter ${cf.label.toLowerCase()}...`}
                            value={customFieldValues[cf.id] || ''}
                            onChange={(e) => setCustomFieldValues(prev => ({ ...prev, [cf.id]: e.target.value }))}
                          />
                        )}
                        {cf.fieldType === 'number' && mask === 'phone_with_area' && (
                          <PhoneInput
                            placeholder={cf.placeholder || undefined}
                            value={customFieldValues[cf.id] || ''}
                            onChange={(value) => setCustomFieldValues(prev => ({ ...prev, [cf.id]: value }))}
                          />
                        )}
                        {cf.fieldType === 'number' && mask === 'phone_no_area' && (
                          <Input
                            type="tel"
                            inputMode="tel"
                            placeholder={cf.placeholder || '123-4567'}
                            value={customFieldValues[cf.id] || ''}
                            onChange={(e) => setCustomFieldValues(prev => ({ ...prev, [cf.id]: e.target.value.replace(/[^\d\s-]/g, '') }))}
                          />
                        )}
                        {cf.fieldType === 'number' && mask !== 'phone_with_area' && mask !== 'phone_no_area' && (
                          <Input
                            type="number"
                            step={mask === 'currency' ? '0.01' : mask === 'percentage' ? '1' : 'any'}
                            placeholder={cf.placeholder || (mask === 'currency' ? '0.00' : mask === 'percentage' ? '0' : '0')}
                            value={customFieldValues[cf.id] || ''}
                            onChange={(e) => setCustomFieldValues(prev => ({ ...prev, [cf.id]: e.target.value }))}
                          />
                        )}
                        {cf.fieldType === 'url' && (
                          <Input
                            type="url"
                            placeholder={cf.placeholder || 'https://...'}
                            value={customFieldValues[cf.id] || ''}
                            onChange={(e) => setCustomFieldValues(prev => ({ ...prev, [cf.id]: e.target.value }))}
                          />
                        )}
                        {cf.fieldType === 'date' && mask === 'time_only' && (
                          <Input
                            type="time"
                            value={customFieldValues[cf.id] || ''}
                            onChange={(e) => setCustomFieldValues(prev => ({ ...prev, [cf.id]: e.target.value }))}
                          />
                        )}
                        {cf.fieldType === 'date' && mask === 'date_time' && (
                          <Input
                            type="datetime-local"
                            value={customFieldValues[cf.id] || ''}
                            onChange={(e) => setCustomFieldValues(prev => ({ ...prev, [cf.id]: e.target.value }))}
                          />
                        )}
                        {cf.fieldType === 'date' && mask !== 'time_only' && mask !== 'date_time' && (
                          <Input
                            type="date"
                            value={customFieldValues[cf.id] || ''}
                            onChange={(e) => setCustomFieldValues(prev => ({ ...prev, [cf.id]: e.target.value }))}
                          />
                        )}
                        {cf.fieldType === 'select' && (
                          <Select
                            value={customFieldValues[cf.id] || ''}
                            onValueChange={(val) => setCustomFieldValues(prev => ({ ...prev, [cf.id]: val }))}
                          >
                            <SelectTrigger>
                              <SelectValue placeholder={cf.placeholder || `Select ${cf.label.toLowerCase()}...`} />
                            </SelectTrigger>
                            <SelectContent className="ct-pop">
                              {(cf.options || []).map((opt: string) => (
                                <SelectItem key={opt} value={opt}>{opt}</SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        )}
                        {cf.fieldType === 'boolean' && (
                          <div className="flex items-center space-x-2 pt-1">
                            <Checkbox
                              id={`add-cf-${cf.id}`}
                              checked={customFieldValues[cf.id] === 'true'}
                              onCheckedChange={(checked) => setCustomFieldValues(prev => ({ ...prev, [cf.id]: checked ? 'true' : 'false' }))}
                            />
                            <Label htmlFor={`add-cf-${cf.id}`} className="text-sm text-muted-foreground cursor-pointer">
                              {cf.placeholder || 'Yes'}
                            </Label>
                          </div>
                        )}
                      </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Email Lists */}
              {lists.length > 0 && (
                <div>
                  <Label className="flex items-center gap-2 mb-1">
                    <List className="w-4 h-4" />
                    {t('emailContacts.newContact.form.emailListsLabel')}
                  </Label>
                  <p className="mb-3 text-[13px] text-muted-foreground">
                    {t('emailContacts.newContact.form.emailListsDescription')}
                  </p>
                  <div className="space-y-2 max-h-32 overflow-y-auto">
                    {lists.map((list) => (
                      <div key={list.id} className="flex items-center space-x-2">
                        <Checkbox
                          id={`list-${list.id}`}
                          checked={selectedLists.includes(list.id)}
                          onCheckedChange={() => toggleList(list.id)}
                        />
                        <Label
                          htmlFor={`list-${list.id}`}
                          className="text-sm font-medium leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70"
                        >
                          {list.name}
                          {list.description && (
                            <span className="text-gray-500 dark:text-gray-400 ml-2">- {list.description}</span>
                          )}
                        </Label>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Tags */}
              {tags.length > 0 && (
                <div>
                  <Label className="flex items-center gap-2 mb-1">
                    <Tag className="w-4 h-4" />
                    {t('emailContacts.newContact.form.tagsLabel')}
                  </Label>
                  <p className="mb-3 text-[13px] text-muted-foreground">
                    {t('emailContacts.newContact.form.tagsDescription')}
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {tags.map((tag) => (
                      <button
                        type="button"
                        key={tag.id}
                        aria-pressed={selectedTags.includes(tag.id)}
                        className="rounded-full border px-3 py-1.5 text-xs font-bold"
                        style={{
                          backgroundColor: selectedTags.includes(tag.id) ? tag.color : undefined,
                          borderColor: tag.color,
                          color: selectedTags.includes(tag.id) ? 'white' : tag.color,
                        }}
                        onClick={() => toggleTag(tag.id)}
                      >
                        {tag.name}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Consent Disclosure */}
              <FormField
                control={form.control}
                name="consentGiven"
                render={({ field }) => (
                  <FormItem className="flex items-start gap-3 space-y-0 rounded-2xl bg-muted p-4">
                    <FormControl>
                      <Checkbox
                        ref={field.ref}
                        className="mt-0.5"
                        checked={field.value}
                        onCheckedChange={field.onChange}
                      />
                    </FormControl>
                    <div className="space-y-1">
                      <FormLabel className="cursor-pointer">
                        {t("emailContacts.newContact.form.consentLabel")} *
                      </FormLabel>
                      <FormDescription className="text-xs leading-relaxed">
                        {t("emailContacts.newContact.form.consentDescription")}
                      </FormDescription>
                      <FormMessage />
                    </div>
                  </FormItem>
                )}
              />
            </div>

            {/* Form Actions */}
            <div className="ct-add-actions flex shrink-0 justify-end gap-2 border-t">
              <Button
                type="button"
                variant="outline"
                onClick={() => onOpenChange(false)}
              >
                {t('emailContacts.newContact.form.cancelButton')}
              </Button>
              <Button
                type="submit"
                disabled={createContactMutation.isPending || shopsUnavailable}
                className="hover:opacity-90"
              >
                {createContactMutation.isPending ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    {t('emailContacts.newContact.form.creating')}
                  </>
                ) : (
                  <>
                    <UserPlus className="w-4 h-4" />
                    {t('emailContacts.newContact.form.createButton')}
                  </>
                )}
              </Button>
            </div>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
