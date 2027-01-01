import { DEFAULT_COLLECTION, type UserCollection } from '../domain/types';
import { normalizeCollection } from '../domain/trainer';

const STORAGE_KEY = 'pokedatedex.collection.v1';
export interface TrainerStore {
  load(): UserCollection;
  save(value: UserCollection): boolean;
  clear(): boolean;
}

export function createTrainerStore(storage?: Storage): TrainerStore {
  function getStorage(): Storage | null {
    try {
      return storage ?? (typeof window === 'undefined' ? null : window.localStorage);
    } catch {
      return null;
    }
  }
  return {
    load() {
      const target = getStorage();
      if (!target) return DEFAULT_COLLECTION;
      try {
        const raw = target.getItem(STORAGE_KEY);
        if (!raw || raw.length > 32_000) return DEFAULT_COLLECTION;
        return normalizeCollection(JSON.parse(raw) as unknown);
      } catch {
        return DEFAULT_COLLECTION;
      }
    },
    save(value) {
      const target = getStorage();
      if (!target) return false;
      try {
        const safeValue = normalizeCollection({ version: 1, data: value });
        target.setItem(STORAGE_KEY, JSON.stringify({ version: 1, data: safeValue }));
        return true;
      } catch {
        return false;
      }
    },
    clear() {
      const target = getStorage();
      if (!target) return false;
      try {
        target.removeItem(STORAGE_KEY);
        return true;
      } catch {
        return false;
      }
    },
  };
}
