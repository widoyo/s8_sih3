import { fail } from '@sveltejs/kit';
import { asc, sql } from 'drizzle-orm';
import { db } from '$lib/server/db';
import { pos } from '$lib/server/db/schema';
import type { Actions, PageServerLoad } from './$types';

export interface ManualStationRow {
	posId: number;
	nama: string;
	tipe: 'ARR' | 'AWLR' | 'AWS';
	deviceId: string | null;
	vendorCode: string | null;
	// Data Manual Petugas
	manualRain: number | null;
	manualTma07: number | null;
	manualTma12: number | null;
	manualTma17: number | null;
	// Data Logger Pembanding
	loggerRain: number | null;
	loggerRainSamples: number;
	loggerTma07: number | null;
	loggerTma12: number | null;
	loggerTma17: number | null;
}

/** Tanggal hari ini dalam WIB (YYYY-MM-DD) */
function todayWibStr(): string {
	const wib = new Date(Date.now() + 7 * 60 * 60 * 1000);
	return wib.toISOString().slice(0, 10);
}

/** Geser tanggal YYYY-MM-DD sebanyak N hari */
function shiftDateStr(dateStr: string, days: number): string {
	const [y, m, d] = dateStr.split('-').map(Number);
	const dt = new Date(Date.UTC(y, m - 1, d + days));
	return dt.toISOString().slice(0, 10);
}

function parseNumOrNull(raw: FormDataEntryValue | null): number | null {
	if (raw == null) return null;
	const s = String(raw).trim().replace(',', '.');
	if (s === '') return null;
	const n = Number(s);
	return Number.isFinite(n) ? n : null;
}

