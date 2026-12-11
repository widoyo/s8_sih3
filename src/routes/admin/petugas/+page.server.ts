import { fail } from '@sveltejs/kit';
import { and, asc, eq, isNotNull, isNull, or, sql } from 'drizzle-orm';
import { randomBytes, scryptSync } from 'node:crypto';
import { db } from '$lib/server/db';
import { lembaga, pos, user, userProfile } from '$lib/server/db/schema';
import type { Actions, PageServerLoad } from './$types';

function hashPassword(passwordPlain: string): string {
	const salt = randomBytes(16).toString('hex');
	const derivedKey = scryptSync(passwordPlain, salt, 64).toString('hex');
	return `${salt}:${derivedKey}`;
}

export const load: PageServerLoad = async ({ url }) => {
	const tipeFilter = (url.searchParams.get('tipe') ?? 'ALL').toUpperCase();
	const q = (url.searchParams.get('q') ?? '').trim().toLowerCase();

	// Kriteria Petugas:
	// 1. Punya pos_id (posId IS NOT NULL) ATAU punya relasi ke user_profile (userProfile.userId IS NOT NULL)
	// 2. BUKAN user lembaga eksternal (lembagaId IS NULL) dan BUKAN super user (isAdmin = false)
	const rows = await db
		.select({
			id: user.id,
			username: user.username,
			isActive: user.isActive,
			lastLogin: user.lastLogin,
			posId: user.posId,
			lembagaId: user.lembagaId,
			fullName: userProfile.fullName,
			phone: userProfile.phone,
			email: userProfile.email,
			nik: userProfile.nik,
			pendidikan: userProfile.pendidikan,
			desa: userProfile.desa,
			kecamatan: userProfile.kecamatan,
			kabupaten: userProfile.kabupaten,
			provinsi: userProfile.provinsi,
			posNama: pos.nama,
			posTipe: pos.tipe, // 'PCH' | 'PDA' | 'PKL'
			lembagaNama: lembaga.nama
		})
		.from(user)
		.leftJoin(userProfile, eq(userProfile.userId, user.id))
		.leftJoin(pos, eq(pos.id, user.posId))
		.leftJoin(lembaga, eq(lembaga.id, user.lembagaId))
		.where(
			and(
				eq(user.isAdmin, false),
				isNull(user.lembagaId),
				or(isNotNull(user.posId), isNotNull(userProfile.userId))
			)
		)
		.orderBy(asc(sql`COALESCE(${userProfile.fullName}, ${user.username})`));

	// Hitung ringkasan per jenis pos untuk badge pada tab filter
	const counts = {
		ALL: rows.length,
		ARR: rows.filter((r) => r.posTipe?.toUpperCase() === 'ARR').length,
		AWLR: rows.filter((r) => r.posTipe?.toUpperCase() === 'AWLR').length,
		AWS: rows.filter((r) => r.posTipe?.toUpperCase() === 'AWS').length
	};

	// Terapkan filter tipe pos (PCH / PDA / PKL) dan pencarian teks
	const petugasList = rows.filter((item) => {
		const matchTipe =
			tipeFilter === 'ALL' || (item.posTipe ?? '').toUpperCase() === tipeFilter;

		const matchQuery =
			!q ||
			(item.fullName ?? '').toLowerCase().includes(q) ||
			item.username.toLowerCase().includes(q) ||
			(item.phone ?? '').toLowerCase().includes(q) ||
			(item.posNama ?? '').toLowerCase().includes(q) ||
			(item.kabupaten ?? '').toLowerCase().includes(q);

		return matchTipe && matchQuery;
	});

	// Daftar pos untuk form tambah/edit petugas
	const posList = await db
		.select({
			id: pos.id,
			nama: pos.nama,
			tipe: pos.tipe
		})
		.from(pos)
		.orderBy(asc(pos.nama));

	return {
		petugasList,
		posList,
		counts,
		filters: {
			tipe: tipeFilter,
			q
		}
	};
};

