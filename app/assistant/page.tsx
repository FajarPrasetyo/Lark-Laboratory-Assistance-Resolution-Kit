import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { accountForSession, sessionCookie } from '../auth-store';
import LabAssist from '../LabAssist';

export const runtime = 'nodejs';

export default async function Page() {
    const account = accountForSession((await cookies()).get(sessionCookie)?.value);
    if (!account) redirect('/assistant/login/');
    return <LabAssist view="assistant" assistantName={account.displayName} />;
}
