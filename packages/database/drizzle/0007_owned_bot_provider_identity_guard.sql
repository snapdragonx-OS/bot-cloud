-- Enforce the all-or-none Baileys identity tuple on OWN BOT connections.
-- Existing rows are checked before the constraint is installed; invalid history fails closed.
DO $$
BEGIN
  IF EXISTS (
    SELECT 1
    FROM owned_bot_connections
    WHERE CASE
      WHEN provider_identity_provider IS NULL AND provider_identity_kind IS NULL AND provider_identity_value IS NULL THEN TRUE
      WHEN provider_identity_provider = 'baileys'
        AND provider_identity_kind IN ('jid', 'lid')
        AND provider_identity_value IS NOT NULL
        AND btrim(provider_identity_value) <> '' THEN TRUE
      ELSE FALSE
    END = FALSE
  ) THEN
    RAISE EXCEPTION 'Cannot enforce OWN BOT provider identity consistency: invalid historical rows require explicit reconciliation.';
  END IF;
END $$;
--> statement-breakpoint
ALTER TABLE "owned_bot_connections"
  ADD CONSTRAINT "owned_bot_connections_provider_identity_ck"
  CHECK (
    CASE
      WHEN "provider_identity_provider" IS NULL AND "provider_identity_kind" IS NULL AND "provider_identity_value" IS NULL THEN TRUE
      WHEN "provider_identity_provider" = 'baileys'
        AND "provider_identity_kind" IN ('jid', 'lid')
        AND "provider_identity_value" IS NOT NULL
        AND btrim("provider_identity_value") <> '' THEN TRUE
      ELSE FALSE
    END
  );
