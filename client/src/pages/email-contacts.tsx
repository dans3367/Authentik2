import { useTranslation } from "react-i18next";
import { useState, useEffect, useRef, type CSSProperties, type MouseEvent } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useLocation } from "wouter";
import { apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { useLanguage } from "@/hooks/useLanguage";
import { usePermissions } from "@/hooks/usePermissions";
import { useAppSelector } from "@/store";
import { AudienceHeader, AudienceToolbar } from "@/components/Audience";
import { Checkbox } from "@/components/ui/checkbox";
import EmailActivityTimelineModal from "@/components/EmailActivityTimelineModal";
import SendEmailModal from "@/components/SendEmailModal";
import { AddContactDialog } from "@/components/AddContactDialog";
import ContactViewDrawer from "@/components/ContactViewDrawer";
import { ContactsArt, SubscribersArt, ListsArt, EngagementArt } from "./email-contacts/overview-art";
import {
  UserPlus,
  UserCheck,
  Stamp,
  Mail,
  Calendar,
  Pencil,
  Trash2,
  ShieldAlert,
  ChevronLeft,
  ChevronRight,
  Ellipsis,
  Search,
  X,
  Loader2,
} from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import "@/components/tasky-forms.css";
import "./email-contacts.css";

const statuses = ["active", "pending", "unsubscribed", "bounced", "suppressed"] as const;
type Status = (typeof statuses)[number];
interface Contact {
  id: string;
  email: string;
  firstName: string | null;
  lastName: string | null;
  status: Status;
  tags: { id: string; name: string; color: string }[];
  addedDate: string;
  emailsSent: number | null;
  emailsOpened: number | null;
}
interface ContactStats {
  totalContacts: number;
  activeContacts: number;
  totalLists: number;
  engagedContacts: number;
}

function ContactOverview({ stats }: { stats?: ContactStats }) {
  const { t, i18n } = useTranslation();
  const total = stats?.totalContacts ?? 0;
  const format = (value: number) => value.toLocaleString(i18n.language);
  const shareOf = (value?: number) => (total > 0 ? Math.round((100 * (value ?? 0)) / total) : 0);
  const inactive = total - (stats?.activeContacts ?? 0);
  const items = [
    {
      art: <ContactsArt />,
      label: t("emailContacts.stats.totalContacts"),
      value: stats?.totalContacts,
      note: t("emailContacts.stats.notActive", { count: inactive, value: format(inactive) }),
    },
    {
      art: <SubscribersArt />,
      label: t("emailContacts.stats.activeSubscribers"),
      value: stats?.activeContacts,
      share: shareOf(stats?.activeContacts),
    },
    {
      art: <ListsArt />,
      label: t("emailContacts.stats.emailLists"),
      value: stats?.totalLists,
      note: t("emailContacts.stats.acrossShops"),
    },
    {
      art: <EngagementArt />,
      label: t("emailContacts.stats.engaged"),
      value: stats?.engagedContacts,
      share: shareOf(stats?.engagedContacts),
    },
  ];
  return (
    <div className="nl-summary ct-stats">
      {items.map(({ art, label, value, share, note }) => (
        <section key={label}>
          <h3>{label}</h3>
          <strong>{value === undefined ? "—" : format(value)}</strong>
          <p>
            {stats && share !== undefined && (
              <span className="ct-ring" aria-hidden style={{ "--share": `${share}%` } as CSSProperties} />
            )}
            {stats && (note ?? `${share}% ${t("emailContacts.stats.ofTotal")}`)}
          </p>
          {art}
        </section>
      ))}
    </div>
  );
}

function AddressBook() {
  return (
    <svg
      aria-hidden
      viewBox="0 0 96 72"
      strokeWidth="2.7"
      strokeLinecap="round"
      strokeLinejoin="round"
      fill="none"
    >
      <g stroke="#17171d" transform="rotate(-12 46 36)">
        <rect x="25" y="11" width="46" height="54" rx="7" fill="#a399f8" />
        <rect x="24" y="7" width="46" height="54" rx="7" fill="#c7b2ff" />
        <path d="M70 17h4q3 0 3 3v7h-7" fill="#ff9cbc" />
        <path d="M70 27h7v7q0 3-3 3h-4" fill="#a8edbf" />
        <path d="M20 20h9m-9 14h9m-9 14h9" strokeWidth="4" />
        <path d="M35 49q0-11 14-11t14 11q-14 7-28 0Z" fill="#ff98b2" />
        <circle cx="49" cy="28" r="10" fill="#ffdf72" />
        <path d="M46 26v1m6-1v1m-5 4q2 2 4 0" strokeWidth="2" />
      </g>
      <path stroke="currentColor" d="M10 12v12m-6-6h12m60-9 3-6m3 13 7-3M7 51l6-3" />
      <path stroke="#17171d" d="m82 41 3 7 7 3-7 3-3 7-3-7-7-3 7-3z" fill="#ffda62" />
    </svg>
  );
}

function ContactMenu({
  contact,
  name,
  onView,
  canEdit,
}: {
  contact: Contact;
  name: string;
  onView: () => void;
  canEdit: boolean;
}) {
  const { t } = useTranslation();
  const [, navigate] = useLocation();
  const queryClient = useQueryClient();
  const viewAfterClose = useRef(false);
  const disabledReason =
    contact.status === "unsubscribed"
      ? t("contactDrawer.alerts.cannotSendUnsubscribed")
      : contact.status === "bounced"
        ? t("contactDrawer.alerts.cannotSendBounced")
        : contact.status === "suppressed"
          ? t("contactDrawer.alerts.suppressedDesc")
          : undefined;
  const details = {
    contactId: contact.id,
    contactEmail: contact.email,
    contactName: name || undefined,
  };
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        className="ct-more"
        aria-label={t("emailContacts.actions.menu", {
          name: name || contact.email,
        })}
        disabled={contact.id.startsWith("temp-")}
        data-testid={`button-contact-menu-table-${contact.id}`}
      >
        <Ellipsis size={19} />
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align="end"
        className="ct-pop"
        onCloseAutoFocus={() => {
          // Let the menu release its modal lock before opening the drawer.
          if (viewAfterClose.current) {
            viewAfterClose.current = false;
            onView();
          }
        }}
      >
        <DropdownMenuItem
          onSelect={() => {
            viewAfterClose.current = true;
          }}
        >
          <UserCheck />
          {t("emailContacts.actions.viewContact")}
        </DropdownMenuItem>
        {canEdit && (
          <DropdownMenuItem onSelect={() => navigate(`/contacts/edit/${contact.id}`)}>
            <Pencil />
            {t("emailContacts.actions.editContact")}
          </DropdownMenuItem>
        )}
        <SendEmailModal
          {...details}
          disabled={!!disabledReason}
          disabledReason={disabledReason}
          onEmailSent={() => {
            queryClient.invalidateQueries({
              queryKey: ["/api/email-contacts"],
            });
            queryClient.invalidateQueries({
              queryKey: ["/api/email-contacts-stats"],
            });
          }}
          trigger={
            <DropdownMenuItem disabled={!!disabledReason} onSelect={(e) => e.preventDefault()}>
              <Mail />
              {t("emailContacts.actions.sendEmail")}
            </DropdownMenuItem>
          }
        />
        <EmailActivityTimelineModal
          {...details}
          trigger={
            <DropdownMenuItem onSelect={(e) => e.preventDefault()}>
              <Calendar />
              {t("emailContacts.actions.viewActivityTimeline")}
            </DropdownMenuItem>
          }
        />
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
export default function EmailContacts() {
  const [selectedContacts, setSelectedContacts] = useState<string[]>([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [loyaltyOnly, setLoyaltyOnly] = useState(false);
  const [addContactOpen, setAddContactOpen] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [selectedContactId, setSelectedContactId] = useState<string | null>(null);
  const [currentPage, setCurrentPage] = useState(1);
  const pageSize = 10;

  const { toast } = useToast();
  const { t, currentLanguage } = useLanguage();
  const { hasPermission, isLoading: permissionsLoading } = usePermissions();
  const canEditContacts = !permissionsLoading && hasPermission("contacts.edit");
  const queryClient = useQueryClient();
  const selectedShopId = useAppSelector((state) => state.shop.selectedShopId);

  useEffect(() => {
    const urlParams = new URLSearchParams(window.location.search);
    if (urlParams.get("action") === "add") {
      setAddContactOpen(true);
      const newUrl = window.location.pathname;
      window.history.replaceState({}, "", newUrl);
    }
  }, []);

  const [search, setSearch] = useState("");
  useEffect(() => {
    if (searchQuery.trim() === search) return;
    const timer = setTimeout(() => {
      setSearch(searchQuery.trim());
      setCurrentPage(1);
    }, 300);
    return () => clearTimeout(timer);
  }, [searchQuery, search]);
  useEffect(() => {
    setCurrentPage(1);
    setSelectedContacts([]);
    setSelectedContactId(null);
  }, [selectedShopId]);

  // Shop totals are independent of directory search and pagination.
  const { data: statsData } = useQuery<{ stats: ContactStats }>({
    queryKey: ["/api/email-contacts-stats", selectedShopId],
    queryFn: async () => {
      const response = await apiRequest("GET", "/api/email-contacts?statsOnly=true");
      return response.json();
    },
    staleTime: 15_000,
    refetchOnMount: "always",
    gcTime: 60 * 60 * 1000,
    refetchOnWindowFocus: false,
    refetchInterval: 10 * 60 * 1000,
    refetchIntervalInBackground: true,
  });

  const {
    data: contactsData,
    isLoading: contactsLoading,
    error: contactsError,
    isFetching,
    isPlaceholderData,
    refetch,
  } = useQuery<{
    contacts: Contact[];
    pagination: { total: number | string; pages: number };
  }>({
    queryKey: [
      "/api/email-contacts",
      "directory",
      selectedShopId,
      { search, statusFilter, loyaltyOnly, currentPage, pageSize },
    ],
    queryFn: async () => {
      const params = new URLSearchParams({
        page: String(currentPage),
        limit: String(pageSize),
      });
      if (search) params.set("search", search);
      if (loyaltyOnly) params.set("loyalty", "true");
      if (statusFilter !== "all") params.set("status", statusFilter);
      const response = await apiRequest("GET", `/api/email-contacts?${params}`);
      return response.json();
    },
    staleTime: 15_000,
    refetchOnMount: "always",
    refetchOnWindowFocus: true,
    // Keep the rows up while searching, filtering or paging, but never another shop's.
    placeholderData: (previous, query) =>
      query?.queryKey[2] === selectedShopId ? previous : undefined,
  });
  const contacts = contactsData?.contacts ?? [];
  const total = Number(contactsData?.pagination.total ?? 0);
  const totalPages = contactsData?.pagination.pages || 1;
  useEffect(() => {
    if (contactsData && currentPage > totalPages) setCurrentPage(totalPages);
  }, [contactsData, totalPages, currentPage]);
  const pageIds = contacts.filter((c) => !c.id.startsWith("temp-")).map((c) => c.id);
  const selectedOnPage = pageIds.filter((id) => selectedContacts.includes(id)).length;
  const pageSelected = selectedOnPage > 0 && selectedOnPage === pageIds.length;
  const toggleSelectAll = () =>
    setSelectedContacts((prev) =>
      pageSelected
        ? prev.filter((id) => !pageIds.includes(id))
        : Array.from(new Set([...prev, ...pageIds])),
    );
  const statusLabel = (status: Status) =>
    status === "suppressed"
      ? t("contactDrawer.status.suppressed")
      : t("emailContacts.statusBadges." + status, { defaultValue: status });
  const toggleSelectContact = (contactId: string) => {
    setSelectedContacts((prev) =>
      prev.includes(contactId) ? prev.filter((id) => id !== contactId) : [...prev, contactId],
    );
  };

  const formatDate = (date: Date | string | null) => {
    if (!date) return "";
    const dateObj = typeof date === "string" ? new Date(date) : date;
    return dateObj.toLocaleDateString(currentLanguage, {
      month: "short",
      day: "numeric",
      year: "numeric",
    });
  };

  const formatRelativeFromNow = (date: Date | string | null) => {
    if (!date) return "";
    const dateObj = typeof date === "string" ? new Date(date) : date;
    const ms = Date.now() - dateObj.getTime();
    const days = Math.floor(ms / 86_400_000);
    if (days < 1) return t("emailContacts.relative.today");
    if (days === 1) return t("emailContacts.relative.dayAgo");
    if (days < 30) return t("emailContacts.relative.daysAgo", { count: days });
    const months = Math.floor(days / 30);
    if (months === 1) return t("emailContacts.relative.monthAgo");
    if (days < 365) return t("emailContacts.relative.monthsAgo", { count: months });
    const years = Math.floor(days / 365);
    if (years === 1) return t("emailContacts.relative.yearAgo");
    return t("emailContacts.relative.yearsAgo", { count: years });
  };

  // Bulk delete contacts mutation
  const bulkDeleteMutation = useMutation({
    mutationFn: async (contactIds: string[]) => {
      const response = await apiRequest("DELETE", "/api/email-contacts", {
        contactIds,
      });
      return response.json();
    },
    onSuccess: (data, contactIds) => {
      queryClient.invalidateQueries({ queryKey: ["/api/email-contacts"] });
      queryClient.invalidateQueries({
        queryKey: ["/api/email-contacts-stats"],
      });
      setSelectedContacts([]);
      toast({
        title: t("emailContacts.toasts.success"),
        description: t("emailContacts.toasts.deleteSuccess", {
          count: contactIds.length,
        }),
      });
    },
    onError: (error: any) => {
      const is403 = error instanceof Error && error.message?.startsWith("403:");
      toast({
        title: is403
          ? t("common.permissionDenied", "Permission Denied")
          : t("emailContacts.toasts.error"),
        description: is403
          ? t(
              "common.permissionDeniedDescription",
              "You do not have permission to perform this action. Contact your administrator to request access.",
            )
          : error.message || t("emailContacts.toasts.deleteError"),
        variant: "destructive",
      });
    },
  });

  // The name is the row's real button; clicking elsewhere in the row is a shortcut to it.
  const openFromRow = (event: MouseEvent<HTMLTableRowElement>, contactId: string) => {
    const target = event.target as HTMLElement;
    // Clicks in the row's menu and dialogs also bubble here, through their portals.
    if (!event.currentTarget.contains(target) || target.closest("button")) return;
    if (window.getSelection()?.toString()) return;
    setSelectedContactId(contactId);
  };

  const denied = contactsError instanceof Error && contactsError.message.startsWith("403:");
  const busy = isFetching || searchQuery.trim() !== search;
  const filtered = loyaltyOnly || !!search || !!searchQuery.trim() || statusFilter !== "all";
  const noContactsYet =
    !!contactsData && !contactsError && !isPlaceholderData && !filtered && !contacts.length;
  const pageNumbers = Array.from(
    new Set(
      [1, currentPage - 1, currentPage, currentPage + 1, totalPages].filter(
        (page) => page > 0 && page <= totalPages,
      ),
    ),
  );
  return (
    <div className="nl-width nl-page ct-page">
      <AudienceHeader title={t("emailContacts.title")} illustration={<AddressBook />}>
        {!denied && (
          <button onClick={() => setAddContactOpen(true)} className="nl-btn nl-primary">
            <UserPlus size={18} />
            {t("emailContacts.addContact")}
          </button>
        )}
      </AudienceHeader>
      {/* Add Contact Dialog */}
      <AddContactDialog open={addContactOpen} onOpenChange={setAddContactOpen} />
      {!denied && (
        <>
          <ContactOverview stats={statsData?.stats} />
          {!noContactsYet && (
            <>
              <AudienceToolbar
                title={t("emailContacts.list.title")}
                count={contactsData ? total : undefined}
                search={searchQuery}
                onSearch={setSearchQuery}
                busy={busy}
                placeholder={t("emailContacts.filters.searchPlaceholder")}
                extra={
                  <button
                    type="button"
                    className="ct-filter ct-loyalty"
                    aria-pressed={loyaltyOnly}
                    onClick={() => {
                      setLoyaltyOnly(!loyaltyOnly);
                      setCurrentPage(1);
                      setSelectedContacts([]);
                    }}
                  >
                    <Stamp size={17} aria-hidden="true" />
                    {t("emailContacts.filters.loyalty")}
                  </button>
                }
              />
              <div className="ct-tabs" role="group" aria-label={t("emailContacts.filters.filterByStatus")}>
                {(["all", ...statuses] as const).map((status) => (
                  <button
                    key={status}
                    data-status={status}
                    aria-pressed={statusFilter === status}
                    onClick={() => {
                      setStatusFilter(status);
                      setCurrentPage(1);
                    }}
                  >
                    {status === "all" ? t("emailContacts.filters.allStatus") : statusLabel(status)}
                  </button>
                ))}
              </div>
            </>
          )}
        </>
      )}
      <div className="ct-directory" aria-busy={busy} data-stale={isPlaceholderData}>
        {contactsError ? (
          <div className="ct-empty" role="alert">
            {denied && <ShieldAlert size={32} />}
            <h2>{t(denied ? "common.permissionDenied" : "emailContacts.errorLoading")}</h2>
            <p>
              {t(denied ? "common.permissionDeniedDescription" : "emailContacts.errorLoadingDescription")}
            </p>
            {!denied && (
              <button className="nl-btn" onClick={() => refetch()}>
                {t("emailContacts.retry")}
              </button>
            )}
          </div>
        ) : contactsLoading ? (
          <div className="ct-skeleton" role="status" aria-label={t("emailContacts.loading")}>
            {Array.from({ length: 6 }, (_, index) => (
              <div key={index}>
                <i />
                <i />
                <i />
                <i />
              </div>
            ))}
          </div>
        ) : noContactsYet ? (
          <div className="ct-empty ct-first">
            <AddressBook />
            <h2>{t("emailContacts.empty.firstTitle")}</h2>
            <p>{t("emailContacts.empty.firstHint")}</p>
            <button onClick={() => setAddContactOpen(true)} className="nl-btn nl-primary">
              <UserPlus size={18} />
              {t("emailContacts.addContact")}
            </button>
          </div>
        ) : !contacts.length ? (
          <div className="ct-empty" role="status">
            <Search size={30} />
            <h2>
              {search
                ? t("emailContacts.empty.noContactsMatching", { query: search })
                : t("emailContacts.empty.noContacts")}
            </h2>
            {filtered && (
              <button
                className="nl-btn"
                onClick={() => {
                  setStatusFilter("all");
                  setLoyaltyOnly(false);
                  setSelectedContacts([]);
                  setSearchQuery("");
                  setCurrentPage(1);
                }}
              >
                {t("emailContacts.filters.reset")}
              </button>
            )}
          </div>
        ) : (
          <table aria-label={t("emailContacts.list.title")}>
            <thead>
              <tr>
                <th>
                  <Checkbox
                    id="ct-all"
                    checked={pageSelected || (selectedOnPage ? "indeterminate" : false)}
                    onCheckedChange={toggleSelectAll}
                    disabled={!pageIds.length}
                    aria-label={t("emailContacts.selectAll.selectPage")}
                    data-testid="checkbox-select-all-table"
                  />
                  <label htmlFor="ct-all">{t("emailContacts.selectAll.selectPage")}</label>
                </th>
                {["contact", "status", "tags", "engagement", "added"].map((key) => (
                  <th scope="col" key={key}>
                    {t("emailContacts.table." + key)}
                  </th>
                ))}
                <th />
              </tr>
            </thead>
            <tbody>
              {contacts.map((contact) => {
                const name = [contact.firstName, contact.lastName].filter(Boolean).join(" ").trim();
                const displayName = name || contact.email.split("@")[0];
                const initials = (
                  (contact.firstName?.[0] || "") + (contact.lastName?.[0] || "") ||
                  contact.email.slice(0, 1)
                ).toUpperCase();
                const temporary = contact.id.startsWith("temp-");
                const onView = () => setSelectedContactId(contact.id);
                const selected = selectedContacts.includes(contact.id);
                return (
                  <tr
                    key={contact.id}
                    data-selected={selected}
                    onClick={temporary ? undefined : (event) => openFromRow(event, contact.id)}
                    data-testid={`card-contact-${contact.id}`}
                  >
                    <td>
                      <Checkbox
                        checked={selected}
                        onCheckedChange={() => toggleSelectContact(contact.id)}
                        disabled={temporary}
                        aria-label={displayName}
                        data-testid={`checkbox-contact-table-${contact.id}`}
                      />
                    </td>
                    <td>
                      <button
                        className="ct-person"
                        disabled={temporary}
                        onClick={onView}
                        title={contact.email}
                      >
                        <span className="ct-avatar" aria-hidden>
                          {initials}
                        </span>
                        <span>
                          <strong data-testid={`text-contact-name-table-${contact.id}`}>
                            {displayName}
                            {temporary && " · " + t("emailContacts.newBadge")}
                          </strong>
                          <small data-testid={`text-contact-email-table-${contact.id}`}>
                            {contact.email}
                          </small>
                        </span>
                      </button>
                    </td>
                    <td>
                      <span className="ct-status" data-status={contact.status}>
                        {statusLabel(contact.status)}
                      </span>
                    </td>
                    <td className="ct-tags">
                      {contact.tags.length ? (
                        <div>
                          {contact.tags.slice(0, 2).map((tag) => (
                            <span
                              key={tag.id}
                              title={tag.name}
                              style={{ "--ct-tag": tag.color } as CSSProperties}
                            >
                              {tag.name}
                            </span>
                          ))}
                          {contact.tags.length > 2 && (
                            <span
                              title={contact.tags
                                .slice(2)
                                .map((tag) => tag.name)
                                .join(", ")}
                            >
                              +{contact.tags.length - 2}
                            </span>
                          )}
                        </div>
                      ) : (
                        <span>—</span>
                      )}
                    </td>
                    <td className="ct-metric" data-quiet={!contact.emailsOpened}>
                      {contact.emailsSent || contact.emailsOpened ? (
                        <>
                          <strong>
                            {t("emailContacts.table.events", {
                              count: contact.emailsOpened ?? 0,
                            })}
                          </strong>
                          <small>
                            {t("emailContacts.table.sent", {
                              count: contact.emailsSent ?? 0,
                            })}
                          </small>
                        </>
                      ) : (
                        <strong>{t("emailContacts.table.notEmailed")}</strong>
                      )}
                    </td>
                    <td className="ct-date">
                      <time
                        aria-label={t("emailContacts.table.added") + " " + formatDate(contact.addedDate)}
                        dateTime={contact.addedDate}
                      >
                        {formatDate(contact.addedDate)}
                      </time>
                      <small>{formatRelativeFromNow(contact.addedDate)}</small>
                    </td>
                    <td>
                      <ContactMenu
                        contact={contact}
                        name={name}
                        onView={onView}
                        canEdit={canEditContacts}
                      />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>
      {!denied && selectedContacts.length > 0 && (
        <div className="ct-bulk" role="group" aria-label={t("emailContacts.bulkActions.label")}>
          <button
            onClick={() => setSelectedContacts([])}
            aria-label={t("emailContacts.bulkActions.clear")}
          >
            <X size={17} />
          </button>
          <span aria-live="polite">
            {selectedContacts.length} {t("emailContacts.bulkActions.selected")}
          </span>
          <button onClick={() => setConfirmDelete(true)} disabled={bulkDeleteMutation.isPending}>
            {bulkDeleteMutation.isPending ? (
              <Loader2 size={16} className="animate-spin" />
            ) : (
              <Trash2 size={16} />
            )}
            {t(
              bulkDeleteMutation.isPending
                ? "emailContacts.bulkActions.deleting"
                : "emailContacts.bulkActions.delete",
            )}
          </button>
        </div>
      )}
      <AlertDialog open={confirmDelete} onOpenChange={setConfirmDelete}>
        <AlertDialogContent className="tasky-dialog">
          <AlertDialogHeader>
            <AlertDialogTitle>
              {t("emailContacts.bulkActions.confirmTitle", { count: selectedContacts.length })}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {t("emailContacts.bulkActions.confirmDescription")}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t("common.cancel")}</AlertDialogCancel>
            <AlertDialogAction
              className="bg-red-600 hover:bg-red-700 text-white"
              onClick={() => bulkDeleteMutation.mutate(selectedContacts)}
            >
              {t("emailContacts.bulkActions.delete")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
      {totalPages > 1 && (
        <div className="ct-pagination">
          <p>
            {t("emailContacts.pagination.showing", {
              from: (currentPage - 1) * pageSize + 1,
              to: Math.min(currentPage * pageSize, total),
              total: total.toLocaleString(currentLanguage),
            })}
          </p>
          <nav aria-label={t("emailContacts.list.title")}>
            <button
              disabled={currentPage <= 1}
              onClick={() => setCurrentPage((p) => p - 1)}
              aria-label={t("common.previous")}
            >
              <ChevronLeft size={17} />
            </button>
            {pageNumbers.map((page, index) => (
              <span key={page}>
                {page - pageNumbers[index - 1] > 1 && <span>…</span>}
                <button
                  aria-current={currentPage === page ? "page" : undefined}
                  onClick={() => setCurrentPage(page)}
                >
                  {page}
                </button>
              </span>
            ))}
            <button
              disabled={currentPage >= totalPages}
              onClick={() => setCurrentPage((p) => p + 1)}
              aria-label={t("common.next")}
            >
              <ChevronRight size={17} />
            </button>
          </nav>
        </div>
      )}
      {/* Contact View Drawer */}
      <ContactViewDrawer
        contactId={selectedContactId}
        open={!!selectedContactId}
        onOpenChange={(open) => !open && setSelectedContactId(null)}
      />
    </div>
  );
}
