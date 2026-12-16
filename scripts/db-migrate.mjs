import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { Pool } from '@neondatabase/serverless';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');

export const EXPECTED_NEON_CONFIG = {
  orgId: 'org-solitary-voice-24830396',
  projectId: 'spring-frog-51248337',
  branch: 'production',
  branchId: 'br-royal-tooth-b4ru7kif',
  directHost: 'ep-frosty-hall-b42n8gmw.c-6.us-east-2.aws.neon.tech',
  databaseName: 'neondb',
};

export const EXPECTED_PAPELITO_SCHEMA = {
  profiles: ['user_id', 'alias', 'full_name', 'avatar_color', 'created_at', 'updated_at'],
  consent_records: ['id', 'user_id', 'terms_version', 'privacy_version', 'accepted_at', 'revoked_at', 'ip_address', 'user_agent'],
  exchanges: [
    'id',
    'organizer_id',
    'name',
    'description',
    'event_date',
    'registration_deadline',
    'budget_amount',
    'currency',
    'suggested_theme',
    'selected_theme',
    'manual_theme_override',
    'requires_approval',
    'min_participants',
    'status',
    'current_draw_version',
    'closed_at',
    'created_at',
    'updated_at',
  ],
  invitations: [
    'id',
    'exchange_id',
    'token_hash',
    'encrypted_token',
    'max_uses',
    'use_count',
    'expires_at',
    'revoked_at',
    'created_by',
    'created_at',
  ],
  memberships: ['id', 'exchange_id', 'user_id', 'is_organizer', 'status', 'joined_at', 'approved_at', 'approved_by'],
  exclusions: ['id', 'exchange_id', 'giver_user_id', 'receiver_user_id', 'created_at'],
  draw_versions: ['id', 'exchange_id', 'version_number', 'created_at', 'invalidation_reason'],
  assignments: ['id', 'exchange_id', 'draw_version_id', 'giver_id', 'receiver_id', 'revealed_at', 'created_at'],
  wishes: ['id', 'user_id', 'title', 'description', 'url', 'approximate_price', 'currency', 'priority', 'created_at', 'updated_at'],
  wish_selections: ['id', 'exchange_id', 'wish_id', 'user_id', 'created_at'],
  gift_purchases: ['id', 'exchange_id', 'wish_id', 'buyer_id', 'purchased_at'],
  privacy_requests: ['id', 'user_id', 'request_type', 'notes', 'status', 'created_at', 'processed_at'],
};

const INCREMENTAL_MIGRATION_20261017_PATH = path.join(
  rootDir,
  'neon',
  'migrations',
  '20261017_retention_and_lifecycle.sql'
);

export const SOCIAL_SCHEMA = {
  anonymous_messages: ['id', 'assignment_id', 'from_giver', 'body', 'created_at'],
  push_subscriptions: ['id', 'user_id', 'endpoint', 'p256dh', 'auth', 'created_at'],
  notification_deliveries: ['subscription_id', 'event_key', 'claimed_at', 'delivered_at'],
};
export const SELECTED_SCHEMA = {
  budget_polls: ['exchange_id', 'options', 'closed_at', 'chosen_amount', 'created_at'],
  budget_votes: ['exchange_id', 'user_id', 'amount'],
  app_locks: ['name'],
  wish_photos: ['wish_id', 'image', 'updated_at'],
  support_reports: ['id', 'user_id', 'description', 'area', 'created_at'],
  app_passkeys: ['credential_id', 'user_id', 'public_key', 'counter', 'transports', 'rp_id', 'label', 'created_at', 'last_used_at'],
  app_passkey_sessions: ['id', 'token_hash', 'user_id', 'credential_id', 'browser', 'created_at', 'expires_at'],
  webauthn_challenges: ['token_hash', 'challenge', 'kind', 'user_id', 'origin', 'rp_id', 'expires_at'],
  app_session_revocations: ['session_id', 'user_id', 'expires_at'],
};
/**
 * Migrations from 2026-11-02 onwards are recorded in a ledger with their
 * SHA-256, applied in order, each in its own transaction, and verified by the
 * columns they add. Earlier migrations keep the detection logic below.
 */
