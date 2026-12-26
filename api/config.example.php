<?php

// Copia este archivo a api/config.php y rellena los valores de tu entorno.
// No subas config.php ni claves service_role a Git.

return [
    'supabase_url' => 'https://YOUR_PROJECT_REF.supabase.co',
    'supabase_anon_key' => 'YOUR_SUPABASE_ANON_OR_PUBLISHABLE_KEY',
    // Obligatoria para las operaciones de persistencia del backend; nunca pública.
    'supabase_service_key' => 'YOUR_SERVER_SIDE_SERVICE_ROLE_KEY',

    'pokeapi_base' => 'https://pokeapi.co/api/v2',

    'app_url' => 'https://your-host.example/poke-manager/index.html#/',
];
