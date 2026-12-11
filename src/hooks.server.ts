import { redirect, type Handle } from '@sveltejs/kit';
import * as auth from '$lib/server/auth';

function loginRedirectUrl(url: URL): string {
	const next = `${url.pathname}${url.search}`;
	return `/login?next=${encodeURIComponent(next)}`;
}

const handleAuth: Handle = async ({ event, resolve }) => {
	const sessionToken = event.cookies.get(auth.sessionCookieName);

	if (!sessionToken) {
		event.locals.user = null;
		event.locals.session = null;
		console.log('No session token found. User is not logged in.');
		console.log('Request URL:', event.url.href);

		if (event.url.pathname.startsWith('/admin')) {
			throw redirect(303, loginRedirectUrl(event.url));
		}

		return resolve(event);
	}

	const { session, user } = await auth.validateSessionToken(sessionToken);

	if (session) {
		auth.setSessionTokenCookie(event, sessionToken, session.expiresAt);
	} else {
		auth.deleteSessionTokenCookie(event);
	}

	event.locals.user = user;
	event.locals.session = session;

	// Jika user sudah login dan membuka halaman /login
	if (event.url.pathname === '/login' && event.locals.user) {
		const next = event.url.searchParams.get('next');
		if (next && next.startsWith('/') && !next.startsWith('//')) {
			throw redirect(303, next);
		}
		if (event.locals.user.posId && !event.locals.user.isAdmin) {
			throw redirect(303, '/m');
		}
		throw redirect(303, '/admin');
	}

	// Proteksi route /admin
	if (event.url.pathname.startsWith('/admin')) {
		if (!event.locals.user) {
			throw redirect(303, loginRedirectUrl(event.url));
		}
		// Cegah operator pos (non-admin) masuk ke /admin
		if (event.locals.user.posId && !event.locals.user.isAdmin) {
			throw redirect(303, '/m');
		}
	}

	return resolve(event);
};

export const handle: Handle = handleAuth;