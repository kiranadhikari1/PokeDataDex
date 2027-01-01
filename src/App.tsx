import { useDeferredValue, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDownToLine,
  ArrowRight,
  BookOpen,
  ChevronLeft,
  ChevronRight,
  Heart,
  House,
  Info,
  LoaderCircle,
  RotateCcw,
  Search,
  ShieldCheck,
  Sparkles,
  Swords,
  X,
} from 'lucide-react';
import { filterPokemon, sortPokemonById } from './domain/pokedex';
import { toggleTeamMember, validateNickname } from './domain/trainer';
import {
  AVATARS,
  CARD_THEMES,
  DEFAULT_COLLECTION,
  INITIAL_CATALOG_LIMIT,
  TRAINER_TITLES,
  type CardTheme,
  type PokemonCardData,
  type PokemonDetails,
  type PokemonSummary,
  type PokemonType,
  type TrainerProfile,
  type UserCollection,
} from './domain/types';
import {
  fetchEvolutionForPokemon,
  fetchPokemonDetails,
  fetchPokemonIndex,
  fetchPokemonTypes,
  fetchPokemonIdsByType,
  officialArtworkUrl,
} from './services/pokeApi';
import { createTrainerStore } from './services/trainerStore';
import { downloadTrainerCard } from './services/trainerCardExport';

 type Page = 'home' | 'pokedex' | 'studio' | 'favorites';
const PAGE_SIZE = 20;
const navigation: { id: Page; label: string; icon: typeof House }[] = [
  { id: 'home', label: 'Field Notes', icon: House },
  { id: 'pokedex', label: 'Pokedex', icon: BookOpen },
  { id: 'studio', label: 'Trainer Studio', icon: Sparkles },
  { id: 'favorites', label: 'Favourites', icon: Heart },
];

