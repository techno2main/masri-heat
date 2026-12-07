-- =============================================================================
-- MASRI HEAT — 001-schema.sql
-- Schéma initial du backend (API PHP + MySQL/MariaDB)
-- Compatible : MariaDB >= 10.4 (XAMPP local) et MySQL >= 8.0 (OVH mutualisé)
-- Encodage : utf8mb4 / utf8mb4_unicode_ci — Moteur : InnoDB — Fuseau : UTC
--
-- IMPORT (le nom de la base est fourni par l'appelant, jamais codé ici) :
--   mysql -u root ellene_masri_heat -e "source C:/chemin/vers/_docs/sql/001-schema.sql"
--
-- Conventions :
--   * id interne     : BIGINT UNSIGNED AUTO_INCREMENT (jamais exposé au front)
--   * public_id      : identifiant stable exposé par l'API (VARCHAR 32,
--                      reprend les ids de démo existants : "p1", "papyrus-14"…)
--   * dates/heures   : UTC, stockées en DATETIME/TIMESTAMP, rendues en ISO 8601
--   * argent         : DECIMAL(10,2), devise explicite
--   * suppression    : logique (status / removed_at) sauf médias et dépendances
--   * compteurs      : dénormalisés (reactions_count, comments_count, …)
-- =============================================================================

SET NAMES utf8mb4;
SET time_zone = '+00:00';
SET FOREIGN_KEY_CHECKS = 1;

