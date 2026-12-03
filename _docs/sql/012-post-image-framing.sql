-- MASRI HEAT — 012-post-image-framing.sql
-- Per-post image focal point, adjustable by the post author.
-- Apply once after 011-gallery-taxonomy.sql.

SET NAMES utf8mb4;
SET time_zone = '+00:00';

ALTER TABLE posts
  ADD COLUMN media_position_x TINYINT UNSIGNED NOT NULL DEFAULT 50 AFTER media_id,
  ADD COLUMN media_position_y TINYINT UNSIGNED NOT NULL DEFAULT 50 AFTER media_position_x,
  ADD CONSTRAINT chk_posts_media_position_x CHECK (media_position_x <= 100),
  ADD CONSTRAINT chk_posts_media_position_y CHECK (media_position_y <= 100);

INSERT IGNORE INTO schema_migrations (version, description)
VALUES ('012', 'Cadrage des images par publication Agora');
