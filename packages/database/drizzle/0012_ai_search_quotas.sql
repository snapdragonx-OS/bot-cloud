CREATE TABLE IF NOT EXISTS "ai_search_quotas" (
	"group_id" text NOT NULL,
	"utc_day" text NOT NULL,
	"count" integer NOT NULL,
	"updated_at" timestamp with time zone NOT NULL,
	CONSTRAINT "ai_search_quotas_group_id_utc_day_pk" PRIMARY KEY("group_id","utc_day")
);
