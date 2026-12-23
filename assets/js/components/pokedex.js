const PokedexState = {
  items: [],
  sourceItems: [],
  offset: 0,
  limit: 20,
  selected: null,
  search: '',
  type1: '',
  type2: '',
  ability: '',
  stat: '',
  statMin: '',
  statMax: '',
};

const TYPE_OPTIONS = [
  ['normal','Normal'],['fire','Fuego'],['water','Agua'],['electric','Eléctrico'],
  ['grass','Planta'],['ice','Hielo'],['fighting','Lucha'],['poison','Veneno'],
  ['ground','Tierra'],['flying','Volador'],['psychic','Psíquico'],['bug','Bicho'],
  ['rock','Roca'],['ghost','Fantasma'],['dragon','Dragón'],['dark','Siniestro'],
  ['steel','Acero'],['fairy','Hada']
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
    const slug = t.type?.name || t;
    const label = TYPE_MAP[slug] || slug;
    return `<span class="type-badge type-${slug} ${big ? 'text-xs px-3 py-1' : ''}">${label}</span>`;
  }).join(' ');
}

async function renderPokedex(app, query) {
  const q = query.get('q') || '';
  PokedexState.search = q;
  PokedexState.offset = 0;
  PokedexState.selected = null;

  app.innerHTML = `
    <section class="mb-6 flex flex-col md:flex-row md:items-end md:justify-between gap-4">
      <div>
        <p class="text-primary text-xs font-bold tracking-widest mb-1">EXPLORA Y DESCUBRE</p>
        <h1 class="text-2xl md:text-3xl font-extrabold">Pokédex Nacional</h1>
        <p class="text-gray-500 text-sm mt-1">Encuentra Pokémon y consulta toda su información competitiva.</p>
      </div>
      <div class="bg-white rounded-xl px-4 py-3 border border-gray-100 w-full md:w-64">
        <div class="flex items-baseline justify-between mb-1">
          <span class="font-extrabold text-lg">1.025</span>
          <span class="text-[11px] text-gray-400">Pokémon registrados</span>
        </div>
      </div>
    </section>

    <section class="mb-6 rounded-xl border border-gray-100 bg-white p-4 md:p-5">
      <label for="pokedex-search" class="block text-xs font-semibold text-gray-600 mb-1">Buscar Pokémon</label>
      <form id="pokedex-search-form" class="flex gap-2">
        <div class="relative flex-1">
          <i class="fa-solid fa-magnifying-glass absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 text-sm"></i>
          <input id="pokedex-search" type="search" value="${escapeHtml(q)}" placeholder="Nombre exacto o número, por ejemplo Pikachu o 25"
                 class="w-full pl-9 pr-3 py-2.5 rounded-lg bg-gray-50 border border-gray-200 text-sm focus:outline-none focus:ring-2 focus:ring-primary/30" />
        </div>
        <button type="submit" class="rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-white hover:bg-primary-dark">Buscar</button>
      </form>
      <details class="mt-4">
        <summary class="cursor-pointer text-sm font-semibold text-navy">Filtros avanzados</summary>
        <div class="mt-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <label class="text-xs font-semibold text-gray-600">
            Tipo 1
            <select id="filter-type1" class="mt-1 w-full rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm font-normal">
              <option value="">Cualquier tipo</option>
              ${TYPE_OPTIONS.map(([slug, label]) => `<option value="${slug}">${label}</option>`).join('')}
            </select>
          </label>
          <label class="text-xs font-semibold text-gray-600">
            Tipo 2
            <select id="filter-type2" class="mt-1 w-full rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm font-normal">
              <option value="">Cualquier tipo</option>
              ${TYPE_OPTIONS.map(([slug, label]) => `<option value="${slug}">${label}</option>`).join('')}
            </select>
          </label>
          <label class="text-xs font-semibold text-gray-600">
            Habilidad
            <input id="filter-ability" type="search" placeholder="Ej. static"
                   class="mt-1 w-full rounded-lg border border-gray-200 px-3 py-2 text-sm font-normal" />
          </label>
          <label class="text-xs font-semibold text-gray-600">
            Estadística
            <select id="filter-stat" class="mt-1 w-full rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm font-normal">
              <option value="">Sin filtro</option>
              ${STAT_OPTIONS.map(([key, label]) => `<option value="${key}">${label}</option>`).join('')}
            </select>
          </label>
          <label class="text-xs font-semibold text-gray-600">
            Mínimo
            <input id="filter-stat-min" type="number" min="0" placeholder="0"
                   class="mt-1 w-full rounded-lg border border-gray-200 px-3 py-2 text-sm font-normal" />
          </label>
          <label class="text-xs font-semibold text-gray-600">
            Máximo
            <input id="filter-stat-max" type="number" min="0" placeholder="255"
                   class="mt-1 w-full rounded-lg border border-gray-200 px-3 py-2 text-sm font-normal" />
          </label>
        </div>
      </details>
      <div class="mt-4 flex items-center justify-between gap-3">
        <p id="filter-count" class="text-xs text-gray-500" aria-live="polite"></p>
        <button id="clear-filters" class="text-primary text-xs font-semibold whitespace-nowrap">Limpiar filtros</button>
      </div>
    </section>

    <div id="pokedex-layout" class="grid grid-cols-1 gap-6">
      <div id="pokedex-main">
        <div id="pokemon-grid" class="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-3"></div>
        <div id="pager" class="flex items-center justify-center gap-2 mt-6"></div>
      </div>
      <aside id="detail-panel" class="hidden">
        <div class="bg-white rounded-2xl p-6 border border-gray-100 sticky top-24 text-center text-gray-400">
          <i class="fa-solid fa-hand-pointer text-2xl mb-2"></i>
          <p class="text-sm">Selecciona un Pokémon para ver sus estadísticas base</p>
        </div>
      </aside>
    </div>
  `;

  const filterInputs = {
    'pokedex-search': ['search', true],
    'filter-type1': ['type1', false],
    'filter-type2': ['type2', false],
    'filter-ability': ['ability', true],
    'filter-stat': ['stat', false],
    'filter-stat-min': ['statMin', false],
    'filter-stat-max': ['statMax', false],
  };
  Object.entries(filterInputs).forEach(([id, [stateKey, resetPage]]) => {
    const input = document.getElementById(id);
    if (stateKey !== 'search') input.value = PokedexState[stateKey];
    input.addEventListener(stateKey === 'search' || stateKey === 'ability' ? 'input' : 'change', () => {
      PokedexState[stateKey] = input.value;
      const needsReload = resetPage && PokedexState.offset !== 0;
      if (resetPage) PokedexState.offset = 0;
      if (needsReload) loadPokemons();
      else applyPokedexFilters();
    });
  });

  document.getElementById('pokedex-search-form').addEventListener('submit', async (event) => {
    event.preventDefault();
    await searchPokemon();
  });

  document.getElementById('clear-filters').addEventListener('click', () => {
    const needsReload = PokedexState.offset !== 0 || PokedexState.search !== '';
    Object.assign(PokedexState, {
      search: '', type1: '', type2: '', ability: '', stat: '', statMin: '', statMax: ''
    });
    PokedexState.offset = 0;
    Object.keys(filterInputs).forEach(id => {
      document.getElementById(id).value = '';
    });
    if (needsReload || !PokedexState.sourceItems.length) loadPokemons();
    else applyPokedexFilters();
  });

  if (q) await searchPokemon();
  else await loadPokemons();
}

