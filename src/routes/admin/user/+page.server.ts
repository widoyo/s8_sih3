import { fail, redirect } from '@sveltejs/kit';
import type { PageServerLoad, Actions } from './$types';
import { db } from '$lib/server/db';
import { user, userLogs, lembaga, userProfile } from '$lib/server/db/schema';
import { eq, desc, and, isNull } from 'drizzle-orm';
import { scryptSync, randomBytes } from 'node:crypto';

// Loader: Mengambil daftar user non-petugas (tidak terhubung ke pos maupun user_profile)
export const load: PageServerLoad = async ({ locals }) => {
	if (!locals.user) {
		throw redirect(303, '/admin/login');
	}

	const userList = await db
		.select({
			id: user.id,
			username: user.username,
			isAdmin: user.isAdmin,
			isActive: user.isActive,
			lembagaId: user.lembagaId,
			lembagaNama: lembaga.nama,
			lastLogin: user.lastLogin,
			createdAt: user.createdAt
		})
		.from(user)
		.leftJoin(lembaga, eq(user.lembagaId, lembaga.id))
		.leftJoin(userProfile, eq(user.id, userProfile.userId))
		.where(and(isNull(user.posId), isNull(userProfile.userId)))
		.orderBy(desc(user.createdAt));

	return {
		users: userList
	};
};

// Helper Hash Password
function hashPassword(password: string): string {
	const salt = randomBytes(16).toString('hex');
	const hashedPassword = scryptSync(password, salt, 64).toString('hex');
	return `${salt}:${hashedPassword}`;
}

export const actions: Actions = {
	setPassword: async ({ request, locals, getClientAddress }) => {
		if (!locals.user) {
			return fail(401, { message: 'Tidak terotorisasi' });
		}

		const formData = await request.formData();
		const targetUserIdRaw = formData.get('userId')?.toString();
		const targetUserId = Number(targetUserIdRaw);
		const newPassword = formData.get('newPassword')?.toString();

		// Validasi Input
		if (
			!targetUserIdRaw ||
			!Number.isSafeInteger(targetUserId) ||
			targetUserId <= 0 ||
			!newPassword ||
			newPassword.length < 4
		) {
			return fail(400, {
				success: false,
				message: 'ID User valid dan password minimal 4 karakter wajib diisi.'
			});
		}

		// Batasan Akses: Hanya Super Admin (isAdmin) atau pemilik akun sendiri yang bisa ubah password
		if (!locals.user.isAdmin && Number(locals.user.id) !== targetUserId) {
			return fail(403, {
				success: false,
				message: 'Anda tidak memiliki hak akses untuk mengubah password user ini.'
			});
		}

		// Pastikan user target ada dan bukan akun petugas
		const [targetUser] = await db
			.select({
				id: user.id,
				username: user.username,
				posId: user.posId,
				profileUserId: userProfile.userId
			})
			.from(user)
			.leftJoin(userProfile, eq(user.id, userProfile.userId))
			.where(eq(user.id, targetUserId))
			.limit(1);

		if (!targetUser) {
			return fail(404, {
				success: false,
				message: 'User tidak ditemukan.'
			});
		}

		if (targetUser.posId !== null || targetUser.profileUserId !== null) {
			return fail(403, {
				success: false,
				message: 'Akun petugas dikelola melalui menu Petugas.'
			});
		}

		// Update Hash di Database
		const newHash = hashPassword(newPassword);
		const updated = await db
			.update(user)
			.set({ passwordHash: newHash })
			.where(eq(user.id, targetUserId))
			.returning({ id: user.id, username: user.username });

		// Catat Log Aktivitas
		await db.insert(userLogs).values({
			userId: String(locals.user.id),
			action: 'CHANGE_PASSWORD',
			details: `Reset password untuk user #${targetUserId} (${updated[0].username}) oleh ${locals.user.username}`,
			ipAddress: getClientAddress()
		});

		return {
			success: true,
			message: `Password untuk user "${updated[0].username}" berhasil diperbarui.`
		};
	}
};