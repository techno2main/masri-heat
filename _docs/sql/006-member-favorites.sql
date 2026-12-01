-- MASRI HEAT — 006-member-favorites.sql
-- Store each member's private favorites in the database.
-- Apply after 001-schema.sql through 005-subscription-price-snapshot.sql.

SET NAMES utf8mb4;
SET time_zone = '+00:00';

CREATE TABLE IF NOT EXISTS member_favorites (
  member_id          BIGINT UNSIGNED NOT NULL,
  favorite_member_id BIGINT UNSIGNED NOT NULL,
  created_at         TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (member_id, favorite_member_id),
  KEY ix_member_favorites_target (favorite_member_id, member_id),
  CONSTRAINT ck_member_favorites_not_self CHECK (member_id <> favorite_member_id),
  CONSTRAINT fk_member_favorites_owner
    FOREIGN KEY (member_id) REFERENCES members (id) ON DELETE CASCADE,
  CONSTRAINT fk_member_favorites_target
    FOREIGN KEY (favorite_member_id) REFERENCES members (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  COMMENT='Favoris privés choisis par chaque membre';

INSERT IGNORE INTO schema_migrations (version, description)
VALUES ('006', 'Favoris personnels de l’annuaire des membres');
