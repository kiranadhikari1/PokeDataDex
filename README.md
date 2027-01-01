# PokeDataDex

PokeDataDex is a local-first Pokémon field guide and Trainer Card creator built with React and TypeScript. The initial test catalog is intentionally limited to Pokédex numbers 1–20.

## Current features

- Load the first 20 Pokémon from PokéAPI and show official artwork, Pokédex number, and types.
- Search locally by Pokémon name or Pokédex number, and filter by type.
- Open a detail dialog with base stats, abilities, a small sample of moves, height, weight, and the evolution family.
- Save favourites and select up to six Pokémon for a trainer card.
- Choose a trainer nickname, predefined avatar, title, and card palette.
- Export the trainer card as a PNG in the browser.
- Store only the favourites and trainer-card settings in a versioned, validated browser storage adapter. API responses use a separate in-memory cache.

## Privacy and security

No account, authentication, API key, credential, or backend is used. PokéAPI requests use HTTPS, omit browser credentials, and are restricted to `pokeapi.co`. Pokémon search and trainer settings are not sent to PokéAPI. Pokémon artwork is loaded from the PokéAPI sprites host and checked against an allow-list before display or PNG export. API responses are treated as untrusted data and transformed into small validated view models. Errors shown in the UI do not include raw response data or debug details.

Trainer settings are stored in this browser's `localStorage`; they are not encrypted and are not sent to a server. The nickname is intended as an in-game alias. Avoid entering real names or contact details. No credentials or sensitive information are stored. Use **Clear local data** in the footer to remove this app's saved key. The local browser data is not committed to Git.

## Local setup

Requirements: Node.js 22 or later and npm 10 or later.

```bash
npm install
npm run dev
```

Vite binds to `http://127.0.0.1:5174`. The API and artwork requests need an internet connection; the app itself is served locally. No `.env` file is needed because PokéAPI does not require an API key.

## Quality checks

```bash
npm run test
npm run lint
npm run typecheck
npm run build
```

## Architecture

- `src/services/pokeApi.ts` owns HTTPS requests, response validation, safe URL checks, and in-memory API caching.
- `src/domain/` contains Pokémon filters, trainer types, and selection/validation rules.
- `src/services/trainerStore.ts` is the persistence boundary. UI code does not access `localStorage` directly.
- `src/services/trainerCardExport.ts` builds and downloads a PNG locally without uploading the card.

The trainer persistence interface can later be replaced by a backend service. There is no backend, database, account system, or deployment setup in this initial local version.

## Attribution

Pokémon data is provided by [PokéAPI](https://pokeapi.co/). Pokémon names, characters, and artwork are associated with their respective owners. This fan-made project is not affiliated with or endorsed by Nintendo, Game Freak, or The Pokémon Company.
