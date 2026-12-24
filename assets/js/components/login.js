function showAuthError(elementId, code, message) {
  const el = document.getElementById(elementId);
  if (!el) return;
  el.textContent = `[${code}] ${message}`;
  el.classList.remove('hidden');
}

function clearAuthError(elementId) {
  const el = document.getElementById(elementId);
  if (!el) return;
  el.textContent = '';
  el.classList.add('hidden');
}

function bindAuthValidation(formId, errorId, fields) {
  const form = document.getElementById(formId);
  if (!form) return;
  Object.entries(fields).forEach(([name, config]) => {
    const input = form.elements[name];
    if (!input) return;
    input.addEventListener('invalid', () => {
      showAuthError(errorId, config.code, config.message);
    });
  });
}

function renderLogin(app) {
  app.innerHTML = `
    <div class="max-w-md mx-auto py-8 md:py-16">
      <div class="text-center mb-8">
        <div class="flex items-center justify-center gap-2 mb-6">
          <span class="poke-ball"></span>
          <span class="font-extrabold text-2xl">Poké<span class="text-primary">Manager</span></span>
        </div>
        <p class="text-primary text-xs font-bold tracking-widest mb-2">BIENVENIDO DE NUEVO</p>
        <h1 id="login-heading" tabindex="-1" class="text-3xl font-extrabold mb-2">Iniciar sesión</h1>
        <p class="text-gray-500 text-sm">Accede a tus equipos, favoritos y configuraciones.</p>
      </div>

      <form id="login-form" class="space-y-4">
        <div id="login-error" role="alert" class="hidden rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700"></div>
        <div>
          <label for="login-email" class="block text-xs font-semibold text-gray-600 mb-1">Correo electrónico</label>
          <input id="login-email" name="email" type="email" required autocomplete="email" aria-describedby="login-email-help"
                 placeholder="entrenador@ejemplo.com"
                 class="w-full px-3 py-2.5 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary/30" />
          <p id="login-email-help" class="mt-1 text-xs text-gray-500">Usa el correo con el que creaste tu cuenta.</p>
        </div>
        <div>
          <label for="login-password" class="block text-xs font-semibold text-gray-600 mb-1">Contraseña</label>
          <input id="login-password" name="password" type="password" required minlength="6" autocomplete="current-password"
                 aria-describedby="login-password-help" placeholder="Mínimo 6 caracteres"
                 class="w-full px-3 py-2.5 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary/30" />
          <p id="login-password-help" class="mt-1 text-xs text-gray-500">Debe tener al menos 6 caracteres.</p>
        </div>
        <p id="login-error" tabindex="-1" class="hidden rounded-lg bg-red-50 p-3 text-sm text-red-800" role="alert" aria-live="assertive"></p>
        <button type="submit" class="w-full bg-primary hover:bg-primary-dark text-white font-semibold py-2.5 rounded-lg transition">
          Iniciar sesión
        </button>
      </form>

      <div class="flex items-center gap-3 my-6">
        <hr class="flex-1 border-gray-200" />
        <span class="text-xs text-gray-400">o continúa con</span>
        <hr class="flex-1 border-gray-200" />
      </div>

      <div class="grid grid-cols-1 gap-3">
        <button id="google-login" type="button" class="flex w-full items-center justify-center gap-3 rounded-lg border border-gray-300 bg-white px-4 py-3 text-sm font-semibold text-gray-700 shadow-sm hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-primary/30 disabled:cursor-wait disabled:opacity-70">
          <i class="fa-brands fa-google text-lg text-red-500" aria-hidden="true"></i>
          <span>Continuar con Google</span>
        </button>
      </div>

      <p class="text-center text-sm mt-8 text-gray-500">
        ¿No tienes cuenta? <a href="#/login" id="switch-register" class="text-primary font-semibold">Regístrate aquí</a>
      </p>
      <p class="text-center text-[11px] text-gray-400 mt-8">Protegemos tus datos y configuraciones</p>
    </div>
  `;

  const form = document.getElementById('login-form');
  const errorMessage = document.getElementById('login-error');
  form.querySelectorAll('input').forEach(input => {
    input.addEventListener('invalid', () => {
      if (input.validity.valueMissing) input.setCustomValidity('Completa este campo para continuar.');
      else if (input.validity.typeMismatch) input.setCustomValidity('Escribe un correo electrónico válido.');
      else if (input.validity.tooShort) input.setCustomValidity('La contraseña debe tener al menos 6 caracteres.');
    });
    input.addEventListener('input', () => {
      input.setCustomValidity('');
      errorMessage.classList.add('hidden');
      errorMessage.textContent = '';
    });
  });
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
<<<<<<< HEAD
    clearAuthError('login-error');
    const email = String(fd.get('email') || '').trim();
    const password = String(fd.get('password') || '');
    if (!email) return showAuthError('login-error', 'AUTH-110', 'Introduce tu correo electrónico');
    if (!e.target.elements.email.checkValidity()) return showAuthError('login-error', 'AUTH-101', 'El correo electrónico no tiene un formato válido');
    if (!password) return showAuthError('login-error', 'AUTH-111', 'Introduce tu contraseña');
    if (password.length < 6) return showAuthError('login-error', 'AUTH-102', 'La contraseña debe tener al menos 6 caracteres');
=======
    const submitButton = form.querySelector('[type="submit"]');
    submitButton.disabled = true;
    submitButton.textContent = 'Comprobando…';
>>>>>>> pere
    try {
      const result = await API.login(email, password);
      State.user = result.user || { email: fd.get('email') };
      const favoritesLoaded = typeof refreshFavorites !== 'function' || await refreshFavorites();
      if (favoritesLoaded) toast('Sesión iniciada');
      location.hash = '#/pokedex';
      if (typeof syncAppShell === 'function') syncAppShell();
    } catch (err) {
<<<<<<< HEAD
      showAuthError('login-error', err.code || 'AUTH-500', err.message || 'No se pudo iniciar sesión');
      toast(err.message, 'error');
=======
      errorMessage.textContent = userFacingError(err, 'No se pudo iniciar sesión. Revisa tus datos e inténtalo de nuevo.');
      errorMessage.classList.remove('hidden');
      errorMessage.focus();
    } finally {
      submitButton.disabled = false;
      submitButton.textContent = 'Iniciar sesión';
>>>>>>> pere
    }
  });

  document.getElementById('switch-register').addEventListener('click', (e) => {
    e.preventDefault();
    showRegister();
  });

  document.getElementById('google-login').addEventListener('click', async () => {
    const button = document.getElementById('google-login');
    const label = button.querySelector('span');
    button.disabled = true;
    label.textContent = 'Abriendo Google…';
    try {
      const { error } = await API.oauthLogin();
      if (error) throw error;
    } catch (err) {
<<<<<<< HEAD
      const code = typeof err.code === 'string' && err.code.startsWith('AUTH-') ? err.code : 'AUTH-109';
      showAuthError('login-error', code, err.message || 'No se pudo iniciar OAuth con Google');
      toast(err.message || 'No se pudo iniciar OAuth con Google', 'error');
=======
      console.error('No se pudo iniciar sesión con Google:', err);
      errorMessage.textContent = 'No se pudo iniciar sesión con Google. Inténtalo de nuevo o usa tu correo y contraseña.';
      errorMessage.classList.remove('hidden');
>>>>>>> pere
      button.disabled = false;
      label.textContent = 'Continuar con Google';
    }
  });
  bindAuthValidation('login-form', 'login-error', {
    email: { code: 'AUTH-110', message: 'Introduce un correo electrónico válido' },
    password: { code: 'AUTH-111', message: 'Introduce una contraseña válida' },
  });
}

