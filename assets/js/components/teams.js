// assets/js/components/teams.js

// ---------------------------------------------
// UTILIDAD: Modal de confirmación personalizado
// ---------------------------------------------
function showConfirm(title, message) {
  return new Promise((resolve) => {
    const wrap = document.createElement('div');
    wrap.className = 'fixed inset-0 bg-black/40 z-[60] flex items-center justify-center p-4 backdrop-blur-sm';
    wrap.innerHTML = `
      <div class="bg-white rounded-2xl p-6 w-full max-w-sm shadow-xl transform transition-all">
        <div class="flex items-center gap-3 mb-3 text-red-600">
          <div class="w-10 h-10 rounded-full bg-red-50 flex items-center justify-center shrink-0">
            <i class="fa-solid fa-triangle-exclamation text-lg"></i>
          </div>
          <h3 class="text-lg font-extrabold text-navy">${title}</h3>
        </div>
        <p class="text-gray-500 text-sm mb-6">${message}</p>
        <div class="flex gap-2 justify-end">
          <button id="btn-cancel" class="px-4 py-2 rounded-lg border border-gray-200 text-gray-600 font-semibold text-sm hover:bg-gray-50 transition">Cancelar</button>
          <button id="btn-confirm" class="px-4 py-2 rounded-lg bg-primary hover:bg-primary-dark text-white font-semibold text-sm transition">Sí, continuar</button>
        </div>
      </div>
    `;
    document.body.appendChild(wrap);

    wrap.querySelector('#btn-cancel').onclick = () => { wrap.remove(); resolve(false); };
    wrap.querySelector('#btn-confirm').onclick = () => { wrap.remove(); resolve(true); };
  });
}

// ---------------------------------------------
// VISTA PRINCIPAL DE EQUIPOS
// ---------------------------------------------
async function renderTeams(app) {
  app.innerHTML = `
    <section class="mb-6 text-center">
      <div>
        <p class="text-primary text-xs font-bold tracking-widest mb-1">CENTRO DE ESTRATEGIA</p>
        <h1 class="text-2xl md:text-3xl font-extrabold">Mis Equipos</h1>
        <p class="text-gray-500 text-sm mt-1">Crea, configura y prepara tus equipos para competir.</p>
      </div>
      <button type="button" id="new-team" class="mt-4 rounded-lg bg-primary px-4 py-2.5 font-semibold text-white transition hover:bg-primary-dark">
        <i class="fa-solid fa-plus mr-1"></i> Crear nuevo equipo
      </button>
    </section>
    <div id="teams-grid" class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4"></div>
  `;

  document.getElementById('new-team').addEventListener('click', () => openCreateTeamModal(app));
  await loadTeams(app);
}

async function loadTeams(app) {
  const grid = document.getElementById('teams-grid');
  grid.innerHTML = '<div class="col-span-full text-center py-10 text-gray-600" role="status" aria-live="polite">Cargando equipos…</div>';
  try {
    const teams = await API.listTeams();
    if (!Array.isArray(teams)) throw new Error('El servicio de equipos devolvió una respuesta no válida.');
    if (!teams.length) {
      grid.innerHTML = `
        <button type="button" class="w-full bg-white rounded-2xl border-2 border-dashed border-gray-300 p-10 text-center hover:border-primary/40 transition" id="empty-create">
          <div class="w-12 h-12 rounded-full bg-red-50 text-primary mx-auto flex items-center justify-center mb-3">
            <i class="fa-solid fa-plus" aria-hidden="true"></i>
          </div>
          <p class="font-semibold">Crear un nuevo equipo</p>
          <p class="text-xs text-gray-500 mt-1">Elige un formato o simplemente añade Pokémon</p>
        </button>`;
      document.getElementById('empty-create').addEventListener('click', () => openCreateTeamModal(app));
      return;
    }

    grid.innerHTML = teams.map(t => renderTeamCard(t)).join('') + `
      <button type="button" class="bg-white rounded-2xl border-2 border-dashed border-gray-300 p-6 flex flex-col items-center justify-center text-center hover:border-primary/40 transition min-h-[220px]" id="empty-create">
        <div class="w-12 h-12 rounded-full bg-red-50 text-primary mx-auto flex items-center justify-center mb-3">
          <i class="fa-solid fa-plus" aria-hidden="true"></i>
        </div>
        <p class="font-semibold text-sm">Crear un nuevo equipo</p>
        <p class="text-xs text-gray-500 mt-1">Elige un formato o simplemente añade Pokémon</p>
      </button>
    `;
    document.getElementById('empty-create').addEventListener('click', () => openCreateTeamModal(app));

    grid.querySelectorAll('[data-team-view]').forEach(el => {
      el.addEventListener('click', () => openTeamDetail(el.dataset.teamView));
    });

  } catch (err) {
    grid.innerHTML = '<div class="col-span-full text-red-800 text-center py-6" role="alert"></div>';
    grid.firstElementChild.textContent = userFacingError(err, 'No se pudieron cargar los equipos.');
  }
}

function renderTeamCard(t) {
  const members = t.members || [];
  const slots = [];
  
  for (let i = 0; i < t.max_size; i++) {
    const m = members.find(x => x.slot === i + 1);
    if (m && m.pokemon_cache) {
      const sprite = m.is_shiny ? (m.pokemon_cache.sprite_shiny || m.pokemon_cache.sprite_default) : m.pokemon_cache.sprite_default;
      slots.push(`<div class="slot filled" aria-label="${escapeHtml(m.pokemon_cache.name)}"><img src="${escapeHtml(sprite || '')}" alt="" class="w-full h-full object-contain" /></div>`);
    } else {
      slots.push(`
        <div class="slot slot-empty" aria-label="Plaza ${i + 1} vacía">
          <i class="fa-solid fa-plus" aria-hidden="true"></i>
        </div>
      `);
    }
  }

  return `
    <div class="bg-white rounded-2xl p-5 border border-gray-100">
      <div class="flex items-start justify-between mb-3">
        <div class="w-9 h-9 rounded-full bg-blue-50 text-blue-500 flex items-center justify-center">
          <i class="fa-solid fa-shield-halved"></i>
        </div>
      </div>
      <h3 class="font-bold text-lg">${escapeHtml(t.name)}</h3>
      <p class="text-xs text-gray-500 mt-0.5">${members.length}/${t.max_size} · Nivel 50</p>
      <div class="flex flex-wrap gap-2 mt-3">${slots.join('')}</div>
      <div class="flex items-center justify-between mt-4 pt-3 border-t border-gray-100">
        <span class="text-xs text-gray-500">${members.length} / ${t.max_size} Pokémon</span>
        <button type="button" data-team-view="${escapeHtml(t.id)}" aria-label="Ver equipo ${escapeHtml(t.name)}" class="text-primary text-sm font-semibold hover:underline">Ver equipo <i class="fa-solid fa-chevron-right text-[10px]" aria-hidden="true"></i></button>
      </div>
    </div>
  `;
}

