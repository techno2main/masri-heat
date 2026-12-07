-- =============================================================================
-- MASRI HEAT — 002-seed-core.sql
-- Données de référence + comptes de démonstration
-- À exécuter APRÈS 001-schema.sql, dans la même base.
--
--   mysql -u root ellene_masri_heat -e "source C:/…/_docs/sql/002-seed-core.sql"
--
-- Mot de passe commun à tous les comptes de démo : Masri2026!
-- (argon2id). À ne JAMAIS conserver en production : changer les mots de passe
-- et/ou supprimer les comptes non utilisés avant la mise en ligne.
-- =============================================================================

SET NAMES utf8mb4;
SET time_zone = '+00:00';

-- -----------------------------------------------------------------------------
-- 1. Badges (codes = clés i18n badge.<code>)
-- -----------------------------------------------------------------------------
INSERT INTO badges (code, label_en, label_fr, label_es, sort_order) VALUES
  ('artist', 'Artist', 'Artiste', 'Artista', 1),
  ('official', 'Official', 'Officiel', 'Oficial', 2),
  ('founder', 'Founder', 'Fondateur', 'Fundador', 3),
  ('architect', 'Architect', 'Architecte', 'Arquitecto', 4),
  ('oracle', 'Oracle', 'Oracle', CONVERT(0x4F72C3A163756C6F USING utf8mb4), 5),
  ('moderator', 'Moderator', CONVERT(0x4D6F64C3A9726174657572 USING utf8mb4), 'Moderador', 6),
  ('early', 'Early Member', 'Membre fondateur', 'Miembro fundador', 7),
  ('premium', 'Premium', 'Premium', 'Premium', 8),
  ('king', 'King', 'Roi', 'Rey', 9),
  ('guardian', 'Guardian', 'Gardien', CONVERT(0x477561726469C3A16E USING utf8mb4), 10),
  ('security', 'Security', CONVERT(0x53C3A96375726974C3A9 USING utf8mb4), 'Seguridad', 11);

-- -----------------------------------------------------------------------------
-- 2. Formules Premium (remplace APP_CONFIG.premiumPlans comme source de vérité)
-- -----------------------------------------------------------------------------
INSERT INTO subscription_plans (code, name, amount, currency, billing_interval) VALUES
  ('monthly', 'Premium — monthly', 9.99, 'USD', 'month'),
  ('annual',  'Premium — annual', 89.00, 'USD', 'year');

-- -----------------------------------------------------------------------------
-- 3. Invitations de démonstration (celles de src/data/mock.ts)
-- -----------------------------------------------------------------------------
INSERT INTO invitations (code, max_uses) VALUES
  ('HEAT-2026', NULL),
  ('NILE-GOLD', NULL),
  ('RA-SUN-77', NULL);

-- -----------------------------------------------------------------------------
-- 4. Collections de la galerie
-- -----------------------------------------------------------------------------
INSERT INTO collections (slug, title, description, sort_order) VALUES
  ('digital-pantheon', 'Digital Pantheon',
   'Dieux et déesses réinterprétés à l''ère du signal.', 10),
  ('cities-of-tomorrow', 'Cities of Tomorrow',
   'Architectures impossibles, temples et nécropoles.', 20),
  ('sacred-objects', 'Sacred Objects',
   'Amulettes, scarabées et portes scellées.', 30);

-- -----------------------------------------------------------------------------
-- 5. Réglages applicatifs
-- -----------------------------------------------------------------------------
INSERT INTO settings (setting_key, value) VALUES
  ('app.default_locale', '"en"'),
  ('app.currency', '"USD"'),
  ('media.max_upload_bytes', '1572864');

