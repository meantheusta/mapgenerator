import { DatabaseSync } from 'node:sqlite'
import { randomBytes, scrypt, timingSafeEqual, createHash } from 'node:crypto'
import { promisify } from 'node:util'
import { mkdirSync } from 'node:fs'
import { resolve } from 'node:path'

export const storage = resolve(process.env.DATA_DIR || 'data')
export const secret = () => randomBytes(32).toString('base64url')
export const digest = (value) => createHash('sha256').update(value).digest('hex')
const derive = promisify(scrypt)
export async function passwordHash(password, salt = secret()) {
  const hash = await derive(password, salt, 64, { N: 32768, r: 8, p: 1, maxmem: 64 * 1024 * 1024 })
  return salt + '.' + hash.toString('hex')
}
export async function checkPassword(password, hash) {
  const candidate = await passwordHash(password, hash?.split('.')[0])
  return !!hash && timingSafeEqual(Buffer.from(candidate), Buffer.from(hash))
}
export function openStore(dir = storage) {
  mkdirSync(dir, { recursive: true, mode: 0o700 })
  const db = new DatabaseSync(resolve(dir, 'atlas.sqlite'))
  db.exec(`
 PRAGMA foreign_keys=ON; PRAGMA journal_mode=WAL; PRAGMA busy_timeout=5000;
 CREATE TABLE IF NOT EXISTS users(
 id INTEGER PRIMARY KEY, email TEXT UNIQUE NOT NULL, name TEXT NOT NULL,
 hash TEXT NOT NULL, role TEXT NOT NULL DEFAULT 'user' CHECK(role IN ('user','admin')),
 disabled INTEGER NOT NULL DEFAULT 0, created INTEGER NOT NULL);
 CREATE TABLE IF NOT EXISTS sessions (
 token TEXT PRIMARY KEY, owner INTEGER NOT NULL REFERENCES users ON DELETE CASCADE,
 expires INTEGER NOT NULL);
 CREATE INDEX IF NOT EXISTS sessions_owner ON sessions(owner);
 CREATE TABLE IF NOT EXISTS projects(
 id TEXT PRIMARY KEY, owner INTEGER NOT NULL REFERENCES users ON DELETE CASCADE,
 title TEXT NOT NULL, state TEXT NOT NULL, thumbnail BLOB, revision INTEGER NOT NULL DEFAULT 1,
 updated INTEGER NOT NULL, shared TEXT UNIQUE);
 CREATE INDEX IF NOT EXISTS projects_owner ON projects(owner,updated DESC);
 CREATE TABLE IF NOT EXISTS favorites (
 owner INTEGER NOT NULL REFERENCES users ON DELETE CASCADE,
 model TEXT NOT NULL, PRIMARY KEY(owner,model));
 CREATE TABLE IF NOT EXISTS models (
 id TEXT PRIMARY KEY, title TEXT NOT NULL, hidden INTEGER NOT NULL DEFAULT 0,
 downloads INTEGER NOT NULL DEFAULT 0, description TEXT NOT NULL);
 CREATE TABLE IF NOT EXISTS settings (key TEXT PRIMARY KEY,value TEXT NOT NULL);
 INSERT OR IGNORE INTO settings VALUES ('registration','1'),('featured','coast');
 CREATE TABLE IF NOT EXISTS audit(
 id INTEGER PRIMARY KEY, actor INTEGER REFERENCES users ON DELETE SET NULL,
 action TEXT NOT NULL, detail TEXT NOT NULL, created INTEGER NOT NULL);
 PRAGMA user_version=1;
 `)
  const get = (q, ...p) => db.prepare(q).get(...p)
  const all = (q, ...p) => db.prepare(q).all(...p)
  const run = (q, ...p) => db.prepare(q).run(...p)
  const log = (id, action, detail) =>
    run('INSERT INTO audit(actor,action,detail,created) VALUES(?,?,?,?)', id, action, detail, Date.now())
  return { db, get, all, run, log }
}
