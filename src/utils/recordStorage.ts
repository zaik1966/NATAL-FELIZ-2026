import { TermoRecord } from '../types/termo';

const DB_NAME = 'nf26_vidapontocom_db';
const DB_VERSION = 1;
const STORE_NAME = 'records';
const LEGACY_STORAGE_KEY = 'nf26_signed_records';

function openRecordsDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB indisponível'));
      return;
    }
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: 'payload.protocolo' });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error || new Error('Erro ao abrir IndexedDB'));
  });
}

function loadLegacyLocalStorage(): TermoRecord[] {
  try {
    const raw = localStorage.getItem(LEGACY_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export async function loadRecordsAsync(): Promise<TermoRecord[]> {
  const legacy = loadLegacyLocalStorage();

  try {
    const db = await openRecordsDb();
    const existing = await new Promise<TermoRecord[]>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const req = store.getAll();
      req.onsuccess = () => resolve((req.result as TermoRecord[]) || []);
      req.onerror = () => reject(req.error);
    });

    // Migrate legacy localStorage entries into IndexedDB once
    if (legacy.length > 0) {
      const mergedMap = new Map<string, TermoRecord>();
      for (const item of existing) {
        mergedMap.set(item.payload.protocolo, item);
      }
      for (const item of legacy) {
        if (!mergedMap.has(item.payload.protocolo)) {
          mergedMap.set(item.payload.protocolo, item);
        }
      }
      const merged = Array.from(mergedMap.values()).sort((a, b) =>
        b.createdAtIso.localeCompare(a.createdAtIso)
      );
      await saveAllRecordsAsync(merged);
      try {
        localStorage.removeItem(LEGACY_STORAGE_KEY);
      } catch {
        // Ignore cleanup errors
      }
      db.close();
      return merged;
    }

    db.close();
    return existing.sort((a, b) => b.createdAtIso.localeCompare(a.createdAtIso));
  } catch {
    return legacy;
  }
}

export async function saveAllRecordsAsync(records: TermoRecord[]): Promise<void> {
  try {
    const db = await openRecordsDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      store.clear();
      for (const rec of records) {
        store.put(rec);
      }
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
  } catch {
    // Fallback to localStorage if IndexedDB is unavailable
    try {
      localStorage.setItem(LEGACY_STORAGE_KEY, JSON.stringify(records));
    } catch {
      // Ignore quota errors
    }
  }
}