export const load: PageServerLoad = async ({ url }) => {
	const rawDate = (url.searchParams.get('date') ?? '').trim();
	const todayStr = todayWibStr();
	const displayDate = /^\d{4}-\d{2}-\d{2}$/.test(rawDate) ? rawDate : todayStr;

	// ARR/AWS pada tampilan tanggal D disimpan pada tanggal hidrologi D-1 (sampling: (D-1) 07:00 WIB)
	const hydroDate = shiftDateStr(displayDate, -1);
	const prevDate = shiftDateStr(displayDate, -1);
	const nextDate = shiftDateStr(displayDate, 1);

	const hydroStartUtc = `${hydroDate}T07:00:00+07:00`;
	const hydroEndUtc = `${displayDate}T07:00:00+07:00`;

	// Rentang AWLR hari berjalan (06:00 - 18:00 WIB)
	const awlrStartUtc = `${displayDate}T06:00:00+07:00`;
	const awlrEndUtc = `${displayDate}T18:00:00+07:00`;

	const [posList, deviceRows, manualRows, loggerRainRows, loggerTmaRows] = await Promise.all([
		db
			.select({ id: pos.id, nama: pos.nama, tipe: pos.tipe })
			.from(pos)
			.where(sql`UPPER(${pos.tipe}) IN ('ARR', 'AWLR', 'AWS')`)
			.orderBy(asc(pos.nama)),

		// Ambil perangkat aktif per pos dari public.devices
		db.execute<{
			pos_id: number;
			vendor_code: string;
			vendor_device_id: string;
		}>(sql`
			SELECT DISTINCT ON (pos_id)
				pos_id,
				lower(trim(vendor_code)) AS vendor_code,
				trim(vendor_device_id) AS vendor_device_id
			FROM public.devices
			WHERE is_active = true
			  AND pos_id IS NOT NULL
			ORDER BY pos_id, id DESC
		`),

		// Ambil entri manual petugas (rentang (D-1) 00:00 WIB s.d. (D+1) 00:00 WIB)
		db.execute<{
			pos_id: number;
			wib_date: string;
			wib_hhmm: string;
			rainfall: number | null;
			water_level: number | null;
		}>(sql`
			SELECT
				pos_id,
				to_char(sampling AT TIME ZONE 'Asia/Jakarta', 'YYYY-MM-DD') AS wib_date,
				COALESCE(
					NULLIF(trim(jam_pengamatan), ''),
					to_char(sampling AT TIME ZONE 'Asia/Jakarta', 'HH24:MI')
				) AS wib_hhmm,
				rainfall,
				water_level
			FROM public.manual_measurements
			WHERE sampling >= ${`${hydroDate}T00:00:00+07:00`}::timestamptz
			  AND sampling < ${`${nextDate}T00:00:00+07:00`}::timestamptz
		`),

		// Akumulasi curah hujan logger pada hari hidrologi ((D-1) 07:00 WIB - D 07:00 WIB)
		db.execute<{
			pos_id: number;
			total_rain: string | number | null;
			sample_count: string | number;
		}>(sql`
			SELECT
				pos_id,
				ROUND(SUM(CASE WHEN rainfall >= 0 AND rainfall < 30 THEN rainfall ELSE 0 END)::numeric, 1) AS total_rain,
				COUNT(*) AS sample_count
			FROM public.observations
			WHERE pos_id IS NOT NULL
			  AND rainfall IS NOT NULL
			  AND sampling > ${hydroStartUtc}::timestamptz
			  AND sampling <= ${hydroEndUtc}::timestamptz
			GROUP BY pos_id
		`),

		// Rata-rata TMA logger pada jendela +-15 menit di jam 07:00, 12:00, dan 17:00 WIB
		db.execute<{
			pos_id: number;
			tma_07: string | number | null;
			tma_12: string | number | null;
			tma_17: string | number | null;
		}>(sql`
			SELECT
				pos_id,
				ROUND(AVG(water_level) FILTER (
					WHERE (sampling AT TIME ZONE 'Asia/Jakarta')::time BETWEEN '06:45:00' AND '07:15:00'
				)::numeric, 1) AS tma_07,
				ROUND(AVG(water_level) FILTER (
					WHERE (sampling AT TIME ZONE 'Asia/Jakarta')::time BETWEEN '11:45:00' AND '12:15:00'
				)::numeric, 1) AS tma_12,
				ROUND(AVG(water_level) FILTER (
					WHERE (sampling AT TIME ZONE 'Asia/Jakarta')::time BETWEEN '16:45:00' AND '17:15:00'
				)::numeric, 1) AS tma_17
			FROM public.observations
			WHERE pos_id IS NOT NULL
			  AND water_level IS NOT NULL
			  AND sampling >= ${awlrStartUtc}::timestamptz
			  AND sampling <= ${awlrEndUtc}::timestamptz
			GROUP BY pos_id
		`)
	]);

	const deviceMap = new Map(deviceRows.map((d) => [d.pos_id, d]));

	// Kelompokkan baris manual per posId
	const manualByPos = new Map<
		number,
		{
			rain: number | null;
			tma07: number | null;
			tma12: number | null;
			tma17: number | null;
		}
	>();

	for (const m of manualRows) {
		let entry = manualByPos.get(m.pos_id);
		if (!entry) {
			entry = { rain: null, tma07: null, tma12: null, tma17: null };
			manualByPos.set(m.pos_id, entry);
		}

		// Curah hujan harian ARR/AWS disimpan pada tanggal D-1 (hydroDate)
		if (m.wib_date === hydroDate && m.rainfall != null) {
			entry.rain = Number(m.rainfall);
		}

		// TMA AWLR disimpan pada tanggal D (displayDate) sesuai jam pengamatan
		if (m.wib_date === displayDate && m.water_level != null) {
			const hh = m.wib_hhmm.slice(0, 2);
			if (hh === '07') entry.tma07 = Number(m.water_level);
			else if (hh === '12') entry.tma12 = Number(m.water_level);
			else if (hh === '17') entry.tma17 = Number(m.water_level);
		}
	}

	const loggerRainMap = new Map(loggerRainRows.map((r) => [r.pos_id, r]));
	const loggerTmaMap = new Map(loggerTmaRows.map((t) => [t.pos_id, t]));

	const stations: ManualStationRow[] = posList.map((p) => {
		const tipe = (p.tipe ?? 'ARR').toUpperCase() as 'ARR' | 'AWLR' | 'AWS';
		const dev = deviceMap.get(p.id);
		const man = manualByPos.get(p.id);
		const lRain = loggerRainMap.get(p.id);
		const lTma = loggerTmaMap.get(p.id);

		return {
			posId: p.id,
			nama: p.nama,
			tipe,
			deviceId: dev?.vendor_device_id ?? null,
			vendorCode: dev?.vendor_code ?? null,
			manualRain: man?.rain ?? null,
			manualTma07: man?.tma07 ?? null,
			manualTma12: man?.tma12 ?? null,
			manualTma17: man?.tma17 ?? null,
			loggerRain:
				lRain && Number(lRain.sample_count) > 0 && lRain.total_rain != null
					? Number(lRain.total_rain)
					: null,
			loggerRainSamples: lRain ? Number(lRain.sample_count) : 0,
			loggerTma07: lTma?.tma_07 != null ? Number(lTma.tma_07) : null,
			loggerTma12: lTma?.tma_12 != null ? Number(lTma.tma_12) : null,
			loggerTma17: lTma?.tma_17 != null ? Number(lTma.tma_17) : null
		};
	});

	return {
		stations,
		nav: {
			displayDate,
			hydroDate,
			prevDate,
			nextDate,
			isToday: displayDate === todayStr,
			hydroLogStart: `${hydroDate}T07:00`,
			hydroLogEnd: `${displayDate}T07:00`,
			awlrLogStart: `${displayDate}T06:30`,
			awlrLogEnd: `${displayDate}T17:30`
		}
	};
};

