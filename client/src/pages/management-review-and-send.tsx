import { usePermissions } from "@/hooks/usePermissions";
import { useState, useEffect } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { Link } from "wouter";
import { apiRequest } from "@/lib/queryClient";
import { useReduxAuth } from "@/hooks/useReduxAuth";
import { useTenantPlan } from "@/hooks/useTenantPlan";
import { useToast } from "@/hooks/use-toast";
import { Switch } from "@/components/ui/switch";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  ArrowUpRight,
  CheckCircle2,
  Fingerprint,
  Info,
  KeyRound,
  Loader2,
  Lock,
  RotateCcw,
  Save,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Users,
  XCircle,
} from "lucide-react";
import {
  HelpAside,
  HelpSection,
  PanelSkeleton,
  PanelState,
  PanelSummary,
} from "./management-panel-parts";

interface ReviewerUser {
  id: string;
  email: string;
  firstName: string | null;
  lastName: string | null;
  name: string;
  role: string;
  isActive: boolean;
  avatarUrl: string | null;
}

interface ReviewerSettings {
  enabled: boolean;
  reviewerId: string | null;
  reviewer: ReviewerUser | null;
}

function getUserInitials(
  firstName?: string | null,
  lastName?: string | null,
  name?: string | null,
): string {
  if (firstName || lastName) {
    return `${firstName?.charAt(0) || ""}${lastName?.charAt(0) || ""}`.toUpperCase();
  }
  if (name) {
    return name
      .split(" ")
      .map((n) => n.charAt(0))
      .join("")
      .toUpperCase()
      .slice(0, 2);
  }
  return "?";
}

const displayName = (u: ReviewerUser) =>
  u.name || `${u.firstName || ""} ${u.lastName || ""}`.trim() || u.email;