export default function App() {
  const [store] = useState(() => createTrainerStore());
  const [collection, setCollection] = useState<UserCollection>(() => store.load());
  const [storageReady, setStorageReady] = useState(true);
  const skipNextSave = useRef(false);
  const [page, setPage] = useState<Page>('home');
  const [catalog, setCatalog] = useState<PokemonSummary[]>([]);
  const [types, setTypes] = useState<PokemonType[]>([]);
  const [catalogError, setCatalogError] = useState('');
  const [typeError, setTypeError] = useState(false);
  const [catalogLoading, setCatalogLoading] = useState(true);
  const [query, setQuery] = useState('');
  const [selectedType, setSelectedType] = useState<PokemonType | ''>('');
  const [typeIds, setTypeIds] = useState<Set<number>>(new Set());
  const [typeLoading, setTypeLoading] = useState(false);
  const [pageNumber, setPageNumber] = useState(1);
  const [cards, setCards] = useState<PokemonCardData[]>([]);
  const [cardsLoading, setCardsLoading] = useState(false);
  const [cardsHadError, setCardsHadError] = useState(false);
  const [selectedPokemonId, setSelectedPokemonId] = useState<number | null>(null);

  useEffect(() => {
    let current = true;
    void fetchPokemonIndex().then((entries) => {
      if (!current) return;
      setCatalog(sortPokemonById(entries).slice(0, INITIAL_CATALOG_LIMIT));
      setCatalogLoading(false);
    }).catch(() => {
      if (!current) return;
      setCatalogError('Pokemon data is temporarily unavailable. Check your connection and try again.');
      setCatalogLoading(false);
    });
    void fetchPokemonTypes().then((entries) => {
      if (current) setTypes(entries);
    }).catch(() => {
      if (current) setTypeError(true);
    });
    return () => { current = false; };
  }, []);

  useEffect(() => {
    let current = true;
    if (!selectedType) {
      setTypeIds(new Set());
      setTypeLoading(false);
      return () => { current = false; };
    }
    setTypeLoading(true);
    void fetchPokemonIdsByType(selectedType).then((ids) => {
      if (current) setTypeIds(ids);
    }).catch(() => {
      if (current) {
        setTypeIds(new Set());
        setTypeError(true);
      }
    }).finally(() => {
      if (current) setTypeLoading(false);
    });
    return () => { current = false; };
  }, [selectedType]);

  useEffect(() => {
    setPageNumber(1);
  }, [query, selectedType, page]);

  const deferredQuery = useDeferredValue(query);
  const filteredCatalog = useMemo(() => {
    const source = page === 'favorites'
      ? catalog.filter((pokemon) => collection.favoriteIds.includes(pokemon.id))
      : catalog;
    if (page === 'home') return source.slice(0, 6);
    return filterPokemon(source, deferredQuery, selectedType, typeIds);
  }, [catalog, collection.favoriteIds, deferredQuery, page, selectedType, typeIds]);
  const pageCount = page === 'home' ? 1 : Math.max(1, Math.ceil(filteredCatalog.length / PAGE_SIZE));
  const visibleSummaries = page === 'home'
    ? filteredCatalog
    : filteredCatalog.slice((pageNumber - 1) * PAGE_SIZE, pageNumber * PAGE_SIZE);

  useEffect(() => {
    let current = true;
    setCards([]);
    setCardsHadError(false);
    if (visibleSummaries.length === 0 || catalogLoading) {
      setCardsLoading(false);
      return () => { current = false; };
    }
    setCardsLoading(true);
    async function loadVisibleCards() {
      const loaded: PokemonCardData[] = [];
      let failed = false;
      for (let offset = 0; offset < visibleSummaries.length; offset += 5) {
        if (!current) return;
        const batch = visibleSummaries.slice(offset, offset + 5);
        const results = await Promise.allSettled(batch.map((pokemon) => fetchPokemonDetails(pokemon.id)));
        for (const result of results) {
          if (result.status === 'fulfilled') {
            const { id, name, types: pokemonTypes, artwork } = result.value;
            loaded.push({ id, name, types: pokemonTypes, artwork });
          } else {
            failed = true;
          }
        }
        if (current) setCards([...loaded]);
      }
      if (current) {
        setCardsHadError(failed);
        setCardsLoading(false);
      }
    }
    void loadVisibleCards();
    return () => { current = false; };
  }, [catalogLoading, visibleSummaries]);

  useEffect(() => {
    if (skipNextSave.current) {
      skipNextSave.current = false;
      return;
    }
    setStorageReady(store.save(collection));
  }, [collection, store]);

  function updateCollection(update: (previous: UserCollection) => UserCollection) {
    setCollection(update);
  }

  function toggleFavorite(id: number) {
    updateCollection((previous) => ({
      ...previous,
      favoriteIds: previous.favoriteIds.includes(id)
        ? previous.favoriteIds.filter((favoriteId) => favoriteId !== id)
        : [...previous.favoriteIds, id],
    }));
  }

  const selectedPokemon = catalog.find((pokemon) => pokemon.id === selectedPokemonId) ?? null;
  const favoriteCount = collection.favoriteIds.filter((id) => catalog.some((pokemon) => pokemon.id === id)).length;

  return (
    <div className="app-shell">
      <header className="topbar">
        <button type="button" className="brand" onClick={() => setPage('home')} aria-label="PokeDataDex home">
          <span className="brand-ball" aria-hidden="true"><span /></span>
          <span>Poke<span>Data</span>Dex</span>
        </button>
        <nav className="main-nav" aria-label="Main navigation">
          {navigation.map((item) => {
            const Icon = item.icon;
            return <button type="button" key={item.id} className={`nav-link ${page === item.id ? 'active' : ''}`} aria-current={page === item.id ? 'page' : undefined} onClick={() => setPage(item.id)}><Icon size={17} aria-hidden="true" />{item.label}{item.id === 'favorites' && favoriteCount > 0 && <span className="nav-count">{favoriteCount}</span>}</button>;
          })}
        </nav>
        <button type="button" className="privacy-pill" title="Your trainer data is stored in this browser only"><ShieldCheck size={15} aria-hidden="true" /><span>Local profile</span></button>
      </header>

      <main className="main-content">
        {page === 'home' && (
          <section className="home-page">
            <div className="hero-panel">
              <div className="hero-copy"><div className="kicker"><span className="kicker-dot" /> YOUR POCKET FIELD GUIDE</div><h1>Start your<br /><em>next adventure.</em></h1><p>A little Pokedex, a place for your favourites, and a trainer card made your way.</p><div className="hero-actions"><button className="button button-primary" onClick={() => setPage('pokedex')} type="button">Explore the Pokedex <ArrowRight size={17} aria-hidden="true" /></button><button className="button button-light" onClick={() => setPage('studio')} type="button">Build a trainer card</button></div></div>
              <div className="hero-orbit" aria-hidden="true"><div className="orbit-ring orbit-ring-one" /><div className="orbit-ring orbit-ring-two" /><div className="hero-pokeball"><div className="ball-top" /><div className="ball-bottom" /><div className="ball-seam" /><div className="ball-button"><span /></div></div><span className="orbit-spark spark-one">*</span><span className="orbit-spark spark-two">*</span><span className="orbit-spark spark-three">*</span></div>
              <div className="hero-note"><span>FIELD NOTE 001</span><strong>Every journey starts<br />with one curious step.</strong></div>
            </div>
            <div className="home-stats"><div><span className="stat-icon coral"><BookOpen size={19} /></span><span><strong>{catalogLoading ? '?' : catalog.length}</strong><small>Pokemon in this test set</small></span></div><div><span className="stat-icon rose"><Heart size={19} /></span><span><strong>{favoriteCount}</strong><small>Saved favourites</small></span></div><div><span className="stat-icon gold"><Swords size={19} /></span><span><strong>{collection.trainer.teamIds.length}/6</strong><small>Trainer team slots</small></span></div><div className="local-callout"><ShieldCheck size={18} /><span><strong>Your trainer setup stays here.</strong><small>Stored in this browser only. No account or real name needed.</small></span></div></div>
            <section className="section-block home-pokemon"><div className="section-heading"><div><div className="kicker">A FEW TO GET YOU STARTED</div><h2>Meet the first twenty</h2></div><button className="text-button" type="button" onClick={() => setPage('pokedex')}>Open Pokedex <ArrowRight size={15} /></button></div><PokemonGrid cards={cards} loading={cardsLoading || catalogLoading} hadError={cardsHadError} onOpen={(id) => setSelectedPokemonId(id)} onFavorite={toggleFavorite} favorites={collection.favoriteIds} /><CatalogError message={catalogError} onRetry={() => window.location.reload()} /></section>
          </section>
        )}

        {(page === 'pokedex' || page === 'favorites') && (
          <section className="collection-page">
            <div className="page-intro"><div><div className="kicker">{page === 'favorites' ? 'YOUR COLLECTION' : 'THE FIRST TWENTY'}</div><h1>{page === 'favorites' ? 'Favourite Pokemon' : 'The Pokedex'}</h1><p>{page === 'favorites' ? 'The Pokemon you have saved for another look.' : 'Search by name or Pokedex number, then narrow the list by type.'}</p></div><div className="page-intro-mark">{page === 'favorites' ? <Heart size={27} /> : <BookOpen size={27} />}<span>{page === 'favorites' ? `${favoriteCount} saved` : '01 - 20'}</span></div></div>
            <div className="catalog-controls"><label className="search-field"><Search size={17} aria-hidden="true" /><span className="sr-only">Search by Pokemon name or number</span><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Try Pikachu or #025" /></label><label className="type-select"><span>Type</span><select value={selectedType} onChange={(event) => setSelectedType(event.target.value as PokemonType | '')} aria-label="Filter by type"><option value="">All types</option>{types.map((type) => <option key={type} value={type}>{capitalize(type)}</option>)}</select></label>{query && <button type="button" className="clear-search" onClick={() => setQuery('')} aria-label="Clear search"><X size={16} /></button>}</div>
            {typeError && <p className="inline-note"><Info size={15} /> Type filters could not be loaded right now. You can still search the available Pokemon.</p>}
            {typeLoading && <p className="inline-note"><LoaderCircle className="spin" size={15} /> Loading this type list...</p>}
            {catalogError ? <CatalogError message={catalogError} onRetry={() => window.location.reload()} /> : null}
            {page === 'favorites' && !catalogLoading && favoriteCount === 0 ? <EmptyState icon={<Heart size={25} />} title="Your favourites start here" copy="Tap the heart on a Pokemon to save it in this browser." action="Explore the Pokedex" onAction={() => setPage('pokedex')} /> : <>
              <div className="result-line"><span>{filteredCatalog.length} {filteredCatalog.length === 1 ? 'Pokemon' : 'Pokemon'}{page === 'favorites' ? ' saved' : ' in this view'}</span><span>First 20 only</span></div>
              <PokemonGrid cards={cards} loading={catalogLoading || cardsLoading || typeLoading} hadError={cardsHadError} onOpen={(id) => setSelectedPokemonId(id)} onFavorite={toggleFavorite} favorites={collection.favoriteIds} />
              {!catalogLoading && !cardsLoading && filteredCatalog.length === 0 && <EmptyState icon={<Search size={24} />} title="No Pokemon found" copy="Try a different name, number, or type." action={page === 'favorites' ? 'Browse Pokemon' : 'Clear filters'} onAction={() => { setQuery(''); setSelectedType(''); if (page === 'favorites') setPage('pokedex'); }} />}
              {filteredCatalog.length > PAGE_SIZE && <div className="pagination"><button type="button" className="button button-light" disabled={pageNumber <= 1} onClick={() => setPageNumber((value) => value - 1)}><ChevronLeft size={16} /> Previous</button><span>Page {pageNumber} of {pageCount}</span><button type="button" className="button button-light" disabled={pageNumber >= pageCount} onClick={() => setPageNumber((value) => value + 1)}>Next <ChevronRight size={16} /></button></div>}
            </>}</section>
        )}

        {page === 'studio' && <TrainerStudio catalog={catalog} profile={collection.trainer} onProfileChange={(trainer) => updateCollection((previous) => ({ ...previous, trainer }))} storageReady={storageReady} />}
      </main>
      <footer className="site-footer"><div className="footer-brand"><span className="brand-ball mini"><span /></span> PokeDataDex</div><span>Pokemon data provided by <a href="https://pokeapi.co/" target="_blank" rel="noreferrer noopener" referrerPolicy="no-referrer">PokeAPI</a>. Pokemon and related artwork belong to their respective owners.</span><button type="button" onClick={() => { if (window.confirm('Clear favourites and trainer settings saved in this browser?')) { skipNextSave.current = true; setStorageReady(store.clear()); setCollection(DEFAULT_COLLECTION); } }} className="footer-clear"><RotateCcw size={13} /> Clear local data</button></footer>
      <PokemonDetailDialog pokemon={selectedPokemon} onClose={() => setSelectedPokemonId(null)} />
    </div>
  );
}

