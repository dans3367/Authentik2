import { useNewsletterReview } from "@/hooks/useNewsletterReview";
import { useEffect, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Send, Mail, Search, Loader2, User, Users, X, Check, Plus, TriangleAlert } from "lucide-react";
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
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";
import { previewSendPermission } from "@shared/previewSendPermission";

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

  const removeEmail = (email: string) => {
    setSelectedEmails((prev) => prev.filter((e) => e !== email));
  };

  const { data, isLoading } = useQuery<{ recipients: PreviewRecipient[] }>({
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
      <DialogContent className="max-h-[90dvh] w-[calc(100%-2rem)] overflow-y-auto rounded-lg sm:max-w-md">
        <DialogHeader className="pr-6 text-left">
          <DialogTitle className="flex items-center gap-2">
            <Mail className="h-5 w-5 shrink-0" />
            Send Preview Email
          </DialogTitle>
          <DialogDescription>
            {teamOnly ? "Review is required. Previews can only go to active team members."
              : `Send to up to ${MAX_RECIPIENTS} people.`}
          </DialogDescription>
        </DialogHeader>

        {linkWarning && (
          <div
            role="note"
            className="flex min-w-0 gap-2.5 rounded-md border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900 dark:border-amber-800 dark:bg-amber-950 dark:text-amber-100"
          >
            <TriangleAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
            <div className="min-w-0 space-y-0.5 break-words">
              <p className="font-medium">Links without a URL are inactive in this preview.</p>
              <p className="opacity-90">{linkWarning}</p>
            </div>
          </div>
        )}

        <div className="min-w-0 space-y-3">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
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
              className="pl-9"
              data-testid="input-preview-recipient"
            />
          </div>

          <div className="border rounded-md max-h-60 overflow-y-auto">
            {canAddTyped && (
              <button
                type="button"
                onClick={addTypedEmails}
                className="flex w-full items-center gap-3 border-b px-3 py-2.5 text-left text-sm transition-colors last:border-b-0 hover:bg-accent"
                data-testid="button-add-preview-email"
              >
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-indigo-100 text-indigo-600 dark:bg-indigo-900 dark:text-indigo-300">
                  <Plus className="h-4 w-4" />
                </span>
                <span className="min-w-0 flex-1 truncate">
                  Add <span className="font-medium">{typedEmails.join(", ")}</span>
                </span>
              </button>
            )}
            {isLoading ? (
              <div className="flex items-center justify-center py-8">
                <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
              </div>
            ) : filtered.length === 0 ? (
              !canAddTyped && (
                <div className="px-4 py-6 text-center text-sm text-muted-foreground">
                  {!query
                    ? "No team members found"
                    : teamOnly
                      ? "No matching team members"
                      : typedEmails.every((e) => selectedEmails.some((s) => s.toLowerCase() === e))
                        ? "Already added"
                      : "No matching team members. Type a full email address to add it."}
                </div>
              )
            ) : (
              filtered.map((r) => {
                const isSelected = selectedEmails.includes(r.email);
                return (
                  <button
                    key={r.id}
                    type="button"
                    aria-pressed={isSelected}
                    onClick={() => toggleEmail(r.email)}
                    className={`w-full flex items-center gap-3 px-3 py-2.5 text-left text-sm hover:bg-accent transition-colors border-b last:border-b-0 ${
                      isSelected ? "bg-accent/50" : ""
                    }`}
                  >
                    <div className={`flex-shrink-0 w-8 h-8 rounded-full flex items-center justify-center ${
                      r.type === "user" ? "bg-indigo-100 text-indigo-600 dark:bg-indigo-900 dark:text-indigo-300" : "bg-green-100 text-green-600 dark:bg-green-900 dark:text-green-300"
                    }`}>
                      {r.type === "user" ? <User className="h-4 w-4" /> : <Users className="h-4 w-4" />}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="font-medium truncate">{r.name}</div>
                      <div className="text-xs text-muted-foreground truncate">{r.email}</div>
                    </div>
                    <div className={`flex h-5 w-5 shrink-0 items-center justify-center rounded border transition-colors ${
                      isSelected ? "border-indigo-600 bg-indigo-600 text-white dark:border-indigo-500 dark:bg-indigo-500" : "border-gray-400 dark:border-gray-500"
                    }`}>
                      {isSelected && <Check className="h-3.5 w-3.5" />}
                    </div>
                  </button>
                );
              })
            )}
          </div>

          {selectedEmails.length > 0 && (
            <div className="space-y-2">
              <div className="text-sm text-muted-foreground">
                Sending to {selectedEmails.length} recipient{selectedEmails.length > 1 ? "s" : ""}:
              </div>
              <div className="flex flex-wrap gap-1.5">
                {selectedEmails.map((email) => (
                  <span
                    key={email}
                    className="inline-flex max-w-full items-center gap-1 rounded-full bg-indigo-100 py-1 pl-2.5 pr-1.5 text-xs font-medium text-indigo-800 dark:bg-indigo-900 dark:text-indigo-200"
                  >
                    <span className="truncate">{email}</span>
                    <button
                      type="button"
                      aria-label={`Remove ${email}`}
                      onClick={() => removeEmail(email)}
                      className="shrink-0 rounded-full p-0.5 transition-colors hover:bg-indigo-200 dark:hover:bg-indigo-800"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </span>
                ))}
              </div>
            </div>
          )}

          {needsAgreement && (
            <label
              className="flex items-start gap-3 rounded-md border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900 dark:border-amber-700 dark:bg-amber-950 dark:text-amber-100 cursor-pointer"
              data-testid="preview-send-permission"
            >
              <Checkbox
                checked={agreed}
                onCheckedChange={(value) => setAgreed(value === true)}
                className="mt-0.5"
                aria-describedby="preview-send-permission-recipients"
                data-testid="checkbox-preview-send-permission"
              />
              <span>
                {previewSendPermission.text}
                <span id="preview-send-permission-recipients" className="mt-1 block text-xs opacity-80 break-all">
                  {outsideEmails.join(", ")}
                </span>
              </span>
            </label>
          )}
        </div>

        <DialogFooter className="gap-2 sm:gap-0">
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button onClick={handleSend} disabled={selectedEmails.length === 0 || sending || (needsAgreement && !agreed)}>
            {sending ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Sending...
              </>
            ) : (
              <>
                <Send className="h-4 w-4" />
                Send Preview{selectedEmails.length > 1 ? ` (${selectedEmails.length})` : ""}
              </>
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
