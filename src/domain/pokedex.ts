import type { PokemonCardData, PokemonSummary, PokemonType } from './types';

export function filterPokemon(
  pokemon: PokemonSummary[],
  query: string,
  type: PokemonType | '',
  typeIds: ReadonlySet<number> = new Set(),
): PokemonSummary[] {
  const normalizedQuery = query.trim().toLocaleLowerCase();
  const numericQuery = normalizedQuery.replace(/^#/, '');
  return pokemon.filter((entry) => {
    const matchesQuery = !normalizedQuery
      || entry.name.includes(normalizedQuery)
      || (/^\d+$/.test(numericQuery) && entry.id === Number(numericQuery));
    const matchesType = !type || typeIds.has(entry.id);
    return matchesQuery && matchesType;
  });
}

export function sortPokemonById(pokemon: PokemonSummary[]): PokemonSummary[] {
  return [...pokemon].sort((a, b) => a.id - b.id);
}

export function cardMapById(cards: PokemonCardData[]): Map<number, PokemonCardData> {
  return new Map(cards.map((card) => [card.id, card]));
}
