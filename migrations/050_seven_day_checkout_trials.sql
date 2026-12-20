-- New checkouts only. Existing Stripe subscriptions keep their original dates.
ALTER TABLE subscription_plans ALTER COLUMN trial_days SET DEFAULT 7;
UPDATE subscription_plans
SET trial_days = CASE WHEN price > 0 THEN 7 ELSE 0 END
WHERE name IN ('Free', 'Plus', 'Pro');
