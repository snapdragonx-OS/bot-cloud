CREATE TABLE IF NOT EXISTS "ai_usage_metadata" (
	"id" text PRIMARY KEY NOT NULL,
	"account_id" text NOT NULL,
	"correlation_id" text NOT NULL,
	"provider" text NOT NULL,
	"model" text NOT NULL,
	"capability" text NOT NULL,
	"status" text NOT NULL,
	"duration_ms" integer NOT NULL,
	"input_tokens" integer,
	"output_tokens" integer,
	"total_tokens" integer,
	"estimated_cost_micros" integer,
	"tool_invocations" text,
	"sanitized_error" text,
	"created_at" timestamp with time zone NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	CONSTRAINT "ai_usage_metadata_status_ck" CHECK ("ai_usage_metadata"."status" IN ('completed', 'failed', 'timeout', 'cancelled', 'rejected')),
	CONSTRAINT "ai_usage_metadata_duration_ck" CHECK ("ai_usage_metadata"."duration_ms" >= 0)
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "ai_usage_metadata_expires_at_idx" ON "ai_usage_metadata" USING btree ("expires_at");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "ai_usage_metadata_account_created_idx" ON "ai_usage_metadata" USING btree ("account_id","created_at");
