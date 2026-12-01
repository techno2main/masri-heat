-- MASRI HEAT — 010-creation-submissions.sql
-- Adds separate Gallery/Sanctuary feeds and moderation state for member creations.
-- Apply once to ellene_masri_heat after 009-invitation-tracking.sql.

SET NAMES utf8mb4;
SET time_zone = '+00:00';

ALTER TABLE gallery_items
  MODIFY status ENUM('draft','pending','published','hidden','removed') NOT NULL DEFAULT 'published',
  ADD COLUMN section ENUM('gallery','sanctuary') NOT NULL DEFAULT 'gallery' AFTER category,
  ADD KEY ix_gallery_section_feed (section, status, published_at);

INSERT IGNORE INTO schema_migrations (version, description)
VALUES ('010', 'Contributions de créations et modération Galerie/Sanctuaire');
