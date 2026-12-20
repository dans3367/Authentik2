import { useCallback, useEffect, useState } from "react";
import { useLocation } from "wouter";
import {
  useReduxAuth,
  useReduxUpdateProfile,
} from "@/hooks/useReduxAuth";
import { useUpdateMenuPreference } from "@/hooks/useAuth";
import {
  SidebarProvider,
  SidebarInset,
  SidebarTrigger,
  useSidebar,
} from "@/components/ui/sidebar";
import { Separator } from "@/components/ui/separator";
import { NewsletterHeader } from "@/components/newsletter/NewsletterHeader";
import { AccountMenu, AppSidebar } from "@/components/AppSidebar";
import { AppFooter } from "@/components/AppFooter";
import { useLanguage } from "@/hooks/useLanguage";
import { PageTitleProvider, usePageTitle } from "@/contexts/PageTitleContext";
import { Button } from "@/components/ui/button";
import { ShopSelector } from "@/components/ShopSelector";
import { AddContactDialog } from "@/components/AddContactDialog";
import {
  Bell,
  ChevronRight,
  Moon,
  Sun,
  UserPlus,
  X,
} from "lucide-react";
import { Link } from "wouter";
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
import { useTheme } from "@/contexts/ThemeContext";

const pageClass = {
  dashboard: "dashboard-home",
  compose: "compose-home",
  advertise: "advertise-home",
  cards: "cards-home",
  contacts: "contacts-home",
  contactDetail: "contact-detail-home",
  segmentation: "segmentation-home",
  forms: "forms-home",
  management: "management-home",
  shops: "management-home",
  shopTags: "management-home",
  appointments: "appointments-home",
  profile: "management-home",
  subscribe: "management-home",
  analytics: "analytics-home",
  promotions: "promotions-home",
  templates: "templates-home",
  company: "company-home",
  emailApprovals: "approvals-home",
  emailAnalytics: "email-analytics-home",
  sessions: "sessions-home",
  users: "management-home",
  tableExample: "table-example-home",
  notFound: "not-found-home",
  legal: "legal-home",
  newsletter: "nl-home",
};
type TaskySection = keyof typeof pageClass;

// Theme toggle button for the header
function ThemeToggle() {
  const { theme, toggleTheme } = useTheme();

  const handleToggle = () => {
    const newTheme = theme === 'light' ? 'dark' : 'light';
    toggleTheme();
    // Save preference to user profile silently (no toast, no cache invalidation)
    fetch('/api/users/profile', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify({ theme: newTheme }),
    }).catch(() => {});
  };

  return (
    <Button
      variant="ghost"
      size="icon"
      onClick={handleToggle}
      title={theme === 'light' ? 'Switch to dark mode' : 'Switch to light mode'}
      data-testid="button-theme-toggle"
    >
      {theme === 'light' ? (
        <Moon className="h-5 w-5 text-muted-foreground" />
      ) : (
        <Sun className="h-5 w-5 text-muted-foreground" />
      )}
    </Button>
  );
}

