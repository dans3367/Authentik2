import { useState, useEffect, useMemo, useRef } from "react";
import { useTranslation } from "react-i18next";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
// Note: authManager removed - Better Auth handles authentication
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { useToast } from "@/hooks/use-toast";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from "@/components/ui/alert-dialog";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Switch } from "@/components/ui/switch";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Users as UsersIcon, Gauge, Loader2, Plus, Search, Filter, Edit, Trash2, Shield, UserCheck, UserX, Calendar, Mail, MapPin, Eye, EyeOff, X, User as UserIcon, KeyRound, AlertTriangle, CheckCircle2, XCircle, Clock, Hash } from "lucide-react";
import { formatDistanceToNow, format } from "date-fns";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { createUserSchema, updateUserSchema, userRoles, nonOwnerRoles, type User, type CreateUserData, type UpdateUserData, type UserRole } from "@shared/schema";
import { useReduxAuth } from "@/hooks/useReduxAuth";
import { useLanguage } from "@/hooks/useLanguage";
import { useTenantPlan } from "@/hooks/useTenantPlan";
import { usePermissions } from "@/hooks/usePermissions";
import { useLocation, useRoute } from "wouter";
import ManagementRolesPermissions from "@/pages/management-roles-permissions";
import "./management-users.css";

// Extended user type to include custom fields from Better Auth
interface ExtendedUser {
  id: string;
  email: string;
  name: string;
  role?: string;
  firstName?: string;
  lastName?: string;
  theme?: string;
  menuExpanded?: boolean;
  tenantId?: string;
  createdAt?: Date;
  updatedAt?: Date;
  emailVerified?: boolean;
  image?: string | null;
  isActive?: boolean;
  lastLoginAt?: Date;
  suspendedByDowngrade?: boolean;
}
import { DataTable, DataTableColumnHeader, DataTableRowActions } from "@/components/ui/data-table";
import { ColumnDef } from "@tanstack/react-table";
import { Link } from "wouter";
import { Checkbox } from "@/components/ui/checkbox";

interface UserStats {
  totalUsers: number;
  activeUsers: number;
  usersByRole: Record<string, number>;
}

interface UserLimits {
  canAddUser: boolean;
  currentUsers: number;
  maxUsers: number | null;
  planName: string;
}

function getRoleBadgeVariant(role: string) {
  switch (role) {
    case 'Administrator':
      return 'destructive';
    case 'Manager':
      return 'default';
    case 'Employee':
      return 'secondary';
    default:
      return 'outline';
  }
}

function getUserInitials(firstName?: string, lastName?: string) {
  return `${firstName?.charAt(0) || ''}${lastName?.charAt(0) || ''}`.toUpperCase();
}

function getRoleTranslationKey(role: string): string {
  const roleMap: Record<string, string> = {
    'Administrator': 'users.roles.administrator',
    'Manager': 'users.roles.manager',
    'Employee': 'users.roles.employee',
    'Owner': 'users.roles.owner'
  };
  return roleMap[role] || role;
}

const ROLE_HIERARCHY: Record<string, number> = {
  'Employee': 1,
  'Manager': 2,
  'Administrator': 3,
  'Owner': 4,
};

/** Roles strictly below the given role — the only ones this user can assign. */
function getAssignableRoles(currentRole: string): string[] {
  const currentLevel = ROLE_HIERARCHY[currentRole] || 0;
  return Object.entries(ROLE_HIERARCHY)
    .filter(([, level]) => level < currentLevel)
    .sort(([, a], [, b]) => b - a) // highest first
    .map(([role]) => role);
}

/** Whether the caller can act on a target user (target must be strictly below). */
function canActOnUser(callerRole: string, targetRole: string): boolean {
  return (ROLE_HIERARCHY[callerRole] || 0) > (ROLE_HIERARCHY[targetRole] || 0);
}

