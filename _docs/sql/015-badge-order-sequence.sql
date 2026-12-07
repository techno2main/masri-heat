-- Keep the existing badge order but renumber it sequentially from 1.
UPDATE badges SET sort_order = CASE code
  WHEN 'official' THEN 1
  WHEN 'founder' THEN 2
  WHEN 'moderator' THEN 3
  WHEN 'early' THEN 4
  WHEN 'artist' THEN 5
  WHEN 'guardian' THEN 6
  WHEN 'security' THEN 7
  WHEN 'king' THEN 8
  WHEN 'oracle' THEN 9
  WHEN 'architect' THEN 10
  WHEN 'premium' THEN 11
  ELSE sort_order
END;
