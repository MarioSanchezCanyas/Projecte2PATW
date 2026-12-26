<?php
// api/db.php
// Capa de datos compartida: carga configuración, inicia sesión segura y ofrece
// al backend un cliente mínimo para PostgREST/Supabase mediante cURL.

$cfgFile = __DIR__ . '/config.php';
if (!file_exists($cfgFile)) {
    error_log('api/db.php: server configuration is missing.');
    http_response_code(500);
    header('Content-Type: application/json; charset=utf-8');
    echo json_encode(['error' => 'El servicio no está configurado. Contacta con quien lo administra.']);
    exit;
}
$GLOBALS['PM_CFG'] = require $cfgFile;

if (session_status() === PHP_SESSION_NONE) {
    ini_set('session.use_strict_mode', '1');
    session_set_cookie_params([
        'lifetime' => 0,
        'path' => '/',
        'domain' => '',
        'secure' => (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off') || (($_SERVER['SERVER_PORT'] ?? '') === '443'),
        'httponly' => true,
        'samesite' => 'Lax',
    ]);
    session_start();
}

// ---------- Helpers generales ----------

function respond($data, int $status = 200): void {
    http_response_code($status);
    header('Content-Type: application/json; charset=utf-8');
    echo json_encode($data);
    exit;
}

function json_body(): array {
    $raw = file_get_contents('php://input');
    $data = json_decode($raw, true);
    return is_array($data) ? $data : [];
}

function current_user_id(): ?string {
    return $_SESSION['user_id'] ?? null;
}

function require_auth(): string {
    $uid = current_user_id();
    if (!$uid) respond(['error' => 'No autenticado'], 401);
    return $uid;
}

function validate_uuid($value, string $field): string {
    if (!is_string($value) || !preg_match('/\A[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}\z/i', $value)) {
        throw new Exception($field . ' no es válido.', 400);
    }
    return $value;
}

function require_string_value($value, string $field): string {
    if (!is_string($value)) throw new Exception($field . ' debe ser texto.', 400);
    return $value;
}

function parse_integer_value($value, string $field): int {
    if (is_int($value)) return $value;
    if (is_string($value) && preg_match('/\A-?\d+\z/', $value)) return (int)$value;
    throw new Exception($field . ' debe ser un número entero.', 400);
}

function parse_boolean_value($value, string $field): bool {
    if (is_bool($value)) return $value;
    if ($value === 0 || $value === 1 || $value === '0' || $value === '1') return (bool)$value;
    throw new Exception($field . ' no es válido.', 400);
}

function postgrest_eq(string $value): string {
    $escaped = str_replace(['\\', '"'], ['\\\\', '\\"'], $value);
    return 'eq."' . $escaped . '"';
}

class DataAccessException extends RuntimeException {}

function respond_api_error(Throwable $error, string $fallback, string $context): void {
    if ($error instanceof DataAccessException) {
        error_log($context . ': ' . $error->getMessage());
        respond(['error' => $fallback], 502);
    }

    $status = (int)$error->getCode();
    if ($status >= 400 && $status < 500) {
        respond(['error' => $error->getMessage()], $status);
    }

    if ($error instanceof Exception && $status === 0) {
        respond(['error' => $error->getMessage()], 400);
    }

    error_log($context . ': ' . $error->getMessage());
    respond(['error' => $fallback], 500);
}

// ---------- Cliente Supabase ----------

class Supabase {
    private static ?string $url = null;
    private static ?string $key = null;

    private static function init(): void {
        if (self::$url !== null) return;
        $cfg = $GLOBALS['PM_CFG'];
        $url = trim((string)($cfg['supabase_url'] ?? ''));
        $key = trim((string)($cfg['supabase_service_key'] ?? ''));
        $scheme = strtolower((string)parse_url($url, PHP_URL_SCHEME));
        if ($url === '' || !filter_var($url, FILTER_VALIDATE_URL) || $scheme !== 'https' || $key === '' || $key === 'YOUR_SERVER_SIDE_SERVICE_ROLE_KEY') {
            throw new DataAccessException('Supabase server-side configuration is incomplete.');
        }
        self::$url = rtrim($url, '/') . '/rest/v1';
        self::$key = $key;
    }

    private static function qs(array $params): string {
        if (!$params) return '';
        return http_build_query($params, '', '&', PHP_QUERY_RFC3986);
    }

    private static function request(string $method, string $path, $body = null, array $query = [], array $extraHeaders = []): array {
        self::init();
        $url = self::$url . '/' . ltrim($path, '/');
        $q = self::qs($query);
        if ($q) $url .= '?' . $q;

        $headers = array_merge([
            'apikey: ' . self::$key,
            'Authorization: Bearer ' . self::$key,
            'Content-Type: application/json',
            'Accept: application/json',
        ], $extraHeaders);

        $ch = curl_init($url);
        curl_setopt_array($ch, [
            CURLOPT_RETURNTRANSFER => true,
            CURLOPT_CUSTOMREQUEST  => $method,
            CURLOPT_HTTPHEADER     => $headers,
            CURLOPT_TIMEOUT        => 20,
            CURLOPT_SSL_VERIFYPEER => true,
            CURLOPT_SSL_VERIFYHOST => 2,
        ]);
        if ($body !== null) {
            curl_setopt($ch, CURLOPT_POSTFIELDS, json_encode($body));
        }
        $resp   = curl_exec($ch);
        $status = curl_getinfo($ch, CURLINFO_HTTP_CODE);
        $err    = curl_error($ch);
        curl_close($ch);

        if ($resp === false) {
            throw new DataAccessException('Supabase cURL: ' . ($err ?: 'Unknown transport error'));
        }

        $data = null;
        if ($resp !== '') {
            $data = json_decode($resp, true);
            if (json_last_error() !== JSON_ERROR_NONE || !is_array($data)) {
                throw new DataAccessException('Supabase returned an invalid response.');
            }
        }
        if ($status >= 400) {
            $msg = is_array($data) ? ($data['message'] ?? json_encode($data)) : (string)$resp;
            throw new DataAccessException("Supabase error ({$status}): {$msg}");
        }
        return $data ?? [];
    }

    public static function select(string $table, array $query = []): array {
        return self::request('GET', $table, null, $query);
    }

    public static function insert(string $table, array $rows): array {
        return self::request('POST', $table, $rows, [], ['Prefer: return=representation']);
    }

    public static function upsert(string $table, array $rows, string $onConflict = ''): array {
        $query = [];
        if ($onConflict) $query['on_conflict'] = $onConflict;
        return self::request('POST', $table, $rows, $query, [
            'Prefer: resolution=merge-duplicates,return=representation',
        ]);
    }

    public static function update(string $table, array $body, array $filters): array {
        return self::request('PATCH', $table, $body, $filters, ['Prefer: return=representation']);
    }

    public static function delete(string $table, array $filters): array {
        return self::request('DELETE', $table, null, $filters, ['Prefer: return=representation']);
    }
}