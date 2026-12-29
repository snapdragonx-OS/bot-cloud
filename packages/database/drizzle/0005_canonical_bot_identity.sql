-- Canonical bot identity registry for Master Bot and USER-owned bots.
-- Forward-only migration. Existing applied migrations are intentionally unchanged.

DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM owned_bot_connections c
    LEFT JOIN user_accounts u ON u.id = c.user_account_id
    WHERE u.id IS NULL
  ) THEN
    RAISE EXCEPTION 'Cannot create canonical bot identities: owned_bot_connections contains an unknown user_account_id.';
  END IF;

  IF EXISTS (
    SELECT bot_id FROM bot_auth_states
    WHERE bot_id <> 'master-bot'
      AND NOT EXISTS (SELECT 1 FROM owned_bot_connections c WHERE c.id = bot_auth_states.bot_id)
    UNION
    SELECT bot_id FROM group_configs
    WHERE bot_id <> 'master-bot'
      AND NOT EXISTS (SELECT 1 FROM owned_bot_connections c WHERE c.id = group_configs.bot_id)
  ) THEN
    RAISE EXCEPTION 'Cannot create canonical bot identities: orphan bot-scoped rows require explicit reconciliation.';
  END IF;

  IF EXISTS (SELECT 1 FROM owned_bot_connections WHERE id = 'master-bot') THEN
    RAISE EXCEPTION 'Cannot create canonical Master Bot identity: master-bot is already used by an OWN BOT connection.';
  END IF;
END $$;
--> statement-breakpoint
CREATE TYPE "bot_identity_kind" AS ENUM ('MASTER', 'OWN');
--> statement-breakpoint
CREATE TABLE "bot_identities" (
  "id" text PRIMARY KEY NOT NULL,
  "kind" "bot_identity_kind" NOT NULL,
  "owner_user_account_id" text,
  "created_at" timestamptz NOT NULL,
  CONSTRAINT "bot_identities_owner_user_account_fk" FOREIGN KEY ("owner_user_account_id") REFERENCES "user_accounts"("id") ON DELETE CASCADE,
  CONSTRAINT "bot_identities_owner_kind_ck" CHECK (
    ("kind" = 'MASTER' AND "owner_user_account_id" IS NULL) OR
    ("kind" = 'OWN' AND "owner_user_account_id" IS NOT NULL)
  )
);
--> statement-breakpoint
CREATE UNIQUE INDEX "bot_identities_id_owner_uq" ON "bot_identities" ("id", "owner_user_account_id");
--> statement-breakpoint
CREATE UNIQUE INDEX "bot_identities_master_singleton_uq" ON "bot_identities" ("kind") WHERE "kind" = 'MASTER';
--> statement-breakpoint
CREATE UNIQUE INDEX "bot_identities_owner_uq" ON "bot_identities" ("owner_user_account_id") WHERE "kind" = 'OWN';
--> statement-breakpoint
INSERT INTO "bot_identities" ("id", "kind", "owner_user_account_id", "created_at")
SELECT "id", 'OWN', "user_account_id", "created_at" FROM "owned_bot_connections";
--> statement-breakpoint
INSERT INTO "bot_identities" ("id", "kind", "owner_user_account_id", "created_at")
VALUES ('master-bot', 'MASTER', NULL, CURRENT_TIMESTAMP);
--> statement-breakpoint
ALTER TABLE "owned_bot_connections"
  ADD CONSTRAINT "owned_bot_connections_identity_owner_fk"
  FOREIGN KEY ("id", "user_account_id")
  REFERENCES "bot_identities" ("id", "owner_user_account_id") ON DELETE CASCADE;
--> statement-breakpoint
ALTER TABLE "bot_auth_states"
  ADD CONSTRAINT "bot_auth_states_bot_identity_fk"
  FOREIGN KEY ("bot_id") REFERENCES "bot_identities" ("id") ON DELETE CASCADE;
--> statement-breakpoint
ALTER TABLE "group_configs"
  ADD CONSTRAINT "group_configs_bot_identity_fk"
  FOREIGN KEY ("bot_id") REFERENCES "bot_identities" ("id") ON DELETE CASCADE;
