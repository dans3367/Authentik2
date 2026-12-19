import { type ReactNode, useEffect, useState } from "react";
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
  ChevronRight,
  X,
  Menu,
  Search,
  UserPlus,
  type LucideIcon,
} from "lucide-react";
import * as Dialog from "@radix-ui/react-dialog";
import { useSidebar } from "@/components/ui/sidebar";
import { prefetchOn } from "@/lib/routePrefetch";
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
  management: "/management",
  shops: "/shops",
  shopTags: "/shops/tags",
  appointments: "/appointments",
  profile: "/profile",
  analytics: "/analytics",
};
export type TaskySection = keyof typeof sectionLinks;

function MobileNavigation({
  direct, groups, compose, activeHref, onAddContact,
}: {
  direct: NavItem[];
  groups: { title: string; items: NavItem[] }[];
  compose: NavItem;
  activeHref?: string;
  onAddContact: () => void;
}) {
  const { t } = useTranslation();
  const { openMobile, setOpenMobile } = useSidebar();
  const [location] = useLocation();
  const title = t("newsletter.ui.menu");

  // Release the modal when navigation or a wider layout replaces its trigger.
  useEffect(() => {
    const desktop = window.matchMedia("(min-width: 1101px)");
    const close = () => setOpenMobile(false);
    desktop.addEventListener("change", close);
    return () => {
      desktop.removeEventListener("change", close);
      close();
    };
  }, [location, setOpenMobile]);

  const link = (item: NavItem, primary = false) => (
    <Dialog.Close key={item.href} asChild>
      <Link href={item.href} aria-current={item.href === activeHref ? "page" : undefined} {...prefetchOn(item.href)}>
        <span><item.icon size={19} /></span>
        {item.name}
        {primary && <ChevronRight size={17} />}
      </Link>
    </Dialog.Close>
  );

  return (
    <Dialog.Root open={openMobile} onOpenChange={setOpenMobile}>
      <Dialog.Trigger className="nl-mobile" aria-label={title}>
        <Menu size={22} />
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className="nl-menu-backdrop" />
        <Dialog.Content className="nl-drawer" aria-describedby={undefined}>
          <div className="nl-drawer-head">
            <Dialog.Title className="nl-brand">
              <span style={{ maskImage: `url(${logo})` }} />
              Authentik<span className="sr-only"> {title}</span>
            </Dialog.Title>
            <Dialog.Close aria-label={t("common.close")}><X size={21} /></Dialog.Close>
          </div>
          <nav aria-label={title}>
            <div className="nl-drawer-main">
              {direct.map((item) => link(item, true))}
            </div>
            {groups.map(({ title, items }) => (
              <section key={title}>
                <h3>{title}</h3>
                <div>{items.map((item) => link(item))}</div>
              </section>
            ))}
          </nav>
          <div className="nl-drawer-actions">
            <Dialog.Close onClick={onAddContact} data-testid="button-add-contact">
              <UserPlus size={18} /> {t("emailContacts.addContact")}
            </Dialog.Close>
            <Dialog.Close asChild>
              <Link href={compose.href} aria-current={compose.href === activeHref ? "page" : undefined}>
                <Mail size={18} /> {compose.name}
              </Link>
            </Dialog.Close>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

export function NewsletterHeader({
  section,
  onAddContact,
  themeToggle,
}: {
  section?: TaskySection;
  onAddContact: () => void;
  themeToggle: ReactNode;
}) {
  const { t } = useTranslation();
  const [detail, params] = useRoute("/newsletters/:id");
  const dashboard = section === "dashboard";
  const [location] = useLocation();
  const compose = { name: t("emailCompose.title"), href: "/email-compose", icon: Mail };
  const navigation: NavItem[] = useAppNavigation();
  const all = [
    // Forms and its categories share one destination in the flat menu.
    ...navigation.flatMap((item) => [
      item,
      ...(item.children ?? []).filter((child) => child.href !== item.href),
    ]),
    compose,
  ];
  const activeHref = section ? sectionLinks[section] : all
    .filter(({ href }) => location === href || location.startsWith(href + "/"))
    .sort((a, b) => b.href.length - a.href.length)[0]?.href;
  const links = (...routes: string[]) => all.filter((item) => routes.includes(item.href));
  const audience = links("/contacts", "/segmentation");
  const campaigns = links("/newsletter", "/promotions", "/advertise", "/cards", "/email-compose");
  const direct = links("/dashboard", "/appointments", "/analytics");
  const more = all.filter((item) => ![...direct, ...campaigns, ...audience].includes(item));
  const menu = (title: string, items: NavItem[]) => (
    <DropdownMenu modal={false}>
      <DropdownMenuTrigger
        className={items.some((item) => item.href === activeHref) ? "is-current" : ""}
        aria-label={title}
      >
        {items === audience ? <Users size={17} /> : items === campaigns ? <Megaphone size={17} /> : <Ellipsis size={17} />}
        {title} {items !== more && <ChevronDown size={14} />}
      </DropdownMenuTrigger>
      <DropdownMenuContent
        className="nl-nav-menu rounded-2xl p-1.5 w-56 overscroll-contain shadow-lg"
        align={items === more ? "end" : "center"}
        sideOffset={14}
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
        {items === audience && (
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
          <Link
            href="/appointments"
            className={section === "appointments" ? "is-current" : undefined}
            aria-current={section === "appointments" ? "page" : undefined}
          >
            <CalendarDays size={17} />
            {t("navigation.reminders")}
          </Link>
          <Link
            href="/analytics"
            className={section === "analytics" ? "is-current" : undefined}
            aria-current={section === "analytics" ? "page" : undefined}
          >
            <ChartNoAxesColumn size={17} />
            {t("navigation.analytics")}
          </Link>
          {menu(t("newsletter.ui.more"), more)}
        </nav>
        <div className="nl-tools">
          {detail && <DetailTools id={params.id} links={all} />}
          {themeToggle}
          <AccountMenu compact />
          <MobileNavigation
            direct={direct}
            groups={[
              { title: t("newsletter.ui.audience"), items: audience },
              { title: t("newsletter.ui.campaigns"), items: campaigns.filter((item) => item !== compose) },
              { title: t("newsletter.ui.more"), items: more },
            ]}
            compose={compose}
            activeHref={activeHref}
            onAddContact={onAddContact}
          />
        </div>
      </header>
    </>
  );
}
