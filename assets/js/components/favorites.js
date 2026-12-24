const FavoritesState = {
  items: [],
  selected: null,
  addOffset: 0,
  addLimit: 20,
  addItems: [],
  addSearch: '',
};

async function renderFavorites(app) {
  app.innerHTML = `
<<<<<<< HEAD
    <section class="mb-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div>
        <p class="text-primary text-xs font-bold tracking-widest mb-1">TU COLECCIÓN</p>
        <h1 class="text-2xl md:text-3xl font-extrabold">Pokémon favoritos</h1>
        <p class="text-gray-500 text-sm mt-1">Consulta tus Pokémon y descubre nuevos para añadir.</p>
      </div>
      <button id="open-add-favorite" type="button"
              class="inline-flex items-center justify-center gap-2 rounded-xl bg-primary px-4 py-3 text-sm font-semibold text-white shadow-sm hover:bg-primary-dark">
        <i class="fa-solid fa-plus"></i> Añadir Pokémon favorito
      </button>
    </section>
    <div class="grid grid-cols-1 lg:grid-cols-3 gap-6">
      <div class="lg:col-span-2">
        <div id="fav-grid" class="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4"></div>
      </div>
      <aside id="fav-detail-panel" class="lg:block">
        <div class="rounded-2xl border border-gray-100 bg-white p-6 text-center text-gray-400 sticky top-24">
          <i class="fa-solid fa-hand-pointer text-2xl mb-2"></i>
          <p class="text-sm">Selecciona un Pokémon para ver sus datos</p>
        </div>
      </aside>
    </div>
=======
    <section class="mb-4">
      <p class="text-primary text-xs font-bold tracking-widest mb-1">TU COLECCIÓN</p>
      <h1 class="text-2xl md:text-3xl font-extrabold">Pokémon favoritos</h1>
    </section>
    <div class="mb-4 relative max-w-sm">
      <i class="fa-solid fa-magnifying-glass absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 text-sm"></i>
      <label for="fav-search" class="sr-only">Buscar Pokémon favoritos por nombre</label>
      <input id="fav-search" type="search" aria-controls="fav-grid" placeholder="Buscar Pokémon por nombre..."
             class="w-full pl-9 pr-3 py-2.5 rounded-lg bg-white border border-gray-200 text-sm focus:outline-none focus:ring-2 focus:ring-primary/30" />
    </div>
    <div id="fav-grid" class="favorites-grid" aria-live="polite"></div>
    <nav id="fav-pager" class="flex items-center justify-center gap-2 mt-6" aria-label="Páginas de favoritos"></nav>
>>>>>>> pere
  `;

  document.getElementById('open-add-favorite').addEventListener('click', openFavoritePicker);
  await loadFavorites(app);
}

