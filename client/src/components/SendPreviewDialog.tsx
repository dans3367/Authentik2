import { useNewsletterReview } from "@/hooks/useNewsletterReview";
import { useEffect, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { AlertTriangle, AtSign, Check, Loader2, Plus, Search, Send, Users, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Checkbox } from "@/components/ui/checkbox";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";
import { previewSendPermission } from "@shared/previewSendPermission";
import "./tasky-forms.css";
import "./newsletter/send-wizard.css";

function initials(name: string) {
  const words = name.trim().split(/\s+/);
  return (words[0]?.[0] ?? "") + (words.length > 1 ? words[words.length - 1][0] : "");
}

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

interface PreviewRecipient {
  id: string;
  email: string;
  name: string;
  role: string;
  type: "user" | "contact";
}

interface SendPreviewDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  getHtmlContent: () => string;
  linkWarning?: string;
  subject?: string;
  getPuckData?: () => string;
}

export function SendPreviewDialog({
  open,
  onOpenChange,
  getHtmlContent,
  linkWarning,
  subject = "Newsletter Preview",
  getPuckData,
}: SendPreviewDialogProps) {
  const { toast } = useToast();
  const [search, setSearch] = useState("");
  const [selectedEmails, setSelectedEmails] = useState<string[]>([]);
  const [sending, setSending] = useState(false);
  const [agreed, setAgreed] = useState(false);

  const MAX_RECIPIENTS = 5;

  useEffect(() => {
    if (!open) {
      setSearch("");
      setSelectedEmails([]);
      setSending(false);
      setAgreed(false);
    }
  }, [open]);

  const toggleEmail = (email: string) => {
    setSelectedEmails((prev) => {
      if (prev.includes(email)) {
        return prev.filter((e) => e !== email);
      }
      if (prev.length >= MAX_RECIPIENTS) {
        toast({ title: "Limit reached", description: `You can select up to ${MAX_RECIPIENTS} recipients.`, variant: "destructive" });
        return prev;
      }
      return [...prev, email];
    });
  };

  const { data, isLoading, isError, refetch } = useQuery<{ recipients: PreviewRecipient[] }>({
    queryKey: ["/api/newsletters/preview-recipients"],
    queryFn: async () => {
      const res = await apiRequest("GET", "/api/newsletters/preview-recipients");
      return res.json();
    },
    enabled: open,
  });

  const review = useNewsletterReview(open);
  const recipients = data?.recipients || [];
  const teamEmails = useMemo(() => new Set(recipients.map((r) => r.email.toLowerCase())), [recipients]);
  // Addresses outside the team need the sender to confirm they may email them.
  const outsideEmails = selectedEmails.filter((email) => !teamEmails.has(email.toLowerCase()));
  const needsAgreement = outsideEmails.length > 0;

  // When review is required the server only accepts active team members.
  const teamOnly = review.data?.enabled === true;
  const query = search.trim().toLowerCase();
  const typedEmails = Array.from(new Set(query.split(/[\s,;]+/).filter(Boolean)));
  const canAddTyped =
    !teamOnly &&
    typedEmails.length > 0 &&
    typedEmails.every((e) => EMAIL_PATTERN.test(e)) &&
    typedEmails.some((e) => !teamEmails.has(e) && !selectedEmails.some((s) => s.toLowerCase() === e));
  const filtered = recipients.filter(
    (r) => r.email.toLowerCase().includes(query) || r.name.toLowerCase().includes(query)
  );
  const outsideRows = outsideEmails.filter((email) => email.toLowerCase().includes(query));

  const addTypedEmails = () => {
    const invalid = typedEmails.filter((e) => !EMAIL_PATTERN.test(e));
    if (invalid.length > 0) {
      toast({ title: "Invalid email", description: `Check ${invalid.join(", ")} and try again.`, variant: "destructive" });
      return;
    }
    const fresh = typedEmails
      .filter((e) => !selectedEmails.some((s) => s.toLowerCase() === e))
      // Keep a team member's address as stored, so their row shows as selected.
      .map((e) => recipients.find((r) => r.email.toLowerCase() === e)?.email ?? e);
    if (selectedEmails.length + fresh.length > MAX_RECIPIENTS) {
      toast({ title: "Limit reached", description: `You can select up to ${MAX_RECIPIENTS} recipients.`, variant: "destructive" });
      return;
    }
    // A new address outside the team asks for the agreement again.
    if (fresh.some((e) => !teamEmails.has(e.toLowerCase()))) setAgreed(false);
    setSelectedEmails((prev) => [...prev, ...fresh]);
    setSearch("");
  };

  const handleSearchSubmit = () => {
    if (!query) return;
    // A complete outside address wins over a teammate whose email contains it.
    if (canAddTyped) {
      addTypedEmails();
    } else if (filtered.length === 1) {
      if (!selectedEmails.includes(filtered[0].email)) toggleEmail(filtered[0].email);
      setSearch("");
    } else if (!teamOnly && query.includes("@")) {
      addTypedEmails();
    }
  };

  const handleSend = async () => {
    if (selectedEmails.length === 0) {
      toast({ title: "Select a recipient", description: "Please select at least one email address to send the preview to.", variant: "destructive" });
      return;
    }

    if (needsAgreement && !agreed) {
      toast({ title: "Confirm permission", description: "Confirm you have permission to email the addresses you added.", variant: "destructive" });
      return;
    }

    const html = getHtmlContent();
    if (!html || html.trim().length < 10) {
      toast({ title: "No content", description: "Add some content to your newsletter before sending a preview.", variant: "destructive" });
      return;
    }

    setSending(true);
    try {
      await apiRequest("POST", "/api/newsletters/send-preview", {
        to: selectedEmails,
        subject,
        html,
        puckData: getPuckData?.(),
        ...(needsAgreement ? { sendPermission: { version: previewSendPermission.version } } : {}),
      });
      const count = selectedEmails.length;
      toast({ title: "Preview sent", description: `Preview email sent to ${count} recipient${count > 1 ? "s" : ""}` });
      onOpenChange(false);
      setSelectedEmails([]);
      setSearch("");
    } catch (error: any) {
      toast({ title: "Failed to send", description: error.message || "Could not send preview email", variant: "destructive" });
    } finally {
      setSending(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="tasky-dialog send-wizard send-preview flex max-w-none flex-col gap-4 sm:gap-5">
        <DialogHeader className="shrink-0 text-left">
          <div className="flex items-center gap-3 pr-6">
            <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-[var(--lilac)]">
              <Send size={21} />
            </span>
            <div className="min-w-0">
              <DialogTitle>Send Preview Email</DialogTitle>
              <DialogDescription className="mt-1 text-[13px]">
                {teamOnly ? "Review is required. Previews can only go to active team members."
                  : `Send to up to ${MAX_RECIPIENTS} people.`}
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        {/* The negative margin keeps focus rings from being clipped by the scroll area. */}
        <div className="-m-1 flex min-h-0 flex-col gap-3 overflow-y-auto p-1 sm:gap-4 [&>*]:shrink-0">
          {linkWarning && (
            <div role="note" className="flex gap-2.5 rounded-xl bg-[var(--yellow)] px-4 py-3 text-[13px]">
              <AlertTriangle className="mt-px shrink-0" size={17} />
              <div className="min-w-0">
                <strong className="block">Links without a URL are inactive in this preview.</strong>
                {linkWarning}
              </div>
            </div>
          )}

          <div className="relative">
            <Search size={17} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-muted-foreground" />
            <Input
              type="text"
              inputMode="email"
              autoComplete="off"
              placeholder={teamOnly ? "Search team members..." : "Search team or type an email..."}
              aria-label={teamOnly ? "Search team members" : "Search team members or type an email address"}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.nativeEvent.isComposing) {
                  e.preventDefault();
                  handleSearchSubmit();
                }
              }}
              className="h-11 rounded-xl border-border pl-10 pr-11 placeholder:text-sm focus-visible:ring-offset-0"
              data-testid="input-preview-recipient"
            />
            {search && (
              <button
                type="button"
                className="absolute right-1 top-1 grid h-9 w-9 place-items-center rounded-full hover:bg-muted"
                aria-label="Clear search"
                onClick={() => setSearch("")}
              >
                <X size={16} />
              </button>
            )}
          </div>

          <div className="recipient-results" aria-busy={isLoading}>
            {canAddTyped && (
              <button
                type="button"
                onClick={addTypedEmails}
                className="recipient-row w-full text-left"
                data-testid="button-add-preview-email"
              >
                <span className="recipient-icon bg-[var(--green)]"><Plus size={18} /></span>
                <span className="min-w-0 flex-1 truncate">
                  Add <strong>{typedEmails.join(", ")}</strong>
                </span>
              </button>
            )}
            {outsideRows.map((email) => (
              <label className="recipient-row" key={email}>
                <input type="checkbox" className="sr-only" checked onChange={() => toggleEmail(email)} />
                <span aria-hidden className="recipient-icon bg-[var(--peach)]"><AtSign size={18} /></span>
                <span className="min-w-0 flex-1">
                  <strong className="block truncate" title={email}>{email}</strong>
                  <span className="block truncate text-xs text-muted-foreground">Outside your team</span>
                </span>
                <span className="recipient-mark"><Check size={13} strokeWidth={3} /></span>
              </label>
            ))}
            {isLoading ? (
              <div className="space-y-3 p-3">
                {[1, 2].map((i) => <Skeleton key={i} className="h-12 rounded-xl" />)}
              </div>
            ) : isError ? (
              <div className="recipient-message" role="alert">
                <AlertTriangle size={22} />
                Could not load your team.
                <Button variant="outline" size="sm" onClick={() => refetch()}>Try again</Button>
              </div>
            ) : filtered.length > 0 ? (
              filtered.map((r) => (
                <label className="recipient-row" key={r.id}>
                  <input
                    type="checkbox"
                    className="sr-only"
                    checked={selectedEmails.includes(r.email)}
                    onChange={() => toggleEmail(r.email)}
                  />
                  <span
                    aria-hidden
                    className={`recipient-icon text-xs font-bold uppercase ${r.type === "user" ? "bg-[var(--lilac)]" : "bg-[var(--blue)]"}`}
                  >
                    {initials(r.name || r.email)}
                  </span>
                  <span className="min-w-0 flex-1">
                    <strong className="block truncate">{r.name || r.email}</strong>
                    {r.name && <span className="block truncate text-xs text-muted-foreground" title={r.email}>{r.email}</span>}
                  </span>
                  <span className="recipient-mark"><Check size={13} strokeWidth={3} /></span>
                </label>
              ))
            ) : !canAddTyped && outsideRows.length === 0 && (
              <div className="recipient-message" role="status">
                {query ? <Search size={23} /> : <Users size={23} />}
                <strong>{query ? "No matching team members" : "No team members found"}</strong>
                {query && !teamOnly && <span>Type a full email address to add it.</span>}
              </div>
            )}
          </div>

          {needsAgreement && (
            <label
              className="flex cursor-pointer items-start gap-3 rounded-2xl border bg-muted p-4 text-[13px]"
              data-testid="preview-send-permission"
            >
              <Checkbox
                checked={agreed}
                onCheckedChange={(value) => setAgreed(value === true)}
                className="mt-0.5 rounded-[5px] border-foreground bg-background data-[state=checked]:bg-foreground data-[state=checked]:text-background"
                aria-describedby="preview-send-permission-recipients"
                data-testid="checkbox-preview-send-permission"
              />
              <span className="min-w-0">
                {previewSendPermission.text}
                <span id="preview-send-permission-recipients" className="mt-1 block break-all text-xs text-muted-foreground">
                  {outsideEmails.join(", ")}
                </span>
              </span>
            </label>
          )}
        </div>

        <DialogFooter className="shrink-0 flex-col items-center gap-3 border-t pt-4 sm:justify-between">
          <div role="status" className="flex items-center gap-2 text-[13px] text-muted-foreground">
            <Users size={16} className="shrink-0" />
            {selectedEmails.length > 0
              ? <strong className="text-foreground">{selectedEmails.length} of {MAX_RECIPIENTS} selected</strong>
              : "No one selected yet"}
          </div>
          <div className="flex w-full shrink-0 gap-2 sm:w-auto">
            <Button variant="outline" className="flex-1" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button
              className="send-primary flex-1"
              onClick={handleSend}
              disabled={selectedEmails.length === 0 || sending || (needsAgreement && !agreed)}
            >
              {sending ? <Loader2 className="animate-spin" /> : <Send />}
              {sending ? "Sending..." : "Send Preview"}
            </Button>
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
