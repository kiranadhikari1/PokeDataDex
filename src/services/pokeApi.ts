import { INITIAL_CATALOG_LIMIT, POKEMON_TYPES, type EvolutionEntry, type PokemonDetails, type PokemonSummary, type PokemonType } from '../domain/types';

const API_ORIGIN = 'https://pokeapi.co';
const API_ROOT = `${API_ORIGIN}/api/v2`;
const ART_ORIGIN = 'https://raw.githubusercontent.com';
const responseCache = new Map<string, Promise<unknown>>();

function record(value: unknown): Record<string, unknown> | null {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
    ? value as Record<string, unknown>
    : null;
}
function safeName(value: unknown): string | null {
  return typeof value === 'string' && /^[a-z0-9-]{1,40}$/.test(value) ? value : null;
}
function positiveInteger(value: unknown): number | null {
  return typeof value === 'number' && Number.isSafeInteger(value) && value > 0 ? value : null;
}
function safeApiUrl(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  try {
    const url = new URL(value);
    return url.protocol === 'https:' && url.origin === API_ORIGIN && !url.username && !url.password && url.pathname.startsWith('/api/v2/')
      ? url.toString()
      : null;
  } catch {
    return null;
  }
}
export function safeArtworkUrl(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  try {
    const url = new URL(value);
    return url.protocol === 'https:' && url.origin === ART_ORIGIN && !url.username && !url.password && /^\/PokeAPI\/sprites\/master\/sprites\/pokemon\/other\/official-artwork\/\d+\.png$/.test(url.pathname)
      ? url.toString()
      : null;
  } catch {
    return null;
  }
}
export function officialArtworkUrl(id: number): string | null {
  if (!Number.isSafeInteger(id) || id < 1 || id > 2000) return null;
  return `${ART_ORIGIN}/PokeAPI/sprites/master/sprites/pokemon/other/official-artwork/${id}.png`;
}

async function requestJson(url: string): Promise<unknown> {
  const safeUrl = safeApiUrl(url);
  if (!safeUrl) throw new Error('PokeAPI returned an unsupported resource address.');
  let request = responseCache.get(safeUrl);
  if (!request) {
    request = (async () => {
      let response: Response;
      try {
        response = await fetch(safeUrl, { headers: { Accept: 'application/json' }, mode: 'cors', credentials: 'omit', referrerPolicy: 'no-referrer' });
      } catch {
        throw new Error('PokeAPI could not be reached. Check your connection and try again.');
      }
      if (!response.ok) throw new Error('PokeAPI did not return the requested data. Try again later.');
      try {
        return await response.json() as unknown;
      } catch {
        throw new Error('PokeAPI returned data that could not be read.');
      }
    })();
    responseCache.set(safeUrl, request);
    void request.catch(() => responseCache.delete(safeUrl));
  }
  return request;
}

function idFromUrl(value: unknown): number | null {
  const url = safeApiUrl(value);
  if (!url) return null;
  const match = new URL(url).pathname.match(/\/(?:pokemon|pokemon-species|type)\/(\d+)\/?$/);
  return match ? positiveInteger(Number(match[1])) : null;
}

export function parsePokemonIndex(value: unknown): PokemonSummary[] {
  const root = record(value);
  if (!root || !Array.isArray(root.results)) throw new Error('PokeAPI returned an unexpected Pokemon list.');
  const result: PokemonSummary[] = [];
  for (const item of root.results) {
    const entry = record(item);
    const name = entry && safeName(entry.name);
    const id = entry && idFromUrl(entry.url);
    if (name && id) result.push({ id, name });
  }
  return result.sort((a, b) => a.id - b.id);
}

export async function fetchPokemonIndex(): Promise<PokemonSummary[]> {
  const value = await requestJson(`${API_ROOT}/pokemon?limit=${INITIAL_CATALOG_LIMIT}`);
  return parsePokemonIndex(value);
}

export async function fetchPokemonTypes(): Promise<PokemonType[]> {
  const value = await requestJson(`${API_ROOT}/type?limit=30`);
  const root = record(value);
  if (!root || !Array.isArray(root.results)) throw new Error('PokeAPI returned an unexpected type list.');
  const allowed = new Set<string>(POKEMON_TYPES);
  return root.results.flatMap((item) => {
    const entry = record(item);
    const name = entry && safeName(entry.name);
    return name && allowed.has(name) ? [name as PokemonType] : [];
  });
}

export async function fetchPokemonIdsByType(type: PokemonType): Promise<Set<number>> {
  const value = await requestJson(`${API_ROOT}/type/${encodeURIComponent(type)}`);
  const root = record(value);
  if (!root || !Array.isArray(root.pokemon)) throw new Error('PokeAPI returned an unexpected type response.');
  const ids = root.pokemon.flatMap((item) => {
    const entry = record(item);
    const pokemon = entry && record(entry.pokemon);
    const id = pokemon && idFromUrl(pokemon.url);
    return id ? [id] : [];
  });
  return new Set(ids);
}

