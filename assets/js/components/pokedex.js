const PokedexState = {
  items: [],
  offset: 0,
  limit: 10,
  selected: null,
  filterType: null,
  search: '',
};

const TYPE_FILTERS = ['Todos','Fuego','Agua','Planta','Eléctrico','Dragón','Fantasma'];
const TYPE_MAP = {
  normal:'normal', fire:'Fuego', water:'Agua', electric:'Eléctrico',
  grass:'Planta', ice:'Hielo', fighting:'Lucha', poison:'Veneno',
  ground:'Tierra', flying:'Volador', psychic:'Psíquico', bug:'Bicho',
  rock:'Roca', ghost:'Fantasma', dragon:'Dragón', dark:'Siniestro',
  steel:'Acero', fairy:'Hada'
};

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
    <section class="mb-4 flex items-center gap-2 overflow-x-auto pb-1" aria-label="Filtrar Pokémon por tipo">
      <div id="filter-chips" class="flex gap-2">
        ${TYPE_FILTERS.map(f => `
          <button data-type="${f}" class="filter-chip whitespace-nowrap px-3 py-1.5 rounded-full text-xs font-semibold border transition
            ${f === 'Todos' ? 'bg-navy text-white border-navy' : 'bg-white text-gray-600 border-gray-200 hover:border-gray-300'}">
            ${f}
          </button>
        `).join('')}
      </div>
      <button id="clear-filters" class="ml-auto text-primary text-xs font-semibold whitespace-nowrap px-2">Limpiar</button>
    </section>

    <div class="pokedex-layout">
      <div class="min-w-0">
        <div id="pokemon-grid" class="pokemon-grid"></div>
        <div id="pager" class="flex items-center justify-center gap-2 mt-6"></div>
      </div>
      <aside id="detail-panel" class="detail-panel">
        <div class="bg-white rounded-lg p-5 border border-gray-200 text-center text-gray-400">
          <i class="fa-solid fa-hand-pointer text-xl mb-2"></i>
          <p class="text-sm">Selecciona un Pokémon para ver sus estadísticas base</p>
        </div>
      </aside>
    </div>
  `;

  document.getElementById('clear-filters').addEventListener('click', () => {
    PokedexState.filterType = null;
    PokedexState.offset = 0;
    loadPokemons();
  });

  document.querySelectorAll('.filter-chip').forEach(btn => {
    btn.addEventListener('click', () => {
      PokedexState.filterType = btn.dataset.type === 'Todos' ? null : btn.dataset.type;
      PokedexState.offset = 0;
      document.querySelectorAll('.filter-chip').forEach(b => {
        b.classList.remove('bg-navy','text-white','border-navy');
        b.classList.add('bg-white','text-gray-600','border-gray-200');
      });
      btn.classList.remove('bg-white','text-gray-600','border-gray-200');
      btn.classList.add('bg-navy','text-white','border-navy');
      loadPokemons();
    });
  });

  await loadPokemons();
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

    let filtered = res;

    if (PokedexState.filterType) {
      filtered = filtered.filter(p =>
        (p.types || []).some(t => (TYPE_MAP[t.type?.name] || t.type?.name) === PokedexState.filterType)
      );
    }
    if (PokedexState.search) {
      const q = PokedexState.search.toLowerCase();
      filtered = filtered.filter(p => p.name.toLowerCase().includes(q));
    }

    PokedexState.items = filtered;
    renderGrid();
    renderPager(res.length === PokedexState.limit);

    if (!PokedexState.selected && PokedexState.items.length) {
      showDetail(PokedexState.items[0].pokemon_id);
    }
  } catch (err) {
    grid.innerHTML = `<div class="col-span-full text-red-500 text-center py-6">${err.message}</div>`;
  }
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