export const MIGRATION_LEDGER_TABLE = 'papelito_schema_migrations';
export const VERSIONED_MIGRATIONS = [
  { name: '20261102_idempotency_and_limits.sql', columns: { exchanges: ['client_request_id'], wishes: ['client_request_id'] } },
  { name: '20261106_organization.sql', columns: { exchange_organization: ['exchange_id','capacity','rules','rules_version','revision','updated_at'],exchange_attendance:['exchange_id','user_id','response','updated_at'],exchange_waitlist:['exchange_id','user_id','queued_at'],memberships:['rules_read_version','rules_read_at'] } },
  { name: '20261113_represented_personal_links.sql', columns: { profiles: ['represented_access'], represented_access_links: ['id', 'represented_user_id', 'token_hash', 'created_at', 'revoked_at', 'first_opened_at', 'last_opened_at', 'open_count'] } },
  { name: '20261211_exchange_settings.sql', columns: { exchange_settings: ['exchange_id', 'level', 'ideas_enabled', 'ideas_public', 'ideas_note', 'tastes_enabled', 'messages_enabled', 'gathering_enabled', 'revision', 'change_notice', 'change_notice_at', 'updated_at'] } },
  { name: '20261216_exchange_themes.sql', columns: { exchanges: ['suggested_theme', 'selected_theme', 'manual_theme_override'] } },
];

export async function applyVersionedMigrations(client, migrations = VERSIONED_MIGRATIONS) {
  const run = (sql) => (typeof client.exec === 'function' ? client.exec(sql) : client.query(sql));
  await client.query(`CREATE TABLE IF NOT EXISTS ${MIGRATION_LEDGER_TABLE} (
    name text PRIMARY KEY, sha256 text NOT NULL, applied_at timestamptz NOT NULL DEFAULT now())`);
  const applied = [];
  for (const migration of migrations) {
    const sql = fs.readFileSync(path.join(rootDir, 'neon/migrations', migration.name), 'utf8');
    const sha256 = crypto.createHash('sha256').update(sql).digest('hex');
    const recorded = await client.query(`SELECT sha256 FROM ${MIGRATION_LEDGER_TABLE} WHERE name = $1`, [migration.name]);
    if (recorded.rows[0]) {
      if (recorded.rows[0].sha256 !== sha256) {
        throw new Error(`Rechazado: ${migration.name} cambió después de aplicarse (SHA-256 distinto). Creá una migración nueva en lugar de editarla.`);
      }
      continue;
    }
    await client.query('BEGIN');
    try {
      await run(sql);
      const columns = await fetchColumnsByTable(client);
      for (const [table, required] of Object.entries(migration.columns)) {
        const missing = required.filter((column) => !columns.get(table)?.has(column));
        if (missing.length) throw new Error(`La migración ${migration.name} no dejó ${table}.${missing.join(', ')}.`);
      }
      await client.query(`INSERT INTO ${MIGRATION_LEDGER_TABLE} (name, sha256) VALUES ($1, $2)`, [migration.name, sha256]);
      await client.query('COMMIT');
      applied.push(migration.name);
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    }
  }
  return applied;
}

export const HISTORICAL_PAPELITO_SCHEMA = {
  ...EXPECTED_PAPELITO_SCHEMA,
  profiles: [...EXPECTED_PAPELITO_SCHEMA.profiles, 'gift_preferences', 'guardian_user_id', 'represented_exchange_id', 'preview_checked_at', 'representation_authorized_at'],
  exchanges: [...EXPECTED_PAPELITO_SCHEMA.exchanges, 'previous_exchange_id'],
  ...SOCIAL_SCHEMA,
  ...SELECTED_SCHEMA,
};

