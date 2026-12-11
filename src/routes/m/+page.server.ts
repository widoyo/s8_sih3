import { fail, redirect } from '@sveltejs/kit';
import type { Actions, PageServerLoad } from './$types';
import { db } from '$lib/server/db';
import { pos, manualMeasurements } from '$lib/server/db/schema';
import { and, eq, gte, lt, ne } from 'drizzle-orm';

export interface ManualRowItem {
	dateStr: string;      // YYYY-MM-DD (Tanggal Catat di tabel)
	tanggal: number;
    hari: string;  // Format: "27, Jumat"
	isMinggu: boolean;    // Untuk penanda warna merah pada hari Minggu
	hujan: number | null;
	tma7: number | null;
	tma12: number | null;
	tma17: number | null;
}

const HARI_ID = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
const BULAN_ID_FULL = [
	'Januari',
	'Februari',
	'Maret',
	'April',
	'Mei',
	'Juni',
	'Juli',
	'Agustus',
	'September',
	'Oktober',
	'November',
	'Desember'
];

function toWibParts(dt: Date) {
	const wib = new Date(dt.getTime() + 7 * 60 * 60 * 1000);
	const year = wib.getUTCFullYear();
	const month = String(wib.getUTCMonth() + 1).padStart(2, '0');
	const day = String(wib.getUTCDate()).padStart(2, '0');
	const hour = wib.getUTCHours();
	return {
		dateStr: `${year}-${month}-${day}`,
		hour
	};
}

function formatYearMonth(year: number, monthIndex: number): string {
	return `${year}-${String(monthIndex + 1).padStart(2, '0')}`;
}

// Helper menggeser tanggal string YYYY-MM-DD sebanyak N hari (-1 atau +1)
function shiftDateDays(dateStr: string, deltaDays: number): string {
	const [y, m, d] = dateStr.split('-').map(Number);
	const dt = new Date(Date.UTC(y, m - 1, d + deltaDays));
	const year = dt.getUTCFullYear();
	const month = String(dt.getUTCMonth() + 1).padStart(2, '0');
	const day = String(dt.getUTCDate()).padStart(2, '0');
	return `${year}-${month}-${day}`;
}

