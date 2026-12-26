// assets/js/components/teams.js
// Vista de equipos: renderiza el listado, el detalle competitivo y los
// diálogos usados para crear, configurar y reorganizar miembros.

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

async function confirmDeleteTeam(teamId, teamName, onDeleted) {
  const confirmed = await showConfirm(
    'Eliminar equipo',
    `¿Estás seguro de que quieres eliminar el equipo "${escapeHtml(teamName)}"? Esta acción no se puede deshacer.`
  );
  if (!confirmed) return;

  try {
    await API.deleteTeam(teamId);
    toast('Equipo eliminado');
    await onDeleted();
  } catch (err) {
    toast(userFacingError(err, 'No se pudo eliminar el equipo.'), 'error');
  }
}

// ---------------------------------------------
// VISTA PRINCIPAL DE EQUIPOS
// ---------------------------------------------
async function renderTeams(app) {
  app.innerHTML = `
    <section class="mb-6">
      <h1 class="sr-only">Mis Equipos</h1>
      ${Router.breadcrumb([{ label: 'Equipos' }])}
      <div>
        <p class="text-gray-500 text-sm mt-3">Crea, configura y prepara tus equipos para competir.</p>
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
    grid.querySelectorAll('[data-team-edit]').forEach(el => {
      el.addEventListener('click', () => openTeamDetail(el.dataset.teamEdit, true));
    });
    grid.querySelectorAll('[data-team-delete]').forEach(el => {
      el.addEventListener('click', () => {
        const team = teams.find(item => String(item.id) === el.dataset.teamDelete);
        if (team) confirmDeleteTeam(team.id, team.name, () => loadTeams(app));
      });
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
      <div class="mt-4 pt-3 border-t border-gray-100">
        <div class="mb-3 flex items-center justify-between gap-2">
          <span class="text-xs text-gray-500">${members.length} / ${t.max_size} Pokémon</span>
          <span class="text-xs text-gray-400">Nivel 50</span>
        </div>
        <div class="flex flex-wrap items-center gap-2">
          <button type="button" data-team-view="${escapeHtml(t.id)}" aria-label="Ver equipo ${escapeHtml(t.name)}" class="min-w-[5rem] flex-1 rounded-lg border border-gray-300 px-3 py-2 text-sm font-semibold text-gray-700 hover:bg-gray-50">Ver</button>
          <button type="button" data-team-edit="${escapeHtml(t.id)}" aria-label="Editar equipo ${escapeHtml(t.name)}" class="min-w-[5rem] flex-1 rounded-lg bg-primary px-3 py-2 text-sm font-semibold text-white hover:bg-primary-dark">Editar</button>
          <button type="button" data-team-delete="${escapeHtml(t.id)}" aria-label="Eliminar equipo ${escapeHtml(t.name)}" class="min-w-[5rem] flex-1 rounded-lg border border-red-200 px-3 py-2 text-sm font-semibold text-red-700 hover:bg-red-50">Eliminar</button>
        </div>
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
          <select id="create-team-size" name="max_size" class="form-select w-full px-3 py-2.5 border border-gray-200 rounded-lg text-sm">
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
  location.hash = '#/team?id=' + teamId + (arguments[1] ? '&edit=1' : '');
}

function renderNatureName(nature) {
  if (!nature?.name) return 'Sin naturaleza';
  const statNames = {
    hp: 'PS', attack: 'Ataque', atk: 'Ataque', ataque: 'Ataque',
    defense: 'Defensa', def: 'Defensa', defensa: 'Defensa',
    'special-attack': 'At. Esp.', spa: 'At. Esp.', 'ataque especial': 'At. Esp.',
    'special-defense': 'Def. Esp.', spd: 'Def. Esp.', 'defensa especial': 'Def. Esp.',
    speed: 'Velocidad', spe: 'Velocidad', velocidad: 'Velocidad',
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
      ${Router.breadcrumb([
        { label: 'Equipos', href: '#/teams' },
        { label: team.name }
      ])}
      <section class="mb-6 flex flex-col md:flex-row md:items-center md:justify-between gap-3">
        <div>
          <h1 class="sr-only">${escapeHtml(team.name)}</h1>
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
      <div class="grid grid-cols-1 gap-4 xl:grid-cols-2" id="team-members"></div>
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
      const evs = [
        ['PS', m.ev_hp], ['Ataque', m.ev_atk], ['Defensa', m.ev_def],
        ['At. Esp.', m.ev_spa], ['Def. Esp.', m.ev_spd], ['Velocidad', m.ev_spe],
      ];
      const finalStats = [
        ['PS', stats.hp], ['Ataque', stats.atk], ['Defensa', stats.def],
        ['At. Esp.', stats.spa], ['Def. Esp.', stats.spd], ['Velocidad', stats.spe],
      ];
      const totalEvs = evs.reduce((sum, [, value]) => sum + (Number(value) || 0), 0);
      const statNames = {
        PS: 'Puntos de Salud', Ataque: 'Ataque', Defensa: 'Defensa',
        'At. Esp.': 'Ataque Especial', 'Def. Esp.': 'Defensa Especial', Velocidad: 'Velocidad'
      };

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
            <div class="team-top-panels">
              <section class="team-build-panel rounded-xl border border-gray-200 p-3">
                <h3 class="text-xs font-bold text-gray-500 uppercase tracking-wide">Naturaleza</h3>
                <p class="mt-1 text-sm font-extrabold text-navy">${escapeHtml(renderNatureName(m.natures))}</p>
              </section>
              <section class="team-build-panel rounded-xl border border-gray-200 p-3">
                <h3 class="text-xs font-bold text-gray-500 uppercase tracking-wide mb-2">Esfuerzos · ${totalEvs} / 510</h3>
                <div class="team-effort-grid">
                  ${evs.map(([label, value]) => `<div class="team-effort-stat" title="${statNames[label]}"><span>${label}</span><strong>${Number(value) || 0}</strong></div>`).join('')}
                </div>
              </section>
            </div>
            <section class="team-stats-panel rounded-xl border border-gray-200 p-3">
              <h3 class="text-xs font-bold text-gray-500 uppercase tracking-wide mb-2">Estadísticas finales · Nv. ${Number(m.level) || 50}</h3>
              <div class="team-stats-grid">
                ${finalStats.map(([label, value]) => `
                  <div class="team-stat" title="${statNames[label]}">
                    <span class="team-stat-label">${label}</span>
                    <strong class="team-stat-value">${value ?? '-'}</strong>
                  </div>
                `).join('')}
              </div>
            </section>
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

    if (editMode) document.getElementById('delete-team').addEventListener('click', () => {
      confirmDeleteTeam(teamId, team.name, () => Router.go('teams'));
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
  await renderTeamDetail(app, teamId, query.get('edit') === '1');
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
  try {
    [natures, items, pokemon] = await Promise.all([
      API.natures(), API.items(), API.getPokemon(pokemonId)
    ]);
  } catch (error) {
    toast(userFacingError(error, 'No se pudo cargar la configuración del Pokémon.'), 'error');
    return;
  }
  if (!pokemon || !Array.isArray(natures) || natures.length === 0 || !Array.isArray(items)) {
    toast('No están disponibles los datos necesarios para configurar este Pokémon.', 'error');
    return;
  }

  const formattedNatures = natures.map(n => ({ ...n, label: renderNatureName(n) }));

  const wrap = document.createElement('div');
  const statDefinitions = {
    hp: ['PS', 'Puntos de Salud'],
    atk: ['Ataque', 'Ataque'],
    def: ['Defensa', 'Defensa'],
    spa: ['At. Esp.', 'Ataque Especial'],
    spd: ['Def. Esp.', 'Defensa Especial'],
    spe: ['Velocidad', 'Velocidad']
  };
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
        <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label for="config-nature" class="block text-xs font-semibold text-gray-700 mb-1">Naturaleza</label>
            <select id="config-nature" name="nature_id" required class="form-select w-full px-3 py-2 border border-gray-200 rounded-lg text-sm">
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
              <div id="selected-item-preview" class="hidden mt-2 w-full rounded-lg border border-gray-100 bg-gray-50 p-3" aria-live="polite"></div>
            </div>
          </div>
        </div>

        <div class="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
          ${['hp','atk','def','spa','spd','spe'].map(s => `
            <div class="min-w-0 text-center">
              <label for="iv-${s}" class="stat-term flex min-h-[2.5rem] items-center justify-center gap-1 text-center text-xs text-gray-700 font-semibold" title="${statDefinitions[s][1]}" aria-label="${statDefinitions[s][0]}: ${statDefinitions[s][1]}">
                ${statDefinitions[s][0]}<i class="fa-solid fa-circle-info ml-1 text-[11px] text-gray-400" aria-hidden="true"></i>
              </label>
              <input id="iv-${s}" name="iv_${s}" type="number" min="0" max="31" inputmode="numeric" value="${member?.[`iv_${s}`] ?? 31}" required
                     aria-label="IV de ${statDefinitions[s][1]} (${statDefinitions[s][0]}, de 0 a 31)"
                     class="w-full mt-1 text-center px-1 py-1.5 border border-gray-300 rounded text-sm" />
              <input id="ev-${s}" name="ev_${s}" type="number" min="0" max="252" inputmode="numeric" value="${member?.[`ev_${s}`] ?? 0}" required
                     aria-label="EV de ${statDefinitions[s][1]} (${statDefinitions[s][0]}, de 0 a 252)"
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
        <div class="min-w-0 flex-1">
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

  function updateEvTotal() {
    const total = [...evInputs].reduce((sum, input) => sum + (Number(input.value) || 0), 0);
    totalDisplay.textContent = `Total de EV: ${total} / 510`;
    if (total === 510) {
      totalDisplay.classList.replace('text-primary', 'text-green-600');
    } else {
      totalDisplay.classList.replace('text-green-600', 'text-primary');
    }
    const invalidInput = [...evInputs].find(input => input.value !== '' && !input.validity.valid);
    evValidation.textContent = invalidInput
      ? `El EV de ${invalidInput.getAttribute('aria-label').replace(/^EV de | \(.*$/g, '')} debe estar entre 0 y 252.`
      : total > 510 ? 'La suma de EV no puede superar 510. Reduce alguno de los valores.' : '';
  }

  function setupInput(input, max, isEv) {
    input.addEventListener('focus', () => {
      if (isEv && input.value === '0') input.value = '';
      if (isEv) updateEvTotal();
    });
    input.addEventListener('input', () => {
      input.setCustomValidity('');
      if (input.value !== '') {
        const value = parseInt(input.value, 10) || 0;
        if (value < 0) input.value = '0';
        if (value > max) input.value = String(max);
      }
      if (isEv) updateEvTotal();
    });
    input.addEventListener('blur', () => {
      if (isEv && input.value === '') input.value = '0';
      input.setCustomValidity('');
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

  wrap.querySelector('#cfg-form').onsubmit = async (e) => {
    e.preventDefault();
    evInputs.forEach(input => {
      if (input.value === '') input.value = '0';
    });
    updateEvTotal();
    const fd = new FormData(e.target);
    const invalidInput = e.target.querySelector('input:invalid');
    if (invalidInput) {
      invalidInput.reportValidity();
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
      payload[k] = v === '' ? null : (isNaN(Number(v)) ? v : Number(v));
    }
    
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