export const ORGANIZATION_SCHEMA = {
  exchange_organization: ['exchange_id','capacity','rules','rules_version','revision','updated_at'],
  exchange_attendance: ['exchange_id','user_id','response','updated_at'],
  exchange_waitlist: ['exchange_id','user_id','queued_at'],
};
export const PERSONAL_LINKS_SCHEMA = {
  represented_access_links: ['id', 'represented_user_id', 'token_hash', 'created_at', 'revoked_at', 'first_opened_at', 'last_opened_at', 'open_count'],
};
export const EXCHANGE_SETTINGS_SCHEMA = {
  exchange_settings: ['exchange_id', 'level', 'ideas_enabled', 'ideas_public', 'ideas_note', 'tastes_enabled', 'messages_enabled', 'gathering_enabled', 'revision', 'change_notice', 'change_notice_at', 'updated_at'],
};
export const ALL_PAPELITO_SCHEMA = { ...HISTORICAL_PAPELITO_SCHEMA,...ORGANIZATION_SCHEMA,...PERSONAL_LINKS_SCHEMA,...EXCHANGE_SETTINGS_SCHEMA, memberships:[...HISTORICAL_PAPELITO_SCHEMA.memberships,'rules_read_version','rules_read_at'], profiles:[...HISTORICAL_PAPELITO_SCHEMA.profiles,'represented_access'] };

/**
 * Loads .env.local and .env into process.env without overwriting existing variables
 * and without printing any secret values.
 */
export function loadEnvFiles(baseDir = rootDir) {
  const candidates = ['.env.local', '.env'];
  for (const fileName of candidates) {
    const filePath = path.join(baseDir, fileName);
    if (!fs.existsSync(filePath)) continue;
    const content = fs.readFileSync(filePath, 'utf8');
    for (const rawLine of content.split(/\r?\n/)) {
      const line = rawLine.trim();
      if (!line || line.startsWith('#')) continue;
      const cleaned = line.startsWith('export ') ? line.slice(7).trim() : line;
      const eqIdx = cleaned.indexOf('=');
      if (eqIdx <= 0) continue;
      const key = cleaned.slice(0, eqIdx).trim();
      let value = cleaned.slice(eqIdx + 1).trim();
      if (
        (value.startsWith('"') && value.endsWith('"')) ||
        (value.startsWith("'") && value.endsWith("'"))
      ) {
        value = value.slice(1, -1);
      }
      if (process.env[key] === undefined) {
        process.env[key] = value;
      }
    }
  }
}

/**
 * Verifies that .neon exists and points strictly to the authorized Neon org, project, and branch.
 */
export function verifyNeonLinkFile(baseDir = rootDir) {
  const neonFilePath = path.join(baseDir, '.neon');
  if (!fs.existsSync(neonFilePath)) {
    throw new Error('No se encontró el archivo .neon en la raíz del proyecto.');
  }
  let parsed;
  try {
    parsed = JSON.parse(fs.readFileSync(neonFilePath, 'utf8'));
  } catch {
    throw new Error('El archivo .neon no contiene un JSON válido.');
  }

  if (
    parsed.orgId !== EXPECTED_NEON_CONFIG.orgId ||
    parsed.projectId !== EXPECTED_NEON_CONFIG.projectId ||
    parsed.branch !== EXPECTED_NEON_CONFIG.branch
  ) {
    throw new Error(
      `El archivo .neon no coincide con el proyecto/rama autorizados (esperado: org=${EXPECTED_NEON_CONFIG.orgId}, project=${EXPECTED_NEON_CONFIG.projectId}, branch=${EXPECTED_NEON_CONFIG.branch}).`
    );
  }
  return parsed;
}

/**
 * Validates DATABASE_URL and DATABASE_URL_UNPOOLED without printing credentials.
 * Requires DATABASE_URL_UNPOOLED to be a direct Neon URL (without -pooler) matching
 * the exact endpoint and database name of DATABASE_URL and the authorized Papelito Neon host/db.
 */
