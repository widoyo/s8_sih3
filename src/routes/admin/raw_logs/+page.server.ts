import { asc, eq, sql } from 'drizzle-orm';
import { db } from '$lib/server/db';
import { vendor } from '$lib/server/db/schema';
import type { PageServerLoad } from './$types';

export interface DeviceOption {
	vendorCode: string;
	deviceId: string;
	label: string;
	posName: string | null;
	tipe: string | null;
	valueColIndex: number | null;
}

export interface RawLogRow {
	id: string;
	vendorCode: string;
	vendorDeviceId: string | null;
	payload: Record<string, any>;
	receivedAt: string;
	processedAt: string | null;
}

const PAGE_SIZE = 50;

/** Format Date ke string "YYYY-MM-DDTHH:mm" dalam zona waktu WIB (UTC+7) */
function toWibInputString(date: Date): string {
	const wib = new Date(date.getTime() + 7 * 60 * 60 * 1000);
	const yyyy = wib.getUTCFullYear();
	const mm = String(wib.getUTCMonth() + 1).padStart(2, '0');
	const dd = String(wib.getUTCDate()).padStart(2, '0');
	const hh = String(wib.getUTCHours()).padStart(2, '0');
	const min = String(wib.getUTCMinutes()).padStart(2, '0');
	return `${yyyy}-${mm}-${dd}T${hh}:${min}`;
}

/** Konversi input WIB ("YYYY-MM-DDTHH:mm" atau "YYYY-MM-DD") ke ISO UTC */
function wibParamToUtcIso(raw: string | null, isEnd = false): string | null {
	if (!raw) return null;
	const clean = raw.trim();
	if (/^\d{4}-\d{2}-\d{2}$/.test(clean)) {
		const iso = `${clean}T${isEnd ? '23:59:59.999' : '00:00:00.000'}+07:00`;
		const d = new Date(iso);
		return Number.isNaN(d.getTime()) ? null : d.toISOString();
	}
	if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2})?$/.test(clean)) {
		const suffix = clean.length === 16 ? (isEnd ? ':59.999+07:00' : ':00.000+07:00') : '+07:00';
		const d = new Date(`${clean}${suffix}`);
		return Number.isNaN(d.getTime()) ? null : d.toISOString();
	}
	return null;
}

