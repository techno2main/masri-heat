-- Track targeted invitations and the external email follow-up workflow.
ALTER TABLE notifications
  MODIFY kind ENUM('post','comment','reaction','event','announcement','premium','member_joined') NOT NULL;

ALTER TABLE invitations
  ADD COLUMN recipient_email VARCHAR(190) NULL AFTER code,
  ADD COLUMN sent_at DATETIME NULL AFTER expires_at,
  ADD COLUMN sent_by BIGINT UNSIGNED NULL AFTER sent_at,
  ADD COLUMN last_reminded_at DATETIME NULL AFTER sent_by,
  ADD COLUMN last_reminded_by BIGINT UNSIGNED NULL AFTER last_reminded_at,
  ADD COLUMN reminder_count SMALLINT UNSIGNED NOT NULL DEFAULT 0 AFTER last_reminded_by,
  ADD KEY ix_invitations_recipient (recipient_email),
  ADD CONSTRAINT fk_invitations_sent_by FOREIGN KEY (sent_by) REFERENCES members (id) ON DELETE SET NULL,
  ADD CONSTRAINT fk_invitations_reminded_by FOREIGN KEY (last_reminded_by) REFERENCES members (id) ON DELETE SET NULL;

INSERT IGNORE INTO schema_migrations (version, description)
VALUES ('009', 'Suivi des invitations ciblées');
