'use client';

import Link from 'next/link';
import SupportMark from './SupportMark';
import ScreenshotList, { TicketScreenshots } from './ScreenshotList';
import { deleteScreenshots, putScreenshots, screenshotTypes, validateScreenshots } from './screenshots';
import { logout } from './auth-actions';
import {
    ArrowRight, Check, ChevronRight, CircleHelp,
    CircleCheck, Clock3, FileDown, Headphones, ImagePlus, Laptop, LoaderCircle, LogOut, Monitor, Radio, Send, Trash2, UserRound,
} from 'lucide-react';
import { type FormEvent, useCallback, useEffect, useRef, useState } from 'react';

import { demoStation, masterPcCount, rooms, studentPcCount, type Room, type Station } from './stations';

type Status = 'waiting' | 'claimed' | 'permission' | 'remote' | 'desk' | 'resolved';
export type Ticket = {
    id: string;
    pc: string;
    room: Room;
    category: string;
    detail: string;
    subject?: string;
    attachmentId?: string;
    status: Status;
    solution?: string;
    method?: 'Veyon' | 'Kunjungan meja';
};

type AssistantAction = 'finish' | 'clear';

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
    { id: 'LAB-102', room: 'J6-0601', pc: '08', category: 'Jaringan', detail: 'Koneksi internet terputus saat membuka materi praktikum.', status: 'waiting' },
    { id: 'LAB-101', room: 'J6-0606', pc: '12', category: 'Perangkat', detail: 'Mouse tidak merespons.', status: 'resolved', solution: 'Mengganti mouse dan memeriksa kembali koneksi USB.' },
];
const examples = {
    category: 'Aplikasi',
    subject: 'VS Code gagal dibuka',
    detail: 'VS Code gagal dibuka saat saya mau mengerjakan tugas praktikum.',
};

function StatusBadge({ status }: { status: Status }) {
    return <span key={status} className={`lab-status lab-status-${status}`}><span />{labels[status]}</span>;
}

