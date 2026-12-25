import { useState, useCallback, useMemo, type ReactNode } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { formatInTimeZone, fromZonedTime } from "date-fns-tz";
import { apiRequest } from "@/lib/queryClient";
import { usePermissions } from "@/hooks/usePermissions";
import { useTenantPlan } from "@/hooks/useTenantPlan";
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
import { Label } from "@/components/ui/label";
import RichTextEditor from "@/components/LazyRichTextEditor";
import { TemplateSelector } from "@/components/TemplateSelector";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { TIMEZONE_OPTIONS } from "@/utils/appointment-utils";
import { wrapInEmailPreview } from "@/utils/email-preview-wrapper";
import { sanitizeHtmlForPreview } from "@/utils/sanitize-html";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { Clock, Eye, FileText, Loader2 } from "lucide-react";
import {
  AttachmentsField,
  EmailPreviewDialog,
  MAX_FILES,
  MAX_TOTAL_SIZE,
  formatFileSize,
  hasEditorContent,
} from "@/components/email-dialog";

const DEFAULT_TIME = "09:00";
const MAX_DELAY_MS = 30 * 24 * 60 * 60 * 1000; // Same limit as the server

interface ScheduleEmailModalProps {
  contactId: string;
  contactEmail: string;
  contactName?: string;
  trigger?: ReactNode;
  disabled?: boolean;
  disabledReason?: string;
  onScheduled?: () => void;
}