function PokemonGrid({ cards, loading, hadError, onOpen, onFavorite, favorites }: {
  cards: PokemonCardData[];
  loading: boolean;
  hadError: boolean;
  onOpen: (id: number) => void;
  onFavorite: (id: number) => void;
  favorites: number[];
}) {
  if (loading && cards.length === 0) return <div className="pokemon-grid" aria-label="Loading Pokemon">{Array.from({ length: 8 }, (_, index) => <div className="pokemon-skeleton" key={index}><span /><i /><b /></div>)}</div>;
  return <>
    {hadError && <p className="inline-note"><Info size={15} /> Some cards could not be loaded. Try again or continue with the ones available.</p>}
    <div className="pokemon-grid">
      {cards.map((pokemon) => <article className="pokemon-card" key={pokemon.id}>
        <button type="button" className="pokemon-open" onClick={() => onOpen(pokemon.id)} aria-label={`View ${capitalize(pokemon.name)} details`}>
          <div className={`pokemon-art art-${pokemon.types[0] ?? 'normal'}`}><DexNumber id={pokemon.id} /><PokemonImage artwork={pokemon.artwork} name={pokemon.name} /></div>
          <div className="pokemon-card-copy"><span className="pokemon-id">NO. {String(pokemon.id).padStart(3, '0')}</span><h3>{capitalize(pokemon.name)}</h3><TypeChips types={pokemon.types} /></div>
        </button>
        <button type="button" className={`favorite-button ${favorites.includes(pokemon.id) ? 'is-favorite' : ''}`} onClick={() => onFavorite(pokemon.id)} aria-label={`${favorites.includes(pokemon.id) ? 'Remove' : 'Add'} ${capitalize(pokemon.name)} ${favorites.includes(pokemon.id) ? 'from' : 'to'} favourites`} aria-pressed={favorites.includes(pokemon.id)}><Heart size={17} fill={favorites.includes(pokemon.id) ? 'currentColor' : 'none'} /></button>
      </article>)}
    </div>
  </>;
}

