import {
  adminConfigured, passwordMatches, sessionCookie, clearedCookie, currentUser, sameOrigin,
  tooManyAttempts, noteFailedAttempt, clientIp, json,
} from '../../../../lib/admin/auth';
import { githubConfigured } from '../../../../lib/admin/github';
import { checkLogin, cleanUsername } from '../../../../lib/admin/logins';

/**
 * The admin page's sign-in.
 * GET: whether the admin page is set up and whether this visitor is signed in, plus the version of the
 *      site that is live (so the page can tell when a save has been published).
 * POST { password }: sign in. DELETE: sign out.
 */
export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(request) {
  const user = await currentUser(request);
  return json({
    configured: adminConfigured(),
    canSave: githubConfigured(),
    signedIn: Boolean(user),
    user: user && { name: user.name, role: user.role },
    live: process.env.VERCEL_GIT_COMMIT_SHA || null,
  });
}

export async function POST(request) {
  if (!sameOrigin(request)) return json({ error: 'Not allowed.' }, 403);
  if (!adminConfigured()) return json({ error: 'The admin page is not switched on yet (ADMIN_PASSWORD is not set in Vercel).' }, 503);
  const ip = clientIp(request);
  if (tooManyAttempts(ip)) return json({ error: 'Too many wrong passwords. Please wait 15 minutes and try again.' }, 429);
  const { username, password } = await request.json().catch(() => ({}));
  // No username (or "admin"): the main password. Otherwise a core member's own login.
  const main = !username || cleanUsername(username) === 'admin';
  const login = main ? null : await checkLogin(username, password).catch(() => null);
  if (main ? !passwordMatches(password) : !login) {
    noteFailedAttempt(ip);
    await new Promise((r) => setTimeout(r, 600)); // slows down guessing
    return json({ error: main ? 'That password is not right.' : 'That username or password is not right.' }, 401);
  }
  return json({ ok: true }, 200, { 'Set-Cookie': main ? sessionCookie() : sessionCookie(login.id, login.hash.slice(0, 12)) });
}

export function DELETE(request) {
  if (!sameOrigin(request)) return json({ error: 'Not allowed.' }, 403);
  return json({ ok: true }, 200, { 'Set-Cookie': clearedCookie() });
}
