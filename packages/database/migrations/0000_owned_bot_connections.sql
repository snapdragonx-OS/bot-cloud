CREATE TYPE "owned_bot_connection_status" AS ENUM ('PAIRING', 'CONNECTED', 'DISCONNECTED');--> statement-breakpoint

CREATE TABLE "owned_bot_connections" (
  "id" text PRIMARY KEY NOT NULL,
  "user_account_id" text NOT NULL,
  "phone_number" text NOT NULL,
  "status" "owned_bot_connection_status" NOT NULL,
  "provider_identity_provider" text,
  "provider_identity_kind" text,
  "provider_identity_value" text,
  "created_at" timestamp with time zone NOT NULL,
  "updated_at" timestamp with time zone NOT NULL,
  "disconnected_at" timestamp with time zone,
  CONSTRAINT "owned_bot_connections_phone_number_e164_ck" CHECK ("phone_number" ~ '^\\+[1-9][0-9]{7,14}$'),
  CONSTRAINT "owned_bot_connections_provider_identity_ck" CHECK (
    ("status" <> 'CONNECTED') OR
    ("provider_identity_provider" = 'baileys' AND "provider_identity_kind" IN ('jid', 'lid') AND length(trim("provider_identity_value")) > 0)
  ),
  CONSTRAINT "owned_bot_connections_disconnected_at_ck" CHECK (
    ("status" = 'DISCONNECTED' AND "disconnected_at" IS NOT NULL) OR
    ("status" <> 'DISCONNECTED' AND "disconnected_at" IS NULL)
  )
);--> statement-breakpoint

CREATE UNIQUE INDEX "owned_bot_connections_user_account_id_uq" ON "owned_bot_connections" USING btree ("user_account_id");--> statement-breakpoint
CREATE UNIQUE INDEX "owned_bot_connections_active_phone_number_uq" ON "owned_bot_connections" USING btree ("phone_number") WHERE "owned_bot_connections"."status" <> 'DISCONNECTED';--> statement-breakpoint
CREATE INDEX "owned_bot_connections_status_idx" ON "owned_bot_connections" USING btree ("status");
