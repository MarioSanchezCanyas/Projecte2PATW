<?php
// api/pokeapi.php
// Integración con PokéAPI + caché en Supabase.

require_once __DIR__ . '/db.php';

// ---------- Helpers ----------

function pokeapi_get(string $path): ?array {
    $cfg = $GLOBALS['PM_CFG'];
    $url = rtrim($cfg['pokeapi_base'], '/') . '/' . ltrim($path, '/');

    $ch = curl_init($url);
    curl_setopt_array($ch, [
        CURLOPT_RETURNTRANSFER => true,
        CURLOPT_TIMEOUT        => 20,
        CURLOPT_USERAGENT      => 'PokeManager/1.0 (educational)',
    ]);
    $resp   = curl_exec($ch);
    $status = curl_getinfo($ch, CURLINFO_HTTP_CODE);
    curl_close($ch);

    if ($resp === false || $status >= 400) return null;
    return json_decode($resp, true);
}

function map_pokemon_to_cache(array $raw): array {
    $stats = [];
    foreach ($raw['stats'] ?? [] as $s) {
        $stats[$s['stat']['name']] = (int)$s['base_stat'];
    }
    return [
        'pokemon_id'     => (int)$raw['id'],
        'name'           => $raw['name'],
        'sprite_default' => $raw['sprites']['front_default'] ?? null,
        'sprite_shiny'   => $raw['sprites']['front_shiny']   ?? null,
        'types'          => $raw['types']     ?? [],
        'abilities'      => $raw['abilities'] ?? [],
        'height'         => isset($raw['height']) ? (int)$raw['height'] : null,
        'weight'         => isset($raw['weight']) ? (int)$raw['weight'] : null,
        'base_hp'        => $stats['hp']              ?? 0,
        'base_atk'       => $stats['attack']          ?? 0,
        'base_def'       => $stats['defense']         ?? 0,
        'base_spa'       => $stats['special-attack']  ?? 0,
        'base_spd'       => $stats['special-defense'] ?? 0,
        'base_spe'       => $stats['speed']           ?? 0,
    ];
}

// ---------- Lógica de negocio ----------

function pokemon_ids_by_type(string $type): array {
    $allowedTypes = [
        'normal', 'fire', 'water', 'electric', 'grass', 'ice', 'fighting',
        'poison', 'ground', 'flying', 'psychic', 'bug', 'rock', 'ghost',
        'dragon', 'dark', 'steel', 'fairy',
    ];
    if (!in_array($type, $allowedTypes, true)) {
        throw new Exception('El tipo de Pokémon seleccionado no es válido.', 400);
    }

    $data = pokeapi_get('type/' . $type);
    if ($data === null || !isset($data['pokemon']) || !is_array($data['pokemon'])) {
        throw new Exception('No se pudo cargar el filtro de tipos de Pokémon.');
    }

    $ids = [];
    foreach ($data['pokemon'] as $entry) {
        if (preg_match('#/pokemon/(\d+)/?$#', $entry['pokemon']['url'] ?? '', $match)) {
            $ids[] = (int)$match[1];
        }
    }
    return array_values(array_unique($ids));
}

function list_pokemons(int $limit = 20, int $offset = 0, string $type = ''): array {
    if ($type !== '') {
        $ids = pokemon_ids_by_type($type);
        $pageIds = array_slice($ids, $offset, $limit);
        $results = [];
        foreach ($pageIds as $id) $results[] = get_pokemon($id);
        return ['results' => $results, 'total' => count($ids)];
    }

    $page = pokeapi_get("pokemon?limit={$limit}&offset={$offset}");
    if ($page === null) throw new Exception('No se pudo conectar con el catálogo de Pokémon.');
    if (empty($page['results'])) {
        return ['results' => [], 'total' => (int)($page['count'] ?? 0)];
    }

    $ids = [];
    foreach ($page['results'] as $r) {
        if (preg_match('#/pokemon/(\d+)/?$#', $r['url'], $m)) {
            $ids[] = (int)$m[1];
        }
    }
    if (!$ids) return ['results' => [], 'total' => (int)($page['count'] ?? 0)];

    $fields = 'pokemon_id,name,sprite_default,sprite_shiny,types,height,weight,base_hp,base_atk,base_def,base_spa,base_spd,base_spe';
    $cached = Supabase::select('pokemon_cache', [
        'pokemon_id' => 'in.(' . implode(',', $ids) . ')',
        'select'     => $fields,
    ]);
    $cachedData = $cached;
    $cachedIds  = array_map(fn($r) => (int)$r['pokemon_id'], $cachedData);

    $missing = array_diff($ids, $cachedIds);
    foreach ($cachedData as $row) {
        if (!isset($row['height']) || !isset($row['weight'])) {
            $missing[] = (int)$row['pokemon_id'];
        }
    }
    $missing = array_values(array_unique($missing));
    if ($missing) {
        $rows = [];
        foreach ($missing as $id) {
            $raw = pokeapi_get("pokemon/{$id}");
            if ($raw) $rows[] = map_pokemon_to_cache($raw);
        }
        if ($rows) Supabase::upsert('pokemon_cache', $rows, 'pokemon_id');

        $cached = Supabase::select('pokemon_cache', [
            'pokemon_id' => 'in.(' . implode(',', $ids) . ')',
            'select'     => $fields,
        ]);
        $cachedData = $cached;
    }

    // Reordena según el orden pedido
    $byId = [];
    foreach ($cachedData as $r) $byId[(int)$r['pokemon_id']] = $r;
    $ordered = [];
    foreach ($ids as $id) if (isset($byId[$id])) $ordered[] = $byId[$id];
    return ['results' => $ordered, 'total' => (int)($page['count'] ?? count($ordered))];
}