function showRegister() {
  const app = document.getElementById('app');
  app.innerHTML = `
    <div class="max-w-md mx-auto py-8 md:py-16">
      <div class="text-center mb-8">
        <div class="flex items-center justify-center gap-2 mb-6">
          <span class="poke-ball"></span>
          <span class="font-extrabold text-2xl">Poké<span class="text-primary">Manager</span></span>
        </div>
        <p class="text-primary text-xs font-bold tracking-widest mb-2">PRIMERA VEZ</p>
        <h1 id="register-heading" tabindex="-1" class="text-3xl font-extrabold mb-2">Crear cuenta</h1>
      </div>
      <form id="reg-form" class="space-y-4">
        <div id="register-error" role="alert" class="hidden rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700"></div>
        <div>
          <label for="register-username" class="block text-xs font-semibold text-gray-600 mb-1">Nombre de entrenador</label>
          <input id="register-username" name="username" required minlength="3" maxlength="40" autocomplete="username"
                 aria-describedby="register-username-help"
                 class="w-full px-3 py-2.5 border border-gray-200 rounded-lg text-sm" />
          <p id="register-username-help" class="mt-1 text-xs text-gray-500">Escribe entre 3 y 40 caracteres.</p>
        </div>
        <div>
          <label for="register-email" class="block text-xs font-semibold text-gray-600 mb-1">Correo electrónico</label>
          <input id="register-email" name="email" type="email" required autocomplete="email"
                 class="w-full px-3 py-2.5 border border-gray-200 rounded-lg text-sm" />
        </div>
        <div>
          <label for="register-password" class="block text-xs font-semibold text-gray-600 mb-1">Contraseña (mín. 6)</label>
          <input id="register-password" name="password" type="password" required minlength="6" autocomplete="new-password"
                 aria-describedby="register-password-help"
                 class="w-full px-3 py-2.5 border border-gray-200 rounded-lg text-sm" />
          <p id="register-password-help" class="mt-1 text-xs text-gray-500">Usa al menos 6 caracteres.</p>
        </div>
        <p id="register-error" tabindex="-1" class="hidden rounded-lg bg-red-50 p-3 text-sm text-red-800" role="alert" aria-live="assertive"></p>
        <button type="submit" class="w-full bg-primary hover:bg-primary-dark text-white font-semibold py-2.5 rounded-lg transition">
          Crear cuenta
        </button>
      </form>
      <p class="text-center text-sm mt-8 text-gray-500">
        ¿Ya tienes cuenta? <a href="#" id="back-login" class="text-primary font-semibold">Inicia sesión</a>
      </p>
    </div>
  `;
  document.title = 'Crear cuenta · PokéManager';
  document.getElementById('register-heading').focus();

  const form = document.getElementById('reg-form');
  const errorMessage = document.getElementById('register-error');
  form.querySelectorAll('input').forEach(input => {
    input.addEventListener('invalid', () => {
      if (input.validity.valueMissing) input.setCustomValidity('Completa este campo para crear tu cuenta.');
      else if (input.validity.typeMismatch) input.setCustomValidity('Escribe un correo electrónico válido.');
      else if (input.validity.tooShort) {
        input.setCustomValidity(input.name === 'username'
          ? 'El nombre debe tener al menos 3 caracteres.'
          : 'La contraseña debe tener al menos 6 caracteres.');
      } else if (input.validity.tooLong) input.setCustomValidity('El nombre no puede superar los 40 caracteres.');
    });
    input.addEventListener('input', () => {
      input.setCustomValidity('');
      errorMessage.classList.add('hidden');
      errorMessage.textContent = '';
    });
  });
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
<<<<<<< HEAD
    clearAuthError('register-error');
    const username = String(fd.get('username') || '').trim();
    const email = String(fd.get('email') || '').trim();
    const password = String(fd.get('password') || '');
    if (username.length < 3) return showAuthError('register-error', 'AUTH-100', 'El nombre de entrenador debe tener al menos 3 caracteres');
    if (!email) return showAuthError('register-error', 'AUTH-110', 'Introduce tu correo electrónico');
    if (!e.target.elements.email.checkValidity()) return showAuthError('register-error', 'AUTH-101', 'El correo electrónico no tiene un formato válido');
    if (password.length < 6) return showAuthError('register-error', 'AUTH-102', 'La contraseña debe tener al menos 6 caracteres');
    try {
      await API.register(username, email, password);
      const result = await API.login(email, password);
      State.user = result.user || { email, username };
      if (typeof refreshFavorites === 'function') await refreshFavorites();
      location.hash = '#/pokedex';
      if (typeof syncAppShell === 'function') syncAppShell();
    } catch (err) {
      showAuthError('register-error', err.code || 'AUTH-500', err.message || 'No se pudo crear la cuenta');
      toast(err.message, 'error');
=======
    const submitButton = form.querySelector('[type="submit"]');
    submitButton.disabled = true;
    submitButton.textContent = 'Creando cuenta…';
    try {
      await API.register(fd.get('username'), fd.get('email'), fd.get('password'));
      const result = await API.login(fd.get('email'), fd.get('password'));
      State.user = result.user || { email: fd.get('email'), username: fd.get('username') };
      const favoritesLoaded = typeof refreshFavorites !== 'function' || await refreshFavorites();
      if (favoritesLoaded) toast('Cuenta creada correctamente');
      location.hash = '#/pokedex';
      if (typeof syncAppShell === 'function') syncAppShell();
    } catch (err) {
      errorMessage.textContent = userFacingError(err, 'No se pudo crear la cuenta. Revisa los datos e inténtalo de nuevo.');
      errorMessage.classList.remove('hidden');
      errorMessage.focus();
    } finally {
      submitButton.disabled = false;
      submitButton.textContent = 'Crear cuenta';
>>>>>>> pere
    }
  });

  document.getElementById('back-login').addEventListener('click', (e) => {
    e.preventDefault();
    renderLogin(app);
    document.title = 'Iniciar sesión · PokéManager';
    document.getElementById('login-heading').focus();
  });
  bindAuthValidation('reg-form', 'register-error', {
    username: { code: 'AUTH-100', message: 'El nombre de entrenador debe tener al menos 3 caracteres' },
    email: { code: 'AUTH-110', message: 'Introduce un correo electrónico válido' },
    password: { code: 'AUTH-111', message: 'Introduce una contraseña válida' },
  });
}