function openRenameTeamModal(team, onSaved) {
  const wrap = document.createElement('div');
  wrap.className = 'fixed inset-0 bg-black/40 z-50 flex items-center justify-center p-4';
  wrap.innerHTML = `
    <div class="bg-white rounded-2xl p-6 w-full max-w-md">
      <h2 id="rename-team-title" class="text-xl font-extrabold mb-4">Editar nombre del equipo</h2>
      <form id="rename-team-form" class="space-y-4">
        <div>
          <label for="rename-team-name" class="block text-xs font-semibold text-gray-600 mb-1">Nombre del equipo</label>
          <input id="rename-team-name" name="name" required minlength="1" maxlength="50" value="${escapeHtml(team.name)}"
                 aria-describedby="team-name-help"
                 class="w-full px-3 py-2.5 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary/30" />
          <p id="team-name-help" class="mt-1 text-xs text-gray-600">Escribe entre 1 y 50 caracteres.</p>
        </div>
        <div class="flex gap-2 pt-2">
          <button type="button" data-cancel class="flex-1 px-4 py-2.5 rounded-lg border border-gray-200 font-semibold text-sm">Cancelar</button>
          <button type="submit" class="flex-1 bg-primary hover:bg-primary-dark text-white font-semibold py-2.5 rounded-lg text-sm">Guardar</button>
        </div>
      </form>
    </div>
  `;
  const closeModal = activateAccessibleDialog(wrap, '#rename-team-name');
  wrap.querySelector('[data-cancel]').onclick = () => closeModal();
  wrap.querySelector('#rename-team-form').onsubmit = async (event) => {
    event.preventDefault();
    const nameInput = wrap.querySelector('#rename-team-name');
    const name = nameInput.value.trim();
    if (!name) {
      nameInput.setCustomValidity('Escribe un nombre para el equipo.');
      nameInput.reportValidity();
      return;
    }
    nameInput.setCustomValidity('');
    try {
      await API.updateTeam({ id: team.id, name });
      closeModal(false);
      toast('Nombre del equipo actualizado');
      if (typeof onSaved === 'function') await onSaved();
    } catch (err) { toast(userFacingError(err, 'No se pudo guardar el nombre del equipo.'), 'error'); }
  };
  wrap.querySelector('#rename-team-name').addEventListener('input', event => event.currentTarget.setCustomValidity(''));
}

function escapeHtml(s = '') {
  return String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
}

function safeImageUrl(value) {
  if (typeof value !== 'string' || value.trim() === '') return '';
  try {
    const url = new URL(value);
    return url.protocol === 'https:' ? url.href : '';
  } catch {
    return '';
  }
}

// ---------- Modales ----------

function openCreateTeamModal(app) {
  const wrap = document.createElement('div');
  wrap.className = 'fixed inset-0 bg-black/40 z-50 flex items-center justify-center p-4';
  wrap.innerHTML = `
    <div class="bg-white rounded-2xl p-6 w-full max-w-md">
      <h2 id="create-team-title" class="text-xl font-extrabold mb-4">Crear nuevo equipo</h2>
      <form id="create-team-form" class="space-y-4">
        <div>
          <label for="create-team-name" class="block text-xs font-semibold text-gray-600 mb-1">Nombre del equipo</label>
          <input id="create-team-name" name="name" required minlength="1" maxlength="50" placeholder="Ej: VGC Dobles"
                 aria-describedby="create-team-name-help"
                 class="w-full px-3 py-2.5 border border-gray-200 rounded-lg text-sm" />
          <p id="create-team-name-help" class="mt-1 text-xs text-gray-600">Escribe entre 1 y 50 caracteres.</p>
        </div>
        <div>
          <label for="create-team-size" class="block text-xs font-semibold text-gray-600 mb-1">Tamaño máximo</label>
          <select id="create-team-size" name="max_size" class="w-full px-3 py-2.5 border border-gray-200 rounded-lg text-sm">
            <option value="3">3 (Dobles)</option>
            <option value="4">4</option>
            <option value="6" selected>6 (Singles)</option>
          </select>
        </div>
        <div class="flex gap-2 pt-2">
          <button type="button" data-cancel class="flex-1 px-4 py-2.5 rounded-lg border border-gray-200 font-semibold text-sm">Cancelar</button>
          <button type="submit" class="flex-1 bg-primary hover:bg-primary-dark text-white font-semibold py-2.5 rounded-lg text-sm">Crear</button>
        </div>
      </form>
    </div>
  `;
  const closeModal = activateAccessibleDialog(wrap, '#create-team-name');
  wrap.querySelector('[data-cancel]').onclick = () => closeModal();
  wrap.querySelector('#create-team-form').onsubmit = async (e) => {
    e.preventDefault();
    const nameInput = wrap.querySelector('#create-team-name');
    const name = nameInput.value.trim();
    if (!name) {
      nameInput.setCustomValidity('Escribe un nombre para el equipo.');
      nameInput.reportValidity();
      return;
    }
    nameInput.setCustomValidity('');
    try {
      await API.createTeam(name, Number(new FormData(e.target).get('max_size')));
      closeModal(false);
      toast('Equipo creado');
      await loadTeams(app);
    } catch (err) { toast(userFacingError(err, 'No se pudo crear el equipo.'), 'error'); }
  };
  wrap.querySelector('#create-team-name').addEventListener('input', event => event.currentTarget.setCustomValidity(''));
}

async function openTeamDetail(teamId) {
  location.hash = '#/team?id=' + teamId;
}

function formatMoveName(move) {
  return String(move || '').split('-').map(part => part.charAt(0).toUpperCase() + part.slice(1)).join(' ');
}

