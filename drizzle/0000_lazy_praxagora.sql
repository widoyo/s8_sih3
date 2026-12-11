CREATE SCHEMA "sih3";
--> statement-breakpoint
CREATE SCHEMA "vendor";
--> statement-breakpoint
CREATE TABLE "sih3"."bmkg_warnings" (
	"id" serial PRIMARY KEY NOT NULL,
	"title" text NOT NULL,
	"region" text NOT NULL,
	"severity" text NOT NULL,
	"category" text NOT NULL,
	"description" text,
	"issued_at" timestamp with time zone NOT NULL,
	"expires_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "vendor"."btech_station" (
	"id" integer PRIMARY KEY NOT NULL,
	"station_name" varchar(100) NOT NULL,
	"topic_mqtt" varchar(150),
	"sn_logger" varchar(50),
	"pos_id" integer,
	"created_at" timestamp with time zone DEFAULT now()
);
--> statement-breakpoint
CREATE TABLE "daily_summary" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "daily_summary_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"pos_id" integer NOT NULL,
	"hydro_date" date NOT NULL,
	"total_rain_mm" numeric(8, 2) DEFAULT '0.00' NOT NULL,
	"rain_duration_minutes" integer DEFAULT 0 NOT NULL,
	"event_count" smallint DEFAULT 0 NOT NULL,
	"avg_intensity_mm_hr" numeric(8, 2) DEFAULT '0.00' NOT NULL,
	"max_1h_intensity_mm_hr" numeric(8, 2) DEFAULT '0.00' NOT NULL,
	"peak_5m_rate_mm_hr" numeric(8, 2) DEFAULT '0.00' NOT NULL,
	"logged_rain_mm" numeric(8, 2) DEFAULT '0.00' NOT NULL,
	"reported_tick24" integer DEFAULT 0 NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "uq_daily_summary_pos_date" UNIQUE("pos_id","hydro_date")
);
--> statement-breakpoint
CREATE TABLE "das" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "das_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"no" integer,
	"nama" text NOT NULL,
	"kode" text,
	"luas_km2" real,
	"geometry" jsonb,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "das_kode_unique" UNIQUE("kode")
);
--> statement-breakpoint
CREATE TABLE "devices" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "devices_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"vendor_code" varchar(50) NOT NULL,
	"vendor_device_id" text,
	"pos_id" integer,
	"name" text,
	"extra_data" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	"deactivated_at" timestamp with time zone,
	"deactivated_reason" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "uq_device_vendor_id" UNIQUE("vendor_code","vendor_device_id")
);
--> statement-breakpoint
CREATE TABLE "vendor"."hgtech_station" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "vendor"."hgtech_station_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"device_id" varchar(50) NOT NULL,
	"station_name" varchar(100) NOT NULL,
	"pos_id" integer,
	"created_at" timestamp with time zone DEFAULT now(),
	CONSTRAINT "hgtech_station_device_id_unique" UNIQUE("device_id")
);
--> statement-breakpoint
CREATE TABLE "sih3"."lembaga" (
	"id" serial PRIMARY KEY NOT NULL,
	"nama" text NOT NULL,
	"alamat" text,
	"desa_kelurahan" text,
	"kecamatan" text,
	"kabupaten_kota" text,
	"telp" text,
	"pic_sih3" text,
	"pic_telp" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "manual_measurements" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "manual_measurements_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"pos_id" integer NOT NULL,
	"user_id" integer,
	"sampling" timestamp with time zone NOT NULL,
	"jam_pengamatan" varchar(5),
	"rainfall" real,
	"water_level" real,
	"aws_data" jsonb,
	"catatan" text,
	"foto_url" text,
	"status" varchar(20) DEFAULT 'valid' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "uq_manual_pos_sampling" UNIQUE("pos_id","sampling")
);
--> statement-breakpoint
CREATE TABLE "observations" (
	"id" bigint PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "observations_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 9223372036854775807 START WITH 1 CACHE 1),
	"pos_id" integer,
	"vendor_code" varchar(10) NOT NULL,
	"device_id" varchar(50) NOT NULL,
	"sampling" timestamp with time zone NOT NULL,
	"received" timestamp with time zone,
	"sensor_type" varchar(20),
	"battery" numeric,
	"signal_quality" integer,
	"temperature" numeric,
	"humidity" numeric,
	"pressure" numeric,
	"wind_speed" numeric,
	"wind_dir" numeric,
	"distance_raw" integer,
	"water_level" numeric,
	"rainfall" numeric,
	"created_at" timestamp with time zone DEFAULT now(),
	"extra_data" jsonb,
	"up_since" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "pos" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "pos_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"kode" text,
	"nama" text NOT NULL,
	"tipe" text NOT NULL,
	"das_id" integer,
	"sungai" text,
	"desa" text,
	"kecamatan" text,
	"kabupaten" text,
	"provinsi" text,
	"latitude" real,
	"longitude" real,
	"elevasi" real,
	"siaga_h" real,
	"siaga_k" real,
	"siaga_m" real,
	"lembaga_id" integer,
	"alert_status" varchar(20) DEFAULT 'NORMAL',
	"last_value" real,
	"unit" text DEFAULT 'm',
	"is_show" integer DEFAULT 1,
	"last_updated" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "pos_klaster" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "pos_klaster_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"pos_id" integer NOT NULL,
	"sumber_pos_id" integer NOT NULL,
	"lag_jam" real,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "uq_pos_klaster_pair" UNIQUE("pos_id","sumber_pos_id"),
	CONSTRAINT "chk_pos_klaster_not_self" CHECK ("pos_klaster"."pos_id" <> "pos_klaster"."sumber_pos_id")
);
--> statement-breakpoint
CREATE TABLE "vendor"."prinus_station" (
	"id" integer PRIMARY KEY NOT NULL,
	"station_name" varchar(100) NOT NULL,
	"topic_mqtt" varchar(150),
	"sn_logger" varchar(50),
	"pos_id" integer,
	"created_at" timestamp with time zone DEFAULT now()
);
--> statement-breakpoint
CREATE TABLE "rain_events" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "rain_events_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"pos_id" integer NOT NULL,
	"hydro_date" date NOT NULL,
	"event_start" timestamp with time zone NOT NULL,
	"event_end" timestamp with time zone NOT NULL,
	"duration_minutes" integer NOT NULL,
	"total_rain_mm" numeric(8, 2) NOT NULL,
	"avg_intensity_mm_hr" numeric(8, 2) NOT NULL,
	"max_1h_intensity_mm_hr" numeric(8, 2) NOT NULL,
	"peak_5m_rate_mm_hr" numeric(8, 2) NOT NULL,
	"is_ongoing" boolean DEFAULT false NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "uq_rain_events_pos_start" UNIQUE("pos_id","event_start")
);
--> statement-breakpoint
CREATE TABLE "rainfall_logs" (
	"id" bigint PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "rainfall_logs_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 9223372036854775807 START WITH 1 CACHE 1),
	"pos_id" integer NOT NULL,
	"logged_at" timestamp with time zone NOT NULL,
	"tip_count" smallint DEFAULT 0 NOT NULL,
	"rain_mm" numeric(6, 2) DEFAULT '0.00' NOT NULL,
	CONSTRAINT "uq_rainfall_logs_pos_time" UNIQUE("pos_id","logged_at")
);
--> statement-breakpoint
CREATE TABLE "vendor"."raw_logs" (
	"id" uuid PRIMARY KEY NOT NULL,
	"vendor_code" varchar(50) NOT NULL,
	"vendor_device_id" text,
	"payload" jsonb NOT NULL,
	"received_at" timestamp with time zone DEFAULT now() NOT NULL,
	"processed_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "sih3"."scraper_logs" (
	"id" serial PRIMARY KEY NOT NULL,
	"source" text NOT NULL,
	"status" text NOT NULL,
	"items_scraped" integer DEFAULT 0,
	"error_message" text,
	"executed_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "session" (
	"id" uuid PRIMARY KEY NOT NULL,
	"user_id" integer NOT NULL,
	"expires_at" timestamp with time zone NOT NULL
);
--> statement-breakpoint
CREATE TABLE "user" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "user_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"username" text NOT NULL,
	"password_hash" text NOT NULL,
	"pos_id" integer,
	"lembaga_id" integer,
	"is_admin" boolean DEFAULT false NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"last_login" timestamp with time zone,
	CONSTRAINT "uq_user_username" UNIQUE("username")
);
--> statement-breakpoint
CREATE TABLE "user_logs" (
	"id" serial PRIMARY KEY NOT NULL,
	"user_id" text NOT NULL,
	"action" text NOT NULL,
	"details" text,
	"ip_address" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "user_profile" (
	"user_id" integer PRIMARY KEY NOT NULL,
	"full_name" text,
	"email" text,
	"phone" text,
	"desa" text,
	"kecamatan" text,
	"kabupaten" text,
	"provinsi" text,
	"nik" text,
	"pendidikan" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "uq_user_profile_phone" UNIQUE("phone")
);
--> statement-breakpoint
CREATE TABLE "vendor" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "vendor_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"kode" varchar(10),
	"nama" varchar(100) NOT NULL,
	"kontak" varchar(50),
	"hp" varchar(35),
	"website" varchar(100),
	"aktif" boolean DEFAULT true NOT NULL,
	"keterangan" text,
	"cdate" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "vendor"."btech_station" ADD CONSTRAINT "btech_station_pos_id_pos_id_fk" FOREIGN KEY ("pos_id") REFERENCES "public"."pos"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "daily_summary" ADD CONSTRAINT "daily_summary_pos_id_pos_id_fk" FOREIGN KEY ("pos_id") REFERENCES "public"."pos"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "devices" ADD CONSTRAINT "devices_pos_id_pos_id_fk" FOREIGN KEY ("pos_id") REFERENCES "public"."pos"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "vendor"."hgtech_station" ADD CONSTRAINT "hgtech_station_pos_id_pos_id_fk" FOREIGN KEY ("pos_id") REFERENCES "public"."pos"("id") ON DELETE set null ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "manual_measurements" ADD CONSTRAINT "manual_measurements_pos_id_pos_id_fk" FOREIGN KEY ("pos_id") REFERENCES "public"."pos"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "manual_measurements" ADD CONSTRAINT "manual_measurements_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "observations" ADD CONSTRAINT "observations_pos_id_pos_id_fk" FOREIGN KEY ("pos_id") REFERENCES "public"."pos"("id") ON DELETE set null ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "pos" ADD CONSTRAINT "pos_das_id_das_id_fk" FOREIGN KEY ("das_id") REFERENCES "public"."das"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "pos" ADD CONSTRAINT "pos_lembaga_id_lembaga_id_fk" FOREIGN KEY ("lembaga_id") REFERENCES "sih3"."lembaga"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "pos_klaster" ADD CONSTRAINT "pos_klaster_pos_id_pos_id_fk" FOREIGN KEY ("pos_id") REFERENCES "public"."pos"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "pos_klaster" ADD CONSTRAINT "pos_klaster_sumber_pos_id_pos_id_fk" FOREIGN KEY ("sumber_pos_id") REFERENCES "public"."pos"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "vendor"."prinus_station" ADD CONSTRAINT "prinus_station_pos_id_pos_id_fk" FOREIGN KEY ("pos_id") REFERENCES "public"."pos"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "rain_events" ADD CONSTRAINT "rain_events_pos_id_pos_id_fk" FOREIGN KEY ("pos_id") REFERENCES "public"."pos"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "rainfall_logs" ADD CONSTRAINT "rainfall_logs_pos_id_pos_id_fk" FOREIGN KEY ("pos_id") REFERENCES "public"."pos"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "session" ADD CONSTRAINT "session_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "user" ADD CONSTRAINT "user_pos_id_pos_id_fk" FOREIGN KEY ("pos_id") REFERENCES "public"."pos"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "user" ADD CONSTRAINT "user_lembaga_id_lembaga_id_fk" FOREIGN KEY ("lembaga_id") REFERENCES "sih3"."lembaga"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "user_logs" ADD CONSTRAINT "user_logs_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "user_profile" ADD CONSTRAINT "user_profile_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "idx_btech_station_pos" ON "vendor"."btech_station" USING btree ("pos_id");--> statement-breakpoint
CREATE INDEX "idx_daily_summary_hydro_date" ON "daily_summary" USING btree ("hydro_date" DESC NULLS LAST);--> statement-breakpoint
CREATE INDEX "idx_device_pos" ON "devices" USING btree ("pos_id");--> statement-breakpoint
CREATE INDEX "idx_device_active" ON "devices" USING btree ("is_active");--> statement-breakpoint
CREATE INDEX "idx_hgtech_station_pos" ON "vendor"."hgtech_station" USING btree ("pos_id");--> statement-breakpoint
CREATE INDEX "idx_manual_pos_sampling" ON "manual_measurements" USING btree ("pos_id","sampling" DESC NULLS LAST);--> statement-breakpoint
CREATE INDEX "idx_manual_user" ON "manual_measurements" USING btree ("user_id","sampling" DESC NULLS LAST);--> statement-breakpoint
CREATE UNIQUE INDEX "idx_obs_vendor_device_sampling_unique" ON "observations" USING btree ("vendor_code","device_id","sampling");--> statement-breakpoint
CREATE INDEX "idx_obs_vendor_device_sampling" ON "observations" USING btree ("vendor_code","device_id","sampling" DESC NULLS LAST);--> statement-breakpoint
CREATE INDEX "idx_obs_pos" ON "observations" USING btree ("pos_id");--> statement-breakpoint
CREATE INDEX "idx_obs_sampling" ON "observations" USING btree ("sampling" DESC NULLS LAST);--> statement-breakpoint
CREATE INDEX "idx_obs_pos_sampling" ON "observations" USING btree ("pos_id","sampling" DESC NULLS LAST);--> statement-breakpoint
CREATE INDEX "idx_prinus_station_pos" ON "vendor"."prinus_station" USING btree ("pos_id");--> statement-breakpoint
CREATE INDEX "idx_rain_events_pos_hydro_date" ON "rain_events" USING btree ("pos_id","hydro_date" DESC NULLS LAST);--> statement-breakpoint
CREATE INDEX "idx_rainfall_logs_pos_logged" ON "rainfall_logs" USING btree ("pos_id","logged_at" DESC NULLS LAST);--> statement-breakpoint
CREATE INDEX "idx_raw_vendor_time" ON "vendor"."raw_logs" USING btree ("vendor_code","received_at" DESC NULLS LAST);--> statement-breakpoint
CREATE INDEX "idx_raw_vendor_device" ON "vendor"."raw_logs" USING btree ("vendor_code","vendor_device_id");--> statement-breakpoint
CREATE UNIQUE INDEX "idx_vendor_kode_unique" ON "vendor" USING btree ("kode");