-- MASRI HEAT — 011-gallery-taxonomy.sql
-- Admin-managed, bilingual categories and collections for the Agora, Gallery and Sanctuary.
-- Apply once after 010-creation-submissions.sql.

SET NAMES utf8mb4;
SET time_zone = '+00:00';

CREATE TABLE content_categories (
  section     VARCHAR(20) NOT NULL,
  slug        VARCHAR(40) NOT NULL,
  title_en    VARCHAR(120) NOT NULL,
  title_fr    VARCHAR(120) NOT NULL,
  sort_order  SMALLINT UNSIGNED NOT NULL DEFAULT 0,
  created_at  TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (section, slug),
  CONSTRAINT chk_content_categories_section CHECK (section IN ('agora','gallery','sanctuary'))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  COMMENT='Catégories bilingues gérées par le groupe ADMIN';

INSERT INTO content_categories (section, slug, title_en, title_fr, sort_order) VALUES
  ('agora','discussion','Discussions','Discussions',10),
  ('agora','fanart','Fan art','Fan art',20),
  ('agora','live','LIVE','LIVE',30),
  ('agora','ai','AI creations','Créations IA',40),
  ('gallery','deities','Deities','Divinités',10),
  ('gallery','architecture','Architecture','Architecture',20),
  ('gallery','artifacts','Artifacts','Artefacts',30),
  ('gallery','portraits','Portraits','Portraits',40),
  ('sanctuary','deities','Deities','Divinités',10),
  ('sanctuary','architecture','Architecture','Architecture',20),
  ('sanctuary','artifacts','Artifacts','Artefacts',30),
  ('sanctuary','portraits','Portraits','Portraits',40);

ALTER TABLE collections
  DROP INDEX uq_collections_slug,
  ADD COLUMN section ENUM('gallery','sanctuary') NOT NULL DEFAULT 'gallery' AFTER id,
  ADD COLUMN title_fr VARCHAR(120) NOT NULL DEFAULT '' AFTER title,
  ADD COLUMN description_fr VARCHAR(280) NOT NULL DEFAULT '' AFTER description,
  ADD UNIQUE KEY uq_collections_section_slug (section, slug);

UPDATE collections SET title_fr = CASE slug
  WHEN 'digital-pantheon' THEN 'Panthéon numérique'
  WHEN 'cities-of-tomorrow' THEN 'Cités de demain'
  WHEN 'sacred-objects' THEN 'Objets sacrés'
  ELSE title
END;

ALTER TABLE gallery_items
  MODIFY section VARCHAR(20) NOT NULL DEFAULT 'gallery',
  MODIFY category VARCHAR(40) NOT NULL,
  ADD KEY ix_gallery_section_category (section, category),
  ADD CONSTRAINT fk_gallery_category
    FOREIGN KEY (section, category) REFERENCES content_categories (section, slug)
    ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE posts
  ADD COLUMN category_section VARCHAR(20) NOT NULL DEFAULT 'agora' AFTER category,
  MODIFY category VARCHAR(40) NOT NULL,
  DROP INDEX ix_posts_category,
  ADD KEY ix_posts_category (category_section, category, status, created_at),
  ADD CONSTRAINT fk_posts_category
    FOREIGN KEY (category_section, category) REFERENCES content_categories (section, slug)
    ON UPDATE CASCADE ON DELETE RESTRICT;

INSERT INTO schema_migrations (version, description)
VALUES ('011', 'Catégories et collections bilingues administrables');