export default function LabAssist({ view, station = demoStation, assistantName }: {
    view: 'demo' | 'student' | 'assistant';
    station?: Station;
    assistantName?: string;
}) {
    const [tickets, setTickets] = useState(seed);
    const [ready, setReady] = useState(false);
    const [form, setForm] = useState(examples);
    const [screenshots, setScreenshots] = useState<File[]>([]);
    const [screenshotError, setScreenshotError] = useState('');
    const [checkingFiles, setCheckingFiles] = useState(false);
    const [posting, setPosting] = useState(false);
    const [dismissedId, setDismissedId] = useState<string>();
    const [roomFilter, setRoomFilter] = useState<Room | 'all'>('all');
    const [selectedId, setSelectedId] = useState(seed[0].id);
    const [filter, setFilter] = useState<'active' | 'resolved'>('active');
    const [solution, setSolution] = useState('');
    const [exporting, setExporting] = useState(false);
    const [staffAction, setStaffAction] = useState<AssistantAction>();
    const [feedback, setFeedback] = useState<{ kind: 'success' | 'error'; text: string }>();
    const dialog = useRef<HTMLDialogElement>(null);
    const lastTicketId = useRef(102);
    const validatingScreenshots = useRef(false);

    useEffect(() => {
        const panel = dialog.current;
        if (staffAction && !panel?.open) panel?.showModal();
        if (!staffAction && panel?.open) panel.close();
    }, [staffAction]);

    useEffect(() => {
        function load(saved: string | null) {
            try {
                if (!saved) return;
                const state = JSON.parse(saved) as { tickets: Ticket[]; lastTicketId?: number };
                if (!Array.isArray(state.tickets)) return;
                lastTicketId.current = Math.max(lastTicketId.current, state.lastTicketId ?? 102,
                    ...state.tickets.map((ticket) => Number(ticket.id.split('-')[1]) || 0));
                setTickets(state.tickets.map((ticket) => ({
                    ...ticket,
                    room: ticket.room ?? demoStation.room,
                })));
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
            localStorage.setItem(storageKey, JSON.stringify({ tickets, lastTicketId: lastTicketId.current }));
        } catch {
            // Keep the current session usable without browser storage.
        }
    }, [ready, tickets]);

    const latestStudentTicket = tickets.find((ticket) => (
        ticket.room === station.room && ticket.pc === station.pc
    ));
    const student = latestStudentTicket?.id === dismissedId ? undefined : latestStudentTicket;
    const roomTickets = roomFilter === 'all' ? tickets : tickets.filter((ticket) => ticket.room === roomFilter);
    const active = roomTickets.filter((ticket) => ticket.status !== 'resolved');
    const resolved = roomTickets.filter((ticket) => ticket.status === 'resolved');
    const queue = filter === 'active' ? active : resolved;
    const selected = queue.find((ticket) => ticket.id === selectedId) ?? queue[0];

    const addScreenshots = useCallback(async (files: File[]) => {
        if (!files.length || posting || validatingScreenshots.current) return;
        validatingScreenshots.current = true;
        setCheckingFiles(true);
        setScreenshotError('');
        const combined = [...screenshots, ...files];
        try {
            const failure = await validateScreenshots(combined);
            if (failure) {
                setScreenshotError(failure);
            } else {
                setScreenshots(combined);
            }
        } finally {
            validatingScreenshots.current = false;
            setCheckingFiles(false);
        }
    }, [posting, screenshots]);

    useEffect(() => {
        if (view === 'assistant' || student || !ready) return;
        function pasteScreenshot(event: ClipboardEvent) {
            if (event.defaultPrevented || !event.clipboardData || posting || validatingScreenshots.current) return;
            const files = Array.from(event.clipboardData.items)
                .filter((item) => item.kind === 'file' && item.type.startsWith('image/'))
                .map((item) => item.getAsFile())
                .filter((file): file is File => file !== null);
            const images = files.length ? files : Array.from(event.clipboardData.files)
                .filter((file) => file.type.startsWith('image/'));
            if (!images.length) return;
            event.preventDefault();
            void addScreenshots(images);
        }
        window.addEventListener('paste', pasteScreenshot);
        return () => window.removeEventListener('paste', pasteScreenshot);
    }, [addScreenshots, posting, ready, student, view]);

    async function submit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        const detail = form.detail.trim();
        const subject = form.subject.trim();
        if (!detail || !subject || posting || checkingFiles || (student && student.status !== 'resolved')) return;
        setPosting(true);
        setScreenshotError('');
        try {
            let attachmentId: string | undefined;
            if (screenshots.length) {
                attachmentId = crypto.randomUUID();
                await putScreenshots(attachmentId, screenshots);
            }
            const id = `LAB-${++lastTicketId.current}`;
            setTickets((current) => [{ ...form, ...station, detail, subject, attachmentId, id, status: 'waiting' }, ...current]);
            setScreenshots([]);
            setRoomFilter('all');
            selectTicket(id, 'active');
        } catch {
            setScreenshotError('Screenshot gagal disimpan. Coba pilih ulang atau kirim tiket tanpa screenshot.');
        } finally {
            setPosting(false);
        }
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
        if (view === 'assistant') setFeedback({ kind: 'success', text: `${id}: ${labels[status]}.` });
    }

    function confirmAction(action: AssistantAction) {
        setFeedback(undefined);
        setStaffAction(action);
    }

    async function downloadReport(finishing = false) {
        if (exporting || !assistantName) return;
        setExporting(true);
        setFeedback(undefined);
        try {
            const { createReport } = await import('./report');
            createReport(tickets, labels, assistantName);
            setFeedback({
                kind: 'success',
                text: finishing ? 'Tugas selesai. Unduhan rekap PDF dimulai.' : 'Unduhan rekap PDF dimulai.',
            });
        } catch {
            setFeedback({ kind: 'error', text: 'PDF gagal dibuat. Silakan coba lagi.' });
        } finally {
            setExporting(false);
        }
    }

    async function applyStaffAction() {
        setStaffAction(undefined);
        if (staffAction === 'finish') {
            void downloadReport(true);
        } else if (staffAction === 'clear') {
            try {
                const deletedIds = new Set(tickets.map((ticket) => ticket.id));
                await deleteScreenshots(tickets.flatMap((ticket) => ticket.attachmentId ? [ticket.attachmentId] : []));
                setTickets((current) => current.filter((ticket) => !deletedIds.has(ticket.id)));
                selectTicket('', 'active');
                setFeedback({ kind: 'success', text: 'Riwayat tiket di browser ini sudah dihapus.' });
            } catch {
                setFeedback({ kind: 'error', text: 'Riwayat screenshot gagal dihapus. Coba lagi.' });
            }
        }
    }

    return (
        <main className="lab-app" lang="id">
            <header className="lab-header">
                <div className="lab-width lab-header-inner">
                    {view === 'student' ? (
                        <div className="lab-brand"><SupportMark />LARK</div>
                    ) : view === 'assistant' ? (
                        <>
                            <div className="lab-brand"><SupportMark />LARK</div>
                            <div className="lab-account">
                                <span className="lab-account-avatar"><UserRound size={17} /></span>
                                <div><small>Asisten bertugas</small><strong>{assistantName}</strong></div>
                                <form action={logout}><button className="lab-exit" type="submit" aria-label="Keluar dari portal" title="Keluar dari portal"><LogOut size={18} /><span>Keluar</span></button></form>
                            </div>
                        </>
                    ) : (
                        <>
                            <Link href="/" className="lab-brand" aria-label="LARK, beranda demo"><SupportMark />LARK</Link>
                            <nav className="lab-nav" aria-label="Akses dashboard">
                                <Link href="/student/J6-0601/05/">Mahasiswa</Link>
                                <Link href="/assistant/">Asisten</Link>
                            </nav>
                        </>
                    )}
                </div>
            </header>

            <div className="lab-width">
                <section className="lab-intro">
                    <div>

                        <h1>{view === 'student' ? 'Bantuan workstation' : view === 'assistant' ? 'Dashboard asisten' : 'Bantuan lab komputer'}</h1>
                        <p>{view === 'demo' ? 'Laboratory Assistance & Resolution Kit' : view === 'student' ? 'Kirim kendala dari workstation ini dan pantau bantuan.' : 'Tangani tiket dan unduh rekap untuk manajemen lab.'}</p>
                    </div>
                    <div className="lab-tools">
                        {view === 'demo' && <Link href="/assistant/">Buka portal asisten <ArrowRight size={15} /></Link>}
                        {view === 'assistant' && (
                            <button className="lab-primary" type="button" disabled={!ready || exporting} onClick={() => confirmAction('finish')}>
                                {exporting ? <LoaderCircle className="lab-spin" size={17} /> : <CircleCheck size={17} />}
                                {exporting ? 'Menyiapkan PDF…' : 'Selesaikan tugas'}
                            </button>
                        )}
                    </div>
                </section>

                <div className={view === 'assistant' ? 'lab-grid lab-single' : 'lab-grid lab-student-layout'}>
                    {view !== 'assistant' && <section className="lab-panel" aria-labelledby="lab-student">
                        <div className="lab-panel-heading">
                            <span className="lab-icon"><Laptop size={21} /></span>
                            <div><h2 id="lab-student">Mahasiswa</h2><p>Laporkan kendala dari meja kamu.</p></div>
                        </div>
                        <div className="lab-panel-body">
                            {student ? (
                                <div key={student.id + student.status} className="lab-student-ticket lab-enter" aria-live="polite">
                                    <div className="lab-ticket-top"><span className="lab-id">{student.id} · {student.room} · PC-{student.pc}</span><StatusBadge status={student.status} /></div>
                                    <h3>{student.subject || student.category}</h3>
                                    {student.subject && <p className="lab-caption">{student.category}</p>}
                                    <p>{student.detail}</p>
                                    {student.attachmentId && <TicketScreenshots key={student.attachmentId} attachmentId={student.attachmentId} />}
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
                                        <button className="lab-secondary" onClick={() => { setForm({ ...examples, subject: '', detail: '' }); setDismissedId(student.id); }}>Buat tiket baru <ArrowRight size={16} /></button>
                                    </>}
                                </div>
                            ) : (
                                <form className="lab-form lab-student-form" onSubmit={submit}>
                                    <div className="lab-station-card">
                                        <span className="lab-row-icon"><Monitor size={19} /></span>
                                        <div><span>Workstation</span><strong>{station.room} · PC-{station.pc}</strong></div>
                                    </div>
                                    <fieldset className="lab-category">
                                        <legend>Kategori kendala</legend>
                                        <div>
                                            {categories.map((category) => (
                                                <label key={category}>
                                                    <input type="radio" name="category" value={category} checked={form.category === category}
                                                        onChange={() => setForm({ ...form, category })} />
                                                    <span>{category}</span>
                                                </label>
                                            ))}
                                        </div>
                                    </fieldset>
                                    <label>Judul kendala
                                        <input name="subject" maxLength={80} required placeholder="Contoh: VS Code gagal dibuka"
                                            value={form.subject} onChange={(event) => setForm({ ...form, subject: event.target.value })} />
                                    </label>
                                    <label>Apa kendalanya?
                                        <textarea rows={4} maxLength={320} required value={form.detail} placeholder="Apa yang sedang kamu kerjakan dan pesan galat apa yang muncul?"
                                            onChange={(event) => setForm({ ...form, detail: event.target.value })} />
                                        <small className="lab-counter">{form.detail.length}/320</small>
                                    </label>
                                    <div className="lab-upload">
                                        <label className="lab-upload-button">
                                            <ImagePlus size={20} />
                                            <span>
                                                <strong>Tempel screenshot atau pilih file</strong>
                                                <small>Tekan <kbd>Ctrl</kbd> + <kbd>V</kbd> di halaman ini</small>
                                                <small>Opsional · PNG, JPEG, WebP · Maks. total 2 MB</small>
                                            </span>
                                            <input type="file" aria-label="Tambahkan screenshot" accept={screenshotTypes} multiple
                                                disabled={posting || checkingFiles} onChange={(event) => {
                                                    const files = Array.from(event.target.files ?? []);
                                                    event.target.value = '';
                                                    void addScreenshots(files);
                                                }} />
                                        </label>
                                        {checkingFiles && <p className="lab-caption" role="status">Memeriksa screenshot…</p>}
                                        {screenshotError && <p className="lab-auth-error" role="alert">{screenshotError}</p>}
                                        <ScreenshotList files={screenshots} onRemove={posting || checkingFiles ? undefined : (index) => {
                                            setScreenshotError('');
                                            setScreenshots((current) => current.filter((_, position) => position !== index));
                                        }} />
                                        {screenshots.length > 0 && <p className="lab-caption">{screenshots.length} screenshot · {(screenshots.reduce((size, file) => size + file.size, 0) / 1_000_000).toFixed(2)} MB dari 2 MB</p>}
                                    </div>
                                    <button className="lab-primary" type="submit" disabled={!ready || posting || checkingFiles || !form.subject.trim() || !form.detail.trim()}>
                                        {posting ? 'Mengirim…' : 'Minta bantuan'} <Send size={17} />
                                    </button>
                                </form>
                            )}
                        </div>
                    </section>}

                    {view !== 'assistant' && <aside className="lab-student-guide" aria-label="Alur bantuan">
                        <span className="lab-icon"><Headphones size={21} /></span>
                        <h2>Setelah tiket dikirim</h2>
                        <ol>
                            <li><strong>Pantau status</strong><p>Permintaanmu masuk ke antrean asisten.</p></li>
                            <li><strong>Tunggu arahan</strong><p>Asisten bisa datang ke meja atau meminta konfirmasi bantuan via Veyon.</p></li>
                            <li><strong>Cek hasil bantuan</strong><p>Catatan solusi muncul di halaman ini setelah tiket selesai.</p></li>
                        </ol>
                    </aside>}

                    {view === 'assistant' && <section className="lab-panel" id="antrean" aria-labelledby="lab-assistant">
                        <div className="lab-panel-heading">
                            <span className="lab-icon lab-icon-dark"><Headphones size={21} /></span>
                            <div><h2 id="lab-assistant">Asisten lab</h2><p>Antrean dan tindak lanjut tiket.</p></div>
                            <span className="lab-live"><Radio size={15} /> {active.length} aktif</span>
                        </div>
                        <div className="lab-panel-body lab-queue">
                            <div className="lab-report">
                                <button type="button" className="lab-secondary" disabled={!ready || exporting} onClick={() => void downloadReport()}><FileDown size={17} /> Unduh laporan PDF</button>
                                <button type="button" className="lab-secondary lab-danger-outline" disabled={!ready || exporting || !tickets.length} onClick={() => confirmAction('clear')}><Trash2 size={17} /> Hapus riwayat</button>
                            </div>
                            <div className="lab-feedback-slot" aria-live="polite">
                                {feedback && <p key={feedback.text} className={`lab-feedback lab-feedback-${feedback.kind} lab-enter`}>
                                    {feedback.kind === 'success' ? <CircleCheck size={17} /> : <CircleHelp size={17} />}
                                    {feedback.text}
                                </p>}
                            </div>
                            <div className="lab-room-filter">
                                <label htmlFor="lab-room">Ruangan</label>
                                <select id="lab-room" value={roomFilter} onChange={(event) => {
                                    const value = event.target.value;
                                    setRoomFilter(rooms.find((room) => room === value) ?? 'all');
                                    setSolution('');
                                }}>
                                    <option value="all">Semua ruangan</option>
                                    {rooms.map((room) => <option key={room} value={room}>{room}</option>)}
                                </select>
                                <span>{studentPcCount} PC mahasiswa + {masterPcCount} PC master per ruangan</span>
                            </div>
                            <div className="lab-filter" aria-label="Filter antrean">
                                <button aria-pressed={filter === 'active'} onClick={() => selectTicket(active[0]?.id ?? '', 'active')}>Aktif <span>{active.length}</span></button>
                                <button aria-pressed={filter === 'resolved'} onClick={() => selectTicket(resolved[0]?.id ?? '', 'resolved')}>Selesai <span>{resolved.length}</span></button>
                            </div>
                            {queue.length ? (
                                <ul aria-label="Daftar tiket">
                                    {queue.map((ticket) => (
                                        <li key={ticket.id}>
                                            <button className="lab-row" aria-pressed={ticket.id === selected?.id} onClick={() => selectTicket(ticket.id)}>
                                                <span className="lab-row-icon"><Monitor size={18} /></span>
                                                <span className="lab-row-text"><strong>PC-{ticket.pc}</strong><small>{ticket.room} · {ticket.category} · {ticket.id}</small></span>
                                                <StatusBadge status={ticket.status} /><ChevronRight className="lab-chevron" size={16} />
                                            </button>
                                        </li>
                                    ))}
                                </ul>
                            ) : <p className="lab-empty">Belum ada tiket di antrean ini.</p>}
                            {selected && queue.includes(selected) && (
                                <div key={selected.id + selected.status} className="lab-detail lab-enter">
                                    {selected.subject && <h3>{selected.subject}</h3>}
                                    <p>{selected.detail}</p>
                                    {selected.attachmentId && <TicketScreenshots key={selected.attachmentId} attachmentId={selected.attachmentId} />}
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
                <footer className="lab-footer lab-footer-refined">
                    <div className="lab-footer-brand"><SupportMark /><div><strong>LARK</strong><p>Laboratory Assistance & Resolution Kit</p></div></div>
                </footer>
                {view === 'assistant' && <dialog ref={dialog} className="lab-confirm" aria-labelledby="lab-confirm-title" aria-describedby="lab-confirm-detail"
                    onCancel={() => setStaffAction(undefined)} onClose={() => setStaffAction(undefined)}>
                    <span className={`lab-confirm-icon ${staffAction === 'clear' ? 'lab-confirm-danger' : ''}`}>
                        {staffAction === 'clear' ? <Trash2 size={24} /> : <CircleCheck size={24} />}
                    </span>
                    <h2 id="lab-confirm-title">{staffAction === 'clear' ? 'Hapus seluruh riwayat?' : 'Yakin ingin menyelesaikan tugas?'}</h2>
                    <p id="lab-confirm-detail">{staffAction === 'clear'
                        ? `${tickets.length} tiket aktif dan selesai akan dihapus dari browser ini. Tindakan ini tidak bisa dibatalkan.`
                        : 'Rekap lengkap semua ruangan akan diunduh dengan nama asisten yang sedang bertugas.'}</p>
                    <div className="lab-confirm-actions">
                        <button type="button" className="lab-secondary" autoFocus onClick={() => setStaffAction(undefined)}>Tidak, kembali</button>
                        <button type="button" className={staffAction === 'clear' ? 'lab-primary lab-danger' : 'lab-primary'} onClick={applyStaffAction}>
                            {staffAction === 'clear' ? 'Ya, hapus' : 'Ya, selesaikan'}
                        </button>
                    </div>
                </dialog>}
            </div>
        </main>
    );
}
