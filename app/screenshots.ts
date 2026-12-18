export const screenshotLimit = 2_000_000;
export const screenshotTypes = 'image/png,image/jpeg,image/webp';
const store = 'tickets';

function openDatabase() {
    return new Promise<IDBDatabase>((resolve, reject) => {
        const request = indexedDB.open('lark-screenshots', 1);
        request.onupgradeneeded = () => request.result.createObjectStore(store);
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
    });
}

async function transaction<T>(
    mode: IDBTransactionMode,
    run: (screenshots: IDBObjectStore) => IDBRequest<T> | void,
) {
    const database = await openDatabase();
    try {
        return await new Promise<T | undefined>((resolve, reject) => {
            const tx = database.transaction(store, mode);
            const request = run(tx.objectStore(store));
            tx.oncomplete = () => resolve(request?.result);
            tx.onabort = () => reject(tx.error);
            tx.onerror = () => reject(tx.error);
        });
    } finally {
        database.close();
    }
}

export async function validateScreenshots(files: File[]) {
    if (files.reduce((total, file) => total + file.size, 0) > screenshotLimit) {
        return 'Total screenshot melebihi 2 MB. Hapus atau kecilkan salah satu file.';
    }
    for (const file of files) {
        if (!screenshotTypes.split(',').includes(file.type)) {
            return 'Gunakan screenshot berformat PNG, JPEG, atau WebP.';
        }
        try {
            const image = await createImageBitmap(file);
            image.close();
        } catch {
            return 'Ada file gambar yang tidak bisa dibuka. Pilih screenshot lain.';
        }
    }
}

export async function putScreenshots(id: string, files: File[]) {
    await transaction('readwrite', (screenshots) => screenshots.put(files, id));
}

export async function getScreenshots(id: string): Promise<File[]> {
    return await transaction<File[]>('readonly', (screenshots) => screenshots.get(id)) ?? [];
}

export async function deleteScreenshots(ids: string[]) {
    if (!ids.length) return;
    await transaction('readwrite', (screenshots) => {
        for (const id of ids) screenshots.delete(id);
    });
}
