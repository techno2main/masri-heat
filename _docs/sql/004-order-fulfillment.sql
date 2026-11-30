-- MASRI HEAT — 004-order-fulfillment.sql
-- Additive logistics state, kept separate from the simulated payment status.
-- Apply after 001-schema.sql, 002-seed-core.sql and 003-moderation-states.sql.

SET NAMES utf8mb4;
SET time_zone = '+00:00';

SET @has_fulfillment_status := (
  SELECT COUNT(*) FROM information_schema.COLUMNS
  WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'orders' AND COLUMN_NAME = 'fulfillment_status'
);
SET @fulfillment_sql := IF(
  @has_fulfillment_status = 0,
  'ALTER TABLE orders ADD COLUMN fulfillment_status ENUM(''unfulfilled'',''processing'',''shipped'',''completed'') NOT NULL DEFAULT ''unfulfilled'' AFTER status',
  'SELECT 1'
);
PREPARE fulfillment_stmt FROM @fulfillment_sql;
EXECUTE fulfillment_stmt;
DEALLOCATE PREPARE fulfillment_stmt;

INSERT IGNORE INTO schema_migrations (version, description)
VALUES ('004', 'Suivi logistique des commandes');
