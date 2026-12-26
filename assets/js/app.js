// Estado global
const State = {
  user: null,
  favorites: new Set(),
  favoritesRaw: [],
};

function toast(msg, type = 'success') {
  const el = document.getElementById('toast');
  el.textContent = msg;
  const alertClass = type === 'error' ? 'alert-danger' : 'alert-success';
  el.className = `alert ${alertClass} fixed bottom-24 md:bottom-6 left-1/2 -translate-x-1/2 z-50 px-4 py-3 rounded-xl shadow-lg text-white text-sm font-medium toast-${type}`;
  el.setAttribute('role', type === 'error' ? 'alert' : 'status');
  el.setAttribute('aria-live', type === 'error' ? 'assertive' : 'polite');
  el.classList.remove('hidden');
  clearTimeout(toast._t);
  toast._t = setTimeout(() => el.classList.add('hidden'), 2800);
}

function userFacingError(error, fallback = 'No se pudo completar la acción. Inténtalo de nuevo.') {
  const message = String(error?.message || error || '').trim();
  const knownMessages = new Map([
    ['Credenciales incorrectas', 'El correo o la contraseña no son correctos. Revisa los datos e inténtalo de nuevo.'],
    ['No autenticado', 'Tu sesión ha caducado. Inicia sesión de nuevo.'],
    ['No has iniciado sesión.', 'Tu sesión ha caducado. Inicia sesión de nuevo.'],
    ['Falta api/config.php. Copia config.example.php y rellénalo.', 'La aplicación no está configurada. Contacta con quien la administra.'],
    ['Nom massa curt', 'El nombre debe tener al menos 3 caracteres.'],
    ['Email invàlid', 'Escribe un correo electrónico válido.'],
    ['Contrasenya massa curta', 'La contraseña debe tener al menos 6 caracteres.'],
    ['Usuari o email ja registrat', 'Ese nombre o correo ya está registrado. Prueba con otros datos.'],
    ['Pokémon no trobat', 'No se encontró ese Pokémon. Comprueba el nombre o el número.'],
    ['Equip no trobat', 'No se encontró el equipo. Actualiza la página e inténtalo de nuevo.'],
    ['Mètode no suportat', 'Esta acción no está disponible.'],
    ['Acció desconeguda', 'Esta acción no está disponible.'],
  ]);
  if (knownMessages.has(message)) return knownMessages.get(message);
  if (/^Supabase error|^Supabase cURL|^Error \d{3}|^(?:TypeError|ReferenceError|SyntaxError):|Cannot read properties| is not a function/i.test(message)) return fallback;
  return message || fallback;
}

function activateAccessibleDialog(dialog, initialFocusSelector) {
  const returnFocusTo = document.activeElement;
  dialog.setAttribute('role', 'dialog');
  dialog.setAttribute('aria-modal', 'true');
  dialog.setAttribute('tabindex', '-1');
  if (!dialog.hasAttribute('aria-labelledby') && !dialog.hasAttribute('aria-label')) {
    const heading = dialog.querySelector('h1, h2, h3');
    if (heading) {
      if (!heading.id) heading.id = `dialog-title-${Date.now()}`;
      dialog.setAttribute('aria-labelledby', heading.id);
    } else {
      dialog.setAttribute('aria-label', 'Ventana de diálogo');
    }
  }

  const focusableSelector = 'a[href], button:not(:disabled), input:not(:disabled), select:not(:disabled), textarea:not(:disabled), [tabindex]:not([tabindex="-1"])';
  const close = (restoreFocus = true) => {
    dialog.remove();
    if (restoreFocus && returnFocusTo instanceof HTMLElement && returnFocusTo.isConnected) returnFocusTo.focus();
  };
  dialog.closeAccessible = close;
  dialog.addEventListener('keydown', event => {
    if (event.key === 'Escape') {
      event.preventDefault();
      close();
      return;
    }
    if (event.key !== 'Tab') return;
    const focusable = [...dialog.querySelectorAll(focusableSelector)];
    if (!focusable.length) {
      event.preventDefault();
      dialog.focus();
      return;
    }
    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    const activeIndex = focusable.indexOf(document.activeElement);
    if (event.shiftKey && (activeIndex === 0 || activeIndex === -1)) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && (activeIndex === focusable.length - 1 || activeIndex === -1)) {
      event.preventDefault();
      first.focus();
    }
  });
  dialog.addEventListener('click', event => {
    if (event.target === dialog) close();
  });
  document.body.appendChild(dialog);
  const initialFocus = initialFocusSelector ? dialog.querySelector(initialFocusSelector) : null;
  (initialFocus || dialog.querySelector(focusableSelector) || dialog).focus();
  return close;
}

