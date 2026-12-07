-- Apply the requested visible badge order. Moderator and Early Member share rank 6.
UPDATE badges SET sort_order = CASE code
  WHEN 'artist' THEN 1
  WHEN 'official' THEN 2
  WHEN 'founder' THEN 3
  WHEN 'architect' THEN 4
  WHEN 'oracle' THEN 5
  WHEN 'moderator' THEN 6
  WHEN 'early' THEN 6
  WHEN 'premium' THEN 7
  WHEN 'king' THEN 8
  WHEN 'guardian' THEN 9
  WHEN 'security' THEN 10
  ELSE sort_order
END;