export const load: PageServerLoad = async ({ locals, url }) => {
    console.log('Load function triggered for manual measurements page');
	if (!locals.user) {
		throw redirect(303, '/login');
	}

	if (!locals.user.posId) {
		throw redirect(303, '/admin');
	}

	// 1. Ambil info Pos berdasarkan user.posId
	const [posData] = await db
		.select({
			id: pos.id,
			kode: pos.kode,
			nama: pos.nama,
			tipe: pos.tipe,
			unit: pos.unit,
			sungai: pos.sungai,
			kabupaten: pos.kabupaten
		})
		.from(pos)
		.where(eq(pos.id, locals.user.posId))
		.limit(1);

	// 2. Tentukan waktu saat ini (WIB / UTC+7)
	const nowWib = new Date(Date.now() + 7 * 60 * 60 * 1000);
	const currentYear = nowWib.getUTCFullYear();
	const currentMonth = nowWib.getUTCMonth(); // 0 - 11
	const currentTodayDay = nowWib.getUTCDate();

	// 3. Parse parameter query ?month=YYYY-MM (default: bulan ini)
	let targetYear = currentYear;
	let targetMonth = currentMonth;

	const monthParam = url.searchParams.get('month');
	if (monthParam && /^\d{4}-\d{2}$/.test(monthParam)) {
		const [yStr, mStr] = monthParam.split('-');
		const parsedY = Number(yStr);
		const parsedM = Number(mStr) - 1;
		if (
			parsedM >= 0 &&
			parsedM <= 11 &&
			(parsedY < currentYear || (parsedY === currentYear && parsedM <= currentMonth))
		) {
			targetYear = parsedY;
			targetMonth = parsedM;
		}
	}

	const prevDate = new Date(Date.UTC(targetYear, targetMonth - 1, 1));
	const prevMonthParam = formatYearMonth(prevDate.getUTCFullYear(), prevDate.getUTCMonth());

	const isCurrentMonth = targetYear === currentYear && targetMonth === currentMonth;
	const nextDate = new Date(Date.UTC(targetYear, targetMonth + 1, 1));
	const nextMonthParam = isCurrentMonth
		? null
		: formatYearMonth(nextDate.getUTCFullYear(), nextDate.getUTCMonth());

	const monthLabel = `${BULAN_ID_FULL[targetMonth]} ${targetYear}`;

	if (!posData) {
		return {
			pos: null,
			rows: [] as ManualRowItem[],
			navigation: {
				monthLabel,
				prevMonthParam,
				nextMonthParam,
				isCurrentMonth
			}
		};
	}

	const isRainStation = posData.tipe === 'ARR' || posData.tipe === 'AWS';

	// 4. Tentukan rentang waktu query
	// Khusus ARR/AWS: karena Tanggal Catat 1 bulan ini disimpan sebagai tanggal akhir bulan lalu (H-1),
	// maka batas awal query dimundurkan 1 hari.
	const daysInTargetMonth = new Date(Date.UTC(targetYear, targetMonth + 1, 0)).getUTCDate();
	const maxDayToShow = isCurrentMonth ? currentTodayDay : daysInTargetMonth;

	const targetMonthStr = String(targetMonth + 1).padStart(2, '0');
	const firstDayStr = `${targetYear}-${targetMonthStr}-01`;
	const queryStartDateStr = isRainStation ? shiftDateDays(firstDayStr, -1) : firstDayStr;
	const startOfRangeUtc = new Date(`${queryStartDateStr}T00:00:00+07:00`);

	const nextDayUtcObj = new Date(Date.UTC(targetYear, targetMonth, maxDayToShow + 1));
	const endDateStr = `${nextDayUtcObj.getUTCFullYear()}-${String(nextDayUtcObj.getUTCMonth() + 1).padStart(2, '0')}-${String(nextDayUtcObj.getUTCDate()).padStart(2, '0')}`;
	const endOfRangeUtc = new Date(`${endDateStr}T00:00:00+07:00`);

	// 5. Ambil data manualMeasurements pada rentang tersebut
	const records = await db
		.select()
		.from(manualMeasurements)
		.where(
			and(
				eq(manualMeasurements.posId, posData.id),
				gte(manualMeasurements.sampling, startOfRangeUtc),
				lt(manualMeasurements.sampling, endOfRangeUtc),
				ne(manualMeasurements.status, 'rejected')
			)
		);

	// 6. Kelompokkan per Tanggal Catat
	const dailyMap = new Map<
		string,
		{ hujan: number | null; tma7: number | null; tma12: number | null; tma17: number | null }
	>();

	for (const rec of records) {
		const { dateStr: storedDateStr, hour: samplingHour } = toWibParts(new Date(rec.sampling));

		// Untuk ARR/AWS, geser +1 hari dari tanggal tersimpan agar kembali tampil pada Tanggal Catat di tabel
		const displayDateStr = isRainStation ? shiftDateDays(storedDateStr, 1) : storedDateStr;

		if (!dailyMap.has(displayDateStr)) {
			dailyMap.set(displayDateStr, { hujan: null, tma7: null, tma12: null, tma17: null });
		}
		const entry = dailyMap.get(displayDateStr)!;

		if (rec.rainfall !== null && rec.rainfall !== undefined) {
			entry.hujan = (entry.hujan ?? 0) + Number(rec.rainfall);
		}

		if (rec.waterLevel !== null && rec.waterLevel !== undefined) {
			const jamStr = (rec.jamPengamatan || '').trim();
			const jamPrefix = jamStr ? Number(jamStr.split(':')[0]) : samplingHour;

			if (jamPrefix === 7) entry.tma7 = Number(rec.waterLevel);
			else if (jamPrefix === 12) entry.tma12 = Number(rec.waterLevel);
			else if (jamPrefix === 17) entry.tma17 = Number(rec.waterLevel);
		}
	}

	// 7. Susun baris dari tanggal terakhir turun sampai tgl 1 di paling bawah
	const rows: ManualRowItem[] = [];
	for (let day = maxDayToShow; day >= 1; day--) {
		const dayStr = String(day).padStart(2, '0');
		const dateStr = `${targetYear}-${targetMonthStr}-${dayStr}`;
		const dateObj = new Date(Date.UTC(targetYear, targetMonth, day));
		const dayOfWeek = dateObj.getUTCDay();
		const agg = dailyMap.get(dateStr);

		rows.push({
			dateStr,
            hari: HARI_ID[dayOfWeek],
			tanggal: day,
			isMinggu: dayOfWeek === 0,
			hujan: agg?.hujan ?? null,
			tma7: agg?.tma7 ?? null,
			tma12: agg?.tma12 ?? null,
			tma17: agg?.tma17 ?? null
		});
	}

	return {
		pos: posData,
		rows,
		navigation: {
			monthLabel,
			prevMonthParam,
			nextMonthParam,
			isCurrentMonth
		}
	};
};

