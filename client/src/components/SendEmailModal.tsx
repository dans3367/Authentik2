import { useState, useRef, useCallback, useMemo, useEffect, type ReactNode } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import RichTextEditor from "@/components/LazyRichTextEditor";
import { Label } from "@/components/ui/label";
import { Check, ChevronsUpDown, Eye, Loader2, Mail, Send } from "lucide-react";
import {
  AttachmentsField,
  EmailPreviewDialog,
  MAX_FILES,
  MAX_TOTAL_SIZE,
  formatFileSize,
  hasEditorContent,
} from "@/components/email-dialog";
import { wrapInEmailPreview } from "@/utils/email-preview-wrapper";
import { sanitizeHtmlForPreview } from "@/utils/sanitize-html";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const ACCEPTED_FILES =
  ".pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.txt,.csv,.jpg,.jpeg,.png,.gif,.webp,.zip,.json,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document,application/vnd.ms-excel,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.ms-powerpoint,application/vnd.openxmlformats-officedocument.presentationml.presentation,text/plain,text/csv,image/jpeg,image/png,image/gif,image/webp,application/zip,application/x-zip-compressed,application/json";

interface SelectableContact {
  id: string;
  email: string;
  firstName?: string | null;
  lastName?: string | null;
  status?: string;
}

function getContactDisplayName(contact: Pick<SelectableContact, "firstName" | "lastName" | "email">): string {
  const name = [contact.firstName, contact.lastName].filter(Boolean).join(" ").trim();
  return name || contact.email;
}

function parseEmailList(value: string): string[] {
  return Array.from(
    new Set(
      value
        .split(/[,\s;]+/)
        .map((email) => email.trim().toLowerCase())
        .filter(Boolean)
    )
  );
}

interface SendEmailModalProps {
  contactId: string;
  contactEmail: string;
  contactName?: string;
  trigger?: ReactNode;
  disabled?: boolean;
  disabledReason?: string;
  onEmailSent?: () => void;
}

