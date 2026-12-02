// Save repository. All game persistence goes through here.
// Storage: IndexedDB on the player's device (via idb-keyval). Keys:
//   'profile'         current profile
//   'profile:backup'  last profile that loaded cleanly (recovery slot)
//   'piece:<id>'      one finished or in-progress piece (scene graph JSON)

import { createStore, get, set, del, keys } from 'idb-keyval';
import { defaultProfile, migrate, NewerSaveError, SAVE_VERSION, type Profile } from './schema';
import { isPiece, type Piece } from '../game/types';

export interface KV {
  get<T>(key: string): Promise<T | undefined>;
  set(key: string, value: unknown): Promise<void>;
  del(key: string): Promise<void>;
  keys(): Promise<string[]>;
}

export function idbKV(dbName = 'naqash', storeName = 'save'): KV {
  const store = createStore(dbName, storeName);
  return {
    get: (k) => get(k, store),
    set: (k, v) => set(k, v, store),
    del: (k) => del(k, store),
    keys: async () => (await keys(store)).map(String),
  };
}

export function memoryKV(): KV {
  const m = new Map<string, unknown>();
  return {
    get: async <T>(k: string) => structuredClone(m.get(k)) as T | undefined,
    set: async (k, v) => void m.set(k, structuredClone(v)),
    del: async (k) => void m.delete(k),
    keys: async () => [...m.keys()],
  };
}

export type LoadSource = 'saved' | 'backup' | 'new';

export interface LoadResult {
  profile: Profile;
  source: LoadSource;
  error?: string; // set when the main save was unreadable
}

export const LEDGER_FORMAT = 'naqash-ledger';

export interface Ledger {
  format: typeof LEDGER_FORMAT;
  version: number;
  exportedAt: number;
  profile: Profile;
  pieces: Piece[];
}

const PROFILE = 'profile';
const BACKUP = 'profile:backup';
const PIECE = 'piece:';

export class SaveRepo {
  constructor(private kv: KV) {}

  async loadProfile(): Promise<LoadResult> {
    const raw = await this.kv.get(PROFILE);
    if (raw === undefined) return { profile: defaultProfile(), source: 'new' };
    try {
      const profile = migrate(raw);
      await this.kv.set(BACKUP, profile); // known good, keep as recovery slot
      return { profile, source: 'saved' };
    } catch (e) {
      if (e instanceof NewerSaveError) throw e; // never overwrite a save from a newer build
      const error = (e as Error).message;
      const backup = await this.kv.get(BACKUP);
      if (backup !== undefined) {
        try {
          return { profile: migrate(backup), source: 'backup', error };
        } catch {
          /* fall through */
        }
      }
      return { profile: defaultProfile(), source: 'new', error };
    }
  }

  async saveProfile(p: Profile): Promise<void> {
    await this.kv.set(PROFILE, { ...p, version: SAVE_VERSION, updatedAt: Date.now() });
  }

  async savePiece(piece: Piece): Promise<void> {
    if (!isPiece(piece)) throw new Error('refusing to save invalid piece');
    await this.kv.set(PIECE + piece.id, { ...piece, updatedAt: Date.now() });
  }

  async loadPiece(id: string): Promise<Piece | undefined> {
    const raw = await this.kv.get(PIECE + id);
    return isPiece(raw) ? raw : undefined;
  }

  async listPieces(): Promise<Piece[]> {
    const ks = (await this.kv.keys()).filter((k) => k.startsWith(PIECE));
    const all = await Promise.all(ks.map((k) => this.kv.get(k)));
    return all.filter(isPiece).sort((a, b) => a.createdAt - b.createdAt);
  }

  async deletePiece(id: string): Promise<void> {
    await this.kv.del(PIECE + id);
  }

  async exportLedger(profile: Profile): Promise<Ledger> {
    return {
      format: LEDGER_FORMAT,
      version: SAVE_VERSION,
      exportedAt: Date.now(),
      profile,
      pieces: await this.listPieces(),
    };
  }

  // Replaces everything on this device with the ledger contents.
  async importLedger(raw: unknown): Promise<Profile> {
    if (!raw || typeof raw !== 'object') throw new Error('Not a Naqash backup file');
    const l = raw as Partial<Ledger>;
    if (l.format !== LEDGER_FORMAT) throw new Error('Not a Naqash backup file');
    const profile = migrate(l.profile);
    const pieces = Array.isArray(l.pieces) ? l.pieces.filter(isPiece) : [];
    for (const k of (await this.kv.keys()).filter((k) => k.startsWith(PIECE))) await this.kv.del(k);
    for (const p of pieces) await this.kv.set(PIECE + p.id, p);
    await this.kv.set(PROFILE, profile);
    await this.kv.set(BACKUP, profile);
    return profile;
  }
}

// Ask the browser not to evict our data under storage pressure.
// Safari also clears site data after 7 days without a visit unless the game is added to the Home Screen.
export async function requestPersistence(): Promise<boolean> {
  try {
    if (!navigator.storage?.persist) return false;
    if (await navigator.storage.persisted()) return true;
    return await navigator.storage.persist();
  } catch {
    return false;
  }
}
