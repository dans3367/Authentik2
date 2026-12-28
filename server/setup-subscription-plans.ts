import './config';
import { db } from './db';
import { subscriptionPlans } from '@shared/schema';
import { eq } from 'drizzle-orm';

// Resolve prices from this deployment. Test and live accounts have separate catalogs.
const mode = process.env.STRIPE_SECRET_KEY?.startsWith('sk_live_') ? 'LIVE' : 'TEST';
function priceId(plan: string, cycle: 'MONTHLY' | 'YEARLY') {
  return process.env[`STRIPE_${mode}_${plan}_${cycle}_PRICE_ID`] || '';
}

// Light, Basic, Plus and Pro are for sale. Free is retired: nobody can pick it any more,
// but accounts already on it keep it, and accounts without a subscription use its limits.
const defaultPlans = [
  {
    name: 'Light',
    displayName: 'Light Plan',
    description: 'Birthday cards and yearly contact with your customers',
    price: '10.00',
    yearlyPrice: '96.00',
    stripePriceId: priceId('LIGHT', 'MONTHLY'),
    stripeYearlyPriceId: priceId('LIGHT', 'YEARLY'),
    features: [
      '1 user (Owner only)',
      '100 emails/month',
      'Birthday cards & reminders',
      'Yearly contact scheduling',
      'Customer database',
      'Basic email support',
    ],
    maxUsers: 1,
    maxProjects: null,
    maxShops: 0,
    storageLimit: 5,
    monthlyEmailLimit: 100,
    allowUsersManagement: false,
    allowRolesManagement: false,
    featureSet: 'light' as const,
    supportLevel: 'email',
    trialDays: 7,
    isPopular: false,
    isActive: true,
    sortOrder: 1
  },
  {
    name: 'Basic',
    displayName: 'Basic Plan',
    description: 'Get started with the essentials — single user, single login',
    price: '20.00',
    yearlyPrice: '192.00',
    stripePriceId: priceId('BASIC', 'MONTHLY'),
    stripeYearlyPriceId: priceId('BASIC', 'YEARLY'),
    features: [
      '1 user (Owner only)',
      '100 emails/month',
      'Newsletters & AI tools',
      '1 shop',
      'Basic email support',
    ],
    maxUsers: 1,
    maxProjects: null,
    maxShops: 0,
    storageLimit: 5,
    monthlyEmailLimit: 100,
    allowUsersManagement: false,
    allowRolesManagement: false,
    featureSet: 'full' as const,
    supportLevel: 'email',
    trialDays: 7,
    isPopular: false,
    isActive: true,
    sortOrder: 2
  },
  {
    name: 'Free',
    displayName: 'Free Plan',
    description: 'Get started with the essentials — single user, single login',
    price: '0.00',
    yearlyPrice: '0.00',
    stripePriceId: priceId('FREE', 'MONTHLY'),
    stripeYearlyPriceId: priceId('FREE', 'YEARLY'),
    features: [
      '1 user (Owner only)',
      '100 emails/month',
      '1 shop',
      'Basic email support',
    ],
    maxUsers: 1,
    maxProjects: null,
    maxShops: 0,
    storageLimit: 5,
    monthlyEmailLimit: 100,
    allowUsersManagement: false,
    allowRolesManagement: false,
    featureSet: 'full' as const,
    supportLevel: 'email',
    trialDays: 0,
    isPopular: false,
    isActive: false,
    sortOrder: 0
  },
  {
    name: 'Plus',
    displayName: 'Plus Plan',
    description: 'For growing businesses — add team members and shops',
    price: '49.00',
    yearlyPrice: '470.40',
    stripePriceId: priceId('PLUS', 'MONTHLY'),
    stripeYearlyPriceId: priceId('PLUS', 'YEARLY'),
    features: [
      'Up to 3 users',
      '500 emails/month',
      'Up to 3 shops',
      'User & role management',
      'Priority email support',
    ],
    maxUsers: 3,
    maxProjects: null,
    maxShops: 3,
    storageLimit: 25,
    monthlyEmailLimit: 500,
    allowUsersManagement: true,
    allowRolesManagement: true,
    featureSet: 'full' as const,
    supportLevel: 'priority',
    trialDays: 7,
    isPopular: true,
    isActive: true,
    sortOrder: 3
  },
  {
    name: 'Pro',
    displayName: 'Pro Plan',
    description: 'For established businesses — full power with more capacity',
    price: '79.00',
    yearlyPrice: '758.40',
    stripePriceId: priceId('PRO', 'MONTHLY'),
    stripeYearlyPriceId: priceId('PRO', 'YEARLY'),
    features: [
      'Up to 20 users',
      '1,000 emails/month',
      'Up to 10 shops',
      'User & role management',
      'Dedicated support',
      'Advanced analytics',
    ],
    maxUsers: 20,
    maxProjects: null,
    maxShops: 10,
    storageLimit: 100,
    monthlyEmailLimit: 1000,
    allowUsersManagement: true,
    allowRolesManagement: true,
    featureSet: 'full' as const,
    supportLevel: 'dedicated',
    trialDays: 7,
    isPopular: false,
    isActive: true,
    sortOrder: 4
  }
];