function renderNatureName(nature) {
  if (!nature?.name) return 'Sin naturaleza';
  const statNames = {
    hp: 'HP', attack: 'ATK', atk: 'ATK', ataque: 'ATK',
    defense: 'DEF', def: 'DEF', defensa: 'DEF',
    'special-attack': 'SpA', spa: 'SpA', 'ataque especial': 'SpA',
    'special-defense': 'SpD', spd: 'SpD', 'defensa especial': 'SpD',
    speed: 'Spe', spe: 'Spe', velocidad: 'Spe',
  };
  const name = nature.name.charAt(0).toUpperCase() + nature.name.slice(1);
  const formatStat = value => {
    const raw = String(value || '').trim();
    if (!raw || /^(neutral|neutra|none)$/i.test(raw)) return null;
    const normalized = raw.replace(/^[+-]/, '').toLowerCase();
    return statNames[normalized] || raw.replace(/^[+-]/, '');
  };
  const increased = formatStat(nature.increased_stat);
  const decreased = formatStat(nature.decreased_stat);
  if (!increased && !decreased) return name;
  return `${name} (${increased ? `+${increased}` : ''}${increased && decreased ? ', ' : ''}${decreased ? `-${decreased}` : ''})`;
}

async function renderTeamDetail(app, teamId, editMode = false) {
  app.innerHTML = '<div class="text-center py-10 text-gray-600" role="status" aria-live="polite">Cargando equipo…</div>';

  try {
    const team = await API.getTeam(teamId);
    app.innerHTML = `
      <a href="#/teams" class="text-sm text-gray-600 hover:text-primary mb-4 inline-block"><i class="fa-solid fa-chevron-left mr-1" aria-hidden="true"></i> Volver</a>
      <section class="mb-6 flex flex-col md:flex-row md:items-center md:justify-between gap-3">
        <div>
          <h1 class="text-2xl md:text-3xl font-extrabold">${escapeHtml(team.name)}</h1>
          <p class="text-gray-500 text-sm">${(team.members || []).length}/${team.max_size} Pokémon · ${editMode ? 'Modo edición' : 'Solo lectura'}</p>
        </div>
        <div class="flex flex-wrap gap-2">
          ${editMode ? `
            <button type="button" id="leave-edit-mode" class="px-3 py-2 rounded-lg border border-gray-200 text-gray-700 text-sm font-semibold hover:bg-gray-50">Terminar edición</button>
            <button type="button" id="rename-team" class="px-3 py-2 rounded-lg border border-gray-200 text-gray-700 text-sm font-semibold hover:bg-gray-50"><i class="fa-solid fa-pencil mr-1" aria-hidden="true"></i>Renombrar</button>
            <button type="button" id="delete-team" aria-label="Eliminar equipo ${escapeHtml(team.name)}" class="px-3 py-2 rounded-lg border border-red-200 text-red-700 text-sm font-semibold hover:bg-red-50">Eliminar</button>
          ` : `
            <button type="button" id="enter-edit-mode" class="px-3 py-2 rounded-lg bg-primary text-white text-sm font-semibold hover:bg-primary-dark"><i class="fa-solid fa-pencil mr-1" aria-hidden="true"></i>Editar equipo</button>
          `}
        </div>
      </section>
      <div class="grid grid-cols-1 md:grid-cols-2 gap-4" id="team-members"></div>
    `;

    if (editMode) {
      document.getElementById('leave-edit-mode').addEventListener('click', () => renderTeamDetail(app, teamId, false));
      document.getElementById('rename-team').addEventListener('click', () => {
        openRenameTeamModal(team, () => renderTeamDetail(app, teamId, true));
      });
    } else {
      document.getElementById('enter-edit-mode').addEventListener('click', () => renderTeamDetail(app, teamId, true));
    }

    const membersEl = document.getElementById('team-members');
    const slots = [];
    for (let i = 1; i <= team.max_size; i++) {
      slots.push(team.members.find(m => m.slot === i) || null);
    }

    membersEl.innerHTML = slots.map((m, idx) => {
      if (!m) {
        const content = `<div class="slot mb-2">${editMode ? '<i class="fa-solid fa-plus" aria-hidden="true"></i>' : ''}</div>
          <p class="text-sm">Plaza ${idx + 1} vacía</p>
          ${editMode ? '<span class="mt-3 text-primary text-xs font-semibold">Añadir Pokémon</span>' : ''}`;
        if (editMode) {
          return `<button type="button" data-add-slot="${idx + 1}" aria-label="Añadir un Pokémon a la plaza ${idx + 1}" class="bg-white rounded-2xl p-5 border-2 border-dashed border-gray-200 flex flex-col items-center justify-center text-gray-600 min-h-[140px] hover:bg-gray-50 hover:border-primary/50 transition-colors">${content}</button>`;
        }
        return `<div class="bg-white rounded-2xl p-5 border-2 border-dashed border-gray-200 flex flex-col items-center justify-center text-gray-600 min-h-[140px]">${content}</div>`;
      }

      const p = m.pokemon_cache || {};
      const stats = m.final_stats || {};
      const heldItem = m.items_cache || null;
      const heldItemImage = safeImageUrl(heldItem?.image);
      const moves = Array.isArray(m.moves) ? m.moves : [];
      const evs = [
        ['HP', m.ev_hp], ['Atk', m.ev_atk], ['Def', m.ev_def],
        ['SpA', m.ev_spa], ['SpD', m.ev_spd], ['Spe', m.ev_spe],
      ];
      const finalStats = [
        ['HP', stats.hp], ['Atk', stats.atk], ['Def', stats.def],
        ['SpA', stats.spa], ['SpD', stats.spd], ['Spe', stats.spe],
      ];
      const totalEvs = evs.reduce((sum, [, value]) => sum + (Number(value) || 0), 0);

      return `
        <article class="bg-white rounded-2xl p-4 border border-gray-100 relative">
          <div class="flex items-center gap-3">
            <img src="${escapeHtml(m.is_shiny ? (p.sprite_shiny || p.sprite_default || '') : (p.sprite_default || ''))}" alt="${escapeHtml(p.name || 'Pokémon')}" class="w-14 h-14 object-contain" />
            <div class="flex-1 min-w-0">
              <h2 class="font-bold capitalize truncate">${escapeHtml(p.name || 'Pokémon')}</h2>
              <div class="flex flex-wrap gap-1 mt-1">${renderTypeBadges(p.types)}</div>
            </div>
            ${editMode ? `
              <div class="flex items-center gap-1">
                <button type="button" data-configure-member="${escapeHtml(m.id)}" aria-label="Editar configuración de ${escapeHtml(p.name || 'este Pokémon')}" class="text-primary hover:bg-blue-50 p-2 rounded-lg"><i class="fa-solid fa-sliders" aria-hidden="true"></i></button>
                <button type="button" data-remove-member="${escapeHtml(m.id)}" aria-label="Quitar a ${escapeHtml(p.name || 'este Pokémon')} del equipo" class="text-red-700 hover:bg-red-50 p-2 rounded-lg"><i class="fa-solid fa-trash text-xs" aria-hidden="true"></i></button>
              </div>
            ` : ''}
          </div>
          <div class="team-member-layout mt-4">
            <section class="team-moveset rounded-xl border-2 p-4" aria-label="Moveset de ${escapeHtml(p.name || 'Pokémon')}">
              <h3 class="team-moveset-heading text-xs font-extrabold tracking-widest mb-3">MOVESET</h3>
              <ol class="grid grid-cols-1 gap-2">
                ${[0, 1, 2, 3].map(index => `
                  <li class="team-move-row flex items-center gap-3 rounded-lg px-3 py-2">
                    <span class="team-move-number flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-bold">${index + 1}</span>
                    <span class="text-sm font-bold">${moves[index] ? escapeHtml(formatMoveName(moves[index])) : '<span class="team-move-empty font-medium">Sin configurar</span>'}</span>
                  </li>
                `).join('')}
              </ol>
            </section>
            <div class="space-y-3">
              <section class="team-build-panel rounded-xl border border-gray-200 p-3">
                <h3 class="text-xs font-bold text-gray-500 uppercase tracking-wide">Naturaleza</h3>
                <p class="mt-1 text-sm font-extrabold text-navy">${escapeHtml(renderNatureName(m.natures))}</p>
              </section>
              <section class="team-build-panel rounded-xl border border-gray-200 p-3">
                <h3 class="text-xs font-bold text-gray-500 uppercase tracking-wide mb-2">EVs · ${totalEvs} / 510</h3>
                <div class="grid grid-cols-3 gap-x-2 gap-y-1">
                  ${evs.map(([label, value]) => `<div class="flex justify-between gap-1 text-xs"><span class="text-gray-500">${label}</span><strong>${Number(value) || 0}</strong></div>`).join('')}
                </div>
              </section>
              <section class="team-stats-panel rounded-xl border border-gray-200 p-3">
                <h3 class="text-xs font-bold text-gray-500 uppercase tracking-wide mb-2">Stats finales · Nv. ${Number(m.level) || 50}</h3>
                <div class="grid grid-cols-3 gap-x-2 gap-y-1">
                  ${finalStats.map(([label, value]) => `<div class="flex justify-between gap-1 text-xs"><span class="text-gray-500">${label}</span><strong>${value ?? '-'}</strong></div>`).join('')}
                </div>
              </section>
            </div>
          </div>
          ${heldItem ? `
            <div class="mt-3 flex items-start gap-3 rounded-lg bg-gray-50 p-3">
              ${heldItemImage
                ? `<img src="${escapeHtml(heldItemImage)}" alt="" class="h-9 w-9 shrink-0 object-contain" />`
                : '<span class="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white text-gray-400"><i class="fa-solid fa-box-open" aria-hidden="true"></i></span>'}
              <div class="min-w-0">
                <p class="text-sm font-semibold text-navy">${escapeHtml(heldItem.name || 'Objeto')}</p>
                <p class="mt-1 text-xs text-gray-600">${escapeHtml(heldItem.description || 'Descripción no disponible.')}</p>
              </div>
            </div>
          ` : ''}
        </article>
      `;
    }).join('');

    if (editMode) document.getElementById('delete-team').addEventListener('click', async () => {
      const confirmed = await showConfirm(
        'Eliminar equipo',
        `¿Estás seguro de que quieres eliminar el equipo "${escapeHtml(team.name)}"? Esta acción no se puede deshacer.`
      );
      if (!confirmed) return;

      try {
        await API.deleteTeam(teamId);
        toast('Equipo eliminado');
        Router.go('teams');
      } catch (err) { toast(userFacingError(err, 'No se pudo eliminar el equipo.'), 'error'); }
    });

    membersEl.querySelectorAll('[data-remove-member]').forEach(button => {
      button.addEventListener('click', async () => {
        if (!await showConfirm('Quitar Pokémon', '¿Quieres quitar este Pokémon del equipo?')) return;
        try {
          await API.removeMember(button.dataset.removeMember);
          await renderTeamDetail(app, teamId, true);
        } catch (err) { toast(userFacingError(err, 'No se pudo quitar el Pokémon del equipo.'), 'error'); }
      });
    });

    membersEl.querySelectorAll('[data-configure-member]').forEach(button => {
      button.addEventListener('click', () => {
        const member = team.members.find(item => String(item.id) === button.dataset.configureMember);
        if (member) openConfigMemberModal(teamId, Number(member.pokemon_id), Number(member.slot), member, () => renderTeamDetail(app, teamId, true));
      });
    });

    membersEl.querySelectorAll('[data-add-slot]').forEach(button => {
      button.addEventListener('click', () => pickPokemonForTeam(teamId, Number(button.dataset.addSlot), () => renderTeamDetail(app, teamId, true)));
    });
  } catch (err) {
    app.innerHTML = '<div class="text-red-800 text-center py-10" role="alert"></div>';
    app.firstElementChild.textContent = userFacingError(err, 'No se pudo cargar el equipo.');
  }
}

