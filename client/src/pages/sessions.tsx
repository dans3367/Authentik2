import { useEffect } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
// Note: authManager removed - Better Auth handles authentication
import { useReduxAuth } from "@/hooks/useReduxAuth";
import { useSession } from "@/lib/betterAuthClient";
import { apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { useRefreshCooldown } from "@/hooks/useRefreshCooldown";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { AlertTriangle, Clock, Globe, Loader2, LogOut, MapPin, Monitor, RefreshCw, ShieldCheck, Smartphone, Tablet } from "lucide-react";
import { formatDistanceToNow } from "date-fns";
import { useLocation } from "wouter";
import { TaskyPage } from "@/components/TaskyPage";
import { SessionsIllustration } from "@/components/tasky-illustrations";
import "./sessions.css";

interface Session {
  id: string;
  deviceId: string;
  deviceName: string;
  ipAddress: string;
  userAgent?: string;
  location?: string;
  isCurrent: boolean;
  createdAt: string;
  expiresAt: string;
}

function DeviceIcon({ deviceName }: { deviceName?: string }) {
  const name = (deviceName || "").toLowerCase();
  if (name.includes("mobile") || name.includes("iphone") || name.includes("android")) return <Smartphone size={21} />;
  if (name.includes("tablet") || name.includes("ipad")) return <Tablet size={21} />;
  return <Monitor size={21} />;
}

const started = (date: string) => formatDistanceToNow(new Date(date), { addSuffix: true });

export default function Sessions() {
  const { user, isLoading: authLoading } = useReduxAuth();
  const { data: betterAuthSession, isPending: sessionLoading } = useSession();
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const checkingAuth = authLoading || sessionLoading;

  // Every hook runs before any early return, so the hook order never changes between renders.
  const { data: sessionsData, isLoading, isFetching, error, refetch } = useQuery({
    queryKey: ["/api/user/user-sessions"],
    queryFn: async () => {
      const response = await apiRequest("GET", "/api/user/user-sessions");
      if (!response.ok) {
        throw new Error("Failed to fetch sessions");
      }
      return response.json();
    },
    enabled: !checkingAuth && !!user,
    staleTime: 0, // Always consider data stale - fetch fresh data every time
    gcTime: 0, // Don't cache data in memory
    refetchOnMount: "always", // Always refetch when component mounts
    refetchOnWindowFocus: true, // Refetch when window regains focus
  });

  const logoutSessionMutation = useMutation({
    mutationFn: async (sessionId: string) => {
      const response = await apiRequest("DELETE", "/api/user/user-sessions", { sessionId });
      if (!response.ok) {
        throw new Error("Failed to logout session");
      }
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/user/user-sessions"] });
      toast({
        title: "Success",
        description: "Session ended successfully",
      });
    },
    onError: (error) => {
      toast({
        title: "Error",
        description: error.message || "Failed to end session",
        variant: "destructive",
      });
    },
  });

  const logoutAllOtherSessionsMutation = useMutation({
    mutationFn: async () => {
      const response = await apiRequest("POST", "/api/user/logout-all");
      if (!response.ok) {
        throw new Error("Failed to logout all other sessions");
      }
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/user/user-sessions"] });
      toast({
        title: "Success",
        description: "All other sessions ended successfully",
      });
    },
    onError: (error) => {
      toast({
        title: "Error",
        description: error.message || "Failed to end other sessions",
        variant: "destructive",
      });
    },
  });

  const { refresh, coolingDown, cooldownTitle } = useRefreshCooldown("sessions", refetch);

  // Redirect after render, not during it.
  useEffect(() => {
    if (!checkingAuth && !user) setLocation("/auth");
  }, [checkingAuth, user, setLocation]);

  if (!checkingAuth && !user) return null;

  const sessions: Session[] = (sessionsData as any)?.sessions || [];
  const apiCurrentSession = sessions.find((s) => s.isCurrent);
  // If the API didn't flag any session as current (e.g. token matching issue),
  // fall back to the most recent session as a best guess
  const currentSession = apiCurrentSession || (sessions.length > 0 ? sessions[0] : null);
  const otherSessions = sessions.filter((s) => s.id !== currentSession?.id);
  const loading = checkingAuth || isLoading;

  return (
    <TaskyPage
      title="Active Sessions"
      titleTestId="text-sessions-title"
      illustration={<SessionsIllustration />}
      intro="Manage your active login sessions across different devices"
      className="sessions-page"
      actions={
        <>
          <button className="nl-btn" onClick={refresh} disabled={loading || isFetching || coolingDown} title={cooldownTitle}>
            <RefreshCw size={16} className={isFetching ? "animate-spin" : undefined} />
            Refresh
          </button>
          {otherSessions.length > 0 && (
            <AlertDialog>
              <AlertDialogTrigger asChild>
                <button className="nl-btn se-danger" disabled={logoutAllOtherSessionsMutation.isPending}>
                  <LogOut size={16} />
                  Log Out All Other Sessions
                </button>
              </AlertDialogTrigger>
              <AlertDialogContent className="tasky-dialog">
                <AlertDialogHeader>
                  <AlertDialogTitle>Log Out All Other Sessions?</AlertDialogTitle>
                  <AlertDialogDescription>
                    This will log you out from all other sessions except this one. You'll need to sign in again on those
                    devices.
                  </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogCancel>Cancel</AlertDialogCancel>
                  <AlertDialogAction
                    className="bg-red-600 hover:bg-red-700 text-white"
                    onClick={() => logoutAllOtherSessionsMutation.mutate()}
                    disabled={logoutAllOtherSessionsMutation.isPending}
                  >
                    {logoutAllOtherSessionsMutation.isPending ? "Ending sessions..." : "End All Sessions"}
                  </AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>
          )}
        </>
      }
    >
      {loading ? (
        <div className="ct-empty" role="status">
          <Loader2 className="animate-spin" />
          Loading sessions...
        </div>
      ) : error ? (
        <div className="ct-empty" role="alert">
          <AlertTriangle size={34} />
          <h2>Couldn't load your sessions.</h2>
          <button className="nl-btn" onClick={() => refetch()}>
            Try again
          </button>
        </div>
      ) : (
        <>
          {/* Current Session */}
          <section className="se-current" aria-labelledby="se-current-title">
            <span className="se-device">
              <DeviceIcon deviceName={currentSession?.deviceName} />
            </span>
            <div className="se-info">
              <small>This device</small>
              <h2 id="se-current-title">
                {currentSession?.deviceName || betterAuthSession?.user?.email || "Current Device"}
              </h2>
              <div className="se-meta">
                <span>
                  <Globe size={14} />
                  {currentSession?.ipAddress || "Active Session"}
                </span>
                {currentSession?.location && (
                  <span>
                    <MapPin size={14} />
                    {currentSession.location}
                  </span>
                )}
                {currentSession?.createdAt && (
                  <span>
                    <Clock size={14} />
                    Started {started(currentSession.createdAt)}
                  </span>
                )}
              </div>
              <p>This is your active session. It can't be ended from here; log out instead.</p>
            </div>
            <span className="se-pill">
              <ShieldCheck size={14} />
              Current
            </span>
          </section>

          {/* Other Sessions */}
          <div className="ct-toolbar">
            <h2>
              Other Device Sessions
              <span>{otherSessions.length}</span>
            </h2>
          </div>

          {otherSessions.length === 0 ? (
            <div className="ct-empty">
              <Monitor size={34} />
              <h2>No other device sessions found</h2>
              <p>You're only signed in on this device.</p>
            </div>
          ) : (
            <ul className="se-list">
              {otherSessions.map((session) => (
                <li key={session.id} className="se-row">
                  <span className="se-device">
                    <DeviceIcon deviceName={session.deviceName} />
                  </span>
                  <div className="se-info">
                    <h3>{session.deviceName}</h3>
                    <div className="se-meta">
                      <span>
                        <Globe size={14} />
                        {session.ipAddress}
                      </span>
                      {session.location && (
                        <span>
                          <MapPin size={14} />
                          {session.location}
                        </span>
                      )}
                      <span>
                        <Clock size={14} />
                        Started {started(session.createdAt)}
                      </span>
                    </div>
                  </div>
                  <AlertDialog>
                    <AlertDialogTrigger asChild>
                      <button className="nl-btn se-danger" aria-label={`End session on ${session.deviceName}`}>
                        <LogOut size={16} />
                        End Session
                      </button>
                    </AlertDialogTrigger>
                    <AlertDialogContent className="tasky-dialog">
                      <AlertDialogHeader>
                        <AlertDialogTitle>End Session?</AlertDialogTitle>
                        <AlertDialogDescription>
                          This will end the session for "{session.deviceName}". You'll need to sign in again on that
                          device.
                        </AlertDialogDescription>
                      </AlertDialogHeader>
                      <AlertDialogFooter>
                        <AlertDialogCancel>Cancel</AlertDialogCancel>
                        <AlertDialogAction
                          className="bg-red-600 hover:bg-red-700 text-white"
                          onClick={() => logoutSessionMutation.mutate(session.id)}
                          disabled={logoutSessionMutation.isPending}
                        >
                          {logoutSessionMutation.isPending ? "Ending session..." : "End Session"}
                        </AlertDialogAction>
                      </AlertDialogFooter>
                    </AlertDialogContent>
                  </AlertDialog>
                </li>
              ))}
            </ul>
          )}
        </>
      )}
    </TaskyPage>
  );
}
