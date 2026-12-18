export const studentPcCount = 40;
export const masterPcCount = 2;
export const rooms = ['J6-0601', 'J6-0606'] as const;
export type Room = (typeof rooms)[number];
export type Station = { room: Room; pc: string };

export const demoStation: Station = { room: 'J6-0601', pc: '05' };

export const studentStations: Station[] = rooms.flatMap((room) =>
    Array.from({ length: studentPcCount }, (_, index) => ({
        room,
        pc: String(index + 1).padStart(2, '0'),
    })),
);