export const actions: Actions = {
	// 1. Tambah Petugas Baru (User + UserProfile)
	create: async ({ request }) => {
		const formData = await request.formData();
		const username = String(formData.get('username') ?? '').trim();
		const password = String(formData.get('password') ?? '');
		const rawPosId = String(formData.get('posId') ?? '').trim();
		const posId = rawPosId ? Number(rawPosId) : null;
		const fullName = String(formData.get('fullName') ?? '').trim();
		const phone = String(formData.get('phone') ?? '').trim() || null;
		const email = String(formData.get('email') ?? '').trim() || null;
		const nik = String(formData.get('nik') ?? '').trim() || null;
		const pendidikan = String(formData.get('pendidikan') ?? '').trim() || null;
		const desa = String(formData.get('desa') ?? '').trim() || null;
		const kecamatan = String(formData.get('kecamatan') ?? '').trim() || null;
		const kabupaten = String(formData.get('kabupaten') ?? '').trim() || null;

		if (!username || !password || !fullName) {
			return fail(400, {
				action: 'create',
				message: 'Nama lengkap, username, dan password awal wajib diisi.'
			});
		}

		if (password.length < 6) {
			return fail(400, {
				action: 'create',
				message: 'Password minimal 6 karakter.'
			});
		}

		try {
			await db.transaction(async (tx) => {
				const [insertedUser] = await tx
					.insert(user)
					.values({
						username,
						passwordHash: hashPassword(password),
						posId,
						lembagaId: null,
						isAdmin: false,
						isActive: true
					})
					.returning({ id: user.id });

				await tx.insert(userProfile).values({
					userId: insertedUser.id,
					fullName,
					phone,
					email,
					nik,
					pendidikan,
					desa,
					kecamatan,
					kabupaten,
					provinsi: 'Sumatera Selatan'
				});
			});

			return { success: true, message: `Petugas ${fullName} berhasil ditambahkan.` };
		} catch (err: any) {
			if (err?.code === '23505') {
				return fail(400, {
					action: 'create',
					message: 'Username atau Nomor WhatsApp sudah terdaftar di sistem.'
				});
			}
			console.error('Gagal menambah petugas:', err);
			return fail(500, { action: 'create', message: 'Terjadi kesalahan saat menyimpan data.' });
		}
	},

	// 2. Edit Profil Petugas & Penempatan Pos Pantau
	updateProfile: async ({ request }) => {
		const formData = await request.formData();
		const userId = Number(formData.get('userId'));
		const username = String(formData.get('username') ?? '').trim();
		const rawPosId = String(formData.get('posId') ?? '').trim();
		const posId = rawPosId ? Number(rawPosId) : null;
		const fullName = String(formData.get('fullName') ?? '').trim();
		const phone = String(formData.get('phone') ?? '').trim() || null;
		const email = String(formData.get('email') ?? '').trim() || null;
		const nik = String(formData.get('nik') ?? '').trim() || null;
		const pendidikan = String(formData.get('pendidikan') ?? '').trim() || null;
		const desa = String(formData.get('desa') ?? '').trim() || null;
		const kecamatan = String(formData.get('kecamatan') ?? '').trim() || null;
		const kabupaten = String(formData.get('kabupaten') ?? '').trim() || null;

		if (!userId || !username || !fullName) {
			return fail(400, {
				action: 'updateProfile',
				message: 'Nama lengkap dan username tidak boleh kosong.'
			});
		}

		try {
			await db.transaction(async (tx) => {
				await tx
					.update(user)
					.set({ username, posId })
					.where(
						and(
							eq(user.id, userId),
							eq(user.isAdmin, false),
							isNull(user.lembagaId)
						)
					);

				await tx
					.insert(userProfile)
					.values({
						userId,
						fullName,
						phone,
						email,
						nik,
						pendidikan,
						desa,
						kecamatan,
						kabupaten
					})
					.onConflictDoUpdate({
						target: userProfile.userId,
						set: {
							fullName,
							phone,
							email,
							nik,
							pendidikan,
							desa,
							kecamatan,
							kabupaten
						}
					});
			});

			return { success: true, message: `Profil petugas ${fullName} berhasil diperbarui.` };
		} catch (err: any) {
			if (err?.code === '23505') {
				return fail(400, {
					action: 'updateProfile',
					message: 'Username atau Nomor WhatsApp sudah digunakan pengguna lain.'
				});
			}
			console.error('Gagal memperbarui profil petugas:', err);
			return fail(500, { action: 'updateProfile', message: 'Gagal memperbarui profil petugas.' });
		}
	},

	// 3. Utilitas Set / Reset Password Petugas
	setPassword: async ({ request }) => {
		const formData = await request.formData();
		const userId = Number(formData.get('userId'));
		const newPassword = String(formData.get('newPassword') ?? '');
		const confirmPassword = String(formData.get('confirmPassword') ?? '');

		if (!userId || !newPassword) {
			return fail(400, { action: 'setPassword', message: 'Password baru wajib diisi.' });
		}

		if (newPassword.length < 6) {
			return fail(400, { action: 'setPassword', message: 'Password baru minimal 6 karakter.' });
		}

		if (newPassword !== confirmPassword) {
			return fail(400, { action: 'setPassword', message: 'Konfirmasi password tidak cocok.' });
		}

		await db
			.update(user)
			.set({ passwordHash: hashPassword(newPassword) })
			.where(
				and(
					eq(user.id, userId),
					eq(user.isAdmin, false),
					isNull(user.lembagaId)
				)
			);

		return { success: true, message: 'Password petugas berhasil diperbarui.' };
	},

	// 4. Utilitas Set Aktif / Pasif Akun Petugas
	toggleStatus: async ({ request }) => {
		const formData = await request.formData();
		const userId = Number(formData.get('userId'));
		const nextActive = formData.get('nextActive') === 'true';

		if (!userId) {
			return fail(400, { action: 'toggleStatus', message: 'ID petugas tidak valid.' });
		}

		await db
			.update(user)
			.set({ isActive: nextActive })
			.where(
				and(
					eq(user.id, userId),
					eq(user.isAdmin, false),
					isNull(user.lembagaId)
				)
			);

		return {
			success: true,
			message: `Status akun petugas diubah menjadi ${nextActive ? 'Aktif' : 'Pasif'}.`
		};
	}
};