export default function ScheduleEmailModal({
  contactId,
  contactEmail,
  contactName,
  trigger,
  disabled = false,
  disabledReason,
  onScheduled,
}: ScheduleEmailModalProps) {
  const [open, setOpen] = useState(false);
  const [showPreview, setShowPreview] = useState(false);
  const [subject, setSubject] = useState("");
  const [content, setContent] = useState("");
  const [date, setDate] = useState("");
  const [time, setTime] = useState(DEFAULT_TIME);
  const [timezone, setTimezone] = useState(
    Intl.DateTimeFormat().resolvedOptions().timeZone || "America/Chicago"
  );
  const [attachments, setAttachments] = useState<File[]>([]);
  const { toast } = useToast();
  const { hasPermission } = usePermissions();
  const { isLight } = useTenantPlan();

  // Browsers report zones that are not in the list; keep the current one selectable.
  const timezoneOptions = TIMEZONE_OPTIONS.some((tz) => tz.value === timezone)
    ? TIMEZONE_OPTIONS
    : [{ value: timezone, label: timezone.replace(/_/g, " ") }, ...TIMEZONE_OPTIONS];

  const sendAt = date && time ? fromZonedTime(`${date}T${time}`, timezone) : null;
  const validSendAt = sendAt && !isNaN(sendAt.getTime()) ? sendAt : null;
  const now = Date.now();
  const dateError = !validSendAt
    ? null
    : validSendAt.getTime() <= now
      ? "That time has already passed. Choose a later one."
      : validSendAt.getTime() > now + MAX_DELAY_MS
        ? "Emails can be scheduled up to 30 days ahead."
        : null;
  const sendAtText = validSendAt && formatInTimeZone(validSendAt, timezone, "EEE, MMM d, yyyy 'at' h:mm a (zzz)");

  const { data: masterDesign } = useQuery({
    queryKey: ["/api/master-email-design"],
    enabled: open,
    queryFn: async () => {
      const response = await fetch("/api/master-email-design", { credentials: "include" });
      if (!response.ok) throw new Error("Failed to fetch email design");
      return response.json();
    },
  });

  const parsedSocialLinks = useMemo(() => {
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
  }, [masterDesign]);

  const previewHtml = useMemo(() => {
    const sanitizedContent = content
      ? sanitizeHtmlForPreview(content)
      : "<p style='color:#94a3b8;'>No content yet...</p>";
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

  const addFiles = useCallback(
    (files: FileList | File[]) => {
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
    },
    [toast]
  );

  const removeAttachment = (index: number) => {
    setAttachments((prev) => prev.filter((_, i) => i !== index));
  };

  const scheduleMutation = useMutation({
    mutationFn: async () => {
      if (attachments.length > 0) {
        const formData = new FormData();
        formData.append("subject", subject);
        formData.append("html", content);
        formData.append("date", date);
        formData.append("time", time);
        formData.append("timezone", timezone);
        attachments.forEach((file) => {
          formData.append("attachments", file);
        });

        const response = await fetch(`/api/email-contacts/${contactId}/schedule`, {
          method: "POST",
          credentials: "include",
          body: formData,
        });

        if (!response.ok) {
          const data = await response.json().catch(() => ({}));
          throw new Error(data.message || `Failed to schedule email (${response.status})`);
        }

        return response.json();
      } else {
        const response = await apiRequest(
          "POST",
          `/api/email-contacts/${contactId}/schedule`,
          {
            subject,
            html: content,
            date,
            time,
            timezone,
          }
        );
        return response.json();
      }
    },
    onSuccess: () => {
      toast({
        title: "Email Scheduled",
        description: `Scheduled for ${sendAtText}.`,
      });
      setOpen(false);
      setSubject("");
      setContent("");
      setDate("");
      setTime(DEFAULT_TIME);
      setAttachments([]);
      onScheduled?.();
    },
    onError: (error: any) => {
      toast({
        title: "Scheduling Failed",
        description: error?.message || "Failed to schedule email",
        variant: "destructive",
      });
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    if (!subject.trim()) {
      toast({ title: "Validation Error", description: "Please enter a subject", variant: "destructive" });
      return;
    }
    if (!hasEditorContent(content)) {
      toast({ title: "Validation Error", description: "Please enter email content", variant: "destructive" });
      return;
    }
    if (!date) {
      toast({ title: "Validation Error", description: "Please choose a date", variant: "destructive" });
      return;
    }
    if (dateError) {
      toast({ title: "Validation Error", description: dateError, variant: "destructive" });
      return;
    }

    scheduleMutation.mutate();
  };

  const handleOpenChange = (nextOpen: boolean) => {
    setOpen(nextOpen);
    if (!nextOpen) {
      setAttachments([]);
      setShowPreview(false);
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
                      <Clock className="w-4 h-4 mr-2" />
                      Schedule Email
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
              <Clock className="w-4 h-4 mr-2" />
              Schedule Email
            </Button>
          )}
        </DialogTrigger>
      )}
      <DialogContent className="tasky-dialog se-dialog">
        <form onSubmit={handleSubmit}>
          <header>
            <DialogTitle>Schedule Email</DialogTitle>
            <DialogDescription>
              To {contactName ? <><strong>{contactName}</strong> · {contactEmail}</> : <strong>{contactEmail}</strong>}
            </DialogDescription>
          </header>

          <div className="se-body">
            <div className="se-field">
              <div className="se-label">
                <Label htmlFor="schedule-subject">Subject</Label>
                {!isLight && hasPermission("templates.view") && (
                  <TemplateSelector
                    trigger={
                      <button type="button" className="inline-flex items-center gap-1.5" disabled={scheduleMutation.isPending}>
                        <FileText size={15} />
                        Use Template
                      </button>
                    }
                    onSelect={(template) => {
                      setSubject(template.subject);
                      setContent(template.content);
                    }}
                  />
                )}
              </div>
              <Input
                id="schedule-subject"
                placeholder="What is this email about?"
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                disabled={scheduleMutation.isPending}
                required
              />
            </div>

            <div className="se-field">
              <Label asChild>
                <span>Message</span>
              </Label>
              <div className="se-editor" aria-disabled={scheduleMutation.isPending}>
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

            <div className="se-field">
              <div className="se-when">
                <div className="se-field">
                  <Label htmlFor="schedule-date">Date</Label>
                  <Input
                    id="schedule-date"
                    type="date"
                    min={formatInTimeZone(now, timezone, "yyyy-MM-dd")}
                    max={formatInTimeZone(now + MAX_DELAY_MS, timezone, "yyyy-MM-dd")}
                    value={date}
                    onChange={(e) => setDate(e.target.value)}
                    disabled={scheduleMutation.isPending}
                    required
                  />
                </div>
                <div className="se-field">
                  <Label htmlFor="schedule-time">Time</Label>
                  <Input
                    id="schedule-time"
                    type="time"
                    value={time}
                    onChange={(e) => setTime(e.target.value)}
                    disabled={scheduleMutation.isPending}
                    required
                  />
                </div>
                <div className="se-field">
                  <Label htmlFor="schedule-timezone">Timezone</Label>
                  <Select value={timezone} onValueChange={setTimezone} disabled={scheduleMutation.isPending}>
                    <SelectTrigger id="schedule-timezone">
                      <SelectValue placeholder="Select timezone" />
                    </SelectTrigger>
                    <SelectContent className="ct-pop max-h-[300px]">
                      {timezoneOptions.map((tz) => (
                        <SelectItem key={tz.value} value={tz.value}>
                          {tz.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>
              <p className="se-hint" data-error={!!dateError || undefined} aria-live="polite">
                {dateError ?? (sendAtText ? `Sends ${sendAtText}` : "Pick a date to see when this will send.")}
              </p>
            </div>

            <AttachmentsField
              files={attachments}
              onAdd={addFiles}
              onRemove={removeAttachment}
              disabled={scheduleMutation.isPending}
            />
          </div>

          <footer>
            <Button
              type="button"
              variant="ghost"
              onClick={() => setShowPreview(true)}
              disabled={scheduleMutation.isPending || !hasEditorContent(content)}
            >
              <Eye />
              Preview
            </Button>
            <Button
              type="button"
              variant="outline"
              onClick={() => handleOpenChange(false)}
              disabled={scheduleMutation.isPending}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={scheduleMutation.isPending}>
              {scheduleMutation.isPending ? <Loader2 className="animate-spin" /> : <Clock />}
              {scheduleMutation.isPending ? "Scheduling..." : "Schedule"}
            </Button>
          </footer>
        </form>
      </DialogContent>

      <EmailPreviewDialog
        open={showPreview}
        onOpenChange={setShowPreview}
        details={{ To: contactEmail, Subject: subject || "(no subject)", Sends: sendAtText }}
        html={previewHtml}
      />
    </Dialog>
  );
}
