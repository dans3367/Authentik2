import { sanitizeHtmlForPreview } from "@/utils/sanitize-html";
import { useState, useRef, useCallback, useMemo } from "react";
import { useParams, useLocation, useSearch } from "wouter";
import { useQuery, useMutation } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import RichTextEditor from "@/components/RichTextEditor";
import { ArrowLeft, Calendar, Clock, AlertTriangle, Eye, Paperclip, X, FileText, Image, FileSpreadsheet, File, Loader2 } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { TemplateSelector } from "@/components/TemplateSelector";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { TIMEZONE_OPTIONS } from "@/utils/appointment-utils";
import { useToast } from "@/hooks/use-toast";
import { useTenantPlan } from "@/hooks/useTenantPlan";
import { wrapInEmailPreview } from "@/utils/email-preview-wrapper";
import { TaskyPage } from "@/components/TaskyPage";
import { ContactIllustration } from "@/components/tasky-illustrations";
import "./contact.css";

// 40MB total limit (including base64 overhead ~33%)
const MAX_TOTAL_RAW_SIZE = 30 * 1024 * 1024; // 30MB raw = ~40MB after base64
const MAX_FILES = 10;

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function getFileIcon(type: string) {
  if (type.startsWith("image/")) return Image;
  if (type.includes("spreadsheet") || type.includes("excel") || type === "text/csv") return FileSpreadsheet;
  if (type.includes("pdf") || type.includes("word") || type.includes("document") || type === "text/plain") return FileText;
  return File;
}