// Header component that displays breadcrumbs or page title
function AppHeader({ section, onAddContact }: { section?: TaskySection; onAddContact: () => void }) {
  const { title, subtitle, breadcrumbs } = usePageTitle();
  const { isMobile } = useSidebar();
  const { t } = useLanguage();
  const [location, setLocation] = useLocation();
  const [showExitDialog, setShowExitDialog] = useState(false);
  const hideHeader = location === '/newsletter/create' ||
    location.startsWith('/newsletter/create/');

  if (hideHeader) {
    return (
      <>
        {/* Minimal header with exit button */}
        <header className="flex h-16 shrink-0 items-center justify-end gap-2 border-b px-4 bg-background">
          <Button
            variant="ghost"
            size="icon"
            onClick={() => setShowExitDialog(true)}
            title="Exit to Newsletters"
            data-testid="button-exit-editor"
          >
            <X className="h-5 w-5 text-muted-foreground" />
          </Button>
        </header>

        {/* Exit Confirmation Dialog */}
        <AlertDialog open={showExitDialog} onOpenChange={setShowExitDialog}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Exit Editor?</AlertDialogTitle>
              <AlertDialogDescription>
                Are you sure you want to exit? Any unsaved changes will be lost.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Cancel</AlertDialogCancel>
              <AlertDialogAction
                onClick={() => {
                  setShowExitDialog(false);
                  setLocation('/newsletter');
                }}
              >
                Exit
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </>
    );
  }

  const navigation = (
    <NewsletterHeader onAddContact={onAddContact} themeToggle={<ThemeToggle />} />
  );

  return (
    <>
      {section ? navigation : isMobile && <div className="newsletter-shell">{navigation}</div>}
      {!section && (
        <header className="flex shrink-0 items-center gap-2 border-b px-4 max-md:flex-wrap max-md:pb-3 md:h-16">
          {!isMobile && <SidebarTrigger className="-ml-1" />}
          {breadcrumbs.length > 0 ? (
            <>
              <Separator orientation="vertical" className="h-6 mx-2 max-md:hidden" />
              <nav className="flex items-center gap-1 max-md:flex-wrap">
                {breadcrumbs.map((item, index) => {
                  const Icon = item.icon;
                  const isLast = index === breadcrumbs.length - 1;

                  return (
                    <div key={index} className="flex items-center gap-1">
                      {index > 0 && (
                        <ChevronRight className="h-4 w-4 text-muted-foreground" />
                      )}
                      {item.href && !isLast ? (
                        <Link
                          href={item.href}
                          className="flex items-center gap-1.5 text-muted-foreground hover:text-foreground transition-colors"
                        >
                          {Icon && <Icon className="h-4 w-4" />}
                          <span className="text-sm font-medium">{item.label}</span>
                        </Link>
                      ) : (
                        <div className="flex items-center gap-1.5 text-foreground">
                          {Icon && <Icon className="h-4 w-4" />}
                          <span className="text-sm font-medium">{item.label}</span>
                        </div>
                      )}
                    </div>
                  );
                })}
              </nav>
            </>
          ) : title ? (
            <>
              <Separator orientation="vertical" className="h-6 mx-2 max-md:hidden" />
              <div className="flex flex-col justify-center">
                <h1 className="text-lg font-semibold text-foreground leading-tight">
                  {title}
                </h1>
                {subtitle && (
                  <p className="text-sm text-muted-foreground leading-tight">
                    {subtitle}
                  </p>
                )}
              </div>
            </>
          ) : null}

          <div className="flex items-center gap-2 max-md:ml-auto max-md:[&>[role=combobox]]:w-auto max-md:[&>[role=combobox]]:max-w-40 md:contents">
            <Separator orientation="vertical" className="h-6 mx-2 max-md:hidden" />
            <ShopSelector />
            <div className="flex-1 max-md:hidden" />

            {!isMobile && (
              <>
                <ThemeToggle />
                <Button
                  variant="ghost"
                  size="icon"
                  title={t("emailContacts.addContact", "Add Contact")}
                  onClick={onAddContact}
                  data-testid="button-add-contact"
                >
                  <UserPlus className="h-5 w-5 text-muted-foreground" />
                </Button>
              </>
            )}

            <Button
              variant="ghost"
              size="icon"
              className="relative"
              title="Notifications"
              data-testid="button-notifications"
            >
              <Bell className="h-5 w-5 text-muted-foreground" />
              {/* Optional notification badge */}
              <span className="absolute top-1.5 right-1.5 h-2 w-2 rounded-full bg-destructive ring-2 ring-background" />
            </Button>
            {!isMobile && <AccountMenu />}
          </div>
        </header>
      )}
    </>
  );
}



interface AppLayoutProps {
  children: React.ReactNode;
}

