# Security Features Documentation

This document outlines the security features implemented in the Authentik backend.

## Overview

The application implements multiple layers of security to protect against common web vulnerabilities:

1. **SQL Injection Protection** - Using Drizzle ORM with parameterized queries
2. **XSS Prevention** - Input sanitization and output encoding
3. **Rate Limiting** - Protecting against brute force and DoS attacks
4. **Security Headers** - Helmet.js for comprehensive security headers
5. **Input Validation** - Express-validator for request validation
6. **Password Security** - Shared password requirements and Better Auth scrypt hashing

## Security Middleware Stack

### 1. Helmet.js Configuration
Located in `server/middleware/security.ts`

- Content Security Policy (CSP)
- X-Frame-Options: DENY (prevent clickjacking)
- X-Content-Type-Options: nosniff
- Strict-Transport-Security (HSTS)
- X-XSS-Protection

### 2. Rate Limiting

Three levels of rate limiting are configured:

- **General Rate Limiter**: 1000 requests per 15 minutes per IP (relaxed for debugging)
- **Authentication Rate Limiter**: 50 failed attempts per 15 minutes (relaxed for debugging)
- **API Rate Limiter**: 300 requests per minute (relaxed for debugging)

**For Development/Debugging:**
- Set `DISABLE_RATE_LIMITING=true` only with `NODE_ENV=development` to disable Express request limits
- Current limits are 10x higher than production recommendations

### 3. Input Sanitization

All user inputs are sanitized to prevent XSS attacks:

```typescript
// Automatic sanitization applied to:
- req.body
- req.query
- req.params
```

The sanitization removes:
- Script tags
- Event handlers (onclick, onerror, etc.)
- JavaScript protocols

### 4. SQL Injection Protection

- **Drizzle ORM**: All database queries use parameterized queries
- **Additional escaping**: Helper function `escapeSQL()` for extra protection
- **MongoDB sanitization**: Prevents NoSQL injection attacks

### 5. Password Security

Password requirements enforced:
- 10 to 128 characters
- At least one uppercase letter
- At least one lowercase letter
- At least one number
- At least one special character
- Better Auth hashes email credentials using scrypt

### 6. Validation Middleware

Located in `server/middleware/validation.ts`

Common validators for:
- Email validation and normalization
- Password strength
- UUID validation
- Name validation (alphanumeric + special chars)
- Slug validation
- Pagination parameters

## Security Configuration

The main security configuration is in `server/config/security.ts`:

```typescript
{
  rateLimits: { /* rate limit configurations */ },
  cors: { /* CORS settings */ },
  betterAuth: { /* better-auth security settings */ },
  sessionManagement: { /* session cleanup and management */ },
  passwordPolicy: { /* password requirements */ },
  headers: { /* security headers */ },
  fileUpload: { /* file upload restrictions */ },
  ipRestrictions: { /* IP whitelist/blacklist */ },
  csp: { /* Content Security Policy */ }
}
```

## Better Auth and browser sessions

Express mounts `POST /api/auth/sign-up/email`, `GET /api/auth/get-session` and
`POST /api/auth/sign-out` before parsing bodies in `server/routes/betterAuthRoutes.ts`.
Keep the public list explicit. The app implements email verification, login, TOTP
and password recovery in `loginRoutes.ts` and `twoFactorRoutes.ts`.

- Signup starts a session for email verification and checkout. Tenant routes require a valid membership. Checkout verifies the email before provisioning a tenant.
- Login checks the account lockout and password, then asks for a TOTP code when enabled. A pending challenge expires in ten minutes. Successful verification consumes the challenge and records the session ID for the 24-hour verification check.
- The browser uses a signed HttpOnly cookie. Better Auth reads the session from PostgreSQL on each authenticated request. The API checks current tenant membership and permissions separately.
- Remembered sessions last seven days and can renew through `/get-session` after one day. Unremembered logins use a browser-session cookie. Admin impersonation is limited to one hour.
- A profile password change requires the current password and keeps only that browser signed in. A password reset or admin password replacement signs out every device. Session lists and revocations use `better_auth_session`.

### Deployment checks

Set `BASE_URL` to the public HTTPS origin, keep `BETTER_AUTH_SECRET` private
and consistent across workers, and leave secure cookies enabled. For a separate
frontend, set the API origin in `VITE_BETTER_AUTH_URL` and allow the frontend
origin in both Better Auth's `TRUSTED_ORIGINS` and Express CORS settings.
Configure `REDIS_URL` for shared limits and lockouts across workers.

Before deploying 1.7, apply the existing 2FA migrations 048 and 049 if missing.
The following checks should return no rows. Resolve account conflicts before rollout.

```sql
SELECT provider_id, account_id, count(*) FROM better_auth_account
GROUP BY provider_id, account_id HAVING count(*) > 1;

SELECT id FROM better_auth_account
WHERE provider_id = 'credential' AND account_id <> user_id;
```

Run `tests/better-auth.test.ts` with `TEST_AUTH_DATABASE_URL` set to a local
PostgreSQL app database. The test copies table definitions to an isolated schema,
intercepts email delivery and drops the schema when finished.

## Usage Examples

### Protected Route with Validation

```typescript
app.post("/api/users", 
  authRateLimiter,
  createUserValidation,
  handleValidationErrors,
  async (req, res) => {
    // Route handler
  }
);
```

### Password Validation

```typescript
const { valid, errors } = validatePasswordStrength(password);
if (!valid) {
  return res.status(400).json({ errors });
}
```

### Custom Rate Limiter

```typescript
const customLimiter = createRateLimiter({
  windowMs: 5 * 60 * 1000, // 5 minutes
  max: 10, // 10 requests
  message: "Custom rate limit message"
});
```

## Security Audit Logging

All security events are logged:
- Authentication failures
- Rate limit violations
- Suspicious activities (403/4xx responses)

## Testing Security

Run the security test script:

```bash
npx tsx server/test-security.ts
```

This tests:
- Password strength validation
- Input sanitization
- SQL injection protection

## Best Practices

1. Always use parameterized queries (Drizzle ORM handles this)
2. Apply appropriate rate limiters to sensitive endpoints
3. Validate and sanitize all user inputs
4. Use the validation middleware for consistent validation
5. Keep security dependencies updated
6. Monitor security audit logs
7. Use environment variables for secrets
8. Enable HTTPS in production

## Environment Variables

Required security-related environment variables:

**Server-side (.env):**
```
BETTER_AUTH_SECRET=your-super-secret-better-auth-key
DATABASE_URL=your-database-connection-string
BASE_URL=http://localhost:5000
```

**Client-side (VITE_ prefixed):**
```
VITE_BETTER_AUTH_URL=http://localhost:5000
VITE_STRIPE_PUBLIC_KEY=pk_test_your_stripe_public_key_here
VITE_FORMS_URL=http://localhost:3004
```

## Compliance

The security implementation helps meet common compliance requirements:
- OWASP Top 10 protection
- PCI DSS (for payment processing)
- GDPR (data protection)