import { jsPDF } from 'jspdf';
import { autoTable } from 'jspdf-autotable';
import type { Ticket } from './LabAssist';
import { rooms } from './stations';

export function createReport(tickets: Ticket[], labels: Record<Ticket['status'], string>, assistantName: string) {
    const pdf = new jsPDF();
    const generatedAt = new Date();
    const dateLabel = new Intl.DateTimeFormat('id-ID', {
        dateStyle: 'long', timeStyle: 'short', timeZone: 'Asia/Jakarta',
    }).format(generatedAt);
    const dateKey = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Jakarta' }).format(generatedAt);
    const resolved = tickets.filter((ticket) => ticket.status === 'resolved').length;
    const margin = { top: 18, right: 14, bottom: 20, left: 14 };
    const headStyles = { fillColor: '#2345cb', textColor: '#ffffff' };

    pdf.setFillColor('#14264e');
    pdf.rect(0, 0, 210, 51, 'F');
    pdf.setTextColor('#ffffff').setFont('helvetica', 'bold').setFontSize(12);
    pdf.text('LARK  /  OPERASIONAL LABORATORIUM', 14, 15);
    pdf.setFontSize(21).text('Rekap Kendala Workstation', 14, 28);
    pdf.setFont('helvetica', 'normal').setFontSize(10);
    pdf.text(`Data simulasi  |  Dibuat ${dateLabel} WIB`, 14, 39);
    pdf.setTextColor('#14264e').setFont('helvetica', 'bold').setFontSize(12);
    pdf.text('Ringkasan untuk manajemen lab', 14, 62);

    const stats = new Map<string, number>();
    for (const ticket of tickets) stats.set(ticket.category, (stats.get(ticket.category) ?? 0) + 1);
    const categoryLines = pdf.splitTextToSize(
        `Kategori: ${Array.from(stats, ([category, count]) => `${category} (${count})`).join(', ') || '-'}`, 180,
    );
    pdf.setFont('helvetica', 'normal').setFontSize(10);
    pdf.text(`Total: ${tickets.length}    Aktif: ${tickets.length - resolved}    Selesai: ${resolved}`, 14, 70);
    pdf.text(categoryLines, 14, 77);
    const detailsTop = 77 + categoryLines.length * 5;
    pdf.text(`Asisten bertugas: ${assistantName}`, 14, detailsTop);
    const roomSummary = rooms.map((room) => {
        const count = tickets.filter((ticket) => ticket.room === room).length;
        return `${room} (${count} tiket)`;
    }).join('   |   ');
    pdf.text(`Ruangan: ${roomSummary}`, 14, detailsTop + 5);

    autoTable(pdf, {
        startY: detailsTop + 11,
        margin,
        headStyles,
        styles: { fontSize: 9, cellPadding: 2.5, overflow: 'linebreak' },
        columnStyles: { 0: { cellWidth: 24 }, 1: { cellWidth: 25 }, 2: { cellWidth: 46 }, 3: { cellWidth: 39 }, 4: { cellWidth: 48 } },
        head: [['Tiket / Ruang / PC', 'Kategori', 'Kendala', 'Status / Metode', 'Tindakan / Solusi']],
        body: tickets.map((ticket) => [
            `${ticket.id}\n${ticket.room}\nPC-${ticket.pc}`,
            ticket.category,
            [ticket.subject, ticket.detail].filter(Boolean).join('\n'),
            [labels[ticket.status], ticket.method].filter(Boolean).join('\n'),
            ticket.solution || 'Belum ada catatan tindakan.',
        ]),
        rowPageBreak: 'avoid',
    });

    const tableEnd = (pdf as jsPDF & { lastAutoTable: { finalY: number } }).lastAutoTable.finalY;
    let y = tableEnd + 14;
    if (y > 240) {
        pdf.addPage();
        y = 22;
    }
    pdf.setFont('helvetica', 'bold').setFontSize(11).setTextColor('#14264e');
    pdf.text('Tindak lanjut & peninjauan', 14, y);
    pdf.setFont('helvetica', 'normal').setFontSize(9);
    pdf.text('Evaluasi tiket aktif dan tindak lanjuti kendala yang belum selesai.', 14, y + 7);
    pdf.text('Disusun oleh asisten lab', 14, y + 17);
    pdf.text(assistantName, 14, y + 23);
    pdf.text('Ditinjau oleh manajemen lab', 115, y + 17);
    pdf.setDrawColor('#aab8cf').line(14, y + 32, 81, y + 32).line(115, y + 32, 182, y + 32);

    const pages = pdf.getNumberOfPages();
    for (let page = 1; page <= pages; page++) {
        pdf.setPage(page).setTextColor('#506079').setFontSize(8);
        pdf.text('LARK  |  Laporan tiket simulasi', 14, 286);
        pdf.text(`${page} / ${pages}`, 196, 286, { align: 'right' });
    }

    pdf.save(`LARK-Rekap-Workstation-${dateKey}.pdf`);
}