export const actions: Actions = {
	saveInline: async ({ request, locals }) => {
		if (!locals.user || !locals.user.posId) {
			return fail(401, { message: 'Tidak memiliki akses.' });
		}

		const formData = await request.formData();
		const dateStr = formData.get('dateStr')?.toString() ?? ''; // Tanggal Catat (YYYY-MM-DD)
		const field = formData.get('field')?.toString() ?? '';     // 'hujan' | 'tma7' | 'tma12' | 'tma17'
		const rawValue = formData.get('value')?.toString().trim() ?? '';

		if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) {
			return fail(400, { message: 'Tanggal tidak valid.' });
		}

		// Cek tipe pos untuk memastikan aturan tanggal - 1 hari pada ARR / AWS
		const [posData] = await db
			.select({ tipe: pos.tipe })
			.from(pos)
			.where(eq(pos.id, locals.user.posId))
			.limit(1);

		const isRainStation = posData?.tipe === 'ARR' || posData?.tipe === 'AWS';
		const isRainField = field === 'hujan';

		// Khusus ARR dan AWS: Tanggal Catat dari form disimpan sebagai tanggal - 1 hari
		const targetStorageDateStr = isRainStation || isRainField ? shiftDateDays(dateStr, -1) : dateStr;

		// Tentukan jam pengamatan & timestamp sampling WIB (+07:00)
		let jamPengamatan = '07:00';
		if (field === 'tma12') jamPengamatan = '12:00';
		else if (field === 'tma17') jamPengamatan = '17:00';

		const samplingDate = new Date(`${targetStorageDateStr}T${jamPengamatan}:00+07:00`);
		const numericVal = rawValue === '' ? null : Number(rawValue.replace(',', '.'));

		if (numericVal !== null && Number.isNaN(numericVal)) {
			return fail(400, { message: 'Nilai harus berupa angka.' });
		}

		try {
			// Jika input dikosongkan, hapus record untuk slot waktu tersebut
			if (numericVal === null) {
				await db
					.delete(manualMeasurements)
					.where(
						and(
							eq(manualMeasurements.posId, locals.user.posId),
							eq(manualMeasurements.sampling, samplingDate)
						)
					);
				return { success: true };
			}

			// Upsert berdasarkan unique constraint (posId, sampling)
			await db
				.insert(manualMeasurements)
				.values({
					posId: locals.user.posId,
					userId: locals.user.id,
					sampling: samplingDate,
					jamPengamatan,
					rainfall: isRainField ? numericVal : null,
					waterLevel: !isRainField ? numericVal : null,
					status: 'valid'
				})
				.onConflictDoUpdate({
					target: [manualMeasurements.posId, manualMeasurements.sampling],
					set: {
						userId: locals.user.id,
						rainfall: isRainField ? numericVal : null,
						waterLevel: !isRainField ? numericVal : null,
						status: 'valid',
						updatedAt: new Date()
					}
				});

			return { success: true };
		} catch (err) {
			console.error('Gagal menyimpan inline measurement:', err);
			return fail(500, { message: 'Gagal menyimpan data ke database.' });
		}
	}
};