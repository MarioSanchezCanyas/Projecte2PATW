async function renderFavorites(app) {
  app.innerHTML = `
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
  `;

  const grid = document.getElementById('fav-grid');
  grid.innerHTML = '<div class="col-span-full text-center py-10 text-gray-600" role="status">Cargando favoritos…</div>';

  try {
    const favs = await API.listFavorites();
    if (!Array.isArray(favs)) throw new Error('El servicio de favoritos devolvió una respuesta no válida.');
    State.favoritesRaw = favs;
    State.favorites = new Set(favs.map(f => f.pokemon_id));
    await refreshFavorites();

    if (!favs.length) {
      grid.innerHTML = `<div class="col-span-full text-center py-16 text-gray-400">
        <i class="fa-regular fa-heart text-3xl mb-2"></i>
        <p>Todavía no tienes favoritos.</p>
      </div>`;
      return;
    }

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
  } catch (err) {
    grid.innerHTML = '<div class="col-span-full text-red-800 text-center py-6" role="alert"></div>';
    grid.firstElementChild.textContent = userFacingError(err, 'No se pudieron cargar los favoritos.');
  }
}