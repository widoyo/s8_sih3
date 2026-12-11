import 'dotenv/config';
import { and, eq, isNull } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/postgres-js';
import postgres from 'postgres';
import { bmkgWarnings } from '../src/lib/server/db/schema';

const RSS_URL =
	process.env.BMKG_WARNING_URL ?? 'https://www.bmkg.go.id/alerts/nowcast/id/rss.xml';
const TARGET_REGION_KEYWORD = 'sumatera selatan';

const MONTH_MAP: Record<string, number> = {
	january: 0,
	januari: 0,
	february: 1,
	februari: 1,
	march: 2,
	maret: 2,
	april: 3,
	may: 4,
	mei: 4,
	june: 5,
	juni: 5,
	july: 6,
	juli: 6,
	august: 7,
	agustus: 7,
	september: 8,
	october: 9,
	oktober: 9,
	november: 10,
	december: 11,
	desember: 11
};

const TZ_OFFSET_MAP: Record<string, string> = {
	WIB: '+07:00',
	WITA: '+08:00',
	WIT: '+09:00'
};

interface RssWarningItem {
	guid: string;
	title: string;
	description: string;
	link: string;
	pubDate: string;
}

function decodeXmlEntities(str: string): string {
	return str
		.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
		.replace(/&amp;/g, '&')
		.replace(/&lt;/g, '<')
		.replace(/&gt;/g, '>')
		.replace(/&quot;/g, '"')
		.replace(/&apos;/g, "'")
		.replace(/\s+/g, ' ')
		.trim();
}

function extractTag(block: string, tagName: string): string {
	const regex = new RegExp(`<${tagName}[^>]*>([\\s\\S]*?)<\\/${tagName}>`, 'i');
	const match = block.match(regex);
	return match ? decodeXmlEntities(match[1]) : '';
}

function extractRegion(title: string): string {
	const provMatch = title.match(/\bdi\s+(.+)$/i);
	if (provMatch?.[1]) {
		return provMatch[1].trim();
	}
	const cleaned = title
		.replace(/^(UPDATE\s+)?Peringatan Dini Cuaca\s+(Wilayah\s+)?/i, '')
		.trim();
	return cleaned || 'Sumatera Selatan';
}

function determineSeverity(title: string, description: string): 'Waspada' | 'Siaga' | 'Awas' {
	const text = `${title} ${description}`.toLowerCase();
	if (text.includes('awas') || text.includes('ekstrem') || text.includes('sangat lebat')) {
		return 'Awas';
	}
	if (
		text.includes('siaga') ||
		text.includes('lebat') ||
		text.includes('angin kencang') ||
		text.includes('kilat/petir') ||
		text.includes('petir')
	) {
		return 'Siaga';
	}
	return 'Waspada';
}

function determineCategory(
	title: string,
	description: string
): 'Cuaca Ekstrem' | 'Gelombang Tinggi' | 'Banjir' {
	const text = `${title} ${description}`.toLowerCase();
	if (text.includes('gelombang') || text.includes('maritim') || text.includes('laut')) {
		return 'Gelombang Tinggi';
	}
	if (text.includes('banjir') || text.includes('rob')) {
		return 'Banjir';
	}
	return 'Cuaca Ekstrem';
}

/**
 * Parsing waktu berakhir dari pola deskripsi RSS BMKG:
 * contoh: "berlangsung hingga 12 December 2026, 08:00 WIB"
 */
function parseExpiresAt(description: string): Date | null {
	const match = description.match(
		/hingga\s+(\d{1,2})\s+([A-Za-z]+)\s+(\d{4}),?\s+(\d{2})[:.](\d{2})\s*(WIB|WITA|WIT)?/i
	);
	if (!match) return null;

	const day = String(Number(match[1])).padStart(2, '0');
	const monthIdx = MONTH_MAP[match[2].toLowerCase()];
	const year = match[3];
	const hour = match[4];
	const minute = match[5];
	const tzKey = (match[6] ?? 'WIB').toUpperCase();
	const offset = TZ_OFFSET_MAP[tzKey] ?? '+07:00';

	if (monthIdx === undefined) return null;

	const month = String(monthIdx + 1).padStart(2, '0');
	const parsed = new Date(`${year}-${month}-${day}T${hour}:${minute}:00${offset}`);
	return Number.isNaN(parsed.getTime()) ? null : parsed;
}

function parseIssuedAt(pubDateStr: string): Date {
	if (pubDateStr) {
		const parsed = new Date(pubDateStr);
		if (!Number.isNaN(parsed.getTime())) {
			return parsed;
		}
	}
	return new Date();
}

function parseRssItems(xml: string): RssWarningItem[] {
	const items: RssWarningItem[] = [];
	const itemMatches = xml.matchAll(/<item\b[^>]*>([\s\S]*?)<\/item>/gi);

	for (const match of itemMatches) {
		const block = match[1];
		const title = extractTag(block, 'title');
		const link = extractTag(block, 'link');
		const description = extractTag(block, 'description');
		const guid = extractTag(block, 'guid') || link;
		const pubDate = extractTag(block, 'pubDate');

		if (!title) continue;

		items.push({
			guid,
			title,
			description,
			link,
			pubDate
		});
	}

	return items;
}

async function fetchBmkgRss(): Promise<RssWarningItem[]> {
	const response = await fetch(RSS_URL, {
		headers: {
			Accept: 'application/rss+xml, application/xml, text/xml',
			'User-Agent': 'SIH3-MSBL-Bot/1.0'
		}
	});

	if (!response.ok) {
		throw new Error(`Gagal mengambil RSS BMKG: HTTP ${response.status} ${response.statusText}`);
	}

	const xmlText = await response.text();
	if (!xmlText.includes('<rss') && !xmlText.includes('<channel>')) {
		throw new Error('Respons BMKG bukan format RSS XML yang valid.');
	}

	return parseRssItems(xmlText);
}

async function main() {
	if (!process.env.DATABASE_URL) {
		throw new Error('Environment variable DATABASE_URL belum diatur.');
	}

	const client = postgres(process.env.DATABASE_URL, { max: 1 });
	const db = drizzle(client);

	try {
		console.log(`[BMKG] Mengambil feed RSS peringatan dini dari ${RSS_URL}...`);
		const allWarnings = await fetchBmkgRss();

		const sumselWarnings = allWarnings.filter((item) =>
			item.title.toLowerCase().includes(TARGET_REGION_KEYWORD)
		);

		if (sumselWarnings.length === 0) {
			console.log(
				`[BMKG] Tidak ada peringatan dini aktif untuk Sumatera Selatan (total nasional: ${allWarnings.length}).`
			);
			return;
		}

		let insertedCount = 0;
		let updatedCount = 0;

		for (const item of sumselWarnings) {
			const title = item.title;
			const description = item.description || null;
			const region = extractRegion(title);
			const severity = determineSeverity(title, item.description);
			const category = determineCategory(title, item.description);
			const issuedAt = parseIssuedAt(item.pubDate);
			const expiresAt = parseExpiresAt(item.description);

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