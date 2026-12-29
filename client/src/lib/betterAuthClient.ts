import { getApiBaseUrl } from "./apiConfig";
import { inferAdditionalFields } from "better-auth/client/plugins";
import { createAuthClient } from "better-auth/react";

// Extended user type to match our backend schema
export interface ExtendedUser {
  id: string;
  createdAt: Date;
  updatedAt: Date;
  email: string;
  emailVerified: boolean;
  name: string;
  image?: string | null;
  role: string;
  tenantId: string;
  firstName?: string | null;
  lastName?: string | null;
  isActive?: boolean;
  twoFactorEnabled?: boolean;
  theme?: string;
  menuExpanded?: boolean;
  language?: string;
  avatarUrl?: string | null;
  timezone?: string | null;
}

export const authClient = createAuthClient({
  baseURL: getApiBaseUrl() || window.location.origin,
  plugins: [inferAdditionalFields({
    user: { pendingCompanyName: { type: "string", required: false } },
  })],
  fetchOptions: { credentials: "include" },
});

// Email sign-in is handled by the app's password and TOTP challenge routes.
export const { useSession, signOut, signUp } = authClient;
