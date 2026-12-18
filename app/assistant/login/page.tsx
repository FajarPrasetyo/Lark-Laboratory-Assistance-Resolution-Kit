import type { Metadata } from 'next';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { accountForSession, sessionCookie } from '../../auth-store';
import LoginForm from './LoginForm';

export const metadata: Metadata = { title: 'Portal Asisten | LARK', referrer: 'no-referrer' };
export const runtime = 'nodejs';

export default async function Page({ searchParams }: {
    searchParams: Promise<{ mode?: string; token?: string; created?: string; changed?: string }>;
}) {
    const params = await searchParams;
    const mode = params.mode === 'register' || params.mode === 'forgot' || params.mode === 'reset'
        ? params.mode : 'login';
    if (mode === 'login' && accountForSession((await cookies()).get(sessionCookie)?.value)) redirect('/assistant/');
    return <LoginForm mode={mode} token={typeof params.token === 'string' ? params.token : ''} notice={
        params.changed === '1' ? 'Password berhasil diganti. Silakan masuk.' :
            params.created === '1' ? 'Akun dibuat. Silakan masuk.' : undefined
    } />;
}