async function searchPokemon() {
  const search = document.getElementById('pokedex-search').value.trim();
  PokedexState.search = search;
  PokedexState.offset = 0;
  if (!search) {
    await loadPokemons();
    return;
  }

  const grid = document.getElementById('pokemon-grid');
  grid.innerHTML = '<div class="col-span-full text-center py-10 text-gray-400">Buscando…</div>';
  try {
    const identifier = search.replace(/^#/, '');
    const query = /^\d+$/.test(identifier) ? String(Number(identifier)) : identifier;
    const pokemon = await API.getPokemon(query);
    PokedexState.sourceItems = [pokemon];
    applyPokedexFilters(false);
  } catch (err) {
    PokedexState.sourceItems = [];
    applyPokedexFilters(false);
    toast(err.message || 'No se pudo completar la búsqueda', 'error');
  }
}
async function loadPokemons() {
  const grid = document.getElementById('pokemon-grid');
  grid.innerHTML = '<div class="col-span-full text-center py-10 text-gray-400">Cargando…</div>';

  try {
    const res = await API.listPokemons(PokedexState.limit, PokedexState.offset);
    
    // COMPROBACIÓN: Si el backend no devuelve un array, mostramos error.
    if (!Array.isArray(res)) {
      grid.innerHTML = `<div class="col-span-full text-red-500 text-center py-6">
        <p class="font-bold">Error del servidor</p>
        <p class="text-sm">El backend no devolvió una lista de Pokémon. ¿Estás usando Live Server en vez de PHP?</p>
      </div>`;
      return;
    }

    PokedexState.sourceItems = res;
    applyPokedexFilters(res.length === PokedexState.limit);
  } catch (err) {
    grid.innerHTML = `<div class="col-span-full text-red-500 text-center py-6">${escapeHtml(err.message)}</div>`;
  }
}

function applyPokedexFilters(hasMore = PokedexState.sourceItems.length === PokedexState.limit) {
  PokedexState.items = filterPokemon(PokedexState.sourceItems);
  renderGrid();
  renderPager(hasMore);
  const count = document.getElementById('filter-count');
  if (count) count.textContent = `${PokedexState.items.length} Pokémon en esta página coinciden con los filtros`;
}

function renderGrid() {
  const grid = document.getElementById('pokemon-grid');
  if (!PokedexState.items.length) {
    grid.innerHTML = '<div class="col-span-full text-center py-10 text-gray-400">No hay Pokémon que coincidan.</div>';
    return;
  }
  grid.innerHTML = PokedexState.items.map(p => {
    const isFav = State.favorites.has(p.pokemon_id);
    const isSel = PokedexState.selected?.pokemon_id === p.pokemon_id;
    return `
      <div class="poke-card ${isSel ? 'selected' : ''}" data-id="${p.pokemon_id}">
        <div class="flex items-start justify-between mb-2">
          <span class="text-[11px] text-gray-400 font-semibold">#${String(p.pokemon_id).padStart(4,'0')}</span>
          <button class="fav-btn ${isFav ? 'active' : ''}" data-fav="${p.pokemon_id}" aria-label="Favorito">
            <i class="fa-${isFav ? 'solid' : 'regular'} fa-heart"></i>
          </button>
        </div>
        <div class="flex justify-center py-2">
          <img src="${p.sprite_default || ''}" alt="${p.name}" class="w-20 h-20 object-contain" loading="lazy" />
        </div>
        <p class="font-semibold capitalize text-sm mt-1 mb-2 text-gray-800">${p.name}</p>
        <div class="flex flex-wrap gap-1">${renderTypeBadges(p.types)}</div>
      </div>
    `;
  }).join('');

  grid.querySelectorAll('.poke-card').forEach(card => {
    card.addEventListener('click', (e) => {
      if (e.target.closest('[data-fav]')) return;
      showDetail(Number(card.dataset.id));
    });
  });

  grid.querySelectorAll('[data-fav]').forEach(btn => {
    btn.addEventListener('click', async (e) => {
      e.stopPropagation();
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
      } catch (err) { toast(err.message, 'error'); }
    });
  });
}