export const load: PageServerLoad = async ({ url }) => {
	const vendorParam = (url.searchParams.get('vendor') ?? '').trim().toLowerCase();
	const deviceParam = (url.searchParams.get('device') ?? '').trim();
	const statusParam = (url.searchParams.get('status') ?? 'all').trim();
	const cursorTime = (url.searchParams.get('ct') ?? '').trim();
	const cursorId = (url.searchParams.get('cid') ?? '').trim();

	// Default rentang waktu: 24 jam terakhir WIB
	const now = new Date();
	const defaultStart = new Date(now.getTime() - 24 * 60 * 60 * 1000);
	const startParam = url.searchParams.get('start') ?? toWibInputString(defaultStart);
	const endParam = url.searchParams.get('end') ?? toWibInputString(now);

	const startUtc = wibParamToUtcIso(startParam, false);
	const endUtc = wibParamToUtcIso(endParam, true);

	const [vendorList, deviceRows] = await Promise.all([
		db
			.select({ kode: vendor.kode, nama: vendor.nama })
			.from(vendor)
			.where(eq(vendor.aktif, true))
			.orderBy(asc(vendor.nama)),
		db.execute<{
			vendor_code: string;
			device_id: string;
			sn_logger: string | null;
			device_name: string | null;
			pos_name: string | null;
			tipe: string | null;
			value_col_index: number | null;
		}>(sql`
			SELECT
				lower(trim(d.vendor_code)) AS vendor_code,
				trim(d.vendor_device_id) AS device_id,
				NULLIF(trim(d.extra_data ->> 'sn_logger'), '') AS sn_logger,
				NULLIF(trim(d.name), '') AS device_name,
				p.nama AS pos_name,
				UPPER(COALESCE(p.tipe, d.extra_data ->> 'sensor_type_hint')) AS tipe,
				NULLIF(d.extra_data ->> 'value_col_index', '')::integer AS value_col_index
			FROM public.devices d
			LEFT JOIN public.pos p ON p.id = d.pos_id
			WHERE d.vendor_device_id IS NOT NULL
			  AND trim(d.vendor_device_id) <> ''
			ORDER BY lower(trim(d.vendor_code)) ASC, trim(d.vendor_device_id) ASC
		`)
	]);

	const deviceOptions: DeviceOption[] = deviceRows.map((r) => {
		const info = r.sn_logger && r.sn_logger !== r.device_id ? ` [${r.sn_logger}]` : '';
		const name = r.pos_name ?? r.device_name ?? '-';
		return {
			vendorCode: r.vendor_code,
			deviceId: r.device_id,
			label: `${r.device_id}${info} — ${name}`,
			posName: name,
			tipe: r.tipe ?? null,
			valueColIndex: r.value_col_index ?? null
		};
	});

	// Bangun kondisi WHERE dinamis untuk vendor.raw_logs
	const conditions = [sql`1 = 1`];

	if (vendorParam) {
		conditions.push(sql`lower(vendor_code) = ${vendorParam}`);
	}
	if (deviceParam) {
		conditions.push(
			sql`(vendor_device_id = ${deviceParam} OR vendor_device_id ILIKE ${'%/' + deviceParam + '/%'})`
		);
	}
	if (startUtc) {
		conditions.push(sql`received_at >= ${startUtc}::timestamptz`);
	}
	if (endUtc) {
		conditions.push(sql`received_at <= ${endUtc}::timestamptz`);
	}
	if (statusParam === 'processed') {
		conditions.push(sql`processed_at IS NOT NULL`);
	} else if (statusParam === 'pending') {
		conditions.push(sql`processed_at IS NULL`);
	}

	const hasValidCursor =
		cursorTime &&
		!Number.isNaN(new Date(cursorTime).getTime()) &&
		/^[0-9a-f-]{36}$/i.test(cursorId);

	if (hasValidCursor) {
		conditions.push(sql`(received_at, id) < (${cursorTime}::timestamptz, ${cursorId}::uuid)`);
	}

	const whereClause = sql.join(conditions, sql` AND `);

	const rawRows = await db.execute<{
		id: string;
		vendor_code: string;
		vendor_device_id: string | null;
		payload: Record<string, any>;
		received_at: Date | string;
		processed_at: Date | string | null;
	}>(sql`
		SELECT id, vendor_code, vendor_device_id, payload, received_at, processed_at
		FROM vendor.raw_logs
		WHERE ${whereClause}
		ORDER BY received_at DESC, id DESC
		LIMIT ${PAGE_SIZE + 1}
	`);

	const hasMore = rawRows.length > PAGE_SIZE;
	const sliced = hasMore ? rawRows.slice(0, PAGE_SIZE) : rawRows;

	const logs: RawLogRow[] = sliced.map((r) => ({
		id: r.id,
		vendorCode: r.vendor_code,
		vendorDeviceId: r.vendor_device_id,
		payload: r.payload ?? {},
		receivedAt: new Date(r.received_at).toISOString(),
		processedAt: r.processed_at ? new Date(r.processed_at).toISOString() : null
	}));

	const lastRow = logs.at(-1);

	return {
		vendorList,
		deviceOptions,
		logs,
		hasMore,
		nextCursor: hasMore && lastRow ? { ct: lastRow.receivedAt, cid: lastRow.id } : null,
		filters: {
			vendor: vendorParam,
			device: deviceParam,
			start: startParam,
			end: endParam,
			status: statusParam,
			isPaginated: Boolean(hasValidCursor)
		}
	};
};