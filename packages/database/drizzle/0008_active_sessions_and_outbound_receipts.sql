-- OD-003: preserve only active BOT PRIVATE interaction metadata across restarts.
-- Message bodies, prompts, image bytes, and transcripts are deliberately excluded.
CREATE TABLE "private_bot_sessions" (
  "bot_id" text NOT NULL,
  "user_account_id" text NOT NULL,
  "selected_tool" text NOT NULL,
  "created_at" timestamp with time zone NOT NULL,
  "updated_at" timestamp with time zone NOT NULL,
  CONSTRAINT "private_bot_sessions_pk" PRIMARY KEY ("bot_id", "user_account_id"),
  CONSTRAINT "private_bot_sessions_user_account_fk"
    FOREIGN KEY ("user_account_id") REFERENCES "user_accounts"("id") ON DELETE CASCADE,
  CONSTRAINT "private_bot_sessions_selected_tool_ck"
    CHECK ("selected_tool" IN ('background-remover', 'enhancer', 'upscaler', 'compressor', 'sticker', 'cartoonizer', 'colorizer', 'pdf', 'generator', 'collage'))
);
--> statement-breakpoint
CREATE INDEX "private_bot_sessions_user_account_idx" ON "private_bot_sessions" ("user_account_id");
--> statement-breakpoint
-- OD-005 / OD-022: metadata-only outbound attempt records; no message content is stored.
CREATE TABLE "outbound_delivery_receipts" (
  "id" text PRIMARY KEY NOT NULL,
  "bot_id" text NOT NULL,
  "user_account_id" text,
  "message_type" text NOT NULL,
  "provider_message_id" text,
  "status" text NOT NULL,
  "failure_code" text,
  "failure_reason" text,
  "attempted_at" timestamp with time zone NOT NULL,
  "outcome_at" timestamp with time zone,
  "updated_at" timestamp with time zone NOT NULL,
  CONSTRAINT "outbound_delivery_receipts_user_account_fk"
    FOREIGN KEY ("user_account_id") REFERENCES "user_accounts"("id") ON DELETE CASCADE,
  CONSTRAINT "outbound_delivery_receipts_message_type_ck"
    CHECK ("message_type" IN ('TEXT', 'BUTTONS', 'LIST', 'IMAGE', 'DOCUMENT')),
  CONSTRAINT "outbound_delivery_receipts_status_ck"
    CHECK ("status" IN ('UNKNOWN', 'SERVER_ACK', 'DELIVERED', 'READ', 'PLAYED', 'FAILED')),
  CONSTRAINT "outbound_delivery_receipts_failure_code_ck"
    CHECK ("failure_code" IS NULL OR "failure_code" ~ '^[0-9]{1,8}$')
);
--> statement-breakpoint
CREATE INDEX "outbound_delivery_receipts_user_account_idx" ON "outbound_delivery_receipts" ("user_account_id");
--> statement-breakpoint
CREATE UNIQUE INDEX "outbound_delivery_receipts_bot_provider_message_uq"
  ON "outbound_delivery_receipts" ("bot_id", "provider_message_id")
  WHERE "provider_message_id" IS NOT NULL;
--> statement-breakpoint
CREATE INDEX "outbound_delivery_receipts_attempted_at_idx"
  ON "outbound_delivery_receipts" ("attempted_at");
--> statement-breakpoint
CREATE INDEX "outbound_delivery_receipts_status_updated_idx"
  ON "outbound_delivery_receipts" ("status", "updated_at");
