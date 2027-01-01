import { afterEach, describe, expect, it, vi } from 'vitest';
import { clearPokeApiMemoryCache, fetchPokemonIndex, parseEvolutionChain, parsePokemonDetails, parsePokemonIndex, safeArtworkUrl } from './pokeApi';

const pokemonFixture = {
  id: 25,
  name: 'pikachu',
  height: 4,
  weight: 60,
  types: [{ slot: 1, type: { name: 'electric', url: 'https://pokeapi.co/api/v2/type/13/' } }],
  abilities: [{ ability: { name: 'static' } }],
  stats: [{ base_stat: 35, stat: { name: 'hp' } }],
  moves: [{ move: { name: 'thunder-shock' } }],
  species: { url: 'https://pokeapi.co/api/v2/pokemon-species/25/' },
  sprites: { other: { 'official-artwork': { front_default: 'https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/official-artwork/25.png' } } },
};

describe('PokeAPI response validation and transformation', () => {
  afterEach(() => { clearPokeApiMemoryCache(); vi.unstubAllGlobals(); });

  it('requests only the first twenty entries without sending browser credentials and reuses its memory cache', async () => {
    const fetchMock = vi.fn().mockResolvedValue({ ok: true, json: async () => ({ results: [{ name: 'bulbasaur', url: 'https://pokeapi.co/api/v2/pokemon/1/' }] }) });
    vi.stubGlobal('fetch', fetchMock);
    await fetchPokemonIndex();
    await fetchPokemonIndex();
    expect(fetchMock).toHaveBeenCalledOnce();
    expect(fetchMock.mock.calls[0][0]).toBe('https://pokeapi.co/api/v2/pokemon?limit=20');
    expect(fetchMock.mock.calls[0][1]).toMatchObject({ credentials: 'omit', mode: 'cors', referrerPolicy: 'no-referrer' });
    expect(fetchMock.mock.calls[0][1]).not.toHaveProperty('Authorization');
  });
  it('transforms only valid Pokemon index entries and sorts by dex number', () => {
    const result = parsePokemonIndex({ results: [
      { name: 'bulbasaur', url: 'https://pokeapi.co/api/v2/pokemon/1/' },
      { name: '<img>', url: 'https://pokeapi.co/api/v2/pokemon/2/' },
      { name: 'ivysaur', url: 'https://pokeapi.co/api/v2/pokemon/2/' },
      { name: 'remote', url: 'https://attacker.invalid/api/v2/pokemon/3/' },
      { name: 'userinfo', url: 'https://a%3Ab@pokeapi.co/api/v2/pokemon/3/' },
    ] });
    expect(result).toEqual([{ id: 1, name: 'bulbasaur' }, { id: 2, name: 'ivysaur' }]);
    expect(() => parsePokemonIndex({ results: 'unexpected' })).toThrow(/unexpected .* list/);
  });

  it('maps API details into a small safe view model', () => {
    expect(parsePokemonDetails(pokemonFixture)).toMatchObject({
      id: 25,
      name: 'pikachu',
      types: ['electric'],
      artwork: pokemonFixture.sprites.other['official-artwork'].front_default,
      height: 4,
      weight: 60,
      abilities: ['static'],
      stats: [{ name: 'hp', value: 35 }],
      moves: ['thunder shock'],
      speciesUrl: 'https://pokeapi.co/api/v2/pokemon-species/25/',
    });
  });

  it('rejects arbitrary image addresses and malformed Pokemon data', () => {
    expect(safeArtworkUrl('https://evil.invalid/image.png')).toBeNull();
    expect(safeArtworkUrl('javascript:alert(1)')).toBeNull();
    expect(safeArtworkUrl('https://a%3Ab@raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/official-artwork/25.png')).toBeNull();
    expect(() => parsePokemonDetails({ id: 3, name: '<script>' })).toThrow(/unexpected .* record/);
  });

  it('flattens a validated evolution chain without trusting external resource URLs', () => {
    const chain = parseEvolutionChain({ chain: {
      species: { name: 'bulbasaur', url: 'https://pokeapi.co/api/v2/pokemon-species/1/' },
      evolution_details: [],
      evolves_to: [{
        species: { name: 'ivysaur', url: 'https://pokeapi.co/api/v2/pokemon-species/2/' },
        evolution_details: [{ min_level: 16, trigger: { name: 'level-up' } }],
        evolves_to: [],
      }],
    } });
    expect(chain.map((entry) => [entry.name, entry.stage, entry.trigger])).toEqual([
      ['bulbasaur', 1, 'Base form'], ['ivysaur', 2, 'Level 16'],
    ]);
    expect(parseEvolutionChain({ chain: { species: { name: 'bad', url: 'https://evil.invalid/1/' }, evolves_to: [] } })).toEqual([]);
  });
});
