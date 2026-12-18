'use client';

import Link from 'next/link';
import {
    ArrowDown, ArrowRight, Check, ChevronRight, CircleHelp,
    Clock3, FileDown, Headphones, Laptop, Monitor, Radio, RotateCcw, Send,
} from 'lucide-react';
import { type FormEvent, useEffect, useState } from 'react';

type Status = 'waiting' | 'claimed' | 'permission' | 'remote' | 'desk' | 'resolved';
export type Ticket = {
    id: string;
    pc: string;
    category: string;
    detail: string;
    status: Status;
    solution?: string;
    method?: 'Veyon' | 'Kunjungan meja';
};

const storageKey = 'lark-lab-v1';
const categories = ['Aplikasi', 'Jaringan', 'Perangkat', 'Lainnya'];
export const labels: Record<Status, string> = {
    waiting: 'Menunggu',
    claimed: 'Tiket diambil',
    permission: 'Menunggu konfirmasi',
    remote: 'Siap dibantu via Veyon',
    desk: 'Asisten menuju meja',
    resolved: 'Selesai',
};
const seed: Ticket[] = [
    { id: 'LAB-102', pc: '08', category: 'Jaringan', detail: 'Koneksi internet terputus saat membuka materi praktikum.', status: 'waiting' },
    { id: 'LAB-101', pc: '12', category: 'Perangkat', detail: 'Mouse tidak merespons.', status: 'resolved', solution: 'Mengganti mouse dan memeriksa kembali koneksi USB.' },
];
const examples = {
    pc: '17',
    category: 'Aplikasi',
    detail: 'VS Code gagal dibuka saat saya mau mengerjakan tugas praktikum.',
};

function StatusBadge({ status }: { status: Status }) {
    return <span className={`lab-status lab-status-${status}`}><span />{labels[status]}</span>;
}

