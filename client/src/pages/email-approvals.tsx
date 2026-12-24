import { campaignDetailPath } from "@/hooks/useCampaign";
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useSelector } from "react-redux";
import { Link } from "wouter";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";
import type { RootState } from "@/store";
import {
  AlertTriangle,
  ArrowUpRight,
  CheckCircle,
  Clock,
  Hourglass,
  Link as LinkIcon,
  Loader2,
  Mail,
  Megaphone,
  Newspaper,
  Search,
  ShieldCheck,
  UserCheck,
  UserPen,
  XCircle,
  type LucideIcon,
} from "lucide-react";
import { SelectItem } from "@/components/ui/select";
import { AudienceSummary, AudienceToolbar } from "@/components/Audience";
import { TaskyPage } from "@/components/TaskyPage";
import { ApprovalsIllustration } from "@/components/tasky-illustrations";
import "./email-approvals.css";

type Person = {
  id: string;
  firstName?: string | null;
  lastName?: string | null;
  name?: string | null;
  email?: string | null;
};

type Review = {
  id: string;
  title: string;
  subject: string;
  status: string;
  emailType: string | null;
  reviewStatus: string | null;
  reviewNotes: string | null;
  reviewedAt: string | null;
  scheduledAt: string | null;
  sentAt: string | null;
  createdAt: string | null;
  updatedAt: string | null;
  submitter: Person | null;
  reviewer: Person | null;
};

type StatusGroup = "awaiting" | "approved" | "sent" | "rejected" | "other";

const statusGroups: Record<StatusGroup, { label: string; icon: LucideIcon }> = {
  awaiting: { label: "Awaiting approval", icon: Clock },
  approved: { label: "Approved", icon: ShieldCheck },
  sent: { label: "Sent", icon: CheckCircle },
  rejected: { label: "Rejected", icon: XCircle },
  other: { label: "Other", icon: Mail },
};

// Newsletters move pending_review -> ready_to_send (approved) -> scheduled/sending/sent,
// or back to draft with reviewStatus "rejected".
function statusGroup(review: Review): StatusGroup {
  if (review.status === "pending_review") return "awaiting";
  if (review.status === "sent" || review.status === "sending") return "sent";
  if (review.reviewStatus === "rejected") return "rejected";
  if (review.reviewStatus === "approved") return "approved";
  return "other";
}

function statusLabel(review: Review) {
  const group = statusGroup(review);
  if (group === "sent" && review.status === "sending") return "Sending";
  if (group === "approved" && review.status === "scheduled") return "Scheduled";
  return statusGroups[group].label;
}

function personName(person: Person | null) {
  if (!person) return undefined;
  const full = [person.firstName, person.lastName].filter(Boolean).join(" ");
  return full || person.name || person.email || undefined;
}

function formatDate(value: string | null) {
  return value ? new Date(value).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" }) : "";
}

