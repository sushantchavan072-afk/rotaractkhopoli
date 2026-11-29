import { currentUser, sameOrigin, json } from '../../../../lib/admin/auth';
import { githubConfigured, GitHubError } from '../../../../lib/admin/github';
import { financeReady, LockedError } from '../../../../lib/admin/finance';
import { listLogins, changeLogins, LoginError } from '../../../../lib/admin/logins';

/** Core members' own logins. Main admin only. GET: the list (no passwords). POST: add, reset a password, remove. */
export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 60;

const onlyAdmin = async (request) => (await currentUser(request))?.role === 'admin';
const failed = (e) => {
  if (e instanceof LoginError) return json({ error: e.message }, 422);
  if (e instanceof LockedError) return json({ error: e.message, locked: true }, 423);
  if (e instanceof GitHubError) return json({ error: `Could not reach GitHub: ${e.message}.` }, 502);
  console.error('admin logins', e);
  return json({ error: 'Something went wrong. Please try again.' }, 500);
};

export async function GET(request) {
  if (!(await onlyAdmin(request))) return json({ error: 'Only the main admin can manage logins.' }, 403);
  if (!githubConfigured() || !financeReady()) return json({ logins: [] });
  try { return json({ logins: await listLogins() }); } catch (e) { return failed(e); }
}

export async function POST(request) {
  if (!sameOrigin(request)) return json({ error: 'Not allowed.' }, 403);
  if (!(await onlyAdmin(request))) return json({ error: 'Only the main admin can manage logins.' }, 403);
  if (!githubConfigured() || !financeReady()) return json({ error: 'Logins need GITHUB_TOKEN and a key (FINANCE_KEY, or the admin password).' }, 503);
  const body = await request.json().catch(() => null);
  try { return json({ logins: await changeLogins(body ?? {}) }); } catch (e) { return failed(e); }
}
