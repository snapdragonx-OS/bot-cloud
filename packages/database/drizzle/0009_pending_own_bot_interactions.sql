-- OD-003: persist pending OWN BOT interaction choices, never message content.
CREATE TABLE "pending_own_bot_interactions" (
  "bot_id" text NOT NULL,
  "user_account_id" text NOT NULL,
  "action" text NOT NULL,
  "target_bot_id" text,
  "created_at" timestamp with time zone NOT NULL,
  "updated_at" timestamp with time zone NOT NULL,
  CONSTRAINT "pending_own_bot_interactions_pk" PRIMARY KEY ("bot_id", "user_account_id"),
  CONSTRAINT "pending_own_bot_interactions_user_account_fk"
    FOREIGN KEY ("user_account_id") REFERENCES "user_accounts"("id") ON DELETE CASCADE,
  CONSTRAINT "pending_own_bot_interactions_action_ck"
    CHECK ("action" IN ('PAIRING_CODE', 'REVOKE_CONFIRM')),
  CONSTRAINT "pending_own_bot_interactions_target_ck"
    CHECK (("action" = 'PAIRING_CODE' AND "target_bot_id" IS NULL) OR
           ("action" = 'REVOKE_CONFIRM' AND "target_bot_id" IS NOT NULL))
);
--> statement-breakpoint
CREATE INDEX "pending_own_bot_interactions_user_account_idx"
  ON "pending_own_bot_interactions" ("user_account_id");
