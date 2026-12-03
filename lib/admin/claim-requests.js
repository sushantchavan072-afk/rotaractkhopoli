import { randomBytes } from 'node:crypto';
import { readText } from './github.js';
import { FINANCE_FILE, decrypt, encrypt, receiptPath, isJpeg } from './finance.js';
import { loadInbox, updateInbox, JoinsBusyError } from './joins.js';

/**
 * Reimbursement requests sent by members from the website's /reimbursement page, kept ENCRYPTED with the
 * finance key. Each one carries a receipt photo, saved in the same commit. Only phone numbers on the club's
 * member list (Admin Portal → Members) can send one. Server only.
 */
export const CLAIMS_FILE = 'data/private/claim-requests.enc.json';
const MAX_KEPT = 300;
const MAX_PER_HOUR = 20; // for the whole site
const MAX_PHOTO = 3 * 1024 * 1024; // base64 characters

const clip = (v, max) => (typeof v === 'string' ? v.replace(/\s+/g, ' ').trim().slice(0, max) : '');
const digits = (p) => String(p ?? '').replace(/\D/g, '').replace(/^(91|0)(?=\d{10}$)/, '');
const isDate = (s) => /^\d{4}-\d{2}-\d{2}$/.test(s) && new Date(`${s}T00:00:00Z`).toISOString().startsWith(s);

/** A claim as typed on the website, checked. Returns null when something is missing or wrong. */
// "Today" in India (UTC+5:30), so bills from just after midnight aren't refused as future dates.
export const todayInIndia = (now = Date.now()) => new Date(now + 5.5 * 3600e3).toISOString().slice(0, 10);

export function cleanClaim(body, today = todayInIndia()) {
  const amount = Math.round(Number(body?.amount) * 100) / 100;
  const out = {
    name: clip(body?.name, 80), phone: digits(clip(body?.phone, 20)), description: clip(body?.description, 200),
    date: clip(body?.date, 10), event: clip(body?.event, 80), amount, receipt: typeof body?.receipt === 'string' ? body.receipt : '',
  };
  if (out.name.length < 2 || !/^\d{10}$/.test(out.phone) || out.description.length < 3) return null;
  if (!Number.isFinite(amount) || amount <= 0 || amount > 1e6 || !isDate(out.date) || out.date > today) return null;
  if (!out.receipt || out.receipt.length > MAX_PHOTO || !isJpeg(out.receipt)) return null;
  return out;
}

/** The member with this phone number, from the encrypted member list, or null. */
export async function findMember(phone) {
  const file = await readText(FINANCE_FILE);
  const members = file ? decrypt(file.text).members ?? [] : [];
  return members.find((m) => !m.left && digits(m.phone) === phone) ?? null;
}

export async function addClaimRequest(claim, member) {
  const receipt = `rc-${Date.now().toString(36)}-${randomBytes(4).toString('hex')}`;
  const { receipt: jpeg, ...rest } = claim;
  const entry = { id: `cr-${Date.now().toString(36)}-${randomBytes(3).toString('hex')}`, at: new Date().toISOString(), ...rest, member: member.name, receipt };
  await updateInbox(CLAIMS_FILE, (list) => {
    const hourAgo = new Date(Date.now() - 3600000).toISOString();
    if (list.filter((r) => r.at > hourAgo).length >= MAX_PER_HOUR) throw new JoinsBusyError('too many in the last hour');
    // shortcut: requests already added as claims stay in this file (hidden in the portal); fine for a few hundred, prune if it fills.
    if (list.length >= MAX_KEPT) throw new JoinsBusyError('inbox full');
    return [entry, ...list];
  }, 'Website: new reimbursement request\n\nSaved from the reimbursement page (encrypted).', [{ path: receiptPath(receipt), content: encrypt({ jpeg }) }]);
  return entry;
}

export const listClaimRequests = async () => (await loadInbox(CLAIMS_FILE)).list;
export const removeClaimRequest = (id) => updateInbox(CLAIMS_FILE, (list) => list.filter((r) => r.id !== id), 'Admin page: remove a reimbursement request\n\nSaved from the website\'s admin page (encrypted).');
