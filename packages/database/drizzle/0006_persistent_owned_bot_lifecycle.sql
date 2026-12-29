-- Remove DISCONNECTED from the durable OWN BOT lifecycle.
-- DISCONNECTED rows with a phone number are preserved as CONNECTED logical sessions.
-- Incomplete PAIRING attempts are deleted; runtime socket state is never persisted.

-- Pending PAIRING records are not established logical sessions. They cannot
-- survive a process restart and must begin again with a new canonical identity.
-- DISCONNECTED rows with no phone number are also incomplete pairing attempts.
DELETE FROM "bot_identities" bi
USING "owned_bot_connections" c
WHERE bi."id" = c."id"
  AND (
    c."status" = 'PAIRING'
    OR (c."status" = 'DISCONNECTED' AND c."phone_number" IS NULL)
  );
--> statement-breakpoint
DO $body$
BEGIN
  IF EXISTS (
    SELECT 1
    FROM owned_bot_connections
    WHERE phone_number IS NOT NULL
    GROUP BY phone_number
    HAVING COUNT(*) > 1
  ) THEN
    RAISE EXCEPTION 'Cannot remove DISCONNECTED lifecycle: duplicate OWN BOT phone numbers require explicit reconciliation.';
  END IF;
END $body$;
--> statement-breakpoint
DROP INDEX IF EXISTS "owned_bot_connections_active_phone_number_uq";
--> statement-breakpoint
ALTER TABLE "owned_bot_connections"
  DROP CONSTRAINT IF EXISTS "owned_bot_connections_phone_number_e164_ck";
--> statement-breakpoint
ALTER TABLE "owned_bot_connections"
  DROP CONSTRAINT IF EXISTS "owned_bot_connections_disconnected_at_ck";
--> statement-breakpoint
CREATE TYPE "owned_bot_connection_status_new" AS ENUM ('PAIRING', 'CONNECTED');
--> statement-breakpoint
ALTER TABLE "owned_bot_connections"
  ALTER COLUMN "status" TYPE "owned_bot_connection_status_new"
  USING (
    CASE WHEN "status"::text = 'DISCONNECTED' THEN 'CONNECTED' ELSE "status"::text END
  )::"owned_bot_connection_status_new";
--> statement-breakpoint
DROP TYPE "owned_bot_connection_status";
--> statement-breakpoint
ALTER TYPE "owned_bot_connection_status_new" RENAME TO "owned_bot_connection_status";
--> statement-breakpoint
ALTER TABLE "owned_bot_connections" DROP COLUMN IF EXISTS "disconnected_at";
--> statement-breakpoint
ALTER TABLE "owned_bot_connections"
  ADD CONSTRAINT "owned_bot_connections_phone_number_e164_ck"
  CHECK (
    ("phone_number" IS NULL AND "status" = 'PAIRING') OR
    ("phone_number" IS NOT NULL AND "phone_number" ~ '^\+[1-9][0-9]{7,14}$')
  );
--> statement-breakpoint
CREATE UNIQUE INDEX "owned_bot_connections_active_phone_number_uq"
  ON "owned_bot_connections" ("phone_number")
  WHERE "phone_number" IS NOT NULL;
