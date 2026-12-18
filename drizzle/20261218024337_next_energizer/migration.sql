CREATE TABLE "api_access_logs" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"connection_id" uuid,
	"function_name" text NOT NULL,
	"source" text DEFAULT 'dashboard' NOT NULL,
	"http_status" integer DEFAULT 200 NOT NULL,
	"outcome" text NOT NULL,
	"latency_ms" integer DEFAULT 0 NOT NULL,
	"message" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "connection_capabilities" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"connection_id" uuid NOT NULL,
	"function_name" text NOT NULL,
	"category" text NOT NULL,
	"label" text NOT NULL,
	"description" text NOT NULL,
	"status" text NOT NULL,
	"raw_response" text,
	"http_status" integer,
	"latency_ms" integer,
	"checked_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "gateway_api_keys" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"name" text NOT NULL,
	"key_prefix" text NOT NULL,
	"key_hash" text NOT NULL UNIQUE,
	"connection_id" uuid,
	"last_used_at" timestamp with time zone,
	"is_revoked" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "sync_snapshots" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"connection_id" uuid NOT NULL,
	"data_key" text NOT NULL,
	"query_params" text DEFAULT '' NOT NULL,
	"payload_json" jsonb NOT NULL,
	"record_count" integer DEFAULT 0 NOT NULL,
	"fetched_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "vicidial_connections" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"name" text NOT NULL,
	"base_url" text NOT NULL,
	"api_path" text DEFAULT '/vicidial/non_agent_api.php' NOT NULL,
	"username" text NOT NULL,
	"password_encrypted" text NOT NULL,
	"source_tag" text DEFAULT 'ViciPulse' NOT NULL,
	"mode" text DEFAULT 'live' NOT NULL,
	"status" text DEFAULT 'pending' NOT NULL,
	"status_message" text,
	"vici_version" text,
	"vici_build" text,
	"server_timezone" text,
	"is_active" boolean DEFAULT false NOT NULL,
	"auto_sync_seconds" integer DEFAULT 60 NOT NULL,
	"last_synced_at" timestamp with time zone,
	"last_probed_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "wallboard_agents" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"connection_id" uuid,
	"agent_id" text NOT NULL,
	"display_name" text DEFAULT '' NOT NULL,
	"title" text DEFAULT '' NOT NULL,
	"team_key" text DEFAULT '' NOT NULL,
	"entrance_style" text DEFAULT '' NOT NULL,
	"script" text DEFAULT '' NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "wallboard_sound_packs" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"connection_id" uuid,
	"sound_id" text NOT NULL,
	"name" text NOT NULL,
	"display_style" text DEFAULT 'wwe' NOT NULL,
	"music_url" text DEFAULT '' NOT NULL,
	"sfx_url" text DEFAULT '' NOT NULL,
	"voice_mode" text DEFAULT 'browser' NOT NULL,
	"api_provider" text DEFAULT 'elevenlabs' NOT NULL,
	"api_voice_id" text DEFAULT '' NOT NULL,
	"voice_name" text DEFAULT '' NOT NULL,
	"rate" real DEFAULT 1 NOT NULL,
	"pitch" real DEFAULT 1 NOT NULL,
	"volume" real DEFAULT 1 NOT NULL,
	"script" text DEFAULT '' NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	"sort_order" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "wallboard_teams" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"connection_id" uuid,
	"team_key" text NOT NULL,
	"display_name" text NOT NULL,
	"color" text DEFAULT '#2AA9FF' NOT NULL,
	"entrance_style" text DEFAULT '' NOT NULL,
	"script" text DEFAULT '' NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE INDEX "api_log_conn_created_idx" ON "api_access_logs" ("connection_id","created_at");--> statement-breakpoint
CREATE UNIQUE INDEX "conn_cap_unique_idx" ON "connection_capabilities" ("connection_id","function_name");--> statement-breakpoint
CREATE INDEX "conn_cap_conn_idx" ON "connection_capabilities" ("connection_id");--> statement-breakpoint
CREATE UNIQUE INDEX "sync_snap_unique_idx" ON "sync_snapshots" ("connection_id","data_key","query_params");--> statement-breakpoint
CREATE INDEX "sync_snap_conn_idx" ON "sync_snapshots" ("connection_id");--> statement-breakpoint
CREATE INDEX "wb_agent_conn_idx" ON "wallboard_agents" ("connection_id");--> statement-breakpoint
CREATE INDEX "sound_pack_conn_idx" ON "wallboard_sound_packs" ("connection_id");--> statement-breakpoint
CREATE INDEX "sound_pack_slug_idx" ON "wallboard_sound_packs" ("sound_id");--> statement-breakpoint
CREATE INDEX "wb_team_conn_idx" ON "wallboard_teams" ("connection_id");--> statement-breakpoint
ALTER TABLE "api_access_logs" ADD CONSTRAINT "api_access_logs_connection_id_vicidial_connections_id_fkey" FOREIGN KEY ("connection_id") REFERENCES "vicidial_connections"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "connection_capabilities" ADD CONSTRAINT "connection_capabilities_E7y9ShdzrN1O_fkey" FOREIGN KEY ("connection_id") REFERENCES "vicidial_connections"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "gateway_api_keys" ADD CONSTRAINT "gateway_api_keys_connection_id_vicidial_connections_id_fkey" FOREIGN KEY ("connection_id") REFERENCES "vicidial_connections"("id") ON DELETE SET NULL;--> statement-breakpoint
ALTER TABLE "sync_snapshots" ADD CONSTRAINT "sync_snapshots_connection_id_vicidial_connections_id_fkey" FOREIGN KEY ("connection_id") REFERENCES "vicidial_connections"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "wallboard_agents" ADD CONSTRAINT "wallboard_agents_connection_id_vicidial_connections_id_fkey" FOREIGN KEY ("connection_id") REFERENCES "vicidial_connections"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "wallboard_sound_packs" ADD CONSTRAINT "wallboard_sound_packs_Ch76fZ5NOk4Q_fkey" FOREIGN KEY ("connection_id") REFERENCES "vicidial_connections"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "wallboard_teams" ADD CONSTRAINT "wallboard_teams_connection_id_vicidial_connections_id_fkey" FOREIGN KEY ("connection_id") REFERENCES "vicidial_connections"("id") ON DELETE CASCADE;