export default function ManagementReviewAndSend() {
  const { t } = useTranslation();
  const { toast } = useToast();
  const { user } = useReduxAuth();
  const queryClient = useQueryClient();

  const { planName } = useTenantPlan();
  const isFreePlan = planName.toLowerCase().includes("free");

  const currentUser = user as { id: string; role?: string } | null;
  const isAdmin =
    currentUser?.role === "Owner" || currentUser?.role === "Administrator";

  const { hasPermission } = usePermissions();
  const canEdit = isAdmin && hasPermission("settings.edit");

  const [reviewerEnabled, setReviewerEnabled] = useState(false);
  const [selectedReviewerId, setSelectedReviewerId] = useState<string | null>(
    null,
  );
  const [reviewerHasChanges, setReviewerHasChanges] = useState(false);

  const [sendConfirmEnabled, setSendConfirmEnabled] = useState(false);
  const [sendConfirmHasChanges, setSendConfirmHasChanges] = useState(false);

  const hasChanges =
    (!isFreePlan && reviewerHasChanges) || sendConfirmHasChanges;

  const { data: reviewerSettings, isLoading: reviewerLoading } =
    useQuery<ReviewerSettings>({
      queryKey: ["/api/newsletters/reviewer-settings"],
      queryFn: async () => {
        const res = await apiRequest(
          "GET",
          "/api/newsletters/reviewer-settings",
        );
        return res.json();
      },
    });

  const { data: sendConfirmSettings, isLoading: sendConfirmLoading } =
    useQuery<{ enabled: boolean }>({
      queryKey: ["/api/newsletters/send-confirmation-settings"],
      queryFn: async () => {
        const res = await apiRequest(
          "GET",
          "/api/newsletters/send-confirmation-settings",
        );
        return res.json();
      },
    });

  const { data: usersData } = useQuery<{ users: ReviewerUser[] }>({
    queryKey: ["/api/users"],
    queryFn: async () => {
      const res = await apiRequest("GET", "/api/users");
      return res.json();
    },
  });

  useEffect(() => {
    if (reviewerSettings && !reviewerHasChanges) {
      setReviewerEnabled(reviewerSettings.enabled);
      setSelectedReviewerId(reviewerSettings.reviewerId);
    }
  }, [reviewerSettings, reviewerHasChanges]);

  useEffect(() => {
    if (sendConfirmSettings && !sendConfirmHasChanges) {
      setSendConfirmEnabled(sendConfirmSettings.enabled);
    }
  }, [sendConfirmSettings, sendConfirmHasChanges]);

  const saveReviewerMutation = useMutation({
    mutationFn: async (data: {
      enabled: boolean;
      reviewerId: string | null;
    }) => {
      const res = await apiRequest(
        "PUT",
        "/api/newsletters/reviewer-settings",
        data,
      );
      return res.json();
    },
    onSuccess: (data: ReviewerSettings) => {
      queryClient.setQueryData(["/api/newsletters/reviewer-settings"], data);
      queryClient.invalidateQueries({ queryKey: ["/api/newsletters/review-status"] });
      queryClient.invalidateQueries({ queryKey: ["/api/newsletters/page-data"] });
      setReviewerHasChanges(false);
    },
  });

  const saveSendConfirmMutation = useMutation({
    mutationFn: async (data: { enabled: boolean }) => {
      const res = await apiRequest(
        "PUT",
        "/api/newsletters/send-confirmation-settings",
        data,
      );
      return res.json();
    },
    onSuccess: (data: { enabled: boolean }) => {
      queryClient.setQueryData(
        ["/api/newsletters/send-confirmation-settings"],
        data,
      );
      queryClient.invalidateQueries({
        queryKey: ["/api/newsletters/page-data"],
      });
      queryClient.invalidateQueries({ queryKey: ["/api/newsletters/send-confirmation-status"] });
      setSendConfirmHasChanges(false);
    },
  });

  const isSaving =
    saveReviewerMutation.isPending || saveSendConfirmMutation.isPending;

  const handleSave = async () => {
    if (!isFreePlan && reviewerEnabled && !selectedReviewerId) {
      toast({
        title: t("newsletterReviewer.reviewerRequired", "Reviewer required"),
        description: t(
          "newsletterReviewer.reviewerRequiredDesc",
          "Please select a reviewer before enabling the approval workflow",
        ),
        variant: "destructive",
      });
      return;
    }

    try {
      const promises: Promise<unknown>[] = [];
      if (!isFreePlan && reviewerHasChanges) {
        promises.push(
          saveReviewerMutation.mutateAsync({
            enabled: reviewerEnabled,
            reviewerId: selectedReviewerId,
          }),
        );
      }
      if (sendConfirmHasChanges) {
        promises.push(
          saveSendConfirmMutation.mutateAsync({ enabled: sendConfirmEnabled }),
        );
      }
      await Promise.all(promises);
      toast({
        title: t("newsletterReviewer.settingsSaved", "Settings saved"),
        description: t(
          "reviewAndSend.savedDesc",
          "Review & send settings have been updated.",
        ),
      });
    } catch (error: unknown) {
      const message =
        error instanceof Error ? error.message : "Failed to save settings";
      toast({
        title: t("common.error", "Error"),
        description: message,
        variant: "destructive",
      });
    }
  };

  const handleReset = () => {
    if (reviewerSettings) {
      setReviewerEnabled(reviewerSettings.enabled);
      setSelectedReviewerId(reviewerSettings.reviewerId);
      setReviewerHasChanges(false);
    }
    if (sendConfirmSettings) {
      setSendConfirmEnabled(sendConfirmSettings.enabled);
      setSendConfirmHasChanges(false);
    }
    toast({
      title: t("newsletterReviewer.changesDiscarded", "Changes discarded"),
      description: t(
        "newsletterReviewer.changesDiscardedDesc",
        "Reverted to the last saved settings.",
      ),
    });
  };

  // Owners can review other team members’ submissions.
  const availableReviewers = (usersData?.users || []).filter(
    (u) =>
      u.isActive && ["Owner", "Administrator", "Manager"].includes(u.role) &&
      (u.id !== currentUser?.id || currentUser.role === "Owner"),
  );
  const selectedReviewer = availableReviewers.find(
    (u) => u.id === selectedReviewerId,
  );

  if (reviewerLoading || sendConfirmLoading) return <PanelSkeleton rows={2} />;

  if (!isAdmin) {
    return (
      <div className="mp-tab">
        <PanelState
          icon={ShieldAlert}
          tone="warn"
          title={t("newsletterReviewer.permissionDenied", "Permission Denied")}
          description={t(
            "reviewAndSend.permissionDeniedDesc",
            "You need Owner or Administrator access to manage review and send settings.",
          )}
        />
      </div>
    );
  }

  const on = t("reviewAndSend.on", "On");
  const off = t("reviewAndSend.off", "Off");
  const approvalOn = !isFreePlan && !!reviewerSettings?.enabled;
  const summary = [
    {
      icon: ShieldCheck,
      title: t("newsletterReviewer.workflowTitle", "Approval Workflow"),
      value: isFreePlan
        ? t("reviewAndSend.locked", "Locked")
        : approvalOn
          ? on
          : off,
      detail: isFreePlan
        ? t("reviewAndSend.upgradeToUnlock", "Upgrade to unlock")
        : approvalOn && reviewerSettings?.reviewer
          ? reviewerSettings.reviewer.email
          : t("reviewAndSend.noApproval", "Newsletters send without review"),
    },
    {
      icon: Lock,
      title: t("sendConfirmation.verificationTitle", "Identity Verification"),
      value: sendConfirmSettings?.enabled ? on : off,
      detail: sendConfirmSettings?.enabled
        ? t("reviewAndSend.verifyOnDetail", "Password or 2FA before sending")
        : t("reviewAndSend.verifyOffDetail", "No extra check before sending"),
    },
    {
      icon: Users,
      title: t("reviewAndSend.eligible", "Eligible reviewers"),
      value: availableReviewers.length.toLocaleString(),
      detail: t(
        "reviewAndSend.eligibleDetail",
        "Owners, Administrators and Managers",
      ),
    },
    {
      icon: Sparkles,
      title: t("reviewAndSend.plan", "Your plan"),
      value: planName || "—",
      detail: isFreePlan
        ? t("reviewAndSend.planFree", "Verification only")
        : t("reviewAndSend.planPaid", "Approval and verification"),
    },
  ];

  return (
    <div className="mp-tab">
      <header className="mr-head">
        <div>
          <h2 className="mp-title">
            {t("reviewAndSend.title", "Review & Send")}
          </h2>
          <p className="mp-sub">
            {t(
              "reviewAndSend.description",
              "Configure reviewer approval workflow and identity verification for sending newsletters.",
            )}
          </p>
        </div>
        <div className="mr-actions">
          {hasChanges && (
            <span className="mr-unsaved" role="status">
              {t("reviewAndSend.unsaved", "Unsaved changes")}
            </span>
          )}
          <button
            type="button"
            className="nl-btn"
            onClick={handleReset}
            disabled={!hasChanges || isSaving}
          >
            <RotateCcw size={16} />
            {t("newsletterReviewer.discard", "Discard")}
          </button>
          <button
            type="button"
            className="nl-btn nl-primary"
            onClick={handleSave}
            disabled={!canEdit || !hasChanges || isSaving}
          >
            {isSaving ? (
              <Loader2 size={16} className="animate-spin" />
            ) : (
              <Save size={16} />
            )}
            {isSaving
              ? t("newsletterReviewer.saving", "Saving...")
              : t("newsletterReviewer.saveChanges", "Save Changes")}
          </button>
        </div>
      </header>

      <PanelSummary items={summary} />

      <div className="mp-layout">
        <div className="mp-stack">
          <section className="mp-main" aria-labelledby="mr-approval">
            <div className="mr-section-title">
              <span>
                <ShieldCheck size={19} />
              </span>
              <div>
                <h3 id="mr-approval">
                  {t("newsletterReviewer.workflowTitle", "Approval Workflow")}
                </h3>
                <p>
                  {t(
                    "newsletterReviewer.workflowDesc",
                    "When enabled, newsletters must be approved by the designated reviewer before they can be sent.",
                  )}
                </p>
              </div>
            </div>

            {isFreePlan ? (
              <div className="mr-upgrade">
                <span className="mp-empty-icon">
                  <ShieldCheck size={26} />
                </span>
                <h3>
                  {t("reviewAndSend.upgradeRequired", "Upgrade Required")}
                </h3>
                <p>
                  {t("reviewAndSend.upgradeDescription", {
                    planName,
                    defaultValue:
                      "Your current plan ({{planName}}) does not include the reviewer approval workflow. Upgrade to Plus or Pro to add a quality control step before newsletters are sent.",
                  })}
                </p>
                <Link
                  href="/company?tab=subscription"
                  className="nl-btn nl-primary"
                >
                  {t("reviewAndSend.upgradePlan", "Upgrade Plan")}
                  <ArrowUpRight size={16} />
                </Link>
              </div>
            ) : (
              <>
                <label className="mr-toggle" htmlFor="reviewer-enabled">
                  <div>
                    <strong>
                      {t(
                        "newsletterReviewer.requireApproval",
                        "Require reviewer approval",
                      )}
                    </strong>
                    <small>
                      {t(
                        "newsletterReviewer.requireApprovalDesc",
                        "Newsletters will need approval before sending",
                      )}
                    </small>
                  </div>
                  <Switch
                    id="reviewer-enabled"
                    disabled={!canEdit}
                    checked={reviewerEnabled}
                    onCheckedChange={(checked) => {
                      setReviewerEnabled(checked);
                      setReviewerHasChanges(true);
                    }}
                  />
                </label>

                <div className="mr-field">
                  <label htmlFor="reviewer-select">
                    {t(
                      "newsletterReviewer.designatedReviewer",
                      "Designated Reviewer",
                    )}
                  </label>
                  <p>
                    {t(
                      "newsletterReviewer.designatedReviewerDesc",
                      "Choose an active Owner, Administrator or Manager with permission to view and send newsletters. Reviewers cannot approve their own work.",
                    )}
                  </p>
                  <Select
                    value={selectedReviewerId || "none"}
                    onValueChange={(value) => {
                      setSelectedReviewerId(value === "none" ? null : value);
                      setReviewerHasChanges(true);
                    }}
                    disabled={!canEdit || !reviewerEnabled}
                  >
                    <SelectTrigger id="reviewer-select">
                      <SelectValue
                        placeholder={t(
                          "newsletterReviewer.selectReviewer",
                          "Select a reviewer...",
                        )}
                      />
                    </SelectTrigger>
                    <SelectContent className="ct-pop">
                      <SelectItem value="none">
                        {t(
                          "newsletterReviewer.noReviewerSelected",
                          "No reviewer selected",
                        )}
                      </SelectItem>
                      {availableReviewers.map((u) => (
                        <SelectItem key={u.id} value={u.id}>
                          {displayName(u)}
                          <span className="mr-role-inline">{u.role}</span>
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>

                  {reviewerEnabled && selectedReviewer && (
                    <div className="mr-reviewer">
                      <Avatar className="mr-avatar">
                        {selectedReviewer.avatarUrl ? (
                          <AvatarImage
                            src={selectedReviewer.avatarUrl}
                            alt=""
                          />
                        ) : null}
                        <AvatarFallback className="bg-transparent font-extrabold">
                          {getUserInitials(
                            selectedReviewer.firstName,
                            selectedReviewer.lastName,
                            selectedReviewer.name,
                          )}
                        </AvatarFallback>
                      </Avatar>
                      <div>
                        <strong>{displayName(selectedReviewer)}</strong>
                        <small>{selectedReviewer.email}</small>
                      </div>
                      <span className="mr-role">{selectedReviewer.role}</span>
                    </div>
                  )}

                  {reviewerEnabled && !selectedReviewerId && (
                    <p className="mp-notice" data-tone="warn" role="alert">
                      <Info size={16} />
                      {t(
                        "newsletterReviewer.mustSelectReviewer",
                        "You must select a reviewer before saving. The reviewer will be notified when a newsletter is submitted for approval.",
                      )}
                    </p>
                  )}

                  {reviewerEnabled && availableReviewers.length === 0 && (
                    <p className="mp-notice" data-tone="warn">
                      <Users size={16} />
                      <span>
                        {t(
                          "reviewAndSend.noReviewers",
                          "No one else can review yet. Invite a teammate or give someone the Manager role.",
                        )}{" "}
                        <Link
                          href="/management?tab=users"
                          className="underline underline-offset-2 font-bold"
                        >
                          {t("management.tabs.users")}
                        </Link>
                      </span>
                    </p>
                  )}
                </div>

                {reviewerSettings && (
                  <p className="mp-sub">
                    <span
                      className="mr-status"
                      data-on={reviewerSettings.enabled || undefined}
                    >
                      {reviewerSettings.enabled
                        ? t(
                            "newsletterReviewer.currentlyEnabled",
                            "Currently enabled",
                          )
                        : t(
                            "newsletterReviewer.currentlyDisabled",
                            "Currently disabled",
                          )}
                    </span>
                    {reviewerSettings.reviewer && (
                      <>
                        {t("newsletterReviewer.reviewerLbl", "Reviewer")}:{" "}
                        <strong>{reviewerSettings.reviewer.email}</strong>
                      </>
                    )}
                  </p>
                )}
              </>
            )}
          </section>

          <section className="mp-main" aria-labelledby="mr-verify">
            <div className="mr-section-title" data-tone="blue">
              <span>
                <Lock size={19} />
              </span>
              <div>
                <h3 id="mr-verify">
                  {t(
                    "sendConfirmation.verificationTitle",
                    "Identity Verification",
                  )}
                </h3>
                <p>
                  {t(
                    "sendConfirmation.verificationDesc",
                    "When enabled, users must verify their identity with their account password or 2FA code before sending or scheduling any newsletter.",
                  )}
                </p>
              </div>
            </div>

            <label className="mr-toggle" htmlFor="send-confirm-enabled">
              <div>
                <strong>
                  {t(
                    "sendConfirmation.requireVerification",
                    "Require identity verification",
                  )}
                </strong>
                <small>
                  {t(
                    "sendConfirmation.requireVerificationDesc",
                    "Users must confirm password or 2FA before sending",
                  )}
                </small>
              </div>
              <Switch
                id="send-confirm-enabled"
                disabled={!canEdit}
                checked={sendConfirmEnabled}
                onCheckedChange={(checked) => {
                  setSendConfirmEnabled(checked);
                  setSendConfirmHasChanges(true);
                }}
              />
            </label>

            <p className="mp-notice">
              <Info size={16} />
              {t(
                "sendConfirmation.methodNote",
                "The verification method is determined automatically per user: if a user has 2FA enabled, they will be asked for their TOTP code. Otherwise, they will be asked for their account password.",
              )}
            </p>

            <p className="mp-sub">
              <span
                className="mr-status"
                data-on={sendConfirmSettings?.enabled || undefined}
              >
                {sendConfirmSettings?.enabled
                  ? t("sendConfirmation.currentlyEnabled", "Currently enabled")
                  : t(
                      "sendConfirmation.currentlyDisabled",
                      "Currently disabled",
                    )}
              </span>
            </p>
          </section>
        </div>

        <HelpAside
          id="mr-help"
          icon={Info}
          title={t("reviewAndSend.helpTitle", "How review & send works")}
        >
          <HelpSection
            title={t("newsletterReviewer.workflowTitle", "Approval Workflow")}
          >
            <ol className="mp-steps">
              <li>
                <strong>
                  {t("newsletterReviewer.step1Title", "Create Newsletter")}
                </strong>
                <p>
                  {t(
                    "newsletterReviewer.step1Desc1",
                    "Team members create and design their newsletter as usual using the editor. The newsletter stays in ",
                  )}
                  <span className="mp-chip">
                    {t("newsletterReviewer.draft", "Draft")}
                  </span>
                  {t("newsletterReviewer.step1Desc2", " status.")}
                </p>
              </li>
              <li>
                <strong>
                  {t("newsletterReviewer.step2Title", "Submit for Review")}
                </strong>
                <p>
                  {t(
                    "newsletterReviewer.step2Desc1",
                    "Instead of sending immediately, the creator submits the newsletter for review. The status changes to ",
                  )}
                  <span className="mp-chip" data-tone="pending">
                    {t("newsletterReviewer.pendingReview", "Pending Review")}
                  </span>
                  {t("newsletterReviewer.step2Desc2", ".")}
                </p>
              </li>
              <li>
                <strong>
                  {t(
                    "newsletterReviewer.step3Title",
                    "Reviewer Approves or Rejects",
                  )}
                </strong>
                <p>
                  {t(
                    "newsletterReviewer.step3Desc1",
                    "The designated reviewer reviews the content and either approves it (moving to ",
                  )}
                  <span className="mp-chip" data-tone="ready">
                    {t("newsletterReviewer.readyToSend", "Ready to Send")}
                  </span>
                  {t(
                    "newsletterReviewer.step3Desc2",
                    ") or rejects it with notes (returning to ",
                  )}
                  <span className="mp-chip">
                    {t("newsletterReviewer.draft", "Draft")}
                  </span>
                  {t("newsletterReviewer.step3Desc3", ").")}
                </p>
              </li>
              <li>
                <strong>
                  {t("newsletterReviewer.step4Title", "Send Newsletter")}
                </strong>
                <p>
                  {t(
                    "newsletterReviewer.step4Desc",
                    "Once approved, the newsletter can be sent to recipients following the normal sending process.",
                  )}
                </p>
              </li>
            </ol>
            <ul className="mp-outcomes">
              <li>
                <strong>
                  <CheckCircle2 size={15} />
                  {t("newsletterReviewer.approvedTitle", "Approved")}
                </strong>
                {t(
                  "newsletterReviewer.approvedDesc",
                  'Newsletter moves to "Ready to Send" and can be deployed to recipients.',
                )}
              </li>
              <li>
                <strong>
                  <XCircle size={15} />
                  {t("newsletterReviewer.rejectedTitle", "Rejected")}
                </strong>
                {t(
                  "newsletterReviewer.rejectedDesc",
                  'Newsletter returns to "Draft" with reviewer feedback for the creator to address.',
                )}
              </li>
            </ul>
          </HelpSection>

          <HelpSection
            title={t(
              "sendConfirmation.verificationTitle",
              "Identity Verification",
            )}
          >
            <ol className="mp-steps">
              <li>
                <strong>
                  {t("sendConfirmation.step1Title", "Click Send or Schedule")}
                </strong>
                <p>
                  {t(
                    "sendConfirmation.step1Desc",
                    "The user goes through the normal send wizard: selecting recipients, reviewing details, then clicks Send Now or Schedule.",
                  )}
                </p>
              </li>
              <li>
                <strong>
                  {t("sendConfirmation.step2Title", "Verify Identity")}
                </strong>
                <p>
                  {t(
                    "sendConfirmation.step2Desc",
                    "A confirmation dialog appears asking the user to enter their account password, or their 2FA TOTP code if they have two-factor authentication enabled.",
                  )}
                </p>
              </li>
              <li>
                <strong>
                  {t("sendConfirmation.step3Title", "Newsletter Dispatched")}
                </strong>
                <p>
                  {t(
                    "sendConfirmation.step3Desc",
                    "Once verified, the newsletter is sent or scheduled as normal. The verification token is valid for 5 minutes and single-use.",
                  )}
                </p>
              </li>
            </ol>
            <ul className="mp-outcomes">
              <li data-tone="blue">
                <strong>
                  <KeyRound size={15} />
                  {t("sendConfirmation.passwordMethod", "Password")}
                </strong>
                {t(
                  "sendConfirmation.passwordMethodDesc",
                  "Used when the user does not have 2FA enabled. Verifies the account password.",
                )}
              </li>
              <li data-tone="lilac">
                <strong>
                  <Fingerprint size={15} />
                  {t("sendConfirmation.totpMethod", "2FA (TOTP)")}
                </strong>
                {t(
                  "sendConfirmation.totpMethodDesc",
                  "Used when the user has two-factor authentication enabled. Verifies a time-based one-time password.",
                )}
              </li>
            </ul>
          </HelpSection>
        </HelpAside>
      </div>
    </div>
  );
}
