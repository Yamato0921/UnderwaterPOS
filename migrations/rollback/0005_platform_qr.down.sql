-- Rollback script for 0005_platform_qr.sql (execute manually only during controlled rollback)
DROP TABLE IF EXISTS incidents;
DROP TABLE IF EXISTS platform_settings;
DROP TABLE IF EXISTS idempotency_keys;
DROP TABLE IF EXISTS qr_order_sessions;
DROP INDEX IF EXISTS table_qr_by_shop;
DROP TABLE IF EXISTS table_qr_codes;
-- Note: SQLite 3.35+ supports ALTER TABLE accounts DROP COLUMN is_superadmin;
-- remove '0005_platform_qr.sql' from migrations table after verifying no active superadmin accounts depend on it.