function search_pokemons(string $query, int $limit = 10, int $offset = 0, string $type = ''): array {
    $query = trim($query);
    $utf16Query = function_exists('iconv') ? iconv('UTF-8', 'UTF-16LE', $query) : false;
    $queryLength = $utf16Query === false ? strlen($query) : (int)(strlen($utf16Query) / 2);
    if ($queryLength > 100) throw new Exception('La búsqueda no puede superar los 100 caracteres.');
    $query = function_exists('mb_strtolower') ? mb_strtolower($query, 'UTF-8') : strtolower($query);
    if ($query === '') throw new Exception('Escribe un nombre o número para buscar.');

    $catalog = pokeapi_get('pokemon?limit=2000&offset=0');
    if ($catalog === null || !isset($catalog['results'])) {
        throw new Exception('No se pudo conectar con el catálogo de Pokémon.');
    }

    $typeIds = $type !== '' ? array_fill_keys(pokemon_ids_by_type($type), true) : null;
    $matches = [];
    foreach ($catalog['results'] as $entry) {
        if (!preg_match('#/pokemon/(\d+)/?$#', $entry['url'] ?? '', $match)) continue;
        $id = (int)$match[1];
        $name = (string)($entry['name'] ?? '');
        $name = function_exists('mb_strtolower') ? mb_strtolower($name, 'UTF-8') : strtolower($name);
        if (($typeIds === null || isset($typeIds[$id])) &&
            (strpos($name, $query) !== false || (ctype_digit($query) && strpos((string)$id, $query) === 0))) {
            $matches[] = $id;
        }
    }

    $total = count($matches);
    $results = [];
    foreach (array_slice($matches, $offset, $limit) as $id) {
        $results[] = get_pokemon($id);
    }
    return ['results' => $results, 'total' => $total];
}

function get_pokemon($idOrName): array {
    if (is_numeric($idOrName)) {
        $cached = Supabase::select('pokemon_cache', ['pokemon_id' => 'eq.' . (int)$idOrName]);
        if ($cached && isset($cached[0]['height']) && isset($cached[0]['weight'])) return $cached[0];
    }

    $raw = pokeapi_get('pokemon/' . urlencode((string)$idOrName));
    if (empty($raw['id'])) throw new Exception('No se encontró ese Pokémon. Comprueba el nombre o el número.', 404);

    $row = map_pokemon_to_cache($raw);
    Supabase::upsert('pokemon_cache', [$row], 'pokemon_id');
    return $row;
}

function list_natures(): array {
    $cached = Supabase::select('natures', [
        'select' => 'id,name,increased_stat,decreased_stat',
        'order'  => 'id.asc',
    ]);
    if (count($cached) >= 20) return $cached;

    $page = pokeapi_get('nature?limit=50');
    if (empty($page['results'])) return $cached;

    $rows = [];
    foreach ($page['results'] as $r) {
        $slug = basename($r['url']);
        $detail = pokeapi_get('nature/' . $slug);
        if (!$detail) continue;
        $rows[] = [
            'id'             => (int)$detail['id'],
            'name'           => $detail['name'],
            'increased_stat' => $detail['increased_stat']['name'] ?? null,
            'decreased_stat' => $detail['decreased_stat']['name'] ?? null,
        ];
    }
    if ($rows) Supabase::upsert('natures', $rows, 'id');

    return Supabase::select('natures', [
        'select' => 'id,name,increased_stat,decreased_stat',
        'order'  => 'id.asc',
    ]);
}

