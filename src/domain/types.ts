export const INITIAL_CATALOG_LIMIT = 20;
export const MAX_DEMO_POKEMON_ID = 20;

export const POKEMON_TYPES = [
  'normal', 'fire', 'water', 'electric', 'grass', 'ice', 'fighting', 'poison',
  'ground', 'flying', 'psychic', 'bug', 'rock', 'ghost', 'dragon', 'dark',
  'steel', 'fairy',
] as const;

export type PokemonType = (typeof POKEMON_TYPES)[number];
export type PokemonSummary = { id: number; name: string };
export type PokemonCardData = PokemonSummary & {
  types: PokemonType[];
  artwork: string | null;
};
export type PokemonStat = { name: string; value: number };
export type PokemonDetails = PokemonCardData & {
  height: number;
  weight: number;
  abilities: string[];
  stats: PokemonStat[];
  moves: string[];
  speciesUrl: string | null;
};
export type EvolutionEntry = { id: number; name: string; stage: number; trigger: string };

export const AVATARS = [
  { id: 'trainer', label: 'Trainer', emoji: '🧢' },
  { id: 'star', label: 'Star', emoji: '✦' },
  { id: 'leaf', label: 'Leaf', emoji: '🍃' },
  { id: 'wave', label: 'Wave', emoji: '🌊' },
  { id: 'flame', label: 'Flame', emoji: '🔥' },
  { id: 'moon', label: 'Moon', emoji: '🌙' },
] as const;
export type AvatarId = (typeof AVATARS)[number]['id'];

export const CARD_THEMES = ['sunset', 'meadow', 'ocean', 'midnight'] as const;
export type CardTheme = (typeof CARD_THEMES)[number];
export const TRAINER_TITLES = ['Pokemon Trainer', 'Trailblazer', 'Gym Challenger', 'Pokemon Collector'] as const;
export type TrainerTitle = (typeof TRAINER_TITLES)[number];

export type TrainerProfile = {
  nickname: string;
  avatarId: AvatarId;
  teamIds: number[];
  theme: CardTheme;
  title: TrainerTitle;
};
export type UserCollection = {
  favoriteIds: number[];
  trainer: TrainerProfile;
};

export const DEFAULT_TRAINER: TrainerProfile = {
  nickname: '',
  avatarId: 'trainer',
  teamIds: [],
  theme: 'sunset',
  title: 'Pokemon Trainer',
};
export const DEFAULT_COLLECTION: UserCollection = { favoriteIds: [], trainer: DEFAULT_TRAINER };
