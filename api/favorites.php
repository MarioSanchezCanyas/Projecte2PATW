<?php
// api/favorites.php
require_once __DIR__ . '/db.php';

// Reglas de favoritos: toda operación exige sesión y usa el usuario autenticado
// como propietario; también evita guardar Pokémon que no existan en caché.
header('Content-Type: application/json; charset=utf-8');

try {
    $uid    = require_auth();
    $method = $_SERVER['REQUEST_METHOD'];

    if ($method === 'GET') {
        $rows = Supabase::select('favorites', [
            'user_id' => 'eq.' . $uid,
            'select'  => 'id,pokemon_id,is_shiny,created_at,pokemon_cache(*)',
            'order'   => 'created_at.desc',
        ]);
        respond($rows);
    }

    if ($method === 'POST') {
        $b = json_body();
        $pokemonId = parse_integer_value($b['pokemon_id'] ?? null, 'El identificador del Pokémon');
        $isShiny   = parse_boolean_value($b['is_shiny'] ?? false, 'La variante del Pokémon');
        if ($pokemonId <= 0) respond(['error' => 'Indica un número de Pokémon válido.'], 400);

        // Asegura que el Pokémon existe en caché
        $cached = Supabase::select('pokemon_cache', ['pokemon_id' => 'eq.' . $pokemonId]);
        if (!$cached) respond(['error' => 'No se encontró el Pokémon. Vuelve a buscarlo e inténtalo de nuevo.'], 404);

        $row = [
            'user_id'    => $uid,
            'pokemon_id' => $pokemonId,
            'is_shiny'   => $isShiny,
        ];
        Supabase::upsert('favorites', [$row], 'user_id,pokemon_id');
        respond(['ok' => true]);
    }

    if ($method === 'DELETE') {
        $b = json_body();
        $rawPokemonId = $b['pokemon_id'] ?? ($_GET['pokemon_id'] ?? null);
        $pokemonId = parse_integer_value($rawPokemonId, 'El identificador del Pokémon');
        if ($pokemonId <= 0) respond(['error' => 'Indica un número de Pokémon válido.'], 400);

        Supabase::delete('favorites', [
            'user_id'    => 'eq.' . $uid,
            'pokemon_id' => 'eq.' . $pokemonId,
        ]);
        respond(['ok' => true]);
    }

    respond(['error' => 'Esta acción no está disponible.'], 405);
} catch (Throwable $e) {
    respond_api_error($e, 'No se pudo completar la operación de favoritos.', 'favorites.php');
}