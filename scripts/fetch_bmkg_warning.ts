import 'dotenv/config';
import { and, eq, isNull } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/postgres-js';
import postgres from 'postgres';
import { bmkgWarnings } from '../src/lib/server/db/schema';

const BMKG_WARNING_URL =
	process.env.BMKG_WARNING_URL ?? 'https://api-apps.bmkg.go.id/api/warningcuaca';
const TARGET_REGION_KEYWORD = 'sumatera selatan';

interface BmkgWarningItem {
	ID_Kode?: string;
	Date_sent?: string;
	expired?: string;
	headline?: string;
	description?: string;
	timezone?: string;
	infografis?: string;
	text?: string;
}

function extractRegion(headline: string): string {
	const cleaned = headline
		.replace(/^(UPDATE\s+)?Peringatan Dini Cuaca\s+(Wilayah\s+)?/i, '')
		.trim();
	return cleaned || 'Sumatera Selatan';
}

function determineSeverity(headline: string, description: string): 'Waspada' | 'Siaga' | 'Awas' {
	const text = `${headline} ${description}`.toLowerCase();
	if (text.includes('awas') || text.includes('ekstrem') || text.includes('sangat lebat')) {
		return 'Awas';
	}
	if (
		text.includes('siaga') ||
		text.includes('lebat') ||
		text.includes('angin kencang') ||
		text.includes('kilat/petir')
	) {
		return 'Siaga';
	}
	return 'Waspada';
}

function determineCategory(
	headline: string,
	description: string
): 'Cuaca Ekstrem' | 'Gelombang Tinggi' | 'Banjir' {
	const text = `${headline} ${description}`.toLowerCase();
	if (text.includes('gelombang') || text.includes('maritim') || text.includes('laut')) {
		return 'Gelombang Tinggi';
	}
	if (text.includes('banjir') || text.includes('rob')) {
		return 'Banjir';
	}
	return 'Cuaca Ekstrem';
}

function extractIssuedAt(item: BmkgWarningItem): string {
	if (item.Date_sent && item.Date_sent.trim() !== '') {
		return item.Date_sent.trim();
	}

	const desc = item.description ?? '';
	const match = desc.match(/tgl\s+(\d{1,2}\s+[A-Za-z]+\s+\d{4})\s+pkl\.?\s+(\d{2}[:.]\d{2})/i);
	if (match) {
		return `${match[1]} ${match[2].replace('.', ':')}`;
	}

	return new Date().toISOString();
}

async function fetchBmkgWarnings(): Promise<BmkgWarningItem[]> {
	const response = await fetch(BMKG_WARNING_URL, {
		headers: {
			Accept: 'application/json',
			'User-Agent': 'SIH3-Bot/1.0'
		}
	});

	if (!response.ok) {
		throw new Error(`Gagal mengambil data BMKG: HTTP ${response.status} ${response.statusText}`);
	}

	const payload = await response.json();
	if (Array.isArray(payload)) {
		return payload;
	}
	if (payload && Array.isArray(payload.data)) {
		return payload.data;
	}

	throw new Error('Format respons API BMKG tidak sesuai (bukan array)');
}

async function main() {
	if (!process.env.DATABASE_URL) {
		throw new Error('Environment variable DATABASE_URL belum diatur.');
	}

	// max: 1 cocok untuk standalone CLI/cron script agar koneksi ringan dan cepat ditutup
	const client = postgres(process.env.DATABASE_URL, { max: 1 });
	const db = drizzle(client);

	try {
		console.log(`[BMKG] Mengambil data peringatan dini dari ${BMKG_WARNING_URL}...`);
		const rawWarnings = await fetchBmkgWarnings();

		const sumselItems = rawWarnings.filter(
			(item): item is BmkgWarningItem & { headline: string } =>
				typeof item.headline === 'string' &&
				item.headline.toLowerCase().includes(TARGET_REGION_KEYWORD)
		);

		if (sumselItems.length === 0) {
			console.log('[BMKG] Tidak ada peringatan dini baru/aktif untuk Sumatera Selatan.');
			return;
		}

		let insertedCount = 0;
		let updatedCount = 0;

		for (const item of sumselItems) {
			const title = item.headline.trim();
			const description = item.description?.trim() || null;
			const issuedAt = extractIssuedAt(item);
			const expiresAt = item.expired?.trim() || null;
			const region = extractRegion(title);
			const severity = determineSeverity(title, description ?? '');
			const category = determineCategory(title, description ?? '');

			const existing = await db
				.select({ id: bmkgWarnings.id })
				.from(bmkgWarnings)
				.where(
					and(
						eq(bmkgWarnings.title, title),
						eq(bmkgWarnings.issuedAt, issuedAt),
						expiresAt ? eq(bmkgWarnings.expiresAt, expiresAt) : isNull(bmkgWarnings.expiresAt)
					)
				)
				.limit(1);

			if (existing.length > 0) {
				await db
					.update(bmkgWarnings)
					.set({
						region,
						severity,
						category,
						description
					})
					.where(eq(bmkgWarnings.id, existing[0].id));
				updatedCount++;
			} else {
				await db.insert(bmkgWarnings).values({
					title,
					region,
					severity,
					category,
					description,
					issuedAt,
					expiresAt
				});
				insertedCount++;
			}
		}

		console.log(
			`[BMKG] Sinkronisasi selesai: ${insertedCount} data baru ditambahkan, ${updatedCount} data aktif diperbarui.`
		);
	} finally {
		await client.end();
	}
}

main().catch((err) => {
	console.error('[BMKG] Terjadi kesalahan saat sinkronisasi:', err);
	process.exit(1);
});