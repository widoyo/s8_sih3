import { fail, redirect } from '@sveltejs/kit';
import type { Actions, PageServerLoad } from './$types';
import * as auth from '$lib/server/auth';
import { url } from 'inspector/promises';

export const load: PageServerLoad = async ({ locals }) => {
	// Jika user sudah login, redirect langsung ke admin
	if (locals.user) {
		throw redirect(303, '/admin');
	}
	return {};
};

export const actions: Actions = {
	default: async (event) => {
		const formData = await event.request.formData();
		const username = formData.get('username')?.toString();
		const password = formData.get('password')?.toString();

		// Validasi input sederhana
		if (!username || !password) {
			return fail(400, { message: 'Username dan password wajib diisi.' });
		}

		// Lakukan verifikasi user (sesuaikan dengan logic autentikasi/database Anda)
		const user = await auth.verifyUserCredentials(username, password);
		if (!user) {
            console.log('User verification failed for username:', username);
			return fail(400, { message: 'Username atau password salah.' });
		}

        console.log('User verified:', user);
		// Buat token sesi dan set cookie
		const sessionToken = auth.generateSessionToken();
		const session = await auth.createSession(sessionToken, user.id);
		auth.setSessionTokenCookie(event, sessionToken, session.expiresAt);

		const next = event.url.searchParams.get('next');

		if (next && next.startsWith('/') && !next.startsWith('//')) {
			throw redirect(303, next);
		}

		if (user.posId) {
			throw redirect(303, '/m');
		}
		throw redirect(303, '/admin');
	}
};