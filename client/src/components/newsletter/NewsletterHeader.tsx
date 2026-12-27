import { type ReactNode, useEffect, useState } from "react";
import { Link, useLocation, useRoute } from "wouter";
import { Bell, ChevronDown, ChevronRight, Menu, Search, X } from "lucide-react";
import * as Dialog from "@radix-ui/react-dialog";
import { useManagementAccess } from "@/hooks/useManagementAccess";
import { useSidebar } from "@/components/ui/sidebar";
import { prefetchOn } from "@/lib/routePrefetch";
import { useTranslation } from "react-i18next";
import { AccountMenu } from "@/components/AppSidebar";
import { ZippLogo, ZippRoundedLogo, ZippWideLogo } from "@/components/ZippLogo";
import {
  NavigationDropdown,
  navigationLinks,
  useAppNavigation,
  type NavItem,
  type NavLink,
} from "@/components/AppNavigation";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { Command, CommandEmpty, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { useNewsletterEvents } from "@/hooks/useNewsletterTracking";
import { useQuery } from "@tanstack/react-query";
import logo from "@assets/logo.png";
import "./newsletter.css";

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

function DetailTools({ id, links }: { id: string; links: NavLink[] }) {
  const { t } = useTranslation();
  const [, navigate] = useLocation();
  const [open, setOpen] = useState(false);
  const { canViewShops, canViewUsers } = useManagementAccess();
  const destinations: Pick<NavLink, "name" | "href">[] = [...links];
  if (canViewShops) {
    destinations.push(
      { name: t("navigation.shops"), href: "/shops" },
      { name: t("management.tabs.tags"), href: "/shops/tags" },
    );
  }
  if (canViewUsers) destinations.push({ name: t("navigation.users"), href: "/users" });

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
              {destinations.map((item) => (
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

function DrawerItems({ items }: { items: NavItem[] }) {
  return items.map((item) => {
    const label = (
      <>
        <span>
          <item.icon size={19} />
        </span>
        {item.name}
      </>
    );
    if ("children" in item) {
      return (
        <Collapsible key={item.name} defaultOpen={item.active}>
          <CollapsibleTrigger className={item.active ? "is-current" : undefined}>
            {label}
            <ChevronRight size={17} />
          </CollapsibleTrigger>
          <CollapsibleContent className="nl-drawer-children">
            <DrawerItems items={item.children} />
          </CollapsibleContent>
        </Collapsible>
      );
    }
    if ("onSelect" in item) {
      return (
        <Dialog.Close key={item.name} onClick={item.onSelect} data-testid="button-add-contact">
          {label}
        </Dialog.Close>
      );
    }
    return (
      <Dialog.Close key={item.href} asChild>
        <Link href={item.href} aria-current={item.active ? "page" : undefined} {...prefetchOn(item.href)}>
          {label}
        </Link>
      </Dialog.Close>
    );
  });
}

function HeaderBrand() {
  const [location] = useLocation();
  const path = location.replace(/\/$/, "");
  const logoSize = "h-auto w-[clamp(106px,10vw,136px)]";
  if (path === "" || path === "/dashboard") {
    return <ZippWideLogo className={logoSize} />;
  }
  if (path === "/appointments") {
    return <ZippLogo symbol="blackCircle" pStyle="open" className={logoSize} />;
  }
  if (path === "/forms") {
    return <ZippLogo symbol="blackCircle" pStyle="closed" className={logoSize} />;
  }
  if (path === "/newsletter" || path === "/newsletters") {
    return <ZippLogo symbol="circle" pStyle="open" className={logoSize} />;
  }
  if (path === "/contacts") {
    return <ZippRoundedLogo className={logoSize} />;
  }

  return (
    <>
      <span style={{ maskImage: `url(${logo})` }} />
      Authentik
    </>
  );
}

function MobileNavigation({ items }: { items: NavItem[] }) {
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
              <HeaderBrand />
              <span className="sr-only"> {title}</span>
            </Dialog.Title>
            <Dialog.Close aria-label={t("common.close")}>
              <X size={21} />
            </Dialog.Close>
          </div>
          <nav aria-label={title}>
            <DrawerItems items={items} />
          </nav>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

export function NewsletterHeader({
  onAddContact,
  themeToggle,
}: {
  onAddContact: () => void;
  themeToggle: ReactNode;
}) {
  const { t } = useTranslation();
  const [detail, params] = useRoute("/newsletters/:id");
  const [promotion, promotionParams] = useRoute("/promotion-campaigns/:id");
  const { primary, utilities } = useAppNavigation(onAddContact);
  const navigation = [...primary, ...utilities];
  return (
    <header className="nl-header nl-width">
      <Link className="nl-brand" href="/">
        <HeaderBrand />
      </Link>
      <nav aria-label={t("newsletter.ui.menu")}>
        {primary.map((item) =>
          "children" in item ? (
            <NavigationDropdown key={item.name} group={item}>
              <button type="button" className={item.active ? "is-current" : undefined}>
                <item.icon size={17} />
                {item.name}
                <ChevronDown size={14} />
              </button>
            </NavigationDropdown>
          ) : (
            <Link
              key={item.href}
              href={item.href}
              className={item.active ? "is-current" : undefined}
              aria-current={item.active ? "page" : undefined}
              {...prefetchOn(item.href)}
            >
              <item.icon size={17} />
              {item.name}
            </Link>
          ),
        )}
        {utilities.map((item) => (
          <Link
            key={item.href}
            href={item.href}
            title={item.name}
            aria-label={item.name}
            aria-current={item.active ? "page" : undefined}
            className={item.active ? "nl-nav-icon is-current" : "nl-nav-icon"}
            {...prefetchOn(item.href)}
          >
            <item.icon size={19} />
          </Link>
        ))}
      </nav>
      <div className="nl-tools">
        {promotion && <DetailTools id={promotionParams.id} links={navigationLinks(navigation)} />}
        {detail && <DetailTools id={params.id} links={navigationLinks(navigation)} />}
        {themeToggle}
        <AccountMenu />
        <MobileNavigation items={navigation} />
      </div>
    </header>
  );
}
