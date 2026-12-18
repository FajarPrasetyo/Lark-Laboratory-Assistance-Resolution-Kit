'use client';

import { ExternalLink, ImageIcon, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { getScreenshots } from './screenshots';

type Preview = { name: string; url: string; size: number };

export default function ScreenshotList({ files, onRemove }: {
    files: File[];
    onRemove?: (index: number) => void;
}) {
    const [previews, setPreviews] = useState<Preview[]>([]);
    useEffect(() => {
        const urls = files.map((file) => ({ name: file.name, url: URL.createObjectURL(file), size: file.size }));
        setPreviews(urls);
        return () => { for (const item of urls) URL.revokeObjectURL(item.url); };
    }, [files]);

    if (!previews.length) return null;
    return (
        <ul className="lab-shot-grid" aria-label="Daftar screenshot">
            {previews.map((item, index) => (
                <li key={item.url} className="lab-shot">
                    <a href={item.url} target="_blank" rel="noopener noreferrer" aria-label={`Buka ${item.name}`}>
                        {/* Object URLs refer to files selected on this device. */}
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={item.url} alt={item.name} />
                        <span className="lab-shot-caption"><span>{item.name}</span><ExternalLink size={14} /></span>
                    </a>
                    {onRemove && <button type="button" className="lab-shot-remove" aria-label={`Hapus ${item.name}`} onClick={() => onRemove(index)}><X size={16} /></button>}
                </li>
            ))}
        </ul>
    );
}

export function TicketScreenshots({ attachmentId }: { attachmentId: string }) {
    const [files, setFiles] = useState<File[]>();
    const [error, setError] = useState(false);

    useEffect(() => {
        let active = true;
        getScreenshots(attachmentId).then((images) => {
            if (active) setFiles(images);
        }, () => { if (active) setError(true); });
        return () => { active = false; };
    }, [attachmentId]);

    return (
        <section className="lab-ticket-shots" aria-label="Screenshot tiket">
            <h4><ImageIcon size={16} /> Screenshot kendala</h4>
            {files?.length ? <ScreenshotList files={files} /> :
                <p className="lab-caption">{error || files ? 'Screenshot tidak tersedia di browser ini.' : 'Memuat screenshot…'}</p>}
        </section>
    );
}