async function loadFavorites(app) {
  const grid = document.getElementById('fav-grid');
  grid.innerHTML = '<div class="col-span-full text-center py-10 text-gray-600" role="status">Cargando favoritos…</div>';

  try {
    const favs = await API.listFavorites();
<<<<<<< HEAD
    FavoritesState.items = favs || [];
    State.favoritesRaw = favs || [];
    State.favorites = new Set((favs || []).map(f => f.pokemon_id));
=======
    if (!Array.isArray(favs)) throw new Error('El servicio de favoritos devolvió una respuesta no válida.');
    State.favoritesRaw = favs;
    State.favorites = new Set(favs.map(f => f.pokemon_id));
    await refreshFavorites();
>>>>>>> pere

    if (!FavoritesState.items.length) {
      grid.innerHTML = `<div class="col-span-full rounded-2xl border border-dashed border-gray-300 py-16 text-center text-gray-400">
        <i class="fa-regular fa-heart text-3xl mb-3"></i>
        <p class="font-semibold text-gray-600">Todavía no tienes favoritos.</p>
        <button id="empty-add-favorite" type="button" class="mt-4 text-sm font-semibold text-primary">Añadir tu primer Pokémon</button>
      </div>`;
      document.getElementById('empty-add-favorite')?.addEventListener('click', openFavoritePicker);
      return;
    }

<<<<<<< HEAD
    renderFavoriteGrid(app);
=======
    let page = 1;
    const pageSize = 10;

    function renderPage() {
      const query = document.getElementById('fav-search').value.trim().toLowerCase();
      const filtered = query
        ? favs.filter(f => (f.pokemon_cache?.name || '').toLowerCase().includes(query))
        : favs;
      const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
      page = Math.min(page, totalPages);
      const visible = filtered.slice((page - 1) * pageSize, page * pageSize);

      grid.innerHTML = visible.length ? visible.map(f => {
        const p = f.pokemon_cache || {};
        return `
          <div class="bg-white rounded-lg p-3 border border-gray-200">
            <div class="flex items-start justify-between">
              <span class="text-[11px] text-gray-400 font-semibold">#${String(f.pokemon_id).padStart(4,'0')}</span>
              <button type="button" class="fav-btn active" data-unfav="${f.pokemon_id}" aria-pressed="true"
                      aria-label="Quitar a ${p.name || 'este Pokémon'} de favoritos">
                <i class="fa-solid fa-heart"></i>
              </button>
            </div>
            <img src="${p.sprite_default || ''}" alt="${p.name || ''}" class="w-20 h-20 object-contain mx-auto my-2" />
            <p class="font-semibold capitalize text-sm text-gray-800">${p.name || 'Pokémon'}</p>
            <div class="flex flex-wrap gap-1 mt-2">${renderTypeBadges(p.types)}</div>
          </div>
        `;
      }).join('') : '<div class="col-span-full text-center py-10 text-gray-400">No hay favoritos que coincidan.</div>';

      grid.querySelectorAll('[data-unfav]').forEach(btn => {
        btn.addEventListener('click', async () => {
          try {
            await API.removeFavorite(Number(btn.dataset.unfav));
            await refreshFavorites();
            await renderFavorites(app);
          } catch (err) { toast(userFacingError(err, 'No se pudo quitar el favorito.'), 'error'); }
        });
      });

      const pager = document.getElementById('fav-pager');
      pager.innerHTML = `
        <button type="button" class="pager-btn" ${page === 1 ? 'disabled' : ''} data-fav-prev aria-label="Página anterior"><i class="fa-solid fa-chevron-left" aria-hidden="true"></i></button>
        ${Array.from({length: totalPages}, (_, i) => i + 1)
          .filter(value => value === 1 || value === totalPages || Math.abs(value - page) <= 2)
          .map(value => `<button type="button" class="pager-number ${value === page ? 'active' : ''}" data-fav-page="${value}"
            aria-label="Ir a la página ${value}" ${value === page ? 'aria-current="page"' : ''}>${value}</button>`).join('')}
        <button type="button" class="pager-btn" ${page === totalPages ? 'disabled' : ''} data-fav-next aria-label="Página siguiente"><i class="fa-solid fa-chevron-right" aria-hidden="true"></i></button>
      `;
      pager.querySelector('[data-fav-prev]')?.addEventListener('click', () => { page--; renderPage(); });
      pager.querySelector('[data-fav-next]')?.addEventListener('click', () => { page++; renderPage(); });
      pager.querySelectorAll('[data-fav-page]').forEach(button => button.addEventListener('click', () => { page = Number(button.dataset.favPage); renderPage(); }));
    }

    document.getElementById('fav-search').addEventListener('input', () => { page = 1; renderPage(); });
    renderPage();
>>>>>>> pere
  } catch (err) {
    grid.innerHTML = '<div class="col-span-full text-red-800 text-center py-6" role="alert"></div>';
    grid.firstElementChild.textContent = userFacingError(err, 'No se pudieron cargar los favoritos.');
  }
}

function renderFavoriteGrid(app) {
  const grid = document.getElementById('fav-grid');
  grid.innerHTML = FavoritesState.items.map(f => {
    const p = f.pokemon_cache || {};
    const selected = FavoritesState.selected === f.pokemon_id;
    return `
      <article class="poke-card cursor-move ${selected ? 'selected' : ''}" draggable="true" data-favorite-id="${f.pokemon_id}">
        <div class="flex items-start justify-between">
          <span class="text-xs text-gray-400 font-semibold">#${String(f.pokemon_id).padStart(4, '0')}</span>
          <button class="fav-btn active" data-unfavorite="${f.pokemon_id}" aria-label="Quitar de favoritos">
            <i class="fa-solid fa-heart"></i>
          </button>
        </div>
        <div class="flex justify-center py-3">
          <img src="${p.sprite_default || ''}" alt="${p.name || ''}" class="h-28 w-28 object-contain" loading="lazy" />
        </div>
        <p class="text-lg font-bold capitalize text-gray-800">${p.name || 'Pokémon'}</p>
        <div class="mt-2 flex flex-wrap gap-1">${renderTypeBadges(p.types)}</div>
      </article>
    `;
  }).join('');

  grid.querySelectorAll('[data-favorite-id]').forEach(card => {
    card.addEventListener('click', e => {
      if (e.target.closest('[data-unfavorite]')) return;
      showFavoriteDetail(Number(card.dataset.favoriteId));
    });
  });

  grid.querySelectorAll('[data-unfavorite]').forEach(button => {
    button.addEventListener('click', async e => {
      e.stopPropagation();
      try {
        await API.removeFavorite(Number(button.dataset.unfavorite));
        await refreshFavorites();
        FavoritesState.selected = null;
        document.getElementById('fav-detail-panel').innerHTML = '<div class="rounded-2xl border border-gray-100 bg-white p-6 text-center text-gray-400 sticky top-24"><p class="text-sm">Selecciona un Pokémon para ver sus datos</p></div>';
        await loadFavorites(app);
      } catch (err) { toast(err.message, 'error'); }
    });
  });

  attachFavoriteDragAndDrop(grid, app);
}

