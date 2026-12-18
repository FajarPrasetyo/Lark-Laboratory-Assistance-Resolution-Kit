import 'server-only';
import { randomBytes, createHash, scrypt as scryptCallback, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';

const scrypt = promisify(scryptCallback);
export const sessionCookie = 'lark_session';
export const sessionSeconds = 8 * 60 * 60;
let database: DatabaseSync | undefined;

export function db() {
    if (database) return database;
    const directory = process.env.LARK_DATA_DIR ?? join(process.cwd(), '.lark-data');
    mkdirSync(directory, { recursive: true });
    const connection = new DatabaseSync(join(directory, 'auth.sqlite'));
    connection.exec(`
        PRAGMA foreign_keys = ON;
        PRAGMA journal_mode = WAL;
        PRAGMA busy_timeout = 5000;
        CREATE TABLE IF NOT EXISTS accounts (
            id INTEGER PRIMARY KEY, username TEXT UNIQUE NOT NULL,
            email TEXT UNIQUE NOT NULL, password TEXT NOT NULL, display_name TEXT
        );
        CREATE TABLE IF NOT EXISTS sessions (
            token TEXT PRIMARY KEY, account INTEGER REFERENCES accounts(id), expires INTEGER NOT NULL
        );
        CREATE TABLE IF NOT EXISTS resets (
            token TEXT PRIMARY KEY, account INTEGER UNIQUE REFERENCES accounts(id), expires INTEGER NOT NULL
        );
        CREATE TABLE IF NOT EXISTS assistant_invite (
            id INTEGER PRIMARY KEY CHECK(id=1), password_hash TEXT NOT NULL
        );
        CREATE TABLE IF NOT EXISTS limits (
            key TEXT PRIMARY KEY, attempts INTEGER NOT NULL, expires INTEGER NOT NULL
        );
    `);
    const hasDisplayName = () => connection.prepare('PRAGMA table_info(accounts)').all()
        .some((column) => column.name === 'display_name');
    if (!hasDisplayName()) {
        try {
            connection.exec('ALTER TABLE accounts ADD COLUMN display_name TEXT');
        } catch (error) {
            if (!hasDisplayName()) throw error;
        }
    }
    database = connection;
    return connection;
}

export function digest(value: string) {
    return createHash('sha256').update(value).digest('hex');
}

export function token() {
    return randomBytes(32).toString('base64url');
}

export async function hashPassword(password: string) {
    const salt = randomBytes(16).toString('hex');
    return salt + ':' + (await scrypt(password, salt, 64) as Buffer).toString('hex');
}

export async function verifyPassword(password: string, stored?: string) {
    const [salt, hash] = (stored ?? ('0'.repeat(32) + ':' + '0'.repeat(128))).split(':');
    const actual = await scrypt(password, salt, 64) as Buffer;
    return timingSafeEqual(actual, Buffer.from(hash, 'hex')) && !!stored;
}

export function limit(key: string, max: number, minutes = 15) {
    const now = Date.now();
    const row = db().prepare(`
        INSERT INTO limits VALUES (?, 1, ?)
        ON CONFLICT(key) DO UPDATE SET
            attempts=CASE WHEN expires <= ? THEN 1 ELSE attempts+1 END,
            expires=CASE WHEN expires <= ? THEN excluded.expires ELSE expires END
        RETURNING attempts
    `).get(digest(key), now + minutes * 60000, now, now) as { attempts: number };
    return row.attempts <= max;
}

export function accountForSession(value?: string) {
    if (!value) return undefined;
    return db().prepare(
        'SELECT username, COALESCE(display_name, username) AS displayName FROM accounts JOIN sessions ON accounts.id=sessions.account WHERE token=? AND expires>?',
    ).get(digest(value), Date.now()) as { username: string; displayName: string } | undefined;
}
