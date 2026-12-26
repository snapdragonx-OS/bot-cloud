-- Phase 1: Database Foundation
-- Safe, idempotent migration preserving existing owned_bot_connections data.

DO $$ BEGIN
  CREATE TYPE "user_role" AS ENUM ('OWNER', 'USER');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE TYPE "supported_locale" AS ENUM ('id', 'en');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE TYPE "provider_identity_kind" AS ENUM ('jid', 'lid');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE TYPE "owned_bot_connection_status" AS ENUM ('PAIRING', 'CONNECTED', 'DISCONNECTED');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

CREATE TABLE IF NOT EXISTS "owned_bot_connections" (
  "id" text PRIMARY KEY NOT NULL,
  "user_account_id" text NOT NULL,
  "phone_number" text NOT NULL,
  "status" "owned_bot_connection_status" NOT NULL,
  "provider_identity_provider" text,
  "provider_identity_kind" text,
  "provider_identity_value" text,
  "created_at" timestamptz NOT NULL,
  "updated_at" timestamptz NOT NULL,
  "disconnected_at" timestamptz
);

CREATE UNIQUE INDEX IF NOT EXISTS "owned_bot_connections_user_account_id_uq"
  ON "owned_bot_connections" ("user_account_id");

CREATE UNIQUE INDEX IF NOT EXISTS "owned_bot_connections_active_phone_number_uq"
  ON "owned_bot_connections" ("phone_number")
  WHERE "status" <> 'DISCONNECTED';

CREATE INDEX IF NOT EXISTS "owned_bot_connections_status_idx"
  ON "owned_bot_connections" ("status");

CREATE TABLE IF NOT EXISTS "user_accounts" (
  "id" text PRIMARY KEY NOT NULL,
  "role" "user_role" NOT NULL DEFAULT 'USER',
  "locale" "supported_locale",
  "enrolled_at" timestamptz,
  "created_at" timestamptz NOT NULL,
  "updated_at" timestamptz NOT NULL
);

CREATE TABLE IF NOT EXISTS "user_identities" (
  "id" text PRIMARY KEY NOT NULL,
  "user_account_id" text NOT NULL REFERENCES "user_accounts"("id") ON DELETE CASCADE,
  "provider" text NOT NULL,
  "kind" "provider_identity_kind" NOT NULL,
  "value" text NOT NULL,
  "created_at" timestamptz NOT NULL
);

CREATE UNIQUE INDEX IF NOT EXISTS "user_identities_provider_kind_value_uq"
  ON "user_identities" ("provider", "kind", "value");

CREATE INDEX IF NOT EXISTS "user_identities_user_account_id_idx"
  ON "user_identities" ("user_account_id");

CREATE TABLE IF NOT EXISTS "group_configs" (
  "id" text PRIMARY KEY NOT NULL,
  "bot_id" text NOT NULL,
  "group_jid" text NOT NULL,
  "enabled" boolean NOT NULL DEFAULT true,
  "settings" jsonb NOT NULL DEFAULT '{}'::jsonb,
  "created_at" timestamptz NOT NULL,
  "updated_at" timestamptz NOT NULL
);

CREATE UNIQUE INDEX IF NOT EXISTS "group_configs_bot_id_group_jid_uq"
  ON "group_configs" ("bot_id", "group_jid");

CREATE TABLE IF NOT EXISTS "bot_auth_states" (
  "bot_id" text PRIMARY KEY NOT NULL,
  "encrypted_creds" text NOT NULL,
  "encrypted_keys" text NOT NULL,
  "key_version" integer NOT NULL DEFAULT 1,
  "created_at" timestamptz NOT NULL,
  "updated_at" timestamptz NOT NULL
);
