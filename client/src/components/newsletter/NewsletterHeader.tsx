import { type ReactNode, useState } from "react";
import { Link, useLocation, useRoute } from "wouter";
import {
  CalendarDays,
  ChartNoAxesColumn,
  LayoutDashboard,
  Mail,
  Megaphone,
  Users,
  Ellipsis,
  Bell,
  ChevronDown,
  Menu,
  Search,
  UserPlus,
  type LucideIcon,
} from "lucide-react";
import { useTranslation } from "react-i18next";
import { AccountMenu, useAppNavigation } from "@/components/AppSidebar";
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
} from "@/components/ui/dropdown-menu";
import { Command, CommandEmpty, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { useNewsletterEvents } from "@/hooks/useNewsletterTracking";
import { useQuery } from "@tanstack/react-query";
import logo from "@assets/logo.png";
import "./newsletter.css";

type NavItem = { name: string; href: string; icon: LucideIcon; children?: NavItem[] };

function RecentActivity({ id }: { id: string }) {
  const { t, i18n } = useTranslation();
  const events = useNewsletterEvents(id, { limit: 5 });
  return (
    <>
      <h3 className="font-semibold">{t("newsletter.view.liveTracking.recentEvents")}</h3>
      <ul className="mt-2 divide-y">
        {events?.map((event) => (
          <li key={event._id} className="flex items-center justify-between gap-3 py-2">
            {t("newsletter.view.liveTracking." + event.eventType, event.eventType)}
            <span className="text-xs text-muted-foreground">
              {new Date(event.occurredAt).toLocaleString(i18n.language, {
                dateStyle: "medium",
                timeStyle: "short",
              })}
            </span>
          </li>
        ))}
      </ul>
      {!events?.length &&
        t(events ? "newsletter.view.liveTracking.noEvents" : "newsletter.view.liveTracking.loadingEvents")}
    </>
  );
}

function DetailTools({ id, links }: { id: string; links: NavItem[] }) {
  const { t } = useTranslation();
  const [, navigate] = useLocation();
  const [open, setOpen] = useState(false);
  // Only offer campaign events after the detail request has succeeded.
  const { isSuccess } = useQuery({ queryKey: ["/api/newsletters", id], enabled: false });
  return (
    <>
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger className="nd-tool" aria-label={t("newsletter.detail.search")}>
          <Search size={20} />
        </PopoverTrigger>
        <PopoverContent align="end" className="rounded-2xl p-1">
          <Command>
            <CommandInput placeholder={t("newsletter.detail.search")} />
            <CommandList>
              <CommandEmpty>{t("newsletter.detail.noResults")}</CommandEmpty>
              {links.map((item) => (
                <CommandItem
                  key={item.href}
                  value={item.name}
                  onSelect={() => {
                    setOpen(false);
                    navigate(item.href);
                  }}
                >
                  {item.name}
                </CommandItem>
              ))}
            </CommandList>
          </Command>
        </PopoverContent>
      </Popover>
      {isSuccess && (
        <Popover>
          <PopoverTrigger className="nd-tool" aria-label={t("newsletter.view.liveTracking.recentEvents")}>
            <Bell size={20} />
          </PopoverTrigger>
          <PopoverContent align="end" className="rounded-2xl w-80">
            <RecentActivity id={id} />
          </PopoverContent>
        </Popover>
      )}
    </>
  );
}

const sectionLinks = {
  dashboard: "/dashboard",
  newsletter: "/newsletter",
  compose: "/email-compose",
  cards: "/cards",
  contacts: "/contacts",
  segmentation: "/segmentation",
  forms: "/forms",
};
export type TaskySection = keyof typeof sectionLinks;

export function NewsletterHeader({
  section,
  onAddContact,
  themeToggle,
}: {
  section: TaskySection;
  onAddContact: () => void;
  themeToggle: ReactNode;
}) {
  const { t } = useTranslation();
  const [detail, params] = useRoute("/newsletters/:id");
  const dashboard = section === "dashboard";
  const activeHref = sectionLinks[section];
  const navigation: NavItem[] = useAppNavigation();
  const all = [
    // Forms and its categories share one destination in the flat menu.
    ...navigation.flatMap((item) => [
      item,
      ...(item.children ?? []).filter((child) => child.href !== item.href),
    ]),
    { name: t("emailCompose.title"), href: "/email-compose", icon: Mail },
  ];
  const links = (...routes: string[]) => all.filter((item) => routes.includes(item.href));
  const audience = links("/contacts", "/segmentation");
  const campaigns = links("/newsletter", "/promotions", "/advertise", "/cards", "/email-compose");
  const direct = links("/dashboard", "/appointments", "/analytics");
  const more = all.filter((item) => ![...direct, ...campaigns, ...audience].includes(item));
  const menu = (title: string, items: NavItem[], mobile = false) => (
    <DropdownMenu modal={false}>
      <DropdownMenuTrigger
        className={mobile ? "nl-mobile" : items.some((item) => item.href === activeHref) ? "is-current" : ""}
        aria-label={title}
      >
        {mobile ? (
          <Menu size={22} />
        ) : (
          <>
            {items === audience ? (
              <Users size={17} />
            ) : items === campaigns ? (
              <Megaphone size={17} />
            ) : (
              <Ellipsis size={17} />
            )}
            {title} {items !== more && <ChevronDown size={14} />}
          </>
        )}
      </DropdownMenuTrigger>
      <DropdownMenuContent
        className="nl-nav-menu rounded-2xl p-1.5 w-56 overscroll-contain shadow-lg"
        align={mobile || items === more ? "end" : "center"}
        sideOffset={mobile ? 8 : 14}
        collisionPadding={12}
      >
        {items.map((item) => (
          <DropdownMenuItem key={item.href} asChild>
            <Link href={item.href} aria-current={item.href === activeHref ? "page" : undefined}>
              <item.icon />
              {item.name}
            </Link>
          </DropdownMenuItem>
        ))}
        {(mobile || items === audience) && (
          <>
            <DropdownMenuSeparator className="mx-1 bg-border" />
            <DropdownMenuItem onSelect={onAddContact} data-testid="button-add-contact">
              <UserPlus />
              {t("emailContacts.addContact")}
            </DropdownMenuItem>
          </>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
  return (
    <>
      <header className="nl-header nl-width">
        <Link className="nl-brand" href="/">
          <span style={{ maskImage: `url(${logo})` }} />
          Authentik
        </Link>
        <nav>
          <Link href="/" className={dashboard ? "is-current" : undefined} aria-current={dashboard ? "page" : undefined}>
            <LayoutDashboard size={17} />
            {t("navigation.dashboard")}
          </Link>
          {menu(t("newsletter.ui.audience"), audience)}
          {menu(t("newsletter.ui.campaigns"), campaigns)}
          <Link href="/appointments">
            <CalendarDays size={17} />
            {t("navigation.reminders")}
          </Link>
          <Link href="/analytics">
            <ChartNoAxesColumn size={17} />
            {t("navigation.analytics")}
          </Link>
          {menu(t("newsletter.ui.more"), more)}
        </nav>
        <div className="nl-tools">
          {detail && <DetailTools id={params.id} links={all} />}
          {themeToggle}
          <AccountMenu compact />
          {menu(t("newsletter.ui.menu"), all, true)}
        </div>
      </header>
    </>
  );
}
