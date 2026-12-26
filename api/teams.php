<?php
// api/teams.php
require_once __DIR__ . '/db.php';

// Reglas de equipos: valida nombres, tamaños y configuraciones competitivas,
// calcula estadísticas finales y comprueba la propiedad antes de modificar.
header('Content-Type: application/json; charset=utf-8');

// ---------- Validaciones y cálculos ----------

function team_integer($value, string $label): int {
    return parse_integer_value($value, $label);
}

function team_boolean($value, string $label): bool {
    return parse_boolean_value($value, $label);
}

function validate_member_payload(array $b): void {
    $level = team_integer($b['level'] ?? 50, 'El nivel');
    if ($level < 1 || $level > 100) throw new Exception('El nivel debe estar entre 1 y 100.');

    $sumEv = 0;
    foreach (['hp','atk','def','spa','spd','spe'] as $s) {
        $iv = team_integer($b["iv_$s"] ?? 31, "El IV de $s");
        $ev = team_integer($b["ev_$s"] ?? 0, "El EV de $s");
        if ($iv < 0 || $iv > 31) throw new Exception("El IV de $s debe estar entre 0 y 31.");
        if ($ev < 0 || $ev > 252) throw new Exception("El EV de $s debe estar entre 0 y 252.");
        $sumEv += $ev;
    }
    if ($sumEv > 510) throw new Exception('La suma de EV no puede superar 510.');
}

function validate_team_name(string $name): void {
    if ($name === '') throw new Exception('Escribe un nombre para el equipo.');
    $utf16 = function_exists('iconv') ? iconv('UTF-8', 'UTF-16LE', $name) : false;
    $length = $utf16 === false ? strlen($name) : (int)(strlen($utf16) / 2);
    if ($length > 50) throw new Exception('El nombre del equipo no puede superar los 50 caracteres.');
}

function compute_stats(array $m, array $p, array $nature): array {
    $level = (int)$m['level'];
    $mult = ['atk'=>1.0,'def'=>1.0,'spa'=>1.0,'spd'=>1.0,'spe'=>1.0];
    $map  = ['attack'=>'atk','defense'=>'def','special-attack'=>'spa','special-defense'=>'spd','speed'=>'spe'];
    if (!empty($nature['increased_stat']) && isset($map[$nature['increased_stat']])) $mult[$map[$nature['increased_stat']]] = 1.1;
    if (!empty($nature['decreased_stat']) && isset($map[$nature['decreased_stat']])) $mult[$map[$nature['decreased_stat']]] = 0.9;

    $calc = function (int $base, int $iv, int $ev, float $mul, bool $isHp = false) use ($level): int {
        $inner = floor((2 * $base + $iv + floor($ev / 4)) * $level / 100);
        if ($isHp) return (int)($inner + $level + 10);
        return (int)floor(($inner + 5) * $mul);
    };

    return [
        'hp'  => $calc((int)$p['base_hp'],  (int)$m['iv_hp'],  (int)$m['ev_hp'],  1.0, true),
        'atk' => $calc((int)$p['base_atk'], (int)$m['iv_atk'], (int)$m['ev_atk'], $mult['atk']),
        'def' => $calc((int)$p['base_def'], (int)$m['iv_def'], (int)$m['ev_def'], $mult['def']),
        'spa' => $calc((int)$p['base_spa'], (int)$m['iv_spa'], (int)$m['ev_spa'], $mult['spa']),
        'spd' => $calc((int)$p['base_spd'], (int)$m['iv_spd'], (int)$m['ev_spd'], $mult['spd']),
        'spe' => $calc((int)$p['base_spe'], (int)$m['iv_spe'], (int)$m['ev_spe'], $mult['spe']),
    ];
}