async function setupSubscriptionPlans() {
  try {
    console.log('Setting up subscription plans...');

    // Test database connection first
    console.log('Testing database connection...');
    try {
      await db.query.subscriptionPlans.findFirst();
      console.log('Database connection successful!');
    } catch (dbError) {
      console.log('Database connection failed, but continuing with plan setup...');
      console.log('Plans will be created when database is available.');

      // Generate SQL for manual execution
      console.log('\n=== SQL to create subscription plans manually ===');
      for (const plan of defaultPlans) {
        const features = plan.features.map(f => `"${f}"`).join(', ');
        console.log(`INSERT INTO subscription_plans (name, display_name, description, price, yearly_price, stripe_price_id, stripe_yearly_price_id, features, max_users, max_projects, max_shops, storage_limit, monthly_email_limit, feature_set, support_level, trial_days, is_popular, is_active, sort_order) VALUES ('${plan.name}', '${plan.displayName}', '${plan.description}', ${plan.price}, ${plan.yearlyPrice}, '${plan.stripePriceId}', '${plan.stripeYearlyPriceId}', ARRAY[${features}], ${plan.maxUsers || 'NULL'}, ${plan.maxProjects || 'NULL'}, ${plan.maxShops}, ${plan.storageLimit}, ${plan.monthlyEmailLimit}, '${plan.featureSet}', '${plan.supportLevel}', ${plan.trialDays}, ${plan.isPopular}, ${plan.isActive}, ${plan.sortOrder}) ON CONFLICT (name) DO UPDATE SET display_name = EXCLUDED.display_name, description = EXCLUDED.description, max_shops = EXCLUDED.max_shops, storage_limit = EXCLUDED.storage_limit, monthly_email_limit = EXCLUDED.monthly_email_limit, trial_days = EXCLUDED.trial_days;`);
      }
      console.log('=== End SQL ===\n');
      return;
    }

    for (const plan of defaultPlans) {
      // Check if plan already exists
      const existingPlan = await db.query.subscriptionPlans.findFirst({
        where: eq(subscriptionPlans.name, plan.name)
      });

      if (existingPlan) {
        console.log(`Plan '${plan.name}' already exists, updating...`);
        // A stored Stripe price is only right while the amount is unchanged. Keeping it
        // after a price change would show one amount and charge another.
        const samePrice = Number(existingPlan.price) === Number(plan.price);
        const sameYearly = Number(existingPlan.yearlyPrice) === Number(plan.yearlyPrice);
        // Update existing plan
        await db.update(subscriptionPlans)
          .set({
            displayName: plan.displayName,
            description: plan.description,
            price: plan.price,
            yearlyPrice: plan.yearlyPrice,
            stripePriceId: plan.stripePriceId || (samePrice ? existingPlan.stripePriceId : ''),
            stripeYearlyPriceId: plan.stripeYearlyPriceId || (sameYearly ? existingPlan.stripeYearlyPriceId : ''),
            features: plan.features,
            maxUsers: plan.maxUsers,
            maxProjects: plan.maxProjects,
            maxShops: plan.maxShops,
            storageLimit: plan.storageLimit,
            monthlyEmailLimit: plan.monthlyEmailLimit,
            allowUsersManagement: plan.allowUsersManagement,
            allowRolesManagement: plan.allowRolesManagement,
            featureSet: plan.featureSet,
            supportLevel: plan.supportLevel,
            trialDays: plan.trialDays,
            isPopular: plan.isPopular,
            isActive: plan.isActive,
            sortOrder: plan.sortOrder,
            updatedAt: new Date()
          })
          .where(eq(subscriptionPlans.id, existingPlan.id));
      } else {
        console.log(`Creating new plan '${plan.name}'...`);
        // Create new plan
        await db.insert(subscriptionPlans).values(plan);
      }
    }

    // Deactivate old plans that are not part of the new system
    const validPlanNames = defaultPlans.map(p => p.name);
    const allExistingPlans = await db.query.subscriptionPlans.findMany();
    for (const plan of allExistingPlans) {
      if (!validPlanNames.includes(plan.name) && plan.isActive) {
        console.log(`Deactivating old plan '${plan.name}'...`);
        await db.update(subscriptionPlans)
          .set({ isActive: false, updatedAt: new Date() })
          .where(eq(subscriptionPlans.id, plan.id));
      }
    }

    console.log('Subscription plans setup completed successfully!');

    // Display the created plans
    const allPlans = await db.query.subscriptionPlans.findMany({
      orderBy: (plans: any, { asc }: { asc: any }) => [asc(plans.sortOrder)]
    });

    console.log('\nCurrent subscription plans:');
    allPlans.forEach((plan: any) => {
      console.log(`- ${plan.displayName}: ${plan.maxShops} shops, $${plan.price}/month${plan.isActive ? '' : ' (not for sale)'}`);
      if (plan.isActive && Number(plan.price) > 0 && !(plan.stripePriceId && plan.stripeYearlyPriceId)) {
        console.warn(`  ⚠️ No Stripe prices: checkout fails until STRIPE_${mode}_${plan.name.toUpperCase()}_MONTHLY_PRICE_ID and _YEARLY_PRICE_ID are set.`);
      }
    });

  } catch (error) {
    console.error('Error setting up subscription plans:', error);
    if (error instanceof Error) {
      if (error.message.includes('connect') || error.message.includes('ECONNREFUSED')) {
        console.error('\n❌ Database connection failed. Please ensure:');
        console.error('1. PostgreSQL server is running');
        console.error('2. DATABASE_URL in .env is correct');
        console.error('3. Database exists and is accessible');
        console.error('\nCurrent DATABASE_URL:', process.env.DATABASE_URL);
      }
    }
    process.exit(1);
  }
}

// Run the setup if this file is executed directly
if (import.meta.url === `file://${process.argv[1]}`) {
  setupSubscriptionPlans()
    .then(() => {
      console.log('Setup completed!');
      process.exit(0);
    })
    .catch((error) => {
      console.error('Setup failed:', error);
      process.exit(1);
    });
}

export { setupSubscriptionPlans };