Router.register('team', async (app, query) => {
  const teamId = query.get('id');
  if (!teamId) return Router.go('teams');
  await renderTeamDetail(app, teamId);
});

// Modificado para aceptar un callback (onSaveCallback) que se ejecuta al guardar
async function pickPokemonForTeam(teamId, slot, onSaveCallback) {
  const wrap = document.createElement('div');
  wrap.className = 'fixed inset-0 bg-black/40 z-50 flex items-center justify-center p-4';
  wrap.innerHTML = `
    <div class="bg-white rounded-2xl p-5 w-full max-w-4xl max-h-[88vh] flex flex-col">
      <h2 id="pick-title" class="text-xl font-extrabold mb-3">Elige un Pokémon (plaza ${slot})</h2>
      <div class="relative mb-3">
        <i class="fa-solid fa-magnifying-glass absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 text-sm"></i>
        <label for="pick-search" class="sr-only">Buscar por nombre o número de Pokédex</label>
        <input id="pick-search" type="search" maxlength="100" autocomplete="off" aria-controls="pick-results"
               placeholder="Buscar por nombre o número..." class="w-full pl-9 pr-3 py-2.5 border border-gray-200 rounded-lg text-sm" />
      </div>
      <p id="pick-status" class="sr-only" role="status" aria-live="polite"></p>
      <div id="pick-results" class="overflow-y-auto pokemon-grid" aria-live="polite"></div>
      <nav id="pick-pager" class="flex flex-wrap items-center justify-center gap-2 mt-4" aria-label="Páginas de Pokémon"></nav>
      <button type="button" data-cancel class="mt-3 min-h-10 text-sm text-gray-600 hover:text-navy">Cancelar</button>
    </div>
  `;
  const closeModal = activateAccessibleDialog(wrap, '#pick-search');

  const results = wrap.querySelector('#pick-results');
  const pager = wrap.querySelector('#pick-pager');
  const status = wrap.querySelector('#pick-status');
  const search = wrap.querySelector('#pick-search');
  wrap.querySelector('[data-cancel]').onclick = () => closeModal();

  let page = 1;
  const pageSize = 10;
  let searchTimer;
  let requestId = 0;

  function bindPickerButtons() {
    results.querySelectorAll('[data-pick]').forEach(button => {
      button.onclick = () => {
        closeModal(false);
        openConfigMemberModal(teamId, Number(button.dataset.pick), slot, null, onSaveCallback);
      };
    });
  }

  function renderPickerPager(totalPages) {
    const pages = [...new Set([1, page - 1, page, page + 1, totalPages])]
      .filter(value => value >= 1 && value <= totalPages)
      .sort((a, b) => a - b);
    const visiblePages = [];
    pages.forEach((value, index) => {
      if (index && value - pages[index - 1] > 1) visiblePages.push('<span aria-hidden="true" class="px-1">…</span>');
      visiblePages.push(`<button type="button" class="pager-number ${page === value ? 'active' : ''}"
        data-pick-page="${value}" aria-label="Ir a la página ${value}" ${page === value ? 'aria-current="page"' : ''}>${value}</button>`);
    });
    pager.innerHTML = `
      <button type="button" class="pager-btn" ${page === 1 ? 'disabled' : ''} data-pick-prev aria-label="Página anterior"><i class="fa-solid fa-chevron-left" aria-hidden="true"></i></button>
      ${visiblePages.join('')}
      <button type="button" class="pager-btn" ${page === totalPages ? 'disabled' : ''} data-pick-next aria-label="Página siguiente"><i class="fa-solid fa-chevron-right" aria-hidden="true"></i></button>
      <label class="ml-2 text-sm text-gray-700" for="pick-page">Página</label>
      <input id="pick-page" type="number" min="1" max="${totalPages}" value="${page}" required inputmode="numeric"
             class="w-20 rounded-lg border border-gray-300 px-2 py-2 text-sm" aria-label="Número de página" />
      <span class="text-sm text-gray-700">de ${totalPages}</span>
      <button type="button" id="pick-go-page" class="rounded-lg border border-gray-300 px-3 py-2 text-sm font-semibold">Ir</button>
    `;
    pager.querySelector('[data-pick-prev]').addEventListener('click', () => { page--; loadPage(); });
    pager.querySelector('[data-pick-next]').addEventListener('click', () => { page++; loadPage(); });
    pager.querySelectorAll('[data-pick-page]').forEach(button => {
      button.addEventListener('click', () => { page = Number(button.dataset.pickPage); loadPage(); });
    });
    const pageInput = pager.querySelector('#pick-page');
    const goToPage = () => {
      if (!pageInput.reportValidity()) return;
      page = Number(pageInput.value);
      loadPage();
    };
    pager.querySelector('#pick-go-page').addEventListener('click', goToPage);
    pageInput.addEventListener('keydown', event => {
      if (event.key === 'Enter') goToPage();
    });
  }

  async function loadPage() {
    const currentRequest = ++requestId;
    const query = search.value.trim();
    results.innerHTML = '<div class="col-span-full text-center py-6 text-gray-600" role="status">Cargando Pokémon…</div>';
    status.textContent = 'Cargando Pokémon…';
    try {
      const offset = (page - 1) * pageSize;
      const response = query
        ? await API.searchPokemons(query, pageSize, offset)
        : await API.listPokemons(pageSize, offset);
      const list = response?.results;
      const total = Number(response?.total) || 0;
      if (currentRequest !== requestId) return;
      if (!Array.isArray(list)) throw new Error('El servicio no devolvió una lista válida de Pokémon.');
      const totalPages = Math.max(1, Math.ceil(total / pageSize));
      if (page > totalPages) {
        page = totalPages;
        return loadPage();
      }
      if (!list.length) {
        results.innerHTML = '<p class="col-span-full py-10 text-center text-gray-600">No se encontraron Pokémon. Prueba otro nombre o número.</p>';
        pager.innerHTML = '';
        status.textContent = 'No se encontraron Pokémon.';
        return;
      }
      results.innerHTML = list.map(p => `
        <button data-pick="${p.pokemon_id}" class="poke-card text-left">
          <div class="text-[11px] text-gray-400 font-semibold">#${String(p.pokemon_id).padStart(4,'0')}</div>
          <img src="${p.sprite_default || ''}" alt="${p.name}" class="w-20 h-20 object-contain mx-auto my-2" />
          <p class="font-semibold capitalize text-sm text-gray-800 truncate">${p.name}</p>
          <div class="flex flex-wrap gap-1 mt-2">${renderTypeBadges(p.types)}</div>
        </button>
      `).join('');
      bindPickerButtons();
      renderPickerPager(totalPages);
      status.textContent = `${total} Pokémon encontrados. Página ${page} de ${totalPages}.`;
    } catch (err) {
      if (currentRequest !== requestId) return;
      results.innerHTML = '<p class="col-span-full py-8 text-center text-red-800" role="alert"></p>';
      results.firstElementChild.textContent = userFacingError(err, 'No se pudieron cargar los Pokémon. Inténtalo de nuevo.');
      pager.innerHTML = '';
      status.textContent = 'No se pudieron cargar los Pokémon.';
    }
  }

  search.addEventListener('input', () => {
    clearTimeout(searchTimer);
    page = 1;
    requestId++;
    searchTimer = setTimeout(() => {
      loadPage();
    }, 300);
  });

  loadPage();
}