export default function SendEmailModal({
  contactId,
  contactEmail,
  contactName,
  trigger,
  disabled = false,
  disabledReason,
  onEmailSent,
}: SendEmailModalProps) {
  const [open, setOpen] = useState(false);
  const [showPreview, setShowPreview] = useState(false);
  const [recipientPickerOpen, setRecipientPickerOpen] = useState(false);
  const [showCcInput, setShowCcInput] = useState(false);
  const [selectedContactIds, setSelectedContactIds] = useState<string[]>([contactId]);
  const [recipientSearch, setRecipientSearch] = useState("");
  const [ccInput, setCcInput] = useState("");
  const [subject, setSubject] = useState("");
  const [content, setContent] = useState("");
  const [attachments, setAttachments] = useState<File[]>([]);
  const ccInputRef = useRef<HTMLInputElement>(null);
  const { toast } = useToast();

  useEffect(() => {
    if (open) {
      setSelectedContactIds([contactId]);
      setRecipientSearch("");
      setRecipientPickerOpen(false);
      setShowCcInput(false);
    }
  }, [open, contactId]);

  useEffect(() => {
    if (showCcInput) {
      ccInputRef.current?.focus();
    }
  }, [showCcInput]);

  const { data: masterDesign } = useQuery({
    queryKey: ["/api/master-email-design"],
    enabled: open,
    queryFn: async () => {
      const response = await fetch('/api/master-email-design', {
        credentials: 'include',
      });
      if (!response.ok) throw new Error('Failed to fetch email design');
      return response.json();
    },
  });

  const { data: contactsData, isLoading: contactsLoading } = useQuery<{ contacts: SelectableContact[] }>({
    queryKey: ["/api/email-contacts", "send-email-recipients"],
    enabled: open,
    queryFn: async () => {
      const response = await apiRequest("GET", "/api/email-contacts?status=active&limit=200");
      return response.json();
    },
  });

  const currentContact = useMemo<SelectableContact>(() => ({
    id: contactId,
    email: contactEmail,
    firstName: contactName?.split(" ")[0],
    lastName: contactName?.split(" ").slice(1).join(" "),
  }), [contactId, contactEmail, contactName]);

  const allRecipientContacts = useMemo(() => {
    const map = new Map<string, SelectableContact>();
    map.set(currentContact.id, currentContact);
    for (const contact of contactsData?.contacts || []) {
      map.set(contact.id, contact);
    }
    return Array.from(map.values());
  }, [contactsData, currentContact]);

  const recipientOptions = useMemo(() => {
    const search = recipientSearch.trim().toLowerCase();
    return allRecipientContacts.filter((contact) => {
      if (!search) return true;
      return (
        contact.email.toLowerCase().includes(search) ||
        getContactDisplayName(contact).toLowerCase().includes(search)
      );
    });
  }, [allRecipientContacts, recipientSearch]);

  const selectedRecipientContacts = useMemo(() => {
    const allContacts = new Map(allRecipientContacts.map((contact) => [contact.id, contact]));
    return selectedContactIds.map((id) => allContacts.get(id)).filter(Boolean) as SelectableContact[];
  }, [allRecipientContacts, selectedContactIds]);

  const recipientTriggerLabel = useMemo(() => {
    if (selectedRecipientContacts.length === 0) return "Select recipients";
    if (selectedRecipientContacts.length === 1) {
      const recipient = selectedRecipientContacts[0];
      return `${getContactDisplayName(recipient)} (${recipient.email})`;
    }

    const firstRecipient = selectedRecipientContacts[0];
    return `${getContactDisplayName(firstRecipient)} +${selectedRecipientContacts.length - 1} more`;
  }, [selectedRecipientContacts]);

  const ccEmails = useMemo(() => parseEmailList(ccInput), [ccInput]);
  const invalidCcEmails = useMemo(() => ccEmails.filter((email) => !EMAIL_PATTERN.test(email)), [ccEmails]);

  const ccOpen = showCcInput || ccInput.length > 0;

  const toggleRecipient = (recipientId: string, checked: boolean) => {
    setSelectedContactIds((prev) => {
      if (checked) return prev.includes(recipientId) ? prev : [...prev, recipientId];
      return prev.filter((id) => id !== recipientId);
    });
  };

  const parsedSocialLinks = (() => {
    const raw = (masterDesign as any)?.socialLinks;
    if (!raw) return undefined;
    if (typeof raw === "string") {
      try {
        return JSON.parse(raw);
      } catch {
        return undefined;
      }
    }
    return raw;
  })();

  const previewHtml = useMemo(() => {
    const sanitizedContent = content ? sanitizeHtmlForPreview(content) : "<p style='color:#94a3b8;'>No content yet...</p>";
    return wrapInEmailPreview(
      `
        <div style="padding:64px 48px;min-height:200px;">
          <div style="font-size:16px;line-height:1.625;color:#334155;">
            ${sanitizedContent}
          </div>
        </div>
      `,
      {
        companyName: (masterDesign as any)?.companyName || "",
        headerMode: (masterDesign as any)?.headerMode,
        primaryColor: (masterDesign as any)?.primaryColor,
        logoUrl: (masterDesign as any)?.logoUrl,
        logoSize: (masterDesign as any)?.logoSize,
        logoAlignment: (masterDesign as any)?.logoAlignment,
        bannerUrl: (masterDesign as any)?.bannerUrl,
        showCompanyName: (masterDesign as any)?.showCompanyName,
        headerText: (masterDesign as any)?.headerText,
        footerText: (masterDesign as any)?.footerText,
        fontFamily: (masterDesign as any)?.fontFamily,
        socialLinks: parsedSocialLinks,
      }
    );
  }, [content, masterDesign, parsedSocialLinks]);

  const addFiles = useCallback((files: FileList | File[]) => {
    const newFiles = Array.from(files);
    setAttachments((prev) => {
      const combined = [...prev, ...newFiles];
      if (combined.length > MAX_FILES) {
        toast({
          title: "Too many files",
          description: `Maximum ${MAX_FILES} attachments allowed.`,
          variant: "destructive",
        });
        return prev;
      }
      const newTotal = combined.reduce((s, f) => s + f.size, 0);
      if (newTotal > MAX_TOTAL_SIZE) {
        toast({
          title: "Attachments too large",
          description: `These files add up to ${formatFileSize(newTotal)}. The limit is 30 MB.`,
          variant: "destructive",
        });
        return prev;
      }
      return combined;
    });
  }, [toast]);

  const removeAttachment = (index: number) => {
    setAttachments((prev) => prev.filter((_, i) => i !== index));
  };

  const sendEmailMutation = useMutation({
    mutationFn: async () => {
      if (attachments.length > 0) {
        // Use FormData for multipart/form-data when attachments are present
        const formData = new FormData();
        formData.append("subject", subject);
        formData.append("content", content);
        formData.append("recipientContactIds", JSON.stringify(selectedContactIds));
        if (ccEmails.length > 0) {
          formData.append("cc", JSON.stringify(ccEmails));
        }
        attachments.forEach((file) => {
          formData.append("attachments", file);
        });

        const response = await fetch(`/api/email-contacts/${contactId}/send-email`, {
          method: "POST",
          credentials: "include",
          body: formData,
        });

        if (!response.ok) {
          const data = await response.json().catch(() => ({}));
          throw new Error(data.message || `Failed to send email (${response.status})`);
        }

        return response.json();
      } else {
        // Use JSON when no attachments (standard path)
        const response = await apiRequest(
          "POST",
          `/api/email-contacts/${contactId}/send-email`,
          { subject, content, recipientContactIds: selectedContactIds, cc: ccEmails }
        );
        return response.json();
      }
    },
    onSuccess: () => {
      toast({
        title: "Email Sent",
        description: `Email successfully sent to ${selectedContactIds.length} recipient${selectedContactIds.length === 1 ? "" : "s"}`,
      });
      setOpen(false);
      setSubject("");
      setContent("");
      setCcInput("");
      setAttachments([]);
      onEmailSent?.();
    },
    onError: (error: any) => {
      toast({
        title: "Failed to Send Email",
        description: error.message || "Failed to send email",
        variant: "destructive",
      });
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    if (!subject.trim()) {
      toast({
        title: "Validation Error",
        description: "Please enter a subject",
        variant: "destructive",
      });
      return;
    }

    if (selectedContactIds.length === 0) {
      toast({
        title: "Validation Error",
        description: "Please select at least one recipient",
        variant: "destructive",
      });
      return;
    }

    if (invalidCcEmails.length > 0) {
      toast({
        title: "Validation Error",
        description: `Invalid CC email: ${invalidCcEmails[0]}`,
        variant: "destructive",
      });
      return;
    }

    if (!hasEditorContent(content)) {
      toast({
        title: "Validation Error",
        description: "Please enter email content",
        variant: "destructive",
      });
      return;
    }

    sendEmailMutation.mutate();
  };

  const handleOpenChange = (nextOpen: boolean) => {
    setOpen(nextOpen);
    if (!nextOpen) {
      setAttachments([]);
      setShowPreview(false);
      setCcInput("");
      setRecipientPickerOpen(false);
      setShowCcInput(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      {disabled && disabledReason ? (
        <TooltipProvider>
          <Tooltip>
            <TooltipTrigger asChild>
              <span className="inline-block" tabIndex={0}>
                <DialogTrigger asChild>
                  {trigger || (
                    <Button variant="outline" disabled={disabled}>
                      <Mail className="w-4 h-4 mr-2" />
                      Send Email
                    </Button>
                  )}
                </DialogTrigger>
              </span>
            </TooltipTrigger>
            <TooltipContent side="bottom" className="max-w-xs text-sm">
              <p>{disabledReason}</p>
            </TooltipContent>
          </Tooltip>
        </TooltipProvider>
      ) : (
        <DialogTrigger asChild>
          {trigger || (
            <Button variant="outline" disabled={disabled}>
              <Mail className="w-4 h-4 mr-2" />
              Send Email
            </Button>
          )}
        </DialogTrigger>
      )}
      <DialogContent className="tasky-dialog se-dialog">
        <form onSubmit={handleSubmit}>
          <header>
            <DialogTitle>Send Email</DialogTitle>
            <DialogDescription>Send to one or more contacts.</DialogDescription>
          </header>

          <div className="se-body">
            <div className="se-field">
              <div className="se-label">
                <Label htmlFor="recipients-trigger">To</Label>
                {!ccOpen && (
                  <button type="button" onClick={() => setShowCcInput(true)} disabled={sendEmailMutation.isPending}>
                    Add Cc
                  </button>
                )}
              </div>
              <Popover open={recipientPickerOpen} onOpenChange={setRecipientPickerOpen}>
                <PopoverTrigger asChild>
                  <Button
                    id="recipients-trigger"
                    type="button"
                    variant="outline"
                    role="combobox"
                    aria-expanded={recipientPickerOpen}
                    disabled={sendEmailMutation.isPending}
                    className={cn(
                      "w-full justify-between font-normal",
                      selectedRecipientContacts.length === 0 && "text-muted-foreground"
                    )}
                  >
                    <span className="truncate text-left">{recipientTriggerLabel}</span>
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
                      placeholder="Search contacts by name or email..."
                      value={recipientSearch}
                      onValueChange={setRecipientSearch}
                    />
                    <CommandList className="max-h-72 overflow-y-auto">
                      {contactsLoading ? (
                        <div className="flex items-center gap-2 px-3 py-3 text-sm text-muted-foreground">
                          <Loader2 className="h-4 w-4 animate-spin" />
                          Loading contacts...
                        </div>
                      ) : (
                        <>
                          <CommandEmpty>No matching contacts</CommandEmpty>
                          <CommandGroup>
                            {recipientOptions.map((contact) => {
                              const checked = selectedContactIds.includes(contact.id);
                              return (
                                <CommandItem
                                  key={contact.id}
                                  value={contact.id}
                                  onSelect={() => toggleRecipient(contact.id, !checked)}
                                >
                                  <Check
                                    className={cn(
                                      "mr-2 h-4 w-4",
                                      checked ? "opacity-100" : "opacity-0"
                                    )}
                                  />
                                  <div className="flex min-w-0 flex-col">
                                    <span className="truncate text-sm font-medium">
                                      {getContactDisplayName(contact)}
                                    </span>
                                    <span className="truncate text-xs text-muted-foreground">
                                      {contact.email}
                                    </span>
                                  </div>
                                </CommandItem>
                              );
                            })}
                          </CommandGroup>
                        </>
                      )}
                    </CommandList>
                  </Command>
                </PopoverContent>
              </Popover>
            </div>

            {ccOpen && (
              <div className="se-field">
                <div className="se-label">
                  <Label htmlFor="cc">Cc</Label>
                  <button
                    type="button"
                    onClick={() => {
                      setCcInput("");
                      setShowCcInput(false);
                    }}
                    disabled={sendEmailMutation.isPending}
                  >
                    Remove
                  </button>
                </div>
                <Input
                  ref={ccInputRef}
                  id="cc"
                  type="text"
                  placeholder="name@example.com, another@example.com"
                  value={ccInput}
                  onChange={(e) => setCcInput(e.target.value)}
                  disabled={sendEmailMutation.isPending}
                  aria-invalid={invalidCcEmails.length > 0}
                  aria-describedby="cc-hint"
                />
                <p id="cc-hint" className="se-hint" data-error={invalidCcEmails.length > 0 || undefined}>
                  {invalidCcEmails.length > 0
                    ? `Invalid email: ${invalidCcEmails[0]}`
                    : "Separate addresses with commas."}
                </p>
              </div>
            )}

            <div className="se-field">
              <Label htmlFor="subject">Subject</Label>
              <Input
                id="subject"
                placeholder="What is this email about?"
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                disabled={sendEmailMutation.isPending}
                required
              />
            </div>

            <div className="se-field">
              <Label asChild>
                <span>Message</span>
              </Label>
              <div className="se-editor" aria-disabled={sendEmailMutation.isPending}>
                <RichTextEditor
                  allowPromotions
                  ariaLabel="Message"
                  value={content}
                  onChange={setContent}
                  placeholder="Write your email..."
                  className="min-h-[170px]"
                  customerInfo={{
                    firstName: contactName?.split(" ")[0] || undefined,
                    lastName: contactName?.split(" ").slice(1).join(" ") || undefined,
                  }}
                />
              </div>
            </div>

            <AttachmentsField
              files={attachments}
              onAdd={addFiles}
              onRemove={removeAttachment}
              accept={ACCEPTED_FILES}
              disabled={sendEmailMutation.isPending}
            />
          </div>

          <footer>
            <Button
              type="button"
              variant="ghost"
              onClick={() => setShowPreview(true)}
              disabled={sendEmailMutation.isPending || !hasEditorContent(content)}
            >
              <Eye />
              Preview
            </Button>
            <Button
              type="button"
              variant="outline"
              onClick={() => handleOpenChange(false)}
              disabled={sendEmailMutation.isPending}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={sendEmailMutation.isPending}>
              {sendEmailMutation.isPending ? <Loader2 className="animate-spin" /> : <Send />}
              {sendEmailMutation.isPending ? "Sending..." : "Send"}
            </Button>
          </footer>
        </form>
      </DialogContent>

      <EmailPreviewDialog
        open={showPreview}
        onOpenChange={setShowPreview}
        details={{
          To: selectedRecipientContacts.map((contact) => contact.email).join(", "),
          Cc: ccEmails.join(", "),
          Subject: subject || "(no subject)",
        }}
        html={previewHtml}
      />
    </Dialog>
  );
}
