import { notFound } from 'next/navigation';
import LabAssist from '../../../LabAssist';
import { studentStations } from '../../../stations';

export const dynamicParams = false;

export function generateStaticParams() {
    return studentStations;
}

export default async function StationPage({ params }: {
    params: Promise<{ room: string; pc: string }>;
}) {
    const { room, pc } = await params;
    const station = studentStations.find((item) => item.room === room && item.pc === pc);
    if (!station) notFound();
    return <LabAssist view="student" station={station} />;
}
