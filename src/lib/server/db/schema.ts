import {
    pgTable, pgSchema, uniqueIndex, unique, real, uuid,
    integer, text, timestamp, varchar, index, boolean, jsonb, date,
    numeric, bigint, smallint, check, serial
} from 'drizzle-orm/pg-core';
import { sql } from 'drizzle-orm';
import { uuidv7 } from 'uuidv7';
import type { AwsManualPayload } from '$lib/schemas/hidrologi';
import type { StationMetadata } from '$lib/types/hidrologi';

// ==========================================
// 1. SCHEMAS
// ==========================================
export const vendorSchema = pgSchema('vendor');
export const sih3Schema = pgSchema('sih3');


// ==========================================
// 2. PUBLIC SCHEMA: MASTER DATA & AUTH
// ==========================================

export const lembaga = sih3Schema.table('lembaga', {
	id: serial('id').primaryKey(), // ID Auto-increment di PostgreSQL
	nama: text('nama').notNull(),
	alamat: text('alamat'),
	desaKelurahan: text('desa_kelurahan'),
	kecamatan: text('kecamatan'),
	kabupatenKota: text('kabupaten_kota'),
	telp: text('telp'),
	picSih3: text('pic_sih3'), // nama orang yang bertanggung jawab terhadap SIH3 di lembaga ini
	picTelp: text('pic_telp'), // nomor telp/WhatsApp orang yang bertanggung jawab terhadap SIH3 di lembaga ini
	createdAt: timestamp('created_at', { withTimezone: true })
		.defaultNow()
		.notNull()
});

export const bmkgWarnings = sih3Schema.table('bmkg_warnings', {
	id: serial('id').primaryKey(),
	title: text('title').notNull(),
	region: text('region').notNull(),
	severity: text('severity').notNull(), // 'Waspada' | 'Siaga' | 'Awas'
	category: text('category').notNull(), // 'Cuaca Ekstrem' | 'Gelombang Tinggi' | 'Banjir'
	description: text('description'),
	issuedAt: timestamp('issued_at', { withTimezone: true }).notNull(),
	expiresAt: timestamp('expires_at', { withTimezone: true })
});

export const scraperLogs = sih3Schema.table('scraper_logs', {
	id: serial('id').primaryKey(),
	source: text('source').notNull(), // 'BMKG_CUACA' | 'BMKG_GEMPA' | 'PUPR_API'
	status: text('status').notNull(), // 'SUCCESS' | 'WARNING' | 'FAILED'
	itemsScraped: integer('items_scraped').default(0),
	errorMessage: text('error_message'),
	executedAt: timestamp('executed_at', { withTimezone: true })
		.defaultNow()
		.notNull()
});

export const das = pgTable('das', {
    id: integer('id').generatedAlwaysAsIdentity().primaryKey(),
    no: integer('no'),
    nama: text('nama').notNull(),
    kode: text('kode').unique(),
    luasKm2: real('luas_km2'),
    geometry: jsonb('geometry').$type<{
        type: 'Polygon' | 'MultiPolygon';
        coordinates: number[][][] | number[][][][];
    }>(),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull()
});

/** Tabel Pos / Stasiun Hidrologi */
export const pos = pgTable('pos', {
    id: integer('id').generatedAlwaysAsIdentity().primaryKey(),
    kode: text('kode'),
    nama: text('nama').notNull(),
    tipe: text('tipe').notNull().$type<StationMetadata['type']>(),
    dasId: integer('das_id').references(() => das.id, { onDelete: 'set null' }),
    sungai: text('sungai'),
    desa: text('desa'),
    kecamatan: text('kecamatan'),
    kabupaten: text('kabupaten'),
    provinsi: text('provinsi'),
    latitude: real('latitude'),
    longitude: real('longitude'),
    elevasi: real('elevasi'),
    siaga_h: real('siaga_h'),
    siaga_k: real('siaga_k'),
    siaga_m: real('siaga_m'),
    lembagaId: integer('lembaga_id').references(() => lembaga.id, { onDelete: 'set null' }),

    // Denormalized untuk performa dashboard real-time
    alertStatus: varchar('alert_status', { length: 20 }).default('NORMAL'),
    lastValue: real('last_value'),
    unit: text('unit').default('m'),
    isShow: integer('is_show').default(1),
    lastUpdated: timestamp('last_updated', { withTimezone: true })
});

