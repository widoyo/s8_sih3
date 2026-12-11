import fs from 'node:fs/promises';
import path from 'node:path';
import { and, asc, eq, isNotNull } from 'drizzle-orm';
import type { BBWS8Cache } from '$lib/server/bbwss8Service';
import { db } from '$lib/server/db';
import { pos } from '$lib/server/db/schema';
import type { PageServerLoad } from './$types';

export interface MapStationItem {
	id: number;
	kode: string | null;
	nama: string;
	tipe: 'ARR' | 'AWLR' | 'AWS' | 'GWL';
	sungai: string | null;
	lokasi: string | null;
	latitude: number;
	longitude: number;
	elevasi: number | null;
	alertStatus: string | null;
	lastValue: number | null;
	unit: string | null;
}

interface CombinedNewsItem {
	source: 'BMKG Sumsel' | 'BBWSS8';
	title: string;
	link: string;
	image: string;
	excerpt: string;
	date: string;
}

interface ClimateWarning {
	title: string;
	description: string;
	link: string;
}

function isRecord(value: unknown): value is Record<string, unknown> {
	return typeof value === 'object' && value !== null;
}

function toClimateWarnings(value: unknown): ClimateWarning[] {
	if (!Array.isArray(value)) return [];

	return value.flatMap((entry): ClimateWarning[] => {
		if (!isRecord(entry) || typeof entry.title !== 'string') return [];

		return [
			{
				title: entry.title,
				description: typeof entry.description === 'string' ? entry.description : '',
				link: typeof entry.link === 'string' ? entry.link : ''
			}
		];
	});
}

function getImageDate(image: string): string {
	const datedImage = image.match(/(\d{4}-\d{2}-\d{2})/);
	if (datedImage) return datedImage[1];

	const timestampedImage = image.match(/(?:^|\/)(\d{13})(?=[-.])/);
	if (timestampedImage) {
		const date = new Date(Number(timestampedImage[1]));
		if (!Number.isNaN(date.getTime())) return date.toISOString();
	}

	return '';
}

function toCombinedNews(value: unknown, source: CombinedNewsItem['source']): CombinedNewsItem[] {
	if (!Array.isArray(value)) return [];

	return value.flatMap((entry): CombinedNewsItem[] => {
		if (!isRecord(entry)) return [];

		const title = typeof entry.title === 'string' ? entry.title : '';
		const link = typeof entry.link === 'string' ? entry.link : '';
		const image = typeof entry.image === 'string' ? entry.image : '';
		const excerpt =
			typeof entry.excerpt === 'string'
				? entry.excerpt
				: typeof entry.description === 'string'
					? entry.description
					: '';
		const date =
			typeof entry.date === 'string' && !Number.isNaN(Date.parse(entry.date))
				? entry.date
				: getImageDate(image);

		if (!title || !link) return [];
		return [{ source, title, link, image, excerpt, date }];
	});
}

export const load: PageServerLoad = async () => {
	const DATA_DIR = path.resolve(process.cwd(), 'data');
	const DATA_FILE = path.join(DATA_DIR, 'prakiraan.json');

	let prakiraanData = { updated_at: null, items: [] };
	let beritaBbwss8Data: BBWS8Cache = { berita: [], lastUpdated: '' };
	let staklimData: unknown = {};

	try {
		const raw = await fs.readFile(DATA_FILE, 'utf-8');
		prakiraanData = JSON.parse(raw);
	} catch (err) {
		console.error('Gagal membaca file data/prakiraan.json:', err);
	}

	try {
		const raw = await fs.readFile(path.join(DATA_DIR, 'berita_bbwss8.json'), 'utf-8');
		beritaBbwss8Data = JSON.parse(raw);
	} catch (err) {
		console.error('Gagal membaca file data/berita_bbwss8.json:', err);
	}

	try {
		const raw = await fs.readFile(path.join(DATA_DIR, 'staklimsumsel.json'), 'utf-8');
		staklimData = JSON.parse(raw);
	} catch (err) {
		console.error('Gagal membaca file data/staklimsumsel.json:', err);
	}

	// Query pos aktif dengan koordinat valid langsung dari tabel pos
	let stations: MapStationItem[] = [];
	try {
		const posRows = await db
			.select({
				id: pos.id,
				kode: pos.kode,
				nama: pos.nama,
				tipe: pos.tipe,
				sungai: pos.sungai,
				desa: pos.desa,
				kecamatan: pos.kecamatan,
				kabupaten: pos.kabupaten,
				latitude: pos.latitude,
				longitude: pos.longitude,
				elevasi: pos.elevasi,
				alertStatus: pos.alertStatus,
				lastValue: pos.lastValue,
				unit: pos.unit
			})
			.from(pos)
			.where(and(eq(pos.isShow, 1), isNotNull(pos.latitude), isNotNull(pos.longitude)))
			.orderBy(asc(pos.nama));

		stations = posRows
			.filter(
				(row): row is typeof row & { latitude: number; longitude: number } =>
					typeof row.latitude === 'number' &&
					Number.isFinite(row.latitude) &&
					typeof row.longitude === 'number' &&
					Number.isFinite(row.longitude)
			)
			.map((row) => ({
				id: row.id,
				kode: row.kode,
				nama: row.nama,
				tipe: row.tipe,
				sungai: row.sungai,
				lokasi: [row.desa, row.kecamatan, row.kabupaten].filter(Boolean).join(', ') || null,
				latitude: row.latitude,
				longitude: row.longitude,
				elevasi: row.elevasi,
				alertStatus: row.alertStatus,
				lastValue: row.lastValue,
				unit: row.unit
			}));
	} catch (err) {
		console.error('Gagal memuat data pos dari database:', err);
	}

	const bmkgNews = isRecord(staklimData)
		? toCombinedNews(staklimData.kegiatanTerkini, 'BMKG Sumsel')
		: [];
	const peringatanIklim = isRecord(staklimData)
		? toClimateWarnings(staklimData.peringatanIklim)
		: [];
	const bbwsNews = toCombinedNews(beritaBbwss8Data.berita, 'BBWSS8');
	const beritaGabungan = [...bmkgNews, ...bbwsNews].sort((a, b) => {
		const dateA = Date.parse(a.date);
		const dateB = Date.parse(b.date);
		if (Number.isNaN(dateA)) return Number.isNaN(dateB) ? 0 : 1;
		if (Number.isNaN(dateB)) return -1;
		return dateB - dateA;
	});

	return {
		prakiraanData,
		beritaGabungan,
		peringatanIklim,
		stations
	};
};