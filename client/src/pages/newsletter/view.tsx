import { useCampaign } from "@/hooks/useCampaign";
import { useLanguage } from "@/hooks/useLanguage";
import { useParams, useLocation } from "wouter";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useState, useEffect, useRef, useMemo } from "react";
import {
  ArrowLeft,
  Ellipsis,
  Link2,
  UsersRound,
  PanelsTopLeft,
  ListChecks,
  Mail,
  Eye,
  Edit,
  Send,
  Clock,
  Users,
  TrendingUp,
  MousePointer,
  CheckCircle,
  AlertCircle,
  AlertTriangle,
  XCircle,
  ShieldOff,
  Newspaper,
  Activity,
  BarChart3,
  History,
  Loader2,
  Search,
  X,
  ShieldCheck,
  ClipboardCheck,
  MessageSquare,
  KeyRound,
  Hash,
  Smile,
  Undo2,
  Info
} from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/hooks/use-toast";
import { useReduxAuth } from "@/hooks/useReduxAuth";
import { usePermissions } from "@/hooks/usePermissions";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { format, formatDistanceToNow } from "date-fns";
import { NewsletterStatistics, type RecipientStats } from "@/components/newsletter/NewsletterStatistics";
import { wrapInEmailPreview } from "@/utils/email-preview-wrapper";
import { analyticsWindowMs, getTaskStates } from "@/utils/newsletter-task-progress";
import { NewsletterTasks } from "@/components/newsletter/NewsletterTasks";
import { LiveTrackingPanel } from "@/components/newsletter/LiveTrackingPanel";
import { ReactionInsightsSection } from "@/components/newsletter/ReactionInsightsSection";
import { useNewsletterStats } from "@/hooks/useNewsletterTracking";
import { useRefreshCooldown } from "@/hooks/useRefreshCooldown";
import type { NewsletterWithUser, NewsletterTaskStatus } from "@shared/schema";

import { ShopSelector, useShops } from "@/components/ShopSelector";
import { NewsletterMetrics, NewsletterOverview } from "@/components/newsletter/NewsletterOverview";
import { NewsletterPreview, PreviewDialog } from "@/components/newsletter/NewsletterPreview";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import "./detail.css";

