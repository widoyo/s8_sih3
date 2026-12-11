// src/routes/+layout.server.ts
import { db } from '$lib/server/db';
import { bmkgWarnings } from '$lib/server/db/schema';
import { gte, desc } from 'drizzle-orm';
import type { LayoutServerLoad } from './$types';

export const load: LayoutServerLoad = async ({ locals }) => {
	let peringatanCuacaAktif = null;

	try {
		// Ambil 1 peringatan terbaru yang berstatus AKTIF
		const rows = await db
			.select()
			.from(bmkgWarnings)
			.where(gte(bmkgWarnings.expiresAt, new Date()))
			.orderBy(desc(bmkgWarnings.issuedAt))
			.limit(1);

		peringatanCuacaAktif = rows[0] || null;
	} catch (err) {
		console.error('[Layout] Gagal mengambil data peringatan aktif:', err);
	}

	const user = locals.user
		? {
				...locals.user,
				// Pastikan properti role tersedia untuk pengecekan isPetugas di Navbar.svelte
				role:
					(locals.user as { role?: string }).role ??
					(locals.user.isAdmin ? 'super_admin' : locals.user.posId ? 'petugas' : 'admin_lembaga')
			}
		: null;

	return {
		peringatanCuacaAktif,
		user
	};
};