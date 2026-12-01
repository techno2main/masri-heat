-- MASRI HEAT — 007-member-premium-overrides.sql
-- Store artist-only Premium overrides separately from paid subscriptions.
-- Apply after 001-schema.sql through 006-member-favorites.sql.

SET NAMES utf8mb4;
SET time_zone = '+00:00';

CREATE TABLE IF NOT EXISTS member_premium_overrides (
  member_id   BIGINT UNSIGNED NOT NULL,
  prior_role  ENUM('member','premium') NOT NULL,
  granted_by  BIGINT UNSIGNED NULL,
  granted_at  TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (member_id),
  KEY ix_member_premium_overrides_grantor (granted_by),
  CONSTRAINT fk_member_premium_overrides_member
    FOREIGN KEY (member_id) REFERENCES members (id) ON DELETE CASCADE,
  CONSTRAINT fk_member_premium_overrides_grantor
    FOREIGN KEY (granted_by) REFERENCES members (id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  COMMENT='Surclassements Premium manuels accordés par Ellene';

INSERT IGNORE INTO schema_migrations (version, description)
VALUES ('007', 'Surclassements Premium manuels contrôlés par Ellene');
