import {
  pgTable,
  uuid,
  text,
  boolean,
  integer,
  real,
  timestamp,
  jsonb,
  uniqueIndex,
  index,
} from "drizzle-orm/pg-core";

export const vicidialConnections = pgTable("vicidial_connections", {
  id: uuid("id").defaultRandom().primaryKey(),
  name: text("name").notNull(),
  baseUrl: text("base_url").notNull(),
  apiPath: text("api_path").notNull().default("/vicidial/non_agent_api.php"),
  username: text("username").notNull(),
  passwordEncrypted: text("password_encrypted").notNull(),
  sourceTag: text("source_tag").notNull().default("ViciPulse"),
  mode: text("mode").notNull().default("live"), // 'live' | 'sandbox'
  status: text("status").notNull().default("pending"), // 'connected' | 'auth_error' | 'unreachable' | 'pending'
  statusMessage: text("status_message"),
  viciVersion: text("vici_version"),
  viciBuild: text("vici_build"),
  serverTimezone: text("server_timezone"),
  isActive: boolean("is_active").notNull().default(false),
  autoSyncSeconds: integer("auto_sync_seconds").notNull().default(60),
  lastSyncedAt: timestamp("last_synced_at", { withTimezone: true }),
  lastProbedAt: timestamp("last_probed_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
});

export const connectionCapabilities = pgTable(
  "connection_capabilities",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    connectionId: uuid("connection_id")
      .notNull()
      .references(() => vicidialConnections.id, { onDelete: "cascade" }),
    functionName: text("function_name").notNull(),
    category: text("category").notNull(), // 'system' | 'realtime' | 'analytics' | 'reports' | 'configuration' | 'data'
    label: text("label").notNull(),
    description: text("description").notNull(),
    status: text("status").notNull(), // 'allowed' | 'denied' | 'param_required' | 'unsupported' | 'error'
    rawResponse: text("raw_response"),
    httpStatus: integer("http_status"),
    latencyMs: integer("latency_ms"),
    checkedAt: timestamp("checked_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex("conn_cap_unique_idx").on(table.connectionId, table.functionName),
    index("conn_cap_conn_idx").on(table.connectionId),
  ]
);

export const syncSnapshots = pgTable(
  "sync_snapshots",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    connectionId: uuid("connection_id")
      .notNull()
      .references(() => vicidialConnections.id, { onDelete: "cascade" }),
    dataKey: text("data_key").notNull(),
    queryParams: text("query_params").notNull().default(""),
    payloadJson: jsonb("payload_json").notNull(),
    recordCount: integer("record_count").notNull().default(0),
    fetchedAt: timestamp("fetched_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex("sync_snap_unique_idx").on(
      table.connectionId,
      table.dataKey,
      table.queryParams
    ),
    index("sync_snap_conn_idx").on(table.connectionId),
  ]
);

export const apiAccessLogs = pgTable(
  "api_access_logs",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    connectionId: uuid("connection_id").references(() => vicidialConnections.id, {
      onDelete: "cascade",
    }),
    functionName: text("function_name").notNull(),
    source: text("source").notNull().default("dashboard"), // 'dashboard' | 'sync' | 'probe' | 'proxy_api' | 'external_v1'
    httpStatus: integer("http_status").notNull().default(200),
    outcome: text("outcome").notNull(), // 'ok' | 'denied' | 'error'
    latencyMs: integer("latency_ms").notNull().default(0),
    message: text("message"),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [index("api_log_conn_created_idx").on(table.connectionId, table.createdAt)]
);

export const wallboardSoundPacks = pgTable(
  "wallboard_sound_packs",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    connectionId: uuid("connection_id").references(() => vicidialConnections.id, {
      onDelete: "cascade",
    }),
    soundId: text("sound_id").notNull(),
    name: text("name").notNull(),
    displayStyle: text("display_style").notNull().default("wwe"),
    musicUrl: text("music_url").notNull().default(""),
    sfxUrl: text("sfx_url").notNull().default(""),
    voiceMode: text("voice_mode").notNull().default("browser"),
    apiProvider: text("api_provider").notNull().default("elevenlabs"),
    apiVoiceId: text("api_voice_id").notNull().default(""),
    voiceName: text("voice_name").notNull().default(""),
    rate: real("rate").notNull().default(1),
    pitch: real("pitch").notNull().default(1),
    volume: real("volume").notNull().default(1),
    script: text("script").notNull().default(""),
    isActive: boolean("is_active").notNull().default(true),
    sortOrder: integer("sort_order").notNull().default(0),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index("sound_pack_conn_idx").on(table.connectionId),
    index("sound_pack_slug_idx").on(table.soundId),
  ]
);

export const wallboardTeams = pgTable(
  "wallboard_teams",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    connectionId: uuid("connection_id").references(() => vicidialConnections.id, {
      onDelete: "cascade",
    }),
    teamKey: text("team_key").notNull(),
    displayName: text("display_name").notNull(),
    color: text("color").notNull().default("#2AA9FF"),
    entranceStyle: text("entrance_style").notNull().default(""),
    script: text("script").notNull().default(""),
    isActive: boolean("is_active").notNull().default(true),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [index("wb_team_conn_idx").on(table.connectionId)]
);

export const wallboardAgents = pgTable(
  "wallboard_agents",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    connectionId: uuid("connection_id").references(() => vicidialConnections.id, {
      onDelete: "cascade",
    }),
    agentId: text("agent_id").notNull(),
    displayName: text("display_name").notNull().default(""),
    title: text("title").notNull().default(""),
    teamKey: text("team_key").notNull().default(""),
    entranceStyle: text("entrance_style").notNull().default(""),
    script: text("script").notNull().default(""),
    isActive: boolean("is_active").notNull().default(true),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [index("wb_agent_conn_idx").on(table.connectionId)]
);

export const gatewayApiKeys = pgTable("gateway_api_keys", {
  id: uuid("id").defaultRandom().primaryKey(),
  name: text("name").notNull(),
  keyPrefix: text("key_prefix").notNull(),
  keyHash: text("key_hash").notNull().unique(),
  connectionId: uuid("connection_id").references(() => vicidialConnections.id, {
    onDelete: "set null",
  }),
  lastUsedAt: timestamp("last_used_at", { withTimezone: true }),
  isRevoked: boolean("is_revoked").notNull().default(false),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

export type VicidialConnectionRow = typeof vicidialConnections.$inferSelect;
export type ConnectionCapabilityRow = typeof connectionCapabilities.$inferSelect;
export type SyncSnapshotRow = typeof syncSnapshots.$inferSelect;
export type ApiAccessLogRow = typeof apiAccessLogs.$inferSelect;
export type GatewayApiKeyRow = typeof gatewayApiKeys.$inferSelect;
export type WallboardSoundPackRow = typeof wallboardSoundPacks.$inferSelect;
export type WallboardTeamRow = typeof wallboardTeams.$inferSelect;
export type WallboardAgentRow = typeof wallboardAgents.$inferSelect;
