ALTER TABLE "owned_bot_connections"
  ADD COLUMN IF NOT EXISTS "lifecycle_version" integer NOT NULL DEFAULT 0;
--> statement-breakpoint
ALTER TABLE "owned_bot_connections"
  ADD CONSTRAINT "owned_bot_connections_lifecycle_version_ck"
  CHECK ("lifecycle_version" >= 0);
