// API de presentación: centraliza las llamadas al backend PHP y la sesión OAuth.
// Los componentes no necesitan conocer URLs internas ni el formato de fetch.
const API = (() => {
  const BASE = 'api';
  const supabaseConfig = window.PM_SUPABASE_CONFIG;
  const supabase = window.supabase && supabaseConfig
    ? window.supabase.createClient(supabaseConfig.url, supabaseConfig.anonKey)
    : null;

  function oauthRedirectTo() {
    const path = location.pathname;
    const isIndexPage = typeof path === 'string' && /(?:^|\/)index\.html\/?$/i.test(path);
    const hostname = location.hostname.toLowerCase();
    const isLocalhost = ['localhost', '127.0.0.1', '::1', '[::1]'].includes(hostname);
    const configuredAppUrl = typeof supabaseConfig?.appUrl === 'string'
      ? supabaseConfig.appUrl.trim()
      : '';

    if (!path || !isIndexPage) {
      console.warn('OAuth redirect: la ruta actual no termina en index.html.', { pathname: path });
    }

    if (!path && (!configuredAppUrl || isLocalhost)) {
      throw new Error('No se pudo determinar la página de retorno de OAuth.');
    }

    if (!isLocalhost && configuredAppUrl) {
      const configuredUrl = new URL(configuredAppUrl);
      if (configuredUrl.protocol !== 'https:' || !/(?:^|\/)index\.html\/?$/i.test(configuredUrl.pathname)) {
        throw new Error('La URL pública configurada para OAuth no es válida.');
      }
      return configuredUrl.href;
    }

    return `${location.origin}${path}`;
  }

  async function request(path, options = {}) {
    let res;
    try {
      res = await fetch(BASE + '/' + path, {
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        ...options,
      });
    } catch (error) {
      console.error('No se pudo conectar con el servidor:', error);
      throw new Error('No se pudo conectar con el servidor. Comprueba tu conexión e inténtalo de nuevo.');
    }
    const text = await res.text();
    let data = null;
    try { data = text ? JSON.parse(text) : null; } catch { data = text; }
    if (!res.ok) {
      const msg = (data && data.error) ? data.error : `Error ${res.status}`;
      const fallback = res.status >= 500
        ? 'El servicio no está disponible ahora. Inténtalo de nuevo más tarde.'
        : 'No se pudo completar la solicitud. Revisa los datos e inténtalo de nuevo.';
      const message = typeof userFacingError === 'function'
        ? userFacingError(msg, fallback)
        : fallback;
      const err = new Error(message);
      err.status = res.status;
      throw err;
    }
    return data;
  }

  return {
    // Auth
    login:    (email, password) => request('auth.php?action=login',    { method: 'POST', body: JSON.stringify({ email, password }) }),
    register: (username, email, password) => request('auth.php?action=register', { method: 'POST', body: JSON.stringify({ username, email, password }) }),
    logout: async () => {
      if (supabase) await supabase.auth.signOut();
      return request('auth.php?action=logout', { method: 'POST' });
    },
    me:       () => request('auth.php?action=me'),
    oauthLogin: async () => {
      if (!supabase) throw new Error('Supabase no está disponible');
      return supabase.auth.signInWithOAuth({
        provider: 'google',
        options: { redirectTo: oauthRedirectTo() }
      });
    },
    oauthSession: () => supabase?.auth.getSession(),
    oauthExchange: (accessToken) => request('auth.php?action=oauth_exchange', {
      method: 'POST',
      body: JSON.stringify({ access_token: accessToken })
    }),

    // PokéAPI (caché vía backend)
    listPokemons: (limit = 20, offset = 0, type = '') => request(
      `pokeapi.php?action=list&limit=${limit}&offset=${offset}&type=${encodeURIComponent(type)}`
    ),
    searchPokemons: (query, limit = 10, offset = 0, type = '') => request(
      `pokeapi.php?action=search&q=${encodeURIComponent(query)}&limit=${limit}&offset=${offset}&type=${encodeURIComponent(type)}`
    ),
    getPokemon:   (id)                     => request(`pokeapi.php?action=detail&id=${encodeURIComponent(id)}`),
    natures:      ()                       => request('pokeapi.php?action=natures'),
    items:        ()                       => request('pokeapi.php?action=items'),
    getItem:      (id)                     => request(`pokeapi.php?action=item_detail&id=${encodeURIComponent(id)}`),

    // Favoritos
    listFavorites: ()               => request('favorites.php'),
    addFavorite:   (pokemon_id, is_shiny = false) =>
      request('favorites.php', { method: 'POST', body: JSON.stringify({ pokemon_id, is_shiny }) }),
    removeFavorite: (pokemon_id) =>
      request('favorites.php', { method: 'DELETE', body: JSON.stringify({ pokemon_id }) }),

    // Equipos
    listTeams:  ()          => request('teams.php?action=list'),
    getTeam:    (id)        => request(`teams.php?action=get&id=${id}`),
    createTeam: (name, max_size) => request('teams.php?action=create', { method: 'POST', body: JSON.stringify({ name, max_size }) }),
    updateTeam: (payload)   => request('teams.php?action=update', { method: 'POST', body: JSON.stringify(payload) }),
    deleteTeam: (id)        => request('teams.php?action=delete', { method: 'DELETE', body: JSON.stringify({ id }) }),
    addMember:  (payload)   => request('teams.php?action=add_member', { method: 'POST', body: JSON.stringify(payload) }),
    updateMember: (payload) => request('teams.php?action=update_member', { method: 'POST', body: JSON.stringify(payload) }),
    removeMember: (id)      => request('teams.php?action=remove_member', { method: 'DELETE', body: JSON.stringify({ id }) }),
  };
})();