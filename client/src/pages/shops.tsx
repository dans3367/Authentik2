import { useState, useEffect, useMemo, useRef } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Link } from "wouter";
import { useTranslation } from "react-i18next";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import {
  Store,
  Plus,
  Search,
  MapPin,
  Phone,
  Mail,
  Globe,
  Clock,
  User,
  MoreVertical,
  Edit,
  Eye,
  Trash,
  Power,
  Building,
  Calendar,
  CheckCircle,
  AlertCircle,
  Gauge,
  RefreshCw
} from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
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
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useToast } from "@/hooks/use-toast";
import { useTenantPlan } from "@/hooks/useTenantPlan";
import { usePermissions } from "@/hooks/usePermissions";
import { useLocation } from "wouter";
import { apiRequest } from "@/lib/queryClient";
import { cn } from "@/lib/utils";
import { DataTable } from "@/components/ui/data-table";
import { ColumnDef } from "@tanstack/react-table";
import { format } from "date-fns";
import type { ShopWithManager, ShopFilters } from "@shared/schema";
import { formatPhoneForDisplay } from "@/lib/phone";
import { useShopRoutes } from "@/lib/shopRoutes";
import { ShopsShell } from "@/components/ShopsShell";
import "./management-users.css";

interface ShopStats {
  totalShops: number;
  activeShops: number;
  shopsByCategory: Record<string, number>;
}

interface ShopLimits {
  currentShops: number;
  maxShops: number | null;
  canAddShop: boolean;
  planName: string;
}

interface ShopsResponse {
  shops: ShopWithManager[];
  stats: ShopStats;
  limits: ShopLimits;
}

function getShopCategoryIcon(category?: string) {
  switch (category?.toLowerCase()) {
    case 'restaurant':
      return <Store className="h-4 w-4" />;
    case 'retail':
      return <Building className="h-4 w-4" />;
    case 'service':
      return <Globe className="h-4 w-4" />;
    default:
      return <Store className="h-4 w-4" />;
  }
}

function ShopSummary({ stats, limits }: { stats?: ShopStats; limits?: ShopLimits }) {
  const { t, i18n } = useTranslation();
  const count = (value: number) => value.toLocaleString(i18n.language);
  const remaining = limits?.maxShops == null ? null : Math.max(0, limits.maxShops - limits.currentShops);
  const slotDetail =
    remaining === null
      ? t("shops.stats.unlimited")
      : t("management.accountUsage.remaining", { count: remaining, amount: count(remaining) });
  const percent = stats?.totalShops ? Math.round((stats.activeShops / stats.totalShops) * 100) : 0;
  const metrics = [
    {
      icon: Store,
      title: t("shops.stats.totalShops"),
      value: stats && count(stats.totalShops),
      detail: t("shops.stats.acrossAllLocations"),
    },
    {
      icon: CheckCircle,
      title: t("shops.stats.activeShops"),
      value: stats && count(stats.activeShops),
      detail: stats && `${percent}% ${t("shops.stats.ofTotalShops")}`,
    },
    {
      icon: Building,
      title: t("shops.stats.categories"),
      value: stats && count(Object.keys(stats.shopsByCategory).length),
      detail: t("shops.stats.differentTypes"),
    },
    {
      icon: Gauge,
      title: t("shops.stats.shopSlots"),
      value:
        limits &&
        (limits.maxShops == null
          ? count(limits.currentShops)
          : `${count(limits.currentShops)} / ${count(limits.maxShops)}`),
      detail: limits && `${limits.planName} · ${slotDetail}`,
    },
  ];
  return (
    <div className="nl-summary ct-overview mu-summary">
      {metrics.map(({ icon: Icon, title, value, detail }) => (
        <section key={title}>
          <span className="ct-icon">
            <Icon size={21} />
          </span>
          <div>
            <h3>{title}</h3>
            <strong>{value ?? "—"}</strong>
            <p>{detail}</p>
          </div>
        </section>
      ))}
    </div>
  );
}

// Shop Card Component for mobile/tablet view
interface ShopCardProps {
  shop: ShopWithManager;
  onToggleStatus: (shopId: string, isActive: boolean) => void;
  onDelete: (shopId: string) => void;
  t: (key: string) => string;
  canEdit: boolean;
  canDelete: boolean;
  canToggle: boolean;
}

