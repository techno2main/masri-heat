ALTER TABLE members ADD COLUMN IF NOT EXISTS avatar_url VARCHAR(500) DEFAULT NULL;
INSERT IGNORE INTO schema_migrations (version, description) VALUES ('008', 'Avatar du profil membre');
