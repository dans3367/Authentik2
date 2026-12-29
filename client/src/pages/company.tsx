import { useState, useEffect } from "react";
import { useTranslation } from "react-i18next";
import { Link, useLocation, useSearchParams } from "wouter";
import { useMutation } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Building2, Edit, Save, X, Mail, MapPin, CreditCard, Activity, Loader2, Plus } from "lucide-react";
import { TaskyPage } from "@/components/TaskyPage";
import { CompanyIllustration } from "@/components/tasky-illustrations";
import "./company.css";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { PhoneInput } from "@/components/ui/phone-input";
import { formatPhoneForDisplay } from "@/lib/phone";
import { Textarea } from "@/components/ui/textarea";
import {
  Form,
  FormControl,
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
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { useReduxAuth } from "@/hooks/useReduxAuth";
import type { Company, CreateCompanyData, UpdateCompanyData } from "@shared/schema";
import { BusinessTypeField } from "@/components/BusinessTypeField";
import { createCompanySchema, updateCompanySchema } from "@shared/companySchemas";
import { platforms, platformNames, profileLinks, socialIcon } from "@shared/socialLinks";

import { useCompanyProfile } from "@/hooks/useCompanyProfile";
import { usePermissions } from "@/hooks/usePermissions";
import { useTenantPlan } from "@/hooks/useTenantPlan";
import { CompanyLogos } from "./company-logos";
import { CompanyLogo } from "@/components/Avatar";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { CompanySubscription } from "./company-subscription";
import { CompanyAccount } from "./company-account";
import "./profile.css";

export default function CompanyPage() {
  const { toast } = useToast();
  const { user } = useReduxAuth();
  const [isEditing, setIsEditing] = useState(false);

  const { t } = useTranslation();
  const [, navigate] = useLocation();
  const [params] = useSearchParams();
  const { data: company, isLoading, isError, refetch } = useCompanyProfile();
  const individual = company?.accountType === "individual";
  const { plan, isLight } = useTenantPlan();
  const { permissions, isLoading: loadingPermissions } = usePermissions();
  const canEdit = permissions["settings.edit"] === true && (user?.role === "Owner" || user?.role === "Administrator");
  const canViewBilling = permissions["billing.view"] === true;
  const canDeleteAccount = permissions["billing.delete_account"] === true;
  const tab = params.get("tab");
  const activeTab = (tab === "subscription" && canViewBilling) || (tab === "danger" && canDeleteAccount)
    ? tab : "company";
  const changeTab = (value: string) => {
    navigate(value === "company" ? "/company" : `/company?tab=${value}`, { replace: true });
  };

  // Create company mutation
  const createCompanyMutation = useMutation({
    mutationFn: async (data: CreateCompanyData) => {
      const response = await apiRequest("POST", "/api/company", data);
      return await response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/company"] });
      setIsEditing(false);
      toast({
        title: "Success",
        description: "Company information created successfully.",
      });
    },
    onError: (error: any) => {
      toast({
        title: "Error",
        description: error.message || "Failed to create company information.",
        variant: "destructive",
      });
    },
  });

  // Update company mutation
  const updateCompanyMutation = useMutation({
    mutationFn: async (data: UpdateCompanyData) => {
      const response = await apiRequest("PATCH", "/api/company", data);
      return await response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/company"] });
      setIsEditing(false);
      toast({
        title: "Success",
        description: "Account information updated successfully.",
      });
    },
    onError: (error: any) => {
      toast({
        title: "Error",
        description: error.message || "Failed to update company information.",
        variant: "destructive",
      });
    },
  });

  // Form for create/update
  const form = useForm<CreateCompanyData | UpdateCompanyData>({
    resolver: zodResolver(company ? updateCompanySchema : createCompanySchema),
    defaultValues: {
      name: "",
      address: "",
      companyType: "",
      businessType: "",
      companyEmail: "",
      phone: "",
      website: "",
      socialLinks: {},
      description: "",
      ...(company && { isActive: true }),
    },
  });

  useEffect(() => {
    if (tab) setIsEditing(false);
  }, [tab]);

  // Update form values when company data loads
  useEffect(() => {
    if (company && isEditing) {
      form.reset({
        name: company.name,
        ...(company.accountType === "individual" && { profession: company.profession ?? "" }),
        address: company.address || "",
        companyType: company.companyType || "",
        businessType: company.businessType || "",
        companyEmail: company.companyEmail || "",
        phone: company.phone || "",
        website: company.website || "",
        socialLinks: company.socialLinks ?? {},
        description: company.description || "",
        isActive: company.isActive ?? true,
      });
    }
  }, [company, isEditing, form]);

  const handleSubmit = (data: CreateCompanyData | UpdateCompanyData) => {
    if (company) {
      updateCompanyMutation.mutate(data as UpdateCompanyData);
    } else {
      createCompanyMutation.mutate(data as CreateCompanyData);
    }
  };

  const handleEdit = () => {
    if (!canEdit) return;
    setIsEditing(true);
    if (tab) navigate("/company", { replace: true });
  };

  const handleCancel = () => {
    setIsEditing(false);
    form.reset();
  };

  const companyTypes = [
    "Corporation",
    "LLC",
    "Partnership",
    "Sole Proprietorship",
    "Non-Profit",
    "Government",
    "Other"
  ];

  const illustration = <CompanyIllustration />;

  if (isEditing) {
    return (
      <TaskyPage
        title={individual ? "Edit account" : company ? "Edit company" : "Add company"}
        illustration={illustration}
        intro={individual ? "Update your professional details" : company ? "Update your company details" : "Set up your company profile"}
        className="tasky-form company-page"
      >
          <Card>
            <CardContent className="p-6">
              <Form {...form}>
                <form onSubmit={form.handleSubmit(handleSubmit)} className="space-y-6">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    {individual ? (
                      <FormField
                        control={form.control}
                        name="profession"
                        render={({ field }) => (
                          <FormItem className="md:col-span-2">
                            <FormLabel>Profession</FormLabel>
                            <FormControl><Input maxLength={100} {...field} /></FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                    ) : <>
                      <FormField
                        control={form.control}
                        name="name"
                        render={({ field }) => (
                          <FormItem className="md:col-span-2">
                            <FormLabel>Company Name</FormLabel>
                            <FormControl>
                              <Input placeholder="Enter company name" {...field} />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />

                      <FormField
                        control={form.control}
                        name="businessType"
                        render={({ field, fieldState }) => (
                          <FormItem>
                            <BusinessTypeField
                              value={field.value ?? ""}
                              onChange={field.onChange}
                              error={fieldState.error?.message}
                              required={false}
                              showSchedule={!isLight}
                            />
                          </FormItem>
                        )}
                      />

                      <FormField
                        control={form.control}
                        name="companyType"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Legal Structure</FormLabel>
                            <Select onValueChange={field.onChange} value={field.value || ""}>
                              <FormControl>
                                <SelectTrigger>
                                  <SelectValue placeholder="Select type" />
                                </SelectTrigger>
                              </FormControl>
                              <SelectContent>
                                {companyTypes.map((type) => (
                                  <SelectItem key={type} value={type}>
                                    {type}
                                  </SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                    </>}

                    <FormField
                      control={form.control}
                      name="companyEmail"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>{individual ? "Contact email" : "Company Email"}</FormLabel>
                          <FormControl>
                            <Input type="email" placeholder="contact@example.com" {...field} />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />

                    <FormField
                      control={form.control}
                      name="phone"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Phone</FormLabel>
                          <FormControl>
                            <PhoneInput
                              name={field.name}
                              ref={field.ref}
                              value={field.value ?? ""}
                              onChange={field.onChange}
                              onBlur={field.onBlur}
                            />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />

                    <FormField
                      control={form.control}
                      name="website"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Website</FormLabel>
                          <FormControl>
                            <Input type="url" placeholder="https://example.com" {...field} />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </div>

                  <FormField
                    control={form.control}
                    name="address"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Address</FormLabel>
                        <FormControl>
                          <Textarea
                            placeholder="Enter address"
                            className="resize-none"
                            rows={3}
                            {...field}
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={form.control}
                    name="description"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Description</FormLabel>
                        <FormControl>
                          <Textarea
                            placeholder={individual ? "Describe your work" : "Enter company description"}
                            className="resize-none"
                            rows={4}
                            {...field}
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <fieldset className="space-y-4">
                    <legend className="text-lg font-bold">Social links</legend>
                    <p className="text-sm text-[var(--nl-muted)]">New Social Links blocks in newsletters start with these profiles. Leave any you don’t use blank.</p>
                    <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
                      {platforms.map(platform => <FormField key={platform} control={form.control}
                        name={`socialLinks.${platform}`}
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel className="flex items-center gap-2">
                              <img src={socialIcon(platform)} width={20} height={20} alt="" />
                              {platformNames[platform]}
                            </FormLabel>
                            <FormControl>
                              <Input type="url" placeholder="https://" maxLength={2048} {...field} value={field.value ?? ""} />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )} />)}
                    </div>
                  </fieldset>

                  <div className="tasky-actionbar cp-actions">
                    <Button
                      type="button"
                      variant="outline"
                      onClick={handleCancel}
                    >
                      <X className="mr-2 h-4 w-4" />
                      Cancel
                    </Button>
                    <Button
                      type="submit"
                      disabled={createCompanyMutation.isPending || updateCompanyMutation.isPending}
                    >
                      <Save className="mr-2 h-4 w-4" />
                      {createCompanyMutation.isPending || updateCompanyMutation.isPending
                        ? "Saving..."
                        : individual ? "Save Account Information" : "Save Company Information"}
                    </Button>
                  </div>
                </form>
              </Form>
            </CardContent>
          </Card>
      </TaskyPage>
    );
  }

  return (
    <TaskyPage
      title={t(individual ? "userMenu.individualProfile" : "userMenu.companyProfile")}
      illustration={illustration}
      className="company-page"
      actions={
        activeTab === "company" && company && canEdit && (
          <button className="nl-btn nl-primary" onClick={handleEdit}>
            <Edit size={16} />
            Edit Information
          </button>
        )
      }
    >
      <div className="pf-page">
        <Tabs value={activeTab} onValueChange={changeTab} className="space-y-8">
          {(canViewBilling || canDeleteAccount) && (
            <TabsList className="flex flex-wrap justify-start">
              <TabsTrigger value="company">{individual ? "Individual" : t("userMenu.company")}</TabsTrigger>
              {canViewBilling && <TabsTrigger value="subscription">{t("userMenu.billing")}</TabsTrigger>}
              {canDeleteAccount && <TabsTrigger value="danger" className="text-red-600">{t("profile.tabs.danger")}</TabsTrigger>}
            </TabsList>
          )}
          {canViewBilling && <TabsContent value="subscription"><CompanySubscription /></TabsContent>}
          {canDeleteAccount && <TabsContent value="danger"><CompanyAccount /></TabsContent>}
          <TabsContent value="company">
            {isLoading || (loadingPermissions && (tab === "subscription" || tab === "danger")) ? (
              <div className="ct-empty" role="status"><Loader2 className="animate-spin" /> Loading company details</div>
            ) : isError ? (
              <div className="ct-empty" role="alert">
                <p>Could not load company information.</p>
                <button className="nl-btn" onClick={() => refetch()}>{t("profile.subscription.retry")}</button>
              </div>
            ) : !company ? (
              <div className="ct-empty">
                <Building2 size={34} />
                <h2>No company information found</h2>
                <p>{canEdit ? "Get started by adding your company details." : "An owner or administrator can add company details."}</p>
                {canEdit && (
                  <button className="nl-btn nl-primary" onClick={handleEdit}>
                    <Plus size={18} /> Add Company Information
                  </button>
                )}
              </div>
            ) : (
              <CompanyDetails company={company} planName={plan?.name} isLight={isLight} canEditLogo={!individual && permissions["emails.manage_design"] === true} />
            )}
          </TabsContent>
        </Tabs>
      </div>
    </TaskyPage>
  );
}

function CompanyDetails({ company, planName, canEditLogo, isLight }: { isLight: boolean; company: Company; planName?: string; canEditLogo: boolean }) {
  const { t } = useTranslation();
  const links = profileLinks(company.socialLinks);
  return (
    <>
      <section className="cp-profile" aria-labelledby="company-name">
        <CompanyLogo name={company.name} className="cp-avatar" />
        <div>
          <h2 id="company-name">{company.name}</h2>
          <div className="cp-badges">
            {company.profession && <span className="break-all">{company.profession}</span>}
            {company.businessType && <span className="break-all">{company.businessType}</span>}
            {company.companyType && <span>{company.companyType}</span>}
            <span className="cp-status" data-active={company.isActive}>
              {company.isActive ? "Active" : "Inactive"}
            </span>
          </div>
          {company.description && <p>{company.description}</p>}
          {links.length > 0 && <div className="mt-4 flex flex-wrap gap-3">
            {links.map(({ platform, href }) => <a key={platform} href={href} target="_blank" rel="noopener noreferrer" title={platformNames[platform]}>
              <img src={socialIcon(platform)} alt={platformNames[platform]} width={28} height={28} />
            </a>)}
          </div>}
          {canEditLogo && isLight && (
            <Link href="/management?tab=design&design=email" className="mt-3 inline-block text-sm font-semibold underline underline-offset-4">
              {t("userMenu.manageLogo")}
            </Link>
          )}
        </div>
      </section>

      {canEditLogo && !isLight && <CompanyLogos key={company.tenantId} tenantId={company.tenantId} />}

      <div className="cp-grid">
        <section className="cp-tile" data-tone="blue">
          <h3>
            <span className="ct-icon"><CreditCard size={19} /></span>
            {t("profile.tabs.subscription")}
          </h3>
          <strong className="cp-lead">{planName || "—"}</strong>
        </section>

        <section className="cp-tile" data-tone="green">
          <h3>
            <span className="ct-icon"><Mail size={19} /></span>
            Contact
          </h3>
          {company.companyEmail || company.phone || company.website ? (
            <dl>
              {company.companyEmail && (
                <div>
                  <dt>Email</dt>
                  <dd><a href={`mailto:${company.companyEmail}`}>{company.companyEmail}</a></dd>
                </div>
              )}
              {company.phone && (
                <div>
                  <dt>Phone</dt>
                  <dd>{formatPhoneForDisplay(company.phone)}</dd>
                </div>
              )}
              {company.website && (
                <div>
                  <dt>Website</dt>
                  <dd>
                    <a href={company.website} target="_blank" rel="noopener noreferrer">{company.website}</a>
                  </dd>
                </div>
              )}
            </dl>
          ) : (
            <p>No contact details</p>
          )}
        </section>

        <section className="cp-tile" data-tone="lilac">
          <h3>
            <span className="ct-icon"><MapPin size={19} /></span>
            Location
          </h3>
          {company.address ? <p className="cp-address">{company.address}</p> : <p>No address added</p>}
        </section>

        <section className="cp-tile" data-tone="peach">
          <h3>
            <span className="ct-icon"><Activity size={19} /></span>
            Account Info
          </h3>
          <dl>
            <div>
              <dt>Account type</dt>
              <dd>{company.accountType === "individual" ? "Individual" : "Business"}</dd>
            </div>
            <div>
              <dt>Created</dt>
              <dd>{company.createdAt ? new Date(company.createdAt).toLocaleDateString(undefined, { dateStyle: "long" }) : "Unknown"}</dd>
            </div>
            <div>
              <dt>Last Updated</dt>
              <dd>{company.updatedAt ? new Date(company.updatedAt).toLocaleDateString(undefined, { dateStyle: "long" }) : "Unknown"}</dd>
            </div>
          </dl>
        </section>
      </div>
    </>
  );
}