function ShopStatus({ status, locked, t }: { status?: string | null; locked?: boolean | null; t: (key: string) => string }) {
  // Over the plan's shop limit after a downgrade; unlocks again on upgrade
  if (locked) return <span className="ms-status" data-status="maintenance">{t('shops.status.locked')}</span>;
  const known = status === 'inactive' || status === 'maintenance' ? status : 'active';
  return <span className="ms-status" data-status={known}>{t(`shops.status.${known}`)}</span>;
}

function ShopCard({ shop, onToggleStatus, onDelete, t, canEdit, canDelete, canToggle }: ShopCardProps) {
  const routes = useShopRoutes();
  const location = [shop.city, shop.state, shop.country].filter(Boolean).join(', ');

  return (
    <Card className="border border-border/60 bg-card hover:shadow-lg transition-all duration-300 overflow-hidden">
      <CardContent className="p-0">
        <div className="p-4 pt-5">
          {/* Shop Info Header */}
          <div className="flex items-start justify-between mb-4">
            <div className="flex items-center space-x-3">
              <div className="relative">
                <Avatar className="h-12 w-12 ring-2 ring-border/70">
                  <AvatarImage src={shop.logoUrl ?? undefined} />
                  <AvatarFallback className="mu-avatar">
                    {getShopCategoryIcon(shop.category || undefined)}
                  </AvatarFallback>
                </Avatar>
              </div>
              <div className="flex-1 min-w-0">
                <h3 className="font-semibold text-foreground truncate">{shop.name}</h3>
                <Badge variant="secondary" className="mt-1 text-xs">
                  {shop.category || t('shops.uncategorized')}
                </Badge>
              </div>
            </div>

            {/* Actions Dropdown */}
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" size="sm" className="h-8 w-8 p-0">
                  <MoreVertical className="h-4 w-4" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuLabel>{t('shops.table.actions')}</DropdownMenuLabel>
                <DropdownMenuItem asChild>
                  <Link href={routes.detail(shop.id)}>
                    <Eye className="mr-2 h-4 w-4" />
                    {t('shops.actions.viewShop')}
                  </Link>
                </DropdownMenuItem>
                {canEdit && !shop.suspendedByDowngrade && (
                  <DropdownMenuItem asChild>
                    <Link href={routes.edit(shop.id)}>
                      <Edit className="mr-2 h-4 w-4" />
                      {t('shops.actions.editShop')}
                    </Link>
                  </DropdownMenuItem>
                )}
                {canToggle && !shop.suspendedByDowngrade && (
                  <>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem
                      onClick={() => onToggleStatus(shop.id, shop.status === 'active')}
                    >
                      <Power className="mr-2 h-4 w-4" />
                      {shop.status === 'active' ? t('shops.status.inactive') : t('shops.status.active')}
                    </DropdownMenuItem>
                  </>
                )}
                {canDelete && (
                  <>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem
                      className="text-red-600"
                      onClick={() => onDelete(shop.id)}
                    >
                      <Trash className="mr-2 h-4 w-4" />
                      {t('shops.actions.deleteShop')}
                    </DropdownMenuItem>
                  </>
                )}
              </DropdownMenuContent>
            </DropdownMenu>
          </div>

          {/* Status */}
          <div className="mb-4">
            <ShopStatus status={shop.status} locked={shop.suspendedByDowngrade} t={t} />
          </div>

          {/* Details Grid */}
          <div className="space-y-3">
            {/* Manager */}
            <div className="flex items-center space-x-2 text-sm">
              <User className="h-4 w-4 text-muted-foreground flex-shrink-0" />
              <span className="text-muted-foreground truncate">
                {shop.manager
                  ? (shop.manager.firstName || shop.manager.lastName
                    ? `${shop.manager.firstName || ''} ${shop.manager.lastName || ''}`.trim()
                    : shop.manager.email)
                  : <span className="text-muted-foreground/70 italic">{t('shops.table.noManager')}</span>
                }
              </span>
            </div>

            {/* Location */}
            {location && (
              <div className="flex items-center space-x-2 text-sm">
                <MapPin className="h-4 w-4 text-muted-foreground flex-shrink-0" />
                <span className="text-muted-foreground truncate">{location}</span>
              </div>
            )}

            {/* Contact Info */}
            {shop.phone && (
              <div className="flex items-center space-x-2 text-sm">
                <Phone className="h-4 w-4 text-muted-foreground flex-shrink-0" />
                <span className="text-muted-foreground">{formatPhoneForDisplay(shop.phone)}</span>
              </div>
            )}

            {shop.email && (
              <div className="flex items-center space-x-2 text-sm">
                <Mail className="h-4 w-4 text-muted-foreground flex-shrink-0" />
                <span className="text-muted-foreground truncate">{shop.email}</span>
              </div>
            )}

            {/* Created Date */}
            {shop.createdAt && (
              <div className="flex items-center space-x-2 text-sm text-muted-foreground">
                <Calendar className="h-4 w-4 flex-shrink-0" />
                <span>{format(new Date(shop.createdAt), "MMM d, yyyy")}</span>
              </div>
            )}
          </div>
        </div>

        {/* Footer Actions */}
        <div className="px-4 py-3 bg-muted/30 border-t border-border flex gap-2">
          <Link href={routes.detail(shop.id)} className="flex-1">
            <Button variant="outline" size="sm" className="w-full">
              <Eye className="mr-2 h-4 w-4" />
              {t('shops.actions.viewShop')}
            </Button>
          </Link>
          {canEdit && !shop.suspendedByDowngrade && (
            <Link href={routes.edit(shop.id)} className="flex-1">
              <Button variant="outline" size="sm" className="w-full">
                <Edit className="mr-2 h-4 w-4" />
                {t('shops.actions.editShop')}
              </Button>
            </Link>
          )}
        </div>
      </CardContent>
    </Card>
  );
}

