// Estado global
const State = {
  user: null,
  favorites: new Set(),
  favoritesRaw: [],
};

function toast(msg, type = 'success') {
  const el = document.getElementById('toast');
  el.textContent = msg;
  el.className = `fixed bottom-24 md:bottom-6 left-1/2 -translate-x-1/2 z-50 px-4 py-3 rounded-xl shadow-lg text-white text-sm font-medium toast-${type}`;
  el.classList.remove('hidden');
  clearTimeout(toast._t);
  toast._t = setTimeout(() => el.classList.add('hidden'), 2800);
}

function syncAppShell() {
  const onLogin = location.hash.startsWith('#/login');
  const authenticated = Boolean(State.user);
  const showShell = !onLogin && authenticated;
  document.getElementById('topbar')?.classList.toggle('hidden', !showShell);
  document.getElementById('mobile-nav')?.classList.toggle('hidden', !showShell);

  if (State.user) {
    const name = State.user.username || State.user.email || 'PM';
    const initials = String(name).split(/\s+/).filter(Boolean).slice(0, 2).map(part => part[0]).join('').toUpperCase();
    const initialsEl = document.getElementById('user-initials');
    if (initialsEl) initialsEl.textContent = initials || 'PM';
  }
}

window.syncAppShell = syncAppShell;

async function refreshFavorites() {
  try {
    const favs = await API.listFavorites();
    State.favoritesRaw = favs || [];
    State.favorites = new Set((favs || []).map(f => f.pokemon_id));
    const n = State.favorites.size;
    const b1 = document.getElementById('fav-badge');
    const b2 = document.getElementById('fav-badge-m');
    [b1, b2].forEach(b => {
      if (!b) return;
      b.textContent = n;
      b.classList.toggle('hidden', n === 0);
    });
  } catch { /* sin sesión */ }
}

// Router
Router.register('login',     renderLogin);
Router.register('pokedex',   renderPokedex);
Router.register('favorites', renderFavorites);
Router.register('teams',     renderTeams);

document.addEventListener('DOMContentLoaded', async () => {
  try {
    const oauth = await API.oauthSession();
    const accessToken = oauth?.data?.session?.access_token;
    if (accessToken) {
      const exchanged = await API.oauthExchange(accessToken);
      State.user = exchanged.user || null;
    }
  } catch (err) {
    console.warn('OAuth session unavailable:', err);
  }

  try {
    if (!State.user) State.user = await API.me();
  } catch { State.user = null; }

  if (!State.user && !location.hash.startsWith('#/login')) {
    location.hash = '#/login';
  }

  if (State.user) await refreshFavorites();
  syncAppShell();

  // Búsqueda global redirige a pokedex
  document.getElementById('global-search')?.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      const q = e.target.value.trim();
      Router.go('pokedex', q ? `q=${encodeURIComponent(q)}` : '');
    }
  });

  const closeLogoutConfirm = () => {
    document.getElementById('logout-confirm')?.classList.add('hidden');
    document.getElementById('user-menu')?.setAttribute('aria-expanded', 'false');
  };

  document.getElementById('user-menu')?.addEventListener('click', () => {
    const confirmPanel = document.getElementById('logout-confirm');
    const willOpen = confirmPanel?.classList.contains('hidden');
    confirmPanel?.classList.toggle('hidden', !willOpen);
    document.getElementById('user-menu')?.setAttribute('aria-expanded', String(Boolean(willOpen)));
  });

  document.getElementById('logout-cancel')?.addEventListener('click', closeLogoutConfirm);
  document.getElementById('logout-confirm-button')?.addEventListener('click', async () => {
    try { await API.logout(); } catch {}
    State.user = null;
    closeLogoutConfirm();
    location.hash = '#/login';
  });

  Router.start();
});

window.addEventListener('hashchange', syncAppShell);