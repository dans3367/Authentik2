import { useState, useEffect } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Building2, Edit, Save, X, Mail, MapPin, User, Activity, Loader2, Plus } from "lucide-react";
import { TaskyPage } from "@/components/TaskyPage";
import { CompanyIllustration } from "@/components/tasky-illustrations";
import "./company.css";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { PhoneInput } from "@/components/ui/phone-input";
import { formatPhoneForDisplay } from "@/lib/phone";
import { Label } from "@/components/ui/label";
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
import { businessTypeLimit, createCompanySchema, updateCompanySchema } from "@shared/companySchemas";

interface CompanyWithOwner extends Company {
  owner: {
    id: string;
    firstName: string;
    lastName: string;
    email: string;
  };
}

export default function CompanyPage() {
  const { toast } = useToast();
  const { user } = useReduxAuth();
  const [isEditing, setIsEditing] = useState(false);

  // Check if user can edit company information (Owner or Administrator)
  const canEdit = user?.role === "Owner" || user?.role === "Administrator";

  // Fetch user's company
  const { data: company, isLoading } = useQuery({
    queryKey: ["/api/company", user?.tenantId ?? user?.id],
    queryFn: async () => {
      const response = await apiRequest("GET", "/api/company");
      if (!response.ok) {
        // 404 means no company exists yet
        if (response.status === 404) {
          return null;
        }
        throw new Error('Failed to fetch company');
      }
      const data = await response.json();
      return data as CompanyWithOwner | null;
    },
  });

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
        description: "Company information updated successfully.",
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
      description: "",
      ...(company && { isActive: true }),
    },
  });

  // Update form values when company data loads
  useEffect(() => {
    if (company && isEditing) {
      form.reset({
        name: company.name,
        address: company.address || "",
        companyType: company.companyType || "",
        businessType: company.businessType || "",
        companyEmail: company.companyEmail || "",
        phone: company.phone || "",
        website: company.website || "",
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
    if (company) {
      form.reset({
        name: company.name,
        address: company.address || "",
        companyType: company.companyType || "",
        businessType: company.businessType || "",
        companyEmail: company.companyEmail || "",
        phone: company.phone || "",
        website: company.website || "",
        description: company.description || "",
        isActive: company.isActive ?? true,
      });
    }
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

  if (isLoading) {
    return (
      <TaskyPage title="Company" illustration={illustration} className="company-page">
        <div className="ct-empty" role="status">
          <Loader2 className="animate-spin" />
          Loading company details
        </div>
      </TaskyPage>
    );
  }

  if (!company && !isEditing) {
    return (
      <TaskyPage title="Company" illustration={illustration} className="company-page">
        <div className="ct-empty">
          <Building2 size={34} />
          <h2>No company information found</h2>
          <p>
            {canEdit ? "Get started by adding your company details." : "Company information will be displayed here once it's added by an Owner or Administrator."}
          </p>
          {canEdit && (
            <button className="nl-btn nl-primary" onClick={() => setIsEditing(true)}>
              <Plus size={18} />
              Add Company Information
            </button>
          )}
        </div>
      </TaskyPage>
    );
  }

  if (isEditing) {
    return (
      <TaskyPage
        title={company ? "Edit company" : "Add company"}
        illustration={illustration}
        intro={company ? "Update your company details" : "Set up your company profile"}
        className="tasky-form company-page"
      >
          <Card>
            <CardContent className="p-6">
              <Form {...form}>
                <form onSubmit={form.handleSubmit(handleSubmit)} className="space-y-6">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <FormField
                      control={form.control}
                      name="name"
                      render={({ field }) => (
                        <FormItem className="col-span-2">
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
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Business Type</FormLabel>
                          <FormControl>
                            <Input placeholder="e.g. Donut shop" maxLength={businessTypeLimit} {...field} />
                          </FormControl>
                          <FormMessage />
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

                    <FormField
                      control={form.control}
                      name="companyEmail"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Company Email</FormLabel>
                          <FormControl>
                            <Input type="email" placeholder="company@example.com" {...field} />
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
                            placeholder="Enter company address"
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
                            placeholder="Enter company description"
                            className="resize-none"
                            rows={4}
                            {...field}
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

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
                        : "Save Company Information"}
                    </Button>
                  </div>
                </form>
              </Form>
            </CardContent>
          </Card>
      </TaskyPage>
    );
  }

  // This should never happen due to the guards above, but TypeScript doesn't know that
  if (!company) {
    return null;
  }

  const ownerName = [company.owner?.firstName, company.owner?.lastName].filter(Boolean).join(" ") || "Owner";
  const ownerEmail = company.owner?.email || user?.email;

  return (
    <TaskyPage
      title="Company"
      illustration={illustration}
      className="company-page"
      actions={
        canEdit && (
          <button className="nl-btn nl-primary" onClick={handleEdit}>
            <Edit size={16} />
            Edit Information
          </button>
        )
      }
    >
      <section className="cp-profile" aria-labelledby="company-name">
        <span className="cp-avatar" aria-hidden>
          {company.name.charAt(0).toUpperCase()}
        </span>
        <div>
          <h2 id="company-name">{company.name}</h2>
          <div className="cp-badges">
            {company.businessType && <span className="break-all">{company.businessType}</span>}
            {company.companyType && <span>{company.companyType}</span>}
            <span className="cp-status" data-active={company.isActive}>
              {company.isActive ? "Active" : "Inactive"}
            </span>
          </div>
          {company.description && <p>{company.description}</p>}
        </div>
      </section>

      <div className="cp-grid">
        <section className="cp-tile" data-tone="blue">
          <h3>
            <span className="ct-icon"><User size={19} /></span>
            Owner
          </h3>
          <strong className="cp-lead">{ownerName}</strong>
          <p>{ownerEmail || "No email available"}</p>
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
    </TaskyPage>
  );
}