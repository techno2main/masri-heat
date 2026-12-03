-- MASRI HEAT — 013-post-image-zoom.sql
-- Per-post image zoom, adjustable by the post author.
-- Apply once after 012-post-image-framing.sql.

SET NAMES utf8mb4;
SET time_zone = '+00:00';

ALTER TABLE posts
  ADD COLUMN media_zoom TINYINT UNSIGNED NOT NULL DEFAULT 100 AFTER media_position_y,
  ADD CONSTRAINT chk_posts_media_zoom CHECK (media_zoom BETWEEN 50 AND 200);

INSERT IGNORE INTO schema_migrations (version, description)
VALUES ('013', 'Zoom du cadrage image par publication Agora');
