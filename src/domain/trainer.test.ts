import { describe, expect, it } from 'vitest';
import { normalizeCollection, toggleTeamMember, validateNickname } from './trainer';
import { DEFAULT_COLLECTION } from './types';

describe('Trainer Studio privacy and selection rules', () => {
  it('accepts an in-game nickname and rejects contact-like values', () => {
    expect(validateNickname('Starpath')).toBeNull();
    expect(validateNickname(['trainer', 'example.com'].join('@'))).toMatch(/contact details/);
    expect(validateNickname(['555', '123', '4567'].join(' '))).toMatch(/contact details/);
    expect(validateNickname('a'.repeat(21))).toMatch(/20 letters/);
  });

  it('caps the team at six and toggles selected members off', () => {
    let team: number[] = [];
    for (let id = 1; id <= 6; id += 1) team = toggleTeamMember(team, id).teamIds;
    expect(toggleTeamMember(team, 7)).toMatchObject({ limitReached: true, teamIds: [1, 2, 3, 4, 5, 6] });
    expect(toggleTeamMember(team, 3).teamIds).toEqual([1, 2, 4, 5, 6]);
  });

  it('discards malformed or out-of-demo-range persisted fields', () => {
    const result = normalizeCollection({ version: 1, data: {
      favoriteIds: [1, 2, 99, '3'],
      trainer: { nickname: 'A safe alias', avatarId: 'unknown', teamIds: [2, 3, 99], theme: 'bad', title: 'bad' },
    } });
    expect(result.favoriteIds).toEqual([1, 2]);
    expect(result.trainer.teamIds).toEqual([2, 3]);
    expect(result.trainer.nickname).toBe('A safe alias');
    expect(result.trainer.avatarId).toBe(DEFAULT_COLLECTION.trainer.avatarId);
  });
});
