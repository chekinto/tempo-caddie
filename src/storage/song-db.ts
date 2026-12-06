import { SongRecord } from '../types/tempo';
import { validateSongRecord } from './song-validation';

const DB_NAME = 'cadence_links_db';
const DB_VERSION = 1;
const STORE_SONGS = 'songs';
const STORE_BLOBS = 'audio_blobs';

let cachedDbPromise: Promise<IDBDatabase> | null = null;

function createStoresOnUpgrade(database: IDBDatabase): void {
  if (!database.objectStoreNames.contains(STORE_SONGS)) {
    database.createObjectStore(STORE_SONGS, { keyPath: 'id' });
  }
  if (!database.objectStoreNames.contains(STORE_BLOBS)) {
    database.createObjectStore(STORE_BLOBS, { keyPath: 'id' });
  }
}

function promisifyRequest<Result>(request: IDBRequest<Result>, errorMessage: string): Promise<Result> {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error(errorMessage));
  });
}

function promisifyTransaction(transaction: IDBTransaction, errorMessage: string): Promise<void> {
  return new Promise((resolve, reject) => {
    transaction.oncomplete = () => resolve();
    transaction.onerror = () => reject(transaction.error ?? new Error(errorMessage));
    transaction.onabort = () => reject(transaction.error ?? new Error(errorMessage));
  });
}

function openDatabase(): Promise<IDBDatabase> {
  if (cachedDbPromise) {
    return cachedDbPromise;
  }
  const openPromise = new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => createStoresOnUpgrade(request.result);
    request.onsuccess = () => {
      const database = request.result;
      database.onclose = () => {
        cachedDbPromise = null;
      };
      database.onversionchange = () => {
        database.close();
        cachedDbPromise = null;
      };
      resolve(database);
    };
    request.onerror = () => {
      cachedDbPromise = null;
      reject(request.error ?? new Error('Failed to open IndexedDB'));
    };
  });
  cachedDbPromise = openPromise;
  return openPromise;
}

export async function resetDatabaseConnection(): Promise<void> {
  if (!cachedDbPromise) {
    return;
  }
  const database = await cachedDbPromise.catch(() => null);
  database?.close();
  cachedDbPromise = null;
}

export async function loadAllSongs(): Promise<readonly SongRecord[]> {
  const database = await openDatabase();
  const transaction = database.transaction(STORE_SONGS, 'readonly');
  const rawRecords = await promisifyRequest<unknown[]>(
    transaction.objectStore(STORE_SONGS).getAll(),
    'Failed to load songs'
  );
  const validRecords = (rawRecords ?? [])
    .map(validateSongRecord)
    .filter((record): record is SongRecord => record !== null);
  return [...validRecords].sort((firstSong, secondSong) => secondSong.addedAt - firstSong.addedAt);
}

export async function saveSongWithAudio(
  song: SongRecord,
  audioBufferData: ArrayBuffer
): Promise<void> {
  const validatedSong = validateSongRecord(song);
  if (!validatedSong) {
    throw new Error('Cannot save invalid song record');
  }
  const database = await openDatabase();
  const transaction = database.transaction([STORE_SONGS, STORE_BLOBS], 'readwrite');
  transaction.objectStore(STORE_SONGS).put(validatedSong);
  transaction.objectStore(STORE_BLOBS).put({ id: validatedSong.id, data: audioBufferData });
  await promisifyTransaction(transaction, 'Failed to save song');
}

export async function updateSongRecord(song: SongRecord): Promise<void> {
  const validatedSong = validateSongRecord(song);
  if (!validatedSong) {
    throw new Error('Cannot update invalid song record');
  }
  const database = await openDatabase();
  const transaction = database.transaction(STORE_SONGS, 'readwrite');
  transaction.objectStore(STORE_SONGS).put(validatedSong);
  await promisifyTransaction(transaction, 'Failed to update song');
}

function isArrayBuffer(value: unknown): value is ArrayBuffer {
  return (
    value instanceof ArrayBuffer ||
    Object.prototype.toString.call(value) === '[object ArrayBuffer]'
  );
}

export async function loadSongAudioData(songId: string): Promise<ArrayBuffer | null> {
  const database = await openDatabase();
  const transaction = database.transaction(STORE_BLOBS, 'readonly');
  const record = await promisifyRequest<{ id: string; data: unknown } | undefined>(
    transaction.objectStore(STORE_BLOBS).get(songId),
    'Failed to load audio data'
  );
  return record && isArrayBuffer(record.data) ? record.data : null;
}

export async function deleteSongById(songId: string): Promise<void> {
  const database = await openDatabase();
  const transaction = database.transaction([STORE_SONGS, STORE_BLOBS], 'readwrite');
  transaction.objectStore(STORE_SONGS).delete(songId);
  transaction.objectStore(STORE_BLOBS).delete(songId);
  await promisifyTransaction(transaction, 'Failed to delete song');
}
