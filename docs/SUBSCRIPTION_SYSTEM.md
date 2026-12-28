# Subscription System Documentation

## Overview

The Authentik project implements a comprehensive subscription-based system that controls access to features and resources based on subscription plans. The system supports multi-tenant architecture with flexible limit management, custom overrides, and detailed audit tracking.

## Architecture

### Core Components

1. **Subscription Plans** - Predefined tiers with feature limits
2. **Tenant Subscriptions** - Active subscriptions per tenant
3. **Tenant Limits** - Custom overrides for specific tenants
4. **Limit Events** - Audit trail for all limit-related activities

### Database Schema

```sql
-- Subscription Plans
subscription_plans {
  id: varchar (primary key)
  name: text (basic, professional, enterprise)
  display_name: text
  description: text
  price: decimal
  yearly_price: decimal
  stripe_price_id: text
  stripe_yearly_price_id: text
  features: text[]
  max_users: integer
  max_projects: integer
  max_shops: integer
  storage_limit: integer
  support_level: text
  trial_days: integer
  is_popular: boolean
  is_active: boolean
  sort_order: integer
}

-- Active Subscriptions
subscriptions {
  id: varchar (primary key)
  tenant_id: varchar (foreign key)
  user_id: varchar (foreign key)
  plan_id: varchar (foreign key)
  stripe_subscription_id: text
  stripe_customer_id: text
  status: text
  current_period_start: timestamp
  current_period_end: timestamp
  trial_start: timestamp
  trial_end: timestamp
  cancel_at_period_end: boolean
  canceled_at: timestamp
  is_yearly: boolean
}

-- Custom Tenant Limits
tenant_limits {
  id: varchar (primary key)
  tenant_id: varchar (foreign key, unique)
  max_shops: integer
  max_users: integer
  max_storage_gb: integer
  custom_limits: text (JSON)
  override_reason: text
  created_by: varchar (foreign key)
  expires_at: timestamp
  is_active: boolean
}

-- Audit Trail
shop_limit_events {
  id: varchar (primary key)
  tenant_id: varchar (foreign key)
  event_type: text
  shop_count: integer
  limit_value: integer
  subscription_plan_id: varchar (foreign key)
  custom_limit_id: varchar (foreign key)
  metadata: text (JSON)
  created_at: timestamp
}
```

## Subscription Plans

### Tenant image storage

Each tenant shares one quota across users and shops. Light and Basic include 5 GB, Plus includes 25 GB and Pro includes 100 GB. One GB is 1,000,000,000 bytes. Active, unexpired `tenant_limits.max_storage_gb` overrides take precedence. Accounts without an accessible plan use the 5 GB Free allowance.

