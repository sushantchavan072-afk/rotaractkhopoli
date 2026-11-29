import { currentUser, sameOrigin, json } from '../../../../lib/admin/auth';
import { githubConfigured, GitHubError } from '../../../../lib/admin/github';
import { financeReady, LockedError } from '../../../../lib/admin/finance';
import { listClaimRequests, removeClaimRequest } from '../../../../lib/admin/claim-requests';

/** Reimbursement requests from the website. GET: the list. POST { id }: removes one (rejected). */
export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 60;

const failed = (e) => {
  if (e instanceof LockedError) return json({ error: e.message, locked: true }, 423);
  if (e instanceof GitHubError) return json({ error: `Could not reach GitHub: ${e.message}.` }, 502);
  console.error('admin claim requests', e);
  return json({ error: 'Something went wrong. Please try again.' }, 500);
};

export async function GET(request) {
  if (!(await currentUser(request))) return json({ error: 'Please sign in again.' }, 401);
  if (!githubConfigured() || !financeReady()) return json({ requests: [] });
  try { return json({ requests: await listClaimRequests() }); } catch (e) { return failed(e); }
}

export async function POST(request) {
  if (!sameOrigin(request)) return json({ error: 'Not allowed.' }, 403);
  if (!(await currentUser(request))) return json({ error: 'Please sign in again.' }, 401);
  const { id } = await request.json().catch(() => ({}));
  if (typeof id !== 'string' || !/^[a-z0-9-]{4,40}$/.test(id)) return json({ error: 'That request was not found.' }, 400);
  try { return json({ requests: await removeClaimRequest(id) }); } catch (e) { return failed(e); }
}
