import { describe, expect, it } from 'vitest';
import { filterPokemon, sortPokemonById } from './pokedex';
import type { PokemonSummary } from './types';

const pokemon: PokemonSummary[] = [
  { id: 7, name: 'squirtle' },
  { id: 25, name: 'pikachu' },
  { id: 1, name: 'bulbasaur' },
];

describe('Pokedex search and filtering', () => {
  it('matches Pokemon names and Pokedex numbers', () => {
    expect(filterPokemon(pokemon, 'Pika', '', new Set()).map((entry) => entry.name)).toEqual(['pikachu']);
    expect(filterPokemon(pokemon, '#007', '', new Set()).map((entry) => entry.name)).toEqual(['squirtle']);
  });

  it('applies type membership locally and sorts by Pokedex number', () => {
    expect(filterPokemon(pokemon, '', 'electric', new Set([25])).map((entry) => entry.name)).toEqual(['pikachu']);
    expect(sortPokemonById(pokemon).map((entry) => entry.id)).toEqual([1, 7, 25]);
  });
});