Apply [migration 063](../migrations/063_tenant_image_storage.sql) before deploying the server and workers. Set the R2 credentials and bucket in [env.example](../env.example) and grant object listing, reading, writing and deletion. Set `R2_PUBLIC_URL` to the HTTPS origin of the [bucket’s custom domain](https://developers.cloudflare.com/r2/buckets/public-buckets/). When changing domains, set `R2_LEGACY_PUBLIC_URL` to the previous origin of the same bucket. Keep old links available for previously sent emails.

Set `VITE_PEXELS_KEY` and `VITE_PIXABAY_KEY` in the server and worker environments. Keep both keys out of the client build. Searches mix results in rank order and work with either provider alone. Only previews use provider URLs. The server resolves the chosen ID, optimizes the image and charges the tenant for the bytes stored in R2. Newsletters reuse the same photo within a tenant. Older drafts open with placeholders for retired stock images. Choose replacements or remove the placeholders before sending. The delivery step copies bundled template photos to tenant storage and blocks unresolved stock images.

The Account Usage tab at `/management` reads `GET /api/subscription/image-storage` for the signed-in tenant. The response includes `usedBytes`, `limitBytes`, `remainingBytes` and `objectCount`. The first request or write inventories existing tenant prefixes and legacy avatars belonging to current users. Later requests reconcile with R2 after a day, after an uncertain storage operation, or after a five-minute reservation timeout. Active reservations delay reconciliation and count toward usage. Use the application for writes so quota checks run before upload.

Each stored object counts once, including AI output, selected stock photos, newsletter copies, logos, avatars, form pictures, card images and custom crops. Shared built-in artwork and historical shared stock files have no individual tenant owner. Removing an image reference from a design leaves the stored bytes in place until the object is deleted. Overwrites charge only growth. Exceeding the limit returns HTTP 413 with `IMAGE_STORAGE_LIMIT`. Downgrades preserve earlier files and allow deletion and smaller replacements.

### Historical plan examples

#### Basic Plan
- **Price**: $29.99/month, $299.99/year
- **Shop Limit**: 5 shops
- **User Limit**: 10 users
- **Support**: Email support
- **Features**:
  - Up to 5 shops
  - Up to 10 users
  - Basic email support
  - Standard analytics

#### Professional Plan
- **Price**: $79.99/month, $799.99/year
- **Shop Limit**: 10 shops
- **User Limit**: 25 users
- **Support**: Priority email support
- **Features**:
  - Up to 10 shops
  - Up to 25 users
  - Priority email support
  - Advanced analytics
  - Custom branding

#### Enterprise Plan
- **Price**: $199.99/month, $1999.99/year
- **Shop Limit**: 20 shops
- **User Limit**: Unlimited
- **Support**: Dedicated support
- **Features**:
  - Up to 20 shops
  - Unlimited users
  - Dedicated support
  - Premium analytics
  - Custom integrations
  - White-label options

## Limit Enforcement

### Shop Limits

The system enforces shop creation limits based on the active subscription plan or custom tenant limits.

#### Limit Resolution Priority

1. **Custom Tenant Limits** (highest priority)
   - Active custom limits with valid expiration
   - Overrides subscription plan limits
   - Can be temporary or permanent

2. **Subscription Plan Limits**
   - Limits defined in the active subscription plan
   - Applied when no custom limits exist

3. **Default Limits** (fallback)
   - 5 shops for tenants without subscriptions
   - Ensures system always has enforceable limits

#### Implementation

```typescript
// Check effective shop limit
const limits = await storage.checkShopLimits(tenantId);

// Validate before shop creation
await storage.validateShopCreation(tenantId);

// Response structure
interface ShopLimits {
  currentShops: number;
  maxShops: number | null;
  canAddShop: boolean;
  planName: string;
  isCustomLimit?: boolean;
  customLimitReason?: string;
  expiresAt?: Date;
}
```

### Database Functions

The system includes PostgreSQL functions for efficient limit checking:

```sql
-- Get effective shop limit for a tenant
SELECT get_effective_shop_limit('tenant-id');

-- Check if tenant can add more shops
SELECT can_tenant_add_shop('tenant-id');
```

## Custom Tenant Limits

### Use Cases

1. **Special Customers**: Higher limits for enterprise clients
2. **Promotional Offers**: Temporary limit increases
3. **Grandfathered Plans**: Maintaining legacy limits
4. **Trial Extensions**: Extended trial periods

### Management

#### Creating Custom Limits

```bash
POST /api/tenant-limits/:tenantId
{
  "maxShops": 15,
  "overrideReason": "Special enterprise customer",
  "expiresAt": "2024-12-31T23:59:59Z"
}
```

#### Updating Limits

```bash
PUT /api/tenant-limits/:tenantId
{
  "maxShops": 20,
  "overrideReason": "Upgraded to premium support"
}
```

#### Removing Custom Limits

```bash
DELETE /api/tenant-limits/:tenantId
```

### Expiration Handling

- Custom limits can have expiration dates
- Expired limits automatically revert to subscription plan limits
- System checks expiration on every limit validation
- Audit events track limit expirations

## API Endpoints

### Subscription Management

```bash
# Get subscription plans
GET /api/subscription-plans

# Get tenant subscription
GET /api/subscriptions/tenant/:tenantId

# Create subscription
POST /api/subscriptions

# Update subscription
PUT /api/subscriptions/:id
```

### Limit Management

```bash
# Get current limits and usage
GET /api/tenant-limits/:tenantId

# Create/update custom limits
POST /api/tenant-limits/:tenantId

# Update existing limits
PUT /api/tenant-limits/:tenantId

# Remove custom limits
DELETE /api/tenant-limits/:tenantId

# Get limit events (audit trail)
GET /api/tenant-limits/:tenantId/events

# Get usage summary
GET /api/tenant-limits/:tenantId/summary
```

### Shop Management

```bash
# Get shop limits
GET /api/shops/limits

# Create shop (with limit validation)
POST /api/shops

# Get shops with limit info
GET /api/shops
```

## Event Tracking

### Event Types

- `limit_reached`: When current usage equals the limit
- `limit_exceeded`: When attempting to exceed the limit
- `limit_increased`: When limits are raised
- `limit_decreased`: When limits are lowered
- `shop_created`: When a new shop is created
- `shop_deleted`: When a shop is deleted

### Event Structure

```typescript
interface ShopLimitEvent {
  id: string;
  tenantId: string;
  eventType: ShopLimitEventType;
  shopCount: number;
  limitValue?: number;
  subscriptionPlanId?: string;
  customLimitId?: string;
  metadata: string; // JSON
  createdAt: Date;
}
```

### Analytics

Events can be used for:
- Usage analytics and reporting
- Billing and metering
- Customer success insights
- Compliance and audit requirements

## Frontend Integration

### Shop Creation UI

- Displays current shop usage and limits
- Shows visual progress bars for limit utilization
- Disables "Add Shop" button when limit is reached
- Displays warning messages for approaching limits

### Limit Display

```typescript
// Example limit display
interface LimitDisplay {
  current: number;    // 3
  max: number;       // 5
  remaining: number; // 2
  planName: string;  // "Professional Plan"
  isCustom: boolean; // false
}
```

### Error Handling

- Graceful error messages when limits are exceeded
- Suggestions for plan upgrades
- Clear indication of custom limit expiration

## Stripe Integration

### Checkout and renewal

Free verifies a card in Stripe setup mode without creating a recurring charge.
A workspace gets one seven-day trial when it first selects Plus or Pro, including
an upgrade from Free. Checkout collects a payment method upfront. A paid plan
change updates the same subscription and keeps its trial deadline. Canceling
renewal keeps access until the end of the period. Switching to Free immediately
ends the paid subscription.

### Zendwise sandbox

1. Use the Zendwise business and its own **Zendwise sandbox** in Stripe. Set
   `STRIPE_SANDBOX_ACCOUNT_ID`, `STRIPE_SECRET_KEY` (test only), and `BASE_URL`
   in the ignored root `.env`. For the combined local server use `http://localhost:5002`.
2. Run `node --import tsx tools/create-test-stripe-prices.ts` to create or reuse
   the three products and save the six test price IDs. Startup synchronizes the
   database plans. Use a separate database for each Stripe environment.
3. Enable payment method changes and invoice history in the Stripe billing portal.
4. For local events, install the Stripe CLI. With `STRIPE_API_KEY` set securely to
   the same sandbox key, use `stripe listen --print-secret` to obtain the
   `STRIPE_WEBHOOK_SECRET`. Keep this value private. Set `STRIPE_LOCAL_LISTEN=true`
   and start `npm run dev`. The server manages one local listener.
5. Run `node --import tsx --test tests/stripe-checkout.test.ts`. Use a verified
   development account on `/select-plan`, then manage renewal on `/subscribe`.

### Hosted environments

Use an HTTPS `BASE_URL`, leave the local listener off, and register
`POST /api/subscription/webhook` with Stripe. Use the destination's own signing
secret. Select `checkout.session.completed`, `customer.subscription.updated`,
`customer.subscription.deleted`, `invoice.payment_succeeded`, and
`invoice.payment_failed`. The redirect and webhook share the same transaction
for fulfillment. A live deployment needs its own Zendwise live credentials and
`STRIPE_LIVE_{FREE,PLUS,PRO}_{MONTHLY,YEARLY}_PRICE_ID` values.

## Security Considerations

### Access Control

- Only Owners and Administrators can manage limits
- Tenant isolation enforced at database level
- API endpoints require proper authentication

### Audit Trail

- All limit changes are logged
- User attribution for all modifications
- Immutable event history
- Compliance-ready audit logs

### Input Validation

- Zod schemas for all API inputs
- Sanitization of text fields
- Type safety throughout the system

## Migration and Setup

### Database Migration

```bash
# Run the enhanced shop limits migration
npx tsx server/run-shop-limits-migration.ts
```

### Initial Setup

```bash
# Set up default subscription plans
npx tsx server/setup-subscription-plans.ts
```

### Environment Variables

```bash
DATABASE_URL=postgresql://user:password@localhost:5432/authentik
STRIPE_SECRET_KEY=sk_test_...
STRIPE_WEBHOOK_SECRET=whsec_...
JWT_SECRET=your-jwt-secret
```

## Monitoring and Maintenance

### Health Checks

- Monitor subscription sync with Stripe
- Check for expired custom limits
- Validate limit enforcement accuracy

### Performance Optimization

- Database indexes on frequently queried fields
- Efficient limit checking with PostgreSQL functions
- Caching of subscription plan data

### Backup and Recovery

- Regular database backups
- Subscription data synchronization
- Event log preservation

## Future Enhancements

### Planned Features

1. **Usage-Based Billing**: Metered pricing for API calls
2. **Feature Flags**: Granular feature control per plan
3. **Multi-Resource Limits**: Beyond shops (projects, users)
4. **Self-Service Upgrades**: Customer-initiated plan changes
5. **Usage Alerts**: Proactive notifications for approaching limits

### Extensibility

- Plugin system for custom limit types
- Webhook system for external integrations
- API for third-party billing systems
- Custom reporting and analytics

## Troubleshooting

### Common Issues

1. **Limit Not Enforced**
   - Check subscription status
   - Verify custom limits expiration
   - Review database function execution

2. **Incorrect Limit Display**
   - Refresh subscription data
   - Check tenant limit overrides
   - Verify API response structure

3. **Event Logging Failures**
   - Check database connectivity
   - Review error logs
   - Verify event schema compliance

### Debug Commands

```bash
# Check tenant limits
curl -H "Authorization: Bearer $TOKEN" \
  http://localhost:3000/api/tenant-limits/tenant-123

# Get limit events
curl -H "Authorization: Bearer $TOKEN" \
  http://localhost:3000/api/tenant-limits/tenant-123/events

# Test limit functions
psql -d authentik -c "SELECT get_effective_shop_limit('tenant-123');"
```

## Conclusion

The subscription system provides a robust, scalable foundation for SaaS billing and resource management. With comprehensive audit trails, flexible custom limits, and strong security controls, it supports both simple subscription models and complex enterprise requirements.

For additional support or questions, refer to the API documentation or contact the development team.