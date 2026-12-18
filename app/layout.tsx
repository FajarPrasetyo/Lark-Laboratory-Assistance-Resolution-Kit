import type { Metadata } from 'next';
import './lab.css';

export const metadata: Metadata = {
    title: 'LARK | Laboratory Assistance & Resolution Kit',
    description: 'Computer laboratory assistance, workstation tickets and incident reports.',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
    return <html lang="id"><body>{children}</body></html>;
}