export function AppLayout({ children }: AppLayoutProps) {
  const [location, setLocation] = useLocation();
  const [addContactOpen, setAddContactOpen] = useState(false);
  const handleAddContactClick = useCallback(() => setAddContactOpen(true), []);

  const { user, isInitialized } = useReduxAuth();
  // Initialize language from user preferences or localStorage across the app
  const { currentLanguage } = useLanguage();
  const { updateProfile } = useReduxUpdateProfile();
  const updateMenuPreferenceMutation = useUpdateMenuPreference();
  const { setUserTheme } = useTheme();

  // Sync theme from user profile only once per browser session
  useEffect(() => {
    if (isInitialized && user?.theme && !sessionStorage.getItem('theme-synced')) {
      sessionStorage.setItem('theme-synced', '1');
      setUserTheme(user.theme as 'light' | 'dark');
    }
  }, [isInitialized, user?.theme]);

  // Initialize sidebar open state from localStorage
  const [sidebarOpen, setSidebarOpen] = useState(() => {
    try {
      const stored = localStorage.getItem("menuExpanded");
      if (stored !== null) {
        return JSON.parse(stored);
      }
    } catch (error) {
      console.warn("Failed to read sidebar state from localStorage:", error);
    }
    // Default to expanded
    return true;
  });

  // Sync sidebar state when user data loads or changes
  useEffect(() => {
    // Update document language attribute for accessibility and consistency
    if (currentLanguage) {
      document.documentElement.lang = currentLanguage;
    }

    if (!isInitialized || !user || user.menuExpanded === undefined) {
      return;
    }

    const storedValue = localStorage.getItem("menuExpanded");
    if (storedValue === null) {
      const backendOpen = user.menuExpanded !== false;
      if (sidebarOpen !== backendOpen) {
        setSidebarOpen(backendOpen);
      }
      localStorage.setItem("menuExpanded", JSON.stringify(backendOpen));
      return;
    }

    let localOpen = sidebarOpen;
    try {
      localOpen = JSON.parse(storedValue);
    } catch (error) {
      console.warn("Failed to parse sidebar state from localStorage:", error);
    }

    const backendOpen = user.menuExpanded !== false;

    if (localOpen !== sidebarOpen) {
      setSidebarOpen(localOpen);
    }

    if (localOpen !== backendOpen) {
      updateMenuPreferenceMutation.mutateAsync({ menuExpanded: localOpen });
    }
  }, [isInitialized, user?.menuExpanded, currentLanguage, sidebarOpen, updateMenuPreferenceMutation]);


  // Listen for localStorage changes from other tabs and immediate changes
  useEffect(() => {
    const handleStorageChange = (e: StorageEvent) => {
      if (e.key === "menuExpanded" && e.newValue) {
        setSidebarOpen(JSON.parse(e.newValue));
      }
    };

    const handleMenuPreferenceChange = (e: Event) => {
      const customEvent = e as CustomEvent;
      setSidebarOpen(customEvent.detail.menuExpanded);
    };

    window.addEventListener("storage", handleStorageChange);
    window.addEventListener(
      "menuPreferenceChanged",
      handleMenuPreferenceChange,
    );

    return () => {
      window.removeEventListener("storage", handleStorageChange);
      window.removeEventListener(
        "menuPreferenceChanged",
        handleMenuPreferenceChange,
      );
    };
  }, []);

  // Handle sidebar state changes to sync with backend
  const handleSidebarOpenChange = (open: boolean) => {
    setSidebarOpen(open);
    localStorage.setItem("menuExpanded", JSON.stringify(open));

    // Sync with backend
    if (user) {
      updateMenuPreferenceMutation.mutateAsync({ menuExpanded: open });

      // Dispatch custom event for other components/tabs
      window.dispatchEvent(
        new CustomEvent("menuPreferenceChanged", {
          detail: { menuExpanded: open },
        }),
      );
    }
  };



  if (!user) {
    return <>{children}</>;
  }

  const newsletterDetail = /^\/newsletters\/[^/]+\/?$/.test(location);
  const newsletter = newsletterDetail || /^\/newsletters?\/?$/.test(location);
  const routes: Record<string, TaskySection | undefined> = {
    "": "dashboard",
    "/dashboard": "dashboard",
    "/live-activity": "dashboard",
    "/email-compose": "compose",
    "/advertise": "advertise",
    "/cards": "cards",
    "/contacts": "contacts",
    "/segmentation": "segmentation",
    "/forms": "forms",
    "/appointments": "appointments",
    "/profile": "profile",
    "/subscribe": "subscribe",
    "/analytics": "analytics",
    "/management": "management",
    "/company": "company",
    "/email-approvals": "emailApprovals",
    "/email-analytics": "emailAnalytics",
    "/sessions": "sessions",
    "/users": "users",
    "/table-example": "tableExample",
    "/privacy-security": "legal",
    "/terms-of-service": "legal",
    "/acceptable-use": "legal",
    "/data-processing": "legal",
    "/cookie-policy": "legal",
    "/legal-agreements": "legal",
  };
  // Every /shops page (list, new, details, edit and tags) uses the Tasky frame.
  const path = location.replace(/\/$/, "");
  const shops = path === "/shops/tags" ? "shopTags" : /^\/shops(\/|$)/.test(path) ? "shops" : undefined;
  // The promotions and templates pages, including create and edit, all use the Tasky frame.
  const library = /^\/promotions(\/|$)/.test(path) ? "promotions" : /^\/templates(\/|$)/.test(path) ? "templates" : undefined;
  // A single contact's view, edit, customer, schedule and scheduled pages.
  const contactDetail = /^\/contacts\/((edit|customer)\/[^/]+|view\/[^/]+(\/scheduled?)?)$/.test(path) ? "contactDetail" : undefined;
  // Pages still on the old frame. Any other path that matches no section is the 404 page, which uses the Tasky frame.
  const legacy = /^\/(newsletter\/create|forms\/[^/]+(\/edit)?|birthdays|e-cards)(\/|$)/.test(path);
  const known = newsletter ? "newsletter" : shops ?? library ?? contactDetail ?? routes[path];
  const section: TaskySection | undefined = known ?? (legacy ? undefined : "notFound");
  const formEditor = location.startsWith('/forms/') && location !== '/forms/';
  const hideSidebar = location === '/newsletter/create' ||
    location.startsWith('/newsletter/create/') ||
    formEditor;

  return (
    <PageTitleProvider>
      <SidebarProvider open={hideSidebar ? false : sidebarOpen} onOpenChange={handleSidebarOpenChange}>
        {!hideSidebar && !section && <AppSidebar onAddContact={handleAddContactClick} />}
        <SidebarInset className={formEditor ? "newsletter-shell forms-editor" : section ? `newsletter-shell ${newsletterDetail ? "nd-shell" : pageClass[section]}` : "max-md:min-w-0"}>
          {!formEditor && <AppHeader section={section} onAddContact={handleAddContactClick} />}
          <div className="flex flex-1 flex-col">
            {children}
          </div>
          {!hideSidebar && <AppFooter />}
        </SidebarInset>
        {!hideSidebar && <AddContactDialog open={addContactOpen} onOpenChange={setAddContactOpen} />}
      </SidebarProvider>
    </PageTitleProvider>
  );
}