function UserSummary({ stats, limits }: { stats?: UserStats; limits?: UserLimits }) {
  const { t, i18n } = useTranslation();
  const count = (value: number) => value.toLocaleString(i18n.language);
  const remaining = limits?.maxUsers == null ? null : Math.max(0, limits.maxUsers - limits.currentUsers);
  const planDetail =
    remaining === null
      ? t("users.stats.unlimited")
      : t("management.accountUsage.remaining", { count: remaining, amount: count(remaining) });
  const percent = stats?.totalUsers ? Math.round((stats.activeUsers / stats.totalUsers) * 100) : 0;
  const metrics = [
    {
      icon: UsersIcon,
      title: t("users.stats.totalUsers"),
      value: stats && count(stats.totalUsers),
      detail: t("users.stats.acrossAllRoles"),
    },
    {
      icon: UserCheck,
      title: t("users.stats.activeUsers"),
      value: stats && count(stats.activeUsers),
      detail: stats && `${percent}% ${t("users.stats.ofTotalUsers")}`,
    },
    {
      icon: Shield,
      title: t("users.stats.roles"),
      value: stats && count(Object.keys(stats.usersByRole).length),
      detail: t("users.stats.differentRoles"),
    },
    {
      icon: Gauge,
      title: t("users.stats.planLimits"),
      value:
        limits &&
        (limits.maxUsers == null
          ? count(limits.currentUsers)
          : `${count(limits.currentUsers)} / ${count(limits.maxUsers)}`),
      detail: limits && `${limits.planName} · ${planDetail}`,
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

export default function UsersPage() {
  const [management] = useRoute("/management");
  const { user, isLoading: authLoading } = useReduxAuth();
  const currentUser = user as ExtendedUser | null;
  const { toast } = useToast();
  const { t } = useLanguage();

  // Check if the current user can act on a target user (strictly lower role only)
  const canSetPasswordFor = (targetRole: string) =>
    currentUser?.role ? canActOnUser(currentUser.role, targetRole) : false;

  // Roles this user is allowed to assign (strictly below their own level)
  const assignableRoles = currentUser?.role ? getAssignableRoles(currentUser.role) : [];
  const queryClient = useQueryClient();
  const { canManageUsers, planName } = useTenantPlan();
  const [, setLocation] = useLocation();
  const [userTab, setUserTab] = useState("users");
  const [searchTerm, setSearchTerm] = useState("");
  const [roleFilter, setRoleFilter] = useState<UserRole | "">("");
  const [statusFilter, setStatusFilter] = useState<"active" | "inactive" | "">("");
  const [showInactive, setShowInactive] = useState(false);
  const [isSearching, setIsSearching] = useState(false);

  // Store search params in a ref to use in query function without changing dependencies
  const searchParamsRef = useRef({
    search: "",
    role: "",
    status: "",
    showInactive: false
  });
  const [isCreateDialogOpen, setIsCreateDialogOpen] = useState(false);
  const [isEditDialogOpen, setIsEditDialogOpen] = useState(false);
  const [selectedUser, setSelectedUser] = useState<User | null>(null);
  const [isViewMode, setIsViewMode] = useState(false);
  const [panelUser, setPanelUser] = useState<User | null>(null);

  // State for tracking unsaved changes in edit dialog
  const [hasUnsavedEditChanges, setHasUnsavedEditChanges] = useState(false);
  const [showEditConfirmDialog, setShowEditConfirmDialog] = useState(false);
  const [initialEditValues, setInitialEditValues] = useState<UpdateUserData | null>(null);

  // Set password dialog state
  const [isSetPasswordDialogOpen, setIsSetPasswordDialogOpen] = useState(false);
  const [setPasswordUser, setSetPasswordUser] = useState<User | null>(null);
  const [newPassword, setNewPassword] = useState("");
  const [confirmNewPassword, setConfirmNewPassword] = useState("");
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmNewPassword, setShowConfirmNewPassword] = useState(false);
  const [passwordConfirmed, setPasswordConfirmed] = useState(false);

  const { hasPermission } = usePermissions();
  const canViewUsers = hasPermission('users.view');
  const canCreateUsers = hasPermission('users.create');
  const canEditUsers = hasPermission('users.edit');
  const canDeleteUsers = hasPermission('users.delete');
  const canManageRoles = hasPermission('users.manage_roles');
  const canToggleStatus = hasPermission('users.toggle_status');

  const isAdmin = currentUser?.role === 'Owner' || currentUser?.role === 'Administrator';
  const hasAccess = canViewUsers;

  // Fetch users with stable query key - no search params in key
  const { data: usersData, isLoading: usersLoading, isFetching, refetch } = useQuery({
    queryKey: ['/api/users'],
    queryFn: async () => {
      const params = new URLSearchParams();
      const currentParams = searchParamsRef.current;

      if (currentParams.search) params.append('search', currentParams.search);
      if (currentParams.role) params.append('role', currentParams.role);
      if (currentParams.status) params.append('status', currentParams.status);
      if (currentParams.showInactive) params.append('showInactive', 'true');

      const response = await apiRequest('GET', `/api/users?${params}`);
      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.message || 'Failed to fetch users');
      }
      return response.json();
    },
    enabled: !!currentUser && !!hasAccess && canManageUsers,
    staleTime: 5 * 60 * 1000, // 5 minutes
    gcTime: 5 * 60 * 1000,
    refetchOnWindowFocus: false,
    refetchInterval: false,
  });

  // Debounced search effect
  useEffect(() => {
    if (!currentUser || !hasAccess || !canManageUsers) return;

    setIsSearching(true);

    const timer = setTimeout(() => {
      searchParamsRef.current = {
        search: searchTerm,
        role: roleFilter,
        status: statusFilter,
        showInactive
      };
      refetch().then(() => setIsSearching(false));
    }, 300);

    return () => clearTimeout(timer);
  }, [searchTerm, roleFilter, statusFilter, showInactive, refetch, currentUser, hasAccess, canManageUsers]);

  // Fetch user statistics
  const { data: statsData } = useQuery({
    queryKey: ['/api/users/stats'],
    queryFn: async () => {
      const response = await apiRequest('GET', '/api/users/stats');
      if (!response.ok) {
        throw new Error('Failed to fetch user statistics');
      }
      return response.json();
    },
    enabled: !!currentUser && !!hasAccess && canManageUsers,
    staleTime: 5 * 60 * 1000,
  });

  // Fetch user limits
  const { data: limitsData, refetch: refetchLimits } = useQuery({
    queryKey: ['/api/users/limits'],
    queryFn: async () => {
      const response = await apiRequest('GET', '/api/users/limits');
      if (!response.ok) {
        throw new Error('Failed to fetch user limits');
      }
      return response.json();
    },
    enabled: !!currentUser && !!hasAccess && canManageUsers,
    staleTime: 0, // Set to 0 to always fetch fresh data
    refetchOnWindowFocus: false,
  });

  const users = usersData?.users || [];
  const stats: UserStats = statsData || { totalUsers: 0, activeUsers: 0, usersByRole: {} };
  const limits: UserLimits = limitsData || { canAddUser: true, currentUsers: 0, maxUsers: null, planName: 'Unknown' };

  // Create user form
  const createForm = useForm<CreateUserData>({
    resolver: zodResolver(createUserSchema),
    defaultValues: {
      firstName: "",
      lastName: "",
      email: "",
      role: "Employee",
      password: "",
      confirmPassword: "",
    },
  });

  // Edit user form
  const editForm = useForm<UpdateUserData>({
    resolver: zodResolver(updateUserSchema),
    defaultValues: {
      firstName: "",
      lastName: "",
      email: "",
      role: "Employee",
      isActive: true,
    },
  });

  // Track changes in edit form
  const editFormValues = editForm.watch();
  useEffect(() => {
    if (initialEditValues && isEditDialogOpen) {
      const hasChanges =
        editFormValues.firstName !== initialEditValues.firstName ||
        editFormValues.lastName !== initialEditValues.lastName ||
        editFormValues.email !== initialEditValues.email ||
        editFormValues.role !== initialEditValues.role ||
        editFormValues.isActive !== initialEditValues.isActive;

      setHasUnsavedEditChanges(hasChanges);
    }
  }, [editFormValues, initialEditValues, isEditDialogOpen]);

  // Create user mutation
  const createUserMutation = useMutation({
    mutationFn: async (data: CreateUserData) => {
      const response = await apiRequest('POST', '/api/users', data);
      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.message || 'Failed to create user');
      }
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/users'] });
      queryClient.invalidateQueries({ queryKey: ['/api/users/stats'] });
      queryClient.invalidateQueries({ queryKey: ['/api/users/limits'] });
      setIsCreateDialogOpen(false);
      createForm.reset();
      toast({
        title: t('toast.success'),
        description: t('users.toasts.userCreated'),
      });
    },
    onError: (error) => {
      toast({
        title: t('users.toasts.error'),
        description: error.message,
        variant: "destructive",
      });
    },
  });

  // Update user mutation
  const updateUserMutation = useMutation({
    mutationFn: async ({ id, data }: { id: string; data: UpdateUserData }) => {
      const response = await apiRequest('PUT', `/api/users/${id}`, data);
      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.message || 'Failed to update user');
      }
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/users'] });
      queryClient.invalidateQueries({ queryKey: ['/api/users/stats'] });
      queryClient.invalidateQueries({ queryKey: ['/api/users/limits'] });
      setIsEditDialogOpen(false);
      setSelectedUser(null);
      setHasUnsavedEditChanges(false);
      setInitialEditValues(null);
      editForm.reset();
      toast({
        title: t('toast.success'),
        description: t('users.toasts.userUpdated'),
      });
    },
    onError: (error) => {
      toast({
        title: t('users.toasts.error'),
        description: error.message,
        variant: "destructive",
      });
    },
  });

  // Delete user mutation
  const deleteUserMutation = useMutation({
    mutationFn: async (userId: string) => {
      const response = await apiRequest('DELETE', `/api/users/${userId}`);
      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.message || 'Failed to delete user');
      }
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/users'] });
      queryClient.invalidateQueries({ queryKey: ['/api/users/stats'] });
      queryClient.invalidateQueries({ queryKey: ['/api/users/limits'] });
      toast({
        title: t('toast.success'),
        description: t('users.toasts.userDeleted'),
      });
    },
    onError: (error) => {
      toast({
        title: t('users.toasts.error'),
        description: error.message,
        variant: "destructive",
      });
    },
  });

  // Toggle user status mutation
  const toggleStatusMutation = useMutation({
    mutationFn: async ({ userId, isActive }: { userId: string; isActive: boolean }) => {
      const response = await apiRequest('PATCH', `/api/users/${userId}/status`, { isActive });
      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.message || 'Failed to update user status');
      }
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/users'] });
      queryClient.invalidateQueries({ queryKey: ['/api/users/stats'] });
      queryClient.invalidateQueries({ queryKey: ['/api/users/limits'] });
      toast({
        title: t('toast.success'),
        description: t('users.toasts.statusUpdated'),
      });
    },
    onError: (error) => {
      toast({
        title: t('users.toasts.error'),
        description: error.message,
        variant: "destructive",
      });
    },
  });

  // Set password mutation
  const setPasswordMutation = useMutation({
    mutationFn: async ({ userId, password, confirmPassword }: { userId: string; password: string; confirmPassword: string }) => {
      const response = await apiRequest('POST', `/api/users/${userId}/set-password`, { password, confirmPassword });
      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.message || 'Failed to set password');
      }
      return response.json();
    },
    onSuccess: () => {
      setIsSetPasswordDialogOpen(false);
      setSetPasswordUser(null);
      setNewPassword("");
      setConfirmNewPassword("");
      setShowNewPassword(false);
      setShowConfirmNewPassword(false);
      setPasswordConfirmed(false);
      toast({
        title: t('toast.success'),
        description: t('users.toasts.passwordSet', 'Password has been set successfully.'),
      });
    },
    onError: (error) => {
      toast({
        title: t('users.toasts.error'),
        description: error.message,
        variant: "destructive",
      });
    },
  });

  const handleOpenSetPassword = (user: User) => {
    setSetPasswordUser(user);
    setNewPassword("");
    setConfirmNewPassword("");
    setShowNewPassword(false);
    setShowConfirmNewPassword(false);
    setPasswordConfirmed(false);
    setIsSetPasswordDialogOpen(true);
  };

  const handleSetPassword = () => {
    if (setPasswordUser && newPassword && confirmNewPassword) {
      setPasswordMutation.mutate({
        userId: setPasswordUser.id,
        password: newPassword,
        confirmPassword: confirmNewPassword,
      });
    }
  };

  const isPasswordValid = newPassword.length >= 8 &&
    /[a-z]/.test(newPassword) &&
    /[A-Z]/.test(newPassword) &&
    /[0-9]/.test(newPassword);
  const doPasswordsMatch = newPassword === confirmNewPassword && confirmNewPassword.length > 0;

  // Filter users based on search and filters
  const filteredUsers = useMemo(() => {
    return users.filter((user: User) => {
      const matchesSearch = searchTerm === "" ||
        user.firstName?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        user.lastName?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        user.email.toLowerCase().includes(searchTerm.toLowerCase());

      const matchesRole = roleFilter === "" || user.role === roleFilter;
      const matchesStatus = statusFilter === "" ||
        (statusFilter === "active" ? user.isActive : !user.isActive);
      const matchesInactive = showInactive || user.isActive;

      return matchesSearch && matchesRole && matchesStatus && matchesInactive;
    });
  }, [users, searchTerm, roleFilter, statusFilter, showInactive]);

  const pageClass = management ? "mg-users" : "p-6 bg-background min-h-screen";
  const dialogClass = management ? "mu-dialog sm:max-w-[425px]" : "sm:max-w-[425px]";

  // Check authentication first
  if (authLoading) {
    return (
      <div className={pageClass}>
        <div className={management ? undefined : "max-w-7xl mx-auto"}>
          <div className="space-y-6">
            <div>
              <h2 className="text-lg font-medium">
                {t('users.title')}
              </h2>
              <p className="text-sm text-muted-foreground mt-1">
                {t('users.loadingSubtitle')}
              </p>
            </div>
            <div className="grid gap-4">
              {[1, 2, 3].map((i) => (
                <Card key={i} className="animate-pulse border border-border/60 bg-card">
                  <CardContent className="p-6">
                    <div className="h-4 bg-muted rounded w-1/3 mb-2"></div>
                    <div className="h-3 bg-muted rounded w-1/2"></div>
                  </CardContent>
                </Card>
              ))}
            </div>
          </div>
        </div>
      </div>
    );
  }

  // Check if current user has permission to access this page
  if (!currentUser || !canViewUsers) {
    return (
      <div className={pageClass}>
        <div className="max-w-4xl mx-auto">
          <Card className="border border-border/60 bg-card">
            <CardContent className="p-8">
              <div className="text-center">
                <Shield className="mx-auto h-12 w-12 text-red-500 dark:text-red-400 mb-4" />
                <h2 className="mt-4 text-lg font-semibold text-foreground">{t('users.accessDenied')}</h2>
                <p className="mt-2 text-muted-foreground">
                  {t('users.accessDeniedMessage')}
                </p>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    );
  }

  // Check if plan allows user management
  if (!canManageUsers) {
    return (
      <div className={pageClass}>
        <div className="max-w-4xl mx-auto">
          <Card className="border border-border/60 bg-card">
            <CardContent className="p-8">
              <div className="text-center">
                <UsersIcon className="mx-auto h-12 w-12 text-amber-500 dark:text-amber-400 mb-4" />
                <h2 className="mt-4 text-lg font-semibold text-foreground">
                  {t('users.upgradeRequired', 'Upgrade Required')}
                </h2>
                <p className="mt-2 text-muted-foreground">
                  {t('users.upgradeDescription', {
                    planName,
                    defaultValue: 'Your current plan ({{planName}}) does not include user management. Upgrade to Plus or Pro to add team members and manage roles.'
                  })}
                </p>
                <Button
                  onClick={() => setLocation('/profile?tab=subscription')}
                  className="mt-6 bg-indigo-600 hover:bg-indigo-700 text-white"
                >
                  {t('users.upgradePlan', 'Upgrade Plan')}
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    );
  }

  const handleCreateUser = (data: CreateUserData) => {
    createUserMutation.mutate(data);
  };

  const handleViewUser = (user: User) => {
    setIsViewMode(true);
    setSelectedUser(user);
    const initialValues = {
      firstName: user.firstName || "",
      lastName: user.lastName || "",
      email: user.email,
      // For view mode, keep the displayed role as the user's current role where possible
      role: (user.role === 'Owner' ? 'Administrator' : (user.role as 'Administrator' | 'Manager' | 'Employee')),
      isActive: user.isActive ?? true,
    };
    editForm.reset(initialValues);
    setInitialEditValues(initialValues);
    setHasUnsavedEditChanges(false);
    setIsEditDialogOpen(true);
  };

  const handleEditUser = (user: User) => {
    if (!canActOnUser(currentUser?.role || '', user.role || '')) {
      // View-only for users at or above your role level
      handleViewUser(user);
      return;
    }
    setIsViewMode(false);
    setSelectedUser(user);
    const initialValues = {
      firstName: user.firstName || "",
      lastName: user.lastName || "",
      email: user.email,
      role: user.role as 'Administrator' | 'Manager' | 'Employee',
      isActive: user.isActive ?? true,
    };
    editForm.reset(initialValues);
    setInitialEditValues(initialValues);
    setHasUnsavedEditChanges(false);
    setIsEditDialogOpen(true);
  };

  const handleUpdateUser = (data: UpdateUserData) => {
    if (selectedUser) {
      updateUserMutation.mutate({ id: selectedUser.id, data });
    }
  };

  const handleDeleteUser = (userId: string) => {
    deleteUserMutation.mutate(userId);
  };

  const handleToggleStatus = (userId: string, isActive: boolean) => {
    toggleStatusMutation.mutate({ userId, isActive });
  };

  // Handle edit dialog close with confirmation
  const handleEditDialogClose = (open: boolean) => {
    // If trying to close and there are unsaved changes, show confirmation
    if (!open && hasUnsavedEditChanges) {
      setShowEditConfirmDialog(true);
      // Don't actually close the dialog yet
      return;
    }

    // If opening or closing without unsaved changes, proceed normally
    setIsEditDialogOpen(open);
    if (!open) {
      setSelectedUser(null);
      setIsViewMode(false);
      setHasUnsavedEditChanges(false);
      setInitialEditValues(null);
      editForm.reset();
    }
  };

  const handleEditConfirmDiscard = () => {
    setShowEditConfirmDialog(false);
    setIsEditDialogOpen(false);
    setSelectedUser(null);
    setIsViewMode(false);
    setHasUnsavedEditChanges(false);
    setInitialEditValues(null);
    editForm.reset();
  };

  // Define columns for the data table (large screens)
  const columns: ColumnDef<User>[] = [
    {
      accessorKey: "user",
      header: t('users.table.user'),
      cell: ({ row }) => {
        const user = row.original;
        const name = user.firstName || user.lastName ? `${user.firstName || ''} ${user.lastName || ''}`.trim() : t('users.table.noName');
        const isOwnerSelf = user.role === 'Owner' && user.id === currentUser?.id;
        return (
          <div className="mu-person flex items-center space-x-3">
            <div className="relative">
              <Avatar className="h-10 w-10">
                <AvatarImage src="" />
                <AvatarFallback className="mu-avatar bg-muted text-muted-foreground text-sm">
                  {getUserInitials(user.firstName || undefined, user.lastName || undefined)}
                </AvatarFallback>
              </Avatar>
              {(!management || user.isActive) && <div className="absolute -bottom-0.5 -right-0.5 h-3 w-3 rounded-full bg-green-500 border-2 border-card" />}
            </div>
            {isOwnerSelf ? (
              <Link href="/profile" className="group" onClick={(e) => e.stopPropagation()}>
                <div>
                  <div className="font-medium text-primary group-hover:underline">
                    {name}
                  </div>
                  <div className="text-sm text-primary/80">{user.email}</div>
                </div>
              </Link>
            ) : (
              <div>
                <div className="font-medium text-foreground">
                  {name}
                </div>
                <div className="text-sm text-muted-foreground">{user.email}</div>
              </div>
            )}
          </div>
        );
      },
    },
    {
      accessorKey: "role",
      header: t('users.table.role'),
      cell: ({ row }) => {
        const role = row.getValue("role") as string;
        const roleStyles = {
          'Owner': 'bg-purple-100 text-purple-700 dark:bg-purple-900/30 dark:text-purple-300',
          'Administrator': 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-300',
          'Manager': 'bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-300',
          'Employee': 'bg-muted text-muted-foreground'
        };
        return (
          <Badge data-role={role} variant="secondary" className={`${roleStyles[role as keyof typeof roleStyles] || 'bg-muted text-muted-foreground'} hover:bg-opacity-80 font-normal border-0`}>
            {t(getRoleTranslationKey(role))}
          </Badge>
        );
      },
      filterFn: (row, id, value) => {
        return value.includes(row.getValue(id));
      },
    },
    {
      accessorKey: "isActive",
      header: t('users.table.status'),
      cell: ({ row }) => {
        const isActive = row.getValue("isActive");
        const user = row.original;
        const isSuspendedByDowngrade = (user as any).suspendedByDowngrade === true;

        if (isActive) {
          return (
            <div className="flex items-center space-x-1.5">
              <UserCheck className="h-4 w-4 text-green-600" />
              <span className="text-green-600 font-medium">{t('users.status.active')}</span>
            </div>
          );
        }

        if (isSuspendedByDowngrade) {
          return (
            <div className="flex items-center space-x-1.5">
              <UserX className="h-4 w-4 text-amber-600" />
              <span className="text-amber-600 font-medium">Suspended (plan limit)</span>
            </div>
          );
        }

        return (
          <div className="flex items-center space-x-1.5">
            <UserX className="h-4 w-4 text-red-600" />
            <span className="text-red-600 font-medium">{t('users.status.inactive')}</span>
          </div>
        );
      },
    },
    {
      accessorKey: "location",
      header: t('users.table.location'),
      cell: ({ row }) => {
        // For now, we'll show a dash as location is not in our schema
        return <span className="text-muted-foreground/70">—</span>;
      },
    },
    {
      accessorKey: "lastLoginAt",
      header: t('users.table.lastLogin'),
      cell: ({ row }) => {
        const lastLogin = row.getValue("lastLoginAt");
        if (!lastLogin) return (
          <div className="flex items-center space-x-1.5 text-muted-foreground">
            <Calendar className="h-4 w-4" />
            <span>{t('users.table.never')}</span>
          </div>
        );
        return (
          <div className="flex items-center space-x-1.5 text-muted-foreground">
            <Calendar className="h-4 w-4" />
            <span>{format(new Date(lastLogin as string), "MMM d, yyyy")}</span>
          </div>
        );
      },
    },
    {
      accessorKey: "createdAt",
      header: t('users.table.joined'),
      cell: ({ row }) => {
        const createdAt = row.getValue("createdAt");
        if (!createdAt) return null;
        return (
          <div className="flex items-center space-x-1.5 text-muted-foreground">
            <Calendar className="h-4 w-4" />
            <span>{format(new Date(createdAt as string), "MMM d, yyyy, h:mm a")}</span>
          </div>
        );
      },
    },
    {
      id: "actions",
      header: t('users.table.actions'),
      cell: ({ row }) => {
        const user = row.original;
        const hasAnyAction = canEditUsers || canDeleteUsers || canToggleStatus;
        if (!hasAnyAction) return null;

        // Current Owner: show profile link + set own password
        if (user.id === currentUser.id && user.role === 'Owner') {
          return (
            <div className="mu-actions flex items-center space-x-2" onClick={(e) => e.stopPropagation()}>
              <Link href="/profile">
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-8 w-8 text-purple-600 hover:text-purple-700 hover:bg-purple-50 dark:text-purple-300 dark:hover:bg-purple-900/20"
                  title="Go to Profile"
                >
                  <UserIcon className="h-4 w-4" />
                </Button>
              </Link>
              {canEditUsers && (
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-8 w-8 text-amber-600 hover:text-amber-700 hover:bg-amber-50 dark:hover:bg-amber-950/20"
                  onClick={() => handleOpenSetPassword(user)}
                  title="Set Password"
                >
                  <KeyRound className="h-4 w-4" />
                </Button>
              )}
            </div>
          );
        }

        // No actions for current non-owner
        if (user.id === currentUser.id) return null;

        // Users at or above your role level are view-only
        if (!canActOnUser(currentUser.role || '', user.role || '')) {
          return (
            <div className="mu-actions flex items-center space-x-2" onClick={(e) => e.stopPropagation()}>
              <Button
                variant="ghost"
                size="icon"
                className="h-8 w-8 text-muted-foreground hover:text-foreground hover:bg-muted/50"
                onClick={() => handleViewUser(user)}
                title="View User"
              >
                <Eye className="h-4 w-4" />
              </Button>
            </div>
          );
        }

        const canSetPassword = canEditUsers && canSetPasswordFor(user.role || '');

        return (
          <div className="mu-actions flex items-center space-x-2" onClick={(e) => e.stopPropagation()}>
            {canEditUsers && (
              <Button
                variant="ghost"
                size="icon"
                className="h-8 w-8 text-blue-600 hover:text-blue-700 hover:bg-blue-50 dark:text-blue-300 dark:hover:bg-blue-900/20"
                title={t("users.actions.editUser")}
                onClick={() => handleEditUser(user)}
              >
                <Edit className="h-4 w-4" />
              </Button>
            )}
            {canSetPassword && (
              <Button
                variant="ghost"
                size="icon"
                className="h-8 w-8 text-amber-600 hover:text-amber-700 hover:bg-amber-50 dark:hover:bg-amber-950/20"
                onClick={() => handleOpenSetPassword(user)}
                title="Set Password"
              >
                <KeyRound className="h-4 w-4" />
              </Button>
            )}
            {canDeleteUsers && (
              <Button
                variant="ghost"
                size="icon"
                className="h-8 w-8 text-red-600 hover:text-red-700 hover:bg-red-50 dark:hover:bg-red-950/20"
                title={t("users.actions.deleteUser")}
                onClick={() => {
                  if (confirm(`Are you sure you want to delete ${user.firstName} ${user.lastName}?`)) {
                    handleDeleteUser(user.id);
                  }
                }}
              >
                <Trash2 className="h-4 w-4" />
              </Button>
            )}
          </div>
        );
      },
    },
  ];


  if (usersLoading && management) {
    return (
      <div className="mg-users" aria-busy="true">
        <UserSummary stats={statsData} limits={limitsData} />
        <div className="h-56 animate-pulse rounded-3xl bg-muted" />
      </div>
    );
  }

  if (usersLoading) {
    return (
      <div className={pageClass}>
        <div className={management ? undefined : "max-w-7xl mx-auto"}>
          <div className="space-y-6">
            <div className="mb-8">
              <div className="flex items-center space-x-4">
                <UsersIcon className="text-blue-600 dark:text-blue-500 w-8 h-8" />
                <div>
                  <h1 className="text-3xl font-bold text-foreground">
                    {t('users.title')}
                  </h1>
                  <p className="text-muted-foreground mt-1">
                    {t('users.subtitle')}
                  </p>
                </div>
              </div>
            </div>
            <div className="grid gap-4">
              {[1, 2, 3].map((i) => (
                <Card key={i} className="animate-pulse border border-border/60 bg-card">
                  <CardContent className="p-6">
                    <div className="h-4 bg-muted rounded w-1/3 mb-2"></div>
                    <div className="h-3 bg-muted rounded w-1/2"></div>
                  </CardContent>
                </Card>
              ))}
            </div>
          </div>
        </div>
      </div>
    );
  }

  const addUser = canCreateUsers && (
    <TooltipProvider>
      <Tooltip>
        <TooltipTrigger asChild>
          <span>
            <Dialog open={isCreateDialogOpen} onOpenChange={setIsCreateDialogOpen}>
              <DialogTrigger asChild>
                <Button
                  disabled={!limits.canAddUser}
                  className="bg-indigo-600 hover:bg-indigo-700 dark:bg-indigo-500 dark:hover:bg-indigo-600"
                >
                  <Plus className="h-4 w-4 mr-2" />
                  {t('users.addUser')}
                </Button>
              </DialogTrigger>
              <DialogContent className={dialogClass}>
                <DialogHeader>
                  <DialogTitle>{t('users.createDialog.title')}</DialogTitle>
                  <DialogDescription>{t('users.createDialog.description')}</DialogDescription>
                </DialogHeader>
                <Form {...createForm}>
                  <form onSubmit={createForm.handleSubmit(handleCreateUser)} className="space-y-4">
                    <div className="grid grid-cols-2 gap-4">
                      <FormField
                        control={createForm.control}
                        name="firstName"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>{t('users.createDialog.firstName')}</FormLabel>
                            <FormControl>
                              <Input {...field} />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                      <FormField
                        control={createForm.control}
                        name="lastName"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>{t('users.createDialog.lastName')}</FormLabel>
                            <FormControl>
                              <Input {...field} />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                    </div>
                    <FormField
                      control={createForm.control}
                      name="email"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>{t('users.createDialog.email')}</FormLabel>
                          <FormControl>
                            <Input type="email" autoComplete="off" {...field} />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <FormField
                      control={createForm.control}
                      name="role"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>{t('users.createDialog.role')}</FormLabel>
                          <Select onValueChange={field.onChange} defaultValue={field.value}>
                            <FormControl>
                              <SelectTrigger>
                                <SelectValue placeholder={t('users.createDialog.selectRole')} />
                              </SelectTrigger>
                            </FormControl>
                            <SelectContent className={management ? 'ct-pop' : undefined}>
                              {assignableRoles.map((role) => (
                                <SelectItem key={role} value={role}>
                                  {t(getRoleTranslationKey(role))}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <FormField
                      control={createForm.control}
                      name="password"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>{t('users.createDialog.password')}</FormLabel>
                          <FormControl>
                            <Input type="password" autoComplete="new-password" {...field} />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <FormField
                      control={createForm.control}
                      name="confirmPassword"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>{t('users.createDialog.confirmPassword')}</FormLabel>
                          <FormControl>
                            <Input type="password" autoComplete="new-password" {...field} />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <FormField
                      control={createForm.control}
                      name="emailVerified"
                      render={({ field }) => (
                        <FormItem className="flex flex-row items-center justify-between rounded-lg border p-4">
                          <div className="space-y-0.5">
                            <FormLabel className="text-base">{t('users.createDialog.emailVerified')}</FormLabel>
                            <div className="text-sm text-muted-foreground">
                              {t('users.createDialog.emailVerifiedDescription')}
                            </div>
                          </div>
                          <FormControl>
                            <Switch checked={field.value ?? true} onCheckedChange={field.onChange} />
                          </FormControl>
                        </FormItem>
                      )}
                    />
                    <DialogFooter>
                      <Button
                        type="submit"
                        disabled={createUserMutation.isPending}
                        className="bg-indigo-600 hover:bg-indigo-700 dark:bg-indigo-500 dark:hover:bg-indigo-600"
                      >
                        {createUserMutation.isPending
                          ? t('users.createDialog.creating')
                          : t('users.createDialog.createUser')}
                      </Button>
                    </DialogFooter>
                  </form>
                </Form>
              </DialogContent>
            </Dialog>
          </span>
        </TooltipTrigger>
        {!limits.canAddUser && (
          <TooltipContent>
            <p>
              {t('users.userLimitReached', {
                current: limits.currentUsers,
                max: limits.maxUsers,
                plan: limits.planName,
              })}
            </p>
          </TooltipContent>
        )}
      </Tooltip>
    </TooltipProvider>
  );

  const userNavigation = (
    <TabsList aria-label={t("users.title")}>
      <TabsTrigger value="users">
        <UsersIcon className="h-4 w-4 mr-2" />
        {t("users.title")}
        {management && <span className="mu-count">{filteredUsers.length}</span>}
      </TabsTrigger>
      {canManageRoles && (
        <TabsTrigger value="roles-permissions">
          <Shield className="h-4 w-4 mr-2" />
          {t("management.tabs.rolesPermissions", "Roles & Permissions")}
        </TabsTrigger>
      )}
    </TabsList>
  );

  return (
    <div className={pageClass}>
      <div className={management ? undefined : "max-w-7xl mx-auto"}>
        {management && <UserSummary stats={statsData} limits={limitsData} />}
        <Tabs value={userTab} onValueChange={setUserTab} className="w-full">
          <div className="mu-toolbar flex items-center justify-between mb-6">
            {userNavigation}
            {management && userTab === "users" && addUser}
          </div>

          <TabsContent value="users">
        <div className="space-y-6">
          {!management && (
            <>
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-lg font-medium">{t('users.title')}</h2>
                  <p className="text-sm text-muted-foreground mt-1">{t('users.subtitle')}</p>
                </div>
                {addUser}
              </div>
          <div className="grid grid-cols-1 md:grid-cols-4 gap-6 mb-8">
            <Card className="border border-border/60 bg-card transition-all duration-300">
              <CardContent className="p-6">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm font-medium text-muted-foreground">{t('users.stats.totalUsers')}</p>
                    <p className="text-2xl font-bold text-foreground">{stats.totalUsers}</p>
                  </div>
                  <UsersIcon className="text-blue-500 w-8 h-8" />
                </div>
                <p className="text-xs text-muted-foreground mt-2">{t('users.stats.acrossAllRoles')}</p>
              </CardContent>
            </Card>

            <Card className="border border-border/60 bg-card transition-all duration-300">
              <CardContent className="p-6">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm font-medium text-muted-foreground">{t('users.stats.activeUsers')}</p>
                    <p className="text-2xl font-bold text-foreground">{stats.activeUsers}</p>
                  </div>
                  <UserCheck className="text-green-500 w-8 h-8" />
                </div>
                <p className="text-xs text-muted-foreground mt-2">
                  {stats.totalUsers > 0 ? Math.round((stats.activeUsers / stats.totalUsers) * 100) : 0}% {t('users.stats.ofTotalUsers')}
                </p>
              </CardContent>
            </Card>

            <Card className="border border-border/60 bg-card transition-all duration-300">
              <CardContent className="p-6">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm font-medium text-muted-foreground">{t('users.stats.roles')}</p>
                    <p className="text-2xl font-bold text-foreground">{Object.keys(stats.usersByRole).length}</p>
                  </div>
                  <Shield className="text-purple-500 w-8 h-8" />
                </div>
                <p className="text-xs text-muted-foreground mt-2">{t('users.stats.differentRoles')}</p>
              </CardContent>
            </Card>

            <Card className="border border-border/60 bg-card transition-all duration-300">
              <CardContent className="p-6">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm font-medium text-muted-foreground">{t('users.stats.planLimits')}</p>
                    <p className="text-2xl font-bold text-foreground">
                      {limits.currentUsers}{limits.maxUsers ? `/${limits.maxUsers}` : ''}
                    </p>
                  </div>
                  <UsersIcon className="text-orange-500 w-8 h-8" />
                </div>
                <p className="text-xs text-muted-foreground mt-2">
                  {limits.planName} {limits.maxUsers ? `(${limits.maxUsers - limits.currentUsers} ${t('users.stats.remaining')})` : `(${t('users.stats.unlimited')})`}
                </p>
              </CardContent>
            </Card>
          </div>
            </>
          )}

          {/* Filters */}
          <div className="mu-filters flex flex-col sm:flex-row gap-4 mb-6">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-muted-foreground h-4 w-4" />
              <Input
                aria-label={t('users.filters.searchPlaceholder')}
                placeholder={t('users.filters.searchPlaceholder')}
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="pl-10 pr-10"
              />
              {management && isSearching && !searchTerm && <Loader2 className="absolute right-4 top-3 h-4 w-4 animate-spin text-muted-foreground" />}
              {searchTerm && (
                <button
                  type="button"
                  aria-label={t("emailContacts.filters.clear")}
                  onClick={() => setSearchTerm("")}
                  className="absolute right-3 top-1/2 transform -translate-y-1/2 text-muted-foreground hover:text-foreground h-4 w-4"
                >
                  <X className="h-4 w-4" />
                </button>
              )}
            </div>
            <Select value={management ? roleFilter || "all" : roleFilter} onValueChange={(value) => setRoleFilter(value === "all" ? "" : value as UserRole)}>
              <SelectTrigger className="w-full sm:w-[180px]" aria-label={t('users.filters.filterByRole')}>
                <SelectValue placeholder={t('users.filters.filterByRole')} />
              </SelectTrigger>
              <SelectContent className={management ? "ct-pop" : undefined}>
                <SelectItem value="all">{t('users.filters.allRoles')}</SelectItem>
                {userRoles.map((role) => (
                  <SelectItem key={role} value={role}>
                    {t(getRoleTranslationKey(role))}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select value={management ? statusFilter || "all" : statusFilter} onValueChange={(value) => {
              setStatusFilter(value === "all" ? "" : value as "active" | "inactive");
              if (management && value === "inactive") setShowInactive(true);
            }}>
              <SelectTrigger className="w-full sm:w-[180px]" aria-label={t('users.filters.filterByStatus')}>
                <SelectValue placeholder={t('users.filters.filterByStatus')} />
              </SelectTrigger>
              <SelectContent className={management ? "ct-pop" : undefined}>
                <SelectItem value="all">{t('users.filters.allStatus')}</SelectItem>
                <SelectItem value="active">{t('users.filters.active')}</SelectItem>
                <SelectItem value="inactive">{t('users.filters.inactive')}</SelectItem>
              </SelectContent>
            </Select>
            <div className="flex items-center space-x-2">
              <Switch
                id="show-inactive"
                checked={showInactive}
                onCheckedChange={(checked) => {
                  setShowInactive(checked);
                  if (management && !checked && statusFilter === "inactive") setStatusFilter("");
                }}
              />
              <label htmlFor="show-inactive" className="text-sm font-medium">
                {t('users.filters.showInactive')}
              </label>
            </div>
          </div>

          {/* Responsive Users Layout */}
          <div className="rounded-lg">
            {/* Table View for Large Screens */}
            <div className="mu-table hidden lg:block">
              <DataTable
                columns={management ? columns.filter(column => !("accessorKey" in column) || column.accessorKey !== "location") : columns}
                data={filteredUsers}
                showPagination={!management || filteredUsers.length > 10}
                pageSize={10}
                showColumnVisibility={false}
                onRowClick={(user) => setPanelUser(user)}
              />
            </div>

            {/* Card View for Tablets and Smaller */}
            <div className="lg:hidden">
              {filteredUsers.length === 0 ? (
                <div className="flex flex-col items-center gap-2 text-muted-foreground py-12">
                  <UsersIcon className="h-8 w-8" />
                  <p>No users found</p>
                  {(searchTerm || roleFilter || statusFilter) && (
                    <p className="text-sm">Try adjusting your filters</p>
                  )}
                </div>
              ) : (
                <div className="mu-cards grid grid-cols-1 md:grid-cols-2 gap-4 p-4">
                  {filteredUsers.map((user: User) => (
                    <Card
                      key={user.id}
                      className="border-border/60 bg-card transition-all duration-300 hover:border-primary/40"
                      data-testid={`card-user-${user.id}`}
                    >
                      <CardContent className="p-4">
                        {/* User Header */}
                        <div className="mu-card-head flex items-start justify-between mb-4">
                          <div
                            className="flex items-center gap-3 flex-1 cursor-pointer"
                            onClick={() => setPanelUser(user)}
                          >
                            <div className="relative">
                              <Avatar className="h-12 w-12">
                                <AvatarImage src="" />
                                <AvatarFallback className="mu-avatar bg-primary/10 text-primary text-sm font-medium">
                                  {getUserInitials(user.firstName || undefined, user.lastName || undefined)}
                                </AvatarFallback>
                              </Avatar>
                              {user.isActive && (
                                <div className="absolute -bottom-0.5 -right-0.5 h-3 w-3 rounded-full bg-green-500 border-2 border-card"></div>
                              )}
                            </div>
                            <div className="flex-1 min-w-0">
                              <h3 className="font-medium text-foreground truncate" data-testid={`text-user-name-card-${user.id}`}>
                                {user.role === 'Owner' && user.id === currentUser.id ? (
                                  <Link href="/profile" className="text-primary hover:underline" onClick={(e) => e.stopPropagation()}>
                                    {user.firstName || user.lastName ? `${user.firstName || ''} ${user.lastName || ''}`.trim() : 'No name'}
                                  </Link>
                                ) : (
                                  user.firstName || user.lastName ? `${user.firstName || ''} ${user.lastName || ''}`.trim() : 'No name'
                                )}
                              </h3>
                              <p className="text-sm text-muted-foreground truncate" data-testid={`text-user-email-card-${user.id}`}>
                                {user.role === 'Owner' && user.id === currentUser.id ? (
                                  <Link href="/profile" className="text-primary/80 hover:text-primary hover:underline" onClick={(e) => e.stopPropagation()}>{user.email}</Link>
                                ) : (
                                  user.email
                                )}
                              </p>
                            </div>
                          </div>

                          {/* Actions */}
                          {(canEditUsers || canDeleteUsers || canToggleStatus) && (
                            <div className="mu-actions flex items-center gap-1">
                              {user.id === currentUser.id && user.role === 'Owner' ? (
                                <>
                                  <Link href="/profile">
                                    <Button
                                      variant="ghost"
                                      size="icon"
                                      className="h-8 w-8 text-purple-600 hover:text-purple-700 hover:bg-purple-50 dark:text-purple-300 dark:hover:bg-purple-900/20"
                                      data-testid={`button-profile-owner-card-${user.id}`}
                                      title="Go to Profile"
                                    >
                                      <UserIcon className="h-4 w-4" />
                                    </Button>
                                  </Link>
                                  {canEditUsers && (
                                    <Button
                                      variant="ghost"
                                      size="icon"
                                      className="h-8 w-8 text-amber-600 hover:text-amber-700 hover:bg-amber-50 dark:hover:bg-amber-950/20"
                                      onClick={() => handleOpenSetPassword(user)}
                                      title="Set Password"
                                    >
                                      <KeyRound className="h-4 w-4" />
                                    </Button>
                                  )}
                                </>
                              ) : !canActOnUser(currentUser.role || '', user.role || '') ? (
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  className="h-8 w-8 text-muted-foreground hover:text-foreground hover:bg-muted/50"
                                  onClick={() => handleViewUser(user)}
                                  title={t("users.actions.viewUser")}
                                  data-testid={`button-view-user-card-${user.id}`}
                                >
                                  <Eye className="h-4 w-4" />
                                </Button>
                              ) : user.id !== currentUser.id ? (
                                <>
                                  {canEditUsers && (
                                    <Button
                                      variant="ghost"
                                      size="icon"
                                      className="h-8 w-8 text-blue-600 hover:text-blue-700 hover:bg-blue-50 dark:text-blue-300 dark:hover:bg-blue-900/20"
                                      onClick={() => handleEditUser(user)}
                                      title={t("users.actions.editUser")}
                                      data-testid={`button-edit-user-card-${user.id}`}
                                    >
                                      <Edit className="h-4 w-4" />
                                    </Button>
                                  )}
                                  {canEditUsers && canSetPasswordFor(user.role || '') && (
                                    <Button
                                      variant="ghost"
                                      size="icon"
                                      className="h-8 w-8 text-amber-600 hover:text-amber-700 hover:bg-amber-50 dark:hover:bg-amber-950/20"
                                      onClick={() => handleOpenSetPassword(user)}
                                      title="Set Password"
                                    >
                                      <KeyRound className="h-4 w-4" />
                                    </Button>
                                  )}
                                  {canDeleteUsers && (
                                    <AlertDialog>
                                      <AlertDialogTrigger asChild>
                                        <Button
                                          variant="ghost"
                                          size="icon"
                                          className="h-8 w-8 text-red-600 hover:text-red-700 hover:bg-red-50 dark:hover:bg-red-950/20"
                                          title={t("users.actions.deleteUser")}
                                          data-testid={`button-delete-user-card-${user.id}`}
                                        >
                                          <Trash2 className="h-4 w-4" />
                                        </Button>
                                      </AlertDialogTrigger>
                                      <AlertDialogContent className={management ? "mu-dialog" : undefined}>
                                        <AlertDialogHeader>
                                          <AlertDialogTitle>Delete User</AlertDialogTitle>
                                          <AlertDialogDescription>
                                            Are you sure you want to delete {user.firstName} {user.lastName}? This action cannot be undone.
                                          </AlertDialogDescription>
                                        </AlertDialogHeader>
                                        <AlertDialogFooter>
                                          <AlertDialogCancel>Cancel</AlertDialogCancel>
                                          <AlertDialogAction
                                            onClick={() => handleDeleteUser(user.id)}
                                            className="bg-red-600 hover:bg-red-700"
                                          >
                                            Delete
                                          </AlertDialogAction>
                                        </AlertDialogFooter>
                                      </AlertDialogContent>
                                    </AlertDialog>
                                  )}
                                </>
                              ) : null}
                            </div>
                          )}
                        </div>

                        {/* User Details */}
                        <div className="mu-card-details space-y-3">
                          {/* Role and Status Row */}
                          <div className="flex items-center justify-between">
                            <div>
                              <span className="text-xs font-medium text-muted-foreground uppercase tracking-wide block mb-1">{t('users.cardView.role')}</span>
                              <Badge
                                variant="secondary"
                                data-role={user.role}
                                className={`${user.role === 'Owner' ? 'bg-purple-100 text-purple-700 dark:bg-purple-900/20 dark:text-purple-400' :
                                    user.role === 'Administrator' ? 'bg-red-100 text-red-700 dark:bg-red-900/20 dark:text-red-400' :
                                      user.role === 'Manager' ? 'bg-blue-100 text-blue-700 dark:bg-blue-900/20 dark:text-blue-400' :
                                        'bg-muted text-muted-foreground'
                                  } hover:bg-opacity-80 font-normal border-0`}
                                data-testid={`badge-role-card-${user.id}`}
                              >
                                {t(getRoleTranslationKey(user.role || ''))}
                              </Badge>
                            </div>
                            <div>
                              <span className="text-xs font-medium text-muted-foreground uppercase tracking-wide block mb-1">Status</span>
                              {user.isActive ? (
                                <div className="flex items-center space-x-1.5" data-testid={`status-active-card-${user.id}`}>
                                  <UserCheck className="h-4 w-4 text-green-600" />
                                  <span className="text-green-600 font-medium text-sm">Active</span>
                                </div>
                              ) : (user as any).suspendedByDowngrade ? (
                                <div className="flex items-center space-x-1.5" data-testid={`status-suspended-card-${user.id}`}>
                                  <UserX className="h-4 w-4 text-amber-600" />
                                  <span className="text-amber-600 font-medium text-sm">Suspended (plan limit)</span>
                                </div>
                              ) : (
                                <div className="flex items-center space-x-1.5" data-testid={`status-inactive-card-${user.id}`}>
                                  <UserX className="h-4 w-4 text-red-600" />
                                  <span className="text-red-600 font-medium text-sm">Inactive</span>
                                </div>
                              )}
                            </div>
                          </div>

                          {/* Last Login */}
                          <div>
                            <span className="text-xs font-medium text-muted-foreground uppercase tracking-wide block mb-1">Last Login</span>
                            {user.lastLoginAt ? (
                              <div className="flex items-center space-x-1.5 text-muted-foreground" data-testid={`text-last-login-card-${user.id}`}>
                                <Calendar className="h-4 w-4" />
                                <span className="text-sm">{format(new Date(user.lastLoginAt), "MMM d, yyyy")}</span>
                              </div>
                            ) : (
                              <div className="flex items-center space-x-1.5 text-muted-foreground" data-testid={`text-never-logged-in-card-${user.id}`}>
                                <Calendar className="h-4 w-4" />
                                <span className="text-sm">Never</span>
                              </div>
                            )}
                          </div>

                          {/* Joined Date */}
                          <div>
                            <span className="text-xs font-medium text-muted-foreground uppercase tracking-wide block mb-1">Joined</span>
                            {user.createdAt ? (
                              <div className="flex items-center space-x-1.5 text-muted-foreground" data-testid={`text-joined-date-card-${user.id}`}>
                                <Calendar className="h-4 w-4" />
                                <span className="text-sm">{format(new Date(user.createdAt), "MMM d, yyyy")}</span>
                              </div>
                            ) : (
                              <span className="text-sm text-muted-foreground">—</span>
                            )}
                          </div>

                          {/* Status Toggle */}
                          {canToggleStatus && user.id !== currentUser.id && canActOnUser(currentUser.role || '', user.role || '') && (
                            <div className="pt-2 border-t border-border">
                              <div className="flex items-center justify-between">
                                <span className="text-xs font-medium text-muted-foreground uppercase tracking-wide">Account Status</span>
                                <Switch
                                  aria-label={t("users.table.status")}
                                  checked={user.isActive ?? true}
                                  onCheckedChange={(checked) => handleToggleStatus(user.id, checked)}
                                  disabled={toggleStatusMutation.isPending}
                                  data-testid={`switch-status-card-${user.id}`}
                                />
                              </div>
                            </div>
                          )}
                        </div>
                      </CardContent>
                    </Card>
                  ))}
                </div>
              )}
            </div>
          </div>

          <Sheet open={!!panelUser} onOpenChange={(open) => !open && setPanelUser(null)}>
            <SheetContent side="right" className={`${management ? "mu-sheet " : ""}w-full sm:max-w-md overflow-y-auto p-0 border-l border-border/40 shadow-2xl`}>
              {panelUser && (
                <div className="flex flex-col h-full">
                  {/* Header Area with Subtle Gradient/Background */}
                  <div className="relative bg-gradient-to-b from-primary/5 to-transparent px-6 pt-12 pb-8 border-b border-border/40">
                    <SheetHeader className="text-left">
                      <div className="flex flex-col items-center gap-4 text-center">
                        <div className="relative">
                          <Avatar className="mu-profile-avatar h-24 w-24 ring-4 ring-background shadow-xl">
                            <AvatarImage src={panelUser.image || ""} />
                            <AvatarFallback className="bg-primary/10 text-primary text-3xl font-bold">
                              {getUserInitials(panelUser.firstName || undefined, panelUser.lastName || undefined)}
                            </AvatarFallback>
                          </Avatar>
                          {panelUser.isActive && (
                            <div className="absolute bottom-1 right-1 h-5 w-5 rounded-full bg-green-500 border-4 border-background shadow-sm"></div>
                          )}
                        </div>
                        <div className="space-y-1.5">
                          <SheetTitle className="text-2xl font-semibold tracking-tight">
                            {panelUser.firstName || panelUser.lastName
                              ? `${panelUser.firstName || ''} ${panelUser.lastName || ''}`.trim()
                              : t('users.table.noName')}
                          </SheetTitle>
                          <SheetDescription className="text-base font-medium text-muted-foreground">
                            {panelUser.email}
                          </SheetDescription>
                        </div>
                        
                        {/* Quick Status & Role Badges */}
                        <div className="flex items-center justify-center gap-2 mt-3">
                          <Badge
                            variant="secondary"
                            className={`px-3 py-1 text-xs font-medium rounded-full ${
                              panelUser.role === 'Owner'
                                ? 'bg-purple-100 text-purple-700 dark:bg-purple-900/30 dark:text-purple-300'
                                : panelUser.role === 'Administrator'
                                ? 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-300'
                                : panelUser.role === 'Manager'
                                ? 'bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-300'
                                : 'bg-muted text-muted-foreground'
                            } border-0 shadow-sm`}
                          >
                            {t(getRoleTranslationKey(panelUser.role || ''))}
                          </Badge>
                          {panelUser.isActive ? (
                            <Badge variant="secondary" className="px-3 py-1 bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-300 border-0 rounded-full font-medium shadow-sm">
                              {t('users.status.active')}
                            </Badge>
                          ) : (panelUser as any).suspendedByDowngrade ? (
                            <Badge variant="secondary" className="px-3 py-1 bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-300 border-0 rounded-full font-medium shadow-sm">
                              Suspended
                            </Badge>
                          ) : (
                            <Badge variant="secondary" className="px-3 py-1 bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-300 border-0 rounded-full font-medium shadow-sm">
                              {t('users.status.inactive')}
                            </Badge>
                          )}
                        </div>
                      </div>
                    </SheetHeader>
                  </div>

                  {/* Scrollable Content */}
                  <div className="flex-1 overflow-y-auto px-6 py-6 space-y-8">
                    
                    {/* Contact & Identity Section */}
                    <div className="space-y-4">
                      <h4 className="text-xs font-semibold text-foreground/60 uppercase tracking-wider">Contact Information</h4>
                      <div className="grid gap-4 p-5 rounded-2xl bg-card border border-border/40 shadow-sm transition-all hover:shadow-md">
                        <div className="flex items-center gap-4">
                          <div className="flex items-center justify-center h-10 w-10 rounded-full bg-primary/10 text-primary shrink-0">
                            <Mail className="h-5 w-5" />
                          </div>
                          <div className="flex-1 min-w-0">
                            <p className="text-xs font-medium text-muted-foreground mb-0.5">Email Address</p>
                            <p className="text-sm font-medium text-foreground truncate">{panelUser.email}</p>
                          </div>
                          {panelUser.emailVerified ? (
                            <TooltipProvider><Tooltip><TooltipTrigger><CheckCircle2 className="h-5 w-5 text-green-500" /></TooltipTrigger><TooltipContent>Verified</TooltipContent></Tooltip></TooltipProvider>
                          ) : (
                            <TooltipProvider><Tooltip><TooltipTrigger><AlertTriangle className="h-5 w-5 text-amber-500" /></TooltipTrigger><TooltipContent>Unverified</TooltipContent></Tooltip></TooltipProvider>
                          )}
                        </div>
                        <div className="h-px bg-border/40 ml-[3.25rem]" />
                        <div className="flex items-center gap-4">
                          <div className="flex items-center justify-center h-10 w-10 rounded-full bg-primary/10 text-primary shrink-0">
                            <UserIcon className="h-5 w-5" />
                          </div>
                          <div className="flex-1 min-w-0">
                            <p className="text-xs font-medium text-muted-foreground mb-0.5">Full Name</p>
                            <p className="text-sm font-medium text-foreground">
                                {panelUser.firstName || panelUser.lastName
                                  ? `${panelUser.firstName || ''} ${panelUser.lastName || ''}`.trim()
                                  : 'Not provided'}
                            </p>
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* Activity Section */}
                    <div className="space-y-3">
                      <h4 className="text-xs font-semibold text-foreground/60 uppercase tracking-wider">Activity & History</h4>
                      {(() => {
                        type TimelineEvent = {
                          key: string;
                          date: Date;
                          title: string;
                          description: string;
                          icon: typeof Clock;
                          dotClass: string;
                          iconClass: string;
                          lineClass: string;
                        };
                        const events: TimelineEvent[] = [];
                        if (panelUser.lastLoginAt) {
                          const d = new Date(panelUser.lastLoginAt);
                          events.push({
                            key: 'last-login',
                            date: d,
                            title: 'Last Login',
                            description: `Signed in on ${format(d, 'MMM d, yyyy')} at ${format(d, 'h:mm a')}.`,
                            icon: Clock,
                            dotClass: 'bg-blue-500/15',
                            iconClass: 'text-blue-500',
                            lineClass: 'bg-blue-500',
                          });
                        }
                        if (panelUser.updatedAt && panelUser.createdAt && new Date(panelUser.updatedAt).getTime() - new Date(panelUser.createdAt).getTime() > 60_000) {
                          const d = new Date(panelUser.updatedAt);
                          events.push({
                            key: 'updated',
                            date: d,
                            title: 'Profile Updated',
                            description: `Account details were last updated on ${format(d, 'MMM d, yyyy')}.`,
                            icon: Edit,
                            dotClass: 'bg-amber-500/15',
                            iconClass: 'text-amber-500',
                            lineClass: 'bg-amber-500',
                          });
                        }
                        if (panelUser.createdAt) {
                          const d = new Date(panelUser.createdAt);
                          events.push({
                            key: 'created',
                            date: d,
                            title: 'Account Created',
                            description: `User profile was created on ${format(d, 'MMMM d, yyyy')}.`,
                            icon: UserCheck,
                            dotClass: 'bg-purple-500/15',
                            iconClass: 'text-purple-500',
                            lineClass: 'bg-purple-500',
                          });
                        }
                        events.sort((a, b) => b.date.getTime() - a.date.getTime());

                        if (events.length === 0) {
                          return (
                            <div className="p-5 rounded-2xl bg-card border border-border/40 shadow-sm">
                              <div className="flex items-center gap-2 text-xs text-muted-foreground">
                                <Clock className="h-3.5 w-3.5" />
                                <span>No activity recorded yet.</span>
                              </div>
                            </div>
                          );
                        }

                        return (
                          <div className="p-5 rounded-2xl bg-card border border-border/40 shadow-sm">
                            <ol className="relative">
                              {events.map((event, idx) => {
                                const Icon = event.icon;
                                const isLast = idx === events.length - 1;
                                return (
                                  <li key={event.key} className="relative pl-10 pb-5 last:pb-0">
                                    {!isLast && (
                                      <span
                                        aria-hidden="true"
                                        className="absolute left-[11px] top-7 bottom-0 w-px bg-border"
                                      />
                                    )}
                                    <span
                                      className={`absolute left-0 top-0.5 flex h-6 w-6 items-center justify-center rounded-full ring-4 ring-card ${event.dotClass} ${event.iconClass}`}
                                    >
                                      <Icon className="h-3 w-3" />
                                    </span>
                                    <div className="flex items-baseline justify-between gap-3">
                                      <p className="text-sm font-semibold text-foreground">{event.title}</p>
                                      <time
                                        dateTime={event.date.toISOString()}
                                        className="text-[10px] font-medium uppercase tracking-wider text-muted-foreground whitespace-nowrap"
                                      >
                                        {formatDistanceToNow(event.date, { addSuffix: true })}
                                      </time>
                                    </div>
                                    <p className="text-xs text-muted-foreground mt-1 leading-relaxed">
                                      {event.description}
                                    </p>
                                  </li>
                                );
                              })}
                            </ol>
                          </div>
                        );
                      })()}
                    </div>

                    {/* System Info Section */}
                    <div className="space-y-4">
                      <h4 className="text-xs font-semibold text-foreground/60 uppercase tracking-wider">System Info</h4>
                      <div className="grid gap-3 p-5 rounded-2xl bg-muted/30 border border-border/40">
                        <div className="flex flex-col gap-1.5">
                          <div className="flex items-center gap-2">
                            <Hash className="h-3.5 w-3.5 text-muted-foreground" />
                            <p className="text-xs font-medium text-muted-foreground">User ID</p>
                          </div>
                          <p className="text-xs font-mono text-foreground/80 bg-background/80 p-2 rounded-md border border-border/40 break-all">{panelUser.id}</p>
                        </div>
                        {(panelUser as any).tenantId && (
                          <div className="flex flex-col gap-1.5 mt-2">
                            <div className="flex items-center gap-2">
                              <Hash className="h-3.5 w-3.5 text-muted-foreground" />
                              <p className="text-xs font-medium text-muted-foreground">Tenant ID</p>
                            </div>
                            <p className="text-xs font-mono text-foreground/80 bg-background/80 p-2 rounded-md border border-border/40 break-all">{(panelUser as any).tenantId}</p>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Footer Actions (Sticky) */}
                  {panelUser.id !== currentUser.id && canActOnUser(currentUser.role || '', panelUser.role || '') && (
                    <div className="p-6 border-t border-border/40 bg-card/80 backdrop-blur-sm mt-auto">
                      <div className="flex gap-3">
                        {canEditUsers && (
                          <Button
                            className="mu-edit-profile flex-1 shadow-sm transition-all bg-primary hover:bg-primary/90 text-primary-foreground h-11"
                            onClick={() => {
                              const u = panelUser;
                              setPanelUser(null);
                              handleEditUser(u);
                            }}
                          >
                            <Edit className="h-4 w-4 mr-2" />
                            Edit Profile
                          </Button>
                        )}
                        {canEditUsers && canSetPasswordFor(panelUser.role || '') && (
                          <Button
                            variant="outline"
                            className="shadow-sm transition-all h-11 px-4"
                            onClick={() => {
                              const u = panelUser;
                              setPanelUser(null);
                              handleOpenSetPassword(u);
                            }}
                            title="Set Password"
                          >
                            <KeyRound className="h-4 w-4" />
                          </Button>
                        )}
                        {canDeleteUsers && (
                          <Button
                            variant="destructive"
                            className="shadow-sm transition-all bg-red-600 hover:bg-red-700 h-11 px-4"
                            onClick={() => {
                              if (confirm(`Are you sure you want to delete ${panelUser.firstName} ${panelUser.lastName}?`)) {
                                handleDeleteUser(panelUser.id);
                                setPanelUser(null);
                              }
                            }}
                            title="Delete User"
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </SheetContent>
          </Sheet>

          {/* Edit User Dialog */}
          <Dialog open={isEditDialogOpen} onOpenChange={handleEditDialogClose}>
            <DialogContent className={dialogClass}>
              <DialogHeader>
                <DialogTitle>{isViewMode ? 'View User' : 'Edit User'}</DialogTitle>
                <DialogDescription>
                  {isViewMode ? 'View user information.' : 'Update user information and permissions.'}
                </DialogDescription>
              </DialogHeader>
              <Form {...editForm}>
                <form onSubmit={editForm.handleSubmit(handleUpdateUser)} className="space-y-4">
                  <div className="grid grid-cols-2 gap-4">
                    <FormField
                      control={editForm.control}
                      name="firstName"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>First Name</FormLabel>
                          <FormControl>
                            <Input {...field} disabled={isViewMode} />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <FormField
                      control={editForm.control}
                      name="lastName"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Last Name</FormLabel>
                          <FormControl>
                            <Input {...field} disabled={isViewMode} />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </div>
                  <FormField
                    control={editForm.control}
                    name="email"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Email</FormLabel>
                        <FormControl>
                          <Input type="email" {...field} disabled={isViewMode} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={editForm.control}
                    name="role"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Role</FormLabel>
                        {isViewMode && selectedUser?.role === 'Owner' ? (
                          <FormControl>
                            <Input value="Owner" disabled />
                          </FormControl>
                        ) : (
                          <Select onValueChange={field.onChange} value={field.value}>
                            <FormControl>
                              <SelectTrigger disabled={isViewMode || !canManageRoles}>
                                <SelectValue placeholder="Select a role" />
                              </SelectTrigger>
                            </FormControl>
                            <SelectContent className={management ? "ct-pop" : undefined}>
                              {assignableRoles.map((role) => (
                                <SelectItem key={role} value={role}>
                                  {t(getRoleTranslationKey(role))}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        )}
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={editForm.control}
                    name="isActive"
                    render={({ field }) => (
                      <FormItem className="flex flex-row items-center justify-between rounded-lg border p-4">
                        <div className="space-y-0.5">
                          <FormLabel className="text-base">Active Status</FormLabel>
                          <div className="text-sm text-muted-foreground">
                            Enable or disable this user account
                          </div>
                        </div>
                        <FormControl>
                          <Switch
                            checked={field.value ?? true}
                            onCheckedChange={field.onChange}
                            disabled={isViewMode || !canToggleStatus}
                          />
                        </FormControl>
                      </FormItem>
                    )}
                  />
                  {!isViewMode && (
                    <DialogFooter>
                      <Button
                        type="submit"
                        disabled={updateUserMutation.isPending}
                        className="bg-indigo-600 hover:bg-indigo-700 dark:bg-indigo-500 dark:hover:bg-indigo-600"
                      >
                        {updateUserMutation.isPending ? "Updating..." : "Update User"}
                      </Button>
                    </DialogFooter>
                  )}
                </form>
              </Form>
            </DialogContent>
          </Dialog>

          {/* Set Password Dialog */}
          <Dialog open={isSetPasswordDialogOpen} onOpenChange={(open) => {
            if (!open) {
              setIsSetPasswordDialogOpen(false);
              setSetPasswordUser(null);
              setNewPassword("");
              setConfirmNewPassword("");
              setShowNewPassword(false);
              setShowConfirmNewPassword(false);
              setPasswordConfirmed(false);
            }
          }}>
            <DialogContent className={dialogClass}>
              <DialogHeader>
                <DialogTitle>Set Password</DialogTitle>
                <DialogDescription>
                  Set a new password for {setPasswordUser?.firstName} {setPasswordUser?.lastName} ({setPasswordUser?.email})
                </DialogDescription>
              </DialogHeader>

              {!passwordConfirmed ? (
                <div className="space-y-4">
                  <div className="flex items-start gap-3 rounded-lg border border-amber-200 bg-amber-50 dark:border-amber-800 dark:bg-amber-950/50 p-4">
                    <AlertTriangle className="h-5 w-5 text-amber-600 dark:text-amber-400 mt-0.5 shrink-0" />
                    <div className="space-y-1">
                      <p className="text-sm font-medium text-amber-800 dark:text-amber-200">
                        This will replace the current password
                      </p>
                      <p className="text-sm text-amber-700 dark:text-amber-300">
                        The user's existing password will be permanently replaced. They will need to use the new password to log in. All active sessions for this user will be terminated.
                      </p>
                    </div>
                  </div>
                  <DialogFooter>
                    <Button variant="outline" onClick={() => setIsSetPasswordDialogOpen(false)}>
                      Cancel
                    </Button>
                    <Button
                      onClick={() => setPasswordConfirmed(true)}
                      className="bg-amber-600 hover:bg-amber-700 text-white"
                    >
                      I understand, continue
                    </Button>
                  </DialogFooter>
                </div>
              ) : (
                <div className="space-y-4">
                  <div className="space-y-2">
                    <label className="text-sm font-medium">New Password</label>
                    <div className="relative">
                      <Input
                        type={showNewPassword ? "text" : "password"}
                        value={newPassword}
                        onChange={(e) => setNewPassword(e.target.value)}
                        placeholder="Enter new password"
                      />
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="absolute right-0 top-0 h-full px-3 hover:bg-transparent"
                        onClick={() => setShowNewPassword(!showNewPassword)}
                      >
                        {showNewPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                      </Button>
                    </div>
                    {newPassword && !isPasswordValid && (
                      <p className="text-xs text-red-500">
                        Password must be at least 8 characters with uppercase, lowercase, and a number.
                      </p>
                    )}
                  </div>
                  <div className="space-y-2">
                    <label className="text-sm font-medium">Confirm Password</label>
                    <div className="relative">
                      <Input
                        type={showConfirmNewPassword ? "text" : "password"}
                        value={confirmNewPassword}
                        onChange={(e) => setConfirmNewPassword(e.target.value)}
                        placeholder="Confirm new password"
                      />
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="absolute right-0 top-0 h-full px-3 hover:bg-transparent"
                        onClick={() => setShowConfirmNewPassword(!showConfirmNewPassword)}
                      >
                        {showConfirmNewPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                      </Button>
                    </div>
                    {confirmNewPassword && !doPasswordsMatch && (
                      <p className="text-xs text-red-500">Passwords do not match.</p>
                    )}
                  </div>
                  <DialogFooter>
                    <Button variant="outline" onClick={() => setPasswordConfirmed(false)}>
                      Back
                    </Button>
                    <Button
                      onClick={handleSetPassword}
                      disabled={!isPasswordValid || !doPasswordsMatch || setPasswordMutation.isPending}
                      className="bg-indigo-600 hover:bg-indigo-700 dark:bg-indigo-500 dark:hover:bg-indigo-600"
                    >
                      {setPasswordMutation.isPending ? "Setting..." : "Set Password"}
                    </Button>
                  </DialogFooter>
                </div>
              )}
            </DialogContent>
          </Dialog>

          {/* Confirmation Dialog for Unsaved Changes */}
          <AlertDialog open={showEditConfirmDialog} onOpenChange={setShowEditConfirmDialog}>
            <AlertDialogContent className={management ? "mu-dialog" : undefined}>
              <AlertDialogHeader>
                <AlertDialogTitle>Unsaved Changes</AlertDialogTitle>
                <AlertDialogDescription>
                  You have unsaved changes. Are you sure you want to discard them?
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>Cancel</AlertDialogCancel>
                <AlertDialogAction onClick={handleEditConfirmDiscard}>
                  Discard Changes
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        </div>
          </TabsContent>

          {canManageRoles && (
            <TabsContent value="roles-permissions">
              <ManagementRolesPermissions management={management} />
            </TabsContent>
          )}
        </Tabs>
      </div>
    </div>
  );
}
