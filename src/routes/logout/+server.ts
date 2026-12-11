import { redirect, type RequestHandler } from '@sveltejs/kit';
import * as auth from '$lib/server/auth';

export const POST: RequestHandler = async (event) => {
	if (event.locals.session) {
		await auth.invalidateSession(event.locals.session.id);
	}

	auth.deleteSessionTokenCookie(event);
	throw redirect(303, '/login');
};