export default function ScheduleContactEmailPage() {
  const { id } = useParams();
  const [, navigate] = useLocation();
  const [subject, setSubject] = useState("");
  const [content, setContent] = useState("");
  const [date, setDate] = useState("");
  const [time, setTime] = useState("");
  const { isLight } = useTenantPlan();
  const [repeat, setRepeat] = useState(new URLSearchParams(useSearch()).get("repeat") === "yearly" ? "yearly" : "once");
  const yearly = isLight || repeat === "yearly"; // Light only includes yearly contact
  const [isUsingTemplate, setIsUsingTemplate] = useState(false);
  const [timezone, setTimezone] = useState(Intl.DateTimeFormat().resolvedOptions().timeZone || "America/Chicago");
  const [showPreview, setShowPreview] = useState(false);
  const [attachments, setAttachments] = useState<globalThis.File[]>([]);
  const [isDragOver, setIsDragOver] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const { toast } = useToast();

  const totalAttachmentSize = attachments.reduce((sum, f) => sum + f.size, 0);
  const estimatedBase64Size = Math.ceil(totalAttachmentSize / 3) * 4;

  const addFiles = useCallback((files: FileList | globalThis.File[]) => {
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
      if (newTotal > MAX_TOTAL_RAW_SIZE) {
        toast({
          title: "Attachments too large",
          description: `Total size (${formatFileSize(newTotal)}) exceeds the ~30MB limit (40MB after encoding).`,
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

  const handleDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragOver(true);
  }, []);

  const handleDragLeave = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragOver(false);
  }, []);

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragOver(false);
    if (e.dataTransfer.files.length > 0) {
      addFiles(e.dataTransfer.files);
    }
  }, [addFiles]);

  // Load contact for context and validation
  const { data: contactResp, isLoading: contactLoading, error: contactError } = useQuery({
    queryKey: ["/api/email-contacts", id],
    enabled: !!id,
    queryFn: async () => {
      const res = await apiRequest("GET", `/api/email-contacts/${id}`);
      if (!res.ok) throw new Error("Failed to load contact");
      return res.json();
    },
  });

  const contact = (contactResp as any)?.contact;

  // Bounce/suppression check
  const { data: bouncedCheck } = useQuery({
    queryKey: ["/api/bounced-emails/check", contact?.email],
    enabled: !!contact?.email,
    queryFn: async ({ queryKey }) => {
      const res = await apiRequest("GET", `/api/bounced-emails/check/${encodeURIComponent(String(queryKey[1]))}`);
      return res.json();
    },
  });

  // Fetch master email design for preview wrapper
  const { data: masterDesign } = useQuery({
    queryKey: ["/api/master-email-design"],
    queryFn: async () => {
      const response = await fetch('/api/master-email-design', {
        credentials: 'include',
      });
      if (!response.ok) throw new Error('Failed to fetch email design');
      return response.json();
    },
  });

  const isEmailSuppressed = contact?.status === 'suppressed' || !!bouncedCheck?.isSuppressed || (!!bouncedCheck?.isBounced && bouncedCheck?.bounceType === 'suppressed');
  const isUnsubscribed = contact?.status === "unsubscribed" || contact?.status === "bounced" || !!bouncedCheck?.isBounced || isEmailSuppressed;

  const suppressedSinceFormatted = bouncedCheck?.suppressedSince
    ? new Date(bouncedCheck.suppressedSince).toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' })
    : null;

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
    const formattedContent = content ? sanitizeHtmlForPreview(content) : "<p style='color:#94a3b8;'>No content yet...</p>";
    const bodyContent = `
      <div style="padding:64px 48px;min-height:200px;">
        <div style="font-size:16px;line-height:1.625;color:#334155;">
          ${formattedContent}
        </div>
      </div>
    `;

    return wrapInEmailPreview(bodyContent, {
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
    });
  }, [content, masterDesign, parsedSocialLinks]);

  const isBounced = contact?.status === "bounced" || !!bouncedCheck?.isBounced;
  let suppressedTitle = "Suppressed Contact";

  if (isEmailSuppressed) {
    suppressedTitle = "Suppressed Email Address";
  } else if (isBounced) {
    suppressedTitle = "Bounced Contact";
  } else if (contact?.status === "unsubscribed") {
    suppressedTitle = "Unsubscribed Contact";
  }

  const scheduleMutation = useMutation({
    mutationFn: async () => {
      if (yearly) {
        const response = await apiRequest("POST", `/api/email-contacts/${id}/yearly`, {
          subject,
          html: content,
          date,
          time: time || "00:00",
          timezone,
        });
        return response.json();
      }
      if (attachments.length > 0) {
        // Use FormData for multipart/form-data when attachments are present
        const formData = new FormData();
        formData.append("subject", subject);
        formData.append("html", content);
        formData.append("date", date);
        formData.append("time", time || "00:00");
        formData.append("timezone", timezone);
        attachments.forEach((file) => {
          formData.append("attachments", file);
        });

        const response = await fetch(`/api/email-contacts/${id}/schedule`, {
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
        // Use JSON when no attachments (standard path)
        return apiRequest("POST", `/api/email-contacts/${id}/schedule`, {
          subject,
          html: content,
          date,
          time: time || "00:00",
          timezone,
        }).then((r) => r.json());
      }
    },
    onSuccess: (result) => {
      if (yearly) {
        toast({
          title: "Yearly Email Scheduled",
          description: `First email: ${new Date(result.yearly.nextSendAt).toLocaleDateString(undefined, { dateStyle: "long" })}, then every year.`,
        });
        navigate(`/contacts/view/${id}/scheduled`);
        return;
      }
      toast({
        title: "Email Scheduled",
        description: `Your email has been scheduled for ${date} at ${time || "00:00"} (${timezone}).`,
      });
      navigate(`/contacts/view/${id}`);
    },
    onError: (error: any) => {
      toast({
        title: "Scheduling Failed",
        description: error?.message || "Failed to schedule email. Please try again.",
        variant: "destructive",
      });
    },
  });

  const scheduleWarningMessage = isEmailSuppressed
    ? `This email address has been suppressed${suppressedSinceFormatted ? ` since ${suppressedSinceFormatted}` : ''}${bouncedCheck?.suppressionReason ? ` due to: ${bouncedCheck.suppressionReason}` : ''}. No outgoing communication of any kind (individual emails, scheduled emails, birthday letters, or newsletters) can be sent to this address. The email provider has flagged this address and further sending attempts may harm your sender reputation.`
    : "This customer has unsubscribed from the mailing list. Please do not send marketing or promotional emails to this contact. You may still send direct or scheduled messages if needed.";

  const canSubmit = !!subject && !!content && !!date && !!id && !isEmailSuppressed;

  const handleTemplateSelect = (template: { subject: string; content: string }) => {
    setSubject(template.subject);
    setContent(template.content);
    setIsUsingTemplate(true);
  };

  const handleUseCustomMessage = () => {
    setIsUsingTemplate(false);
    // Clear content if switching from template
    if (isUsingTemplate) {
      setSubject("");
      setContent("");
    }
  };

  const yearlyDay = date && new Date(`${date}T00:00`).toLocaleDateString(undefined, { month: "long", day: "numeric" });

  const backToContact = () => navigate(`/contacts/view/${id}`);

  if (contactLoading) {
    return (
      <TaskyPage title="Schedule Email" illustration={<ContactIllustration />} className="contact-page">
        <div className="ct-empty" role="status">
          <Loader2 className="animate-spin" />
          Loading contact...
        </div>
      </TaskyPage>
    );
  }

  if (contactError || !contact) {
    return (
      <TaskyPage title="Schedule Email" illustration={<ContactIllustration />} className="contact-page">
        <div className="ct-empty" role="alert">
          <AlertTriangle size={34} />
          <h2>Error</h2>
          <p>Failed to load contact.</p>
          <button className="nl-btn" onClick={backToContact}>
            <ArrowLeft size={16} />
            Back to Contact
          </button>
        </div>
      </TaskyPage>
    );
  }

  const contactName = [contact.firstName, contact.lastName].filter(Boolean).join(" ");

  return (
    <TaskyPage
      title="Schedule Email"
      titleTestId="text-schedule-email-title"
      illustration={<ContactIllustration />}
      intro={yearly
        ? `Send ${contact.email} a personalized email on the same day every year.`
        : `Schedule a personalized email to ${contact.email} for the exact date and time you choose.`}
      className="tasky-form contact-page cs-page"
      actions={
        <>
          <button type="button" className="nl-btn" onClick={backToContact}>
            <ArrowLeft size={16} />
            Back to Contact
          </button>
          <button type="button" className="nl-btn" onClick={() => navigate(`/contacts/view/${id}/scheduled`)}>
            <Calendar size={16} />
            View Scheduled
          </button>
        </>
      }
    >
      {(isEmailSuppressed || isUnsubscribed) && (
        <div className="cv-alert" data-tone={isEmailSuppressed ? "danger" : "warning"} role={isEmailSuppressed ? "alert" : "status"}>
          <AlertTriangle size={20} />
          <div>
            <h3>{suppressedTitle}</h3>
            <p>{scheduleWarningMessage}</p>
          </div>
        </div>
      )}

      <div className="ce-layout">
        <Card className="min-w-0">
          <CardHeader className="cs-message-head">
            <CardTitle>Message</CardTitle>
            <div className="cs-tools">
              {isUsingTemplate && (
                <button type="button" className="nl-btn" onClick={handleUseCustomMessage}>
                  Use Custom Message
                </button>
              )}
              {(subject || content) && (
                <button type="button" className="nl-btn" onClick={() => setShowPreview(true)}>
                  <Eye size={16} />
                  Preview
                </button>
              )}
              {!isLight && <TemplateSelector onSelect={handleTemplateSelect} />}
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            <div>
              <Label>To</Label>
              <Input value={contact.email} disabled className="mt-2" />
            </div>
            <div>
              <Label>Subject</Label>
              <Input
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                placeholder="Subject..."
                className="mt-2"
                disabled={isUsingTemplate}
              />
            </div>
            <div>
              <Label>Content</Label>
              {isUsingTemplate ? (
                <div className="cs-template" dangerouslySetInnerHTML={{ __html: content }} />
              ) : (
                <div className="mt-2">
                  <RichTextEditor
                    allowPromotions
                    value={content}
                    onChange={setContent}
                    placeholder="Write your email..."
                    customerInfo={{
                      firstName: contact.firstName || undefined,
                      lastName: contact.lastName || undefined,
                    }}
                  />
                </div>
              )}
            </div>

            {/* Attachments */}
            {!yearly && <div>
              <Label>Attachments</Label>
              <div
                className="cs-drop"
                data-active={isDragOver}
                tabIndex={0}
                role="button"
                aria-label="Upload attachments. Drop files here or press Enter to browse"
                onDragOver={handleDragOver}
                onDragLeave={handleDragLeave}
                onDrop={handleDrop}
                onClick={() => fileInputRef.current?.click()}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    fileInputRef.current?.click();
                  }
                }}
              >
                <span className="ct-icon">
                  <Paperclip size={18} />
                </span>
                <p>
                  Drop files here or <b>browse</b>
                </p>
                <small>Max {MAX_FILES} files, 40MB total (PDF, images, docs, spreadsheets, etc.)</small>
              </div>
              <input
                ref={fileInputRef}
                type="file"
                multiple
                className="hidden"
                onChange={(e) => {
                  if (e.target.files) addFiles(e.target.files);
                  e.target.value = "";
                }}
                disabled={scheduleMutation.isPending}
              />

              {attachments.length > 0 && (
                <div className="cs-files">
                  <ul>
                    {attachments.map((file, idx) => {
                      const Icon = getFileIcon(file.type);
                      return (
                        <li key={`${file.name}-${idx}`}>
                          <Icon size={16} />
                          <span>{file.name}</span>
                          <small>{formatFileSize(file.size)}</small>
                          <button
                            type="button"
                            aria-label={`Remove ${file.name}`}
                            onClick={(e) => { e.stopPropagation(); removeAttachment(idx); }}
                            disabled={scheduleMutation.isPending}
                          >
                            <X size={14} />
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                  <p>
                    {attachments.length} file{attachments.length !== 1 ? "s" : ""} &middot; {formatFileSize(totalAttachmentSize)} raw &middot; ~{formatFileSize(estimatedBase64Size)} encoded
                  </p>
                </div>
              )}
            </div>}
          </CardContent>
        </Card>

        <aside className="cv-side">
          <Card>
            <CardHeader>
              <CardTitle>Schedule</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              {!isLight && (
                <div>
                  <Label htmlFor="schedule-repeat">Repeat</Label>
                  <Select value={repeat} onValueChange={setRepeat}>
                    <SelectTrigger id="schedule-repeat" className="mt-2">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="once">Does not repeat</SelectItem>
                      <SelectItem value="yearly">Every year</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              )}
              <div>
                <Label htmlFor="schedule-date">Date</Label>
                <Input id="schedule-date" type="date" value={date} onChange={(e) => setDate(e.target.value)} className="mt-2" />
                {yearly && (
                  <p className="cs-hint">Sent on this day every year. A past date, such as an anniversary, starts the next time it comes round.</p>
                )}
              </div>
              <div>
                <Label>Time</Label>
                <Input type="time" value={time} onChange={(e) => setTime(e.target.value)} className="mt-2" />
              </div>
              <div>
                <Label>Timezone</Label>
                <Select value={timezone} onValueChange={setTimezone}>
                  <SelectTrigger className="mt-2">
                    <SelectValue placeholder="Select timezone" />
                  </SelectTrigger>
                  <SelectContent className="max-h-[300px]">
                    {TIMEZONE_OPTIONS.map(tz => (
                      <SelectItem key={tz.value} value={tz.value}>{tz.label}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <p className="cs-hint">The email will be sent at the scheduled time in this timezone</p>
              </div>
            </CardContent>
          </Card>

          <section className="cv-panel" data-tone="lilac" aria-label="Recipient">
            <dl className="cv-rows">
              <div>
                <dt>Recipient</dt>
                <dd>{contactName || contact.email}</dd>
              </div>
              {contactName && (
                <div>
                  <dt>Email</dt>
                  <dd>{contact.email}</dd>
                </div>
              )}
              <div>
                <dt>{yearly ? "Every year" : "Sends"}</dt>
                <dd>{date ? `${yearly ? yearlyDay : date} · ${time || "00:00"}` : "Pick a date"}</dd>
              </div>
            </dl>
          </section>
        </aside>
      </div>

      <div className="tasky-actionbar">
        <button type="button" className="nl-btn" onClick={backToContact}>
          Cancel
        </button>
        <button
          type="button"
          className="nl-btn nl-primary"
          onClick={() => scheduleMutation.mutate()}
          disabled={!canSubmit || scheduleMutation.isPending}
        >
          {scheduleMutation.isPending ? <Loader2 size={16} className="animate-spin" /> : <Clock size={16} />}
          {scheduleMutation.isPending ? "Scheduling..." : yearly ? "Schedule Every Year" : "Schedule Email"}
        </button>
      </div>

      {/* Email Preview Dialog */}
      <Dialog open={showPreview} onOpenChange={setShowPreview}>
        <DialogContent className="tasky-dialog cs-preview">
          <DialogHeader>
            <DialogTitle>Email Preview</DialogTitle>
            <DialogDescription>
              Preview of the email that will be sent to {contact?.email}
            </DialogDescription>
          </DialogHeader>
          <div className="pr-stage">
            <div className="pr-mail">
              <dl>
                <div>
                  <dt>To</dt>
                  <dd>{contact?.email}</dd>
                </div>
                <div>
                  <dt>Subject</dt>
                  <dd>{subject || "(no subject)"}</dd>
                </div>
                {date && (
                  <div>
                    <dt>Scheduled</dt>
                    <dd>{`${yearly ? `Every ${yearlyDay}` : date} ${time || "00:00"} (${timezone || Intl.DateTimeFormat().resolvedOptions().timeZone})`}</dd>
                  </div>
                )}
              </dl>
              <iframe srcDoc={previewHtml} title="Email body preview" sandbox="allow-same-origin" />
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </TaskyPage>
  );
}