export function parsePokemonDetails(value: unknown): PokemonDetails {
  const root = record(value);
  const id = root && positiveInteger(root.id);
  const name = root && safeName(root.name);
  if (!root || !id || !name) throw new Error('PokeAPI returned an unexpected Pokemon record.');

  const types: PokemonType[] = Array.isArray(root.types)
    ? root.types.flatMap((item) => {
      const entry = record(item);
      const type = entry && record(entry.type);
      const typeName = type && safeName(type.name);
      return typeName && POKEMON_TYPES.includes(typeName as PokemonType) ? [typeName as PokemonType] : [];
    })
    : [];
  const sprites = record(root.sprites);
  const other = sprites && record(sprites.other);
  const officialArtwork = other && record(other['official-artwork']);
  const artwork = safeArtworkUrl(officialArtwork?.front_default);
  const stats = Array.isArray(root.stats)
    ? root.stats.flatMap((item) => {
      const entry = record(item);
      const stat = entry && record(entry.stat);
      const statName = stat && safeName(stat.name);
      const value = entry && typeof entry.base_stat === 'number' && Number.isFinite(entry.base_stat) ? entry.base_stat : null;
      return statName && value !== null ? [{ name: statName.replaceAll('-', ' '), value }] : [];
    })
    : [];
  const abilities = Array.isArray(root.abilities)
    ? root.abilities.flatMap((item) => {
      const entry = record(item);
      const ability = entry && record(entry.ability);
      const name = ability && safeName(ability.name);
      return name ? [name.replaceAll('-', ' ')] : [];
    }).slice(0, 6)
    : [];
  const moves = Array.isArray(root.moves)
    ? root.moves.slice(0, 8).flatMap((item) => {
      const entry = record(item);
      const move = entry && record(entry.move);
      const moveName = move && safeName(move.name);
      return moveName ? [moveName.replaceAll('-', ' ')] : [];
    })
    : [];
  const species = record(root.species);
  const speciesUrl = species ? safeApiUrl(species.url) : null;

  return {
    id, name, types, artwork,
    height: typeof root.height === 'number' && Number.isFinite(root.height) ? root.height : 0,
    weight: typeof root.weight === 'number' && Number.isFinite(root.weight) ? root.weight : 0,
    abilities, stats, moves, speciesUrl,
  };
}

export async function fetchPokemonDetails(id: number): Promise<PokemonDetails> {
  if (!Number.isSafeInteger(id) || id < 1 || id > 2000) throw new Error('Invalid Pokemon number.');
  return parsePokemonDetails(await requestJson(`${API_ROOT}/pokemon/${id}`));
}

function evolutionTrigger(value: unknown): string {
  if (!Array.isArray(value) || value.length === 0) return 'Base form';
  const first = record(value[0]);
  const trigger = first && record(first.trigger);
  const name = trigger && safeName(trigger.name);
  const level = first && positiveInteger(first.min_level);
  const item = first && record(first.item);
  const itemName = item && safeName(item.name);
  if (level) return `Level ${level}`;
  if (itemName) return itemName.replaceAll('-', ' ');
  return name ? name.replaceAll('-', ' ') : 'Special condition';
}
function flattenEvolution(value: unknown, stage = 1, output: EvolutionEntry[] = []): EvolutionEntry[] {
  const link = record(value);
  const species = link && record(link.species);
  const name = species && safeName(species.name);
  const id = species && idFromUrl(species.url);
  if (name && id && !output.some((entry) => entry.id === id)) {
    output.push({ id, name, stage, trigger: evolutionTrigger(link.evolution_details) });
  }
  if (link && Array.isArray(link.evolves_to)) {
    for (const next of link.evolves_to.slice(0, 10)) flattenEvolution(next, stage + 1, output);
  }
  return output;
}
export function parseEvolutionChain(value: unknown): EvolutionEntry[] {
  const root = record(value);
  const chain = root && root.chain;
  return chain ? flattenEvolution(chain) : [];
}

export async function fetchEvolutionForPokemon(id: number): Promise<EvolutionEntry[]> {
  const details = await fetchPokemonDetails(id);
  if (!details.speciesUrl) return [];
  const species = record(await requestJson(details.speciesUrl));
  const evolution = species && record(species.evolution_chain);
  const chainUrl = evolution && safeApiUrl(evolution.url);
  if (!chainUrl) return [];
  return parseEvolutionChain(await requestJson(chainUrl));
}

export function clearPokeApiMemoryCache(): void {
  responseCache.clear();
}
