// Vista Pokédex: conserva filtros/paginación y renderiza la cuadrícula y el
// panel de detalle consumiendo los datos que prepara la API.
const PokedexState = {
  items: [],
  sourceItems: [],
  offset: 0,
  limit: 20,
  selected: null,
  filterType: null,
  typeFromSearch: false,
  statFilters: {},
  search: '',
  totalCount: 0,
  searchTimer: null,
  requestId: 0,
};

const TYPE_FILTERS = [
  'Todos', 'Normal', 'Fuego', 'Agua', 'Eléctrico', 'Planta', 'Hielo', 'Lucha',
  'Veneno', 'Tierra', 'Volador', 'Psíquico', 'Bicho', 'Roca', 'Fantasma',
  'Dragón', 'Siniestro', 'Acero', 'Hada'
];
const TYPE_API_SLUGS = {
  Normal: 'normal',
  Fuego: 'fire',
  Agua: 'water',
  Eléctrico: 'electric',
  Planta: 'grass',
  Hielo: 'ice',
  Lucha: 'fighting',
  Veneno: 'poison',
  Tierra: 'ground',
  Volador: 'flying',
  Psíquico: 'psychic',
  Bicho: 'bug',
  Roca: 'rock',
  Fantasma: 'ghost',
  Dragón: 'dragon',
  Siniestro: 'dark',
  Acero: 'steel',
  Hada: 'fairy',
};
const TYPE_QUERY_LABELS = new Map([['todos', 'Todos']]);
Object.entries(TYPE_API_SLUGS).forEach(([label, slug]) => {
  TYPE_QUERY_LABELS.set(label.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase(), label);
  TYPE_QUERY_LABELS.set(slug, label);
});
const STAT_FILTERS = [
  ['base_hp', 'PS'], ['base_atk', 'Ataque'], ['base_def', 'Defensa'],
  ['base_spa', 'Ataque especial'], ['base_spd', 'Defensa especial'], ['base_spe', 'Velocidad']
];
const TYPE_MAP = {
  normal:'normal', fire:'Fuego', water:'Agua', electric:'Eléctrico',
  grass:'Planta', ice:'Hielo', fighting:'Lucha', poison:'Veneno',
  ground:'Tierra', flying:'Volador', psychic:'Psíquico', bug:'Bicho',
  rock:'Roca', ghost:'Fantasma', dragon:'Dragón', dark:'Siniestro',
  steel:'Acero', fairy:'Hada'
};
const STAT_OPTIONS = [
  ['base_hp','PS'],['base_atk','Ataque'],['base_def','Defensa'],
  ['base_spa','Ataque especial'],['base_spd','Defensa especial'],['base_spe','Velocidad']
];

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, char => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  })[char]);
}

function getPokemonTypes(pokemon) {
  return (pokemon.types || []).map(type => type.type?.name || type);
}