function syncAppShell() {
  const onLogin = location.hash.startsWith('#/login');
  const authenticated = Boolean(State.user);
  const showShell = !onLogin && authenticated;
  document.getElementById('topbar')?.classList.toggle('hidden', !showShell);
  document.getElementById('mobile-topbar')?.classList.toggle('hidden', !showShell);
  document.getElementById('mobile-nav')?.classList.toggle('hidden', !showShell);

  if (State.user) {
    const name = State.user.username || State.user.email || 'PM';
    const initials = String(name).split(/\s+/).filter(Boolean).slice(0, 2).map(part => part[0]).join('').toUpperCase();
    const initialsEl = document.getElementById('user-initials');
    if (initialsEl) initialsEl.textContent = initials || 'PM';
    const nameEl = document.getElementById('user-name');
    if (nameEl) nameEl.textContent = name;
    const mobileNameEl = document.getElementById('mobile-user-name');
    if (mobileNameEl) mobileNameEl.textContent = name;
    const mobileInitialsEl = document.getElementById('mobile-user-initials');
    if (mobileInitialsEl) mobileInitialsEl.textContent = initials || 'PM';
    const profileLabel = `Perfil de ${name}. Abrir opciones de sesión.`;
    document.getElementById('user-menu')?.setAttribute('aria-label', profileLabel);
    document.getElementById('mobile-user-menu')?.setAttribute('aria-label', profileLabel);
  }
}

window.syncAppShell = syncAppShell;

function updateThemeToggles() {
  const isDark = document.documentElement.dataset.theme !== 'light';
  document.querySelectorAll('[data-theme-toggle]').forEach(button => {
    const label = isDark ? 'Modo oscuro activado' : 'Modo claro activado';
    button.setAttribute('aria-label', label);
    button.setAttribute('title', label);
    button.setAttribute('aria-checked', String(isDark));
  });
}

function setTheme(theme) {
  document.documentElement.dataset.theme = theme;
  updateThemeToggles();
  try {
    localStorage.setItem('pm-theme', theme);
  } catch (error) {
    console.warn('No se pudo guardar la preferencia del tema:', error);
  }
}

async function refreshFavorites() {
  try {
    const favs = await API.listFavorites();
    if (!Array.isArray(favs)) throw new Error('El servicio de favoritos devolvió una respuesta no válida.');
    State.favoritesRaw = favs;
    State.favorites = new Set(favs.map(f => f.pokemon_id));
    const n = State.favorites.size;
    const b1 = document.getElementById('fav-badge');
    const b2 = document.getElementById('fav-badge-m');
    [b1, b2].forEach(b => {
      if (!b) return;
      b.textContent = n;
      b.classList.toggle('hidden', n === 0);
    });
    return true;
  } catch (error) {
    console.error('No se pudieron actualizar los favoritos:', error);
    toast('No se pudieron actualizar los favoritos. Inténtalo de nuevo.', 'error');
    return false;
  }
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
    if (location.hash.startsWith('#/login') && err.code) {
      toast(`[${err.code}] ${err.message || 'No se pudo completar el inicio de sesión con Google'}`, 'error');
    }
  }

  try {
    if (!State.user) State.user = await API.me();
  } catch (error) {
    if (error.status !== 401) {
      console.error('No se pudo comprobar la sesión:', error);
      toast(userFacingError(error, 'No se pudo comprobar tu sesión. Inténtalo de nuevo.'), 'error');
    }
    State.user = null;
  }

  if (!State.user && !location.hash.startsWith('#/login')) {
    location.hash = '#/login';
  }

  if (State.user) await refreshFavorites();
  syncAppShell();

  updateThemeToggles();
  document.querySelectorAll('[data-theme-toggle]').forEach(button => {
    button.addEventListener('click', () => {
      setTheme(document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark');
    });
  });

  const profileButtons = ['user-menu', 'mobile-user-menu']
    .map(id => document.getElementById(id))
    .filter(Boolean);
  let activeProfileButton = null;
  const closeLogoutConfirm = (restoreFocus = false) => {
    document.getElementById('logout-confirm')?.classList.add('hidden');
    profileButtons.forEach(button => button.setAttribute('aria-expanded', 'false'));
    if (restoreFocus) activeProfileButton?.focus();
    activeProfileButton = null;
  };

  profileButtons.forEach(button => button.addEventListener('click', () => {
    const confirmPanel = document.getElementById('logout-confirm');
    const willOpen = confirmPanel?.classList.contains('hidden');
    if (!willOpen) {
      closeLogoutConfirm();
      return;
    }

    activeProfileButton = button;
    confirmPanel?.classList.remove('hidden');
    profileButtons.forEach(profileButton => profileButton.setAttribute('aria-expanded', 'true'));
    document.getElementById('logout-cancel')?.focus();
  }));

  document.getElementById('logout-cancel')?.addEventListener('click', () => closeLogoutConfirm(true));
  document.getElementById('logout-confirm')?.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') closeLogoutConfirm(true);
  });
  document.getElementById('logout-confirm-button')?.addEventListener('click', async () => {
    try {
      await API.logout();
    } catch (error) {
      toast(userFacingError(error, 'No se pudo cerrar la sesión en el servidor.'), 'error');
    }
    State.user = null;
    closeLogoutConfirm();
    location.hash = '#/login';
  });

  Router.start();
});

window.addEventListener('hashchange', syncAppShell);