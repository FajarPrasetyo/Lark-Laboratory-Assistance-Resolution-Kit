'use server';

import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { timingSafeEqual } from 'node:crypto';
import nodemailer from 'nodemailer';
import {
    db, digest, hashPassword, limit, sessionCookie, sessionSeconds, token, verifyPassword,
} from './auth-store';

export type AuthResult = { error?: string; notice?: string };
type Account = { id: number; password: string };
const usernamePattern = /^[a-z0-9_.-]{3,32}$/;
const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const neutralReset = 'Jika alamat email terdaftar, petunjuk reset akan dikirim.';
const get = (form: FormData, key: string) => String(form.get(key) ?? '');
const goodPassword = (password: string) => password.length >= 12 && password.length <= 128;

export async function login(_: AuthResult, form: FormData): Promise<AuthResult> {
    const username = get(form, 'username').trim().toLowerCase();
    const password = get(form, 'password');
    if (!usernamePattern.test(username) || password.length > 128) return { error: 'Username atau password salah.' };
    if (!limit('login:' + username, 10)) return { error: 'Terlalu banyak percobaan. Coba lagi dalam beberapa menit.' };
    const account = db().prepare('SELECT id,password FROM accounts WHERE username=?').get(username) as Account | undefined;
    if (!(await verifyPassword(password, account?.password)) || !account) return { error: 'Username atau password salah.' };
    const id = token();
    const jar = await cookies();
    const prior = jar.get(sessionCookie)?.value;
    if (prior) db().prepare('DELETE FROM sessions WHERE token=?').run(digest(prior));
    db().prepare('DELETE FROM sessions WHERE expires<=?').run(Date.now());
    db().prepare('INSERT INTO sessions VALUES (?,?,?)').run(digest(id), account.id, Date.now() + sessionSeconds * 1000);
    jar.set(sessionCookie, id, {
        httpOnly: true, sameSite: 'lax', path: '/',
        secure: process.env.LARK_PUBLIC_URL?.startsWith('https://') ?? false,
        maxAge: sessionSeconds,
    });
    redirect('/assistant/');
}

export async function register(_: AuthResult, form: FormData): Promise<AuthResult> {
    const username = get(form, 'username').trim().toLowerCase();
    const email = get(form, 'email').trim().toLowerCase();
    const password = get(form, 'password');
    const invite = get(form, 'invite');
    const displayName = get(form, 'displayName').trim().replace(/\s+/g, ' ');
    if (!limit('register', 30) || invite.length > 128) {
        return { error: 'Pendaftaran memerlukan kode undangan asisten yang sah.' };
    }
    const stored = db().prepare('SELECT password_hash FROM assistant_invite WHERE id=1').get() as {
        password_hash: string;
    } | undefined;
    const expected = process.env.LARK_INVITE_CODE;
    const allowed = stored
        ? await verifyPassword(invite, stored.password_hash)
        : !!expected && expected.length >= 16 &&
            timingSafeEqual(Buffer.from(digest(invite)), Buffer.from(digest(expected)));
    if (!allowed) return { error: 'Pendaftaran memerlukan kode undangan asisten yang sah.' };
    if (displayName.length < 2 || displayName.length > 80 || !usernamePattern.test(username) || email.length > 254 || !emailPattern.test(email) || !goodPassword(password)) {
        return { error: 'Periksa nama, username, email, dan gunakan password 12–128 karakter.' };
    }
    const result = db().prepare('INSERT OR IGNORE INTO accounts(username,email,password,display_name) VALUES (?,?,?,?)')
        .run(username, email, await hashPassword(password), displayName);
    if (!result.changes) return { error: 'Username atau email sudah dipakai.' };
    redirect('/assistant/login/?created=1');
}

