import {
  AVATARS,
  CARD_THEMES,
  DEFAULT_COLLECTION,
  MAX_DEMO_POKEMON_ID,
  TRAINER_TITLES,
  type AvatarId,
  type CardTheme,
  type TrainerProfile,
  type TrainerTitle,
  type UserCollection,
} from './types';

const NICKNAME_PATTERN = /^[\p{L}\p{N} _.'-]{0,20}$/u;

export function validateNickname(value: string): string | null {
  const nickname = value.trim();
  const digitCount = (nickname.match(/\d/g) ?? []).length;
  if (/@|https?:/i.test(nickname) || digitCount >= 7) {
    return 'Choose an in-game nickname without contact details.';
  }
  if (nickname.length > 20 || !NICKNAME_PATTERN.test(nickname)) {
    return 'Use up to 20 letters, numbers, spaces, apostrophes, periods, or hyphens.';
  }
  return null;
}

export function toggleTeamMember(teamIds: number[], id: number): { teamIds: number[]; added: boolean; limitReached: boolean } {
  if (!Number.isSafeInteger(id) || id < 1 || id > MAX_DEMO_POKEMON_ID) {
    return { teamIds, added: false, limitReached: false };
  }
  if (teamIds.includes(id)) return { teamIds: teamIds.filter((teamId) => teamId !== id), added: false, limitReached: false };
  if (teamIds.length >= 6) return { teamIds, added: false, limitReached: true };
  return { teamIds: [...teamIds, id], added: true, limitReached: false };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}
function isPokemonId(value: unknown): value is number {
  return Number.isSafeInteger(value) && typeof value === 'number' && value > 0 && value <= MAX_DEMO_POKEMON_ID;
}
function uniqueIds(value: unknown, max: number): number[] {
  if (!Array.isArray(value)) return [];
  return [...new Set(value.filter(isPokemonId))].slice(0, max);
}
function isAvatarId(value: unknown): value is AvatarId {
  return AVATARS.some((avatar) => avatar.id === value);
}
function isCardTheme(value: unknown): value is CardTheme {
  return CARD_THEMES.some((theme) => theme === value);
}
function isTrainerTitle(value: unknown): value is TrainerTitle {
  return TRAINER_TITLES.some((title) => title === value);
}

export function normalizeCollection(value: unknown): UserCollection {
  if (!isRecord(value) || value.version !== 1 || !isRecord(value.data)) return DEFAULT_COLLECTION;
  const data = value.data;
  const rawTrainer = isRecord(data.trainer) ? data.trainer : {};
  const nickname = typeof rawTrainer.nickname === 'string' && !validateNickname(rawTrainer.nickname)
    ? rawTrainer.nickname.trim()
    : '';
  const trainer: TrainerProfile = {
    nickname,
    avatarId: isAvatarId(rawTrainer.avatarId) ? rawTrainer.avatarId : DEFAULT_COLLECTION.trainer.avatarId,
    teamIds: uniqueIds(rawTrainer.teamIds, 6),
    theme: isCardTheme(rawTrainer.theme) ? rawTrainer.theme : DEFAULT_COLLECTION.trainer.theme,
    title: isTrainerTitle(rawTrainer.title) ? rawTrainer.title : DEFAULT_COLLECTION.trainer.title,
  };
  return { favoriteIds: uniqueIds(data.favoriteIds, MAX_DEMO_POKEMON_ID), trainer };
}