export function validateMigrationUrls(databaseUrl, unpooledUrl) {
  if (!databaseUrl || typeof databaseUrl !== 'string') {
    throw new Error('Falta configurar DATABASE_URL en el entorno (.env.local o .env).');
  }
  if (!unpooledUrl || typeof unpooledUrl !== 'string') {
    throw new Error(
      'Falta configurar DATABASE_URL_UNPOOLED (conexión directa sin -pooler) para ejecutar migraciones.'
    );
  }

  let pooledParsed;
  let unpooledParsed;
  try {
    pooledParsed = new URL(databaseUrl);
    unpooledParsed = new URL(unpooledUrl);
  } catch {
    throw new Error('DATABASE_URL o DATABASE_URL_UNPOOLED no tienen un formato de URL válido.');
  }

  const validProtocols = new Set(['postgres:', 'postgresql:']);
  if (!validProtocols.has(pooledParsed.protocol) || !validProtocols.has(unpooledParsed.protocol)) {
    throw new Error('Las URLs de base de datos deben usar el protocolo postgres:// o postgresql://.');
  }

  if (!pooledParsed.hostname.endsWith('.neon.tech') || !unpooledParsed.hostname.endsWith('.neon.tech')) {
    throw new Error('Las URLs de base de datos deben apuntar a un host oficial de Neon (*.neon.tech).');
  }

  if (unpooledParsed.hostname.includes('-pooler.')) {
    throw new Error(
      'DATABASE_URL_UNPOOLED no debe contener "-pooler" en el host; las migraciones exigen una conexión directa.'
    );
  }

  const normalizedPooledHost = pooledParsed.hostname.replace(/-pooler(?=\.)/, '');
  if (normalizedPooledHost !== unpooledParsed.hostname) {
    throw new Error(
      'El endpoint de DATABASE_URL_UNPOOLED no coincide con el endpoint de DATABASE_URL (comparando el host sin -pooler).'
    );
  }

  const pooledDbName = pooledParsed.pathname.replace(/^\//, '');
  const unpooledDbName = unpooledParsed.pathname.replace(/^\//, '');
  if (!unpooledDbName || pooledDbName !== unpooledDbName) {
    throw new Error(
      'El nombre de base de datos en DATABASE_URL_UNPOOLED no coincide con el de DATABASE_URL.'
    );
  }

  if (unpooledParsed.hostname !== EXPECTED_NEON_CONFIG.directHost) {
    throw new Error(
      `El endpoint Neon (${unpooledParsed.hostname}) no coincide con el host directo autorizado de Papelito (${EXPECTED_NEON_CONFIG.directHost}).`
    );
  }

  if (unpooledDbName !== EXPECTED_NEON_CONFIG.databaseName) {
    throw new Error(
      `La base de datos (${unpooledDbName}) no coincide con la base autorizada de Papelito (${EXPECTED_NEON_CONFIG.databaseName}).`
    );
  }

  return {
    directHost: unpooledParsed.hostname,
    databaseName: unpooledDbName,
  };
}

async function fetchColumnsByTable(client) {
  const colsRes = await client.query(
    `SELECT table_name, column_name
     FROM information_schema.columns
     WHERE table_schema = 'public'`
  );

  const columnsByTable = new Map();
  for (const row of colsRes.rows) {
    if (!columnsByTable.has(row.table_name)) {
      columnsByTable.set(row.table_name, new Set());
    }
    columnsByTable.get(row.table_name).add(row.column_name);
  }
  return columnsByTable;
}

export async function verifyExpectedColumns(client, schemaOverride = EXPECTED_PAPELITO_SCHEMA) {
  const columnsByTable = await fetchColumnsByTable(client);

  for (const [tableName, expectedCols] of Object.entries(schemaOverride)) {
    const actualCols = columnsByTable.get(tableName);
    if (!actualCols) {
      throw new Error(`Falta la tabla esperada "${tableName}" en el esquema public.`);
    }
    const missingCols = expectedCols.filter((col) => !actualCols.has(col));
    if (missingCols.length > 0) {
      throw new Error(
        `La tabla "public.${tableName}" no contiene las columnas esperadas: faltan [${missingCols.join(', ')}].`
      );
    }
  }
}

/**
 * Inspects public schema and applies migration inside a transaction if public is empty,
 * applies incremental versioned migration if upgrading from 20261016 (missing exchanges.closed_at),
 * or validates all 12 tables and expected columns before no-op.
 * Never executes DROP, TRUNCATE, or DELETE.
 */
async function inspectCoreSchema(client, migrationSql, incrementalSqlOverride) {
  const expectedTableNames = Object.keys(EXPECTED_PAPELITO_SCHEMA);
  const expectedTableSet = new Set(expectedTableNames);

  const tablesRes = await client.query(
    `SELECT table_name
     FROM information_schema.tables
     WHERE table_schema = 'public' AND table_type = 'BASE TABLE'
     ORDER BY table_name ASC`
  );

  const allTables = tablesRes.rows.map((r) => r.table_name);
  const existingTables = allTables.filter(t => expectedTableSet.has(t));
  const foreignTables = allTables.filter((t) => !expectedTableSet.has(t) && !(t in SOCIAL_SCHEMA) && !(t in SELECTED_SCHEMA) && !(t in ORGANIZATION_SCHEMA) && !(t in PERSONAL_LINKS_SCHEMA) && !(t in EXCHANGE_SETTINGS_SCHEMA) && t !== MIGRATION_LEDGER_TABLE);

  if (foreignTables.length > 0) {
    throw new Error(
      `Rechazado: el esquema public contiene tablas ajenas a Papelito (${foreignTables.join(', ')}). Se aborta sin modificar nada.`
    );
  }

  if (existingTables.length > 0 && existingTables.length < expectedTableNames.length) {
    const missingTables = expectedTableNames.filter((t) => !existingTables.includes(t));
    throw new Error(
      `Rechazado: esquema public parcial detectado (${existingTables.length}/${expectedTableNames.length} tablas; faltan: ${missingTables.join(', ')}).`
    );
  }

  const incrementalSql =
    incrementalSqlOverride ??
    (fs.existsSync(INCREMENTAL_MIGRATION_20261017_PATH)
      ? fs.readFileSync(INCREMENTAL_MIGRATION_20261017_PATH, 'utf8')
      : '');

  if (existingTables.length === expectedTableNames.length) {
    const columnsByTable = await fetchColumnsByTable(client);
    const exchangeCols = columnsByTable.get('exchanges');
    const needsClosedAtUpgrade = exchangeCols && !exchangeCols.has('closed_at');

    if (needsClosedAtUpgrade) {
      // Verify all baseline 20261016 columns exist before applying incremental upgrade
      const baselineSchema = {
        ...EXPECTED_PAPELITO_SCHEMA,
        exchanges: EXPECTED_PAPELITO_SCHEMA.exchanges.filter((c) => c !== 'closed_at'),
      };
      await verifyExpectedColumns(client, baselineSchema);

      await client.query('BEGIN');
      try {
        if (typeof client.exec === 'function') {
          await client.exec(incrementalSql);
        } else {
          await client.query(incrementalSql);
        }
        await verifyExpectedColumns(client);
        await client.query('COMMIT');
      } catch (err) {
        await client.query('ROLLBACK');
        throw err;
      }
      return {
        status: 'migrated',
        incremental: true,
        appliedMigration: '20261017_retention_and_lifecycle.sql',
        tablesCount: existingTables.length,
      };
    }

    await verifyExpectedColumns(client);
    return { status: 'noop', tablesCount: existingTables.length };
  }

  // public schema is completely empty (0 tables): apply migration atomically inside transaction
  await client.query('BEGIN');
  try {
    if (typeof client.exec === 'function') {
      await client.exec(migrationSql);
      if (incrementalSql) {
        await client.exec(incrementalSql);
      }
    } else {
      await client.query(migrationSql);
      if (incrementalSql) {
        await client.query(incrementalSql);
      }
    }
    await verifyExpectedColumns(client);
    await client.query('COMMIT');
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  }

  return { status: 'migrated', incremental: false, tablesCount: expectedTableNames.length };
}

export async function inspectAndMigratePublicSchema(client, migrationSql, incrementalSqlOverride) {
  const result = await inspectCoreSchema(client, migrationSql, incrementalSqlOverride);
  const columns = await fetchColumnsByTable(client);
  const complete = Object.entries(HISTORICAL_PAPELITO_SCHEMA).every(([name, cols]) => cols.every(c => columns.get(name)?.has(c)));
  if (!complete) {
    await client.query('BEGIN');
    try {
      const sql = fs.readFileSync(path.join(rootDir, 'neon/migrations/20261018_social_and_reminders.sql'), 'utf8');
      if (typeof client.exec === 'function') await client.exec(sql); else await client.query(sql);
      const selectedSQL = fs.readFileSync(path.join(rootDir, 'neon/migrations/20261018_z_selected_features.sql'), 'utf8');
      if (typeof client.exec === 'function') await client.exec(selectedSQL); else await client.query(selectedSQL);
      await verifyExpectedColumns(client, HISTORICAL_PAPELITO_SCHEMA);
      await client.query('COMMIT');
    } catch (e) { await client.query('ROLLBACK'); throw e; }
    return { ...result, status: 'migrated', coreStatus: result.status, socialUpgrade: true };
  }
  return result;
}

async function runCliMigration() {
  console.log('=== Papelito — Migración Segura de Esquema en Neon PostgreSQL ===');
  loadEnvFiles(rootDir);
  const neonMeta = verifyNeonLinkFile(rootDir);
  console.log(`✓ Vínculo .neon verificado: proyecto=${neonMeta.projectId}, rama=${neonMeta.branch}`);

  const { directHost, databaseName } = validateMigrationUrls(
    process.env.DATABASE_URL,
    process.env.DATABASE_URL_UNPOOLED
  );
  console.log(`✓ URLs validadas (host directo=${directHost}, base=${databaseName})`);

  const migrationPath = path.join(rootDir, 'neon', 'migrations', '20261016_init_papelito_neon.sql');
  const migrationSql = fs.readFileSync(migrationPath, 'utf8');

  const pool = new Pool({
    connectionString: process.env.DATABASE_URL_UNPOOLED,
    max: 1,
    idleTimeoutMillis: 5000,
  });

  let client;
  try {
    client = await pool.connect();
    const result = await inspectAndMigratePublicSchema(client, migrationSql);
    const versioned = await applyVersionedMigrations(client);
    await verifyExpectedColumns(client, ALL_PAPELITO_SCHEMA);
    console.log(versioned.length
      ? `✓ Migraciones versionadas aplicadas: ${versioned.join(', ')}.`
      : `✓ Migraciones versionadas al día (${VERSIONED_MIGRATIONS.length}).`);
    if (result.socialUpgrade) console.log(`✓ Ampliación aditiva aplicada: ${Object.keys(ALL_PAPELITO_SCHEMA).length} tablas verificadas.`);
    if (result.socialUpgrade && result.coreStatus === 'noop') {
      console.log('✓ Esquema base existente conservado. Ampliación aditiva completada sin eliminar datos.');
    } else if (result.status === 'migrated' && result.incremental) {
      console.log(
        `✓ Migración incremental (${result.appliedMigration}) aplicada exitosamente dentro de transacción (${result.tablesCount}/12 tablas verificadas en public).`
      );
    } else if (result.status === 'migrated') {
      console.log(
        `✓ Migración inicial aplicada exitosamente dentro de transacción (${result.tablesCount}/12 tablas creadas y verificadas en public).`
      );
    } else {
      console.log(
        `✓ Esquema Papelito ya presente y verificado (${Object.keys(ALL_PAPELITO_SCHEMA).length} tablas y columnas esperadas íntegras). No-op sin cambios.`
      );
    }
  } finally {
    if (client) {
      client.release();
    }
    await pool.end();
  }
}

const isMain = process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href;
if (isMain) {
  runCliMigration().catch((err) => {
    const msg = err instanceof Error ? err.message : String(err);
    console.error(`❌ Error en db:migrate: ${msg}`);
    process.exitCode = 1;
  });
}