/** Master Vendor */
export const vendor = pgTable("vendor", {
    id: integer('id').generatedAlwaysAsIdentity().primaryKey(),
    kode: varchar('kode', { length: 10 }),
    nama: varchar('nama', { length: 100 }).notNull(),
    kontak: varchar('kontak', { length: 50 }),
    hp: varchar('hp', { length: 35 }),
    website: varchar('website', { length: 100 }),
    aktif: boolean('aktif').default(true).notNull(),
    keterangan: text('keterangan'),
    cdate: timestamp('cdate', { withTimezone: true }).defaultNow().notNull(),
}, (table) => [
    uniqueIndex("idx_vendor_kode_unique").on(table.kode),
]);

/** Master Devices */
export const devices = pgTable('devices', {
    id: integer('id').generatedAlwaysAsIdentity().primaryKey(),
    vendorCode: varchar('vendor_code', { length: 50 }).notNull(),
    vendorDeviceId: text('vendor_device_id'),
    posId: integer('pos_id').references(() => pos.id, { onDelete: 'set null' }),
    name: text('name'),
    extraData: jsonb('extra_data').$type<Record<string, any>>().default({}).notNull(),

    // Soft delete fields
    isActive: boolean('is_active').default(true).notNull(),
    deactivatedAt: timestamp('deactivated_at', { withTimezone: true }),
    deactivatedReason: text('deactivated_reason'),

    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull()
}, (table) => [
    unique('uq_device_vendor_id').on(table.vendorCode, table.vendorDeviceId),
    index('idx_device_pos').on(table.posId),
    index('idx_device_active').on(table.isActive)
]);

// ==========================================
// 3. VENDOR SCHEMA: INGESTION LAYER
// ==========================================

export const rawLogs = vendorSchema.table('raw_logs', {
    id: uuid('id').$defaultFn(() => uuidv7()).primaryKey(),
    vendorCode: varchar('vendor_code', { length: 50 }).notNull(),
    vendorDeviceId: text('vendor_device_id'),
    payload: jsonb('payload').notNull(),
    receivedAt: timestamp('received_at', { withTimezone: true }).defaultNow().notNull(),
    processedAt: timestamp('processed_at', { withTimezone: true })
}, (table) => [
    index('idx_raw_vendor_time').on(table.vendorCode, table.receivedAt.desc()),
    index('idx_raw_vendor_device').on(table.vendorCode, table.vendorDeviceId)
]);