function list_pokemon_moves(int $pokemonId): array {
    if ($pokemonId < 1) throw new Exception('El identificador del Pokémon no es válido.', 400);

    $raw = pokeapi_get('pokemon/' . $pokemonId);
    if (empty($raw['id']) || !isset($raw['moves']) || !is_array($raw['moves'])) {
        throw new Exception('No se pudieron cargar los movimientos de este Pokémon.', 502);
    }

    $moves = [];
    foreach ($raw['moves'] as $entry) {
        $name = $entry['move']['name'] ?? '';
        if (is_string($name) && preg_match('/^[a-z0-9-]{1,60}$/', $name)) $moves[] = $name;
    }
    $moves = array_values(array_unique($moves));
    sort($moves, SORT_NATURAL);
    return $moves;
}

function list_items(): array {
    $cached = Supabase::select('items_cache', [
        'select' => 'item_id,name,image,description',
        'order'  => 'name.asc',
        'limit'  => 1000,
    ]);
    if (count($cached) >= 50) return $cached;

    $attr = pokeapi_get('item-attribute/held-items');
    if (empty($attr['items'])) return $cached;

    $rows = [];
    foreach ($attr['items'] as $it) {
        if (preg_match('#/item/(\d+)/?$#', $it['url'], $m)) {
            $rows[] = [
                'item_id'  => (int)$m[1],
                'name'     => $it['name'],
                'category' => null,
            ];
        }
    }
    if ($rows) Supabase::upsert('items_cache', $rows, 'item_id');

    return Supabase::select('items_cache', [
        'select' => 'item_id,name,image,description',
        'order'  => 'name.asc',
        'limit'  => 1000,
    ]);
}

function get_item_details(int $itemId): array {
    if ($itemId < 1) throw new Exception('El identificador del objeto no es válido.', 400);

    $cached = Supabase::select('items_cache', [
        'item_id' => 'eq.' . $itemId,
        'select'  => 'item_id,name,image,description',
    ]);
    if ($cached && !empty($cached[0]['image']) && !empty($cached[0]['description'])) {
        return $cached[0];
    }

    $raw = pokeapi_get('item/' . $itemId);
    if (empty($raw['id'])) throw new Exception('No se pudo cargar la información del objeto.', 502);

    $description = '';
    foreach (['es', 'en'] as $language) {
        foreach ($raw['effect_entries'] ?? [] as $entry) {
            if (($entry['language']['name'] ?? '') !== $language) continue;
            $description = trim((string)($entry['short_effect'] ?? $entry['effect'] ?? ''));
            if ($description !== '') break 2;
        }
    }
    if ($description === '') {
        foreach (['es', 'en'] as $language) {
            foreach ($raw['flavor_text_entries'] ?? [] as $entry) {
                if (($entry['language']['name'] ?? '') !== $language) continue;
                $description = trim((string)($entry['text'] ?? ''));
                if ($description !== '') break 2;
            }
        }
    }

    $row = [
        'item_id' => (int)$raw['id'],
        'name' => (string)($raw['name'] ?? $cached[0]['name'] ?? ''),
        'image' => $raw['sprites']['default'] ?? null,
        'description' => $description !== '' ? preg_replace('/\s+/', ' ', $description) : null,
    ];
    Supabase::upsert('items_cache', [$row], 'item_id');
    return $row;
}

// ---------- Router ----------

if (realpath($_SERVER['SCRIPT_FILENAME'] ?? '') === realpath(__FILE__)) {
    $action = $_GET['action'] ?? '';
    try {
        switch ($action) {
            case 'list':
                respond(list_pokemons(
                    max(1, min(100, (int)($_GET['limit']  ?? 20))),
                    max(0, (int)($_GET['offset'] ?? 0)),
                    (string)($_GET['type'] ?? '')
                ));

            case 'search':
                respond(search_pokemons(
                    (string)($_GET['q'] ?? ''),
                    max(1, min(50, (int)($_GET['limit'] ?? 10))),
                    max(0, (int)($_GET['offset'] ?? 0)),
                    (string)($_GET['type'] ?? '')
                ));

            case 'detail':
                respond(get_pokemon($_GET['id'] ?? ''));

            case 'moves':
                respond(list_pokemon_moves((int)($_GET['id'] ?? 0)));

            case 'natures':
                respond(list_natures());

            case 'items':
                respond(list_items());

            case 'item_detail':
                respond(get_item_details((int)($_GET['id'] ?? 0)));

            default:
                respond(['error' => 'Esta acción no está disponible.'], 400);
        }
    } catch (Throwable $e) {
        respond(['error' => $e->getMessage()], 500);
    }
}