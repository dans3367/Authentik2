import { useState } from "react";
import { useParams, useLocation } from "wouter";
import { useQuery, useMutation } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import { Button } from "@/components/ui/button";
import { AlertTriangle, ArrowLeft, CalendarClock, Clock, Loader2, Mail, Pencil, RefreshCw, Repeat, Trash2 } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { TemplateSelector } from "@/components/TemplateSelector";
import { useToast } from "@/hooks/use-toast";
import { useTenantPlan } from "@/hooks/useTenantPlan";
import { useRefreshCooldown } from "@/hooks/useRefreshCooldown";
import { TaskyPage } from "@/components/TaskyPage";
import { ContactIllustration } from "@/components/tasky-illustrations";
import "./contact.css";

const pad = (n: number) => String(n).padStart(2, "0");

interface ScheduledEmail {
  id: string;
  to: string[];
  subject: string;
  status: string;
  scheduledAt: string;
  createdAt: string;
  providerId?: string;
  metadata?: Record<string, any>;
  html?: string;
  text?: string;
}

interface YearlyEmail {
  id: string;
  subject: string;
  nextSendAt: string;
  lastSentAt: string | null;
  lastError: string | null;
}

export default function ScheduledEmailsTimelinePage() {
  const { id } = useParams();
  const [, navigate] = useLocation();
  const [editOpen, setEditOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState<string | null>(null);
  const [form, setForm] = useState<{ queueId?: string; subject: string; content: string; date: string; time: string }>({ subject: "", content: "", date: "", time: "" });
  const { toast } = useToast();

  const { isLight } = useTenantPlan();
  const [stopYearly, setStopYearly] = useState<YearlyEmail | null>(null);
  const yearlyQuery = useQuery<{ yearly: YearlyEmail[] }>({
    queryKey: ["/api/email-contacts", id, "yearly"],
    enabled: !!id,
    queryFn: async () => (await apiRequest("GET", `/api/email-contacts/${id}/yearly`)).json(),
    refetchOnMount: "always",
  });
  const yearly = yearlyQuery.data?.yearly ?? [];
  const stopYearlyMutation = useMutation({
    mutationFn: (yearlyId: string) => apiRequest("DELETE", `/api/email-contacts/${id}/yearly/${yearlyId}`),
    onSuccess: () => {
      setStopYearly(null);
      yearlyQuery.refetch();
    },
    onError: (error: any) => {
      toast({ title: "Could Not Stop Email", description: error?.message, variant: "destructive" });
    },
  });

  const { data, isLoading, error, refetch, isFetching } = useQuery<{ scheduled: ScheduledEmail[]}>({
    queryKey: ["/api/email-contacts", id, "scheduled"],
    enabled: !!id,
    queryFn: async () => {
      const res = await apiRequest("GET", `/api/email-contacts/${id}/scheduled`);
      if (!res.ok) {
        throw new Error("Failed to load scheduled emails");
      }
      return res.json();
    },
    // Ensure we always fetch fresh data on mount, focus, and reconnect
    staleTime: 0,
    refetchOnMount: "always",
    refetchOnWindowFocus: "always",
    refetchOnReconnect: "always",
    refetchInterval: 15000,
  });

  const { refresh, coolingDown, cooldownTitle } = useRefreshCooldown(`scheduled-emails:${id}`, refetch);

  const scheduled = data?.scheduled || [];

  const openEdit = (item: ScheduledEmail) => {
    // Local date and time: the save below reads them back as local time.
    const dt = new Date(item.scheduledAt);
    const yyyy = `${dt.getFullYear()}-${pad(dt.getMonth() + 1)}-${pad(dt.getDate())}`;
    const hhmm = `${pad(dt.getHours())}:${pad(dt.getMinutes())}`;
    setForm({ queueId: item.id, subject: item.subject || "", content: item.html || "", date: yyyy, time: hhmm });
    setEditOpen(true);
  };

  const updateMutation = useMutation({
    mutationFn: async () => {
      if (!form.queueId) return;
      const scheduleAt = new Date(`${form.date}T${form.time || "00:00"}`).toISOString();
      const res = await apiRequest("PUT", `/api/email-contacts/${id}/scheduled/${form.queueId}`, {
        subject: form.subject,
        html: form.content,
        scheduleAt,
      });
      if (!res.ok) throw new Error("Failed to update");
      return res.json();
    },
    onSuccess: () => {
      setEditOpen(false);
      toast({
        title: "Email Updated",
        description: "Scheduled email has been updated successfully.",
      });
      refetch();
    },
    onError: (error: any) => {
      toast({
        title: "Update Failed",
        description: error?.message || "Failed to update scheduled email. Please try again.",
        variant: "destructive",
      });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (queueId: string) => {
      const res = await apiRequest("DELETE", `/api/email-contacts/${id}/scheduled/${queueId}`);
      if (!res.ok) throw new Error("Failed to delete");
      return res.json();
    },
    onSuccess: () => {
      setDeleteOpen(null);
      refetch();
    },
    onError: (error: any) => {
      toast({
        title: "Delete Failed",
        description: error?.message || "Failed to delete scheduled email. Please try again.",
        variant: "destructive",
      });
    },
  });

  const handleTemplateSelect = (template: { subject: string; content: string }) => {
    setForm({ ...form, subject: template.subject, content: template.content });
  };

  const backToContact = () => navigate(`/contacts/view/${id}`);
  const sorted = [...scheduled].sort((a, b) => new Date(a.scheduledAt).getTime() - new Date(b.scheduledAt).getTime());

  return (
    <TaskyPage
      title="Scheduled Emails"
      titleTestId="text-scheduled-emails-title"
      illustration={<ContactIllustration />}
      intro="Upcoming scheduled sends for this contact"
      className="contact-page"
      actions={
        <>
          <button className="nl-btn" onClick={backToContact}>
            <ArrowLeft size={16} />
            Back to Contact
          </button>
          <button className="nl-btn" onClick={refresh} disabled={isFetching || coolingDown} title={cooldownTitle}>
            <RefreshCw size={16} className={isFetching ? "animate-spin" : undefined} />
            Refresh
          </button>
          <button className="nl-btn nl-primary" onClick={() => navigate(`/contacts/view/${id}/schedule`)}>
            <Clock size={16} />
            New Scheduled Email
          </button>
        </>
      }
    >
      {yearlyQuery.isError && (
        <div className="ct-empty" role="alert">
          <h2>Failed to load yearly emails.</h2>
          <button className="nl-btn" onClick={() => yearlyQuery.refetch()}>Try again</button>
        </div>
      )}
      {yearly.length > 0 && (
        <>
          <div className="ct-toolbar">
            <h2>
              Every year
              <span>{yearly.length}</span>
            </h2>
          </div>
          <ol className="cs-timeline" style={{ marginBottom: 32 }}>
            {yearly.map((item) => {
              const next = new Date(item.nextSendAt);
              return (
                <li key={item.id} className="cs-item">
                  <time className="cs-date" dateTime={item.nextSendAt}>
                    <small>{next.toLocaleDateString(undefined, { month: "short" })}</small>
                    <strong>{next.getDate()}</strong>
                  </time>
                  <div className="cs-body">
                    <div className="cs-chips">
                      <span>
                        <Repeat size={13} />
                        Next: {next.toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" })}
                      </span>
                    </div>
                    <h3 title={item.subject}>{item.subject}</h3>
                    <div className="cs-meta">
                      <span>{item.lastSentAt ? `Last sent ${new Date(item.lastSentAt).toLocaleDateString()}` : "Not sent yet"}</span>
                      {item.lastError && <span>{item.lastError}</span>}
                    </div>
                  </div>
                  <div className="ct-entry-tools">
                    <button className="ct-remove" title="Stop" aria-label={`Stop ${item.subject}`} onClick={() => setStopYearly(item)}>
                      <Trash2 size={16} />
                    </button>
                  </div>
                </li>
              );
            })}
          </ol>
        </>
      )}

      <div className="ct-toolbar" hidden={isLight && !sorted.length}>
        <h2>
          Timeline
          {!isLoading && !error && <span>{scheduled.length}</span>}
        </h2>
      </div>

      {isLoading ? (
        <div className="ct-empty" role="status">
          <Loader2 className="animate-spin" />
          Loading scheduled emails...
        </div>
      ) : error ? (
        <div className="ct-empty" role="alert">
          <AlertTriangle size={34} />
          <h2>Failed to load scheduled emails.</h2>
          <button className="nl-btn" onClick={() => refetch()}>
            Try again
          </button>
        </div>
      ) : sorted.length === 0 ? !(isLight && yearly.length) && (
        <div className="ct-empty">
          <CalendarClock size={34} />
          <h2>No scheduled emails for this contact.</h2>
          <button className="nl-btn nl-primary" onClick={() => navigate(`/contacts/view/${id}/schedule`)}>
            <Clock size={16} />
            New Scheduled Email
          </button>
        </div>
      ) : (
        <ol className="cs-timeline">
          {sorted.map((item) => {
            const when = new Date(item.scheduledAt);
            const state = item.status === "retrying" ? "scheduled" : item.status;
            return (
              <li key={item.id} className="cs-item">
                <time className="cs-date" dateTime={item.scheduledAt}>
                  <small>{when.toLocaleDateString(undefined, { month: "short" })}</small>
                  <strong>{when.getDate()}</strong>
                </time>
                <div className="cs-body">
                  <div className="cs-chips">
                    <span>
                      <Clock size={13} />
                      {when.toLocaleString(undefined, { weekday: "short", year: "numeric", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })}
                    </span>
                    <span className="cs-state" data-state={state}>{state}</span>
                  </div>
                  <h3 title={item.subject}>{item.subject || "(no subject)"}</h3>
                  <div className="cs-meta">
                    <span>
                      <Mail size={13} />
                      to {item.to?.[0] || "(unknown)"}
                    </span>
                    <span>Created {new Date(item.createdAt).toLocaleString()}</span>
                  </div>
                </div>
                <div className="ct-entry-tools">
                  {!isLight && (
                    <button title="Edit" aria-label={`Edit ${item.subject || "scheduled email"}`} onClick={() => openEdit(item)}>
                      <Pencil size={16} />
                    </button>
                  )}
                  <button
                    className="ct-remove"
                    title="Delete"
                    aria-label={`Delete ${item.subject || "scheduled email"}`}
                    onClick={() => setDeleteOpen(item.id)}
                  >
                    <Trash2 size={16} />
                  </button>
                </div>
              </li>
            );
          })}
        </ol>
      )}

      {/* Edit Dialog */}
      <Dialog open={editOpen} onOpenChange={setEditOpen}>
        <DialogContent className="tasky-dialog tasky-form cs-edit">
          <DialogHeader>
            <DialogTitle>Edit Scheduled Email</DialogTitle>
            <DialogDescription>Update subject, content, or schedule time.</DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <Label>Message Content</Label>
              <TemplateSelector onSelect={handleTemplateSelect} />
            </div>
            <div>
              <Label>Subject</Label>
              <Input className="mt-2" value={form.subject} onChange={(e) => setForm({ ...form, subject: e.target.value })} />
            </div>
            <div>
              <Label>Content</Label>
              <Textarea className="mt-2 min-h-[140px]" value={form.content} onChange={(e) => setForm({ ...form, content: e.target.value })} />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <Label>Date</Label>
                <Input type="date" className="mt-2" value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} />
              </div>
              <div>
                <Label>Time</Label>
                <Input type="time" className="mt-2" value={form.time} onChange={(e) => setForm({ ...form, time: e.target.value })} />
              </div>
            </div>
            <div className="cs-dialog-actions">
              <Button variant="outline" onClick={() => setEditOpen(false)}>Cancel</Button>
              <Button onClick={() => updateMutation.mutate()} disabled={updateMutation.isPending}>
                {updateMutation.isPending ? "Saving..." : "Save Changes"}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Stop yearly confirmation */}
      <Dialog open={!!stopYearly} onOpenChange={(open) => { if (!open) setStopYearly(null); }}>
        <DialogContent className="tasky-dialog">
          <DialogHeader>
            <DialogTitle>Stop Yearly Email</DialogTitle>
            <DialogDescription>“{stopYearly?.subject}” will no longer be sent to this customer.</DialogDescription>
          </DialogHeader>
          <div className="cs-dialog-actions">
            <Button variant="outline" onClick={() => setStopYearly(null)}>Cancel</Button>
            <Button variant="destructive" onClick={() => stopYearly && stopYearlyMutation.mutate(stopYearly.id)} disabled={stopYearlyMutation.isPending}>
              {stopYearlyMutation.isPending ? "Stopping..." : "Stop"}
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation */}
      <Dialog open={!!deleteOpen} onOpenChange={(o) => { if (!o) setDeleteOpen(null); }}>
        <DialogContent className="tasky-dialog">
          <DialogHeader>
            <DialogTitle>Delete Scheduled Email</DialogTitle>
            <DialogDescription>This will remove the scheduled email from the queue.</DialogDescription>
          </DialogHeader>
          <div className="cs-dialog-actions">
            <Button variant="outline" onClick={() => setDeleteOpen(null)}>Cancel</Button>
            <Button variant="destructive" onClick={() => deleteOpen && deleteMutation.mutate(deleteOpen)} disabled={deleteMutation.isPending}>
              {deleteMutation.isPending ? "Deleting..." : "Delete"}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </TaskyPage>
  );
}