export default function EmailApprovalsPage() {
  const { toast } = useToast();
  const selectedShopId = useSelector((state: RootState) => state.shop.selectedShopId);
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<"all" | StatusGroup>("all");

  const { data, isLoading, error, refetch } = useQuery<{ reviews: Review[] }>({
    queryKey: ["/api/newsletters/reviews", selectedShopId],
    queryFn: async () => (await apiRequest("GET", "/api/newsletters/reviews")).json(),
    refetchInterval: 30_000,
    refetchOnWindowFocus: true,
  });
  const reviews = data?.reviews ?? [];

  const counts = reviews.reduce(
    (total, review) => {
      total[statusGroup(review)]++;
      return total;
    },
    { awaiting: 0, approved: 0, sent: 0, rejected: 0, other: 0 } as Record<StatusGroup, number>,
  );
  const term = search.trim().toLowerCase();
  const filtered = reviews.filter((review) => {
    if (filter !== "all" && statusGroup(review) !== filter) return false;
    return (
      !term ||
      [review.title, review.subject, personName(review.reviewer), review.reviewer?.email, personName(review.submitter)].some(
        (value) => typeof value === "string" && value.toLowerCase().includes(term),
      )
    );
  });
  const ready = !isLoading && !error;

  const copyReviewLink = async ({ id, emailType }: Review) => {
    try {
      await navigator.clipboard.writeText(`${window.location.origin}${campaignDetailPath(emailType)}/${id}?reviewer=true`);
      toast({ title: "Link copied" });
    } catch {
      toast({ title: "Couldn't copy the link", variant: "destructive" });
    }
  };

  return (
    <TaskyPage
      title="Review & Approvals"
      titleTestId="text-approvals-title"
      illustration={<ApprovalsIllustration />}
      intro="Track campaigns through reviewer approval and share review links"
      className="approvals-page"
    >
      <AudienceSummary
        items={(["awaiting", "approved", "sent", "rejected"] as const).map((group) => ({
          icon: group === "awaiting" ? Hourglass : statusGroups[group].icon,
          label: statusGroups[group].label,
          value: ready ? counts[group] : undefined,
          testId: `approvals-stat-${group}`,
        }))}
      />
      <AudienceToolbar
        title="Approvals Queue"
        count={ready ? filtered.length : undefined}
        search={search}
        onSearch={setSearch}
        placeholder="Search title, subject or person"
        filterLabel="Filter by status"
        filter={filter}
        onFilter={(value) => setFilter(value as "all" | StatusGroup)}
      >
        <SelectItem value="all">All statuses</SelectItem>
        {(Object.keys(statusGroups) as StatusGroup[]).filter((group) => group !== "other" || counts.other > 0).map((group) => (
          <SelectItem key={group} value={group}>
            {statusGroups[group].label}
          </SelectItem>
        ))}
      </AudienceToolbar>

      {isLoading ? (
        <div className="ct-empty" role="status">
          <Loader2 className="animate-spin" />
          Loading approvals...
        </div>
      ) : error ? (
        <div className="ct-empty" role="alert">
          <AlertTriangle />
          <h2>Couldn't load approvals</h2>
          <button className="nl-btn" onClick={() => refetch()}>
            Try again
          </button>
        </div>
      ) : reviews.length === 0 ? (
        <div className="ct-empty">
          <ShieldCheck size={34} />
          <h2>No reviews yet</h2>
          <p>Newsletters submitted for a reviewer's sign-off will show up here.</p>
        </div>
      ) : filtered.length === 0 ? (
        <div className="ct-empty" role="status">
          <Search size={30} />
          <h2>No matching approvals</h2>
          <button
            className="nl-btn"
            onClick={() => {
              setSearch("");
              setFilter("all");
            }}
          >
            Reset filters
          </button>
        </div>
      ) : (
        <div className="ct-grid">
          {filtered.map((review) => {
            const group = statusGroup(review);
            const Icon = statusGroups[group].icon;
            const isPromotion = review.emailType === "promotion" || review.emailType === "advertise";
            const TypeIcon = isPromotion ? Megaphone : Newspaper;
            const reviewer = personName(review.reviewer) ?? "Unassigned reviewer";
            const submitter = personName(review.submitter);
            const when = group === "approved" || group === "rejected" ? review.reviewedAt ?? review.updatedAt : group === "sent" ? review.sentAt ?? review.updatedAt : review.updatedAt;
            return (
              <article key={review.id} className="ct-entry" data-kind={group} aria-label={review.title}>
                <div className="ct-entry-top">
                  <span className="ct-entry-badge">
                    <Icon size={15} />
                    {statusLabel(review)}
                  </span>
                  {when && <time dateTime={when}>{formatDate(when)}</time>}
                </div>
                <h3 title={review.title}>{review.title}</h3>
                <p className="ap-subject" title={review.subject}>
                  {review.subject || "No subject"}
                </p>
                <div className="ap-meta">
                  <span>
                    <TypeIcon size={14} />
                    {isPromotion ? "Promotional email" : "Newsletter"}
                  </span>
                  <span>
                    <UserCheck size={14} />
                    Reviewer: {reviewer}
                  </span>
                  {submitter && (
                    <span>
                      <UserPen size={14} />
                      Submitted by {submitter}
                    </span>
                  )}
                </div>
                {group === "rejected" && review.reviewNotes && <blockquote className="ap-notes">{review.reviewNotes}</blockquote>}
                <div className="ct-entry-footer">
                  <div className="ap-actions">
                    {group === "awaiting" && (
                      <button className="nl-btn ap-copy" onClick={() => copyReviewLink(review)}>
                        <LinkIcon size={15} />
                        Copy Link
                      </button>
                    )}
                    <Link href={`${campaignDetailPath(review.emailType)}/${review.id}`} className="nl-btn ap-copy" aria-label={`Open ${review.title}`}>
                      Open
                      <ArrowUpRight size={15} />
                    </Link>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </TaskyPage>
  );
}