export const btechStation = vendorSchema.table('btech_station', {
    id: integer('id').primaryKey(),
    stationName: varchar('station_name', { length: 100 }).notNull(),
    topicMqtt: varchar('topic_mqtt', { length: 150 }),
    snLogger: varchar('sn_logger', { length: 50 }),
    posId: integer('pos_id').references(() => pos.id, { onDelete: 'set null' }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow()
}, (table) => [
    index('idx_btech_station_pos').on(table.posId)
]);

export const prinusStation = vendorSchema.table('prinus_station', {
    id: integer('id').primaryKey(),
    stationName: varchar('station_name', { length: 100 }).notNull(),
    topicMqtt: varchar('topic_mqtt', { length: 150 }),
    snLogger: varchar('sn_logger', { length: 50 }),
    posId: integer('pos_id').references(() => pos.id, { onDelete: 'set null' }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow()
}, (table) => [
    index('idx_prinus_station_pos').on(table.posId)
]);

export const hgtechStation = vendorSchema.table('hgtech_station', {
    id: integer('id').generatedAlwaysAsIdentity().primaryKey(),
    deviceId: varchar('device_id', { length: 50 }).notNull().unique(),
    stationName: varchar('station_name', { length: 100 }).notNull(),
    posId: integer('pos_id').references(() => pos.id, {
        onUpdate: 'cascade',
        onDelete: 'set null'
    }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow()
},
    (table) => [index('idx_hgtech_station_pos').on(table.posId)]
);

// ==========================================
// 4. PUBLIC SCHEMA: TIME-SERIES & AGGREGATIONS
// ==========================================

export const observations = pgTable(
	'observations',
	{
		id: bigint('id', { mode: 'number' }).primaryKey().generatedAlwaysAsIdentity(),
		posId: integer('pos_id').references(() => pos.id, {
			onUpdate: 'cascade',
			onDelete: 'set null'
		}),
		vendorCode: varchar('vendor_code', { length: 10 }).notNull(),
		deviceId: varchar('device_id', { length: 50 }).notNull(),
		sampling: timestamp('sampling', { withTimezone: true }).notNull(),
		received: timestamp('received', { withTimezone: true }),
		sensorType: varchar('sensor_type', { length: 20 }), // 'ARR' | 'AWLR' | 'AWS' | 'GWL'
		battery: numeric('battery'),
		signalQuality: integer('signal_quality'),
		temperature: numeric('temperature'),
		humidity: numeric('humidity'),
		pressure: numeric('pressure'),
		windSpeed: numeric('wind_speed'),
		windDir: numeric('wind_dir'),
		distanceRaw: integer('distance_raw'),
		waterLevel: numeric('water_level'),
		rainfall: numeric('rainfall'),
		createdAt: timestamp('created_at', { withTimezone: true }).defaultNow(),
		extraData: jsonb('extra_data'),
		upSince: timestamp('up_since', { withTimezone: true })
	},
	(table) => [
		uniqueIndex('idx_obs_vendor_device_sampling_unique').on(
			table.vendorCode,
			table.deviceId,
			table.sampling
		),
		index('idx_obs_vendor_device_sampling').on(
			table.vendorCode,
			table.deviceId,
			table.sampling.desc()
		),
		index('idx_obs_pos').on(table.posId),
		index('idx_obs_sampling').on(table.sampling.desc()),
		index('idx_obs_pos_sampling').on(table.posId, table.sampling.desc())
	]
);

// ==========================================
// 5. AUTH & USER
// ==========================================

export const user = pgTable("user", {
    id: integer('id').generatedAlwaysAsIdentity().primaryKey(),
    username: text('username').notNull(),
    passwordHash: text("password_hash").notNull(),
    posId: integer("pos_id").references(() => pos.id, { onDelete: 'set null' }),
    lembagaId: integer("lembaga_id").references(() => lembaga.id, { onDelete: 'set null' }),
    isAdmin: boolean("is_admin").default(false).notNull(),
    isActive: boolean("is_active").default(true).notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    lastLogin: timestamp('last_login', { withTimezone: true })
}, (table) => [
    unique("uq_user_username").on(table.username),
]);

export const userProfile = pgTable("user_profile", {
    userId: integer('user_id').primaryKey().references(() => user.id, { onDelete: 'cascade' }),
    fullName: text('full_name'),
    email: text('email'),
    phone: text('phone'),
    desa: text('desa'),
    kecamatan: text('kecamatan'),
    kabupaten: text('kabupaten'),
    provinsi: text('provinsi'),
    nik: text('nik'),
    pendidikan: text('pendidikan'),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull()
}, (table) => [
    unique("uq_user_profile_phone").on(table.phone),
]);

export const session = pgTable("session", {
    id: uuid('id').$defaultFn(() => uuidv7()).primaryKey(),
    userId: integer("user_id").notNull().references(() => user.id, { onDelete: 'cascade' }),
    expiresAt: timestamp("expires_at", { withTimezone: true, mode: 'date' }).notNull(),
});

export const userLogs = pgTable('user_logs', {
	id: serial('id').primaryKey(), // Auto-increment integer di PostgreSQL
	userId: text('user_id')
		.notNull()
		.references(() => user.id, { onDelete: 'cascade' }),
	action: text('action').notNull(), // Contoh: 'LOGIN', 'CREATE_DEVICE', 'DELETE_ITEM'
	details: text('details'), // Informasi tambahan (opsional), bisa berupa catatan teks atau string JSON
	ipAddress: text('ip_address'), // Catatan IP pengguna (opsional)
	createdAt: timestamp('created_at', { withTimezone: true })
		.defaultNow()
		.notNull()
});

export const manualMeasurements = pgTable('manual_measurements', {
    id: integer('id').generatedAlwaysAsIdentity().primaryKey(),
    posId: integer('pos_id').notNull().references(() => pos.id, { onDelete: 'cascade' }),
    userId: integer('user_id').references(() => user.id, { onDelete: 'set null' }),
    sampling: timestamp('sampling', { withTimezone: true }).notNull(),
    jamPengamatan: varchar('jam_pengamatan', { length: 5 }),
    rainfall: real('rainfall'),
    waterLevel: real('water_level'),
    awsData: jsonb('aws_data').$type<AwsManualPayload>(),
    catatan: text('catatan'),
    fotoUrl: text('foto_url'),
    status: varchar('status', { length: 20 }).default('valid').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
}, (table) => [
    unique('uq_manual_pos_sampling').on(table.posId, table.sampling),
    index('idx_manual_pos_sampling').on(table.posId, table.sampling.desc()),
    index('idx_manual_user').on(table.userId, table.sampling.desc()),
]);

export const rainfallLogs = pgTable(
    'rainfall_logs',
    {
        id: bigint('id', { mode: 'number' }).primaryKey().generatedAlwaysAsIdentity(),
        posId: integer('pos_id')
            .notNull()
            .references(() => pos.id, { onDelete: 'cascade' }),
        loggedAt: timestamp('logged_at', { withTimezone: true }).notNull(),
        tipCount: smallint('tip_count').notNull().default(0),
        rainMm: numeric('rain_mm', { precision: 6, scale: 2 }).notNull().default('0.00'),
    },
    (t) => [
        unique('uq_rainfall_logs_pos_time').on(t.posId, t.loggedAt),
        index('idx_rainfall_logs_pos_logged').on(t.posId, t.loggedAt.desc()),
    ]
);

export const rainEvents = pgTable(
    'rain_events',
    {
        id: integer('id').primaryKey().generatedAlwaysAsIdentity(),
        posId: integer('pos_id')
            .notNull()
            .references(() => pos.id, { onDelete: 'cascade' }),
        hydroDate: date('hydro_date').notNull(),
        eventStart: timestamp('event_start', { withTimezone: true }).notNull(),
        eventEnd: timestamp('event_end', { withTimezone: true }).notNull(),
        durationMinutes: integer('duration_minutes').notNull(),
        totalRainMm: numeric('total_rain_mm', { precision: 8, scale: 2 }).notNull(),
        avgIntensityMmHr: numeric('avg_intensity_mm_hr', { precision: 8, scale: 2 }).notNull(),
        max1hIntensityMmHr: numeric('max_1h_intensity_mm_hr', { precision: 8, scale: 2 }).notNull(),
        peak5mRateMmHr: numeric('peak_5m_rate_mm_hr', { precision: 8, scale: 2 }).notNull(),
        isOngoing: boolean('is_ongoing').notNull().default(false),
        updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
    },
    (t) => [
        unique('uq_rain_events_pos_start').on(t.posId, t.eventStart),
        index('idx_rain_events_pos_hydro_date').on(t.posId, t.hydroDate.desc()),
    ]
);

export const dailySummary = pgTable(
    'daily_summary',
    {
        id: integer('id').primaryKey().generatedAlwaysAsIdentity(),
        posId: integer('pos_id')
            .notNull()
            .references(() => pos.id, { onDelete: 'cascade' }),
        hydroDate: date('hydro_date').notNull(),
        totalRainMm: numeric('total_rain_mm', { precision: 8, scale: 2 }).notNull().default('0.00'),
        rainDurationMinutes: integer('rain_duration_minutes').notNull().default(0),
        eventCount: smallint('event_count').notNull().default(0),
        avgIntensityMmHr: numeric('avg_intensity_mm_hr', { precision: 8, scale: 2 })
            .notNull()
            .default('0.00'),
        max1hIntensityMmHr: numeric('max_1h_intensity_mm_hr', { precision: 8, scale: 2 })
            .notNull()
            .default('0.00'),
        peak5mRateMmHr: numeric('peak_5m_rate_mm_hr', { precision: 8, scale: 2 })
            .notNull()
            .default('0.00'),
        loggedRainMm: numeric('logged_rain_mm', { precision: 8, scale: 2 }).notNull().default('0.00'),
        reportedTick24: integer('reported_tick24').notNull().default(0),
        updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
    },
    (t) => [
        unique('uq_daily_summary_pos_date').on(t.posId, t.hydroDate),
        index('idx_daily_summary_hydro_date').on(t.hydroDate.desc()),
    ]
);

export const posKlaster = pgTable(
    'pos_klaster',
    {
        id: integer('id').generatedAlwaysAsIdentity().primaryKey(),
        posId: integer('pos_id')
            .notNull()
            .references(() => pos.id, { onDelete: 'cascade' }),
        sumberPosId: integer('sumber_pos_id')
            .notNull()
            .references(() => pos.id, { onDelete: 'cascade' }),
        lagJam: real('lag_jam'),
        createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull()
    },
    (table) => [
        unique('uq_pos_klaster_pair').on(table.posId, table.sumberPosId),
        check('chk_pos_klaster_not_self', sql`${table.posId} <> ${table.sumberPosId}`)
    ]
);

// ==========================================
// 6. INFER TYPES
// ==========================================

// Master Data
export type Das = typeof das.$inferSelect;
export type NewDas = typeof das.$inferInsert;

export type Pos = typeof pos.$inferSelect;
export type NewPos = typeof pos.$inferInsert;

export type Vendor = typeof vendor.$inferSelect;
export type NewVendor = typeof vendor.$inferInsert;

export type Device = typeof devices.$inferSelect;
export type NewDevice = typeof devices.$inferInsert;

// Vendor Schema (Ingestion & Station Mapping)
export type RawLog = typeof rawLogs.$inferSelect;
export type NewRawLog = typeof rawLogs.$inferInsert;

export type BtechStation = typeof btechStation.$inferSelect;
export type NewBtechStation = typeof btechStation.$inferInsert;

export type PrinusStation = typeof prinusStation.$inferSelect;
export type NewPrinusStation = typeof prinusStation.$inferInsert;

// Time-Series Telemetry
export type Observation = typeof observations.$inferSelect;
export type NewObservation = typeof observations.$inferInsert;

// Auth & User
export type User = typeof user.$inferSelect;
export type NewUser = typeof user.$inferInsert;

export type UserProfile = typeof userProfile.$inferSelect;
export type NewUserProfile = typeof userProfile.$inferInsert;

export type Session = typeof session.$inferSelect;
export type NewSession = typeof session.$inferInsert;

// Manual Measurements (Pengamatan Petugas Pos)
export type ManualMeasurement = typeof manualMeasurements.$inferSelect;
export type NewManualMeasurement = typeof manualMeasurements.$inferInsert;

// Helper types untuk insert dan select
export type RainfallLog = typeof rainfallLogs.$inferSelect;
export type NewRainfallLog = typeof rainfallLogs.$inferInsert;

export type RainEvent = typeof rainEvents.$inferSelect;
export type NewRainEvent = typeof rainEvents.$inferInsert;

export type DailySummary = typeof dailySummary.$inferSelect;
export type NewDailySummary = typeof dailySummary.$inferInsert;