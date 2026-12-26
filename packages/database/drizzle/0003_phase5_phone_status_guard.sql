ALTER TABLE "owned_bot_connections"
  DROP CONSTRAINT IF EXISTS "owned_bot_connections_phone_number_e164_ck";
--> statement-breakpoint
ALTER TABLE "owned_bot_connections"
  ADD CONSTRAINT "owned_bot_connections_phone_number_e164_ck"
  CHECK (
    ("phone_number" IS NULL AND "status" = 'PAIRING') OR
    ("phone_number" IS NOT NULL AND "phone_number" ~ '^\+[1-9][0-9]{7,14}$')
  );
