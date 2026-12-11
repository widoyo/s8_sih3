import { randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';
import type { RequestEvent } from '@sveltejs/kit';
import { eq } from 'drizzle-orm';
import { sha256 } from '@oslojs/crypto/sha2';
import { encodeBase64url, encodeHexLowerCase } from '@oslojs/encoding';
import { db } from '$lib/server/db';
import * as table from '$lib/server/db/schema';

const DAY_IN_MS = 1000 * 60 * 60 * 24;

export const sessionCookieName = 'auth-session';

export function hashPassword(passwordPlain: string): string {
	const salt = randomBytes(16).toString('hex');
	const derivedKey = scryptSync(passwordPlain, salt, 64).toString('hex');
	return `${salt}:${derivedKey}`;
}

export function verifyPassword(storedHash: string, passwordPlain: string): boolean {
	const [salt, keyHex] = storedHash.split(':');
	if (!salt || !keyHex) {
		console.error('Invalid stored hash format:', storedHash);
		return false;
	}

	const keyBuffer = Buffer.from(keyHex, 'hex');
	const derivedKey = scryptSync(passwordPlain, salt, keyBuffer.length);

	if (keyBuffer.length !== derivedKey.length) {
		return false;
	}

	return timingSafeEqual(keyBuffer, derivedKey);
}

export function generateSessionToken() {
	const bytes = crypto.getRandomValues(new Uint8Array(18));
	const token = encodeBase64url(bytes);
	return token;
}

function getSessionId(token: string) {
	const bytes = Uint8Array.from(sha256(new TextEncoder().encode(token)).slice(0, 16));
	bytes[6] = (bytes[6] & 0x0f) | 0x80;
	bytes[8] = (bytes[8] & 0x3f) | 0x80;

	const hex = encodeHexLowerCase(bytes);
	return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

export async function createSession(token: string, userId: number) {
	const sessionId = getSessionId(token);
	const now = new Date();
	const session: table.Session = {
		id: sessionId,
		userId,
		expiresAt: new Date(Date.now() + DAY_IN_MS * 30)
	};
	await db.insert(table.session).values(session);
	await db
		.update(table.user)
		.set({ lastLogin: now })
		.where(eq(table.user.id, userId));
	return session;
}

export async function validateSessionToken(token: string) {
	const sessionId = getSessionId(token);
	const [result] = await db
		.select({
			user: {
				id: table.user.id,
				username: table.user.username,
				isActive: table.user.isActive,
				isAdmin: table.user.isAdmin,
				posId: table.user.posId
			},
			session: table.session
		})
		.from(table.session)
		.innerJoin(table.user, eq(table.session.userId, table.user.id))
		.where(eq(table.session.id, sessionId));

	if (!result) {
		return { session: null, user: null };
	}
	const { session, user } = result;

	if (!user.isActive) {
		await db.delete(table.session).where(eq(table.session.id, session.id));
		return { session: null, user: null };
	}

	const sessionExpired = Date.now() >= session.expiresAt.getTime();
	if (sessionExpired) {
		await db.delete(table.session).where(eq(table.session.id, session.id));
		return { session: null, user: null };
	}

	const renewSession = Date.now() >= session.expiresAt.getTime() - DAY_IN_MS * 15;
	if (renewSession) {
		session.expiresAt = new Date(Date.now() + DAY_IN_MS * 30);
		await db
			.update(table.session)
			.set({ expiresAt: session.expiresAt })
			.where(eq(table.session.id, session.id));
	}

	return {
		session,
		user: {
			id: user.id,
			username: user.username,
			isActive: user.isActive,
			isAdmin: user.isAdmin,
			posId: user.posId
		}
	};
}

export type SessionValidationResult = Awaited<ReturnType<typeof validateSessionToken>>;

export async function invalidateSession(sessionId: string) {
	await db.delete(table.session).where(eq(table.session.id, sessionId));
}

export function setSessionTokenCookie(event: RequestEvent, token: string, expiresAt: Date) {
	event.cookies.set(sessionCookieName, token, {
		expires: expiresAt,
		path: '/'
	});
}

export function deleteSessionTokenCookie(event: RequestEvent) {
	event.cookies.delete(sessionCookieName, {
		path: '/'
	});
}

export async function verifyUserCredentials(username: string, passwordPlain: string) {
	const [user] = await db
		.select()
		.from(table.user)
		.where(eq(table.user.username, username));

	if (!user || !user.isActive) {
		return null;
	}
	const validPassword = verifyPassword(user.passwordHash, passwordPlain);

	if (!validPassword) {
		return null;
	}

	return user;
}