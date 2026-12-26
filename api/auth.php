<?php
require_once __DIR__ . '/db.php';

// Capa de autenticación: valida credenciales, crea la sesión PHP y intercambia
// la identidad OAuth validada por el proveedor antes de registrar al usuario.
class AuthException extends Exception {
    public function __construct(string $message, public string $errorCode, int $status = 400) {
        parent::__construct($message, $status);
    }
}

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
        if (!$accessToken) throw new AuthException('Token OAuth no proporcionado', 'AUTH-001', 401);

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
        if ($status !== 200) throw new AuthException('No se pudo validar la sesión OAuth', 'AUTH-002', 401);

        $authUser = json_decode((string)$response, true);
        $authId = $authUser['id'] ?? null;
        $email = trim((string)($authUser['email'] ?? ''));
        if (!$authId || !$email) throw new AuthException('La cuenta OAuth no contiene identidad válida', 'AUTH-003', 401);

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

        session_regenerate_id(true);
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
        if ($usernameLength < 3) throw new Exception('El nombre debe tener al menos 3 caracteres.', 400);
        if ($usernameLength > 40) throw new Exception('El nombre no puede superar los 40 caracteres.', 400);
        if (!filter_var($email, FILTER_VALIDATE_EMAIL)) throw new Exception('Escribe un correo electrónico válido.', 400);
        if (character_length($password) < 6) throw new Exception('La contraseña debe tener al menos 6 caracteres.', 400);

        $existing = Supabase::select('users', [
            'or' => "(username.eq.{$username},email.eq.{$email})",
            'select' => 'id',
        ]);
        if ($existing) throw new Exception('Ese nombre o correo ya está registrado. Prueba con otros datos.', 409);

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
        session_regenerate_id(true);
        $_SESSION['user_id']   = $rows[0]['id'];
        $_SESSION['username']  = $rows[0]['username'];

        unset($rows[0]['password_hash']);
        respond(['ok' => true, 'user' => $rows[0]]);
    }

    if ($action === 'logout' && $method === 'POST') {
        session_destroy();
        if (ini_get('session.use_cookies')) {
            $params = session_get_cookie_params();
            setcookie(session_name(), '', [
                'expires' => time() - 42000,
                'path' => $params['path'],
                'domain' => $params['domain'],
                'secure' => $params['secure'],
                'httponly' => $params['httponly'],
                'samesite' => $params['samesite'] ?? 'Lax',
            ]);
        }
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
    $code = $e instanceof AuthException ? $e->errorCode : 'AUTH-500';
    if ($e instanceof DataAccessException || $e instanceof Error || $e->getCode() >= 500) {
        error_log('auth.php: ' . $e->getMessage());
        respond(['error' => 'No se pudo completar la autenticación. Inténtalo de nuevo.', 'code' => $code], 500);
    }
    $status = $e->getCode() >= 400 && $e->getCode() < 500 ? $e->getCode() : 400;
    respond(['error' => $e->getMessage(), 'code' => $code], $status);
}