function attachFavoriteDragAndDrop(grid, app) {
  let draggedId = null;

  grid.querySelectorAll('[data-favorite-id]').forEach(card => {
    card.addEventListener('dragstart', event => {
      draggedId = Number(card.dataset.favoriteId);
      card.classList.add('opacity-50');
      event.dataTransfer.effectAllowed = 'move';
      event.dataTransfer.setData('text/plain', String(draggedId));
    });
    card.addEventListener('dragend', () => card.classList.remove('opacity-50'));
    card.addEventListener('dragover', event => {
      event.preventDefault();
      card.classList.add('ring-2', 'ring-primary/30');
    });
    card.addEventListener('dragleave', () => card.classList.remove('ring-2', 'ring-primary/30'));
    card.addEventListener('drop', async event => {
      event.preventDefault();
      card.classList.remove('ring-2', 'ring-primary/30');
      const targetId = Number(card.dataset.favoriteId);
      if (!draggedId || draggedId === targetId) return;

      const from = FavoritesState.items.findIndex(f => f.pokemon_id === draggedId);
      const to = FavoritesState.items.findIndex(f => f.pokemon_id === targetId);
      if (from < 0 || to < 0) return;

      const [moved] = FavoritesState.items.splice(from, 1);
      FavoritesState.items.splice(to, 0, moved);
      renderFavoriteGrid(app);
    });
  });
}

