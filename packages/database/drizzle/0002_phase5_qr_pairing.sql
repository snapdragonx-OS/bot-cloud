ALTER TABLE "owned_bot_connections"
  ALTER COLUMN "phone_number" DROP NOT NULL;
--> statement-breakpoint
ALTER TABLE "owned_bot_connections"
  DROP CONSTRAINT IF EXISTS "owned_bot_connections_phone_number_e164_ck";
--> statement-breakpoint
ALTER TABLE "owned_bot_connections"
  ADD CONSTRAINT "owned_bot_connections_phone_number_e164_ck"
  CHECK ("phone_number" IS NULL OR "phone_number" ~ '^\+[1-9][0-9]{7,14}$');