export async function requestReset(_: AuthResult, form: FormData): Promise<AuthResult> {
    const email = get(form, 'email').trim().toLowerCase();
    const host = process.env.LARK_SMTP_HOST;
    const from = process.env.LARK_SMTP_FROM;
    const origin = process.env.LARK_PUBLIC_URL;
    if (!host || !from || !origin) return { error: 'Pengiriman email belum dikonfigurasi. Hubungi admin LARK.' };
    if (email.length > 254 || !emailPattern.test(email) || !limit('reset:' + email, 3, 30) || !limit('reset:global', 60)) {
        return { notice: neutralReset };
    }
    const account = db().prepare('SELECT id FROM accounts WHERE email=?').get(email) as { id: number } | undefined;
    if (account) {
        const secret = token();
        const url = new URL('assistant/login/', origin.endsWith('/') ? origin : origin + '/');
        url.searchParams.set('mode', 'reset');
        url.searchParams.set('token', secret);
        const resetKey = digest(secret);
        db().prepare('INSERT OR REPLACE INTO resets VALUES (?,?,?)')
            .run(resetKey, account.id, Date.now() + 30 * 60000);
        try {
            const sender = nodemailer.createTransport({
                host,
                port: Number(process.env.LARK_SMTP_PORT ?? 587),
                secure: process.env.LARK_SMTP_SECURE === 'true',
                requireTLS: process.env.LARK_SMTP_REQUIRE_TLS !== 'false',
                auth: process.env.LARK_SMTP_USER ? {
                    user: process.env.LARK_SMTP_USER, pass: process.env.LARK_SMTP_PASSWORD,
                } : undefined,
                connectionTimeout: 8000, greetingTimeout: 8000, socketTimeout: 10000,
            });
            await sender.sendMail({
                from, to: email, subject: 'Reset password LARK',
                text: 'Buka tautan ini untuk membuat password baru dalam 30 menit.\n\n' + url.toString() +
                    '\n\nJika kamu tidak meminta reset, abaikan email ini.',
            });
        } catch (error) {
            db().prepare('DELETE FROM resets WHERE token=?').run(resetKey);
            console.error('LARK SMTP delivery failed:', (error as { code?: string }).code ?? 'unknown');
        }
    }
    return { notice: neutralReset };
}

export async function resetPassword(_: AuthResult, form: FormData): Promise<AuthResult> {
    const secret = get(form, 'token');
    const password = get(form, 'password');
    if (!goodPassword(password) || password !== get(form, 'confirmation')) {
        return { error: 'Password harus 12–128 karakter dan konfirmasinya harus sama.' };
    }
    if (!/^[\w-]{43}$/.test(secret) || !limit('redeem:' + secret, 8)) {
        return { error: 'Tautan reset tidak berlaku atau sudah kedaluwarsa.' };
    }
    const key = digest(secret);
    const connection = db();
    if (!connection.prepare('SELECT 1 FROM resets WHERE token=? AND expires>?').get(key, Date.now())) {
        return { error: 'Tautan reset tidak berlaku atau sudah kedaluwarsa.' };
    }
    const passwordHash = await hashPassword(password);
    connection.exec('BEGIN IMMEDIATE');
    try {
        const result = connection.prepare('DELETE FROM resets WHERE token=? AND expires>? RETURNING account')
            .get(key, Date.now()) as { account: number } | undefined;
        if (!result) {
            connection.exec('ROLLBACK');
            return { error: 'Tautan reset tidak berlaku atau sudah kedaluwarsa.' };
        }
        connection.prepare('UPDATE accounts SET password=? WHERE id=?').run(passwordHash, result.account);
        connection.prepare('DELETE FROM sessions WHERE account=?').run(result.account);
        connection.exec('COMMIT');
    } catch (error) {
        connection.exec('ROLLBACK');
        throw error;
    }
    redirect('/assistant/login/?changed=1');
}

export async function logout() {
    const jar = await cookies();
    const value = jar.get(sessionCookie)?.value;
    if (value) db().prepare('DELETE FROM sessions WHERE token=?').run(digest(value));
    jar.delete(sessionCookie);
    redirect('/assistant/login/');
}