function filterPokemon(items) {
  const search = PokedexState.search.trim().toLowerCase();
  const ability = PokedexState.ability.trim().toLowerCase();
  return items.filter(pokemon => {
    const types = getPokemonTypes(pokemon);
    const idSearch = search.replace(/^#/, '');
    const matchesId = /^\d+$/.test(idSearch) &&
      String(pokemon.pokemon_id).includes(String(Number(idSearch)));
    if (search && !pokemon.name.toLowerCase().includes(search) && !matchesId) return false;
    if (PokedexState.type1 && types[0] !== PokedexState.type1) return false;
    if (PokedexState.type2 && types[1] !== PokedexState.type2) return false;
    if (ability && !(pokemon.abilities || []).some(entry =>
      (entry.ability?.name || entry.name || '').toLowerCase().includes(ability)
    )) return false;
    if (PokedexState.stat) {
      const value = Number(pokemon[PokedexState.stat] || 0);
      if (PokedexState.statMin !== '' && value < Number(PokedexState.statMin)) return false;
      if (PokedexState.statMax !== '' && value > Number(PokedexState.statMax)) return false;
    }
    return true;
  });
}

function renderTypeBadges(types, big = false) {
  return (types || []).map(t => {
    const rawSlug = typeof t === 'string' ? t : t?.type?.name;
    const knownType = typeof rawSlug === 'string' && Object.prototype.hasOwnProperty.call(TYPE_MAP, rawSlug);
    const slug = knownType ? rawSlug : 'unknown';
    const label = knownType ? TYPE_MAP[slug] : (typeof rawSlug === 'string' ? rawSlug : 'Desconocido');
    return `<span class="type-badge type-${slug} ${big ? 'text-xs px-3 py-1' : ''}">${escapeHtml(label)}</span>`;
  }).join(' ');
}

function safePokemonImageUrl(value) {
  if (typeof value !== 'string' || value.trim() === '') return '';
  try {
    const url = new URL(value);
    return url.protocol === 'https:' ? url.href : '';
  } catch {
    return '';
  }
}

function getTypeFilterFromQuery(query) {
  const normalized = query.trim().normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  return TYPE_QUERY_LABELS.get(normalized) || null;
}

function updateTypeFilterChips(selectedType) {
  const expanded = document.getElementById('toggle-type-filters')?.getAttribute('aria-expanded') === 'true';
  document.querySelectorAll('[data-type]').forEach(button => {
    const active = button.dataset.type === selectedType;
    button.setAttribute('aria-pressed', String(active));
    button.classList.toggle('bg-navy', active);
    button.classList.toggle('text-white', active);
    button.classList.toggle('border-navy', active);
    button.classList.toggle('bg-white', !active);
    button.classList.toggle('text-gray-600', !active);
    button.classList.toggle('border-gray-200', !active);
    if (button.classList.contains('filter-chip-extra')) {
      button.hidden = !expanded && !active;
    }
  });
}

async function renderPokedex(app, query) {
  const q = query.get('q') || '';
  const queryType = getTypeFilterFromQuery(q);
  clearTimeout(PokedexState.searchTimer);
  PokedexState.requestId += 1;
  PokedexState.typeFromSearch = queryType !== null;
  if (queryType) {
    PokedexState.filterType = queryType === 'Todos' ? null : queryType;
    PokedexState.search = '';
  } else {
    PokedexState.search = q;
  }
  PokedexState.offset = 0;
  PokedexState.selected = null;
  PokedexState.statFilters = {};
  const selectedType = PokedexState.filterType || 'Todos';

  app.innerHTML = `
    <header class="mb-5">
      <h1 class="sr-only">Pokédex</h1>
      <div id="pokedex-breadcrumb">${Router.breadcrumb([{ label: 'Pokédex' }])}</div>
    </header>
    <form id="pokedex-search-form" class="mb-4 max-w-xl">
        <label for="pokedex-search" class="block text-sm font-semibold text-gray-700 mb-1">Buscar Pokémon por nombre o número</label>
        <input id="pokedex-search" type="search" maxlength="100" autocomplete="off" placeholder="Ej.: Pikachu o 25"
               class="w-full px-3 py-2.5 rounded-lg bg-white border border-gray-300 text-sm" />
    </form>
    <section class="mb-4" aria-labelledby="type-filter-title">
      <h2 id="type-filter-title" class="mb-2 text-sm font-semibold">Tipo de Pokémon</h2>
      <div class="flex flex-wrap items-center gap-2">
        <div id="filter-chips" class="flex flex-wrap gap-2">
          ${TYPE_FILTERS.map((f, index) => `
            <button type="button" data-type="${f}" aria-pressed="${f === selectedType}" class="filter-chip ${index > 6 ? 'filter-chip-extra' : ''} whitespace-nowrap px-3 py-1.5 rounded-full text-xs font-semibold border transition" ${index > 6 && f !== selectedType ? 'hidden' : ''}
              ${f === selectedType ? 'bg-navy text-white border-navy' : 'bg-white text-gray-600 border-gray-200 hover:border-gray-300'}">
              ${f}
            </button>
          `).join('')}
        </div>
        <button type="button" id="toggle-type-filters" aria-expanded="false" aria-controls="filter-chips" class="px-2 text-xs font-semibold text-primary whitespace-nowrap">Ver más</button>
        <button type="button" id="clear-filters" class="ml-auto px-2 text-xs font-semibold text-primary whitespace-nowrap">Limpiar filtros</button>
      </div>
    </section>

    <details class="mb-5 rounded-xl border border-gray-200 bg-white p-4">
      <summary class="cursor-pointer font-semibold text-sm">Filtros por estadística base</summary>
      <p class="mt-1 mb-3 text-sm text-gray-600">Muestra Pokémon con un valor igual o superior al mínimo indicado. Se aplica a los resultados de la página actual.</p>
      <div class="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        ${STAT_FILTERS.map(([key, label]) => `
          <div>
            <label for="stat-filter-${key}" class="block text-xs font-semibold text-gray-700 mb-1">${label}</label>
            <input id="stat-filter-${key}" data-stat-filter="${key}" type="number" min="0" max="255" inputmode="numeric"
                   aria-describedby="stat-filter-help stat-filter-error" placeholder="Sin mínimo"
                   class="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm" />
          </div>
        `).join('')}
      </div>
      <p id="stat-filter-help" class="mt-3 text-xs text-gray-600">Introduce números enteros entre 0 y 255.</p>
      <p id="stat-filter-error" class="mt-1 text-sm text-red-800" role="alert" aria-live="assertive"></p>
    </details>

    <div class="pokedex-layout">
      <div class="min-w-0">
        <div id="pokemon-grid" class="pokemon-grid" aria-live="polite"></div>
        <nav id="pager" class="mt-6" aria-label="Paginación de Pokémon"></nav>
      </div>
      <aside id="detail-panel" class="detail-panel" aria-live="polite" aria-label="Detalles del Pokémon seleccionado">
        <div class="bg-white rounded-lg p-5 border border-gray-200 text-center text-gray-400">
          <i class="fa-solid fa-hand-pointer text-xl mb-2"></i>
          <p class="text-sm">Selecciona un Pokémon para ver sus estadísticas base</p>
        </div>
      </aside>
    </div>
  `;

  const searchInput = document.getElementById('pokedex-search');
  searchInput.value = q;
  const updateSearch = () => {
    const queryText = searchInput.value.trim();
    const queryType = getTypeFilterFromQuery(queryText);
    if (queryType) {
      PokedexState.filterType = queryType === 'Todos' ? null : queryType;
      PokedexState.search = '';
      PokedexState.typeFromSearch = true;
      updateTypeFilterChips(queryType);
    } else {
      if (PokedexState.typeFromSearch) {
        PokedexState.filterType = null;
        updateTypeFilterChips('Todos');
      }
      PokedexState.typeFromSearch = false;
      PokedexState.search = queryText;
    }
    PokedexState.offset = 0;
    PokedexState.selected = null;
    const requestId = ++PokedexState.requestId;
    clearTimeout(PokedexState.searchTimer);
    resetDetailPanel();
    document.getElementById('pokemon-grid').innerHTML = '<div class="col-span-full text-center py-10 text-gray-500" role="status">Buscando Pokémon…</div>';
    PokedexState.searchTimer = setTimeout(() => loadPokemons(requestId), 250);
  };
  searchInput.addEventListener('input', updateSearch);
  document.getElementById('pokedex-search-form').addEventListener('submit', event => {
    event.preventDefault();
    updateSearch();
  });

  document.getElementById('toggle-type-filters').addEventListener('click', event => {
    const button = event.currentTarget;
    const expanded = button.getAttribute('aria-expanded') !== 'true';
    button.setAttribute('aria-expanded', String(expanded));
    button.textContent = expanded ? 'Ver menos' : 'Ver más';
    updateTypeFilterChips(PokedexState.filterType || 'Todos');
  });

  document.getElementById('clear-filters').addEventListener('click', () => {
    PokedexState.filterType = null;
    PokedexState.typeFromSearch = false;
    PokedexState.offset = 0;
    PokedexState.statFilters = {};
    PokedexState.search = '';
    PokedexState.selected = null;
    PokedexState.totalCount = 0;
    document.getElementById('pokedex-search').value = '';
    document.querySelectorAll('[data-stat-filter]').forEach(input => { input.value = ''; });
    document.querySelectorAll('[data-stat-filter]').forEach(input => input.removeAttribute('aria-invalid'));
    document.getElementById('stat-filter-error').textContent = '';
    updateTypeFilterChips('Todos');
    if (location.hash === '#/pokedex') loadPokemons();
    else Router.go('pokedex');
  });

  document.querySelectorAll('.filter-chip').forEach(btn => {
    btn.addEventListener('click', () => {
      PokedexState.filterType = btn.dataset.type === 'Todos' ? null : btn.dataset.type;
      if (PokedexState.typeFromSearch) {
        searchInput.value = '';
        PokedexState.search = '';
      }
      PokedexState.typeFromSearch = false;
      PokedexState.offset = 0;
      PokedexState.selected = null;
      resetDetailPanel();
      updateTypeFilterChips(btn.dataset.type);
      loadPokemons();
    });
  });
  document.querySelectorAll('[data-stat-filter]').forEach(input => {
    input.addEventListener('input', () => {
      updateStatFilterValues();
      updateFilteredGrid();
    });
  });

  await loadPokemons();
}
async function loadPokemons(requestId = null) {
  if (requestId === null) {
    clearTimeout(PokedexState.searchTimer);
    requestId = ++PokedexState.requestId;
  }
  const grid = document.getElementById('pokemon-grid');
  if (!grid) return;
  grid.innerHTML = '<div class="col-span-full text-center py-10 text-gray-500" role="status">Cargando Pokémon…</div>';

  try {
    const type = TYPE_API_SLUGS[PokedexState.filterType] || '';
    const response = PokedexState.search
      ? await API.searchPokemons(PokedexState.search, PokedexState.limit, PokedexState.offset, type)
      : await API.listPokemons(PokedexState.limit, PokedexState.offset, type);
    if (requestId !== PokedexState.requestId || grid !== document.getElementById('pokemon-grid')) return;
    const res = response?.results;
    if (!Array.isArray(res)) {
      grid.innerHTML = '<div class="col-span-full text-red-800 text-center py-6" role="alert"></div>';
      grid.firstElementChild.textContent = 'El servicio no devolvió una lista de Pokémon. Comprueba que el servidor PHP está iniciado.';
      return;
    }
    PokedexState.totalCount = Number(response.total) || 0;

    PokedexState.pageItems = res;
    PokedexState.items = applyStatFilters(res);
    renderGrid();
    renderPager(PokedexState.offset + res.length < PokedexState.totalCount);

    if (!PokedexState.selected && PokedexState.items.length) {
      showDetail(PokedexState.items[0].pokemon_id);
    }
  } catch (err) {
    if (requestId !== PokedexState.requestId || grid !== document.getElementById('pokemon-grid')) return;
    grid.innerHTML = '<div class="col-span-full text-red-800 text-center py-6" role="alert"></div>';
    grid.firstElementChild.textContent = userFacingError(err, 'No se pudieron cargar los Pokémon. Inténtalo de nuevo.');
  }
}

function applyStatFilters(items) {
  return items.filter(p => STAT_FILTERS.every(([key]) => {
    const minimum = PokedexState.statFilters[key];
    return minimum == null || Number(p[key] || 0) >= minimum;
  }));
}

function updateStatFilterValues() {
  const invalidLabels = [];
  document.querySelectorAll('[data-stat-filter]').forEach(input => {
    const value = input.value === '' ? null : Number(input.value);
    const invalid = value !== null && (!Number.isInteger(value) || value < 0 || value > 255);
    if (invalid) {
      input.setAttribute('aria-invalid', 'true');
      invalidLabels.push(input.labels[0]?.textContent || 'estadística');
      PokedexState.statFilters[input.dataset.statFilter] = null;
    } else {
      input.removeAttribute('aria-invalid');
      PokedexState.statFilters[input.dataset.statFilter] = value;
    }
  });
  document.getElementById('stat-filter-error').textContent = invalidLabels.length
    ? `Corrige ${invalidLabels.join(', ')}: cada valor debe ser un número entero entre 0 y 255.`
    : '';
}

function updateFilteredGrid() {
  PokedexState.items = applyStatFilters(PokedexState.pageItems || []);
  if (PokedexState.selected && !PokedexState.items.some(p => p.pokemon_id === PokedexState.selected.pokemon_id)) {
    PokedexState.selected = null;
    resetDetailPanel();
  }
  renderGrid();
}

function resetDetailPanel() {
  const panel = document.getElementById('detail-panel');
  if (!panel) return;
  document.getElementById('pokedex-breadcrumb').innerHTML = Router.breadcrumb([{ label: 'Pokédex' }]);
  panel.innerHTML = '<div class="bg-white rounded-lg p-5 border border-gray-200 text-center text-gray-600"><p class="text-sm">Selecciona un Pokémon para ver sus estadísticas base</p></div>';
}

function renderGrid() {
  const grid = document.getElementById('pokemon-grid');
  if (!PokedexState.items.length) {
    grid.innerHTML = '<div class="col-span-full text-center py-10 text-gray-600">No hay Pokémon que coincidan con estos filtros en esta página.</div>';
    return;
  }
  grid.innerHTML = PokedexState.items.map(p => {
    const isFav = State.favorites.has(p.pokemon_id);
    const isSel = PokedexState.selected?.pokemon_id === p.pokemon_id;
    return `
      <article class="poke-card ${isSel ? 'selected' : ''}" data-id="${escapeHtml(p.pokemon_id)}">
        <div class="flex items-start justify-between mb-2">
          <span class="text-[11px] text-gray-400 font-semibold">#${String(p.pokemon_id).padStart(4,'0')}</span>
          <button type="button" class="fav-btn ${isFav ? 'active' : ''}" data-fav="${escapeHtml(p.pokemon_id)}"
                  aria-pressed="${isFav}" aria-label="${isFav ? 'Quitar' : 'Añadir'} a favoritos a ${escapeHtml(p.name)}">
            <i class="fa-${isFav ? 'solid' : 'regular'} fa-heart"></i>
          </button>
        </div>
        <button type="button" data-detail="${escapeHtml(p.pokemon_id)}" aria-pressed="${isSel}"
                aria-label="Ver detalles de ${escapeHtml(p.name)}, Pokémon número ${escapeHtml(p.pokemon_id)}"
                class="pokemon-detail-button w-full text-left">
          <div class="flex justify-center py-2">
            <img src="${escapeHtml(safePokemonImageUrl(p.sprite_default))}" alt="" class="w-20 h-20 object-contain" loading="lazy" />
          </div>
          <p class="font-semibold capitalize text-sm mt-1 mb-2 text-gray-800">${escapeHtml(p.name)}</p>
          <div class="flex flex-wrap gap-1">${renderTypeBadges(p.types)}</div>
        </button>
      </article>
    `;
  }).join('');

  grid.querySelectorAll('[data-detail]').forEach(button => {
    button.addEventListener('click', () => showDetail(Number(button.dataset.detail)));
  });

  grid.querySelectorAll('[data-fav]').forEach(btn => {
    btn.addEventListener('click', async (e) => {
      const id = Number(btn.dataset.fav);
      try {
        if (State.favorites.has(id)) {
          await API.removeFavorite(id);
          State.favorites.delete(id);
        } else {
          await API.addFavorite(id, false);
          State.favorites.add(id);
        }
        await refreshFavorites();
        renderGrid();
        if (PokedexState.selected?.pokemon_id === id) showDetail(id);
      } catch (err) { toast(userFacingError(err, 'No se pudo actualizar el favorito.'), 'error'); }
    });
  });
}

function renderPager(hasMore) {
  const pager = document.getElementById('pager');
  const page = Math.floor(PokedexState.offset / PokedexState.limit) + 1;
  const totalPages = Math.max(1, Math.ceil(PokedexState.totalCount / PokedexState.limit));
  const start = Math.max(1, Math.min(page - 2, totalPages - 4));
  const end = Math.min(totalPages, start + 4);
  const visiblePages = [];

  if (start > 1) visiblePages.push(1, '...');
  for (let value = start; value <= end; value++) visiblePages.push(value);
  if (end < totalPages) visiblePages.push('...', totalPages);

  pager.innerHTML = `
    <ul class="pagination flex-wrap justify-content-center align-items-center gap-2 mb-0">
      <li class="page-item ${PokedexState.offset === 0 ? 'disabled' : ''}">
        <button type="button" ${PokedexState.offset === 0 ? 'disabled' : ''}
                class="page-link pager-btn" aria-label="Página anterior">
          <i class="fa-solid fa-chevron-left" aria-hidden="true"></i>
        </button>
      </li>
      ${visiblePages.map(value => value === '...'
        ? '<li class="page-item disabled" aria-disabled="true"><span class="page-link" aria-hidden="true">…</span></li>'
        : `<li class="page-item ${value === page ? 'active' : ''}">
             <button type="button" class="page-link pager-number ${value === page ? 'active' : ''}" data-page="${value}"
                     aria-label="Ir a la página ${value}" ${value === page ? 'aria-current="page"' : ''}>${value}</button>
           </li>`
      ).join('')}
      <li class="page-item ${hasMore ? '' : 'disabled'}">
        <button type="button" ${hasMore ? '' : 'disabled'}
                class="page-link pager-btn" aria-label="Página siguiente">
          <i class="fa-solid fa-chevron-right" aria-hidden="true"></i>
        </button>
      </li>
    </ul>
  `;
  const [prev, next] = pager.querySelectorAll('.pager-btn');
  prev.addEventListener('click', () => {
    PokedexState.offset = Math.max(0, PokedexState.offset - PokedexState.limit);
    PokedexState.selected = null;
    loadPokemons();
  });
  next.addEventListener('click', () => {
    const lastOffset = Math.max(0, (Math.ceil(PokedexState.totalCount / PokedexState.limit) - 1) * PokedexState.limit);
    PokedexState.offset = Math.min(lastOffset, PokedexState.offset + PokedexState.limit);
    PokedexState.selected = null;
    loadPokemons();
  });

  pager.querySelectorAll('[data-page]').forEach(button => {
    button.addEventListener('click', () => {
      const targetPage = Number(button.dataset.page);
      PokedexState.offset = (targetPage - 1) * PokedexState.limit;
      PokedexState.selected = null;
      loadPokemons();
    });
  });
}

async function showDetail(id) {
  const panel = document.getElementById('detail-panel');
  if (!panel) return;
  const activeElement = document.activeElement;
  const restoreCardFocus = activeElement?.getAttribute('data-detail') === String(id);
  try {
    const p = await API.getPokemon(id);
    if (panel !== document.getElementById('detail-panel')) return;
    PokedexState.selected = p;
    document.getElementById('pokedex-breadcrumb').innerHTML = Router.breadcrumb([
      { label: 'Pokédex', href: '#/pokedex' },
      { label: p.name }
    ]);
    document.getElementById('pokedex-layout')?.classList.add('lg:grid-cols-3');
    document.getElementById('pokedex-main')?.classList.add('lg:col-span-2');
    panel.classList.remove('hidden');
    renderGrid();
    if (restoreCardFocus) document.querySelector(`[data-detail="${id}"]`)?.focus({ preventScroll: true });

    const statLabels = {
      base_hp:['PS','hp'], base_atk:['Ataque','atk'], base_def:['Defensa','def'],
      base_spa:['At. Esp.','spa'], base_spd:['Def. Esp.','spd'], base_spe:['Velocidad','spe']
    };
    const statDescriptions = {
      PS: 'Puntos de Salud', Ataque: 'Ataque', Defensa: 'Defensa',
      'At. Esp.': 'Ataque Especial', 'Def. Esp.': 'Defensa Especial', Velocidad: 'Velocidad'
    };
    const maxStat = 180;
    const isFav = State.favorites.has(p.pokemon_id);

    panel.innerHTML = `
      <div class="bg-white rounded-lg p-5 border border-gray-200 sticky top-24">
        <div class="flex justify-end gap-2 mb-1">
          <button type="button" id="detail-close" class="text-gray-500 hover:text-gray-700 px-1" aria-label="Cerrar detalle">
            <i class="fa-solid fa-xmark"></i>
          </button>
          <button type="button" class="fav-btn ${isFav ? 'active' : ''}" id="detail-fav"
                  aria-pressed="${isFav}" aria-label="${isFav ? 'Quitar' : 'Añadir'} a favoritos a ${escapeHtml(p.name)}">
            <i class="fa-${isFav ? 'solid' : 'regular'} fa-heart"></i>
          </button>
        </div>
        <div class="text-center">
          <img id="detail-sprite" src="${escapeHtml(safePokemonImageUrl(p.sprite_default))}" alt="${escapeHtml(p.name)}"
               class="w-32 h-32 mx-auto object-contain" />
          <div class="inline-flex mt-2 rounded-md border border-gray-200 bg-gray-50 p-0.5 text-xs">
            <button type="button" id="sprite-normal" aria-pressed="true" class="sprite-mode px-3 py-1.5 rounded bg-white shadow-sm font-semibold text-navy">Normal</button>
            <button type="button" id="sprite-shiny" aria-pressed="false" class="sprite-mode px-3 py-1.5 rounded text-gray-500 font-semibold">Variocolor</button>
          </div>
        </div>
        <h2 class="text-2xl font-extrabold capitalize text-center mt-2">${escapeHtml(p.name)}</h2>
        <div class="flex flex-wrap justify-center gap-2 mt-2">
          ${renderTypeBadges(p.types, true)}
        </div>
        <div class="flex justify-center gap-2 mt-3 text-[11px] text-gray-500">
          <span>Altura: ${Number(p.height) > 0 ? (Number(p.height) / 10).toLocaleString('es-ES', { minimumFractionDigits: 1, maximumFractionDigits: 1 }) + ' m' : 'No disponible'}</span>
          <span>·</span>
          <span>Peso: ${Number(p.weight) > 0 ? (Number(p.weight) / 10).toLocaleString('es-ES', { minimumFractionDigits: 1, maximumFractionDigits: 1 }) + ' kg' : 'No disponible'}</span>
        </div>

        <p class="base-stat-heading text-xs font-bold tracking-widest mt-6 mb-3">ESTADÍSTICAS BASE</p>
        <div class="space-y-2">
          ${Object.entries(statLabels).map(([key, [label]]) => {
            const v = p[key] || 0;
            return `
              <div class="grid grid-cols-[82px_1fr_36px] gap-2 items-center">
                <span class="base-stat-label inline-flex items-center gap-1 text-xs" title="${statDescriptions[label]}">
                  ${label}<i class="fa-solid fa-circle-info text-[11px] text-gray-400" aria-hidden="true"></i>
                  <span class="sr-only">${statDescriptions[label]}</span>
                </span>
                <div class="stat-bar"><div style="width:${Math.min(100, (v/maxStat)*100)}%"></div></div>
                <span class="base-stat-value text-xs font-semibold text-right">${v}</span>
              </div>
            `;
          }).join('')}
        </div>

        <button type="button" id="add-to-team" class="w-full mt-6 bg-primary hover:bg-primary-dark text-white font-semibold py-2.5 rounded-lg transition">
          Añadir a un equipo
        </button>
      </div>
    `;

    document.getElementById('detail-close').addEventListener('click', () => {
      PokedexState.selected = null;
      panel.innerHTML = '<div class="bg-white rounded-lg p-5 border border-gray-200 text-center text-gray-400"><p class="text-sm">Selecciona un Pokémon para ver sus estadísticas base</p></div>';
      renderGrid();
      document.querySelector(`[data-detail="${id}"]`)?.focus({ preventScroll: true });
    });

    const detailSprite = document.getElementById('detail-sprite');
    ['normal', 'shiny'].forEach(mode => {
      document.getElementById(`sprite-${mode}`).addEventListener('click', () => {
        detailSprite.src = safePokemonImageUrl(mode === 'shiny' && p.sprite_shiny ? p.sprite_shiny : p.sprite_default);
        document.querySelectorAll('.sprite-mode').forEach(button => {
          button.classList.remove('bg-white', 'shadow-sm', 'text-navy');
          button.classList.add('text-gray-500');
        });
        const active = document.getElementById(`sprite-${mode}`);
        active.classList.add('bg-white', 'shadow-sm', 'text-navy');
        active.classList.remove('text-gray-500');
        document.querySelectorAll('.sprite-mode').forEach(button => {
          button.setAttribute('aria-pressed', String(button === active));
        });
      });
    });

    document.getElementById('detail-fav').addEventListener('click', async () => {
      try {
        if (State.favorites.has(p.pokemon_id)) await API.removeFavorite(p.pokemon_id);
        else await API.addFavorite(p.pokemon_id, false);
        await refreshFavorites();
        showDetail(p.pokemon_id);
      } catch (err) { toast(userFacingError(err, 'No se pudo actualizar el favorito.'), 'error'); }
    });

    document.getElementById('add-to-team').addEventListener('click', () => {
      openAddMemberModal(p.pokemon_id);
    });

  } catch (err) {
    if (panel !== document.getElementById('detail-panel')) return;
    panel.innerHTML = '<div class="text-red-800 text-sm" role="alert"></div>';
    panel.firstElementChild.textContent = userFacingError(err, 'No se pudieron cargar los detalles del Pokémon.');
  }
}

// Modal para elegir equipo (se implementa en teams.js)
function openAddMemberModal(pokemonId) {
  if (typeof window.openAddPokemonToTeam === 'function') {
    window.openAddPokemonToTeam(pokemonId);
  } else {
    toast('Abre la sección "Mis Equipos" para añadir este Pokémon', 'error');
  }
}