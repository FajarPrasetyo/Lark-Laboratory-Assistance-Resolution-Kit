'use client';

import Link from 'next/link';
import { useActionState } from 'react';
import { login, register, requestReset, resetPassword, type AuthResult } from '../../auth-actions';
import SupportMark from '../../SupportMark';

const modes = {
    login: { title: 'Masuk sebagai asisten', action: login, button: 'Masuk' },
    register: { title: 'Buat akun asisten', action: register, button: 'Buat akun' },
    forgot: { title: 'Lupa password?', action: requestReset, button: 'Kirim tautan reset' },
    reset: { title: 'Buat password baru', action: resetPassword, button: 'Simpan password' },
};

export default function LoginForm({ mode, token, notice }: { mode: keyof typeof modes; token: string; notice?: string }) {
    const config = modes[mode];
    const [state, action, pending] = useActionState(config.action, {} as AuthResult);
    const signingIn = mode === 'login';
    const signingUp = mode === 'register';
    const recovering = mode === 'forgot';
    const resetting = mode === 'reset';

    return (
        <main className="lab-app lab-auth" lang="id">
            <section className="lab-panel lab-auth-card">
                <Link href="/" className="lab-brand"><SupportMark />LARK</Link>
                <h1>{config.title}</h1>
                {signingUp && <p className="lab-caption">Masukkan kode undangan dari admin dan email yang bisa kamu akses.</p>}
                {recovering && <p className="lab-caption">Gunakan email yang terdaftar di akunmu.</p>}
                <form action={action} className="lab-form">
                    {signingUp && <label>Nama lengkap<input name="displayName" autoComplete="name" required minLength={2} maxLength={80} /></label>}
                    {(signingIn || signingUp) && <label>Username<input name="username" autoComplete="username" required maxLength={32} /></label>}
                    {(signingUp || recovering) && <label>Email<input name="email" type="email" autoComplete="email" required maxLength={254} /></label>}
                    {signingUp && <label>Kode undangan<input name="invite" type="password" autoComplete="off" required maxLength={128} /></label>}
                    {!recovering && <label>{signingIn ? 'Password' : 'Password baru'}<input type="password" name="password" autoComplete={signingIn ? 'current-password' : 'new-password'} required minLength={signingIn ? undefined : 12} maxLength={128} /></label>}
                    {resetting && <>
                        <input type="hidden" name="token" value={token} />
                        <label>Konfirmasi password<input type="password" name="confirmation" autoComplete="new-password" required minLength={12} maxLength={128} /></label>
                    </>}
                    {state.error && <p className="lab-auth-error" role="alert">{state.error}</p>}
                    {(state.notice || notice) && <p className="lab-hint" role="status">{state.notice || notice}</p>}
                    <button className="lab-primary" disabled={pending}>{pending ? 'Memproses…' : config.button}</button>
                </form>
                <nav className="lab-auth-links" aria-label="Opsi akun asisten">
                    {signingIn ? (
                        <>
                            <a href="?mode=forgot">Lupa password?</a>
                            <a href="?mode=register">Buat akun</a>
                        </>
                    ) : <Link href="/assistant/login/">Kembali ke login</Link>}
                </nav>
            </section>
        </main>
    );
}
