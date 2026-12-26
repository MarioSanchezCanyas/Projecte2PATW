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
        $accessToken = trim(require_string_value($b['access_token'] ?? '', 'El token de acceso'));
        if (!$accessToken) throw new AuthException('Token OAuth no proporcionado', 'AUTH-001', 401);

        $cfg = $GLOBALS['PM_CFG'];
        $supabaseUrl = trim((string)($cfg['supabase_url'] ?? ''));
        $anonKey = trim((string)($cfg['supabase_anon_key'] ?? ''));
        if (
            !filter_var($supabaseUrl, FILTER_VALIDATE_URL) ||
            strtolower((string)parse_url($supabaseUrl, PHP_URL_SCHEME)) !== 'https' ||
            $anonKey === ''
        ) {
            throw new AuthException('No se pudo validar la sesión OAuth', 'AUTH-002', 500);
        }
        $ch = curl_init(rtrim($supabaseUrl, '/') . '/auth/v1/user');
        curl_setopt_array($ch, [
            CURLOPT_RETURNTRANSFER => true,
            CURLOPT_CONNECTTIMEOUT => 5,
            CURLOPT_TIMEOUT => 15,
            CURLOPT_SSL_VERIFYPEER => true,
            CURLOPT_SSL_VERIFYHOST => 2,
            CURLOPT_HTTPHEADER => [
                'apikey: ' . $anonKey,
                'Authorization: Bearer ' . $accessToken,
            ],
        ]);
        $response = curl_exec($ch);
        $status = (int)curl_getinfo($ch, CURLINFO_HTTP_CODE);
        $curlError = curl_error($ch);
        curl_close($ch);
        if ($response === false) {
            error_log('auth.php: OAuth identity request failed: ' . $curlError);
            throw new AuthException('No se pudo validar la sesión OAuth', 'AUTH-002', 500);
        }
        if ($status !== 200) throw new AuthException('No se pudo validar la sesión OAuth', 'AUTH-002', 401);

        $authUser = json_decode((string)$response, true);
        $authId = $authUser['id'] ?? null;
        $emailValue = $authUser['email'] ?? null;
        if (
            !is_string($authId) ||
            !preg_match('/\A[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}\z/i', $authId) ||
            !is_string($emailValue)
        ) {
            throw new AuthException('La cuenta OAuth no contiene identidad válida', 'AUTH-003', 401);
        }
        $email = trim($emailValue);
        if (!filter_var($email, FILTER_VALIDATE_EMAIL)) {
            throw new AuthException('La cuenta OAuth no contiene identidad válida', 'AUTH-003', 401);
        }

        $rows = Supabase::select('users', [
            'id' => postgrest_eq((string)$authId),
            'select' => 'id,username,email',
        ]);
        if (!$rows) {
            $rows = Supabase::select('users', [
                'email' => postgrest_eq($email),
                'select' => 'id,username,email',
            ]);
        }
        if (!$rows) {
            $metadata = is_array($authUser['user_metadata'] ?? null) ? $authUser['user_metadata'] : [];
            $candidateName = $metadata['full_name'] ?? $metadata['name'] ?? explode('@', $email)[0];
            $username = is_string($candidateName) ? trim($candidateName) : '';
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
        $username = trim(require_string_value($b['username'] ?? '', 'El nombre'));
        $email    = trim(require_string_value($b['email'] ?? '', 'El correo electrónico'));
        $password = require_string_value($b['password'] ?? '', 'La contraseña');

        $usernameLength = character_length($username);
        if ($usernameLength < 3) throw new Exception('El nombre debe tener al menos 3 caracteres.', 400);
        if ($usernameLength > 40) throw new Exception('El nombre no puede superar los 40 caracteres.', 400);
        if (!filter_var($email, FILTER_VALIDATE_EMAIL)) throw new Exception('Escribe un correo electrónico válido.', 400);
        if (strlen($email) > 254) throw new Exception('El correo electrónico es demasiado largo.', 400);
        $passwordLength = character_length($password);
        if ($passwordLength < 6) throw new Exception('La contraseña debe tener al menos 6 caracteres.', 400);
        if ($passwordLength > 1024) throw new Exception('La contraseña es demasiado larga.', 400);

        $existingByUsername = Supabase::select('users', [
            'username' => postgrest_eq($username),
            'select' => 'id',
        ]);
        $existingByEmail = $existingByUsername ? [] : Supabase::select('users', [
            'email' => postgrest_eq($email),
            'select' => 'id',
        ]);
        $existing = $existingByUsername ?: $existingByEmail;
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
        $email    = trim(require_string_value($b['email'] ?? '', 'El correo electrónico'));
        $password = require_string_value($b['password'] ?? '', 'La contraseña');
        if (!filter_var($email, FILTER_VALIDATE_EMAIL) || strlen($email) > 254) {
            throw new Exception('Escribe un correo electrónico válido.', 400);
        }
        if (character_length($password) > 1024) {
            throw new Exception('La contraseña es demasiado larga.', 400);
        }

        $rows = Supabase::select('users', [
            'email'  => postgrest_eq($email),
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