// ---------------------------------------------
// CONFIGURACIÓN COMPETITIVA
// ---------------------------------------------
async function openConfigMemberModal(teamId, pokemonId, slot, member = null, onSaved = null) {
  let natures;
  let items;
  let pokemon;
  let moves;
  try {
    [natures, items, pokemon, moves] = await Promise.all([
      API.natures(), API.items(), API.getPokemon(pokemonId), API.pokemonMoves(pokemonId)
    ]);
  } catch (error) {
    toast(userFacingError(error, 'No se pudo cargar la configuración del Pokémon.'), 'error');
    return;
  }
  if (!pokemon || !Array.isArray(natures) || natures.length === 0 || !Array.isArray(items) || !Array.isArray(moves)) {
    toast('No están disponibles los datos necesarios para configurar este Pokémon.', 'error');
    return;
  }

  const formattedNatures = natures.map(n => ({ ...n, label: renderNatureName(n) }));

  const wrap = document.createElement('div');
  wrap.className = 'fixed inset-0 bg-black/40 z-50 flex items-start justify-center p-4 overflow-y-auto';
  wrap.innerHTML = `
    <div class="bg-white rounded-2xl p-6 w-full max-w-2xl my-8">
      <div class="flex items-center gap-3 mb-4">
        <img src="${escapeHtml(pokemon.sprite_default || '')}" alt="" class="w-12 h-12" />
        <div>
          <h2 id="config-pokemon-title" class="text-xl font-extrabold capitalize">${escapeHtml(pokemon.name)}</h2>
          <p class="text-sm text-gray-600">Plaza ${slot} · Nivel 50</p>
        </div>
      </div>
      <form id="cfg-form" class="space-y-4">
        <div class="grid grid-cols-2 gap-3">
          <div>
            <label for="config-nature" class="block text-xs font-semibold text-gray-700 mb-1">Naturaleza</label>
            <select id="config-nature" name="nature_id" required class="w-full px-3 py-2 border border-gray-200 rounded-lg text-sm">
              ${formattedNatures.map(n => `<option value="${n.id}" ${Number(n.id) === Number(member?.nature_id) ? 'selected' : ''}>${escapeHtml(n.label)}</option>`).join('')}
            </select>
          </div>
          <div>
            <label for="item-search" class="block text-xs font-semibold text-gray-700 mb-1">Objeto</label>
            <div id="item-picker" class="relative">
              <input id="item-search" type="search" role="combobox" aria-autocomplete="list" aria-haspopup="listbox"
                     aria-expanded="false" aria-controls="item-options" autocomplete="off"
                     placeholder="Busca por nombre o descripción…"
                     class="w-full px-3 py-2 border border-gray-200 rounded-lg text-sm" />
              <input id="config-item" type="hidden" name="held_item_id" value="${escapeHtml(member?.held_item_id || '')}" />
              <div id="item-options" role="listbox" aria-label="Objetos equipables"
                   class="hidden absolute z-30 mt-1 max-h-64 w-full overflow-y-auto rounded-lg border border-gray-200 bg-white shadow-lg"></div>
              <div id="selected-item-preview" class="hidden mt-2 rounded-lg border border-gray-100 bg-gray-50 p-3" aria-live="polite"></div>
            </div>
          </div>
        </div>

        <section class="team-moveset rounded-xl border-2 p-4" aria-labelledby="config-moveset-title">
          <h3 id="config-moveset-title" class="team-moveset-heading text-sm font-extrabold tracking-wide mb-1">Moveset · hasta 4 movimientos</h3>
          <p class="text-xs mb-3">Elige movimientos disponibles para este Pokémon; no se pueden repetir.</p>
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
            ${[0, 1, 2, 3].map(index => `
              <div>
                <label for="config-move-${index + 1}" class="block text-xs font-semibold mb-1">Movimiento ${index + 1}</label>
                <select id="config-move-${index + 1}" name="moves" class="w-full px-3 py-2 border border-gray-200 rounded-lg text-sm">
                  <option value="">Sin configurar</option>
                  ${moves.map(move => `<option value="${escapeHtml(move)}" ${member?.moves?.[index] === move ? 'selected' : ''}>${escapeHtml(formatMoveName(move))}</option>`).join('')}
                </select>
              </div>
            `).join('')}
          </div>
          <p id="move-validation" class="mt-2 text-sm text-red-800" role="alert" aria-live="assertive"></p>
        </section>

        <div class="grid grid-cols-6 gap-2">
          ${['hp','atk','def','spa','spd','spe'].map(s => `
            <div class="text-center">
              <label for="iv-${s}" class="block text-xs text-gray-700 font-semibold uppercase">${s}</label>
              <input id="iv-${s}" name="iv_${s}" type="number" min="0" max="31" value="${member?.[`iv_${s}`] ?? 31}" required
                     aria-label="IV de ${s.toUpperCase()} (de 0 a 31)"
                     class="w-full mt-1 text-center px-1 py-1.5 border border-gray-300 rounded text-sm" />
              <input id="ev-${s}" name="ev_${s}" type="number" min="0" max="252" value="${member?.[`ev_${s}`] ?? 0}" required
                     aria-label="EV de ${s.toUpperCase()} (de 0 a 252)"
                     class="ev-input w-full mt-1 text-center px-1 py-1.5 border border-gray-300 rounded text-sm" />
            </div>
          `).join('')}
        </div>
        
        <div class="bg-gray-50 p-3 rounded-lg border border-gray-200 mt-2">
          <p class="text-xs text-gray-700 mb-1">IV: de 0 a 31 · EV: de 0 a 252 por estadística · máximo 510 EV en total.</p>
          <p class="text-sm font-bold text-primary" id="ev-total-display" tabindex="-1" aria-live="polite">Total de EV: 0 / 510</p>
          <p id="ev-validation" class="text-sm text-red-800 mt-1" role="alert" aria-live="assertive"></p>
        </div>

        <div class="flex gap-2 pt-2">
          <button type="button" data-cancel class="flex-1 min-h-11 px-4 py-2.5 rounded-lg border border-gray-300 font-semibold text-sm">Cancelar</button>
          <button type="submit" class="flex-1 min-h-11 bg-primary hover:bg-primary-dark text-white font-semibold py-2.5 rounded-lg text-sm">Guardar Pokémon</button>
        </div>
      </form>
    </div>
  `;
  const closeModal = activateAccessibleDialog(wrap, '#config-nature');
  wrap.querySelector('[data-cancel]').onclick = () => closeModal();

  const itemPicker = wrap.querySelector('#item-picker');
  const itemSearch = wrap.querySelector('#item-search');
  const itemIdInput = wrap.querySelector('#config-item');
  const itemOptions = wrap.querySelector('#item-options');
  const itemPreview = wrap.querySelector('#selected-item-preview');

  function closeItemOptions() {
    itemOptions.classList.add('hidden');
    itemSearch.setAttribute('aria-expanded', 'false');
  }

  function renderSelectedItem(item) {
    if (!item) {
      itemIdInput.value = '';
      itemSearch.value = '';
      itemPreview.classList.add('hidden');
      itemPreview.innerHTML = '';
      return;
    }

    itemIdInput.value = String(item.item_id);
    itemSearch.value = item.name || '';
    const image = safeImageUrl(item.image);
    itemPreview.innerHTML = `
      <div class="flex items-start gap-3">
        ${image
          ? `<img src="${escapeHtml(image)}" alt="" class="h-10 w-10 shrink-0 object-contain" />`
          : '<span class="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white text-gray-400"><i class="fa-solid fa-box-open" aria-hidden="true"></i></span>'}
        <div class="min-w-0">
          <p class="text-sm font-semibold text-navy">${escapeHtml(item.name || 'Objeto')}</p>
          <p class="mt-1 text-xs text-gray-600">${escapeHtml(item.description || 'Descripción no disponible.')}</p>
        </div>
      </div>
    `;
    itemPreview.classList.remove('hidden');
  }

  const selectedItem = member && items.find(item => Number(item.item_id) === Number(member.held_item_id));
  if (selectedItem) renderSelectedItem(selectedItem);

  function renderItemOptions(query = '') {
    const term = query.trim().toLowerCase();
    const filteredItems = items.filter(item =>
      `${item.name || ''} ${item.description || ''}`.toLowerCase().includes(term)
    );
    itemOptions.innerHTML = `
      <button type="button" role="option" aria-selected="false" data-item-choice=""
              class="flex w-full items-center gap-3 border-b border-gray-100 px-3 py-2 text-left text-sm hover:bg-gray-50">
        <span class="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-gray-50 text-gray-400">
          <i class="fa-solid fa-ban" aria-hidden="true"></i>
        </span>
        <span class="font-medium">Sin objeto</span>
      </button>
      ${filteredItems.map(item => {
        const image = safeImageUrl(item.image);
        return `
          <button type="button" role="option" aria-selected="false" data-item-choice="${escapeHtml(item.item_id)}"
                  class="flex w-full items-start gap-3 border-b border-gray-100 px-3 py-2 text-left hover:bg-gray-50">
            ${image
              ? `<img src="${escapeHtml(image)}" alt="" class="h-9 w-9 shrink-0 object-contain" />`
              : '<span class="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-gray-50 text-gray-400"><i class="fa-solid fa-box-open" aria-hidden="true"></i></span>'}
            <span class="min-w-0">
              <span class="block text-sm font-medium text-navy">${escapeHtml(item.name || 'Objeto')}</span>
              <span class="mt-0.5 block text-xs text-gray-600">${escapeHtml(item.description || 'Descripción disponible al seleccionar el objeto.')}</span>
            </span>
          </button>
        `;
      }).join('')}
      ${filteredItems.length ? '' : '<p class="px-3 py-2 text-sm text-gray-600">No se encontraron objetos.</p>'}
    `;
    itemOptions.classList.remove('hidden');
    itemSearch.setAttribute('aria-expanded', 'true');

    itemOptions.querySelectorAll('[data-item-choice]').forEach(button => {
      button.addEventListener('click', async () => {
        const item = items.find(candidate => String(candidate.item_id) === button.dataset.itemChoice);
        if (!item) {
          renderSelectedItem(null);
          closeItemOptions();
          return;
        }

        renderSelectedItem(item);
        closeItemOptions();
        if (safeImageUrl(item.image) && item.description) return;

        try {
          const details = await API.getItem(item.item_id);
          if (itemIdInput.value !== String(item.item_id)) return;
          Object.assign(item, details);
          renderSelectedItem(item);
        } catch (error) {
          toast(userFacingError(error, 'No se pudo cargar la imagen o descripción del objeto.'), 'error');
        }
      });
    });
  }

  itemSearch.addEventListener('focus', () => {
    renderItemOptions(itemIdInput.value ? '' : itemSearch.value);
  });
  itemSearch.addEventListener('input', () => {
    itemIdInput.value = '';
    itemPreview.classList.add('hidden');
    renderItemOptions(itemSearch.value);
  });
  itemSearch.addEventListener('keydown', event => {
    if (event.key === 'Escape') {
      closeItemOptions();
      return;
    }
    if (event.key === 'ArrowDown') {
      if (itemOptions.classList.contains('hidden')) renderItemOptions(itemSearch.value);
      itemOptions.querySelector('[data-item-choice]:not([data-item-choice=""])')?.focus();
    }
    if (event.key === 'Enter' && !itemOptions.classList.contains('hidden')) {
      const firstMatch = itemOptions.querySelector('[data-item-choice]:not([data-item-choice=""])');
      if (firstMatch) {
        event.preventDefault();
        firstMatch.click();
      }
    }
  });
  wrap.addEventListener('click', event => {
    if (!itemPicker.contains(event.target)) closeItemOptions();
  });

  const evInputs = wrap.querySelectorAll('.ev-input');
  const ivInputs = wrap.querySelectorAll('input[name^="iv_"]');
  const totalDisplay = wrap.querySelector('#ev-total-display');
  const evValidation = wrap.querySelector('#ev-validation');
  const moveInputs = [...wrap.querySelectorAll('select[name="moves"]')];
  const moveValidation = wrap.querySelector('#move-validation');

  function updateEvTotal() {
    const total = [...evInputs].reduce((sum, input) => sum + (Number(input.value) || 0), 0);
    totalDisplay.textContent = `Total de EV: ${total} / 510`;
    if (total === 510) {
      totalDisplay.classList.replace('text-primary', 'text-green-600');
    } else {
      totalDisplay.classList.replace('text-green-600', 'text-primary');
    }
    const invalidInput = [...evInputs].find(input => !input.validity.valid);
    evValidation.textContent = invalidInput
      ? `El EV de ${invalidInput.getAttribute('aria-label').replace(/^EV de | \(.*$/g, '')} debe estar entre 0 y 252.`
      : total > 510 ? 'La suma de EV no puede superar 510. Reduce alguno de los valores.' : '';
  }

  function setupInput(input, max, isEv) {
    input.addEventListener('input', () => {
      input.setCustomValidity('');
      if (input.value !== '') {
        const value = parseInt(input.value, 10) || 0;
        if (value < 0) input.value = '0';
        if (value > max) input.value = String(max);
      }
      if (isEv) updateEvTotal();
    });
    input.addEventListener('invalid', () => {
      input.setCustomValidity(input.validity.valueMissing
        ? (isEv ? 'Indica un valor de EV.' : 'Indica un valor de IV.')
        : (isEv ? 'El EV debe estar entre 0 y 252.' : 'El IV debe estar entre 0 y 31.'));
    });
    input.addEventListener('keydown', (e) => {
      if (['-', 'e', 'E', '+', '.'].includes(e.key)) e.preventDefault();
    });
  }

  evInputs.forEach(input => setupInput(input, 252, true));
  ivInputs.forEach(input => setupInput(input, 31, false));
  updateEvTotal();
  moveInputs.forEach(input => input.addEventListener('change', () => { moveValidation.textContent = ''; }));

  wrap.querySelector('#cfg-form').onsubmit = async (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    const invalidInput = e.target.querySelector('input:invalid');
    if (invalidInput) {
      invalidInput.reportValidity();
      return;
    }

    const selectedMoves = fd.getAll('moves').filter(Boolean);
    if (new Set(selectedMoves).size !== selectedMoves.length) {
      moveValidation.textContent = 'No puedes seleccionar el mismo movimiento más de una vez.';
      moveInputs.find(input => selectedMoves.filter(move => move === input.value).length > 1)?.focus();
      return;
    }

    const totalEv = [...evInputs].reduce((sum, input) => sum + (Number(input.value) || 0), 0);
    if (totalEv > 510) {
      evValidation.textContent = 'La suma de EV no puede superar 510. Reduce alguno de los valores.';
      totalDisplay.focus();
      return;
    }

    const payload = member
      ? { id: member.id }
      : { team_id: teamId, pokemon_id: pokemonId, slot, level: 50 };
    for (const [k, v] of fd.entries()) {
      if (k === 'moves') continue;
      payload[k] = v === '' ? null : (isNaN(Number(v)) ? v : Number(v));
    }
    payload.moves = selectedMoves;
    
    try {
      if (member) await API.updateMember(payload);
      else await API.addMember(payload);
      closeModal(false);
      toast(member ? 'Configuración del Pokémon actualizada' : 'Pokémon añadido al equipo');
      if (typeof onSaved === 'function') {
        await onSaved();
      } else if (location.hash.includes('#/team')) {
        Router.go('team', 'id=' + teamId);
      } else {
        await loadTeams(document.getElementById('app'));
      }
    } catch (err) { toast(userFacingError(err, 'No se pudo añadir el Pokémon al equipo.'), 'error'); }
  };
}