-- -----------------------------------------------------------------------------
-- 0. Suivi des migrations
-- -----------------------------------------------------------------------------
CREATE TABLE schema_migrations (
  version      VARCHAR(20)  NOT NULL,
  description  VARCHAR(160) NOT NULL,
  applied_at   TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (version)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  COMMENT='Versions de schéma appliquées (001, 002, …)';

-- -----------------------------------------------------------------------------
-- 1. Membres (identité, profil public, rôle effectif, statut)
-- -----------------------------------------------------------------------------
CREATE TABLE members (
  id                BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  public_id         VARCHAR(32)     NOT NULL,
  email             VARCHAR(190)    NOT NULL,
  password_hash     VARCHAR(255)    NOT NULL,
  display_name      VARCHAR(50)     NOT NULL,
  username          VARCHAR(30)     NOT NULL,
  gender            ENUM('male','female') DEFAULT NULL,
  bio               VARCHAR(280)    NOT NULL DEFAULT '',
  country           VARCHAR(60)     NOT NULL,
  locale            ENUM('en','fr') NOT NULL DEFAULT 'en',
  -- Rôle effectif lu par le front. Source de vérité Premium : subscriptions.
  role              ENUM('member','premium','admin','ellene') NOT NULL DEFAULT 'member',
  status            ENUM('active','suspended','removed') NOT NULL DEFAULT 'active',
  is_official       TINYINT(1)      NOT NULL DEFAULT 0,
  hue               SMALLINT UNSIGNED NOT NULL DEFAULT 0,
  cover_url         VARCHAR(500)    NOT NULL DEFAULT '',
  joined_at         DATE            NOT NULL,
  email_verified_at DATETIME        DEFAULT NULL,
  last_seen_at      DATETIME        DEFAULT NULL,
  created_at        TIMESTAMP       NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at        TIMESTAMP       NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_members_public_id (public_id),
  UNIQUE KEY uq_members_email (email),
  UNIQUE KEY uq_members_username (username),
  KEY ix_members_status_role (status, role),
  KEY ix_members_country (country),
  CONSTRAINT ck_members_hue CHECK (hue BETWEEN 0 AND 359)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  COMMENT='Comptes de la communauté (email + mot de passe + profil public)';

-- -----------------------------------------------------------------------------
-- 2. Badges (référentiel) et attribution
-- -----------------------------------------------------------------------------
CREATE TABLE badges (
  id          SMALLINT UNSIGNED NOT NULL AUTO_INCREMENT,
  code        VARCHAR(32)       NOT NULL,
  label_en    VARCHAR(80)       NOT NULL,
  label_fr    VARCHAR(80)       NOT NULL,
  label_es    VARCHAR(80)       NOT NULL,
  sort_order  SMALLINT UNSIGNED NOT NULL DEFAULT 0,
  active      TINYINT(1)         NOT NULL DEFAULT 1,
  PRIMARY KEY (id),
  UNIQUE KEY uq_badges_code (code)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  COMMENT='Codes alignés sur les clés i18n badge.<code>';

CREATE TABLE member_badges (
  member_id   BIGINT UNSIGNED   NOT NULL,
  badge_id    SMALLINT UNSIGNED NOT NULL,
  granted_at  TIMESTAMP         NOT NULL DEFAULT CURRENT_TIMESTAMP,
  granted_by  BIGINT UNSIGNED   DEFAULT NULL,
  PRIMARY KEY (member_id, badge_id),
  KEY ix_member_badges_badge (badge_id),
  KEY ix_member_badges_grantor (granted_by),
  CONSTRAINT fk_member_badges_member
    FOREIGN KEY (member_id) REFERENCES members (id) ON DELETE CASCADE,
  CONSTRAINT fk_member_badges_badge
    FOREIGN KEY (badge_id) REFERENCES badges (id) ON DELETE CASCADE,
  CONSTRAINT fk_member_badges_grantor
    FOREIGN KEY (granted_by) REFERENCES members (id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- -----------------------------------------------------------------------------
-- 3. Authentification : sessions, tentatives, réinitialisation
-- -----------------------------------------------------------------------------
CREATE TABLE member_sessions (
  id            BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  member_id     BIGINT UNSIGNED NOT NULL,
  -- SHA-256 hexadécimal du token : la valeur en clair ne vit que dans le cookie.
  token_hash    CHAR(64)        NOT NULL,
  csrf_token    CHAR(64)        NOT NULL,
  ip_address    VARBINARY(16)   DEFAULT NULL,
  user_agent    VARCHAR(255)    NOT NULL DEFAULT '',
  created_at    TIMESTAMP       NOT NULL DEFAULT CURRENT_TIMESTAMP,
  last_seen_at  DATETIME        DEFAULT NULL,
  expires_at    DATETIME        NOT NULL,
  revoked_at    DATETIME        DEFAULT NULL,
  PRIMARY KEY (id),
  UNIQUE KEY uq_member_sessions_token (token_hash),
  KEY ix_member_sessions_member (member_id, expires_at),
  KEY ix_member_sessions_expiry (expires_at),
  CONSTRAINT fk_member_sessions_member
    FOREIGN KEY (member_id) REFERENCES members (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  COMMENT='Sessions serveur (cookie mh_session) et jeton CSRF associé';

CREATE TABLE login_attempts (
  id           BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  email        VARCHAR(190)    NOT NULL,
  ip_address   VARBINARY(16)   DEFAULT NULL,
  succeeded    TINYINT(1)      NOT NULL DEFAULT 0,
  attempted_at TIMESTAMP       NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY ix_login_attempts_email (email, attempted_at),
  KEY ix_login_attempts_ip (ip_address, attempted_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  COMMENT='Base du rate limiting de /auth/login (5 échecs / 15 min)';

CREATE TABLE password_resets (
  id          BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  member_id   BIGINT UNSIGNED NOT NULL,
  token_hash  CHAR(64)        NOT NULL,
  expires_at  DATETIME        NOT NULL,
  used_at     DATETIME        DEFAULT NULL,
  created_at  TIMESTAMP       NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_password_resets_token (token_hash),
  KEY ix_password_resets_member (member_id, expires_at),
  CONSTRAINT fk_password_resets_member
    FOREIGN KEY (member_id) REFERENCES members (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- -----------------------------------------------------------------------------
-- 4. Invitations (le Temple est privé)
-- -----------------------------------------------------------------------------
CREATE TABLE invitations (
  id          BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  code        VARCHAR(32)     NOT NULL,
  created_by  BIGINT UNSIGNED DEFAULT NULL,
  max_uses    SMALLINT UNSIGNED DEFAULT NULL,   -- NULL = usages illimités
  uses_count  SMALLINT UNSIGNED NOT NULL DEFAULT 0,
  expires_at  DATETIME        DEFAULT NULL,
  revoked_at  DATETIME        DEFAULT NULL,
  created_at  TIMESTAMP       NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_invitations_code (code),
  KEY ix_invitations_creator (created_by),
  CONSTRAINT fk_invitations_creator
    FOREIGN KEY (created_by) REFERENCES members (id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE invitation_uses (
  invitation_id BIGINT UNSIGNED NOT NULL,
  member_id     BIGINT UNSIGNED NOT NULL,
  used_at       TIMESTAMP       NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (invitation_id, member_id),
  KEY ix_invitation_uses_member (member_id),
  CONSTRAINT fk_invitation_uses_invitation
    FOREIGN KEY (invitation_id) REFERENCES invitations (id) ON DELETE CASCADE,
  CONSTRAINT fk_invitation_uses_member
    FOREIGN KEY (member_id) REFERENCES members (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- -----------------------------------------------------------------------------
-- 5. Médias (uploadés, privés : servis uniquement par l'API après contrôle)
-- -----------------------------------------------------------------------------
CREATE TABLE media_assets (
  id            BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  public_id     VARCHAR(32)     NOT NULL,
  owner_id      BIGINT UNSIGNED DEFAULT NULL,
  -- Chemin relatif à backend/storage/media (jamais exposé tel quel).
  storage_path  VARCHAR(255)    NOT NULL,
  mime_type     VARCHAR(100)    NOT NULL,
  byte_size     INT UNSIGNED    NOT NULL,
  width         SMALLINT UNSIGNED DEFAULT NULL,
  height        SMALLINT UNSIGNED DEFAULT NULL,
  checksum      CHAR(64)        NOT NULL,
  created_at    TIMESTAMP       NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_media_assets_public_id (public_id),
  KEY ix_media_assets_owner (owner_id),
  KEY ix_media_assets_checksum (checksum),
  CONSTRAINT fk_media_assets_owner
    FOREIGN KEY (owner_id) REFERENCES members (id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  COMMENT='Fichiers uploadés (images de posts, couvertures, vidéos premium)';

-- -----------------------------------------------------------------------------
-- 6. Mur de la communauté : posts, réactions, commentaires
-- -----------------------------------------------------------------------------
CREATE TABLE posts (
  id              BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  public_id       VARCHAR(32)     NOT NULL,
  author_id       BIGINT UNSIGNED NOT NULL,
  category        ENUM('discussion','fanart','live','ai') NOT NULL,
  body            TEXT            NOT NULL,
  media_id        BIGINT UNSIGNED DEFAULT NULL,
  status          ENUM('pending','published','removed') NOT NULL DEFAULT 'published',
  reactions_count INT UNSIGNED    NOT NULL DEFAULT 0,
  comments_count  INT UNSIGNED    NOT NULL DEFAULT 0,
  created_at      TIMESTAMP       NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at      TIMESTAMP       NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  removed_at      DATETIME        DEFAULT NULL,
  removed_by      BIGINT UNSIGNED DEFAULT NULL,
  PRIMARY KEY (id),
  UNIQUE KEY uq_posts_public_id (public_id),
  KEY ix_posts_feed (status, created_at),
  KEY ix_posts_author (author_id, created_at),
  KEY ix_posts_category (category, status, created_at),
  KEY ix_posts_media (media_id),
  KEY ix_posts_remover (removed_by),
  CONSTRAINT fk_posts_author
    FOREIGN KEY (author_id) REFERENCES members (id) ON DELETE CASCADE,
  CONSTRAINT fk_posts_media
    FOREIGN KEY (media_id) REFERENCES media_assets (id) ON DELETE SET NULL,
  CONSTRAINT fk_posts_remover
    FOREIGN KEY (removed_by) REFERENCES members (id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  COMMENT='Posts du Wall (body = champ JSON "text")';

CREATE TABLE post_reactions (
  post_id     BIGINT UNSIGNED NOT NULL,
  member_id   BIGINT UNSIGNED NOT NULL,
  created_at  TIMESTAMP       NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (post_id, member_id),
  KEY ix_post_reactions_member (member_id),
  CONSTRAINT fk_post_reactions_post
    FOREIGN KEY (post_id) REFERENCES posts (id) ON DELETE CASCADE,
  CONSTRAINT fk_post_reactions_member
    FOREIGN KEY (member_id) REFERENCES members (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  COMMENT='Une réaction par membre et par post (posts.reactions_count en cache)';

CREATE TABLE comments (
  id          BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  public_id   VARCHAR(32)     NOT NULL,
  post_id     BIGINT UNSIGNED NOT NULL,
  author_id   BIGINT UNSIGNED NOT NULL,
  body        VARCHAR(1000)   NOT NULL,
  status      ENUM('pending','published','removed') NOT NULL DEFAULT 'published',
  created_at  TIMESTAMP       NOT NULL DEFAULT CURRENT_TIMESTAMP,
  removed_at  DATETIME        DEFAULT NULL,
  removed_by  BIGINT UNSIGNED DEFAULT NULL,
  PRIMARY KEY (id),
  UNIQUE KEY uq_comments_public_id (public_id),
  KEY ix_comments_post (post_id, created_at),
  KEY ix_comments_author (author_id, created_at),
  KEY ix_comments_remover (removed_by),
  CONSTRAINT fk_comments_post
    FOREIGN KEY (post_id) REFERENCES posts (id) ON DELETE CASCADE,
  CONSTRAINT fk_comments_author
    FOREIGN KEY (author_id) REFERENCES members (id) ON DELETE CASCADE,
  CONSTRAINT fk_comments_remover
    FOREIGN KEY (removed_by) REFERENCES members (id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  COMMENT='Commentaires du Wall (body = champ JSON "text")';

-- -----------------------------------------------------------------------------
-- 7. Annonces officielles (espace Ellene, page d'accueil)
-- -----------------------------------------------------------------------------
CREATE TABLE announcements (
  id            BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  public_id     VARCHAR(32)     NOT NULL,
  author_id     BIGINT UNSIGNED DEFAULT NULL,
  kind          ENUM('news','announcement','photo','video') NOT NULL,
  title         VARCHAR(160)    NOT NULL,
  body          TEXT            NOT NULL,
  media_id      BIGINT UNSIGNED DEFAULT NULL,
  published_on  DATE            NOT NULL,
  status        ENUM('draft','published','archived') NOT NULL DEFAULT 'published',
  created_at    TIMESTAMP       NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at    TIMESTAMP       NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_announcements_public_id (public_id),
  KEY ix_announcements_feed (status, published_on),
  KEY ix_announcements_author (author_id),
  KEY ix_announcements_media (media_id),
  CONSTRAINT fk_announcements_author
    FOREIGN KEY (author_id) REFERENCES members (id) ON DELETE SET NULL,
  CONSTRAINT fk_announcements_media
    FOREIGN KEY (media_id) REFERENCES media_assets (id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  COMMENT='Annonces / news / photos / vidéos publiées par Ellene';

-- -----------------------------------------------------------------------------
-- 8. Événements et présences (RSVP)
-- -----------------------------------------------------------------------------
CREATE TABLE events (
  id              BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  public_id       VARCHAR(32)     NOT NULL,
  title           VARCHAR(160)    NOT NULL,
  description     TEXT            NOT NULL,
  starts_at       DATETIME        NOT NULL,
  duration_min    SMALLINT UNSIGNED NOT NULL DEFAULT 60,
  kind            ENUM('tiktok_live','community','premiere') NOT NULL,
  media_id        BIGINT UNSIGNED DEFAULT NULL,
  premium_only    TINYINT(1)      NOT NULL DEFAULT 0,
  attendees_count INT UNSIGNED    NOT NULL DEFAULT 0,
  status          ENUM('scheduled','live','completed','cancelled') NOT NULL DEFAULT 'scheduled',
  created_by      BIGINT UNSIGNED DEFAULT NULL,
  created_at      TIMESTAMP       NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at      TIMESTAMP       NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_events_public_id (public_id),
  KEY ix_events_schedule (status, starts_at),
  KEY ix_events_creator (created_by),
  KEY ix_events_media (media_id),
  CONSTRAINT fk_events_creator
    FOREIGN KEY (created_by) REFERENCES members (id) ON DELETE SET NULL,
  CONSTRAINT fk_events_media
    FOREIGN KEY (media_id) REFERENCES media_assets (id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  COMMENT='LIVEs TikTok, événements communauté et avant-premières';

CREATE TABLE event_rsvps (
  event_id    BIGINT UNSIGNED NOT NULL,
  member_id   BIGINT UNSIGNED NOT NULL,
  status      ENUM('going','interested') NOT NULL,
  created_at  TIMESTAMP       NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at  TIMESTAMP       NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (event_id, member_id),
  KEY ix_event_rsvps_member (member_id),
  CONSTRAINT fk_event_rsvps_event
    FOREIGN KEY (event_id) REFERENCES events (id) ON DELETE CASCADE,
  CONSTRAINT fk_event_rsvps_member
    FOREIGN KEY (member_id) REFERENCES members (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  COMMENT='events.attendees_count = nombre de RSVP "going" (cache)';

-- -----------------------------------------------------------------------------
-- 9. Oracle : sondages, options, votes
-- -----------------------------------------------------------------------------
CREATE TABLE polls (
  id          BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  public_id   VARCHAR(32)     NOT NULL,
  question    VARCHAR(200)    NOT NULL,
  closes_at   DATETIME        NOT NULL,
  status      ENUM('open','closed') NOT NULL DEFAULT 'open',
  created_by  BIGINT UNSIGNED DEFAULT NULL,
  created_at  TIMESTAMP       NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at  TIMESTAMP       NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_polls_public_id (public_id),
  KEY ix_polls_status (status, closes_at),
  KEY ix_polls_creator (created_by),
  CONSTRAINT fk_polls_creator
    FOREIGN KEY (created_by) REFERENCES members (id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  COMMENT='Sondages communautaires (statut "closed" ou date dépassée)';

CREATE TABLE poll_options (
  id           BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  poll_id      BIGINT UNSIGNED NOT NULL,
  label        VARCHAR(120)    NOT NULL,
  position     SMALLINT UNSIGNED NOT NULL,
  votes_count  INT UNSIGNED    NOT NULL DEFAULT 0,
  PRIMARY KEY (id),
  UNIQUE KEY uq_poll_options_position (poll_id, position),
  -- Index requis par la FK composite de poll_votes (poll_id, option_id).
  KEY ix_poll_options_poll_id (poll_id, id),
  CONSTRAINT fk_poll_options_poll
    FOREIGN KEY (poll_id) REFERENCES polls (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE poll_votes (
  poll_id     BIGINT UNSIGNED NOT NULL,
  option_id   BIGINT UNSIGNED NOT NULL,
  member_id   BIGINT UNSIGNED NOT NULL,
  created_at  TIMESTAMP       NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (poll_id, member_id),
  KEY ix_poll_votes_option (option_id),
  KEY ix_poll_votes_member (member_id),
  -- Garantit que l'option votée appartient bien au sondage (et cascade).
  CONSTRAINT fk_poll_votes_option
    FOREIGN KEY (poll_id, option_id) REFERENCES poll_options (poll_id, id) ON DELETE CASCADE,
  CONSTRAINT fk_poll_votes_member
    FOREIGN KEY (member_id) REFERENCES members (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  COMMENT='Un seul vote par membre et par sondage (poll_options.votes_count en cache)';

-- -----------------------------------------------------------------------------
-- 10. Galerie IA : collections et œuvres
-- -----------------------------------------------------------------------------
CREATE TABLE collections (
  id           BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  slug         VARCHAR(40)     NOT NULL,
  title        VARCHAR(120)    NOT NULL,
  description  VARCHAR(280)    NOT NULL DEFAULT '',
  sort_order   SMALLINT UNSIGNED NOT NULL DEFAULT 0,
  created_at   TIMESTAMP       NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_collections_slug (slug)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  COMMENT='Collections de la galerie (Digital Pantheon, Sacred Objects…)';

CREATE TABLE gallery_items (
  id                   BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  public_id            VARCHAR(32)     NOT NULL,
  title                VARCHAR(160)    NOT NULL,
  media_type           ENUM('image','video') NOT NULL,
  category             ENUM('deities','architecture','artifacts','portraits') NOT NULL,
  collection_id        BIGINT UNSIGNED DEFAULT NULL,
  media_id             BIGINT UNSIGNED DEFAULT NULL,
  thumbnail_media_id   BIGINT UNSIGNED DEFAULT NULL,
  creator_id           BIGINT UNSIGNED DEFAULT NULL,
  tool                 VARCHAR(120)    NOT NULL DEFAULT '',
  description          TEXT            NOT NULL,
  status               ENUM('draft','published','removed') NOT NULL DEFAULT 'published',
  created_at           TIMESTAMP       NOT NULL DEFAULT CURRENT_TIMESTAMP,
  published_at         DATE            DEFAULT NULL,
  PRIMARY KEY (id),
  UNIQUE KEY uq_gallery_items_public_id (public_id),
  KEY ix_gallery_feed (status, published_at),
  KEY ix_gallery_category (category, media_type, status),
  KEY ix_gallery_collection (collection_id),
  KEY ix_gallery_creator (creator_id),
  KEY ix_gallery_media (media_id),
  KEY ix_gallery_thumb (thumbnail_media_id),
  CONSTRAINT fk_gallery_collection
    FOREIGN KEY (collection_id) REFERENCES collections (id) ON DELETE SET NULL,
  CONSTRAINT fk_gallery_media
    FOREIGN KEY (media_id) REFERENCES media_assets (id) ON DELETE SET NULL,
  CONSTRAINT fk_gallery_thumbnail
    FOREIGN KEY (thumbnail_media_id) REFERENCES media_assets (id) ON DELETE SET NULL,
  CONSTRAINT fk_gallery_creator
    FOREIGN KEY (creator_id) REFERENCES members (id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  COMMENT='Œuvres IA (image ou vidéo) et crédits créateur/outil';

-- -----------------------------------------------------------------------------
-- 11. Sanctuaire : contenus Premium
-- -----------------------------------------------------------------------------
CREATE TABLE premium_items (
  id                BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  public_id         VARCHAR(32)     NOT NULL,
  kind              ENUM('video','bts','creation','announcement','collection') NOT NULL,
  title             VARCHAR(160)    NOT NULL,
  description       TEXT            NOT NULL,
  media_id          BIGINT UNSIGNED DEFAULT NULL,   -- vignette / couverture
  asset_id          BIGINT UNSIGNED DEFAULT NULL,   -- flux vidéo ou fichier
  duration_seconds  INT UNSIGNED    DEFAULT NULL,
  status            ENUM('draft','published','archived') NOT NULL DEFAULT 'published',
  published_at      DATE            DEFAULT NULL,
  created_at        TIMESTAMP       NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at        TIMESTAMP       NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_premium_items_public_id (public_id),
  KEY ix_premium_feed (status, published_at),
  KEY ix_premium_kind (kind, status),
  KEY ix_premium_media (media_id),
  KEY ix_premium_asset (asset_id),
  CONSTRAINT fk_premium_media
    FOREIGN KEY (media_id) REFERENCES media_assets (id) ON DELETE SET NULL,
  CONSTRAINT fk_premium_asset
    FOREIGN KEY (asset_id) REFERENCES media_assets (id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  COMMENT='Contenus réservés au rôle premium/admin/ellene';

-- -----------------------------------------------------------------------------
-- 12. Abonnements Premium (source de vérité du rôle effectif "premium")
-- -----------------------------------------------------------------------------
CREATE TABLE subscription_plans (
  id               BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  code             VARCHAR(20)     NOT NULL,            -- monthly | annual
  name             VARCHAR(80)     NOT NULL,
  amount           DECIMAL(10,2)   NOT NULL,
  currency         CHAR(3)         NOT NULL DEFAULT 'USD',
  billing_interval ENUM('month','year') NOT NULL,
  is_active        TINYINT(1)      NOT NULL DEFAULT 1,
  created_at       TIMESTAMP       NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at       TIMESTAMP       NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_subscription_plans_code (code),
  CONSTRAINT ck_subscription_plans_amount CHECK (amount >= 0)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE subscriptions (
  id                   BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  public_id            VARCHAR(32)     NOT NULL,
  member_id            BIGINT UNSIGNED NOT NULL,
  plan_id              BIGINT UNSIGNED NOT NULL,
  status               ENUM('active','past_due','cancelled','expired') NOT NULL DEFAULT 'active',
  started_at           DATETIME        NOT NULL,
  current_period_end   DATETIME        NOT NULL,
  cancel_at_period_end TINYINT(1)      NOT NULL DEFAULT 0,
  cancelled_at         DATETIME        DEFAULT NULL,
  provider             VARCHAR(40)     NOT NULL DEFAULT 'manual',
  provider_ref         VARCHAR(120)    DEFAULT NULL,
  created_at           TIMESTAMP       NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at           TIMESTAMP       NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_subscriptions_public_id (public_id),
  KEY ix_subscriptions_member (member_id, status),
  KEY ix_subscriptions_period (status, current_period_end),
  KEY ix_subscriptions_plan (plan_id),
  CONSTRAINT fk_subscriptions_member
    FOREIGN KEY (member_id) REFERENCES members (id) ON DELETE CASCADE,
  CONSTRAINT fk_subscriptions_plan
    FOREIGN KEY (plan_id) REFERENCES subscription_plans (id) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  COMMENT='Abonnements actifs/historiques — un seul actif par membre (règle applicative)';

-- -----------------------------------------------------------------------------
-- 13. Boutique : produits, panier
-- -----------------------------------------------------------------------------
CREATE TABLE products (
  id              BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  public_id       VARCHAR(32)     NOT NULL,
  slug            VARCHAR(60)     NOT NULL,
  name            VARCHAR(160)    NOT NULL,
  category        ENUM('apparel','jewelry','music','digital') NOT NULL,
  is_digital      TINYINT(1)      NOT NULL DEFAULT 0,
  price           DECIMAL(10,2)   NOT NULL,
  currency        CHAR(3)         NOT NULL DEFAULT 'USD',
  media_id        BIGINT UNSIGNED DEFAULT NULL,
  description     TEXT            NOT NULL,
  is_featured     TINYINT(1)      NOT NULL DEFAULT 0,
  stock_quantity  INT             DEFAULT NULL,          -- NULL = illimité / digital
  status          ENUM('draft','active','archived') NOT NULL DEFAULT 'active',
  created_at      TIMESTAMP       NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at      TIMESTAMP       NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_products_public_id (public_id),
  UNIQUE KEY uq_products_slug (slug),
  KEY ix_products_catalog (status, category),
  KEY ix_products_featured (is_featured, status),
  KEY ix_products_media (media_id),
  CONSTRAINT fk_products_media
    FOREIGN KEY (media_id) REFERENCES media_assets (id) ON DELETE SET NULL,
  CONSTRAINT ck_products_price CHECK (price >= 0),
  CONSTRAINT ck_products_stock CHECK (stock_quantity IS NULL OR stock_quantity >= 0)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE carts (
  id          BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  member_id   BIGINT UNSIGNED NOT NULL,
  created_at  TIMESTAMP       NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at  TIMESTAMP       NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_carts_member (member_id),
  CONSTRAINT fk_carts_member
    FOREIGN KEY (member_id) REFERENCES members (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE cart_items (
  id          BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  cart_id     BIGINT UNSIGNED NOT NULL,
  product_id  BIGINT UNSIGNED NOT NULL,
  quantity    SMALLINT UNSIGNED NOT NULL DEFAULT 1,
  added_at    TIMESTAMP       NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_cart_items_product (cart_id, product_id),
  KEY ix_cart_items_product (product_id),
  CONSTRAINT fk_cart_items_cart
    FOREIGN KEY (cart_id) REFERENCES carts (id) ON DELETE CASCADE,
  CONSTRAINT fk_cart_items_product
    FOREIGN KEY (product_id) REFERENCES products (id) ON DELETE CASCADE,
  CONSTRAINT ck_cart_items_quantity CHECK (quantity > 0)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- -----------------------------------------------------------------------------
-- 14. Commandes, paiements et journal des achats (historique Membership)
-- -----------------------------------------------------------------------------
CREATE TABLE orders (
  id            BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  public_id     VARCHAR(32)     NOT NULL,
  member_id     BIGINT UNSIGNED NOT NULL,
  status        ENUM('pending','paid','refunded','cancelled') NOT NULL DEFAULT 'pending',
  subtotal      DECIMAL(10,2)   NOT NULL,
  total         DECIMAL(10,2)   NOT NULL,
  currency      CHAR(3)         NOT NULL DEFAULT 'USD',
  placed_at     DATETIME        NOT NULL,
  paid_at       DATETIME        DEFAULT NULL,
  provider      VARCHAR(40)     NOT NULL DEFAULT 'manual',
  provider_ref  VARCHAR(120)    DEFAULT NULL,
  created_at    TIMESTAMP       NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_orders_public_id (public_id),
  KEY ix_orders_member (member_id, placed_at),
  KEY ix_orders_status (status, placed_at),
  CONSTRAINT fk_orders_member
    FOREIGN KEY (member_id) REFERENCES members (id) ON DELETE CASCADE,
  CONSTRAINT ck_orders_totals CHECK (subtotal >= 0 AND total >= 0)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE order_items (
  id            BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  order_id      BIGINT UNSIGNED NOT NULL,
  product_id    BIGINT UNSIGNED DEFAULT NULL,   -- SET NULL : la ligne reste un instantané
  product_name  VARCHAR(160)    NOT NULL,
  unit_price    DECIMAL(10,2)   NOT NULL,
  quantity      SMALLINT UNSIGNED NOT NULL,
  is_digital    TINYINT(1)      NOT NULL DEFAULT 0,
  PRIMARY KEY (id),
  KEY ix_order_items_order (order_id),
  KEY ix_order_items_product (product_id),
  CONSTRAINT fk_order_items_order
    FOREIGN KEY (order_id) REFERENCES orders (id) ON DELETE CASCADE,
  CONSTRAINT fk_order_items_product
    FOREIGN KEY (product_id) REFERENCES products (id) ON DELETE SET NULL,
  CONSTRAINT ck_order_items_quantity CHECK (quantity > 0),
  CONSTRAINT ck_order_items_price CHECK (unit_price >= 0)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE payments (
  id               BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  order_id         BIGINT UNSIGNED DEFAULT NULL,
  subscription_id  BIGINT UNSIGNED DEFAULT NULL,
  provider         VARCHAR(40)     NOT NULL DEFAULT 'manual',
  provider_ref     VARCHAR(120)    DEFAULT NULL,
  amount           DECIMAL(10,2)   NOT NULL,
  currency         CHAR(3)         NOT NULL DEFAULT 'USD',
  status           ENUM('pending','succeeded','failed','refunded') NOT NULL DEFAULT 'pending',
  paid_at          DATETIME        DEFAULT NULL,
  created_at       TIMESTAMP       NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY ix_payments_order (order_id),
  KEY ix_payments_subscription (subscription_id),
  KEY ix_payments_status (status, created_at),
  CONSTRAINT fk_payments_order
    FOREIGN KEY (order_id) REFERENCES orders (id) ON DELETE SET NULL,
  CONSTRAINT fk_payments_subscription
    FOREIGN KEY (subscription_id) REFERENCES subscriptions (id) ON DELETE SET NULL,
  CONSTRAINT ck_payments_amount CHECK (amount >= 0),
  CONSTRAINT ck_payments_target
    CHECK (order_id IS NOT NULL OR subscription_id IS NOT NULL)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  COMMENT='Traces de paiement (v1 : simulé, schéma prêt pour Stripe/PayPal)';

CREATE TABLE purchases (
  id               BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  public_id        VARCHAR(32)     NOT NULL,
  member_id        BIGINT UNSIGNED NOT NULL,
  kind             ENUM('order','subscription','manual') NOT NULL,
  label            VARCHAR(160)    NOT NULL,
  amount           DECIMAL(10,2)   NOT NULL,
  currency         CHAR(3)         NOT NULL DEFAULT 'USD',
  occurred_on      DATE            NOT NULL,
  order_id         BIGINT UNSIGNED DEFAULT NULL,
  subscription_id  BIGINT UNSIGNED DEFAULT NULL,
  created_at       TIMESTAMP       NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_purchases_public_id (public_id),
  KEY ix_purchases_history (member_id, occurred_on),
  KEY ix_purchases_order (order_id),
  KEY ix_purchases_subscription (subscription_id),
  CONSTRAINT fk_purchases_member
    FOREIGN KEY (member_id) REFERENCES members (id) ON DELETE CASCADE,
  CONSTRAINT fk_purchases_order
    FOREIGN KEY (order_id) REFERENCES orders (id) ON DELETE SET NULL,
  CONSTRAINT fk_purchases_subscription
    FOREIGN KEY (subscription_id) REFERENCES subscriptions (id) ON DELETE SET NULL,
  CONSTRAINT ck_purchases_amount CHECK (amount >= 0)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  COMMENT='Journal dénormalisé alimentant GET /purchases (label/amount/date)';

-- -----------------------------------------------------------------------------
-- 15. Papyrus : éditions, blocs ordonnés, abonnements
-- -----------------------------------------------------------------------------
CREATE TABLE newsletters (
  id               BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  public_id        VARCHAR(32)     NOT NULL,   -- ex. "papyrus-14" (route front)
  slug             VARCHAR(32)     NOT NULL,
  issue            SMALLINT UNSIGNED NOT NULL,
  title            VARCHAR(160)    NOT NULL,
  subtitle         VARCHAR(280)    NOT NULL,
  cover_media_id   BIGINT UNSIGNED DEFAULT NULL,
  reading_minutes  TINYINT UNSIGNED NOT NULL DEFAULT 1,
  author_id        BIGINT UNSIGNED DEFAULT NULL,
  published_on     DATE            NOT NULL,
  status           ENUM('draft','published','archived') NOT NULL DEFAULT 'published',
  created_at       TIMESTAMP       NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at       TIMESTAMP       NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_newsletters_public_id (public_id),
  UNIQUE KEY uq_newsletters_slug (slug),
  UNIQUE KEY uq_newsletters_issue (issue),
  KEY ix_newsletters_feed (status, published_on),
  KEY ix_newsletters_author (author_id),
  KEY ix_newsletters_cover (cover_media_id),
  CONSTRAINT fk_newsletters_cover
    FOREIGN KEY (cover_media_id) REFERENCES media_assets (id) ON DELETE SET NULL,
  CONSTRAINT fk_newsletters_author
    FOREIGN KEY (author_id) REFERENCES members (id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  COMMENT='Éditions de la lettre Papyrus (contenu par blocs, jamais du HTML)';

CREATE TABLE newsletter_blocks (
  id            BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  newsletter_id BIGINT UNSIGNED NOT NULL,
  position      SMALLINT UNSIGNED NOT NULL,     -- 1..n, ordre de lecture
  kind          ENUM('intro','heading','paragraph','quote','image','list','link') NOT NULL,
  body          TEXT            DEFAULT NULL,   -- intro/heading/paragraph/quote
  author        VARCHAR(80)     DEFAULT NULL,   -- quote
  media_id      BIGINT UNSIGNED DEFAULT NULL,   -- image
  caption       VARCHAR(200)    DEFAULT NULL,   -- image
  list_title    VARCHAR(160)    DEFAULT NULL,   -- list
  items         JSON            DEFAULT NULL,   -- list : ["…", "…"]
  link_label    VARCHAR(80)     DEFAULT NULL,   -- link
  link_path     VARCHAR(32)     DEFAULT NULL,   -- link : route interne validée
  created_at    TIMESTAMP       NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_newsletter_blocks_position (newsletter_id, position),
  KEY ix_newsletter_blocks_media (media_id),
  CONSTRAINT fk_newsletter_blocks_newsletter
    FOREIGN KEY (newsletter_id) REFERENCES newsletters (id) ON DELETE CASCADE,
  CONSTRAINT fk_newsletter_blocks_media
    FOREIGN KEY (media_id) REFERENCES media_assets (id) ON DELETE SET NULL,
  CONSTRAINT ck_nl_blocks_text
    CHECK (kind NOT IN ('intro','heading','paragraph','quote') OR body IS NOT NULL),
  CONSTRAINT ck_nl_blocks_image
    CHECK (kind <> 'image' OR media_id IS NOT NULL),
  CONSTRAINT ck_nl_blocks_list
    CHECK (kind <> 'list' OR items IS NOT NULL),
  CONSTRAINT ck_nl_blocks_link
    CHECK (kind <> 'link' OR (link_label IS NOT NULL AND link_path IS NOT NULL)),
  CONSTRAINT ck_nl_blocks_link_path
    CHECK (
      link_path IS NULL OR link_path IN (
        '/wall','/members','/events','/ellene','/sanctuary',
        '/gallery','/oracle','/shop','/membership'
      )
    )
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  COMMENT='Blocs typés d''une édition (body = champ JSON "text")';

CREATE TABLE newsletter_subscriptions (
  id              BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  member_id       BIGINT UNSIGNED DEFAULT NULL,
  email           VARCHAR(190)    DEFAULT NULL,
  source          ENUM('account','signup','import') NOT NULL DEFAULT 'account',
  subscribed_at   TIMESTAMP       NOT NULL DEFAULT CURRENT_TIMESTAMP,
  unsubscribed_at DATETIME        DEFAULT NULL,
  PRIMARY KEY (id),
  UNIQUE KEY uq_newsletter_sub_member (member_id),
  UNIQUE KEY uq_newsletter_sub_email (email),
  CONSTRAINT fk_newsletter_sub_member
    FOREIGN KEY (member_id) REFERENCES members (id) ON DELETE CASCADE,
  CONSTRAINT ck_newsletter_sub_target
    CHECK (member_id IS NOT NULL OR email IS NOT NULL)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  COMMENT='Inscription Papyrus (compte membre ou e-mail externe futur)';

-- -----------------------------------------------------------------------------
-- 16. Notifications (fan-out à l'écriture : une ligne par destinataire)
-- -----------------------------------------------------------------------------
CREATE TABLE notifications (
  id            BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  public_id     VARCHAR(32)     NOT NULL,
  member_id     BIGINT UNSIGNED NOT NULL,          -- destinataire
  kind          ENUM('post','comment','reaction','event','announcement','premium') NOT NULL,
  message       VARCHAR(255)    NOT NULL,          -- champ JSON "text"
  link          VARCHAR(64)     NOT NULL,          -- route interne ('/wall', …)
  actor_id      BIGINT UNSIGNED DEFAULT NULL,      -- auteur de l'action
  subject_type  VARCHAR(24)     DEFAULT NULL,      -- 'post', 'comment', 'event'…
  subject_id    BIGINT UNSIGNED DEFAULT NULL,      -- id interne, pas de FK (polymorphe)
  read_at       DATETIME        DEFAULT NULL,
  created_at    TIMESTAMP       NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_notifications_public_id (public_id),
  KEY ix_notifications_inbox (member_id, read_at, created_at),
  KEY ix_notifications_actor (actor_id),
  CONSTRAINT fk_notifications_member
    FOREIGN KEY (member_id) REFERENCES members (id) ON DELETE CASCADE,
  CONSTRAINT fk_notifications_actor
    FOREIGN KEY (actor_id) REFERENCES members (id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- -----------------------------------------------------------------------------
-- 17. Audit des actions d'administration / modération
-- -----------------------------------------------------------------------------
CREATE TABLE audit_log (
  id           BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  actor_id     BIGINT UNSIGNED DEFAULT NULL,
  action       VARCHAR(60)     NOT NULL,   -- member.suspend, post.remove, event.create…
  target_type  VARCHAR(30)     NOT NULL,
  target_id    BIGINT UNSIGNED DEFAULT NULL,
  payload      JSON            DEFAULT NULL,
  ip_address   VARBINARY(16)   DEFAULT NULL,
  created_at   TIMESTAMP       NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY ix_audit_created (created_at),
  KEY ix_audit_actor (actor_id, created_at),
  KEY ix_audit_target (target_type, target_id),
  CONSTRAINT fk_audit_actor
    FOREIGN KEY (actor_id) REFERENCES members (id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- -----------------------------------------------------------------------------
-- 18. Réglages applicatifs (clé/valeur JSON)
-- -----------------------------------------------------------------------------
CREATE TABLE settings (
  setting_key  VARCHAR(64)  NOT NULL,
  value        JSON         NOT NULL,
  updated_at   TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (setting_key)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- -----------------------------------------------------------------------------
-- 19. Vue publique des membres (jamais email ni hash)
-- -----------------------------------------------------------------------------
CREATE VIEW v_public_members AS
SELECT
  public_id,
  display_name,
  username,
  gender,
  bio,
  country,
  role,
  status,
  is_official,
  hue,
  cover_url,
  joined_at
FROM members;

-- -----------------------------------------------------------------------------
-- 20. Enregistrement de la version de schéma
-- -----------------------------------------------------------------------------
INSERT INTO schema_migrations (version, description)
VALUES ('001', 'Schéma initial du backend MASRI HEAT');

SET FOREIGN_KEY_CHECKS = 1;








