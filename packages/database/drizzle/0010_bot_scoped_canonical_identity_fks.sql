-- WP-01: complete canonical bot identity referential integrity.
-- Forward-only migration. Existing migrations 0001-0009 are intentionally unchanged.
-- Fail closed if existing rows cannot satisfy the new canonical identity rules.

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM "bot_identities"
    WHERE "id" = 'master-bot'
      AND "kind" = 'MASTER'
      AND "owner_user_account_id" IS NULL
  ) THEN
    RAISE EXCEPTION 'Cannot add bot-scoped foreign keys: canonical MASTER identity master-bot is missing or invalid.';
  END IF;

  IF EXISTS (
    SELECT 1
    FROM "private_bot_sessions" s
    LEFT JOIN "bot_identities" bi ON bi."id" = s."bot_id"
    WHERE bi."id" IS NULL
  ) THEN
    RAISE EXCEPTION 'Cannot add private session bot identity FK: orphan bot_id values require explicit reconciliation.';
  END IF;

  IF EXISTS (
    SELECT 1
    FROM "outbound_delivery_receipts" r
    LEFT JOIN "bot_identities" bi ON bi."id" = r."bot_id"
    WHERE bi."id" IS NULL
  ) THEN
    RAISE EXCEPTION 'Cannot add outbound receipt bot identity FK: orphan bot_id values require explicit reconciliation.';
  END IF;

  IF EXISTS (
    SELECT 1
    FROM "pending_own_bot_interactions" p
    LEFT JOIN "bot_identities" bi ON bi."id" = p."bot_id"
    WHERE bi."id" IS NULL
  ) THEN
    RAISE EXCEPTION 'Cannot add pending interaction source bot identity FK: orphan bot_id values require explicit reconciliation.';
  END IF;

  IF EXISTS (
    SELECT 1
    FROM "pending_own_bot_interactions" p
    LEFT JOIN "bot_identities" target
      ON target."id" = p."target_bot_id"
     AND target."owner_user_account_id" = p."user_account_id"
     AND target."kind" = 'OWN'
    WHERE p."target_bot_id" IS NOT NULL
      AND target."id" IS NULL
  ) THEN
    RAISE EXCEPTION 'Cannot add pending interaction target ownership FK: target must be an OWN BOT owned by the interaction user; explicit reconciliation is required.';
  END IF;
END $$;
--> statement-breakpoint
ALTER TABLE "private_bot_sessions"
  ADD CONSTRAINT "private_bot_sessions_bot_identity_fk"
  FOREIGN KEY ("bot_id") REFERENCES "bot_identities" ("id") ON DELETE CASCADE;
--> statement-breakpoint
ALTER TABLE "outbound_delivery_receipts"
  ADD CONSTRAINT "outbound_delivery_receipts_bot_identity_fk"
  FOREIGN KEY ("bot_id") REFERENCES "bot_identities" ("id") ON DELETE CASCADE;
--> statement-breakpoint
CREATE INDEX "outbound_delivery_receipts_bot_id_idx"
  ON "outbound_delivery_receipts" ("bot_id");
--> statement-breakpoint
ALTER TABLE "pending_own_bot_interactions"
  ADD CONSTRAINT "pending_own_bot_interactions_bot_identity_fk"
  FOREIGN KEY ("bot_id") REFERENCES "bot_identities" ("id") ON DELETE CASCADE;
--> statement-breakpoint
ALTER TABLE "pending_own_bot_interactions"
  ADD CONSTRAINT "pending_own_bot_interactions_target_owned_bot_fk"
  FOREIGN KEY ("target_bot_id", "user_account_id")
  REFERENCES "bot_identities" ("id", "owner_user_account_id") ON DELETE CASCADE;
--> statement-breakpoint
CREATE INDEX "pending_own_bot_interactions_target_bot_user_idx"
  ON "pending_own_bot_interactions" ("target_bot_id", "user_account_id")
  WHERE "target_bot_id" IS NOT NULL;
--> statement-breakpoint
-- The MASTER identity is platform infrastructure, not an OWN BOT lifecycle record.
-- Protect it at the database boundary, including direct SQL and cascading delete paths.
CREATE FUNCTION "protect_master_bot_identity_delete"()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  IF OLD."kind" = 'MASTER' OR OLD."id" = 'master-bot' THEN
    RAISE EXCEPTION 'The MASTER BOT identity is protected and cannot be deleted.'
      USING ERRCODE = '55000';
  END IF;
  RETURN OLD;
END;
$$;
--> statement-breakpoint
CREATE TRIGGER "bot_identities_protect_master_delete_trg"
  BEFORE DELETE ON "bot_identities"
  FOR EACH ROW
  EXECUTE FUNCTION "protect_master_bot_identity_delete"();
