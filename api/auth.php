<?php
require_once __DIR__ . '/db.php';

$action = $_GET['action'] ?? '';
$method = $_SERVER['REQUEST_METHOD'];

function character_length(string $value): int {
    if (function_exists('iconv')) {
        $utf16 = iconv('UTF-8', 'UTF-16LE', $value);
        if ($utf16 !== false) return (int)(strlen($utf16) / 2);
    }
    $length = preg_match_all('/./us', $value);
    return $length === false ? strlen($value) : $length;
}

try {
    if ($action === 'oauth_exchange' && $method === 'POST') {
        $b = json_body();
        $accessToken = trim((string)($b['access_token'] ?? ''));
        if (!$accessToken) throw new Exception('Token OAuth no proporcionado', 401);

        $cfg = $GLOBALS['PM_CFG'];
        $ch = curl_init(rtrim($cfg['supabase_url'], '/') . '/auth/v1/user');
        curl_setopt_array($ch, [
            CURLOPT_RETURNTRANSFER => true,
            CURLOPT_HTTPHEADER => [
                'apikey: ' . ($cfg['supabase_anon_key'] ?: ''),
                'Authorization: Bearer ' . $accessToken,
            ],
        ]);
        $response = curl_exec($ch);
        $status = (int)curl_getinfo($ch, CURLINFO_HTTP_CODE);
        curl_close($ch);
        if ($status !== 200) throw new Exception('No se pudo validar la sesión OAuth', 401);

        $authUser = json_decode((string)$response, true);
        $authId = $authUser['id'] ?? null;
        $email = trim((string)($authUser['email'] ?? ''));
        if (!$authId || !$email) throw new Exception('La cuenta OAuth no contiene identidad válida', 401);

        $rows = Supabase::select('users', [
            'id' => 'eq.' . $authId,
            'select' => 'id,username,email',
        ]);
        if (!$rows) {
            $rows = Supabase::select('users', [
                'email' => 'eq.' . $email,
                'select' => 'id,username,email',
            ]);
        }
        if (!$rows) {
            $metadata = $authUser['user_metadata'] ?? [];
            $username = trim((string)($metadata['full_name'] ?? $metadata['name'] ?? explode('@', $email)[0]));
            if (strlen($username) < 3) $username = 'Entrenador';
            $inserted = Supabase::insert('users', [[
                'id' => $authId,
                'username' => $username,
                'email' => $email,
                'password_hash' => password_hash(bin2hex(random_bytes(32)), PASSWORD_DEFAULT),
            ]]);
            $rows = $inserted ?: [[
                'id' => $authId,
                'username' => $username,
                'email' => $email,
            ]];
        }

        $_SESSION['user_id'] = $rows[0]['id'];
        $_SESSION['username'] = $rows[0]['username'] ?? '';
        respond(['ok' => true, 'user' => $rows[0]]);
    }

    if ($action === 'register' && $method === 'POST') {
        $b = json_body();
        $username = trim($b['username'] ?? '');
        $email    = trim($b['email']    ?? '');
        $password = (string)($b['password'] ?? '');

        $usernameLength = character_length($username);
        if ($usernameLength < 3) throw new Exception('El nombre debe tener al menos 3 caracteres.');
        if ($usernameLength > 40) throw new Exception('El nombre no puede superar los 40 caracteres.');
        if (!filter_var($email, FILTER_VALIDATE_EMAIL)) throw new Exception('Escribe un correo electrónico válido.');
        if (character_length($password) < 6) throw new Exception('La contraseña debe tener al menos 6 caracteres.');

        $existing = Supabase::select('users', [
            'or' => "(username.eq.{$username},email.eq.{$email})",
            'select' => 'id',
        ]);
        if ($existing) throw new Exception('Ese nombre o correo ya está registrado. Prueba con otros datos.');

        $rows = Supabase::insert('users', [[
            'username'      => $username,
            'email'         => $email,
            'password_hash' => password_hash($password, PASSWORD_DEFAULT),
        ]]);
        respond(['ok' => true, 'id' => $rows[0]['id']], 201);
    }

    if ($action === 'login' && $method === 'POST') {
        $b = json_body();
        $email    = trim($b['email']    ?? '');
        $password = (string)($b['password'] ?? '');

        $rows = Supabase::select('users', [
            'email'  => 'eq.' . $email,
            'select' => 'id,username,email,password_hash',
        ]);
        if (!$rows || !password_verify($password, $rows[0]['password_hash'])) {
            throw new Exception('El correo o la contraseña no son correctos. Revisa los datos e inténtalo de nuevo.', 401);
        }
        $_SESSION['user_id']   = $rows[0]['id'];
        $_SESSION['username']  = $rows[0]['username'];

        unset($rows[0]['password_hash']);
        respond(['ok' => true, 'user' => $rows[0]]);
    }

    if ($action === 'logout' && $method === 'POST') {
        session_destroy();
        respond(['ok' => true]);
    }

    if ($action === 'me') {
        if (empty($_SESSION['user_id'])) respond(['error' => 'No has iniciado sesión.'], 401);
        respond([
            'id'       => $_SESSION['user_id'],
            'username' => $_SESSION['username'] ?? '',
        ]);
    }

    respond(['error' => 'Esta acción no está disponible.'], 400);
} catch (Throwable $e) {
    $status = $e->getCode() >= 400 && $e->getCode() < 600 ? $e->getCode() : 500;
    respond(['error' => $e->getMessage()], $status);
}