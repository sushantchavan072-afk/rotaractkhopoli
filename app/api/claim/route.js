import { json, sameOrigin, clientIp } from '../../../lib/admin/auth';
import { githubConfigured } from '../../../lib/admin/github';
import { financeReady, LockedError } from '../../../lib/admin/finance';
import { JoinsBusyError } from '../../../lib/admin/joins';
import { cleanClaim, findMember, addClaimRequest } from '../../../lib/admin/claim-requests';

/**
 * The /reimbursement page: a member asks to be paid back, with a photo of the bill. Saved (encrypted) for
 * Finance → Reimbursements in the Admin Portal. Only phone numbers on the member list are accepted.
 */
export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 60;

const recent = new Map();
function limited(ip) {
  const now = Date.now();
  const list = (recent.get(ip) ?? []).filter((t) => now - t < 3600000);
  if (recent.size > 5000) recent.clear();
  recent.set(ip, list);
  if (list.length >= 6) return true;
  list.push(now);
  return false;
}

export async function POST(request) {
  if (!sameOrigin(request)) return json({ error: 'Not allowed.' }, 403);
  if (!githubConfigured() || !financeReady()) return json({ error: 'Claims can’t be sent online yet. Please give the bill to the Treasurer.' }, 503);
  const body = await request.json().catch(() => null);
  if (!body) return json({ error: 'The request was not understood.' }, 400);
  if (body.website) return json({ saved: true }); // the hidden "website" field is only filled in by bots
  const claim = cleanClaim(body);
  if (!claim) return json({ error: 'Please fill in every field, with a 10-digit phone number, a bill date that isn’t in the future and a photo of the receipt.' }, 422);
  if (limited(clientIp(request))) return json({ error: 'Too many claims from here. Please try again later.' }, 429);
  try {
    const member = await findMember(claim.phone);
    if (!member) return json({ error: 'This phone number isn’t on the club’s member list. Ask the Treasurer or Secretary to add you, then send it again.' }, 403);
    await addClaimRequest(claim, member);
    return json({ saved: true });
  } catch (e) {
    if (e instanceof JoinsBusyError) return json({ error: 'Too many claims right now. Please try again later or give the bill to the Treasurer.' }, 503);
    if (e instanceof LockedError) return json({ error: 'Claims can’t be received right now. Please give the bill to the Treasurer.' }, 503);
    console.error('claim request', e?.message);
    return json({ error: 'Something went wrong. Please try again.' }, 502);
  }
}