export default function ShopsPage() {
  const { t } = useTranslation();
  const routes = useShopRoutes();
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'inactive' | 'maintenance'>('all');
  const [categoryFilter, setCategoryFilter] = useState<string>("all");
  const [deleteShopId, setDeleteShopId] = useState<string | null>(null);
  const [showLimitModal, setShowLimitModal] = useState(false);
  const { toast } = useToast();
  const [, setLocation] = useLocation();
  const queryClient = useQueryClient();
  const { canAddShops, maxShops, planName } = useTenantPlan();
  const { hasPermission } = usePermissions();
  const canViewShops = hasPermission('shops.view');
  const canCreateShops = hasPermission('shops.create');
  const canEditShops = hasPermission('shops.edit');
  const canDeleteShops = hasPermission('shops.delete');
  const canToggleShops = hasPermission('shops.toggle_status');

  // Create a ref to hold the current search params
  const searchParamsRef = useRef({
    search: searchTerm,
    status: statusFilter,
    category: categoryFilter,
  });

  // Update the ref whenever search params change
  searchParamsRef.current = {
    search: searchTerm,
    status: statusFilter,
    category: categoryFilter,
  };

  // Fetch shops data with stable query key
  const { data, isLoading, error, isFetching, refetch } = useQuery<ShopsResponse>({
    queryKey: ['/api/shops'],
    queryFn: async () => {
      console.log('🏪 [Frontend] Starting shops query...');

      const params = new URLSearchParams({ includeSuspended: 'true' });
      const currentParams = searchParamsRef.current;

      console.log('🔍 [Frontend] Search parameters:', currentParams);

      if (currentParams.search) params.append('search', currentParams.search);
      if (currentParams.status !== 'all') params.append('status', currentParams.status);
      if (currentParams.category !== 'all') params.append('category', currentParams.category);

      const queryString = params.toString();
      const requestUrl = `/api/shops${queryString ? '?' + queryString : ''}`;

      console.log('🌐 [Frontend] Making API request to:', requestUrl);
      console.log('📤 [Frontend] Request details:', {
        method: 'GET',
        url: requestUrl,
        timestamp: new Date().toISOString()
      });

      try {
        const response = await apiRequest('GET', requestUrl);

        console.log('📥 [Frontend] API response received:', {
          status: response.status,
          ok: response.ok,
          statusText: response.statusText,
          headers: {
            contentType: response.headers.get('content-type'),
            contentLength: response.headers.get('content-length')
          }
        });

        if (!response.ok) {
          console.error('❌ [Frontend] API request failed:', {
            status: response.status,
            statusText: response.statusText,
            url: requestUrl
          });

          // Try to get error details from response
          let errorDetails;
          try {
            errorDetails = await response.text();
            console.error('❌ [Frontend] Error response body:', errorDetails);
          } catch (parseError) {
            console.error('❌ [Frontend] Could not parse error response:', parseError);
          }

          // Preserve status code and server message for permission errors
          const err = new Error(
            response.status === 403
              ? ((() => { try { return JSON.parse(errorDetails || '{}').message; } catch { return ''; } })() || 'Insufficient permissions')
              : `Failed to fetch shops: ${response.status} ${response.statusText}`
          );
          (err as any).status = response.status;
          throw err;
        }

        const responseData = await response.json();

        console.log('✅ [Frontend] Shops data received:', {
          shopsCount: responseData.shops?.length || 0,
          hasStats: !!responseData.stats,
          hasLimits: !!responseData.limits,
          hasPagination: !!responseData.pagination,
          firstShop: responseData.shops?.[0]?.name || 'No shops'
        });

        return responseData;
      } catch (fetchError) {
        console.error('❌ [Frontend] Network or parsing error:', {
          error: fetchError,
          message: fetchError instanceof Error ? fetchError.message : String(fetchError),
          stack: fetchError instanceof Error ? fetchError.stack : undefined,
          url: requestUrl
        });
        throw fetchError;
      }
    },
    enabled: canViewShops,
  });

  // Debug logging for query state changes
  useEffect(() => {
    console.log('🔄 [Frontend] Query state changed:', {
      isLoading,
      isFetching,
      hasError: !!error,
      errorMessage: error instanceof Error ? error.message : String(error || 'No error'),
      dataReceived: !!data,
      shopsCount: data?.shops?.length || 0
    });

    if (error) {
      console.error('❌ [Frontend] Shops query error details:', {
        error,
        errorMessage: error instanceof Error ? error.message : String(error),
        errorStack: error instanceof Error ? error.stack : undefined,
        timestamp: new Date().toISOString()
      });
    }
  }, [isLoading, isFetching, error, data]);

  // Debug modal state and limits
  useEffect(() => {
    console.log('🔧 [Frontend] Modal state changed:', {
      showLimitModal,
      limits: data?.limits,
      canAddShop: data?.limits?.canAddShop,
      currentShops: data?.limits?.currentShops,
      maxShops: data?.limits?.maxShops
    });
  }, [showLimitModal, data?.limits]);

  // Debounce search and filter changes
  useEffect(() => {
    const timer = setTimeout(() => {
      console.log('🔍 [Frontend] Triggering refetch due to parameter change:', {
        searchTerm,
        statusFilter,
        categoryFilter
      });
      refetch();
    }, 300);

    return () => clearTimeout(timer);
  }, [searchTerm, statusFilter, categoryFilter, refetch]);

  // Toggle shop status mutation
  const toggleStatusMutation = useMutation({
    mutationFn: async ({ shopId, isActive }: { shopId: string; isActive: boolean }) => {
      const response = await apiRequest('PATCH', `/api/shops/${shopId}/toggle-status`, { isActive });
      if (!response.ok) {
        throw new Error('Failed to update shop status');
      }
      return response.json();
    },
    onSuccess: (data) => {
      // Invalidate all queries that start with '/api/shops'
      queryClient.invalidateQueries({ queryKey: ['/api/shops'] });
      toast({
        title: t('common.success'),
        description: data.message || t('shops.toasts.statusUpdated'),
      });
    },
    onError: () => {
      toast({
        title: t('common.error'),
        description: t('shops.toasts.updateError'),
        variant: "destructive",
      });
    },
  });

  // Delete shop mutation
  const deleteShopMutation = useMutation({
    mutationFn: async (shopId: string) => {
      const response = await apiRequest('DELETE', `/api/shops/${shopId}`);
      if (!response.ok) {
        const err = await response.json().catch(() => ({ message: 'Failed to delete shop' }));
        throw new Error(err.message || 'Failed to delete shop');
      }
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/shops'] });
      setDeleteShopId(null);
      toast({
        title: t('common.success'),
        description: t('shops.toasts.shopDeleted'),
      });
    },
    onError: () => {
      toast({
        title: t('common.error'),
        description: t('shops.toasts.deleteError'),
        variant: "destructive",
      });
    },
  });

  // Define columns for the data table
  const columns: ColumnDef<ShopWithManager>[] = [
    {
      accessorKey: "shop",
      header: t('shops.table.shop').toUpperCase(),
      cell: ({ row }) => {
        const shop = row.original;
        return (
          <div className="mu-person flex items-center space-x-3">
            <div className="relative">
              <Avatar className="h-10 w-10">
                <AvatarImage src={shop.logoUrl ?? undefined} />
                <AvatarFallback className="mu-avatar bg-muted text-muted-foreground text-sm">
                  {getShopCategoryIcon(shop.category || undefined)}
                </AvatarFallback>
              </Avatar>
            </div>
            <div>
              <div className="font-medium text-foreground">{shop.name}</div>
              <div className="text-sm text-muted-foreground">{shop.category || t('shops.uncategorized')}</div>
            </div>
          </div>
        );
      },
    },
    {
      accessorKey: "status",
      header: t('shops.table.status').toUpperCase(),
      cell: ({ row }) => {
        const status = row.getValue("status") as string || 'active';
        return <ShopStatus status={status} locked={row.original.suspendedByDowngrade} t={t} />;
      },
    },
    {
      accessorKey: "manager",
      header: t('shops.table.manager').toUpperCase(),
      cell: ({ row }) => {
        const shop = row.original;
        if (!shop.manager) {
          return <span className="text-muted-foreground">{t('shops.table.noManager')}</span>;
        }
        return (
          <div className="flex items-center space-x-2">
            <User className="h-4 w-4 text-muted-foreground" />
            <span className="text-foreground">
              {shop.manager.firstName || shop.manager.lastName
                ? `${shop.manager.firstName || ''} ${shop.manager.lastName || ''}`.trim()
                : shop.manager.email}
            </span>
          </div>
        );
      },
    },
    {
      accessorKey: "location",
      header: t('shops.table.location').toUpperCase(),
      cell: ({ row }) => {
        const shop = row.original;
        const location = [shop.city, shop.state, shop.country].filter(Boolean).join(', ');
        return (
          <div className="flex items-center space-x-2">
            <MapPin className="h-4 w-4 text-muted-foreground" />
            <span className="text-foreground">{location || 'No location'}</span>
          </div>
        );
      },
    },
    {
      accessorKey: "contact",
      header: t('shops.table.contact'),
      cell: ({ row }) => {
        const shop = row.original;
        return (
          <div className="space-y-1">
            {shop.phone && (
              <div className="flex items-center space-x-2 text-sm">
                <Phone className="h-3 w-3 text-muted-foreground" />
                <span className="text-muted-foreground">{formatPhoneForDisplay(shop.phone)}</span>
              </div>
            )}
            {shop.email && (
              <div className="flex items-center space-x-2 text-sm">
                <Mail className="h-3 w-3 text-muted-foreground" />
                <span className="text-muted-foreground">{shop.email}</span>
              </div>
            )}
          </div>
        );
      },
    },
    {
      accessorKey: "createdAt",
      header: t('shops.table.created'),
      cell: ({ row }) => {
        const createdAt = row.getValue("createdAt");
        if (!createdAt) return null;
        return <span className="whitespace-nowrap">{format(new Date(createdAt as string), "MMM d, yyyy")}</span>;
      },
    },
    {
      id: "actions",
      header: t('shops.table.actions').toUpperCase(),
      cell: ({ row }) => {
        const shop = row.original;

        return (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" className="h-8 w-8 p-0">
                <span className="sr-only">Open menu</span>
                <MoreVertical className="h-4 w-4" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuLabel>{t('shops.table.actions')}</DropdownMenuLabel>
              <DropdownMenuItem asChild>
                <Link href={routes.detail(shop.id)}>
                  <Eye className="mr-2 h-4 w-4" />
                  {t('shops.actions.viewShop')}
                </Link>
              </DropdownMenuItem>
              {canEditShops && !shop.suspendedByDowngrade && (
                <DropdownMenuItem asChild>
                  <Link href={routes.edit(shop.id)}>
                    <Edit className="mr-2 h-4 w-4" />
                    {t('shops.actions.editShop')}
                  </Link>
                </DropdownMenuItem>
              )}
              {canToggleShops && !shop.suspendedByDowngrade && (
                <>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem
                    onClick={() => toggleStatusMutation.mutate({
                      shopId: shop.id,
                      isActive: shop.status !== 'active'
                    })}
                  >
                    <Power className="mr-2 h-4 w-4" />
                    {shop.status === 'active' ? t('shops.status.inactive') : t('shops.status.active')}
                  </DropdownMenuItem>
                </>
              )}
              {canDeleteShops && (
                <>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem
                    className="text-red-600"
                    onClick={() => setDeleteShopId(shop.id)}
                  >
                    <Trash className="mr-2 h-4 w-4" />
                    {t('shops.actions.deleteShop')}
                  </DropdownMenuItem>
                </>
              )}
            </DropdownMenuContent>
          </DropdownMenu>
        );
      },
    },
  ];

  // Filter shops based on search and filters
  const filteredShops = useMemo(() => {
    return (data?.shops || []).filter((shop: ShopWithManager) => {
      const matchesSearch = searchTerm === "" ||
        shop.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
        shop.city?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        shop.email?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        shop.phone?.toLowerCase().includes(searchTerm.toLowerCase());

      const matchesStatus = statusFilter === 'all' || shop.status === statusFilter;
      const matchesCategory = categoryFilter === "all" || shop.category === categoryFilter;

      return matchesSearch && matchesStatus && matchesCategory;
    });
  }, [data?.shops, searchTerm, statusFilter, categoryFilter]);

  // Get unique categories for filter
  const categories = useMemo(() => {
    const cats = new Set((data?.shops || []).map(shop => shop.category).filter(Boolean));
    return Array.from(cats);
  }, [data?.shops]);

  const pageClass = "mg-shops";

  // Show permission denied if user doesn't have shops.view
  if (!canViewShops) {
    return (
      <ShopsShell>
      <div className={pageClass}>
        <div className="max-w-4xl mx-auto">
          <Card className="border border-border/60 bg-card">
            <CardContent className="p-8">
              <div className="text-center">
                <AlertCircle className="mx-auto h-12 w-12 text-orange-500 dark:text-orange-400 mb-4" />
                <h2 className="mt-4 text-lg font-semibold text-foreground">{t('common.permissionDenied', 'Permission Denied')}</h2>
                <p className="mt-2 text-muted-foreground">
                  {t('common.permissionDeniedDescription', 'You do not have permission to view shops. Contact your administrator to request access.')}
                </p>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
      </ShopsShell>
    );
  }

  // Show upgrade prompt for plans that don't include shops (e.g. Free plan)
  // maxShops is null while loading — only show upgrade when confirmed to be 0
  if (maxShops !== null && maxShops === 0) {
    return (
      <ShopsShell>
      <div className={pageClass}>
        <div className="max-w-4xl mx-auto">
          <Card className="border border-border/60 bg-card">
            <CardContent className="p-8">
              <div className="text-center">
                <Store className="mx-auto h-12 w-12 text-amber-500 dark:text-amber-400 mb-4" />
                <h2 className="mt-4 text-lg font-semibold text-foreground">{t('shops.upgradeRequired', 'Upgrade Required')}</h2>
                <p className="mt-2 text-muted-foreground">
                  {t('shops.upgradeDescription', { planName, defaultValue: 'Your current plan ({{planName}}) does not include shops. Upgrade to Plus or Pro to create and manage shops.' })}
                </p>
                <Button
                  onClick={() => setLocation('/profile?tab=subscription')}
                  className="mt-6 bg-indigo-600 hover:bg-indigo-700 text-white"
                >
                  {t('common.upgradePlan', 'Upgrade Plan')}
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
      </ShopsShell>
    );
  }

  const addShop = canCreateShops && (
    data?.limits && !data.limits.canAddShop ? (
      <Button
        onClick={() => setShowLimitModal(true)}
        className="bg-indigo-600 hover:bg-indigo-700 dark:bg-indigo-500 dark:hover:bg-indigo-600"
      >
        <Plus className="mr-2 h-4 w-4" />
        {t('shops.addShop')}
      </Button>
    ) : (
      <Link href={routes.create}>
        <Button className="bg-indigo-600 hover:bg-indigo-700 dark:bg-indigo-500 dark:hover:bg-indigo-600">
          <Plus className="mr-2 h-4 w-4" />
          {t('shops.addShop')}
        </Button>
      </Link>
    )
  );

  // The standalone page puts Add Shop in the hero, styled like the other Tasky page actions.
  const heroAddShop = canCreateShops && (
    data?.limits && !data.limits.canAddShop ? (
      <button className="nl-btn nl-primary" onClick={() => setShowLimitModal(true)}>
        <Plus size={18} />
        {t('shops.addShop')}
      </button>
    ) : (
      <Link href={routes.create} className="nl-btn nl-primary">
        <Plus size={18} />
        {t('shops.addShop')}
      </Link>
    )
  );

  const refresh = (
    <button className="nl-btn" disabled={isFetching} onClick={() => refetch()}>
      <RefreshCw size={16} className={isFetching ? "animate-spin" : ""} />
      {t('management.accountUsage.refresh')}
    </button>
  );

  return (
    <ShopsShell actions={<>{refresh}{heroAddShop}</>}>
    <div className={pageClass}>
      <div>
        <div className="space-y-6">
          <ShopSummary stats={data?.stats} limits={data?.limits} />
          <div className="mu-toolbar flex items-center justify-between">
            <h2 className="ms-heading">
              <Store className="h-4 w-4" />
              {t('shops.title')}
              {!isLoading && <span className="mu-count">{filteredShops.length}</span>}
            </h2>
            {routes.embedded && addShop}
          </div>

          {/* Filters */}
          {!isLoading && (
            <div className="mu-filters">
              <div className="relative">
                <Search className="absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                  aria-label={t('shops.filters.searchPlaceholder')}
                  placeholder={t('shops.filters.searchPlaceholder')}
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="pl-10"
                />
              </div>
              <div className="flex gap-2">
                <Select value={statusFilter} onValueChange={(value) => setStatusFilter(value as any)}>
                  <SelectTrigger className="w-[180px]" aria-label={t('shops.filters.filterByStatus')}>
                    <SelectValue placeholder={t('shops.filters.filterByStatus')} />
                  </SelectTrigger>
                  <SelectContent className="ct-pop">
                    <SelectItem value="all">{t('shops.filters.allStatuses')}</SelectItem>
                    <SelectItem value="active">{t('shops.status.active')}</SelectItem>
                    <SelectItem value="inactive">{t('shops.status.inactive')}</SelectItem>
                    <SelectItem value="maintenance">{t('shops.status.maintenance')}</SelectItem>
                  </SelectContent>
                </Select>
                {categories.length > 0 && (
                  <Select value={categoryFilter} onValueChange={setCategoryFilter}>
                    <SelectTrigger className="w-[180px]" aria-label={t('shops.filters.allCategories')}>
                      <SelectValue placeholder={t('shops.filters.allCategories')} />
                    </SelectTrigger>
                    <SelectContent className="ct-pop">
                      <SelectItem value="all">{t('shops.filters.allCategories')}</SelectItem>
                      {categories.map((category) => (
                        <SelectItem key={category} value={category || 'uncategorized'}>
                          {category || t('shops.uncategorized')}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              </div>
            </div>
          )}

          {/* Shops Table */}
          {isLoading ? (
            <div className="h-56 animate-pulse rounded-3xl bg-muted" aria-busy="true" />
          ) : error ? (
            <Card className="border border-border/60 bg-card">
              <CardContent className="py-8">
                {(error as any)?.status === 403 || error.message?.includes('403') || error.message?.toLowerCase().includes('permission') ? (
                  <div className="text-center space-y-3">
                    <AlertCircle className="mx-auto h-10 w-10 text-orange-500" />
                    <h3 className="text-lg font-semibold text-foreground">{t('common.permissionDenied', 'Permission Denied')}</h3>
                    <p className="text-muted-foreground text-sm max-w-md mx-auto">
                      {t('common.permissionDeniedDescription', 'You do not have permission to view shops. Contact your administrator to request access.')}
                    </p>
                  </div>
                ) : (
                  <p className="text-center text-muted-foreground">{t('shops.toasts.fetchError')}</p>
                )}
              </CardContent>
            </Card>
          ) : (
            <div className={cn("relative transition-opacity duration-200", isFetching && "opacity-50")}>
              {isFetching && (
                <div className="absolute inset-0 z-10 flex items-center justify-center bg-background/50">
                  <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
                </div>
              )}
              {filteredShops.length === 0 ? (
                <Card className="border border-border/60 bg-card">
                  <CardContent className="py-8">
                    <div className="text-center">
                      <Store className="mx-auto h-12 w-12 text-blue-500 dark:text-blue-400 mb-4" />
                      <h3 className="text-lg font-semibold mb-2 text-foreground">{t('shops.empty.noShops')}</h3>
                      <p className="text-muted-foreground mb-4">
                        {searchTerm || statusFilter !== 'all' || categoryFilter !== 'all'
                          ? t('shops.empty.tryAdjusting')
                          : t('shops.empty.noShopsDescription')}
                      </p>
                      {canCreateShops && !searchTerm && statusFilter === 'all' && categoryFilter === 'all' && (
                        <Link href={routes.create}>
                          <Button className="bg-indigo-600 hover:bg-indigo-700 dark:bg-indigo-500 dark:hover:bg-indigo-600">
                            <Plus className="mr-2 h-4 w-4" />
                            {t('shops.empty.createFirstShop')}
                          </Button>
                        </Link>
                      )}
                    </div>
                  </CardContent>
                </Card>
              ) : (
                <>
                  {/* Mobile/Tablet Card Grid - shown below lg breakpoint */}
                  <div className="mu-cards grid grid-cols-1 sm:grid-cols-2 gap-4 lg:hidden">
                    {filteredShops.map((shop) => (
                      <ShopCard
                        key={shop.id}
                        shop={shop}
                        onToggleStatus={(shopId, isActive) =>
                          toggleStatusMutation.mutate({ shopId, isActive })
                        }
                        onDelete={setDeleteShopId}
                        t={t}
                        canEdit={canEditShops}
                        canDelete={canDeleteShops}
                        canToggle={canToggleShops}
                      />
                    ))}
                  </div>

                  {/* Desktop Table - shown only at lg breakpoint and above */}
                  <div className="mu-table hidden lg:block">
                    <DataTable
                      columns={columns}
                      data={filteredShops}
                      showColumnVisibility={false}
                      showPagination={filteredShops.length > 10}
                    />
                  </div>
                </>
              )}
            </div>
          )}

          {/* Delete Confirmation Dialog */}
          <AlertDialog open={!!deleteShopId} onOpenChange={() => setDeleteShopId(null)}>
            <AlertDialogContent className="mu-dialog">
              <AlertDialogHeader>
                <AlertDialogTitle>{t('shops.deleteDialog.title')}</AlertDialogTitle>
                <AlertDialogDescription>
                  {t('shops.deleteDialog.description', { name: '' })}
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>{t('shops.deleteDialog.cancel')}</AlertDialogCancel>
                <AlertDialogAction
                  onClick={() => deleteShopId && deleteShopMutation.mutate(deleteShopId)}
                  className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                >
                  {t('shops.deleteDialog.delete')}
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>

          {/* Shop Limit Modal */}
          <Dialog open={showLimitModal} onOpenChange={setShowLimitModal}>
            <DialogContent className="mu-dialog sm:max-w-md">
              <DialogHeader>
                <DialogTitle className="flex items-center gap-2">
                  <AlertCircle className="h-5 w-5 text-orange-600" />
                  {t('shops.limitDialog.title')}
                </DialogTitle>
                <DialogDescription>
                  {t('shops.limitDialog.description', { current: data?.limits?.currentShops, max: data?.limits?.maxShops, plan: data?.limits?.planName })}
                  {' '}{t('shops.limitDialog.upgradeMessage')}
                </DialogDescription>
              </DialogHeader>
              <DialogFooter className="flex-col sm:flex-row gap-2">
                <Button
                  variant="outline"
                  onClick={() => setShowLimitModal(false)}
                  className="w-full sm:w-auto"
                >
                  {t('shops.limitDialog.close')}
                </Button>
                <Button
                  onClick={() => {
                    setShowLimitModal(false);
                    setLocation('/profile?tab=subscription');
                  }}
                  className="w-full sm:w-auto bg-indigo-600 hover:bg-indigo-700"
                >
                  {t('shops.limitDialog.upgradePlan')}
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        </div>
      </div>
    </div>
    </ShopsShell>
  );
}