-- -----------------------------------------------------------------------------
-- 6. Comptes de démonstration (mêmes ids publics que le store localStorage)
--    Couvertures : /demo/*.jpg = copie des visuels de src/assets (étape 1).
-- -----------------------------------------------------------------------------
SET @demo_hash = '$argon2id$v=19$m=65536,t=4,p=2$N1p6RE5kbzQwclRNTzV3Wg$J76w6gEPvQTPd/+LhS14k38eqFMi1Zp68AsEqXeFupw';

INSERT INTO members
  (public_id, email, password_hash, display_name, username, gender, bio, country,
   role, is_official, hue, cover_url, joined_at)
VALUES
  ('ellene', 'ellene@masri-heat.test', @demo_hash,
   'Ellene', 'ellenemasri', 'female',
   'Official account. Singer, artist, owner of this temple. Based in Miami.',
   'United States', 'ellene', 1, 80, '/demo/ellene-stage.jpg', '2025-01-01'),
  ('tyson', 'tyson@masri-heat.test', @demo_hash,
   'Tys8n', 'tys8njackson', 'male',
   'Community administrator. Owner of the archive, ask me anything.',
   'France', 'admin', 0, 200, '/demo/temple-hero.jpg', '2025-02-02'),
  ('teresamiamor3', 'teresa@masri-heat.test', @demo_hash,
   'Teresa', 'teresamiamor3', 'female',
   'Illustrator. I''ve been drawing Ellene as a goddess since 2024.',
   'United States', 'premium', 0, 340, '/demo/art-queen.jpg', '2025-03-12'),
  ('gigi', 'gigipalominod917@masri-heat.test', @demo_hash,
   'Gigi', 'gigipalominod917', 'female',
   'Headphones on, volume up. Sanctuary regular.',
   'United States', 'premium', 0, 280, '/demo/art-anubis.jpg', '2025-03-28'),
  ('lisa', 'villa4104@masri-heat.test', @demo_hash,
   'Lisa', 'villa4104', 'female',
   'Los Angeles. Opera background, pop heart.',
   'United States', 'premium', 0, 20, '/demo/art-scarab.jpg', '2025-08-03'),
  ('pamela', 'pamelaloveandpeace@masri-heat.test', @demo_hash,
   'Pamela', 'pamelaloveandpeace', 'female',
   'Night-shift nurse, day-shift Masri listener. Never misses a LIVE.',
   'United States', 'premium', 0, 10, '/demo/event-live.jpg', '2025-03-01'),
  ('debbie', 'debramarie150@masri-heat.test', @demo_hash,
   'Debbie', 'debramarie150', 'female',
   'Collector of scarab charms and late-night live clips.',
   'United States', 'premium', 0, 350, '/demo/art-scarab.jpg', '2025-04-18'),
  ('moni', 'momo_waxing@masri-heat.test', @demo_hash,
   'Moni', 'momo_waxing', 'female',
   'Here for the vocals, the gold and the afterparty chats.',
   'United States', 'premium', 0, 300, '/demo/sanctuary.jpg', '2025-05-09'),
  ('sweetystar29', 'sweetystar29@masri-heat.test', @demo_hash,
   'Sweety', 'sweetystar29', 'female',
   'LIVE regular. Always the first one in the chat.',
   'United States', 'premium', 0, 15, '/demo/event-live.jpg', '2025-06-14'),
  ('ronald', '61blackberry@masri-heat.test', @demo_hash,
   'Ronald', '61blackberry', 'male',
   'I clip the best live moments so you don''t have to.',
   'United States', 'premium', 0, 25, '/demo/art-pyramid-city.jpg', '2025-05-30'),
  ('swatta', 'swatta@masri-heat.test', @demo_hash,
   'Swatta', 'logan0140', 'female',
   'Singer in training. Ellene''s covers got me through finals.',
   'United States', 'member', 0, 45, '/demo/art-queen.jpg', '2025-07-21'),
  ('sterling', 'sterling.klemisch@masri-heat.test', @demo_hash,
   'Sterling', 'sterling.klemisch', 'male',
   'Architect. Obsessed with temple geometry and golden ratios.',
   'United States', 'premium', 0, 250, '/demo/temple-hero.jpg', '2025-06-01'),
  ('morena', 'ride_or_die_queen_777@masri-heat.test', @demo_hash,
   'Morena', 'ride_or_die_queen_777', 'female',
   'AI artist. Prompt engineer by day, pharaoh by night.',
   'United States', 'premium', 0, 210, '/demo/art-anubis.jpg', '2025-03-28'),
  ('jazzy', 'jazzyj779@masri-heat.test', @demo_hash,
   'Jazzy', 'jazzyj779', 'male',
   'Cairo born, Brooklyn based. Student of the old kingdoms.',
   'United States', 'premium', 0, 140, '/demo/art-pyramid-city.jpg', '2025-09-10'),
  ('monica', 'seechka@masri-heat.test', @demo_hash,
   'Monica', 'seechka', 'female',
   'Architect. If MASRI HEAT were a building, I would draw it.',
   'United States', 'premium', 0, 60, '/demo/sanctuary.jpg', '2025-04-02'),
  ('greg', 'greg.wood187@masri-heat.test', @demo_hash,
   'Greg', 'greg.wood187', 'male',
   'History teacher. I correct hieroglyphs in fan art (kindly).',
   'United States', 'premium', 0, 180, '/demo/temple-hero.jpg', '2025-04-11'),
  ('nat', 'natharris852@masri-heat.test', @demo_hash,
   'Nat', 'natharris852', 'male',
   'Los Angeles. Here for the music, staying for the community.',
   'United States', 'premium', 0, 120, '/demo/shop-merch.jpg', '2025-09-10'),
  ('kelly', 'kellymarie6110@masri-heat.test', @demo_hash,
   'Kelly Marie', 'kellymarie6110', 'female',
   'Subtitles volunteer. Making every LIVE readable for everyone.',
   'United States', 'member', 0, 330, '/demo/sanctuary.jpg', '2025-07-07'),
  ('moha', 'moharmonees13@masri-heat.test', @demo_hash,
   'Mohar', 'moharmonees13', 'male',
   'Atlanta. Gold accessories, always.',
   'United States', 'member', 0, 35, '/demo/art-anubis.jpg', '2025-10-02'),
  ('martissia', 'martissia4bcg@masri-heat.test', @demo_hash,
   'Martissia', 'martissia4bcg', 'female',
   'Fashion student. Green, roses and butterflies.',
   'United States', 'member', 0, 150, '/demo/art-queen.jpg', '2025-05-09');

-- -----------------------------------------------------------------------------
-- 7. Badges attribués (identiques à src/data/mock.ts)
-- -----------------------------------------------------------------------------
INSERT INTO member_badges (member_id, badge_id)
SELECT m.id, b.id FROM members m JOIN badges b ON b.code IN ('official','artist','founder')
WHERE m.public_id = 'ellene';
INSERT INTO member_badges (member_id, badge_id)
SELECT m.id, b.id FROM members m JOIN badges b ON b.code = 'oracle'
WHERE m.public_id = 'ellene';
INSERT INTO member_badges (member_id, badge_id)
SELECT m.id, b.id FROM members m JOIN badges b ON b.code = 'moderator'
WHERE m.public_id = 'tyson';
INSERT INTO member_badges (member_id, badge_id)
SELECT m.id, b.id FROM members m JOIN badges b ON b.code = 'architect'
WHERE m.public_id = 'tyson';
INSERT INTO member_badges (member_id, badge_id)
SELECT m.id, b.id FROM members m JOIN badges b ON b.code = 'early'
WHERE m.public_id IN ('teresamiamor3','gigi','lisa','swatta','sweetystar29','ronald','sterling');
INSERT INTO member_badges (member_id, badge_id)
SELECT m.id, b.id FROM members m JOIN badges b ON b.code = 'guardian'
WHERE m.public_id = 'teresamiamor3';
INSERT INTO member_badges (member_id, badge_id)
SELECT m.id, b.id FROM members m JOIN badges b ON b.code = 'security'
WHERE m.public_id = 'swatta';
INSERT INTO member_badges (member_id, badge_id)
SELECT m.id, b.id FROM members m JOIN badges b ON b.code = 'king'
WHERE m.public_id = 'ronald';
INSERT INTO member_badges (member_id, badge_id)
SELECT m.id, b.id FROM members m JOIN badges b ON b.code = 'premium'
WHERE m.role = 'premium';

-- -----------------------------------------------------------------------------
-- 8. Abonnements Premium + historique d'achats de démonstration (Pamela)
-- -----------------------------------------------------------------------------
INSERT INTO subscriptions
  (public_id, member_id, plan_id, status, started_at, current_period_end, provider)
SELECT 'sub-pamela-demo', m.id, p.id, 'active',
       '2026-11-01 00:00:00', '2026-12-01 00:00:00', 'manual'
FROM members m JOIN subscription_plans p ON p.code = 'monthly'
WHERE m.public_id = 'pamela';

INSERT INTO purchases
  (public_id, member_id, kind, label, amount, currency, occurred_on)
SELECT 'h-demo-1', id, 'subscription', 'Premium — monthly', 9.99, 'USD', '2026-11-01'
FROM members WHERE public_id = 'pamela';

INSERT INTO purchases
  (public_id, member_id, kind, label, amount, currency, occurred_on)
SELECT 'h-demo-2', id, 'order', 'Digital Pantheon Art Pack', 12.00, 'USD', '2026-10-18'
FROM members WHERE public_id = 'pamela';

-- -----------------------------------------------------------------------------
-- 9. Inscriptions Papyrus (INITIAL_NEWSLETTER_SUBSCRIBERS)
-- -----------------------------------------------------------------------------
INSERT INTO newsletter_subscriptions (member_id, source)
SELECT id, 'account' FROM members
WHERE public_id IN
  ('ellene','tyson','pamela','debbie','morena','greg','kelly','lisa','nat','martissia');

-- -----------------------------------------------------------------------------
-- 10. Version de seed
-- -----------------------------------------------------------------------------
INSERT INTO schema_migrations (version, description)
VALUES ('002', 'Référentiels et comptes de démonstration');
