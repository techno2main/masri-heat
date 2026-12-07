-- Add editable multilingual labels and activation state to the badge catalog.
ALTER TABLE badges
  ADD COLUMN label_en VARCHAR(80) NULL AFTER code,
  ADD COLUMN label_fr VARCHAR(80) NULL AFTER label_en,
  ADD COLUMN label_es VARCHAR(80) NULL AFTER label_fr,
  ADD COLUMN active TINYINT(1) NOT NULL DEFAULT 1 AFTER sort_order;

UPDATE badges SET label_en = CASE code
  WHEN 'official' THEN 'Official' WHEN 'founder' THEN 'Founder'
  WHEN 'moderator' THEN 'Moderator' WHEN 'early' THEN 'Early Member'
  WHEN 'artist' THEN 'Artist' WHEN 'guardian' THEN 'Guardian'
  WHEN 'security' THEN 'Security' WHEN 'king' THEN 'King'
  WHEN 'oracle' THEN 'Oracle' WHEN 'architect' THEN 'Architect'
  WHEN 'premium' THEN 'Premium' ELSE code END;
UPDATE badges SET label_fr = CASE code
  WHEN 'official' THEN 'Officiel' WHEN 'founder' THEN 'Fondateur'
  WHEN 'moderator' THEN CONVERT(0x4D6F64C3A9726174657572 USING utf8mb4)
  WHEN 'early' THEN 'Membre fondateur' WHEN 'artist' THEN 'Artiste'
  WHEN 'guardian' THEN 'Gardien'
  WHEN 'security' THEN CONVERT(0x53C3A96375726974C3A9 USING utf8mb4)
  WHEN 'king' THEN 'Roi' WHEN 'oracle' THEN 'Oracle'
  WHEN 'architect' THEN 'Architecte' WHEN 'premium' THEN 'Premium'
  ELSE code END;
UPDATE badges SET label_es = CASE code
  WHEN 'official' THEN 'Oficial' WHEN 'founder' THEN 'Fundador'
  WHEN 'moderator' THEN 'Moderador' WHEN 'early' THEN 'Miembro fundador'
  WHEN 'artist' THEN 'Artista' WHEN 'guardian' THEN CONVERT(0x477561726469C3A16E USING utf8mb4)
  WHEN 'security' THEN 'Seguridad' WHEN 'king' THEN 'Rey'
  WHEN 'oracle' THEN CONVERT(0x4F72C3A163756C6F USING utf8mb4)
  WHEN 'architect' THEN 'Arquitecto' WHEN 'premium' THEN 'Premium'
  ELSE code END;
ALTER TABLE badges
  MODIFY label_en VARCHAR(80) NOT NULL,
  MODIFY label_fr VARCHAR(80) NOT NULL,
  MODIFY label_es VARCHAR(80) NOT NULL;
