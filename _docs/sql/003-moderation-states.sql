-- MASRI HEAT — 003-moderation-states.sql
-- Adds a reversible hidden state for Wall posts and comments.
-- Apply once to ellene_masri_heat after 001-schema.sql and 002-seed-core.sql.
-- This migration widens ENUMs only; existing rows and demo fixtures are preserved.

SET NAMES utf8mb4;
SET time_zone = '+00:00';

ALTER TABLE posts
  MODIFY status ENUM('pending','published','hidden','removed') NOT NULL DEFAULT 'published';

ALTER TABLE comments
  MODIFY status ENUM('pending','published','hidden','removed') NOT NULL DEFAULT 'published';

INSERT IGNORE INTO schema_migrations (version, description)
VALUES ('003', 'États réversibles de modération du Wall');
