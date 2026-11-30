-- MASRI HEAT — 005-subscription-price-snapshot.sql
-- Freeze the agreed price/currency on each subscription. Later plan edits only
-- affect new subscriptions; existing subscription and payment history remains stable.
-- Apply after 001-schema.sql through 004-order-fulfillment.sql.

SET NAMES utf8mb4;
SET time_zone = '+00:00';

SET @has_amount_at_start := (
  SELECT COUNT(*) FROM information_schema.COLUMNS
  WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'subscriptions' AND COLUMN_NAME = 'amount_at_start'
);
SET @amount_sql := IF(
  @has_amount_at_start = 0,
  'ALTER TABLE subscriptions ADD COLUMN amount_at_start DECIMAL(10,2) NULL AFTER plan_id',
  'SELECT 1'
);
PREPARE amount_stmt FROM @amount_sql;
EXECUTE amount_stmt;
DEALLOCATE PREPARE amount_stmt;

SET @has_currency_at_start := (
  SELECT COUNT(*) FROM information_schema.COLUMNS
  WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'subscriptions' AND COLUMN_NAME = 'currency_at_start'
);
SET @currency_sql := IF(
  @has_currency_at_start = 0,
  'ALTER TABLE subscriptions ADD COLUMN currency_at_start CHAR(3) NULL AFTER amount_at_start',
  'SELECT 1'
);
PREPARE currency_stmt FROM @currency_sql;
EXECUTE currency_stmt;
DEALLOCATE PREPARE currency_stmt;

UPDATE subscriptions s
INNER JOIN subscription_plans p ON p.id = s.plan_id
SET s.amount_at_start = COALESCE(
      (SELECT pay.amount FROM payments pay WHERE pay.subscription_id = s.id AND pay.status = 'succeeded' ORDER BY pay.created_at, pay.id LIMIT 1),
      (SELECT purchase.amount FROM purchases purchase WHERE purchase.subscription_id = s.id ORDER BY purchase.id LIMIT 1),
      p.amount
    ),
    s.currency_at_start = COALESCE(
      (SELECT pay.currency FROM payments pay WHERE pay.subscription_id = s.id AND pay.status = 'succeeded' ORDER BY pay.created_at, pay.id LIMIT 1),
      (SELECT purchase.currency FROM purchases purchase WHERE purchase.subscription_id = s.id ORDER BY purchase.id LIMIT 1),
      p.currency
    )
WHERE s.amount_at_start IS NULL OR s.currency_at_start IS NULL;

ALTER TABLE subscriptions
  MODIFY amount_at_start DECIMAL(10,2) NOT NULL,
  MODIFY currency_at_start CHAR(3) NOT NULL;

INSERT IGNORE INTO schema_migrations (version, description)
VALUES ('005', 'Snapshot du prix et de la devise des souscriptions');