async function showFavoriteDetail(id) {
  const panel = document.getElementById('fav-detail-panel');
  FavoritesState.selected = id;
  renderFavoriteGrid(document.getElementById('app'));
  panel.innerHTML = '<div class="rounded-2xl border border-gray-100 bg-white p-6 text-center text-gray-400 sticky top-24">Cargando…</div>';

  try {
    const p = await API.getPokemon(id);
    const statLabels = {
      base_hp: 'HP', base_atk: 'Ataque', base_def: 'Defensa',
      base_spa: 'At. Esp.', base_spd: 'Def. Esp.', base_spe: 'Velocidad'
    };
    const favoriteIndex = FavoritesState.items.findIndex(favorite => favorite.pokemon_id === id);
    const previousFavorite = favoriteIndex > 0 ? FavoritesState.items[favoriteIndex - 1] : null;
    const nextFavorite = favoriteIndex >= 0 && favoriteIndex < FavoritesState.items.length - 1
      ? FavoritesState.items[favoriteIndex + 1]
      : null;
    panel.innerHTML = `
      <div class="bg-white rounded-2xl p-6 border border-gray-100 sticky top-24">
        <div class="flex items-center justify-between">
          <button id="favorite-detail-prev" type="button" ${previousFavorite ? '' : 'disabled'}
                  class="rounded-lg border border-gray-200 px-3 py-2 text-sm text-gray-600 hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-30"
                  aria-label="Favorito anterior">
            <i class="fa-solid fa-chevron-left"></i>
          </button>
          <span class="text-[11px] font-semibold text-gray-400">
            ${favoriteIndex + 1} de ${FavoritesState.items.length}
          </span>
          <button id="favorite-detail-next" type="button" ${nextFavorite ? '' : 'disabled'}
                  class="rounded-lg border border-gray-200 px-3 py-2 text-sm text-gray-600 hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-30"
                  aria-label="Favorito siguiente">
            <i class="fa-solid fa-chevron-right"></i>
          </button>
        </div>
        <button id="favorite-detail-remove" type="button" class="fav-btn active float-right mt-2" aria-label="Quitar de favoritos">
          <i class="fa-solid fa-heart"></i>
        </button>
        <img src="${p.sprite_default || ''}" alt="${p.name}" class="mx-auto h-36 w-36 object-contain" />
        <h2 class="mt-2 text-2xl font-extrabold capitalize text-center">${p.name}</h2>
        <div class="mt-2 flex flex-wrap justify-center gap-2">${renderTypeBadges(p.types, true)}</div>
        <div class="mt-3 flex justify-center gap-2 text-xs text-gray-500">
          <span>Altura: ${p.height == null ? '—' : `${(Number(p.height) / 10).toLocaleString('es-ES', { minimumFractionDigits: 1, maximumFractionDigits: 1 })} m`}</span>
          <span>·</span>
          <span>Peso: ${p.weight == null ? '—' : `${(Number(p.weight) / 10).toLocaleString('es-ES', { minimumFractionDigits: 1, maximumFractionDigits: 1 })} kg`}</span>
        </div>
        <p class="mt-6 mb-3 text-xs font-bold tracking-widest text-gray-500">ESTADÍSTICAS BASE</p>
        <div class="space-y-2">
          ${Object.entries(statLabels).map(([key, label]) => {
            const value = p[key] || 0;
            return `<div class="grid grid-cols-[70px_1fr_36px] items-center gap-2">
              <span class="text-xs text-gray-500">${label}</span>
              <div class="stat-bar"><div style="width:${Math.min(100, value / 180 * 100)}%"></div></div>
              <span class="text-xs font-semibold text-right">${value}</span>
            </div>`;
          }).join('')}
        </div>
      </div>
    `;
    document.getElementById('favorite-detail-prev')?.addEventListener('click', () => {
      if (previousFavorite) showFavoriteDetail(previousFavorite.pokemon_id);
    });
    document.getElementById('favorite-detail-next')?.addEventListener('click', () => {
      if (nextFavorite) showFavoriteDetail(nextFavorite.pokemon_id);
    });
    if (showFavoriteDetail.keyHandler) window.removeEventListener('keydown', showFavoriteDetail.keyHandler);
    showFavoriteDetail.keyHandler = event => {
      if (document.getElementById('favorite-picker-modal')) return;
      if (event.target?.matches('input, textarea, select')) return;
      if (event.key === 'ArrowLeft' && previousFavorite) showFavoriteDetail(previousFavorite.pokemon_id);
      if (event.key === 'ArrowRight' && nextFavorite) showFavoriteDetail(nextFavorite.pokemon_id);
    };
    window.addEventListener('keydown', showFavoriteDetail.keyHandler);
    document.getElementById('favorite-detail-remove').addEventListener('click', async () => {
      await API.removeFavorite(id);
      await refreshFavorites();
      FavoritesState.selected = null;
      await loadFavorites(document.getElementById('app'));
      panel.innerHTML = '<div class="rounded-2xl border border-gray-100 bg-white p-6 text-center text-gray-400 sticky top-24"><p class="text-sm">Selecciona un Pokémon para ver sus datos</p></div>';
    });
  } catch (err) {
    panel.innerHTML = `<div class="rounded-2xl bg-white p-6 text-sm text-red-500">${err.message}</div>`;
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
    FavoritesState.addItems = Array.isArray(res) ? res : [];
    renderFavoritePickerCards();
    renderFavoritePickerPager(res.length === FavoritesState.addLimit);
  } catch (err) {
    grid.innerHTML = `<div class="col-span-full text-center text-red-500">${err.message}</div>`;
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
        <img src="${p.sprite_default || ''}" alt="${p.name}" class="mx-auto h-20 w-20 object-contain" loading="lazy" />
        <p class="mt-1 truncate text-sm font-semibold capitalize">${p.name}</p>
        <button type="button" data-picker-favorite="${p.pokemon_id}" ${isFav ? 'disabled' : ''}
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

function renderFavoritePickerPager(hasMore) {
  const pager = document.getElementById('favorite-picker-pager');
  const page = Math.floor(FavoritesState.addOffset / FavoritesState.addLimit) + 1;
  pager.innerHTML = `
    <button id="favorite-picker-prev" type="button" ${FavoritesState.addOffset === 0 ? 'disabled' : ''}
            class="rounded-lg border border-gray-200 px-3 py-2 text-sm disabled:opacity-40"><i class="fa-solid fa-chevron-left"></i></button>
    <label class="text-sm text-gray-500">Página
      <input id="favorite-picker-page" type="number" min="1" value="${page}" class="mx-1 w-16 rounded-lg border border-gray-200 px-2 py-1 text-center" />
      de 52
    </label>
    <button id="favorite-picker-next" type="button" ${hasMore ? '' : 'disabled'}
            class="rounded-lg border border-gray-200 px-3 py-2 text-sm disabled:opacity-40"><i class="fa-solid fa-chevron-right"></i></button>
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
    const requested = Math.max(1, Math.min(52, Number(e.target.value) || 1));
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
