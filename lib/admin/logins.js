import { randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';
import { loadInbox, updateInbox } from './joins.js';

/**
 * Personal Admin Portal logins for core members (name, username, password), kept ENCRYPTED with the finance
 * key. Passwords are stored only as scrypt hashes. Only the main admin (ADMIN_PASSWORD) can add, reset or
 * remove them. Server only.
 */
export const LOGINS_FILE = 'data/private/logins.enc.json';
const USERNAME = /^[a-z0-9._-]{3,30}$/;
const MIN_PASSWORD = 10;

export class LoginError extends Error {}
export const cleanUsername = (u) => String(u ?? '').trim().toLowerCase();
export const hashPassword = (password, salt = randomBytes(16).toString('hex')) => ({ salt, hash: scryptSync(password, salt, 32, { N: 1 << 14 }).toString('hex') });
export const passwordOk = (login, password) => typeof password === 'string'
  && timingSafeEqual(Buffer.from(hashPassword(password, login.salt).hash, 'hex'), Buffer.from(login.hash, 'hex'));

// shortcut: each server keeps the list for 60 s, so a removed login or reset password stops working within a minute.
let cache = { at: 0, list: null };
async function logins(fresh = false) {
  if (fresh || !cache.list || Date.now() - cache.at > 60000) cache = { at: Date.now(), list: (await loadInbox(LOGINS_FILE)).list };
  return cache.list;
}

export const loginById = async (id) => (await logins()).find((l) => l.id === id) ?? null;
export async function checkLogin(username, password) {
  const login = (await logins(true)).find((l) => l.username === cleanUsername(username));
  return login && passwordOk(login, password) ? login : null;
}
const visible = (list) => list.map(({ id, name, username, at }) => ({ id, name, username, at }));
export const listLogins = async () => visible(await logins(true));

/** { action: 'add', name, username, password } | { action: 'password', id, password } | { action: 'remove', id } */
export async function changeLogins({ action, id, name, username, password }) {
  if ((action === 'add' || action === 'password') && (typeof password !== 'string' || password.length < MIN_PASSWORD)) throw new LoginError(`The password needs at least ${MIN_PASSWORD} characters.`);
  let entry;
  if (action === 'add') {
    const user = cleanUsername(username);
    const who = String(name ?? '').replace(/\s+/g, ' ').trim().slice(0, 80);
    if (!who) throw new LoginError('Please type the person’s name.');
    if (!USERNAME.test(user) || user === 'admin') throw new LoginError('The username can use 3–30 small letters, numbers, dots, dashes or underscores (not “admin”).');
    entry = { id: `u-${randomBytes(5).toString('hex')}`, name: who, username: user, at: new Date().toISOString(), ...hashPassword(password) };
  } else if (!['password', 'remove'].includes(action) || typeof id !== 'string') throw new LoginError('That change was not understood.');
  const next = await updateInbox(LOGINS_FILE, (list) => {
    if (entry && list.some((l) => l.username === entry.username)) throw new LoginError(`The username “${entry.username}” is taken.`);
    if (action === 'add') return [...list, entry];
    if (!list.some((l) => l.id === id)) throw new LoginError('That login was not found.');
    return action === 'remove' ? list.filter((l) => l.id !== id) : list.map((l) => (l.id === id ? { ...l, ...hashPassword(password) } : l));
  }, `Admin page: ${action === 'add' ? 'add' : action === 'remove' ? 'remove' : 'reset'} a login\n\nSaved from the website's admin page (encrypted).`);
  cache = { at: Date.now(), list: next };
  return visible(next);
}