function PokemonImage({ artwork, name }: { artwork: string | null; name: string }) {
  const [failed, setFailed] = useState(false);
  return <div className="pokemon-image-wrap">{artwork && !failed ? <img src={artwork} alt={`${capitalize(name)} official artwork`} loading="lazy" decoding="async" crossOrigin="anonymous" referrerPolicy="no-referrer" onError={() => setFailed(true)} /> : <span className="image-fallback" aria-label="Artwork unavailable">*</span>}</div>;
}

function TypeChips({ types }: { types: PokemonType[] }) {
  return <span className="type-list">{types.map((type) => <span className={`type-chip type-${type}`} key={type}>{type}</span>)}</span>;
}
function DexNumber({ id }: { id: number }) { return <span className="dex-number">#{String(id).padStart(3, '0')}</span>; }
function CatalogError({ message, onRetry }: { message: string; onRetry: () => void }) { return message ? <div className="error-panel" role="alert"><Info size={18} /><div><strong>Pokedex could not load</strong><p>{message}</p></div><button type="button" className="button button-light" onClick={onRetry}>Try again</button></div> : null; }
function EmptyState({ icon, title, copy, action, onAction }: { icon: React.ReactNode; title: string; copy: string; action: string; onAction: () => void }) { return <div className="empty-state"><span>{icon}</span><h2>{title}</h2><p>{copy}</p><button type="button" className="button button-light" onClick={onAction}>{action}</button></div>; }
function capitalize(value: string) { return value.charAt(0).toUpperCase() + value.slice(1); }

function PokemonDetailDialog({ pokemon, onClose }: { pokemon: PokemonSummary | null; onClose: () => void }) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [details, setDetails] = useState<PokemonDetails | null>(null);
  const [evolution, setEvolution] = useState<{ id: number; name: string; stage: number; trigger: string }[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  useEffect(() => {
    const dialog = dialogRef.current;
    if (pokemon && dialog && !dialog.open) dialog.showModal();
    if (!pokemon && dialog?.open) dialog.close();
  }, [pokemon]);
  useEffect(() => {
    let current = true;
    setDetails(null); setEvolution([]); setError('');
    if (!pokemon) return () => { current = false; };
    setLoading(true);
    void fetchPokemonDetails(pokemon.id).then((result) => { if (current) setDetails(result); }).catch(() => { if (current) setError('Details could not be loaded. Please try again.'); }).finally(() => { if (current) setLoading(false); });
    void fetchEvolutionForPokemon(pokemon.id).then((result) => { if (current) setEvolution(result); }).catch(() => { if (current) setEvolution([]); });
    return () => { current = false; };
  }, [pokemon]);
  return <dialog ref={dialogRef} className="detail-dialog" aria-labelledby="detail-title" onClose={onClose}>
    <button type="button" className="dialog-close" aria-label="Close Pokemon details" onClick={() => dialogRef.current?.close()}><X size={19} /></button>
    {pokemon && <div className="detail-content">
      <div className={`detail-hero art-${details?.types[0] ?? 'normal'}`}><DexNumber id={pokemon.id} />{details?.artwork && <img src={details.artwork} alt={`${capitalize(pokemon.name)} official artwork`} crossOrigin="anonymous" referrerPolicy="no-referrer" />}</div>
      <div className="detail-copy"><span className="kicker">POKEDEX ENTRY | NO. {String(pokemon.id).padStart(3, '0')}</span><h2 id="detail-title">{capitalize(pokemon.name)}</h2>
        {loading && <p className="inline-note"><LoaderCircle className="spin" size={15} /> Gathering field notes?</p>}
        {error && <p role="alert" className="error-copy">{error}</p>}
        {details && <><TypeChips types={details.types} /><div className="measurements"><div><span>HEIGHT</span><strong>{(details.height / 10).toFixed(1)} m</strong></div><div><span>WEIGHT</span><strong>{(details.weight / 10).toFixed(1)} kg</strong></div></div>
          <section className="detail-section"><h3>Base stats</h3><div className="stats-list">{details.stats.map((stat) => <div className="stat-row" key={stat.name}><span>{capitalize(stat.name)}</span><div><i style={{ width: `${Math.min(100, stat.value / 2)}%` }} /></div><b>{stat.value}</b></div>)}</div></section>
          <section className="detail-section"><h3>Abilities</h3><div className="detail-tags">{details.abilities.length ? details.abilities.map((ability) => <span key={ability}>{capitalize(ability)}</span>) : <small>Not listed</small>}</div></section>
          <section className="detail-section"><h3>Moves to know</h3><div className="detail-tags">{details.moves.map((move) => <span key={move}>{capitalize(move)}</span>)}</div><small>A small sample from the available move list.</small></section>
          <section className="detail-section"><h3>Evolution family</h3>{evolution.length ? <div className="evolution-list">{evolution.map((entry) => <div key={entry.id} className={entry.id === pokemon.id ? 'current-evolution' : ''}><span>Stage {entry.stage}</span><strong>{capitalize(entry.name)}</strong><small>{entry.trigger}</small></div>)}</div> : <small>Evolution details are not available for this entry.</small>}</section>
        </>}
      </div>
    </div>}
  </dialog>;
}

function TrainerStudio({ catalog, profile, onProfileChange, storageReady }: { catalog: PokemonSummary[]; profile: TrainerProfile; onProfileChange: (profile: TrainerProfile) => void; storageReady: boolean }) {
  const [nicknameDraft, setNicknameDraft] = useState(profile.nickname);
  const [pickerQuery, setPickerQuery] = useState('');
  const [nicknameError, setNicknameError] = useState('');
  const [teamMessage, setTeamMessage] = useState('');
  const [exportMessage, setExportMessage] = useState('');
  const validNickname = validateNickname(nicknameDraft);
  useEffect(() => { setNicknameDraft(profile.nickname); setNicknameError(''); }, [profile.nickname]);
  const pickerResults = useMemo(() => filterPokemon(catalog, pickerQuery, '').slice(0, 8), [catalog, pickerQuery]);
  const team = profile.teamIds.flatMap((id) => {
    const pokemon = catalog.find((item) => item.id === id);
    return pokemon ? [pokemon] : [];
  });
  function updateProfile(patch: Partial<TrainerProfile>) { onProfileChange({ ...profile, ...patch }); }
  function editNickname(value: string) {
    setNicknameDraft(value);
    const issue = validateNickname(value);
    setNicknameError(issue ?? '');
    if (!issue) updateProfile({ nickname: value.trim() });
  }
  function toggleTeam(id: number) {
    const result = toggleTeamMember(profile.teamIds, id);
    updateProfile({ teamIds: result.teamIds });
    setTeamMessage(result.limitReached ? 'A trainer team can include up to six Pokemon.' : '');
  }
  async function exportCard() {
    setExportMessage('');
    try {
      await downloadTrainerCard(profile, team);
      setExportMessage('Your PNG was created in this browser.');
    } catch {
      setExportMessage('The card could not be exported. Try again in a supported browser.');
    }
  }
  return <section className="studio-page">
    <div className="page-intro"><div><div className="kicker">MAKE IT YOURS</div><h1>Trainer Studio</h1><p>Choose a look, build a team, and make a card that feels like you.</p></div><div className="page-intro-mark"><Sparkles size={27} /><span>YOUR CREATION</span></div></div>
    <div className="studio-layout">
      <div className="studio-controls">
        <section className="studio-panel"><div className="panel-heading"><span className="step-number">01</span><div><h2>Your trainer</h2><p>Choose an in-game nickname. No real name needed.</p></div></div>
          <label className="form-label" htmlFor="trainer-nickname">Trainer nickname</label><input id="trainer-nickname" className="text-input" value={nicknameDraft} maxLength={20} onChange={(event) => editNickname(event.target.value)} placeholder="e.g. Starpath" aria-invalid={Boolean(nicknameError)} aria-describedby={nicknameError ? 'nickname-error' : 'nickname-hint'} /><small id={nicknameError ? 'nickname-error' : 'nickname-hint'} className={nicknameError ? 'field-error' : 'field-hint'}>{nicknameError || 'Up to 20 characters. Avoid real names or contact details.'}</small>
          <div className="form-label avatar-label">Pick your avatar</div><div className="avatar-options" role="group" aria-label="Trainer avatar">{AVATARS.map((avatar) => <button type="button" key={avatar.id} className={`avatar-option ${profile.avatarId === avatar.id ? 'chosen' : ''}`} aria-pressed={profile.avatarId === avatar.id} onClick={() => updateProfile({ avatarId: avatar.id })}><span>{avatar.emoji}</span><small>{avatar.label}</small></button>)}</div>
        </section>
        <section className="studio-panel"><div className="panel-heading"><span className="step-number">02</span><div><h2>Choose your team</h2><p>Pick up to six from the first twenty Pokemon.</p></div><span className="team-count">{team.length}/6</span></div>
          <label className="search-field team-search"><Search size={16} aria-hidden="true" /><span className="sr-only">Find a Pokemon for your team</span><input value={pickerQuery} onChange={(event) => setPickerQuery(event.target.value)} placeholder="Find by name or number" /></label><div className="picker-results">{pickerResults.map((pokemon) => { const inTeam = profile.teamIds.includes(pokemon.id); return <button type="button" key={pokemon.id} className={`picker-option ${inTeam ? 'picked' : ''}`} onClick={() => toggleTeam(pokemon.id)} aria-pressed={inTeam}><span className="picker-dex">#{String(pokemon.id).padStart(3, '0')}</span><span>{capitalize(pokemon.name)}</span><b>{inTeam ? 'Remove' : 'Add'}</b></button>; })}</div>
          {teamMessage && <p className="field-error" role="status">{teamMessage}</p>}
        </section>
        <section className="studio-panel"><div className="panel-heading"><span className="step-number">03</span><div><h2>Card details</h2><p>Pick a palette and trainer title.</p></div></div><label className="form-label" htmlFor="trainer-title">Trainer title</label><select id="trainer-title" className="text-input" value={profile.title} onChange={(event) => updateProfile({ title: event.target.value as TrainerProfile['title'] })}>{TRAINER_TITLES.map((title) => <option key={title} value={title}>{title}</option>)}</select><div className="form-label theme-label">Card palette</div><div className="theme-options" role="group" aria-label="Trainer card palette">{CARD_THEMES.map((theme) => <button type="button" key={theme} className={`theme-option theme-${theme} ${profile.theme === theme ? 'chosen' : ''}`} aria-label={`${capitalize(theme)} palette`} aria-pressed={profile.theme === theme} onClick={() => updateProfile({ theme: theme as CardTheme })}><span /></button>)}</div></section>
      </div>
      <div className="studio-preview-column"><div className="preview-heading"><span>LIVE PREVIEW</span><span className={`save-status ${storageReady ? 'saved' : 'not-saved'}`}><ShieldCheck size={14} />{storageReady ? 'Saved in this browser' : 'Browser storage unavailable'}</span></div><TrainerCardPreview profile={profile} team={team} /><button type="button" className="button button-primary export-button" onClick={() => void exportCard()} disabled={Boolean(validNickname) || team.length === 0}><ArrowDownToLine size={17} /> Download Trainer Card PNG</button><p className="export-help">The PNG is generated on your device. It is not uploaded or shared.</p>{exportMessage && <p className="export-message" role="status">{exportMessage}</p>}{validNickname && <p className="inline-note"><Info size={14} /> Fix the nickname field to enable export.</p>}</div>
    </div>
  </section>;
}

function TrainerCardPreview({ profile, team }: { profile: TrainerProfile; team: PokemonSummary[] }) {
  const avatar = AVATARS.find((entry) => entry.id === profile.avatarId)?.emoji ?? 'T';
  return <div className={`trainer-card-preview card-theme-${profile.theme}`}>
    <div className="trainer-card-top"><div><span>POKEDATADEX / TRAINER CARD</span><h2>{profile.nickname || 'Your Trainer'}</h2><p>{profile.title}</p></div><div className="trainer-avatar-large" aria-hidden="true">{avatar}</div></div>
    <div className="trainer-card-rule"><span>YOUR FIELD TEAM</span><span>{team.length} / 6</span></div>
    <div className="trainer-team-grid">{Array.from({ length: 6 }, (_, index) => { const pokemon = team[index]; return <div className={`trainer-team-slot ${pokemon ? 'filled' : ''}`} key={pokemon?.id ?? `empty-${index}`}>{pokemon ? <><img src={officialArtworkUrl(pokemon.id) ?? ''} alt="" loading="lazy" crossOrigin="anonymous" referrerPolicy="no-referrer" /><span><small>NO. {String(pokemon.id).padStart(3, '0')}</small><strong>{capitalize(pokemon.name)}</strong></span></> : <span className="slot-plus">+</span>}</div>; })}</div>
    <div className="trainer-card-bottom"><span>TRAINER'S FIELD GUIDE</span><span>*</span></div>
  </div>;
}
