import { redirect } from '@sveltejs/kit';
import type { LayoutServerLoad } from './$types';
import { db } from '$lib/server/db';
import { userProfile, pos } from '$lib/server/db/schema';
import { eq } from 'drizzle-orm';

export const load: LayoutServerLoad = async ({ locals }) => {
	if (!locals.user) {
		throw redirect(303, '/login');
	}

	// Gunakan Boolean() agar nilai null maupun undefined tidak memicu redirect loop ke /admin
	if (locals.user.isAdmin || Boolean(locals.user.lembagaId)) {
		throw redirect(303, '/admin');
	}

	const [profile] = await db
		.select({
			fullName: userProfile.fullName,
			phone: userProfile.phone
		})
		.from(userProfile)
		.where(eq(userProfile.userId, Number(locals.user.id)))
		.limit(1);

	let assignedPos: { id: number; nama: string; kode: string | null; tipe: string } | null = null;
	if (locals.user.posId) {
		const [posRow] = await db
			.select({
				id: pos.id,
				nama: pos.nama,
				kode: pos.kode,
				tipe: pos.tipe
			})
			.from(pos)
			.where(eq(pos.id, locals.user.posId))
			.limit(1);

		assignedPos = posRow ?? null;
	}

	return {
		petugas: {
			id: locals.user.id,
			username: locals.user.username,
			fullName: profile?.fullName ?? locals.user.username,
			phone: profile?.phone ?? null,
			pos: assignedPos
		}
	};
};