window.openAddPokemonToTeam = async function(pokemonId) {
  try {
    const teams = await API.listTeams();
    if (!teams.length) {
      toast('Primero crea un equipo para poder añadir este Pokémon.', 'error');
      return Router.go('teams');
    }
    const wrap = document.createElement('div');
    wrap.className = 'fixed inset-0 bg-black/40 z-50 flex items-center justify-center p-4';
    wrap.innerHTML = `
      <div class="bg-white rounded-2xl p-6 w-full max-w-md">
        <h2 id="choose-team-title" class="text-xl font-extrabold mb-4">Añadir a un equipo</h2>
        <div class="space-y-2">
          ${teams.map(t => `
            <button type="button" data-team="${t.id}" data-size="${t.max_size}"
                    ${((t.members || []).length >= t.max_size) ? 'disabled' : ''}
                    aria-label="${escapeHtml(t.name)}: ${(t.members || []).length} de ${t.max_size} Pokémon${((t.members || []).length >= t.max_size) ? ', equipo completo' : ''}"
                    class="w-full min-h-14 text-left px-4 py-3 rounded-lg border border-gray-300 hover:border-primary hover:bg-red-50 transition disabled:cursor-not-allowed disabled:opacity-60">
              <p class="font-semibold">${escapeHtml(t.name)}</p>
              <p class="text-sm text-gray-700">${(t.members||[]).length}/${t.max_size} Pokémon${((t.members || []).length >= t.max_size) ? ' · Equipo completo' : ''}</p>
            </button>
          `).join('')}
        </div>
        ${teams.every(t => (t.members || []).length >= t.max_size)
          ? '<p class="mt-3 text-sm text-gray-700" role="status">Todos tus equipos están completos. Amplía uno o crea otro para añadir Pokémon.</p>'
          : ''}
        <button type="button" data-cancel class="mt-4 min-h-10 text-sm text-gray-600 hover:text-navy">Cancelar</button>
      </div>`;
    const closeModal = activateAccessibleDialog(wrap, '[data-team]:not(:disabled)');
    wrap.querySelector('[data-cancel]').onclick = () => closeModal();
    wrap.querySelectorAll('[data-team]').forEach(b => {
      b.onclick = () => {
        closeModal(false);
        const team = teams.find(t => t.id === b.dataset.team);
        const used = new Set((team.members||[]).map(m => m.slot));
        let freeSlot = 0;
        for (let i = 1; i <= team.max_size; i++) if (!used.has(i)) { freeSlot = i; break; }
        if (!freeSlot) return toast(`Este equipo está completo (${team.max_size} plazas).`, 'error');
        openConfigMemberModal(team.id, pokemonId, freeSlot);
      };
    });
  } catch (err) { toast(userFacingError(err, 'No se pudieron cargar tus equipos.'), 'error'); }
};