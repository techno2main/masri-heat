-- Restore unique consecutive badge positions and keep the requested order.
UPDATE badges SET sort_order = CASE code
  WHEN 'artist' THEN 1
  WHEN 'official' THEN 2
  WHEN 'founder' THEN 3
  WHEN 'architect' THEN 4
  WHEN 'oracle' THEN 5
  WHEN 'moderator' THEN 6
  WHEN 'early' THEN 7
  WHEN 'premium' THEN 8
  WHEN 'king' THEN 9
  WHEN 'guardian' THEN 10
  WHEN 'security' THEN 11
  ELSE sort_order
END;
