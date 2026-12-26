// Navegación SPA: traduce el fragmento de URL en una vista registrada y
// mantiene actualizados el título, la navegación y el foco de página.
window.Router = (() => {
  const routes = {};
  let current = null;

  function register(name, fn) { routes[name] = fn; }

  function parse() {
    const hash = location.hash.replace(/^#\/?/, '') || 'pokedex';
    const [name, query] = hash.split('?');
    return { name: name || 'pokedex', query: new URLSearchParams(query || '') };
  }

  async function render() {
    const { name, query } = parse();
    if (!routes[name]) {
      go('pokedex');
      return;
    }

    document.querySelectorAll('[data-nav]').forEach(el => {
      el.classList.toggle('active', el.dataset.nav === name);
      if (el.dataset.nav === name) el.setAttribute('aria-current', 'page');
      else el.removeAttribute('aria-current');
    });

    current = name;
    const app = document.getElementById('app');
    app.innerHTML = '<div class="text-center py-20 text-gray-500" role="status" aria-live="polite">Cargando…</div>';

    try {
      await routes[name](app, query);
      const pageTitle = app.querySelector('h1')?.textContent.trim();
      document.title = pageTitle ? `${pageTitle} · PokéManager` : 'PokéManager';
      app.focus({ preventScroll: true });
    } catch (err) {
      console.error(`No se pudo cargar la sección "${name}":`, err);
      app.replaceChildren();
      const errorPanel = document.createElement('section');
      errorPanel.className = 'bg-red-50 text-red-800 rounded-xl p-6 text-center';
      errorPanel.setAttribute('role', 'alert');
      const title = document.createElement('h1');
      title.className = 'font-semibold mb-1';
      title.textContent = 'No se pudo cargar esta página';
      const message = document.createElement('p');
      message.className = 'text-sm';
      message.textContent = typeof userFacingError === 'function'
        ? userFacingError(err, 'Ha ocurrido un error. Recarga la página e inténtalo de nuevo.')
        : 'Ha ocurrido un error. Recarga la página e inténtalo de nuevo.';
      errorPanel.append(title, message);
      app.append(errorPanel);
      app.focus({ preventScroll: true });
    }
  }

  function go(name, query = '') {
    location.hash = '#/' + name + (query ? '?' + query : '');
  }

  function breadcrumb(items) {
    const escape = value => String(value).replace(/[&<>"']/g, char => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    })[char]);
    return `
      <nav aria-label="Migas de pan" class="breadcrumb">
        <ol>
          ${items.map((item, index) => `
            <li${index === items.length - 1 ? ' aria-current="page"' : ''}>
              ${index > 0 ? '<span class="breadcrumb-separator" aria-hidden="true">/</span>' : ''}
              ${item.href
                ? `<a href="${escape(item.href)}">${escape(item.label)}</a>`
                : `<span>${escape(item.label)}</span>`}
            </li>
          `).join('')}
        </ol>
      </nav>`;
  }

  function start() {
    window.addEventListener('hashchange', render);
    render();
  }

  return { register, start, go, breadcrumb, get current() { return current; } };
})();