import { beforeEach, describe, expect, it } from 'vitest';
import { DEFAULT_COLLECTION } from '../domain/types';
import { createTrainerStore } from './trainerStore';

describe('browser trainer store', () => {
  beforeEach(() => localStorage.clear());

  it('persists only the allow-listed profile fields and favourites', () => {
    const store = createTrainerStore();
    const value = { favoriteIds: [1, 4], trainer: { ...DEFAULT_COLLECTION.trainer, nickname: 'Starpath', teamIds: [1, 4], theme: 'meadow' as const } };
    expect(store.save(value)).toBe(true);
    expect(store.load()).toEqual(value);
    expect(localStorage.length).toBe(1);
    expect(localStorage.key(0)).toBe('pokedatedex.collection.v1');
  });

  it('recovers from corrupted or oversized storage data without throwing', () => {
    localStorage.setItem('pokedatedex.collection.v1', '{broken');
    expect(createTrainerStore().load()).toEqual(DEFAULT_COLLECTION);
    localStorage.setItem('pokedatedex.collection.v1', 'x'.repeat(32_001));
    expect(createTrainerStore().load()).toEqual(DEFAULT_COLLECTION);
  });

  it('clears only application-owned local data', () => {
    localStorage.setItem('unrelated', 'keep');
    const store = createTrainerStore();
    store.save(DEFAULT_COLLECTION);
    expect(store.clear()).toBe(true);
    expect(localStorage.getItem('unrelated')).toBe('keep');
    expect(localStorage.getItem('pokedatedex.collection.v1')).toBeNull();
  });
});