export default function NewsletterViewPage() {
  useLanguage();
  const { t, basePath, itemLabel } = useCampaign();
  const { id } = useParams();
  const [, navigate] = useLocation();
  const { toast } = useToast();
  const [activeTab, setActiveTab] = useState(() =>
    new URLSearchParams(window.location.search).get("tab") === "detailed-stats" ? "detailed-stats" : "overview"
  );
  const [showRecipientsModal, setShowRecipientsModal] = useState(false);
  const [recipientSearch, setRecipientSearch] = useState("");
  const [trajectoryModalOpen, setTrajectoryModalOpen] = useState(false);
  const [selectedTrajectory, setSelectedTrajectory] = useState<any>(null);
  const tasksInitializedRef = useRef(false);
  const tabsRef = useRef<HTMLDivElement>(null);
  const [mobile, setMobile] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const { shops } = useShops();
  const { user } = useReduxAuth();
  const currentUserId = (user as any)?.id;
  const { hasPermission } = usePermissions();
  const canCreate = hasPermission('newsletters.create');
  const canSend = hasPermission('newsletters.send');

  // Reviewer workflow state
  const [showRejectDialog, setShowRejectDialog] = useState(false);
  const [rejectNotes, setRejectNotes] = useState("");
  const [approvalCode, setApprovalCode] = useState("");
  const [approvalCodeError, setApprovalCodeError] = useState("");

  // Detect if reviewer arrived via email link
  const urlParams = useMemo(() => new URLSearchParams(window.location.search), []);
  const isReviewerFromEmail = urlParams.get('reviewer') === 'true';

  const liveStats = useNewsletterStats(id);

  // Fetch newsletter data with auto-refresh every 10 seconds for sent newsletters
  const { data: newsletterData, isLoading } = useQuery<{ newsletter: NewsletterWithUser }>({
    queryKey: ['/api/newsletters', id],
    queryFn: async () => {
      const response = await apiRequest('GET', `/api/newsletters/${id}`);
      return response.json();
    },
    enabled: !!id,
    refetchInterval: (query) => {
      const status = query.state.data?.newsletter?.status;
      // Auto-refresh every 5 seconds while sending, every 10 seconds when sent
      if (status === 'sending') return 5000;
      if (status === 'sent') return 10000;
      return false;
    },
  });

  const newsletter = newsletterData?.newsletter;

  const sendNowMutation = useMutation({
    mutationFn: async (newsletterId: string) => {
      const response = await apiRequest('POST', `/api/newsletters/${newsletterId}/send`);
      return response.json();
    },
    onSuccess: (data: any) => {
      queryClient.invalidateQueries({ queryKey: ['/api/newsletters', id] });
      queryClient.invalidateQueries({ queryKey: ['/api/newsletters'] });
      toast({
        title: `${itemLabel} Sent`,
        description: data.message || `${itemLabel} is now being sent to recipients.`,
      });
    },
    onError: (error: any) => {
      toast({
        title: "Send Failed",
        description: error.message || "Failed to send newsletter",
        variant: "destructive",
      });
    },
  });

  // Approve newsletter mutation (with code verification)
  const approveMutation = useMutation({
    mutationFn: async ({ id, notes, approvalCode }: { id: string; notes?: string; approvalCode: string }) => {
      const response = await apiRequest('POST', `/api/newsletters/${id}/approve`, { notes, approvalCode });
      return response.json();
    },
    onSuccess: (data: any) => {
      queryClient.invalidateQueries({ queryKey: ['/api/newsletters', id] });
      queryClient.invalidateQueries({ queryKey: ['/api/newsletters'] });
      toast({
        title: `${itemLabel} Approved`,
        description: data.message || "The newsletter has been approved and is ready to send.",
      });
    },
    onError: (error: any) => {
      setApprovalCodeError(error.message || "Invalid approval code");
      toast({
        title: "Approval Failed",
        description: error.message || "Failed to approve newsletter",
        variant: "destructive",
      });
    },
  });

  // {t("newsletter.view.approveSend", "Approve & Send")} mutation (one-step from email link)
  const approveAndSendMutation = useMutation({
    mutationFn: async ({ id, approvalCode }: { id: string; approvalCode: string }) => {
      const response = await apiRequest('POST', `/api/newsletters/${id}/approve-and-send`, { approvalCode });
      return response.json();
    },
    onSuccess: (data: any) => {
      queryClient.invalidateQueries({ queryKey: ['/api/newsletters', id] });
      queryClient.invalidateQueries({ queryKey: ['/api/newsletters'] });
      setApprovalCodeError("");
      setApprovalCode("");
      toast({
        title: `${itemLabel} Approved & Sending`,
        description: data.sendMessage || "The newsletter has been approved and is now being sent.",
      });
    },
    onError: (error: any) => {
      setApprovalCodeError(error.message || "Invalid approval code");
      toast({
        title: "Approval Failed",
        description: error.message || "Failed to approve newsletter",
        variant: "destructive",
      });
    },
  });

  // Reject newsletter mutation
  const rejectMutation = useMutation({
    mutationFn: async ({ id, notes }: { id: string; notes: string }) => {
      const response = await apiRequest('POST', `/api/newsletters/${id}/reject`, { notes });
      return response.json();
    },
    onSuccess: (data: any) => {
      queryClient.invalidateQueries({ queryKey: ['/api/newsletters', id] });
      queryClient.invalidateQueries({ queryKey: ['/api/newsletters'] });
      setShowRejectDialog(false);
      setRejectNotes("");
      toast({
        title: `${itemLabel} Rejected`,
        description: data.message || "The newsletter has been returned to draft with your feedback.",
      });
    },
    onError: (error: any) => {
      toast({
        title: "Rejection Failed",
        description: error.message || "Failed to reject newsletter",
        variant: "destructive",
      });
    },
  });

  // Submit for review mutation
  const submitForReviewMutation = useMutation({
    mutationFn: async (newsletterId: string) => {
      const response = await apiRequest('POST', `/api/newsletters/${newsletterId}/submit-for-review`);
      return response.json();
    },
    onSuccess: (data: any) => {
      queryClient.invalidateQueries({ queryKey: ['/api/newsletters', id] });
      queryClient.invalidateQueries({ queryKey: ['/api/newsletters'] });
      toast({
        title: "Submitted for Review",
        description: data.message || `${itemLabel} has been submitted for reviewer approval.`,
      });
    },
    onError: (error: any) => {
      toast({
        title: "Submission Failed",
        description: error.message || "Failed to submit newsletter for review",
        variant: "destructive"
      });
    },
  });

  // Recall from review mutation
  const recallReviewMutation = useMutation({
    mutationFn: async (newsletterId: string) => {
      const response = await apiRequest('POST', `/api/newsletters/${newsletterId}/recall-review`);
      return response.json();
    },
    onSuccess: (data: any) => {
      queryClient.invalidateQueries({ queryKey: ['/api/newsletters', id] });
      queryClient.invalidateQueries({ queryKey: ['/api/newsletters'] });
      toast({
        title: "Recalled to Draft",
        description: data.message || `${itemLabel} has been recalled from review and returned to draft.`,
      });
    },
    onError: (error: any) => {
      toast({
        title: "Recall Failed",
        description: error.message || "Failed to recall newsletter from review",
        variant: "destructive"
      });
    },
  });

  // Fetch reviewer settings
  const { data: reviewerSettings } = useQuery<{ enabled: boolean; reviewerId: string | null; reviewer: any }>({
    queryKey: ['/api/newsletters/reviewer-settings'],
    queryFn: async () => {
      const response = await apiRequest('GET', '/api/newsletters/reviewer-settings');
      return response.json();
    },
  });

  const reviewerEnabled = reviewerSettings?.enabled ?? false;
  const isCurrentUserDesignatedReviewer = reviewerSettings?.reviewerId === currentUserId;

  const { data: recipientsData, isLoading: recipientsLoading } = useQuery<{ recipients: Array<{ id: string; email: string; firstName: string; lastName: string; status: string }>; total: number }>({
    queryKey: ['/api/newsletters', id, 'recipients'],
    queryFn: async () => {
      const response = await apiRequest('GET', `/api/newsletters/${id}/recipients`);
      return response.json();
    },
    enabled: !!id && showRecipientsModal,
  });

  const recipientsList = recipientsData?.recipients || [];
  const filteredRecipients = recipientsList.filter((r) =>
    r.email.toLowerCase().includes(recipientSearch.toLowerCase()) ||
    `${r.firstName} ${r.lastName}`.toLowerCase().includes(recipientSearch.toLowerCase())
  );

  // Fetch task status data
  const { data: taskStatusData, isLoading: isTaskStatusLoading } = useQuery<{ taskStatuses: NewsletterTaskStatus[] }>({
    queryKey: ['/api/newsletters', id, 'task-status'],
    queryFn: async () => {
      const response = await apiRequest('GET', `/api/newsletters/${id}/task-status`);
      return response.json();
    },
    enabled: !!id,
    refetchInterval: activeTab === "status" && newsletter?.status === "sending" ? 10_000 : false,
  });

  const { data: emailDesign } = useQuery<{
    companyName?: string;
    headerMode?: string;
    logoUrl?: string;
    logoSize?: string;
    logoAlignment?: string;
    bannerUrl?: string;
    showCompanyName?: string;
    primaryColor?: string;
    fontFamily?: string;
    headerText?: string;
    footerText?: string;
    socialLinks?: { facebook?: string; twitter?: string; instagram?: string; linkedin?: string } | string;
  }>({
    queryKey: ["/api/master-email-design"],
    queryFn: async () => {
      const response = await fetch("/api/master-email-design", { credentials: "include" });
      if (!response.ok) throw new Error("Failed to fetch email design");
      return response.json();
    },
  });

  const parsedSocialLinks = useMemo(() => {
    const raw = emailDesign?.socialLinks;
    if (!raw) return undefined;
    if (typeof raw === "string") {
      try { return JSON.parse(raw); } catch { return undefined; }
    }
    return raw;
  }, [emailDesign]);

  const emailPreviewHtml = useMemo(() => {
    if (!newsletter?.content) return "";
    return wrapInEmailPreview(newsletter.content, {
      companyName: emailDesign?.companyName || "",
      headerMode: emailDesign?.headerMode,
      primaryColor: emailDesign?.primaryColor,
      logoUrl: emailDesign?.logoUrl,
      logoSize: emailDesign?.logoSize,
      logoAlignment: emailDesign?.logoAlignment,
      bannerUrl: emailDesign?.bannerUrl,
      showCompanyName: emailDesign?.showCompanyName,
      headerText: emailDesign?.headerText,
      footerText: emailDesign?.footerText,
      fontFamily: emailDesign?.fontFamily,
      socialLinks: parsedSocialLinks,
    });
  }, [newsletter?.content, emailDesign, parsedSocialLinks]);

  interface DetailedStatsData {
    newsletter: { id: string; title: string; status: string };
    totalEmails: number;
    stats?: {
      totalSent: number;
      totalDelivered: number;
      totalOpened: number;
      totalClicked: number;
      totalBounced: number;
      totalSuppressed: number;
    };
    emails: Array<RecipientStats & {
      events?: Array<{ type: string; timestamp: string; data?: any }>;
    }>;
  }

  const { data: detailedStatsData, isLoading: isDetailedStatsLoading, refetch: refreshStats, isFetching: refreshingStats, isError: statsError } = useQuery<DetailedStatsData>({
    queryKey: ["/api/newsletters", id, "detailed-stats"],
    queryFn: async () => {
      const response = await apiRequest("GET", `/api/newsletters/${id}/detailed-stats`);
      return response.json();
    },
    enabled: !!id && !!newsletter && newsletter.status === "sent",
    refetchInterval: 30000,
    retry: 3,
    retryDelay: 1000,
  });

  const statsRefresh = useRefreshCooldown(`newsletter-stats:${id}`, refreshStats);

  // Initialize tasks if they don't exist
  const initializeTasksMutation = useMutation({
    mutationFn: async () => {
      const response = await apiRequest('POST', `/api/newsletters/${id}/initialize-tasks`);
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/newsletters', id, 'task-status'] });
    },
  });

  const openTrajectoryModal = (resendId: string) => {
    if (!detailedStatsData?.emails) {
      toast({
        title: "Error",
        description: "Email data not available. Please wait for the data to load.",
        variant: "destructive",
      });
      return;
    }

    // Find the email with matching resendId from detailed stats
    const emailData = detailedStatsData.emails.find(email => email.resendId === resendId);

    if (!emailData) {
      toast({
        title: "Error",
        description: "Email tracking data not found.",
        variant: "destructive",
      });
      return;
    }

    // Transform the detailed stats data into trajectory format
    const trajectory = {
      emailId: resendId,
      from: newsletter?.user?.email || 'Unknown',
      to: emailData.recipientEmail,
      subject: newsletter?.subject || 'Unknown',
      status: emailData.status,
      createdAt: newsletter?.sentAt || newsletter?.createdAt,
      totalEvents: (emailData.events?.length || 0) + 1, // +1 for the sent event
      totalOpens: emailData.openCount || 0,
      totalClicks: emailData.clickCount || 0,
      events: [
        // Always include a sent event first
        {
          type: 'sent',
          timestamp: newsletter?.sentAt || newsletter?.createdAt,
          description: `Email sent to ${emailData.recipientEmail}`,
          email: emailData.recipientEmail,
          source: 'system'
        },
        // Add all tracked events from the database
        ...(emailData.events?.map((event: any, index: number) => ({
          type: event.type,
          timestamp: event.timestamp,
          description: getEventDescription(event.type, emailData.recipientEmail, event.data),
          email: emailData.recipientEmail,
          userAgent: event.data?.userAgent,
          ipAddress: event.data?.ipAddress,
          activityData: event.data,
          webhookData: event.webhookData,
          source: 'database'
        })) || [])
      ].sort((a, b) => new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime()),
      metadata: {
        recipient: emailData.recipientEmail,
        opens: emailData.openCount,
        clicks: emailData.clickCount,
        bounces: emailData.status === "bounced" ? 1 : 0,
        complaints: emailData.status === "complained" ? 1 : 0
      }
    };

    setSelectedTrajectory(trajectory);
    setTrajectoryModalOpen(true);
  };

  // Helper function to create descriptive event descriptions
  const getEventDescription = (type: string, email: string, data: any) => {
    switch (type) {
      case 'sent':
        return `Email sent to ${email}`;
      case 'delivered':
        return `Email delivered to ${email}`;
      case 'opened':
        let description = `Email opened by ${email}`;
        if (data?.userAgent) {
          const ua = data.userAgent;
          if (ua.includes('iPhone') || ua.includes('iPad')) {
            description += ' on iOS device';
          } else if (ua.includes('Android')) {
            description += ' on Android device';
          } else if (ua.includes('Windows')) {
            description += ' on Windows';
          } else if (ua.includes('Mac')) {
            description += ' on Mac';
          }
        }
        if (data?.ipAddress) {
          description += ` (IP: ${data.ipAddress})`;
        }
        return description;
      case 'clicked':
        let clickDesc = `Link clicked by ${email}`;
        if (data?.url) {
          clickDesc += ` - ${data.url}`;
        }
        return clickDesc;
      case 'bounced':
        return `Email bounced for ${email}`;
      case 'complained':
        return `Spam complaint from ${email}`;
      case 'suppressed':
        return `Email to ${email} was suppressed by the provider`;
      default:
        return `Email ${type} for ${email}`;
    }
  };

  const taskStatuses = taskStatusData?.taskStatuses || [];

  // Initialize tasks if no task statuses exist (only once per component mount)
  useEffect(() => {
    if (
      newsletter &&
      taskStatuses.length === 0 &&
      !isTaskStatusLoading &&
      !initializeTasksMutation.isPending &&
      !tasksInitializedRef.current
    ) {
      tasksInitializedRef.current = true;
      initializeTasksMutation.mutate();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [newsletter, taskStatuses.length, isTaskStatusLoading]);

  // Keep the analytics countdown current even when the newsletter query returns unchanged data.
  const analyticsEnd = newsletter?.sentAt ? new Date(newsletter.sentAt).getTime() + analyticsWindowMs : 0;
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    if (analyticsEnd <= now) return;
    const timer = window.setTimeout(() => setNow(Date.now()), Math.min(60_000, analyticsEnd - now));
    return () => window.clearTimeout(timer);
  }, [analyticsEnd, now]);

  if (isLoading) {
    return (
      <div className="p-6">
        <div className="space-y-6">
          <div className="flex items-center gap-4">
            <Skeleton className="h-10 w-10" />
            <div className="space-y-2">
              <Skeleton className="h-8 w-64" />
              <Skeleton className="h-4 w-48" />
            </div>
          </div>
          <div className="grid gap-6 md:grid-cols-3">
            {[1, 2, 3].map((i) => (
              <Card key={i}>
                <CardHeader>
                  <Skeleton className="h-6 w-32" />
                  <Skeleton className="h-4 w-48" />
                </CardHeader>
                <CardContent className="space-y-4">
                  <Skeleton className="h-4 w-full" />
                  <Skeleton className="h-4 w-3/4" />
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      </div>
    );
  }

  if (!newsletter) {
    return (
      <div className="min-h-[80vh] flex items-center justify-center p-6">
        <div className="relative max-w-lg w-full">
          {/* Decorative background elements */}
          <div className="absolute -top-20 -left-20 w-72 h-72 bg-gradient-to-br from-blue-400/20 to-purple-400/20 dark:from-blue-500/10 dark:to-purple-500/10 rounded-full blur-3xl pointer-events-none" />
          <div className="absolute -bottom-20 -right-20 w-72 h-72 bg-gradient-to-br from-orange-400/15 to-pink-400/15 dark:from-orange-500/8 dark:to-pink-500/8 rounded-full blur-3xl pointer-events-none" />

          {/* Main card */}
          <div className="relative bg-white/80 dark:bg-gray-900/80 backdrop-blur-xl border border-gray-200/60 dark:border-gray-700/40 rounded-2xl shadow-xl overflow-hidden">
            {/* Top gradient accent bar */}
            <div className="h-1.5 bg-gradient-to-r from-blue-500 via-purple-500 to-pink-500" />

            <div className="p-8 sm:p-10 text-center">
              {/* Animated icon container */}
              <div className="relative mx-auto w-20 h-20 mb-6">
                <div className="absolute inset-0 bg-gradient-to-br from-blue-500/20 to-purple-500/20 dark:from-blue-400/15 dark:to-purple-400/15 rounded-2xl rotate-6 transition-transform" />
                <div className="absolute inset-0 bg-gradient-to-br from-white to-gray-50 dark:from-gray-800 dark:to-gray-850 rounded-2xl shadow-lg border border-gray-200/50 dark:border-gray-700/50 flex items-center justify-center">
                  <Newspaper className="h-9 w-9 text-gray-400 dark:text-gray-500" strokeWidth={1.5} />
                </div>
              </div>

              {/* Title */}
              <h2 className="text-2xl sm:text-3xl font-bold bg-gradient-to-r from-gray-900 to-gray-600 dark:from-gray-100 dark:to-gray-400 bg-clip-text text-transparent mb-3">
                {t("newsletter.view.newsletterNotFound", "Newsletter Not Found")}
              </h2>

              {/* Description */}
              <p className="text-gray-500 dark:text-gray-400 text-sm sm:text-base leading-relaxed max-w-sm mx-auto mb-2">
                {t("newsletter.view.newsletterNotFoundDesc", "The newsletter you're looking for may have been deleted or doesn't exist.")}
              </p>
              <p className="text-gray-400 dark:text-gray-500 text-xs mb-8">
                {t("newsletter.view.newsletterNotFoundHint", "Please check the URL or head back to your newsletter dashboard.")}
              </p>

              {/* Action buttons */}
              <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
                <Button
                  onClick={() => navigate(basePath)}
                  className="w-full sm:w-auto bg-indigo-600 hover:bg-indigo-700 text-white shadow-lg transition-all duration-300 px-6"
                >
                  <ArrowLeft className="h-4 w-4 mr-2" strokeWidth={1.5} />
                  {t("newsletter.view.backToNewsletters", "Back to Newsletters")}
                </Button>
                <Button
                  onClick={() => navigate(basePath + "/create")}
                  variant="outline"
                  className="w-full sm:w-auto border-gray-300 dark:border-gray-600 hover:bg-gray-50 dark:hover:bg-gray-800 transition-all duration-300 px-6"
                >
                  <Edit className="h-4 w-4 mr-2" strokeWidth={1.5} />
                  {t("newsletter.view.createNew", "Create New")}
                </Button>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  const recipients = newsletter.recipientCount ?? liveStats?.totalRecipients ?? 0;
  const stats = detailedStatsData?.stats;
  const opens = liveStats?.uniqueOpens ?? stats?.totalOpened ?? newsletter.opens ?? newsletter.uniqueOpenCount ?? 0;
  const clicks = liveStats?.uniqueClicks ?? stats?.totalClicked ?? newsletter.clickCount ?? 0;
  const delivery = {
    delivered: liveStats?.delivered ?? stats?.totalDelivered,
    bounced: liveStats?.bounced ?? stats?.totalBounced ?? 0,
    suppressed: liveStats?.suppressed ?? stats?.totalSuppressed ?? 0,
    complained: liveStats?.complained ?? 0,
  };
  const shop = newsletter.shop?.name ?? shops.find(item => item.id === newsletter.shopId)?.name;
  const showRecipients = () => setShowRecipientsModal(true);
  const preview = { html: emailPreviewHtml, mobile, setMobile };
  const tabs = [
    { value: "overview", icon: PanelsTopLeft, label: t("newsletter.view.tabs.overview") },
    { value: "live-tracking", icon: Activity, label: t("newsletter.view.tabs.live") },
    { value: "reactions", icon: Smile, label: t("newsletter.view.tabs.reactions") },
    { value: "content", icon: Mail, label: t("newsletter.view.tabs.content") },
    { value: "status", icon: ListChecks, label: t("newsletter.detail.tasks") },
    { value: "detailed-stats", icon: BarChart3, label: t("newsletter.detail.statistics") },
  ];
  const statusKey = newsletter.status === "ready_to_send" ? "readyToSend"
    : newsletter.status === "pending_review" ? "pendingReview" : newsletter.status;
  const navigateToTab = (tab: string) => {
    setActiveTab(tab);
    tabsRef.current?.scrollIntoView({ block: "start" });
  };
  const viewLive = () => navigateToTab("live-tracking");

  const taskStates = getTaskStates(newsletter.status, taskStatuses, analyticsEnd, now);
  const minutesLeft = Math.ceil((analyticsEnd - now) / 60_000);
  const analyticsRemaining = minutesLeft > 0
    ? [minutesLeft >= 60 && Math.floor(minutesLeft / 60) + " h", minutesLeft % 60 + " min"].filter(Boolean).join(" ")
    : "";

  return (
    <div className="nl-width nd-page">
      <div className="nd-hero">
        <div className="min-w-0">
          <div className="nd-trail">
            <button onClick={() => navigate(basePath)} data-testid="button-back">
              <ArrowLeft size={16}/>{t("newsletter.title")}
            </button>
            <ShopSelector />
          </div>
          <div className="nd-title">
            <h1>{newsletter.title || t("newsletter.ui.untitled")}</h1>
            <span className="nd-badge" data-status={newsletter.status}>
              {newsletter.status === "sent" ? <CheckCircle size={15}/> : <Clock size={15}/>}
              {t(`newsletter.status.${statusKey}`, newsletter.status)}
            </span>
          </div>
          <p className="nd-subject"><span>{t("newsletter.view.subject")}</span>{newsletter.subject}</p>
        </div>
        <div className="nl-actions nd-actions">
          <DropdownMenu>
            <DropdownMenuTrigger className="nl-btn nd-more" aria-label={t("newsletter.ui.actions", {title:newsletter.title})}>
              <Ellipsis size={20}/>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="rounded-xl">
              <DropdownMenuItem onSelect={async () => {
                try {
                  await navigator.clipboard.writeText(window.location.origin + window.location.pathname);
                  toast({title:t("newsletter.detail.copied")});
                } catch {
                  toast({title:t("newsletter.detail.copyError"), variant:"destructive"});
                }
              }}><Link2/>{t("newsletter.detail.copy")}</DropdownMenuItem>
              <DropdownMenuItem onSelect={viewLive}><Activity/>{t("newsletter.detail.viewLive")}</DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
          <button className="nl-btn" onClick={()=>setExpanded(true)}><Eye size={18}/>{t("newsletter.actions.preview")}</button>
          <button className="nl-btn nl-primary" onClick={showRecipients} data-testid="button-view-recipients">
            <UsersRound size={18}/>{t("newsletter.view.viewRecipients")}
          </button>

            {canCreate && (newsletter.status === 'draft' || newsletter.status === 'ready_to_send') && newsletter.reviewStatus !== 'approved' && (
              <Button
                onClick={() => navigate(`${basePath}/create/${newsletter.id}`)}
                variant="outline"
                size="sm"
                data-testid="button-edit"
              >
                <Edit className="h-4 w-4 mr-2" strokeWidth={1.5} />
                {t("newsletter.view.edit", "Edit")}
              </Button>
            )}
            {(canCreate || canSend) && reviewerEnabled && newsletter.status === 'ready_to_send' && !isCurrentUserDesignatedReviewer && newsletter.reviewStatus !== 'approved' && (
              <Button
                onClick={(e) => {
                  e.stopPropagation();
                  submitForReviewMutation.mutate(newsletter.id);
                }}
                size="sm"
                variant="outline"
                className="border-orange-300 text-orange-700 hover:bg-orange-50 dark:border-orange-700 dark:text-orange-300 dark:hover:bg-orange-900/20"
                disabled={submitForReviewMutation.isPending}
              >
                <ClipboardCheck className="h-4 w-4 mr-2" strokeWidth={1.5} />
                {submitForReviewMutation.isPending ? t("newsletter.view.submitting", "Submitting...") : t("newsletter.view.submitForReview", "Submit for Review")}
              </Button>
            )}
            {canSend && newsletter.status === 'ready_to_send' && (
              <Button
                onClick={(e) => {
                  e.stopPropagation();
                  sendNowMutation.mutate(newsletter.id);
                }}
                size="sm"
                className="bg-green-600 hover:bg-green-700 text-white border-green-700"
                disabled={sendNowMutation.isPending}
                data-testid="button-send-now"
              >
                <Send className="h-4 w-4 mr-2" strokeWidth={1.5} />
                {sendNowMutation.isPending ? t("newsletter.view.sending", "Sending...") : t("newsletter.view.sendNow", "Send Now")}
              </Button>
            )}
          </div>
        </div>

        {/* Reviewer Workflow Banner */}
        {newsletter.status === 'pending_review' && (
          <div className="rounded-xl border border-orange-200 bg-gradient-to-r from-orange-50 to-amber-50 dark:from-orange-950/30 dark:to-amber-950/20 dark:border-orange-800/40 p-5 shadow-sm">
            <div className="flex flex-col gap-4">
              <div className="flex items-start gap-3">
                <div className="w-10 h-10 rounded-full bg-orange-100 dark:bg-orange-900/40 flex items-center justify-center shrink-0">
                  <ShieldCheck className="w-5 h-5 text-orange-600 dark:text-orange-400" />
                </div>
                <div>
                  <h3 className="font-semibold text-orange-900 dark:text-orange-100">{t("newsletter.view.awaitingApproval", "Awaiting Reviewer Approval")}</h3>
                  <p className="text-sm text-orange-700 dark:text-orange-300 mt-0.5">
                    {newsletter.reviewerId === currentUserId ? t("newsletter.view.awaitingApprovalDescReviewer", "This newsletter has been submitted for review. Enter the 6-digit approval code to approve and send.") : t("newsletter.view.awaitingApprovalDescOther", "This newsletter has been submitted for review. Waiting for the designated reviewer to approve or reject it.")}
                  </p>
                </div>
              </div>

              {/* Recall to Draft - show to the submitter or admins/owners (not the reviewer) */}
              {(canCreate || canSend) && newsletter.reviewerId !== currentUserId && (newsletter.userId === currentUserId || ['Owner', 'Administrator'].includes((user as any)?.role)) && (
                <div className="flex items-center gap-3">
                  <Button
                    onClick={() => recallReviewMutation.mutate(newsletter.id)}
                    size="sm"
                    variant="outline"
                    className="border-orange-300 text-orange-700 hover:bg-orange-50 dark:border-orange-700 dark:text-orange-300 dark:hover:bg-orange-900/20"
                    disabled={recallReviewMutation.isPending}
                    data-testid="button-recall-review"
                  >
                    {recallReviewMutation.isPending ? (
                      <><Loader2 className="h-4 w-4 mr-2 animate-spin" /> {t("newsletter.view.recalling", "Recalling...")}</>
                    ) : (
                      <><Undo2 className="h-4 w-4 mr-2" strokeWidth={1.5} /> {t("newsletter.view.recallToDraft", "Recall to Draft")}</>
                    )}
                  </Button>
                </div>
              )}

              {/* Reviewer Actions - Only show to the assigned reviewer */}
              {newsletter.reviewerId === currentUserId && (
                <div className="space-y-4">
                  {/* Approval Code Section */}
                  <div className="rounded-lg border border-amber-200 bg-amber-50/80 dark:bg-amber-950/30 dark:border-amber-800/40 p-4">
                    <div className="flex items-center gap-2 mb-3">
                      <KeyRound className="h-4 w-4 text-amber-600 dark:text-amber-400" />
                      <span className="text-sm font-semibold text-amber-900 dark:text-amber-100">
                        {isReviewerFromEmail ? t("newsletter.view.approvalCodeFromEmail", "Approval Code (from email)") : t("newsletter.view.enterApprovalCode", "Enter Approval Code")}
                      </span>
                    </div>
                    <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
                      <div className="relative flex-1 max-w-xs">
                        <Hash className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-amber-500" />
                        <Input
                          type="text"
                          inputMode="numeric"
                          pattern="[0-9]*"
                          maxLength={6}
                          value={approvalCode}
                          onChange={(e) => {
                            const val = e.target.value.replace(/[^0-9]/g, '').slice(0, 6);
                            setApprovalCode(val);
                            setApprovalCodeError('');
                          }}
                          placeholder="000000"
                          className={`pl-9 text-center text-xl font-bold tracking-[0.3em] font-mono h-12 border-2 ${approvalCodeError
                            ? 'border-red-400 focus-visible:ring-red-400'
                            : approvalCode.length === 6
                              ? 'border-emerald-400 focus-visible:ring-emerald-400'
                              : 'border-amber-300 focus-visible:ring-amber-400'
                            }`}
                          data-testid="input-approval-code"
                        />
                      </div>
                      <Button
                        onClick={() => {
                          if (approvalCode.length !== 6) {
                            setApprovalCodeError(t("newsletter.view.approvalCodeError", "Please enter a valid 6-digit code"));
                            return;
                          }
                          approveAndSendMutation.mutate({ id: newsletter.id, approvalCode });
                        }}
                        className="bg-emerald-600 hover:bg-emerald-700 text-white h-12 px-6"
                        disabled={approvalCode.length !== 6 || approveAndSendMutation.isPending || approveMutation.isPending}
                        data-testid="button-approve-and-send"
                      >
                        {approveAndSendMutation.isPending ? (
                          <><Loader2 className="h-4 w-4 mr-2 animate-spin" /> {t("newsletter.view.approving", "Approving...")}</>
                        ) : (
                          <><Send className="h-4 w-4 mr-2" strokeWidth={1.5} /> {t("newsletter.view.approveSend", "Approve & Send")}</>
                        )}
                      </Button>
                    </div>
                    {approvalCodeError && (
                      <p className="mt-2 text-sm text-red-600 dark:text-red-400 flex items-center gap-1">
                        <AlertCircle className="h-3.5 w-3.5" />
                        {approvalCodeError}
                      </p>
                    )}
                    {!isReviewerFromEmail && (
                      <p className="mt-2 text-xs text-amber-700 dark:text-amber-400">
                        {t("newsletter.view.checkEmailForCode", "Check your email for the 6-digit code that was sent when this newsletter was submitted for review.")}
                      </p>
                    )}
                  </div>

                  {/* Secondary Actions */}
                  <div className="flex items-center gap-3">
                    <Button
                      onClick={() => {
                        if (approvalCode.length !== 6) {
                          setApprovalCodeError(t("newsletter.view.approvalCodeError", "Please enter a valid 6-digit code"));
                          return;
                        }
                        approveMutation.mutate({ id: newsletter.id, approvalCode });
                      }}
                      size="sm"
                      variant="outline"
                      className="border-emerald-300 text-emerald-700 hover:bg-emerald-50 dark:border-emerald-700 dark:text-emerald-300 dark:hover:bg-emerald-900/20"
                      disabled={approvalCode.length !== 6 || approveMutation.isPending || approveAndSendMutation.isPending}
                      data-testid="button-approve-only"
                    >
                      <CheckCircle className="h-4 w-4 mr-2" strokeWidth={1.5} />
                      {approveMutation.isPending ? t("newsletter.view.approving", "Approving...") : t("newsletter.view.approveOnly", "Approve Only")}
                    </Button>
                    <Button
                      onClick={() => setShowRejectDialog(true)}
                      size="sm"
                      variant="outline"
                      className="border-red-300 text-red-700 hover:bg-red-50 dark:border-red-700 dark:text-red-300 dark:hover:bg-red-900/20"
                      disabled={rejectMutation.isPending || approveAndSendMutation.isPending}
                      data-testid="button-reject"
                    >
                      <XCircle className="h-4 w-4 mr-2" strokeWidth={1.5} />
                      {t("newsletter.view.reject", "Reject")}
                    </Button>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Review status info (for approved/rejected newsletters) */}
        {newsletter.reviewStatus === 'approved' && newsletter.reviewedAt && (
          <div className="rounded-xl border border-emerald-200 bg-emerald-50/50 dark:bg-emerald-950/20 dark:border-emerald-800/40 p-4 shadow-sm">
            <div className="flex items-center gap-3">
              <CheckCircle className="w-5 h-5 text-emerald-600 dark:text-emerald-400 shrink-0" />
              <div>
                <p className="text-sm font-medium text-emerald-900 dark:text-emerald-100">{t("newsletter.view.approvedByReviewer", "Approved by reviewer")}</p>
                <p className="text-xs text-emerald-700 dark:text-emerald-300">
                  {format(new Date(newsletter.reviewedAt), 'PPP p')}
                  {newsletter.reviewNotes && ` — "${newsletter.reviewNotes}"`}
                </p>
              </div>
            </div>
          </div>
        )}

        {newsletter.reviewStatus === 'rejected' && newsletter.reviewedAt && (
          <div className="rounded-xl border border-red-200 bg-red-50/50 dark:bg-red-950/20 dark:border-red-800/40 p-4 shadow-sm">
            <div className="flex items-start gap-3">
              <XCircle className="w-5 h-5 text-red-600 dark:text-red-400 shrink-0 mt-0.5" />
              <div>
                <p className="text-sm font-medium text-red-900 dark:text-red-100">{t("newsletter.view.rejectedByReviewer", "Rejected by reviewer")}</p>
                <p className="text-xs text-red-700 dark:text-red-300">
                  {format(new Date(newsletter.reviewedAt), 'PPP p')}
                </p>
                {newsletter.reviewNotes && (
                  <div className="mt-2 p-2 rounded-md bg-red-100/50 dark:bg-red-900/20 border border-red-200 dark:border-red-800/30">
                    <div className="flex items-start gap-2">
                      <MessageSquare className="w-3.5 h-3.5 text-red-500 shrink-0 mt-0.5" />
                      <p className="text-xs text-red-800 dark:text-red-200 italic">"{newsletter.reviewNotes}"</p>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        <NewsletterMetrics
          recipients={recipients} opens={opens} clicks={clicks}
          delivery={delivery}
        />

        <Tabs ref={tabsRef} value={activeTab} onValueChange={setActiveTab} className="nd-tabs" data-overview={activeTab === "overview"}>
          <div className="nd-nav">
            <TabsList aria-label={t("newsletter.view.details")}>
              {tabs.map(({ value, icon: Icon, label }) => (
                <TabsTrigger key={value} value={value} data-testid={`tab-${value}`}>
                  <Icon size={17}/>{label}
                  {value === "live-tracking" && <span className="nd-dot" aria-hidden/>}
                </TabsTrigger>
              ))}
            </TabsList>
          </div>
          <TabsContent value="overview" className="nd-overview">
            <NewsletterOverview
              newsletter={newsletter} shop={shop} delivered={delivery.delivered}
              showRecipients={showRecipients} showLive={viewLive}
            />
          </TabsContent>
          {activeTab === "overview" && (
            <aside className="nd-card nd-side">
              <NewsletterPreview {...preview} expand={()=>setExpanded(true)}/>
            </aside>
          )}
          <TabsContent value="content" className="nd-card nd-content">
            <NewsletterPreview {...preview} expand={()=>setExpanded(true)} full/>
            <p>{t("newsletter.view.from")}: {newsletter.user?.email || emailDesign?.companyName || "—"} · {t("newsletter.view.subject")}: {newsletter.subject}</p>
            <p>{t("newsletter.view.previewNote", "This is a preview of how your newsletter will appear. Actual rendering may vary by email client.")}</p>
          </TabsContent>

          <TabsContent value="live-tracking">
            <LiveTrackingPanel newsletterId={newsletter.id} />
          </TabsContent>

          <TabsContent value="reactions" className="nd-reactions space-y-6 lg:space-y-8">
            {newsletter.reactionsEnabled === false ? (
              <Card>
                <CardContent className="p-8 lg:p-12">
                  <div className="flex flex-col items-center text-center max-w-md mx-auto">
                    <div className="nd-icon nd-lilac w-16 h-16 mb-5">
                      <Smile className="w-8 h-8" strokeWidth={1.5} />
                    </div>
                    <h3 className="text-lg font-semibold text-gray-900 dark:text-gray-100 mb-2">
                      {t("newsletter.view.reactionsNotEnabled", "Reactions Not Enabled")}
                    </h3>
                    <p className="text-sm text-gray-500 dark:text-gray-400 leading-relaxed mb-4">
                      {t("newsletter.view.reactionsNotEnabledDesc", "Emoji reactions were not included in this newsletter. Readers were not able to provide feedback through the reactions bar.")}
                    </p>
                    <div className="rounded-xl bg-blue-50 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-800/40 p-4 w-full">
                      <div className="flex items-start gap-3">
                        <div className="w-8 h-8 rounded-lg bg-blue-100 dark:bg-blue-900/40 flex items-center justify-center shrink-0 mt-0.5">
                          <Smile className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                        </div>
                        <div className="text-left">
                          <p className="text-sm font-medium text-blue-900 dark:text-blue-100">{t("newsletter.view.enableForFuture", "Enable for future newsletters")}</p>
                          <p className="text-xs text-blue-700 dark:text-blue-300 mt-1 leading-relaxed">
                            {t("newsletter.view.enableForFutureDesc", "You can enable the reactions feature when creating or editing your next newsletter. The \"Enable Reactions\" toggle is available in the send wizard before you send.")}
                          </p>
                        </div>
                      </div>
                    </div>
                  </div>
                </CardContent>
              </Card>
            ) : (
              <ReactionInsightsSection newsletterId={newsletter.id} />
            )}
          </TabsContent>

          <TabsContent value="status">
            <NewsletterTasks
              newsletter={newsletter}
              tasks={taskStatuses}
              states={taskStates}
              recipients={recipients}
              sent={liveStats?.sent ?? stats?.totalSent}
              analyticsRemaining={analyticsRemaining}
              navigateToTab={navigateToTab}
            />
          </TabsContent>

          <TabsContent value="detailed-stats">
            <NewsletterStatistics
              newsletterId={newsletter.id}
              sent={newsletter.status === "sent"}
              reactionsEnabled={newsletter.reactionsEnabled !== false}
              showReactions={() => navigateToTab("reactions")}
              analytics={taskStates.analytics}
              remaining={analyticsRemaining}
              progress={Math.max(0, 1 - (analyticsEnd - now) / analyticsWindowMs)}
              recipients={recipients}
              opens={opens}
              clicks={clicks}
              delivery={delivery}
              totalOpens={liveStats?.opened ?? newsletter.totalOpens}
              totalClicks={liveStats?.clicked}
              emails={detailedStatsData?.emails ?? []}
              loading={isDetailedStatsLoading}
              refreshing={refreshingStats}
              error={statsError}
              refresh={statsRefresh.refresh}
              cooldownTitle={statsRefresh.cooldownTitle}
            />
          </TabsContent>
        </Tabs>

        <PreviewDialog {...preview} open={expanded} onOpenChange={setExpanded}/>

        {/* Email Trajectory Modal */}
        <Dialog open={trajectoryModalOpen} onOpenChange={setTrajectoryModalOpen}>
          <DialogContent className="w-[95vw] max-w-2xl h-[85vh] sm:h-[80vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                <History className="h-5 w-5" strokeWidth={1.5} />
                {t("newsletter.view.emailTrajectory", "Email Trajectory History")}
                {selectedTrajectory && selectedTrajectory.totalEvents > 1 && (
                  <Badge variant="secondary" className="ml-2">
                    {selectedTrajectory.totalEvents} Events
                  </Badge>
                )}
              </DialogTitle>
              <DialogDescription>
                {t("newsletter.view.trajectoryDesc", "Complete tracking timeline showing every interaction with this specific email")}
              </DialogDescription>
            </DialogHeader>

            {selectedTrajectory && (
              <div className="space-y-6">
                {/* Email Overview */}
                <Card className="border border-gray-200/60 dark:border-gray-700/40 shadow-sm overflow-hidden">
                  <div className="h-1 bg-gradient-to-r from-sky-500 via-blue-500 to-indigo-500" />
                  <CardHeader className="pb-3">
                    <CardTitle className="flex items-center gap-2.5 text-lg">
                      <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-sky-100 to-blue-100 dark:from-sky-900/40 dark:to-blue-900/40 flex items-center justify-center">
                        <Mail className="h-5 w-5 text-sky-600 dark:text-sky-400" strokeWidth={1.5} />
                      </div>
                      {t("newsletter.view.emailDetails", "Email Details")}
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="pt-0">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div className="p-3 rounded-lg bg-gray-50/70 dark:bg-gray-800/30 border border-gray-100 dark:border-gray-700/30">
                        <p className="text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wide">{t("newsletter.view.from", "From")}</p>
                        <p className="text-sm text-gray-900 dark:text-gray-100 mt-1 break-all">{selectedTrajectory.from}</p>
                      </div>
                      <div className="p-3 rounded-lg bg-gray-50/70 dark:bg-gray-800/30 border border-gray-100 dark:border-gray-700/30">
                        <p className="text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wide">{t("newsletter.view.to", "To")}</p>
                        <p className="text-sm text-gray-900 dark:text-gray-100 mt-1 break-all">{selectedTrajectory.to}</p>
                      </div>
                      <div className="p-3 rounded-lg bg-gray-50/70 dark:bg-gray-800/30 border border-gray-100 dark:border-gray-700/30 sm:col-span-2">
                        <p className="text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wide">{t("newsletter.view.subject", "Subject")}</p>
                        <p className="text-sm font-medium text-gray-900 dark:text-gray-100 mt-1">{selectedTrajectory.subject}</p>
                      </div>
                      <div className="p-3 rounded-lg bg-gray-50/70 dark:bg-gray-800/30 border border-gray-100 dark:border-gray-700/30">
                        <p className="text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wide">{t("newsletter.view.status", "Status")}</p>
                        <Badge className="mt-1.5">
                          {selectedTrajectory.status || 'Unknown'}
                        </Badge>
                      </div>
                      <div className="p-3 rounded-lg bg-gray-50/70 dark:bg-gray-800/30 border border-gray-100 dark:border-gray-700/30">
                        <p className="text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wide">{t("newsletter.view.createdAt", "Created At")}</p>
                        <p className="text-sm text-gray-900 dark:text-gray-100 mt-1">
                          {selectedTrajectory.createdAt ?
                            format(new Date(selectedTrajectory.createdAt), 'PPP p') :
                            'Unknown'
                          }
                        </p>
                      </div>
                    </div>
                  </CardContent>
                </Card>

                {/* Engagement Summary */}
                {selectedTrajectory.totalEvents > 1 && (
                  <Card className="border border-gray-200/60 dark:border-gray-700/40 shadow-sm overflow-hidden">
                    <div className="h-1 bg-gradient-to-r from-indigo-500 via-purple-500 to-pink-500" />
                    <CardHeader className="pb-3">
                      <CardTitle className="flex items-center gap-2.5 text-lg">
                        <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-indigo-100 to-purple-100 dark:from-indigo-900/40 dark:to-purple-900/40 flex items-center justify-center">
                          <BarChart3 className="h-5 w-5 text-indigo-600 dark:text-indigo-400" strokeWidth={1.5} />
                        </div>
                        {t("newsletter.view.engagementSummary", "Engagement Summary")}
                      </CardTitle>
                      <CardDescription className="text-sm text-gray-500 dark:text-gray-400">
                        {t("newsletter.view.engagementSummaryDesc", "Quick overview of recipient engagement with this email")}
                      </CardDescription>
                    </CardHeader>
                    <CardContent className="pt-0">
                      <div className="grid grid-cols-2 gap-3 sm:gap-4">
                        <div className="group relative overflow-hidden p-3 rounded-xl bg-gradient-to-br from-blue-50 to-blue-100/60 dark:from-blue-950/40 dark:to-blue-900/20 border border-blue-100 dark:border-blue-900/30 text-center transition-all duration-300 hover:shadow-sm">
                          <div className="flex items-center justify-center w-9 h-9 bg-blue-500/10 dark:bg-blue-400/10 rounded-lg mx-auto mb-2 transition-transform duration-300 group-hover:scale-110">
                            <Activity className="h-4 w-4 text-blue-600 dark:text-blue-400" strokeWidth={1.5} />
                          </div>
                          <p className="text-2xl font-bold tabular-nums text-blue-700 dark:text-blue-300">{selectedTrajectory.totalEvents}</p>
                          <p className="text-[11px] font-semibold text-blue-600/80 dark:text-blue-400/80 mt-0.5 uppercase tracking-wide">{t("newsletter.view.totalEvents", "Total Events")}</p>
                        </div>

                        <div className="group relative overflow-hidden p-3 rounded-xl bg-gradient-to-br from-purple-50 to-purple-100/60 dark:from-purple-950/40 dark:to-purple-900/20 border border-purple-100 dark:border-purple-900/30 text-center transition-all duration-300 hover:shadow-sm">
                          <div className="flex items-center justify-center w-9 h-9 bg-purple-500/10 dark:bg-purple-400/10 rounded-lg mx-auto mb-2 transition-transform duration-300 group-hover:scale-110">
                            <Eye className="h-4 w-4 text-purple-600 dark:text-purple-400" strokeWidth={1.5} />
                          </div>
                          <p className="text-2xl font-bold tabular-nums text-purple-700 dark:text-purple-300">{selectedTrajectory.totalOpens || 0}</p>
                          <p className="text-[11px] font-semibold text-purple-600/80 dark:text-purple-400/80 mt-0.5 uppercase tracking-wide">{t("newsletter.view.opens", "Opens")}</p>
                        </div>

                        <div className="group relative overflow-hidden p-3 rounded-xl bg-gradient-to-br from-orange-50 to-orange-100/60 dark:from-orange-950/40 dark:to-orange-900/20 border border-orange-100 dark:border-orange-900/30 text-center transition-all duration-300 hover:shadow-sm">
                          <div className="flex items-center justify-center w-9 h-9 bg-orange-500/10 dark:bg-orange-400/10 rounded-lg mx-auto mb-2 transition-transform duration-300 group-hover:scale-110">
                            <MousePointer className="h-4 w-4 text-orange-600 dark:text-orange-400" strokeWidth={1.5} />
                          </div>
                          <p className="text-2xl font-bold tabular-nums text-orange-700 dark:text-orange-300">{selectedTrajectory.totalClicks || 0}</p>
                          <p className="text-[11px] font-semibold text-orange-600/80 dark:text-orange-400/80 mt-0.5 uppercase tracking-wide">{t("newsletter.view.clicks", "Clicks")}</p>
                        </div>

                        <div className="group relative overflow-hidden p-3 rounded-xl bg-gradient-to-br from-emerald-50 to-emerald-100/60 dark:from-emerald-950/40 dark:to-emerald-900/20 border border-emerald-100 dark:border-emerald-900/30 text-center transition-all duration-300 hover:shadow-sm">
                          <div className="flex items-center justify-center w-9 h-9 bg-emerald-500/10 dark:bg-emerald-400/10 rounded-lg mx-auto mb-2 transition-transform duration-300 group-hover:scale-110">
                            <TrendingUp className="h-4 w-4 text-emerald-600 dark:text-emerald-400" strokeWidth={1.5} />
                          </div>
                          <p className="text-2xl font-bold tabular-nums text-emerald-700 dark:text-emerald-300">
                            {selectedTrajectory.totalOpens > 0 ?
                              Math.round((selectedTrajectory.totalClicks / selectedTrajectory.totalOpens) * 100) :
                              0
                            }%
                          </p>
                          <p className="text-[11px] font-semibold text-emerald-600/80 dark:text-emerald-400/80 mt-0.5 uppercase tracking-wide">{t("newsletter.view.clickRate", "Click Rate")}</p>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                )}

                {/* Event Timeline */}
                <Card className="border border-gray-200/60 dark:border-gray-700/40 shadow-sm overflow-hidden">
                  <div className="h-1 bg-gradient-to-r from-teal-500 via-cyan-500 to-sky-500" />
                  <CardHeader className="pb-3">
                    <CardTitle className="flex items-center justify-between gap-3 text-lg">
                      <span className="flex items-center gap-2.5">
                        <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-teal-100 to-cyan-100 dark:from-teal-900/40 dark:to-cyan-900/40 flex items-center justify-center">
                          <Activity className="h-5 w-5 text-teal-600 dark:text-teal-400" strokeWidth={1.5} />
                        </div>
                        {t("newsletter.view.eventTimeline", "Event Timeline")}
                      </span>
                      <div className="flex gap-2 text-sm shrink-0">
                        {selectedTrajectory.totalOpens > 0 && (
                          <Badge variant="secondary" className="gap-1 tabular-nums">
                            <Eye className="h-3 w-3" strokeWidth={1.5} />
                            {selectedTrajectory.totalOpens} {selectedTrajectory.totalOpens === 1 ? 'Open' : 'Opens'}
                          </Badge>
                        )}
                        {selectedTrajectory.totalClicks > 0 && (
                          <Badge variant="secondary" className="gap-1 tabular-nums">
                            <MousePointer className="h-3 w-3" strokeWidth={1.5} />
                            {selectedTrajectory.totalClicks} {selectedTrajectory.totalClicks === 1 ? 'Click' : 'Clicks'}
                          </Badge>
                        )}
                      </div>
                    </CardTitle>
                    <CardDescription className="text-sm text-gray-500 dark:text-gray-400">
                      Detailed chronological events showing each interaction with this email
                      {selectedTrajectory.totalOpens > 1 && (
                        <span className="text-purple-600 dark:text-purple-400 ml-1">
                          • {selectedTrajectory.totalOpens} individual open events tracked
                        </span>
                      )}
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="pt-0">
                    {selectedTrajectory.events && selectedTrajectory.events.length > 0 ? (
                      <div className="space-y-4 max-h-96 overflow-y-auto">
                        {selectedTrajectory.events.map((event: any, index: number) => (
                          <div key={`${event.type}-${index}`} className="flex items-start gap-3 pb-4 border-b last:border-b-0">
                            <div className={`w-8 h-8 rounded-full flex items-center justify-center ${event.type === 'sent' ? 'bg-blue-100 dark:bg-blue-900' :
                              event.type === 'delivered' ? 'bg-green-100 dark:bg-green-900' :
                                event.type === 'opened' ? 'bg-purple-100 dark:bg-purple-900' :
                                  event.type === 'clicked' ? 'bg-orange-100 dark:bg-orange-900' :
                                    event.type === 'bounced' ? 'bg-red-100 dark:bg-red-900' :
                                      event.type === 'complained' ? 'bg-yellow-100 dark:bg-yellow-900' :
                                        event.type === 'suppressed' ? 'bg-yellow-100 dark:bg-yellow-900' :
                                          'bg-gray-100 dark:bg-gray-800'
                              }`}>
                              {event.type === 'sent' && <Send className="h-4 w-4 text-blue-600 dark:text-blue-400" />}
                              {event.type === 'delivered' && <CheckCircle className="h-4 w-4 text-green-600 dark:text-green-400" />}
                              {event.type === 'opened' && <Eye className="h-4 w-4 text-purple-600 dark:text-purple-400" />}
                              {event.type === 'clicked' && <MousePointer className="h-4 w-4 text-orange-600 dark:text-orange-400" />}
                              {event.type === 'bounced' && <XCircle className="h-4 w-4 text-red-600 dark:text-red-400" />}
                              {event.type === 'complained' && <AlertTriangle className="h-4 w-4 text-yellow-600 dark:text-yellow-400" />}
                              {event.type === 'suppressed' && <ShieldOff className="h-4 w-4 text-yellow-600 dark:text-yellow-400" />}
                              {!['sent', 'delivered', 'opened', 'clicked', 'bounced', 'complained', 'suppressed'].includes(event.type) &&
                                <Activity className="h-4 w-4 text-gray-600 dark:text-gray-400" />
                              }
                            </div>
                            <div className="flex-1 min-w-0">
                              <div className="flex items-start justify-between">
                                <div className="flex-1 min-w-0">
                                  <div className="flex items-center gap-2 mb-1">
                                    <p className="font-medium text-gray-900 dark:text-gray-100 capitalize">
                                      {event.type.replace('_', ' ')}
                                    </p>
                                    {event.source === 'database' && (
                                      <Badge variant="outline" className="text-xs">
                                        Tracked
                                      </Badge>
                                    )}
                                  </div>
                                  <p className="text-sm text-gray-600 dark:text-gray-400 break-words">
                                    {event.description}
                                  </p>

                                  {/* Additional technical details for opens and clicks */}
                                  {(event.type === 'opened' || event.type === 'clicked') && (event.userAgent || event.ipAddress) && (
                                    <div className="mt-2 text-xs text-gray-500 dark:text-gray-400 space-y-1">
                                      {event.ipAddress && (
                                        <div className="flex items-center gap-1">
                                          <span className="font-medium">IP:</span>
                                          <span className="font-mono">{event.ipAddress}</span>
                                        </div>
                                      )}
                                      {event.userAgent && (
                                        <div className="flex items-start gap-1">
                                          <span className="font-medium flex-shrink-0">Device:</span>
                                          <span className="break-all text-xs">{event.userAgent}</span>
                                        </div>
                                      )}
                                    </div>
                                  )}

                                  {/* Click URL details */}
                                  {event.type === 'clicked' && event.activityData?.url && (
                                    <div className="mt-2 text-xs text-gray-500 dark:text-gray-400">
                                      <div className="flex items-start gap-1">
                                        <span className="font-medium flex-shrink-0">URL:</span>
                                        <span className="break-all text-blue-600 dark:text-blue-400">{event.activityData.url}</span>
                                      </div>
                                    </div>
                                  )}
                                </div>
                                <div className="flex-shrink-0 text-right ml-4">
                                  <p className="text-xs text-gray-500 dark:text-gray-400">
                                    {event.timestamp ?
                                      formatDistanceToNow(new Date(event.timestamp + 'Z'), { addSuffix: true }) :
                                      'Unknown time'
                                    }
                                  </p>
                                  <p className="text-xs text-gray-400 dark:text-gray-500">
                                    {event.timestamp ?
                                      format(new Date(event.timestamp + 'Z'), 'MMM d, h:mm a') :
                                      ''
                                    }
                                  </p>
                                </div>
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <p className="text-center text-gray-500 dark:text-gray-400 py-8">
                        {t("newsletter.view.noEventTimeline", "No event timeline available")}
                      </p>
                    )}
                  </CardContent>
                </Card>

                {/* Additional Metadata */}
                {selectedTrajectory.metadata && (
                  <Card className="border border-gray-200/60 dark:border-gray-700/40 shadow-sm overflow-hidden">
                    <div className="h-1 bg-gradient-to-r from-slate-400 via-gray-400 to-zinc-400" />
                    <CardHeader className="pb-3">
                      <CardTitle className="flex items-center gap-2.5 text-lg">
                        <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-slate-100 to-gray-100 dark:from-slate-800/60 dark:to-gray-800/60 flex items-center justify-center">
                          <Info className="h-5 w-5 text-slate-600 dark:text-slate-400" strokeWidth={1.5} />
                        </div>
                        {t("newsletter.view.additionalInfo", "Additional Information")}
                      </CardTitle>
                    </CardHeader>
                    <CardContent className="pt-0">
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                        {selectedTrajectory.metadata.reply_to && (
                          <div className="p-3 rounded-lg bg-gray-50/70 dark:bg-gray-800/30 border border-gray-100 dark:border-gray-700/30">
                            <p className="text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wide">{t("newsletter.view.replyTo", "Reply To")}</p>
                            <p className="text-sm text-gray-900 dark:text-gray-100 mt-1 break-all">{selectedTrajectory.metadata.reply_to}</p>
                          </div>
                        )}
                        {selectedTrajectory.metadata.cc && (
                          <div className="p-3 rounded-lg bg-gray-50/70 dark:bg-gray-800/30 border border-gray-100 dark:border-gray-700/30">
                            <p className="text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wide">CC</p>
                            <p className="text-sm text-gray-900 dark:text-gray-100 mt-1 break-all">{Array.isArray(selectedTrajectory.metadata.cc) ?
                              selectedTrajectory.metadata.cc.join(', ') :
                              selectedTrajectory.metadata.cc}
                            </p>
                          </div>
                        )}
                        {selectedTrajectory.metadata.bcc && (
                          <div className="p-3 rounded-lg bg-gray-50/70 dark:bg-gray-800/30 border border-gray-100 dark:border-gray-700/30">
                            <p className="text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wide">BCC</p>
                            <p className="text-sm text-gray-900 dark:text-gray-100 mt-1 break-all">{Array.isArray(selectedTrajectory.metadata.bcc) ?
                              selectedTrajectory.metadata.bcc.join(', ') :
                              selectedTrajectory.metadata.bcc}
                            </p>
                          </div>
                        )}
                        <div className="p-3 rounded-lg bg-gray-50/70 dark:bg-gray-800/30 border border-gray-100 dark:border-gray-700/30">
                          <p className="text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wide">{t("newsletter.view.emailId", "Email ID")}</p>
                          <p className="font-mono text-xs text-gray-700 dark:text-gray-300 mt-1 break-all">{selectedTrajectory.emailId}</p>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                )}
              </div>
            )}
          </DialogContent>
        </Dialog>

        <Dialog open={showRecipientsModal} onOpenChange={(open) => { setShowRecipientsModal(open); if (!open) setRecipientSearch(""); }}>
          <DialogContent
            className="nd-recipients max-w-lg p-6"
            style={{
              display: 'flex',
              flexDirection: 'column',
              maxHeight: '85vh',
              overflow: 'visible',
            }}
          >
            <DialogHeader className="flex-shrink-0">
              <DialogTitle className="flex items-center gap-2">
                <Users className="h-5 w-5" strokeWidth={1.5} />
                {t("newsletter.view.recipients", "Recipients")}
                {recipientsData && (
                  <Badge variant="secondary" className="ml-1">
                    {recipientsData.total}
                  </Badge>
                )}
              </DialogTitle>
              <DialogDescription>
                {newsletter?.recipientType === 'all' ? t("newsletter.view.allActiveContacts", "All active contacts") :
                  newsletter?.recipientType === 'selected' ? t("newsletter.view.individuallySelected", "Individually selected contacts") : t("newsletter.view.matchingTags", "Contacts matching selected tags")}
              </DialogDescription>
            </DialogHeader>

            <div className="relative flex-shrink-0">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground h-4 w-4" />
              <Input
                placeholder={t("newsletter.view.searchRecipients", "Search recipients...")}
                value={recipientSearch}
                onChange={(e) => setRecipientSearch(e.target.value)}
                className="rounded-full bg-muted pl-9"
                data-testid="input-search-recipients"
              />
            </div>

            {recipientSearch && (
              <p className="text-xs text-muted-foreground flex-shrink-0">
                {filteredRecipients.length} of {recipientsList.length} shown
              </p>
            )}

            <div style={{ flex: 1, minHeight: 0, maxHeight: '400px', overflowY: 'auto' }} className="rounded-lg border">
              {recipientsLoading ? (
                <div className="space-y-2 p-4">
                  {[1, 2, 3, 4, 5].map((i) => (
                    <Skeleton key={i} className="h-12 w-full" />
                  ))}
                </div>
              ) : filteredRecipients.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-10 text-center">
                  <Mail className="h-8 w-8 text-muted-foreground mb-2" />
                  <p className="text-sm text-muted-foreground">
                    {recipientSearch ? t("newsletter.view.noRecipientsMatch", "No recipients match your search") : t("newsletter.view.noRecipientsFound", "No recipients found")}
                  </p>
                </div>
              ) : (
                <div className="divide-y divide-border/50">
                  {filteredRecipients.map((recipient) => (
                    <div
                      key={recipient.id}
                      className="flex items-center gap-3 px-4 py-3"
                      data-testid={`recipient-row-${recipient.id}`}
                    >
                      <div className="h-8 w-8 rounded-full bg-[#cfe3ff] text-[#14151c] dark:bg-[#24324d] dark:text-[#f2f3f7] flex items-center justify-center text-xs font-semibold shrink-0">
                        {(recipient.firstName?.[0] || recipient.email[0] || '').toUpperCase()}
                        {(recipient.lastName?.[0] || '').toUpperCase()}
                      </div>
                      <div className="flex-1 min-w-0">
                        {(recipient.firstName || recipient.lastName) ? (
                          <>
                            <p className="text-sm font-medium text-foreground truncate">
                              {recipient.firstName} {recipient.lastName}
                            </p>
                            <p className="text-xs text-muted-foreground truncate">{recipient.email}</p>
                          </>
                        ) : (
                          <p className="text-sm font-medium text-foreground truncate">{recipient.email}</p>
                        )}
                      </div>
                      {recipient.status && recipient.status !== 'active' && (
                        <Badge
                          variant="outline"
                          className={`text-xs shrink-0 ${recipient.status === 'suppressed' ? 'border-orange-500 text-orange-600' :
                            recipient.status === 'bounced' ? 'border-red-500 text-red-600' :
                              recipient.status === 'unsubscribed' ? 'border-gray-500 text-gray-600' :
                                'border-muted-foreground text-muted-foreground'
                            }`}
                        >
                          {recipient.status}
                        </Badge>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </DialogContent>
        </Dialog>
        {/* Reject Newsletter Dialog */}
        <Dialog open={showRejectDialog} onOpenChange={(open) => { if (!open) { setShowRejectDialog(false); setRejectNotes(""); } }}>
          <DialogContent className="max-w-md">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                <XCircle className="h-5 w-5 text-red-500" />
                {t("newsletter.view.rejectNewsletter", "Reject Newsletter")}
              </DialogTitle>
              <DialogDescription>
                {t("newsletter.view.rejectNewsletterDesc", "Please provide feedback explaining why this newsletter is being rejected. The creator will see your notes and can make adjustments.")}
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-4">
              <div className="space-y-2">
                <label className="text-sm font-medium text-foreground">{t("newsletter.view.rejectionNotes", "Rejection Notes")} <span className="text-red-500">*</span></label>
                <Textarea
                  placeholder={t("newsletter.view.rejectionPlaceholder", "Explain what needs to change before this newsletter can be approved...")}
                  value={rejectNotes}
                  onChange={(e) => setRejectNotes(e.target.value)}
                  rows={4}
                  className="resize-none"
                />
              </div>
              <div className="flex justify-end gap-2">
                <Button variant="outline" onClick={() => { setShowRejectDialog(false); setRejectNotes(""); }}>
                  Cancel
                </Button>
                <Button
                  onClick={() => rejectMutation.mutate({ id: newsletter.id, notes: rejectNotes })}
                  disabled={!rejectNotes.trim() || rejectMutation.isPending}
                  className="bg-red-600 hover:bg-red-700 text-white"
                >
                  {rejectMutation.isPending ? t("newsletter.view.rejecting", "Rejecting...") : t("newsletter.view.rejectNewsletter", "Reject Newsletter")}
                </Button>
              </div>
            </div>
          </DialogContent>
        </Dialog>
    </div>
  );
}
