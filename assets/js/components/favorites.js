// Vista de favoritos: gestiona filtros, paginación, detalle y el selector
// reutilizable para añadir Pokémon a la colección del usuario.
const FavoritesState = {
  items: [],
  selected: null,
  search: '',
  filterType: null,
  statFilters: {},
  shiny: false,
  page: 1,
  pageSize: 10,
  detailRequestId: 0,
  addOffset: 0,
  addLimit: 20,
  addItems: [],
  addSearch: '',
};

const FAVORITE_TYPE_FILTERS = [
  'Todos', 'Normal', 'Fuego', 'Agua', 'Eléctrico', 'Planta', 'Hielo', 'Lucha',
  'Veneno', 'Tierra', 'Volador', 'Psíquico', 'Bicho', 'Roca', 'Fantasma',
  'Dragón', 'Siniestro', 'Acero', 'Hada'
];
const FAVORITE_TYPE_API_SLUGS = {
  Normal: 'normal',
  Fuego: 'fire',
  Agua: 'water',
  Planta: 'grass',
  Eléctrico: 'electric',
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
const FAVORITE_STAT_FILTERS = [
  ['base_hp', 'PS'], ['base_atk', 'Ataque'], ['base_def', 'Defensa'],
  ['base_spa', 'Ataque especial'], ['base_spd', 'Defensa especial'], ['base_spe', 'Velocidad']
];

function escapeFavoriteHtml(value) {
  return String(value ?? '').replace(/[&<>"']/g, char => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  })[char]);
}

function safeFavoriteImageUrl(value) {
  if (typeof value !== 'string' || value.trim() === '') return '';
  try {
    const url = new URL(value);
    return url.protocol === 'https:' ? url.href : '';
  } catch {
    return '';
  }
}

async function renderFavorites(app) {
  if (showFavoriteDetail.keyHandler) {
    window.removeEventListener('keydown', showFavoriteDetail.keyHandler);
    showFavoriteDetail.keyHandler = null;
  }
  FavoritesState.detailRequestId += 1;
  FavoritesState.selected = null;
  FavoritesState.search = '';
  FavoritesState.filterType = null;
  FavoritesState.statFilters = {};
  FavoritesState.shiny = false;
  FavoritesState.page = 1;
  const selectedType = FavoritesState.filterType || 'Todos';

  app.innerHTML = `
    <header class="mb-5">
      <h1 class="sr-only">Pokémon favoritos</h1>
      <div id="favorites-breadcrumb">${Router.breadcrumb([{ label: 'Favoritos' }])}</div>
      <button id="open-add-favorite" type="button" class="mt-3 rounded-lg bg-primary px-4 py-2.5 text-sm font-semibold text-white hover:bg-primary-dark">
        <i class="fa-solid fa-plus mr-1" aria-hidden="true"></i>Añadir favorito
      </button>
    </header>
    <div class="mb-4 relative max-w-xl">
      <i class="fa-solid fa-magnifying-glass absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 text-sm"></i>
      <label for="fav-search" class="sr-only">Buscar favoritos por nombre o número</label>
      <input id="fav-search" type="search" aria-controls="fav-grid" placeholder="Buscar por nombre o número..."
             class="w-full pl-9 pr-3 py-2.5 rounded-lg bg-white border border-gray-200 text-sm focus:outline-none focus:ring-2 focus:ring-primary/30" />
    </div>
    <section class="mb-4" aria-labelledby="favorite-type-filter-title">
      <h2 id="favorite-type-filter-title" class="mb-2 text-sm font-semibold">Tipo de Pokémon favorito</h2>
      <div class="flex flex-wrap items-center gap-2">
        <div id="favorite-type-filters" class="flex flex-wrap gap-2">
          ${FAVORITE_TYPE_FILTERS.map((type, index) => `
            <button type="button" data-favorite-type="${type}" aria-pressed="${type === selectedType}"
                    class="filter-chip favorite-type-extra ${index > 6 ? 'filter-chip-extra' : ''} whitespace-nowrap rounded-full border px-3 py-1.5 text-xs font-semibold transition"
                    ${index > 6 && type !== selectedType ? 'hidden' : ''}
                    ${type === selectedType ? 'bg-navy text-white border-navy' : 'bg-white text-gray-600 border-gray-200 hover:border-gray-300'}">
              ${type}
            </button>
          `).join('')}
        </div>
        <button type="button" id="toggle-favorite-type-filters" aria-expanded="false" aria-controls="favorite-type-filters" class="px-2 text-xs font-semibold text-primary whitespace-nowrap">Ver más</button>
        <button type="button" id="clear-favorite-filters" class="ml-auto px-2 text-xs font-semibold text-primary whitespace-nowrap">Limpiar filtros</button>
      </div>
    </section>
    <details class="mb-5 rounded-xl border border-gray-200 bg-white p-4">
      <summary class="cursor-pointer text-sm font-semibold">Filtros por estadística base</summary>
      <p class="mt-1 mb-3 text-sm text-gray-600">Muestra favoritos con un valor igual o superior al mínimo indicado.</p>
      <div class="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        ${FAVORITE_STAT_FILTERS.map(([key, label]) => `
          <div>
            <label for="favorite-stat-${key}" class="mb-1 block text-xs font-semibold text-gray-700">${label}</label>
            <input id="favorite-stat-${key}" data-favorite-stat="${key}" type="number" min="0" max="255" inputmode="numeric"
                   aria-describedby="favorite-stat-help favorite-stat-error" placeholder="Sin mínimo"
                   class="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm" />
          </div>
        `).join('')}
      </div>
      <p id="favorite-stat-help" class="mt-3 text-xs text-gray-600">Introduce números enteros entre 0 y 255.</p>
      <p id="favorite-stat-error" class="mt-1 text-sm text-red-800" role="alert" aria-live="assertive"></p>
    </details>
    <div class="favorites-layout">
      <div class="min-w-0">
        <div id="fav-grid" class="favorites-grid" aria-live="polite"></div>
        <nav id="fav-pager" class="mt-6 flex items-center justify-center gap-2" aria-label="Páginas de favoritos"></nav>
      </div>
      <aside id="fav-detail-panel" class="detail-panel" aria-live="polite" aria-label="Detalles del Pokémon favorito seleccionado">
        <div class="rounded-lg border border-gray-200 bg-white p-5 text-center text-gray-400">
          <i class="fa-solid fa-hand-pointer mb-2 text-xl" aria-hidden="true"></i>
          <p class="text-sm">Selecciona un Pokémon para ver sus estadísticas base</p>
        </div>
      </aside>
    </div>
  `;

  document.getElementById('open-add-favorite').addEventListener('click', openFavoritePicker);
  document.querySelectorAll('[data-favorite-type]').forEach(button => {
    button.addEventListener('click', () => {
      FavoritesState.filterType = button.dataset.favoriteType === 'Todos' ? null : button.dataset.favoriteType;
      FavoritesState.page = 1;
      document.querySelectorAll('[data-favorite-type]').forEach(chip => {
        const active = chip === button;
        chip.setAttribute('aria-pressed', String(active));
        chip.classList.toggle('bg-navy', active);
        chip.classList.toggle('text-white', active);
        chip.classList.toggle('border-navy', active);
        chip.classList.toggle('bg-white', !active);
        chip.classList.toggle('text-gray-600', !active);
        chip.classList.toggle('border-gray-200', !active);
      });
      updateFavoriteResults(app);
    });
  });
  document.getElementById('toggle-favorite-type-filters').addEventListener('click', event => {
    const button = event.currentTarget;
    const expanded = button.getAttribute('aria-expanded') !== 'true';
    button.setAttribute('aria-expanded', String(expanded));
    button.textContent = expanded ? 'Ver menos' : 'Ver más';
    document.querySelectorAll('[data-favorite-type].filter-chip-extra').forEach(chip => {
      chip.hidden = !expanded && chip.getAttribute('aria-pressed') !== 'true';
    });
  });
  document.getElementById('fav-search').addEventListener('input', event => {
    FavoritesState.search = event.currentTarget.value.trim().toLowerCase();
    FavoritesState.page = 1;
    updateFavoriteResults(app);
  });
  document.getElementById('clear-favorite-filters').addEventListener('click', () => {
    FavoritesState.search = '';
    FavoritesState.filterType = null;
    FavoritesState.statFilters = {};
    FavoritesState.page = 1;
    document.getElementById('fav-search').value = '';
    document.querySelectorAll('[data-favorite-stat]').forEach(input => {
      input.value = '';
      input.removeAttribute('aria-invalid');
    });
    document.getElementById('favorite-stat-error').textContent = '';
    document.querySelectorAll('[data-favorite-type]').forEach(button => {
      const active = button.dataset.favoriteType === 'Todos';
      button.setAttribute('aria-pressed', String(active));
      button.classList.toggle('bg-navy', active);
      button.classList.toggle('text-white', active);
      button.classList.toggle('border-navy', active);
      button.classList.toggle('bg-white', !active);
      button.classList.toggle('text-gray-600', !active);
      button.classList.toggle('border-gray-200', !active);
    });
    updateFavoriteResults(app);
  });
  document.querySelectorAll('[data-favorite-stat]').forEach(input => {
    input.addEventListener('input', event => {
      const control = event.currentTarget;
      const key = control.dataset.favoriteStat;
      const value = control.value.trim();
      const number = Number(value);
      const invalid = value !== '' && (!Number.isInteger(number) || number < 0 || number > 255);
      if (invalid) control.setAttribute('aria-invalid', 'true');
      else control.removeAttribute('aria-invalid');
      FavoritesState.statFilters[key] = value === '' || invalid ? null : number;
      const invalidLabels = [...document.querySelectorAll('[data-favorite-stat][aria-invalid="true"]')]
        .map(invalidInput => FAVORITE_STAT_FILTERS.find(([stat]) => stat === invalidInput.dataset.favoriteStat)?.[1]);
      document.getElementById('favorite-stat-error').textContent = invalidLabels.length
        ? `Revisa los valores de: ${invalidLabels.join(', ')}.`
        : '';
      FavoritesState.page = 1;
      updateFavoriteResults(app);
    });
  });
  await loadFavorites(app);
}

async function loadFavorites(app) {
  const grid = document.getElementById('fav-grid');
  grid.innerHTML = '<div class="col-span-full text-center py-10 text-gray-600" role="status">Cargando favoritos…</div>';

  try {
    const favs = await API.listFavorites();
    if (!Array.isArray(favs)) throw new Error('El servicio de favoritos devolvió una respuesta no válida.');
    FavoritesState.items = favs;
    State.favoritesRaw = favs;
    State.favorites = new Set(favs.map(f => f.pokemon_id));
    const count = favs.length;
    ['fav-badge', 'fav-badge-m'].forEach(id => {
      const badge = document.getElementById(id);
      if (!badge) return;
      badge.textContent = String(count);
      badge.classList.toggle('hidden', count === 0);
    });
    renderFavoriteGrid(app);
  } catch (err) {
    grid.innerHTML = '<div class="col-span-full text-red-800 text-center py-6" role="alert"></div>';
    grid.firstElementChild.textContent = userFacingError(err, 'No se pudieron cargar los favoritos.');
    document.getElementById('fav-pager')?.replaceChildren();
  }
}

function getFilteredFavoriteItems() {
  const search = FavoritesState.search.trim().toLowerCase();
  const idSearch = search.replace(/^#/, '');
  const typeSlug = FAVORITE_TYPE_API_SLUGS[FavoritesState.filterType] || '';

  return FavoritesState.items.filter(favorite => {
    const pokemon = favorite.pokemon_cache || {};
    const name = (pokemon.name || '').toLowerCase();
    const matchesId = /^\d+$/.test(idSearch) && String(favorite.pokemon_id).includes(String(Number(idSearch)));
    if (search && !name.includes(search) && !matchesId) return false;
    if (typeSlug && !(pokemon.types || []).some(type => (type.type?.name || type) === typeSlug)) return false;
    return FAVORITE_STAT_FILTERS.every(([key]) => {
      const minimum = FavoritesState.statFilters[key];
      return minimum == null || !Number.isFinite(minimum) || Number(pokemon[key] || 0) >= minimum;
    });
  });
}

function updateFavoriteResults(app) {
  const selected = FavoritesState.selected;
  renderFavoriteGrid(app);
  if (selected && getFilteredFavoriteItems().some(favorite => favorite.pokemon_id === selected)) {
    showFavoriteDetail(selected);
  }
}

function resetFavoriteDetailPanel() {
  const panel = document.getElementById('fav-detail-panel');
  document.getElementById('favorites-breadcrumb').innerHTML = Router.breadcrumb([{ label: 'Favoritos' }]);
  if (panel) {
    panel.innerHTML = `
      <div class="rounded-lg border border-gray-200 bg-white p-5 text-center text-gray-400">
        <i class="fa-solid fa-hand-pointer mb-2 text-xl" aria-hidden="true"></i>
        <p class="text-sm">Selecciona un Pokémon para ver sus estadísticas base</p>
      </div>`;
  }
  if (showFavoriteDetail.keyHandler) {
    window.removeEventListener('keydown', showFavoriteDetail.keyHandler);
    showFavoriteDetail.keyHandler = null;
  }
}

function renderFavoriteGrid(app) {
  const grid = document.getElementById('fav-grid');
  if (!grid) return;
  const filtered = getFilteredFavoriteItems();
  const totalPages = Math.max(1, Math.ceil(filtered.length / FavoritesState.pageSize));
  FavoritesState.page = Math.min(FavoritesState.page, totalPages);

  if (FavoritesState.selected && !filtered.some(favorite => favorite.pokemon_id === FavoritesState.selected)) {
    FavoritesState.selected = null;
    FavoritesState.detailRequestId += 1;
    resetFavoriteDetailPanel();
  }

  const visible = filtered.slice(
    (FavoritesState.page - 1) * FavoritesState.pageSize,
    FavoritesState.page * FavoritesState.pageSize
  );
  if (!FavoritesState.items.length) {
    grid.innerHTML = `
      <div class="col-span-full rounded-2xl border border-dashed border-gray-300 py-16 text-center text-gray-400">
        <i class="fa-regular fa-heart mb-3 text-3xl" aria-hidden="true"></i>
        <p class="font-semibold text-gray-600">Todavía no tienes favoritos.</p>
        <button id="empty-add-favorite" type="button" class="mt-4 text-sm font-semibold text-primary">Añadir tu primer Pokémon</button>
      </div>`;
    document.getElementById('empty-add-favorite').addEventListener('click', openFavoritePicker);
  } else if (!visible.length) {
    grid.innerHTML = '<div class="col-span-full py-10 text-center text-gray-500">No hay favoritos que coincidan con estos filtros.</div>';
  } else {
    grid.innerHTML = visible.map(favorite => {
      const pokemon = favorite.pokemon_cache || {};
      const selected = FavoritesState.selected === favorite.pokemon_id;
      return `
        <article class="poke-card ${selected ? 'selected' : ''}">
          <div class="flex items-start justify-between">
            <span class="text-xs font-semibold text-gray-400">#${String(favorite.pokemon_id).padStart(4, '0')}</span>
            <button type="button" class="fav-btn active" data-unfavorite="${escapeFavoriteHtml(favorite.pokemon_id)}" aria-pressed="true"
                    aria-label="Quitar a ${escapeFavoriteHtml(pokemon.name || 'este Pokémon')} de favoritos">
              <i class="fa-solid fa-heart" aria-hidden="true"></i>
            </button>
          </div>
          <button type="button" class="pokemon-detail-button w-full text-left" data-favorite-detail="${escapeFavoriteHtml(favorite.pokemon_id)}"
                  aria-pressed="${selected}" aria-label="Ver detalles de ${escapeFavoriteHtml(pokemon.name || 'Pokémon')}">
            <span class="flex justify-center py-2">
              <img src="${escapeFavoriteHtml(safeFavoriteImageUrl(pokemon.sprite_default))}" alt="" class="h-20 w-20 object-contain" loading="lazy" />
            </span>
            <span class="block truncate text-sm font-semibold capitalize text-gray-800">${escapeFavoriteHtml(pokemon.name || 'Pokémon')}</span>
            <span class="mt-2 flex flex-wrap gap-1">${renderTypeBadges(pokemon.types)}</span>
          </button>
        </article>`;
    }).join('');

    grid.querySelectorAll('[data-favorite-detail]').forEach(button => {
      button.addEventListener('click', () => showFavoriteDetail(Number(button.dataset.favoriteDetail)));
    });
    grid.querySelectorAll('[data-unfavorite]').forEach(button => {
      button.addEventListener('click', async () => {
        const id = Number(button.dataset.unfavorite);
        try {
          await API.removeFavorite(id);
          await refreshFavorites();
          if (FavoritesState.selected === id) {
            FavoritesState.selected = null;
            FavoritesState.detailRequestId += 1;
            resetFavoriteDetailPanel();
          }
          await loadFavorites(app);
        } catch (err) { toast(userFacingError(err, 'No se pudo quitar el favorito.'), 'error'); }
      });
    });
  }

  const pager = document.getElementById('fav-pager');
  if (!pager) return;
  if (!filtered.length || totalPages === 1) {
    pager.replaceChildren();
    return;
  }
  pager.innerHTML = `
    <button type="button" class="pager-btn" ${FavoritesState.page === 1 ? 'disabled' : ''} data-fav-prev aria-label="Página anterior">
      <i class="fa-solid fa-chevron-left" aria-hidden="true"></i>
    </button>
    ${Array.from({ length: totalPages }, (_, index) => index + 1)
      .filter(page => page === 1 || page === totalPages || Math.abs(page - FavoritesState.page) <= 2)
      .map(page => `<button type="button" class="pager-number ${page === FavoritesState.page ? 'active' : ''}" data-fav-page="${page}"
        aria-label="Ir a la página ${page}" ${page === FavoritesState.page ? 'aria-current="page"' : ''}>${page}</button>`).join('')}
    <button type="button" class="pager-btn" ${FavoritesState.page === totalPages ? 'disabled' : ''} data-fav-next aria-label="Página siguiente">
      <i class="fa-solid fa-chevron-right" aria-hidden="true"></i>
    </button>`;
  pager.querySelector('[data-fav-prev]')?.addEventListener('click', () => {
    FavoritesState.page -= 1;
    renderFavoriteGrid(app);
  });
  pager.querySelector('[data-fav-next]')?.addEventListener('click', () => {
    FavoritesState.page += 1;
    renderFavoriteGrid(app);
  });
  pager.querySelectorAll('[data-fav-page]').forEach(button => {
    button.addEventListener('click', () => {
      FavoritesState.page = Number(button.dataset.favPage);
      renderFavoriteGrid(app);
    });
  });
}

async function showFavoriteDetail(id) {
  const panel = document.getElementById('fav-detail-panel');
  if (!panel) return;
  const filtered = getFilteredFavoriteItems();
  const favoriteIndex = filtered.findIndex(favorite => favorite.pokemon_id === id);
  if (favoriteIndex < 0) return;

  if (showFavoriteDetail.keyHandler) {
    window.removeEventListener('keydown', showFavoriteDetail.keyHandler);
    showFavoriteDetail.keyHandler = null;
  }
  if (FavoritesState.selected !== id) FavoritesState.shiny = false;
  FavoritesState.selected = id;
  FavoritesState.page = Math.floor(favoriteIndex / FavoritesState.pageSize) + 1;
  const requestId = ++FavoritesState.detailRequestId;
  renderFavoriteGrid(document.getElementById('app'));
  panel.innerHTML = '<div class="rounded-lg border border-gray-200 bg-white p-5 text-center text-gray-500" role="status">Cargando detalles…</div>';

  try {
    const pokemon = await API.getPokemon(id);
    if (requestId !== FavoritesState.detailRequestId || panel !== document.getElementById('fav-detail-panel')) return;
    document.getElementById('favorites-breadcrumb').innerHTML = Router.breadcrumb([
      { label: 'Favoritos', href: '#/favorites' },
      { label: pokemon.name }
    ]);
    const currentFavorites = getFilteredFavoriteItems();
    const currentIndex = currentFavorites.findIndex(favorite => favorite.pokemon_id === id);
    if (currentIndex < 0) return resetFavoriteDetailPanel();
    const previousFavorite = currentFavorites[currentIndex - 1] || null;
    const nextFavorite = currentFavorites[currentIndex + 1] || null;
    const statLabels = {
      base_hp: 'PS', base_atk: 'Ataque', base_def: 'Defensa',
      base_spa: 'At. Esp.', base_spd: 'Def. Esp.', base_spe: 'Velocidad'
    };
    const statDescriptions = {
      PS: 'Puntos de Salud', Ataque: 'Ataque', Defensa: 'Defensa',
      'At. Esp.': 'Ataque Especial', 'Def. Esp.': 'Defensa Especial', Velocidad: 'Velocidad'
    };
    const height = Number(pokemon.height);
    const weight = Number(pokemon.weight);
    const isShiny = Boolean(FavoritesState.shiny);
    panel.innerHTML = `
      <div class="sticky top-24 rounded-lg border border-gray-200 bg-white p-5">
        <div class="mb-1 flex items-center justify-between">
          <button id="favorite-detail-prev" type="button" ${previousFavorite ? '' : 'disabled'}
                  class="rounded-lg border border-gray-200 px-3 py-2 text-sm text-gray-600 hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-30"
                  aria-label="Favorito anterior">
            <i class="fa-solid fa-chevron-left" aria-hidden="true"></i>
          </button>
          <span class="text-[11px] font-semibold text-gray-400">${currentIndex + 1} de ${currentFavorites.length}</span>
          <button id="favorite-detail-next" type="button" ${nextFavorite ? '' : 'disabled'}
                  class="rounded-lg border border-gray-200 px-3 py-2 text-sm text-gray-600 hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-30"
                  aria-label="Favorito siguiente">
            <i class="fa-solid fa-chevron-right" aria-hidden="true"></i>
          </button>
        </div>
        <div class="flex justify-end">
          <button id="favorite-detail-remove" type="button" class="fav-btn active" aria-label="Quitar a ${escapeFavoriteHtml(pokemon.name)} de favoritos">
            <i class="fa-solid fa-heart" aria-hidden="true"></i>
          </button>
        </div>
        <div class="text-center">
          <img id="favorite-detail-sprite" src="${escapeFavoriteHtml(safeFavoriteImageUrl(isShiny && pokemon.sprite_shiny ? pokemon.sprite_shiny : pokemon.sprite_default))}"
               alt="${escapeFavoriteHtml(pokemon.name)}" class="mx-auto h-32 w-32 object-contain" />
          <div class="mt-2 inline-flex rounded-md border border-gray-200 bg-gray-50 p-0.5 text-xs">
            <button type="button" data-favorite-sprite="normal" aria-pressed="${!isShiny}"
                    class="favorite-sprite-mode rounded px-3 py-1.5 font-semibold ${!isShiny ? 'bg-white text-navy shadow-sm' : 'text-gray-500'}">Normal</button>
            <button type="button" data-favorite-sprite="shiny" aria-pressed="${isShiny}"
                    class="favorite-sprite-mode rounded px-3 py-1.5 font-semibold ${isShiny ? 'bg-white text-navy shadow-sm' : 'text-gray-500'}">Variocolor</button>
          </div>
        </div>
        <h2 class="mt-2 text-center text-2xl font-extrabold capitalize">${escapeFavoriteHtml(pokemon.name)}</h2>
        <div class="mt-2 flex flex-wrap justify-center gap-2">${renderTypeBadges(pokemon.types, true)}</div>
        <div class="mt-3 flex justify-center gap-2 text-[11px] text-gray-500">
          <span>Altura: ${height > 0 ? (height / 10).toLocaleString('es-ES', { minimumFractionDigits: 1, maximumFractionDigits: 1 }) + ' m' : 'No disponible'}</span>
          <span>·</span>
          <span>Peso: ${weight > 0 ? (weight / 10).toLocaleString('es-ES', { minimumFractionDigits: 1, maximumFractionDigits: 1 }) + ' kg' : 'No disponible'}</span>
        </div>
        <p class="base-stat-heading mb-3 mt-6 text-xs font-bold tracking-widest">ESTADÍSTICAS BASE</p>
        <div class="space-y-2">
          ${Object.entries(statLabels).map(([key, label]) => {
            const value = Number(pokemon[key]) || 0;
            return `<div class="grid grid-cols-[82px_1fr_36px] items-center gap-2">
              <span class="base-stat-label inline-flex items-center gap-1 text-xs" title="${statDescriptions[label]}">
                ${label}<i class="fa-solid fa-circle-info text-[11px] text-gray-400" aria-hidden="true"></i>
                <span class="sr-only">${statDescriptions[label]}</span>
              </span>
              <div class="stat-bar"><div style="width:${Math.min(100, value / 180 * 100)}%"></div></div>
              <span class="base-stat-value text-right text-xs font-semibold">${value}</span>
            </div>`;
          }).join('')}
        </div>
        <button type="button" id="favorite-add-to-team" class="mt-6 w-full rounded-lg bg-primary py-2.5 font-semibold text-white transition hover:bg-primary-dark">
          Añadir a un equipo
        </button>
      </div>`;

    document.getElementById('favorite-detail-prev')?.addEventListener('click', () => {
      if (previousFavorite) showFavoriteDetail(previousFavorite.pokemon_id);
    });
    document.getElementById('favorite-detail-next')?.addEventListener('click', () => {
      if (nextFavorite) showFavoriteDetail(nextFavorite.pokemon_id);
    });
    document.querySelectorAll('[data-favorite-sprite]').forEach(button => {
      button.addEventListener('click', () => {
        FavoritesState.shiny = button.dataset.favoriteSprite === 'shiny';
        const sprite = document.getElementById('favorite-detail-sprite');
        sprite.src = safeFavoriteImageUrl(FavoritesState.shiny && pokemon.sprite_shiny ? pokemon.sprite_shiny : pokemon.sprite_default);
        document.querySelectorAll('[data-favorite-sprite]').forEach(mode => {
          const active = mode === button;
          mode.setAttribute('aria-pressed', String(active));
          mode.classList.toggle('bg-white', active);
          mode.classList.toggle('text-navy', active);
          mode.classList.toggle('shadow-sm', active);
          mode.classList.toggle('text-gray-500', !active);
        });
      });
    });
    document.getElementById('favorite-detail-remove').addEventListener('click', async () => {
      try {
        await API.removeFavorite(id);
        await refreshFavorites();
        FavoritesState.selected = null;
        FavoritesState.detailRequestId += 1;
        resetFavoriteDetailPanel();
        await loadFavorites(document.getElementById('app'));
      } catch (err) { toast(userFacingError(err, 'No se pudo quitar el favorito.'), 'error'); }
    });
    document.getElementById('favorite-add-to-team').addEventListener('click', () => openAddMemberModal(id));

    if (showFavoriteDetail.keyHandler) window.removeEventListener('keydown', showFavoriteDetail.keyHandler);
    showFavoriteDetail.keyHandler = event => {
      if (!document.getElementById('fav-detail-panel')) {
        window.removeEventListener('keydown', showFavoriteDetail.keyHandler);
        showFavoriteDetail.keyHandler = null;
        return;
      }
      if (document.getElementById('favorite-picker-modal')) return;
      if (event.target?.matches('input, textarea, select')) return;
      if (event.key === 'ArrowLeft' && previousFavorite) showFavoriteDetail(previousFavorite.pokemon_id);
      if (event.key === 'ArrowRight' && nextFavorite) showFavoriteDetail(nextFavorite.pokemon_id);
    };
    window.addEventListener('keydown', showFavoriteDetail.keyHandler);
  } catch (err) {
    if (requestId !== FavoritesState.detailRequestId || panel !== document.getElementById('fav-detail-panel')) return;
    panel.innerHTML = '<div class="rounded-lg bg-white p-5 text-sm text-red-700" role="alert"></div>';
    panel.firstElementChild.textContent = userFacingError(err, 'No se pudieron cargar los detalles del Pokémon.');
  }
}

function openFavoritePicker() {
  if (document.getElementById('favorite-picker-modal')) return;
  FavoritesState.addOffset = 0;
  FavoritesState.addSearch = '';

  document.body.insertAdjacentHTML('beforeend', `
    <div id="favorite-picker-modal" class="fixed inset-0 z-[60] flex items-center justify-center bg-slate-900/50 p-4">
      <div class="max-h-[90vh] w-full max-w-4xl overflow-hidden rounded-2xl bg-white shadow-2xl">
        <div class="flex items-center justify-between border-b border-gray-200 px-5 py-4">
          <div>
            <h2 class="text-lg font-extrabold">Añadir favorito</h2>
            <p class="text-xs text-gray-500">Busca por nombre o navega por páginas.</p>
          </div>
          <button id="close-favorite-picker" type="button" class="rounded-lg p-2 text-gray-500 hover:bg-gray-100" aria-label="Cerrar">
            <i class="fa-solid fa-xmark"></i>
          </button>
        </div>
        <div class="border-b border-gray-100 p-4">
          <div class="relative">
            <i class="fa-solid fa-magnifying-glass absolute left-3 top-1/2 -translate-y-1/2 text-gray-400"></i>
            <input id="favorite-search" type="search" placeholder="Buscar por nombre..."
                   class="w-full rounded-xl border border-gray-200 py-3 pl-10 pr-4 text-sm focus:outline-none focus:ring-2 focus:ring-primary/30" />
          </div>
          <p id="favorite-search-status" class="mt-2 min-h-4 text-xs text-gray-400"></p>
        </div>
        <div id="favorite-picker-grid" class="max-h-[52vh] overflow-y-auto p-4 grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4"></div>
        <div id="favorite-picker-pager" class="flex items-center justify-center gap-2 border-t border-gray-100 p-4"></div>
      </div>
    </div>
  `);

  document.getElementById('close-favorite-picker').addEventListener('click', closeFavoritePicker);
  document.getElementById('favorite-picker-modal').addEventListener('click', e => {
    if (e.target.id === 'favorite-picker-modal') closeFavoritePicker();
  });
  document.getElementById('favorite-search').addEventListener('input', e => {
    FavoritesState.addSearch = e.target.value.trim().toLowerCase();
    renderFavoritePickerCards();
  });
  document.getElementById('favorite-search').addEventListener('keydown', async e => {
    if (e.key === 'Enter' && FavoritesState.addSearch) {
      e.preventDefault();
      await searchFavoriteExact(FavoritesState.addSearch);
    }
  });
  loadFavoritePickerPage();
}

function closeFavoritePicker() {
  document.getElementById('favorite-picker-modal')?.remove();
}

async function loadFavoritePickerPage() {
  const grid = document.getElementById('favorite-picker-grid');
  grid.innerHTML = '<div class="col-span-full py-10 text-center text-gray-400">Cargando…</div>';
  try {
    const res = await API.listPokemons(FavoritesState.addLimit, FavoritesState.addOffset);
    if (!Array.isArray(res?.results) || !Number.isFinite(Number(res.total))) {
      throw new Error('El servicio de Pokémon devolvió una respuesta no válida.');
    }
    FavoritesState.addItems = res.results;
    renderFavoritePickerCards();
    renderFavoritePickerPager(Number(res.total));
  } catch (err) {
    grid.innerHTML = '<div class="col-span-full text-center text-red-800" role="alert"></div>';
    grid.firstElementChild.textContent = userFacingError(err, 'No se pudieron cargar los Pokémon.');
  }
}

function renderFavoritePickerCards() {
  const grid = document.getElementById('favorite-picker-grid');
  if (!grid) return;
  let items = FavoritesState.addItems;
  if (FavoritesState.addSearch) {
    items = items.filter(p => p.name.toLowerCase().includes(FavoritesState.addSearch));
  }
  if (!items.length) {
    grid.innerHTML = '<div class="col-span-full py-10 text-center text-gray-400">No hay coincidencias en esta página. Pulsa Enter para buscar el nombre exacto.</div>';
    return;
  }
  grid.innerHTML = items.map(p => {
    const isFav = State.favorites.has(p.pokemon_id);
    return `
      <div class="rounded-xl border border-gray-100 p-3 text-center ${isFav ? 'bg-red-50' : 'bg-white'}">
        <img src="${escapeFavoriteHtml(safeFavoriteImageUrl(p.sprite_default))}" alt="${escapeFavoriteHtml(p.name)}" class="mx-auto h-20 w-20 object-contain" loading="lazy" />
        <p class="mt-1 truncate text-sm font-semibold capitalize">${escapeFavoriteHtml(p.name)}</p>
        <button type="button" data-picker-favorite="${escapeFavoriteHtml(p.pokemon_id)}" ${isFav ? 'disabled' : ''}
                class="mt-3 w-full rounded-lg ${isFav ? 'bg-gray-200 text-gray-500' : 'bg-primary text-white hover:bg-primary-dark'} py-2 text-xs font-semibold disabled:cursor-default">
          ${isFav ? 'Ya añadido' : 'Añadir'}
        </button>
      </div>
    `;
  }).join('');

  grid.querySelectorAll('[data-picker-favorite]').forEach(button => {
    button.addEventListener('click', async () => {
      await addFavoriteFromPicker(Number(button.dataset.pickerFavorite), button);
    });
  });
}

async function searchFavoriteExact(query) {
  const grid = document.getElementById('favorite-picker-grid');
  const status = document.getElementById('favorite-search-status');
  status.textContent = 'Buscando…';
  try {
    const p = await API.getPokemon(query);
    FavoritesState.addItems = [p];
    status.textContent = `Resultado exacto: ${p.name}`;
    renderFavoritePickerCards();
  } catch (err) {
    status.textContent = 'No se encontró ese Pokémon.';
    grid.innerHTML = '<div class="col-span-full py-10 text-center text-gray-400">Prueba con otro nombre o ID.</div>';
  }
}

function renderFavoritePickerPager(total) {
  const pager = document.getElementById('favorite-picker-pager');
  const page = Math.floor(FavoritesState.addOffset / FavoritesState.addLimit) + 1;
  const totalPages = Math.max(1, Math.ceil(total / FavoritesState.addLimit));
  pager.innerHTML = `
    <button id="favorite-picker-prev" type="button" ${FavoritesState.addOffset === 0 ? 'disabled' : ''}
            class="rounded-lg border border-gray-200 px-3 py-2 text-sm disabled:opacity-40"
            aria-label="Página anterior"><i class="fa-solid fa-chevron-left" aria-hidden="true"></i></button>
    <label class="text-sm text-gray-500">Página
      <input id="favorite-picker-page" type="number" min="1" max="${totalPages}" value="${page}" class="mx-1 w-16 rounded-lg border border-gray-200 px-2 py-1 text-center" />
      de ${totalPages}
    </label>
    <button id="favorite-picker-next" type="button" ${page >= totalPages ? 'disabled' : ''}
            class="rounded-lg border border-gray-200 px-3 py-2 text-sm disabled:opacity-40"
            aria-label="Página siguiente"><i class="fa-solid fa-chevron-right" aria-hidden="true"></i></button>
  `;
  document.getElementById('favorite-picker-prev').addEventListener('click', () => {
    FavoritesState.addOffset = Math.max(0, FavoritesState.addOffset - FavoritesState.addLimit);
    loadFavoritePickerPage();
  });
  document.getElementById('favorite-picker-next').addEventListener('click', () => {
    FavoritesState.addOffset += FavoritesState.addLimit;
    loadFavoritePickerPage();
  });
  document.getElementById('favorite-picker-page').addEventListener('change', e => {
    const requested = Math.max(1, Math.min(totalPages, Number(e.target.value) || 1));
    FavoritesState.addOffset = (requested - 1) * FavoritesState.addLimit;
    loadFavoritePickerPage();
  });
}

async function addFavoriteFromPicker(id, button) {
  try {
    await API.addFavorite(id, false);
    await refreshFavorites();
    button.disabled = true;
    button.textContent = 'Ya añadido';
    button.className = 'mt-3 w-full rounded-lg bg-gray-200 text-gray-500 py-2 text-xs font-semibold';
    await loadFavorites(document.getElementById('app'));
  } catch (err) { toast(err.message, 'error'); }
}