function renderPager(hasMore) {
  const pager = document.getElementById('pager');
  const page = Math.floor(PokedexState.offset / PokedexState.limit) + 1;
  const totalPages = Math.ceil(1025 / PokedexState.limit);
  const start = Math.max(1, Math.min(page - 2, totalPages - 4));
  const end = Math.min(totalPages, start + 4);
  const visiblePages = [];

  if (start > 1) visiblePages.push(1, '...');
  for (let value = start; value <= end; value++) visiblePages.push(value);
  if (end < totalPages) visiblePages.push('...', totalPages);

  pager.innerHTML = `
    <button ${PokedexState.offset === 0 ? 'disabled' : ''}
            class="pager-btn" aria-label="Página anterior">
      <i class="fa-solid fa-chevron-left"></i>
    </button>
    ${visiblePages.map(value => value === '...'
      ? '<span class="text-sm text-gray-400 px-1">…</span>'
      : `<button class="pager-number ${value === page ? 'active' : ''}" data-page="${value}">${value}</button>`
    ).join('')}
    <button ${hasMore ? '' : 'disabled'}
            class="pager-btn" aria-label="Página siguiente">
      <i class="fa-solid fa-chevron-right"></i>
    </button>
  `;
  const [prev, next] = pager.querySelectorAll('.pager-btn');
  prev.addEventListener('click', () => {
    PokedexState.offset = Math.max(0, PokedexState.offset - PokedexState.limit);
    PokedexState.selected = null;
    loadPokemons();
  });
  next.addEventListener('click', () => {
    const lastOffset = (Math.ceil(1025 / PokedexState.limit) - 1) * PokedexState.limit;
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
  try {
    const p = await API.getPokemon(id);
    PokedexState.selected = p;
    document.getElementById('pokedex-layout').classList.add('lg:grid-cols-3');
    document.getElementById('pokedex-main').classList.add('lg:col-span-2');
    panel.classList.remove('hidden');
    renderGrid();

    const statLabels = {
      base_hp:['PS','hp'], base_atk:['Ataque','atk'], base_def:['Defensa','def'],
      base_spa:['At. Esp.','spa'], base_spd:['Def. Esp.','spd'], base_spe:['Velocidad','spe']
    };
    const maxStat = 180;
    const isFav = State.favorites.has(p.pokemon_id);

    panel.innerHTML = `
      <div class="bg-white rounded-lg p-5 border border-gray-200 sticky top-24">
        <div class="flex justify-end gap-2 mb-1">
          <button type="button" id="detail-close" class="text-gray-300 hover:text-gray-600 px-1" aria-label="Cerrar detalle">
            <i class="fa-solid fa-xmark"></i>
          </button>
          <button class="fav-btn ${isFav ? 'active' : ''}" id="detail-fav">
            <i class="fa-${isFav ? 'solid' : 'regular'} fa-heart"></i>
          </button>
        </div>
        <div class="text-center">
          <img id="detail-sprite" src="${p.sprite_default}" alt="${p.name}"
               class="w-32 h-32 mx-auto object-contain" />
          <div class="inline-flex mt-2 rounded-md border border-gray-200 bg-gray-50 p-0.5 text-xs">
            <button type="button" id="sprite-normal" class="sprite-mode px-3 py-1.5 rounded bg-white shadow-sm font-semibold text-navy">Normal</button>
            <button type="button" id="sprite-shiny" class="sprite-mode px-3 py-1.5 rounded text-gray-500 font-semibold">Shiny</button>
          </div>
        </div>
        <h2 class="text-2xl font-extrabold capitalize text-center mt-2">${p.name}</h2>
        <div class="flex flex-wrap justify-center gap-2 mt-2">
          ${renderTypeBadges(p.types, true)}
        </div>
        <div class="flex justify-center gap-2 mt-3 text-[11px] text-gray-500">
          <span>Altura: ${Number(p.height) > 0 ? (Number(p.height) / 10).toLocaleString('es-ES', { minimumFractionDigits: 1, maximumFractionDigits: 1 }) + ' m' : 'NaN'}</span>
          <span>·</span>
          <span>Peso: ${Number(p.weight) > 0 ? (Number(p.weight) / 10).toLocaleString('es-ES', { minimumFractionDigits: 1, maximumFractionDigits: 1 }) + ' kg' : 'NaN'}</span>
        </div>

        <p class="text-xs font-bold text-gray-500 tracking-widest mt-6 mb-3">ESTADÍSTICAS BASE</p>
        <div class="space-y-2">
          ${Object.entries(statLabels).map(([key, [label]]) => {
            const v = p[key] || 0;
            return `
              <div class="grid grid-cols-[70px_1fr_36px] gap-2 items-center">
                <span class="text-xs text-gray-500">${label}</span>
                <div class="stat-bar"><div style="width:${Math.min(100, (v/maxStat)*100)}%"></div></div>
                <span class="text-xs font-semibold text-right">${v}</span>
              </div>
            `;
          }).join('')}
        </div>

        <button id="add-to-team" class="w-full mt-6 bg-primary hover:bg-primary-dark text-white font-semibold py-2.5 rounded-lg transition">
          Añadir a un equipo
        </button>
      </div>
    `;

    document.getElementById('detail-close').addEventListener('click', () => {
      PokedexState.selected = null;
      panel.innerHTML = '<div class="bg-white rounded-lg p-5 border border-gray-200 text-center text-gray-400"><p class="text-sm">Selecciona un Pokémon para ver sus estadísticas base</p></div>';
      renderGrid();
    });

    const detailSprite = document.getElementById('detail-sprite');
    ['normal', 'shiny'].forEach(mode => {
      document.getElementById(`sprite-${mode}`).addEventListener('click', () => {
        detailSprite.src = mode === 'shiny' && p.sprite_shiny ? p.sprite_shiny : p.sprite_default;
        document.querySelectorAll('.sprite-mode').forEach(button => {
          button.classList.remove('bg-white', 'shadow-sm', 'text-navy');
          button.classList.add('text-gray-500');
        });
        const active = document.getElementById(`sprite-${mode}`);
        active.classList.add('bg-white', 'shadow-sm', 'text-navy');
        active.classList.remove('text-gray-500');
      });
    });

    document.getElementById('detail-fav').addEventListener('click', async () => {
      try {
        if (State.favorites.has(p.pokemon_id)) await API.removeFavorite(p.pokemon_id);
        else await API.addFavorite(p.pokemon_id, false);
        await refreshFavorites();
        showDetail(p.pokemon_id);
      } catch (err) { toast(err.message, 'error'); }
    });

    document.getElementById('add-to-team').addEventListener('click', () => {
      openAddMemberModal(p.pokemon_id);
    });

  } catch (err) {
    panel.innerHTML = `<div class="text-red-500 text-sm">${err.message}</div>`;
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