export const actions: Actions = {
	saveRain: async ({ request, locals }) => {
		const fd = await request.formData();
		const posId = Number(fd.get('posId'));
		const displayDate = String(fd.get('displayDate') ?? '').trim();
		const rainfall = parseNumOrNull(fd.get('rainfall'));

		if (!Number.isInteger(posId) || !/^\d{4}-\d{2}-\d{2}$/.test(displayDate)) {
			return fail(400, { message: 'Parameter tanggal atau pos tidak valid.' });
		}

		// ARR/AWS disimpan dengan tanggal D - 1 pukul 07:00 WIB
		const hydroDate = shiftDateStr(displayDate, -1);
		const samplingIso = `${hydroDate}T07:00:00+07:00`;
		const userId = (locals as any)?.user?.id ?? null;

		if (rainfall === null) {
			await db.execute(sql`
				DELETE FROM public.manual_measurements
				WHERE pos_id = ${posId}
				  AND sampling = ${samplingIso}::timestamptz
			`);
		} else {
			await db.execute(sql`
				INSERT INTO public.manual_measurements (
					pos_id,
					user_id,
					sampling,
					jam_pengamatan,
					rainfall,
					updated_at
				) VALUES (
					${posId},
					${userId},
					${samplingIso}::timestamptz,
					'07:00',
					${rainfall},
					NOW()
				)
				ON CONFLICT ON CONSTRAINT uq_manual_pos_sampling
				DO UPDATE SET
					rainfall = EXCLUDED.rainfall,
					user_id = COALESCE(EXCLUDED.user_id, public.manual_measurements.user_id),
					updated_at = NOW()
			`);
		}

		return { success: true };
	},

	saveTma: async ({ request, locals }) => {
		const fd = await request.formData();
		const posId = Number(fd.get('posId'));
		const displayDate = String(fd.get('displayDate') ?? '').trim();
		const slot = String(fd.get('slot') ?? '').trim(); // '07' | '12' | '17'
		const val = parseNumOrNull(fd.get('value'));

		if (
			!Number.isInteger(posId) ||
			!/^\d{4}-\d{2}-\d{2}$/.test(displayDate) ||
			!['07', '12', '17'].includes(slot)
		) {
			return fail(400, { message: 'Parameter TMA tidak valid.' });
		}

		const jam = `${slot}:00`;
		const samplingIso = `${displayDate}T${jam}:00+07:00`;
		const userId = (locals as any)?.user?.id ?? null;

		if (val === null) {
			await db.execute(sql`
				DELETE FROM public.manual_measurements
				WHERE pos_id = ${posId}
				  AND sampling = ${samplingIso}::timestamptz
			`);
		} else {
			await db.execute(sql`
				INSERT INTO public.manual_measurements (
					pos_id,
					user_id,
					sampling,
					jam_pengamatan,
					water_level,
					updated_at
				) VALUES (
					${posId},
					${userId},
					${samplingIso}::timestamptz,
					${jam},
					${val},
					NOW()
				)
				ON CONFLICT ON CONSTRAINT uq_manual_pos_sampling
				DO UPDATE SET
					water_level = EXCLUDED.water_level,
					jam_pengamatan = EXCLUDED.jam_pengamatan,
					user_id = COALESCE(EXCLUDED.user_id, public.manual_measurements.user_id),
					updated_at = NOW()
			`);
		}

		return { success: true };
	}
};