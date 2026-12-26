# PokéManager

[Prova l'aplicació](https://losinteractivos.gt.tc/ProjecteFase2/poke-manager/index.html#/)

PokéManager és una aplicació web per consultar Pokémon i planificar equips competitius. Permet explorar dades de la PokéAPI, desar favorits i crear equips amb configuracions de nivell, natura, objectes, IV, EV i variant shiny.

## Context i objectiu

Projecte desenvolupat per Albert Pradas Miranda, Mario Sánchez Cañas i Pere Martí Troiano, estudiants de tercer del Grau en Comunicació Interactiva de la Universitat Autònoma de Barcelona (UAB), per a l'assignatura **104740 – Programació d'Aplicacions en Tecnologia Web** (Projecte 2).

L'objectiu és oferir una eina clara per consultar la Pokédex i organitzar equips més enllà de simples fulls de càlcul, integrant dades externes, persistència i càlcul d'estadístiques.

## Funcionalitats principals

- Pokédex amb cerca i filtres per tipus.
- Fitxes de Pokémon amb tipus, habilitats, estadístiques base i sprites.
- Favorits amb selecció de variant normal o shiny.
- Creació i gestió d'equips amb mida configurable.
- Configuració de nivell, natura, objecte, IV i EV per membre.
- Validació de rangs i límit total d'EV.
- Temes visual i adaptació a diferents dispositius.

## Tecnologies

- **Frontend:** HTML, CSS, JavaScript, Tailwind CSS i Bootstrap 5 (formularis,
  alertes i paginació).
- **Backend:** API REST escrita en PHP.
- **Base de dades:** PostgreSQL gestionat amb Supabase.
- **Dades externes:** PokéAPI.
- **Desplegament:** InfinityFree.

## Arquitectura

L'aplicació segueix una arquitectura de tres capes:

1. **Presentació:** SPA estàtica que renderitza les diferents seccions i comunica amb els serveis.
2. **Lògica de negoci:** PHP valida les operacions i orquestra l'accés a Supabase i a la PokéAPI.
3. **Dades:** Supabase emmagatzema usuaris, favorits, equips i configuracions, així com dades en memòria cau.

El frontend combina utilidades Tailwind para el layout general con componentes
Bootstrap 5.3.3 para formularios, alertas y paginación. No se carga el JavaScript
de Bootstrap; los modales y la navegación conservan su implementación actual.

## Credenciales y acceso a datos

El backend requiere `api/config.php` con la clave `service_role` de Supabase.
Ese archivo está excluido de Git y protegido contra acceso HTTP directo mediante
`api/.htaccess`. La clave solo se usa en PHP; nunca debe copiarse a `index.html`
ni a otro recurso público. Si falta, las operaciones de persistencia fallan de
forma cerrada en vez de recurrir a la clave pública `anon`.

La aplicación autoriza las operaciones privadas en PHP usando la sesión y la
propiedad de cada registro. `sql/supabase_rls_authorization.sql` es una medida
adicional para restringir el acceso directo a Supabase; no se debe considerar
activa hasta comprobar su configuración en el proyecto desplegado.

## Base de dades

El fitxer [supabase_schema_reference.sql](sql/supabase_schema_reference.sql) és una referència de l'estructura publicada al projecte Supabase. Està marcat com a context i **no està pensat per executar-se**: Supabase pot exportar l'ordre i les taules sense que aquest SQL sigui un script d'instal·lació fiable. No conté dades d'usuaris ni claus.

Les principals taules són `users`, `pokemon_cache`, `natures`, `items_cache`, `favorites`, `teams` i `team_pokemon`.

[supabase_rls_authorization.sql](sql/supabase_rls_authorization.sql) conté el bloqueig recomanat perquè l'accés directe des del navegador no exposi dades privades. Cal executar-lo al SQL Editor de Supabase abans de considerar RLS operatiu. La autorització funcional de l'aplicació continua sent la comprovació de sessió i propietat implementada a la capa PHP.

## Desplegament

La versió publicada està allotjada a InfinityFree:

**https://losinteractivos.gt.tc/ProjecteFase2/poke-manager/index.html#/**

## Inicio de sesión con Google en producción

`index.html` configura `PM_SUPABASE_CONFIG.appUrl` con la URL pública exacta:

`https://losinteractivos.gt.tc/ProjecteFase2/poke-manager/index.html`

El cliente usa esa URL para OAuth fuera de localhost. Antes de iniciar el flujo,
comprueba que `location.pathname` termina en `index.html`. Si la ruta no
coincide, escribe una advertencia en la consola; en producción usa `appUrl`
como retorno. En desarrollo local conserva el origen y la ruta locales; si se
sirve desde `/`, también avisa que no es una ruta `index.html`.

Configurar manualmente en **Supabase Dashboard > Authentication > URL
Configuration**:

- **Site URL:** `https://losinteractivos.gt.tc/ProjecteFase2/poke-manager/index.html`
- **Redirect URLs:** añadir esa misma URL exacta.
- Opcional para desarrollo local: añadir `http://localhost:8000/` (o la URL
  local exacta que se use). Eliminarla de la lista si no se quiere permitir
  OAuth local.

En **Authentication > Providers > Google**, configurar las credenciales del
cliente OAuth de Google. En Google Cloud Console, la URI de redirección
autorizada para el proveedor es:

`https://gaqxwwbvarjqjkyeltsj.supabase.co/auth/v1/callback`

Este callback de Google apunta a Supabase; no se debe sustituir por la URL de
InfinityFree. El retorno de Supabase a la aplicación se permite con las URL de
redirección anteriores. No se debe añadir ninguna clave `service_role` al
frontend.

El código conserva el intercambio `oauthExchange` y la recuperación de sesión.
El flujo de Google **no se considera verificado** hasta probarlo en una ventana
de incógnito desde la URL pública real.