export default function LabAssist({ view }: { view: 'demo' | 'student' | 'assistant' }) {
    const [tickets, setTickets] = useState(seed);
    const [ready, setReady] = useState(false);
    const [form, setForm] = useState(examples);
    const [studentId, setStudentId] = useState<string>();
    const [selectedId, setSelectedId] = useState(seed[0].id);
    const [filter, setFilter] = useState<'active' | 'resolved'>('active');
    const [solution, setSolution] = useState('');
    const [reportState, setReportState] = useState<'idle' | 'loading' | 'error'>('idle');

    useEffect(() => {
        function load(saved: string | null) {
        try {
            if (saved) {
                const state = JSON.parse(saved) as { tickets: Ticket[]; studentId?: string };
                if (Array.isArray(state.tickets)) {
                    const savedStudent = state.tickets.find((ticket) => ticket.id === state.studentId);
                    setTickets(state.tickets);
                    setStudentId(savedStudent?.id);
                    setSelectedId(savedStudent?.id ?? state.tickets.find((ticket) => ticket.status !== 'resolved')?.id ?? '');
                    setFilter(savedStudent?.status === 'resolved' ? 'resolved' : 'active');
                }
            }
        } catch {
            // The demo also works when browser storage is unavailable.
        }
        }
        function sync(event: StorageEvent) {
            if (event.key === storageKey) load(event.newValue);
        }
        try { load(localStorage.getItem(storageKey)); } catch { /* Storage can be disabled. */ }
        window.addEventListener('storage', sync);
        setReady(true);
        return () => window.removeEventListener('storage', sync);
    }, []);

    useEffect(() => {
        if (!ready) return;
        try {
            localStorage.setItem(storageKey, JSON.stringify({ tickets, studentId }));
        } catch {
            // Keep the current session usable without browser storage.
        }
    }, [ready, tickets, studentId]);

    const student = tickets.find((ticket) => ticket.id === studentId);
    const selected = tickets.find((ticket) => ticket.id === selectedId);
    const active = tickets.filter((ticket) => ticket.status !== 'resolved');
    const resolved = tickets.filter((ticket) => ticket.status === 'resolved');
    const queue = filter === 'active' ? active : resolved;

    function submit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        const detail = form.detail.trim();
        if (!detail || (student && student.status !== 'resolved')) return;
        const highestId = Math.max(102, ...tickets.map((ticket) => Number(ticket.id.split('-')[1]) || 0));
        const id = `LAB-${highestId + 1}`;
        setTickets((current) => [{ ...form, detail, id, status: 'waiting' }, ...current]);
        setStudentId(id);
        selectTicket(id, 'active');
    }

    function selectTicket(id: string, nextFilter = filter) {
        setSelectedId(id);
        setFilter(nextFilter);
        setSolution('');
    }

    function updateTicket(id: string, status: Status, note?: string) {
        setTickets((current) => current.map((ticket) => ticket.id === id
            ? {
                ...ticket,
                status,
                method: status === 'remote' ? 'Veyon' : status === 'desk' ? 'Kunjungan meja' : ticket.method,
                solution: note ?? ticket.solution,
            }
            : ticket));
        if (status === 'resolved') selectTicket(id, 'resolved');
    }

    function resetDemo() {
        setTickets(seed);
        setForm(examples);
        setStudentId(undefined);
        selectTicket(seed[0].id, 'active');
    }

    async function downloadReport() {
        setReportState('loading');
        try {
            const { createReport } = await import('./report');
            createReport(tickets, labels);
            setReportState('idle');
        } catch {
            setReportState('error');
        }
    }

    return (
        <main className="lab-app" lang="id">
            <header className="lab-header">
                <div className="lab-width lab-header-inner">
                    <Link href="/" className="lab-brand" aria-label="LARK, beranda demo"><span><Monitor size={20} /></span>LARK</Link>
                    <nav className="lab-nav" aria-label="Akses dashboard">
                        <Link href="/student/" aria-current={view === 'student' ? 'page' : undefined}>Mahasiswa</Link>
                        <Link href="/assistant/" aria-current={view === 'assistant' ? 'page' : undefined}>Asisten</Link>
                    </nav>
                </div>
            </header>

            <div className="lab-width">
                <section className="lab-intro">
                    <div>
                        <span className="lab-demo"><span /> Demo interaktif</span>
                        <h1>{view === 'student' ? 'Bantuan workstation' : view === 'assistant' ? 'Dashboard asisten' : 'Bantuan lab komputer'}</h1>
                        <p>{view === 'demo' ? 'Laboratory Assistance & Resolution Kit' : view === 'student' ? 'Kirim kendala dari PC lab dan pantau bantuan.' : 'Tangani tiket dan unduh rekap untuk manajemen lab.'}</p>
                    </div>
                    <div className="lab-tools">
                        {view === 'demo' && <a href="#antrean">Ke antrean <ArrowDown size={15} /></a>}
                        <button type="button" onClick={resetDemo}><RotateCcw size={15} /> Reset demo</button>
                    </div>
                </section>

                <div className={view === 'demo' ? 'lab-grid' : 'lab-grid lab-single'}>
                    {view !== 'assistant' && <section className="lab-panel" aria-labelledby="lab-student">
                        <div className="lab-panel-heading">
                            <span className="lab-icon"><Laptop size={21} /></span>
                            <div><h2 id="lab-student">Mahasiswa</h2><p>Laporkan kendala dari meja kamu.</p></div>
                        </div>
                        <div className="lab-panel-body">
                            {student ? (
                                <div className="lab-student-ticket" aria-live="polite">
                                    <div className="lab-ticket-top"><span className="lab-id">{student.id} · PC {student.pc}</span><StatusBadge status={student.status} /></div>
                                    <h3>{student.category}</h3>
                                    <p>{student.detail}</p>
                                    {student.status === 'waiting' && <p className="lab-hint"><Clock3 size={16} /> Asisten akan melihat permintaanmu di antrean.</p>}
                                    {student.status === 'claimed' && <p className="lab-hint"><Headphones size={16} /> Asisten sudah mengambil tiketmu.</p>}
                                    {student.status === 'desk' && <p className="lab-hint"><Headphones size={16} /> Tetap di meja agar asisten bisa menemukanmu.</p>}
                                    {student.status === 'permission' && <>
                                        <p className="lab-hint"><Monitor size={16} /> Asisten meminta izin bantuan lewat Veyon. Simpan pekerjaanmu sebelum mengonfirmasi.</p>
                                        <button className="lab-primary" onClick={() => updateTicket(student.id, 'remote')}>Saya siap dibantu <Check size={17} /></button>
                                    </>}
                                    {student.status === 'remote' && <p className="lab-hint"><Monitor size={16} /> Konfirmasi sudah diterima asisten.</p>}
                                    {student.status === 'resolved' && <>
                                        <div className="lab-solution"><strong>Solusi dari asisten</strong><p>{student.solution}</p></div>
                                        <button className="lab-secondary" onClick={() => { setForm({ ...examples, detail: '' }); setStudentId(undefined); }}>Buat tiket baru <ArrowRight size={16} /></button>
                                    </>}
                                </div>
                            ) : (
                                <form className="lab-form" onSubmit={submit}>
                                    <div className="lab-fields">
                                        <label>Nomor PC
                                            <select value={form.pc} onChange={(event) => setForm({ ...form, pc: event.target.value })}>
                                                {Array.from({ length: 24 }, (_, index) => String(index + 1).padStart(2, '0')).map((pc) => <option key={pc} value={pc}>PC {pc}</option>)}
                                            </select>
                                        </label>
                                        <label>Kategori
                                            <select value={form.category} onChange={(event) => setForm({ ...form, category: event.target.value })}>
                                                {categories.map((category) => <option key={category}>{category}</option>)}
                                            </select>
                                        </label>
                                    </div>
                                    <label>Apa kendalanya?
                                        <textarea rows={4} maxLength={320} required value={form.detail} onChange={(event) => setForm({ ...form, detail: event.target.value })} />
                                    </label>
                                    <button className="lab-primary" type="submit" disabled={!ready || !form.detail.trim()}>Minta bantuan <Send size={17} /></button>
                                    <p className="lab-caption"><CircleHelp size={15} /> Ceritakan apa yang sedang kamu kerjakan saat kendala muncul.</p>
                                </form>
                            )}
                        </div>
                    </section>}

                    {view !== 'student' && <section className="lab-panel" id="antrean" aria-labelledby="lab-assistant">
                        <div className="lab-panel-heading">
                            <span className="lab-icon lab-icon-dark"><Headphones size={21} /></span>
                            <div><h2 id="lab-assistant">Asisten lab</h2><p>Antrean dan tindak lanjut tiket.</p></div>
                            <span className="lab-live"><Radio size={15} /> {active.length} aktif</span>
                        </div>
                        <div className="lab-panel-body lab-queue">
                            <div className="lab-report">
                                <button type="button" className="lab-secondary" disabled={!ready || reportState === 'loading'} onClick={downloadReport}><FileDown size={17} /> {reportState === 'loading' ? 'Menyiapkan PDF…' : 'Unduh laporan PDF'}</button>
                                <p className="lab-caption">Mencakup tiket aktif dan selesai.</p>
                                {reportState === 'error' && <p role="alert">PDF gagal dibuat. Silakan coba lagi.</p>}
                            </div>
                            <div className="lab-filter" aria-label="Filter antrean">
                                <button aria-pressed={filter === 'active'} onClick={() => selectTicket(active[0]?.id ?? '', 'active')}>Aktif <span>{active.length}</span></button>
                                <button aria-pressed={filter === 'resolved'} onClick={() => selectTicket(resolved[0]?.id ?? '', 'resolved')}>Selesai <span>{resolved.length}</span></button>
                            </div>
                            {queue.length ? (
                                <ul aria-label="Daftar tiket">
                                    {queue.map((ticket) => (
                                        <li key={ticket.id}>
                                            <button className="lab-row" aria-pressed={ticket.id === selectedId} onClick={() => selectTicket(ticket.id)}>
                                                <span className="lab-row-icon"><Monitor size={18} /></span>
                                                <span className="lab-row-text"><strong>PC {ticket.pc}</strong><small>{ticket.category} · {ticket.id}</small></span>
                                                <StatusBadge status={ticket.status} /><ChevronRight className="lab-chevron" size={16} />
                                            </button>
                                        </li>
                                    ))}
                                </ul>
                            ) : <p className="lab-empty">Belum ada tiket di antrean ini.</p>}
                            {selected && queue.includes(selected) && (
                                <div className="lab-detail">
                                    <p>{selected.detail}</p>
                                    {selected.status === 'waiting' && <button className="lab-primary" onClick={() => updateTicket(selected.id, 'claimed')}>Ambil tiket <ArrowRight size={17} /></button>}
                                    {selected.status === 'claimed' && <div className="lab-actions">
                                        <button className="lab-primary" onClick={() => updateTicket(selected.id, 'permission')}>Bantu via Veyon <Monitor size={16} /></button>
                                        <button className="lab-secondary" onClick={() => updateTicket(selected.id, 'desk')}>Datangi meja</button>
                                    </div>}
                                    {selected.status === 'permission' && <>
                                        <p className="lab-caption">Menunggu mahasiswa mengonfirmasi bantuan dari panelnya.</p>
                                        <button className="lab-secondary" onClick={() => updateTicket(selected.id, 'desk')}>Datangi meja</button>
                                    </>}
                                    {(selected.status === 'remote' || selected.status === 'desk') && (
                                        <form className="lab-form" onSubmit={(event) => {
                                            event.preventDefault();
                                            if (solution.trim()) updateTicket(selected.id, 'resolved', solution.trim());
                                        }}>
                                            {selected.status === 'remote' && <p className="lab-caption">Simulasi. Di lab, sesi remote dibuka dari Veyon Master.</p>}
                                            <label>Catatan solusi<textarea rows={2} maxLength={320} required value={solution} placeholder="Contoh: Jalankan ulang VS Code dan cek ekstensi." onChange={(event) => setSolution(event.target.value)} /></label>
                                            <button className="lab-primary" disabled={!solution.trim()}>Selesaikan tiket <Check size={17} /></button>
                                        </form>
                                    )}
                                    {selected.status === 'resolved' && <div className="lab-solution"><strong>Catatan solusi</strong><p>{selected.solution}</p></div>}
                                </div>
                            )}
                        </div>
                    </section>}
                </div>
                <footer className="lab-footer"><span><Monitor size={16} /> LARK</span><p>Data simulasi disimpan di browser ini.</p></footer>
            </div>
        </main>
    );
}