function team_with_members(string $uid, string $teamId): array {
    $team = Supabase::select('teams', [
        'id'      => 'eq.' . $teamId,
        'user_id' => 'eq.' . $uid,
    ]);
    if (!$team) throw new Exception('No se encontró el equipo.', 404);
    $team = $team[0];

    $members = Supabase::select('team_pokemon', [
        'team_id' => 'eq.' . $teamId,
        'select'  => '*,pokemon_cache(*),natures(*),items_cache(*)',
        'order'   => 'slot.asc',
    ]);

    foreach ($members as &$m) {
        if (!empty($m['pokemon_cache'])) {
            $m['final_stats'] = compute_stats($m, $m['pokemon_cache'], $m['natures'] ?? []);
        } else {
            $m['final_stats'] = null;
        }
    }
    unset($m);

    $team['members'] = $members;
    return $team;
}

// ---------- Router ----------

try {
    $uid = require_auth();
    $action = $_GET['action'] ?? '';
    $method = $_SERVER['REQUEST_METHOD'];

    // LIST
    if ($action === 'list' && $method === 'GET') {
        $teams = Supabase::select('teams', [
            'user_id' => 'eq.' . $uid,
            'order'   => 'created_at.desc',
        ]);
        // Cuenta miembros
        foreach ($teams as &$t) {
            $members = Supabase::select('team_pokemon', [
                'team_id' => 'eq.' . $t['id'],
                'select'  => 'id,pokemon_id,slot,is_shiny,pokemon_cache(name,sprite_default,sprite_shiny,types)',
                'order'   => 'slot.asc',
            ]);
            $t['members'] = $members;
        }
        unset($t);
        respond($teams);
    }

    // CREATE
    if ($action === 'create' && $method === 'POST') {
        $b = json_body();
        $name    = trim(require_string_value($b['name'] ?? '', 'El nombre del equipo'));
        $maxSize = team_integer($b['max_size'] ?? 6, 'El tamaño del equipo');
        validate_team_name($name);
        if ($maxSize < 1 || $maxSize > 6) throw new Exception('El equipo debe tener entre 1 y 6 plazas.');

        $rows = Supabase::insert('teams', [[
            'user_id'  => $uid,
            'name'     => $name,
            'max_size' => $maxSize,
        ]]);
        respond($rows[0] ?? [], 201);
    }

    // GET detalle con miembros + stats
    if ($action === 'get' && $method === 'GET') {
        $teamId = $_GET['id'] ?? '';
        if (!$teamId) throw new Exception('Falta el identificador del equipo.');
        $teamId = validate_uuid($teamId, 'El identificador del equipo');
        respond(team_with_members($uid, $teamId));
    }

    // UPDATE (nombre y/o max_size)
    if ($action === 'update' && $method === 'POST') {
        $b = json_body();
        $teamId  = $b['id'] ?? '';
        $name    = $b['name'] ?? null;
        $maxSize = $b['max_size'] ?? null;
        if (!$teamId) throw new Exception('Falta el identificador del equipo.');
        $teamId = validate_uuid($teamId, 'El identificador del equipo');

        $ownedTeam = Supabase::select('teams', [
            'id' => 'eq.' . $teamId,
            'user_id' => 'eq.' . $uid,
            'select' => 'id',
        ]);
        if (!$ownedTeam) throw new Exception('No se encontró el equipo.', 404);

        $patch = [];
        if ($name !== null) {
            $name = trim(require_string_value($name, 'El nombre del equipo'));
            validate_team_name($name);
            $patch['name'] = $name;
        }
        if ($maxSize !== null) {
            $maxSize = team_integer($maxSize, 'El tamaño del equipo');
            if ($maxSize < 1 || $maxSize > 6) throw new Exception('El equipo debe tener entre 1 y 6 plazas.');
            $members = Supabase::select('team_pokemon', [
                'team_id' => 'eq.' . $teamId,
                'select' => 'slot',
            ]);
            foreach ($members as $member) {
                if ((int)$member['slot'] > $maxSize) {
                    throw new Exception('No puedes reducir el tamaño por debajo de las plazas ocupadas.', 400);
                }
            }
            $patch['max_size'] = $maxSize;
        }
        if (!$patch) throw new Exception('No hay cambios que guardar.');

        Supabase::update('teams', $patch, ['id' => 'eq.' . $teamId, 'user_id' => 'eq.' . $uid]);
        respond(['ok' => true]);
    }

    // DELETE
    if ($action === 'delete' && $method === 'DELETE') {
        $b = json_body();
        $teamId = $b['id'] ?? ($_GET['id'] ?? '');
        if (!$teamId) throw new Exception('Falta el identificador del equipo.');
        $teamId = validate_uuid($teamId, 'El identificador del equipo');
        Supabase::delete('teams', ['id' => 'eq.' . $teamId, 'user_id' => 'eq.' . $uid]);
        respond(['ok' => true]);
    }

    // ADD MEMBER
    if ($action === 'add_member' && $method === 'POST') {
        $b = json_body();
        $teamId    = $b['team_id']    ?? '';
        if (!$teamId || !isset($b['pokemon_id'], $b['slot'], $b['nature_id'])) {
            throw new Exception('Faltan datos obligatorios para añadir el Pokémon.');
        }
        $teamId = validate_uuid($teamId, 'El identificador del equipo');
        $pokemonId = team_integer($b['pokemon_id'], 'El identificador del Pokémon');
        $slot = team_integer($b['slot'], 'La plaza del equipo');
        $natureId = team_integer($b['nature_id'], 'La naturaleza');
        if ($pokemonId < 1 || $slot < 1 || $natureId < 1) {
            throw new Exception('Los identificadores y la plaza deben ser positivos.', 400);
        }

        $teamRows = Supabase::select('teams', ['id' => 'eq.' . $teamId, 'user_id' => 'eq.' . $uid]);
        if (!$teamRows) throw new Exception('No se encontró el equipo.', 404);
        $team = $teamRows[0];

        if ($slot < 1 || $slot > (int)$team['max_size']) {
            throw new Exception("La plaza debe estar entre 1 y " . $team['max_size'] . ".");
        }
        $occupiedSlot = Supabase::select('team_pokemon', [
            'team_id' => 'eq.' . $teamId,
            'slot' => 'eq.' . $slot,
            'select' => 'id',
        ]);
        if ($occupiedSlot) throw new Exception('La plaza seleccionada ya está ocupada.', 409);

        $pokemonRows = Supabase::select('pokemon_cache', ['pokemon_id' => 'eq.' . $pokemonId]);
        if (!$pokemonRows) throw new Exception('No se encontró el Pokémon. Vuelve a buscarlo e inténtalo de nuevo.', 404);

        $natureRows = Supabase::select('natures', ['id' => 'eq.' . $natureId]);
        if (!$natureRows) throw new Exception('No se encontró la naturaleza seleccionada.', 404);

        validate_member_payload($b);
        $heldItemId = null;
        if (isset($b['held_item_id']) && $b['held_item_id'] !== '') {
            $heldItemId = team_integer($b['held_item_id'], 'El objeto');
            if ($heldItemId < 1 || !Supabase::select('items_cache', ['item_id' => 'eq.' . $heldItemId, 'select' => 'item_id'])) {
                throw new Exception('No se encontró el objeto seleccionado.', 404);
            }
        }
        $isShiny = team_boolean($b['is_shiny'] ?? false, 'La variante del Pokémon');

        $row = [
            'team_id'       => $teamId,
            'pokemon_id'    => $pokemonId,
            'slot'          => $slot,
            'level'         => (int)($b['level'] ?? 50),
            'nature_id'     => $natureId,
            'held_item_id'  => $heldItemId,
            'is_shiny'      => $isShiny,
            'iv_hp'  => (int)($b['iv_hp']  ?? 31), 'iv_atk' => (int)($b['iv_atk'] ?? 31),
            'iv_def' => (int)($b['iv_def'] ?? 31), 'iv_spa' => (int)($b['iv_spa'] ?? 31),
            'iv_spd' => (int)($b['iv_spd'] ?? 31), 'iv_spe' => (int)($b['iv_spe'] ?? 31),
            'ev_hp'  => (int)($b['ev_hp']  ?? 0),  'ev_atk' => (int)($b['ev_atk'] ?? 0),
            'ev_def' => (int)($b['ev_def'] ?? 0),  'ev_spa' => (int)($b['ev_spa'] ?? 0),
            'ev_spd' => (int)($b['ev_spd'] ?? 0),  'ev_spe' => (int)($b['ev_spe'] ?? 0),
        ];

        $inserted = Supabase::insert('team_pokemon', [$row]);
        respond($inserted[0] ?? [], 201);
    }

    // UPDATE MEMBER
    if ($action === 'update_member' && $method === 'POST') {
        $b = json_body();
        $memberId = $b['id'] ?? '';
        if (!$memberId) throw new Exception('Falta el identificador del Pokémon del equipo.');
        $memberId = validate_uuid($memberId, 'El identificador del Pokémon del equipo');

        // Verifica propiedad
        $rows = Supabase::select('team_pokemon', [
            'id'     => 'eq.' . $memberId,
            'select' => '*,teams!inner(user_id)',
        ]);
        if (!$rows) throw new Exception('No se encontró el Pokémon del equipo.', 404);
        if (($rows[0]['teams']['user_id'] ?? null) !== $uid) throw new Exception('No tienes permiso para modificar este equipo.', 403);

        validate_member_payload($b);

        $patch = [];
        if (array_key_exists('level', $b)) $patch['level'] = team_integer($b['level'], 'El nivel');
        if (array_key_exists('nature_id', $b)) {
            $natureId = team_integer($b['nature_id'], 'La naturaleza');
            if ($natureId < 1 || !Supabase::select('natures', ['id' => 'eq.' . $natureId, 'select' => 'id'])) {
                throw new Exception('No se encontró la naturaleza seleccionada.', 404);
            }
            $patch['nature_id'] = $natureId;
        }
        if (array_key_exists('held_item_id', $b)) {
            $itemId = $b['held_item_id'] === null || $b['held_item_id'] === ''
                ? null
                : team_integer($b['held_item_id'], 'El objeto');
            if ($itemId !== null && ($itemId < 1 || !Supabase::select('items_cache', ['item_id' => 'eq.' . $itemId, 'select' => 'item_id']))) {
                throw new Exception('No se encontró el objeto seleccionado.', 404);
            }
            $patch['held_item_id'] = $itemId;
        }
        if (array_key_exists('is_shiny', $b)) $patch['is_shiny'] = team_boolean($b['is_shiny'], 'La variante del Pokémon');
        foreach (['iv','ev'] as $prefix) {
            foreach (['hp','atk','def','spa','spd','spe'] as $s) {
                $k = "{$prefix}_{$s}";
                if (array_key_exists($k, $b)) $patch[$k] = team_integer($b[$k], "El campo $k");
            }
        }
        if (!$patch) throw new Exception('No hay cambios que guardar.');

        Supabase::update('team_pokemon', $patch, ['id' => 'eq.' . $memberId]);
        respond(['ok' => true]);
    }

    // REMOVE MEMBER
    if ($action === 'remove_member' && $method === 'DELETE') {
        $b = json_body();
        $memberId = $b['id'] ?? ($_GET['id'] ?? '');
        if (!$memberId) throw new Exception('Falta el identificador del Pokémon del equipo.');
        $memberId = validate_uuid($memberId, 'El identificador del Pokémon del equipo');

        $rows = Supabase::select('team_pokemon', [
            'id'     => 'eq.' . $memberId,
            'select' => 'id,teams!inner(user_id)',
        ]);
        if (!$rows) throw new Exception('No se encontró el Pokémon del equipo.', 404);
        if (($rows[0]['teams']['user_id'] ?? null) !== $uid) throw new Exception('No tienes permiso para modificar este equipo.', 403);

        Supabase::delete('team_pokemon', ['id' => 'eq.' . $memberId]);
        respond(['ok' => true]);
    }

    respond(['error' => 'Esta acción no está disponible.'], 400);

} catch (Throwable $e) {
    respond_api_error($e, 'No se pudo completar la operación del equipo.', 'teams.php');
}