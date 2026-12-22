import { QueryClient, QueryFunction } from "@tanstack/react-query";
import { authClient } from "./betterAuthClient";
import { triggerGlobalAuthError } from "@/hooks/useAuthErrorHandler";
import { store } from "@/store";

async function throwIfResNotOk(res: Response) {
  if (!res.ok) {
    const text = (await res.text()) || res.statusText;
    let errorMessage = text;
    let parsed: unknown;

    try {
      parsed = JSON.parse(text);
      if (parsed && typeof parsed === "object") {
        if (typeof (parsed as { message?: unknown }).message === "string") {
          errorMessage = (parsed as { message: string }).message;
        } else if (typeof (parsed as { error?: unknown }).error === "string") {
          errorMessage = (parsed as { error: string }).error;
        }
      }
    } catch {
      // Non-JSON response body; keep raw text/status text as fallback
    }
    
    // Handle 401 authentication errors globally
    if (res.status === 401) {
      console.log('🚨 [API] 401 Unauthorized detected, triggering auth error handler');
      
      // Trigger global auth error handler with a small delay to prevent race conditions
      setTimeout(() => {
        triggerGlobalAuthError({
          showToast: true,
          customMessage: 'Your session has expired. Please log in again.'
        });
      }, 100);
    }
    
    // Prefix message with status code so components can detect specific errors (e.g. '403:' for permission denied)
    const error = new Error(`${res.status}: ${errorMessage}`) as Error & {
      status?: number;
      data?: unknown;
    };
    error.status = res.status;
    error.data = parsed;
    throw error;
  }
}

export async function apiRequest(
  method: string,
  url: string,
  data?: unknown | undefined,
  options?: { headers?: Record<string, string>; signal?: AbortSignal; shopId?: string },
): Promise<Response> {
  // Determine the base URL dynamically based on access method
  const getApiBaseURL = () => {
    // Use environment variable if set
    if (import.meta.env.VITE_BETTER_AUTH_URL) {
      return import.meta.env.VITE_BETTER_AUTH_URL;
    }
    
    // In browser, determine based on current location
    if (typeof window !== 'undefined') {
      const { hostname, protocol } = window.location;
      
      // If accessing via localhost, use relative URLs (Vite proxy handles it)
      if (hostname === 'localhost' || hostname === '127.0.0.1') {
        return '';
      }
      
      // If accessing via IP address, point directly to the API server port
      const apiPort = import.meta.env.VITE_API_PORT || '5002';
      return `${protocol}//${hostname}:${apiPort}`;
    }
    
    return '';
  };
  
  const baseURL = getApiBaseURL();
  const fullUrl = url.startsWith('http') ? url : baseURL ? `${baseURL}${url}` : url;
  
  try {
    
    // Include selected shop ID header for shop-level filtering
    const selectedShopId = options?.shopId ?? store.getState().shop?.selectedShopId;

    const multipart = data instanceof FormData;
    const headers: Record<string, string> = {
      ...(data && !multipart ? { "Content-Type": "application/json" } : {}),
      ...(selectedShopId ? { "x-shop-id": selectedShopId } : {}),
      ...(options?.headers ?? {}),
    };

    const res = await fetch(fullUrl, {
      method,
      headers,
      signal: options?.signal,
      body: multipart ? data : data ? JSON.stringify(data) : undefined,
      credentials: "include",
    });

    await throwIfResNotOk(res);
    return res;
  } catch (error) {
    if (options?.signal?.aborted) throw error;
    console.error('❌ [API Request] Failed:', {
      error,
      message: error instanceof Error ? error.message : String(error),
      url: fullUrl,
      method,
      stack: error instanceof Error ? error.stack : undefined
    });
    throw error;
  }
}

type UnauthorizedBehavior = "returnNull" | "throw";
export const getQueryFn: <T>(options: {
  on401: UnauthorizedBehavior;
}) => QueryFunction<T> =
  ({ on401: unauthorizedBehavior }) =>
  async ({ queryKey }) => {
    try {
      const url = queryKey.join("/");
      // Use authClient.$fetch only for better-auth endpoints (/api/auth/*)
      // Use regular apiRequest for other API endpoints
      let data;
      if (url.startsWith("/api/auth/")) {
        // Better Auth handles session validation automatically
        // authClient.$fetch returns parsed JSON directly, not a Response object
        data = await authClient.$fetch(url);
      } else {
        // Use apiRequest for regular API endpoints
        const response = await apiRequest("GET", url);
        data = await response.json();
      }
      return data;
    } catch (error: any) {
      // Handle 401 errors globally through our error handler
      if (error.message?.includes("401") || error.message?.includes("Authentication failed")) {
        
        
        if (unauthorizedBehavior === "returnNull") {
          return null;
        }
        
        // Trigger global auth error handler
        setTimeout(() => {
          triggerGlobalAuthError({
            showToast: true,
            customMessage: 'Authentication required. Please log in to continue.'
          });
        }, 100);
        
        throw error;
      }
      
      // Log 403 errors but don't throw them in console
      if (error.message?.includes("403")) {
        console.debug("Access forbidden:", queryKey.join("/"));
        throw error;
      }
      throw error;
    }
  };

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      queryFn: getQueryFn({ on401: "throw" }),
      refetchInterval: false,
      refetchOnWindowFocus: false,
      staleTime: 5 * 60 * 1000, // 5 minutes default stale time
      retry: (failureCount, error: any) => {
        // Don't retry for auth errors and trigger global handler
        if (
          error?.message?.includes("401") ||
          error?.message?.includes("Authentication failed")
        ) {
          
          setTimeout(() => {
            triggerGlobalAuthError({
              showToast: true,
              customMessage: 'Session expired. Please log in again.'
            });
          }, 100);
          return false;
        }
        
        // Don't retry for 403 errors
        if (
          error?.message?.includes("403") ||
          error?.message?.includes("Forbidden")
        ) {
          return false;
        }
        
        // Retrying a rate-limited request only uses up more of the limit
        if (error?.status === 429) return false;
        
        return failureCount < 1;
      },
      retryDelay: 1000,
    },
    mutations: {
      retry: false,
      onError: (error: any) => {
        // Handle 401 errors in mutations globally
        if (error?.message?.includes("401") || error?.message?.includes("Authentication failed")) {
          
          setTimeout(() => {
            triggerGlobalAuthError({
              showToast: true,
              customMessage: 'Your session has expired. Please log in again.'
            });
          }, 100);
        }
      },
    },
  },
});
