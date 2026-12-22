<?php
declare(strict_types=1);

// ---------------------------------------------------------------------------
// Constants (matching api/server.js)
// ---------------------------------------------------------------------------
const JWT_ISSUER = 'pharmauniversal-api';
const MAX_LOGIN_ATTEMPTS = 5;
const LOCK_TIME_SECONDS = 900; // 15 minutes
const EMAIL_REGEX = '/^[^\s@]+@[^\s@]+\.[^\s@]+$/';
const AI_PROVIDERS_KEY = 'ai_chat_providers';
const DUMMY_PASSWORD_HASH = '$2b$12$C6UzMDM.H6dfI/f/IKxGhuX6r6Y7w6r6Y7w6r6Y7w6r6Y7w6r6Y7W';

const ALLOWED_ORDER_STATUSES = [
    'Pending',
    'Processing',
    'Paid',
    'Shipped',
    'Delivered',
    'Completed',
    'Cancelled',
];

const ALLOWED_AI_OPERATORS = ['openrouter', 'gemini', 'openai', 'agentrouter', 'custom'];

const CONFIG_FIELDS = [
    'siteName', 'tagline', 'logo', 'banners', 'heroContent', 'contact',
    'seo', 'localization', 'currencies', 'aiChat', 'socialLinks',
];

const PRODUCT_FIELDS = [
    'name', 'fullName', 'slug', 'image', 'category',
    'isAvailable', 'onFooter', 'onSale', 'features', 'packages', 'tags', 'description',
];

const CATEGORY_FIELDS = ['name', 'label', 'slug', 'image'];

const OFFER_FIELDS = [
    'title', 'subtitle', 'code', 'discountText', 'badgeText',
    'link', 'image', 'accentColor', 'validUntil', 'isActive', 'priority',
];

const BLOG_FIELDS = [
    'title', 'slug', 'excerpt', 'content', 'image',
    'author', 'category', 'tags', 'isPublished', 'publishedAt',
];

// ---------------------------------------------------------------------------
// .env loader (no Composer dependency needed)
// ---------------------------------------------------------------------------
function load_env_file(string $path): void
{
    if (!is_file($path) || !is_readable($path)) {
        return;
    }

    $lines = file($path, FILE_IGNORE_NEW_LINES | FILE_SKIP_EMPTY_LINES);
    if (!is_array($lines)) {
        return;
    }

    foreach ($lines as $line) {
        $line = trim($line);
        if ($line === '' || str_starts_with($line, '#')) {
            continue;
        }
        $pos = strpos($line, '=');
        if ($pos === false) {
            continue;
        }
        $key = trim(substr($line, 0, $pos));
        $val = trim(substr($line, $pos + 1));

        if ($key === '' || array_key_exists($key, $_ENV) || getenv($key) !== false) {
            continue;
        }

        if (
            (str_starts_with($val, '"') && str_ends_with($val, '"')) ||
            (str_starts_with($val, "'") && str_ends_with($val, "'"))
        ) {
            $val = substr($val, 1, -1);
        }

        $_ENV[$key] = $val;
        putenv($key . '=' . $val);
    }
}

function env_val(string $key, string $default = ''): string
{
    if (isset($_ENV[$key]) && $_ENV[$key] !== '') {
        return (string) $_ENV[$key];
    }
    $v = getenv($key);
    if ($v !== false && $v !== '') {
        return (string) $v;
    }
    return $default;
}

load_env_file(__DIR__ . '/.env');

function is_prod(): bool
{
    return strtolower(env_val('APP_ENV', env_val('NODE_ENV', 'production'))) === 'production';
}

// ---------------------------------------------------------------------------
// Security headers & CORS
// ---------------------------------------------------------------------------
function send_security_headers(): void
{
    header_remove('X-Powered-By');
    header('X-Content-Type-Options: nosniff');
    header('X-Frame-Options: SAMEORIGIN');
    header('Referrer-Policy: strict-origin-when-cross-origin');
    header('Cross-Origin-Resource-Policy: cross-origin');
}

function handle_cors(): void
{
    $origin = $_SERVER['HTTP_ORIGIN'] ?? '';
    $method = strtoupper($_SERVER['REQUEST_METHOD'] ?? 'GET');

    if ($origin !== '') {
        $allowedList = array_filter(array_map('trim', explode(',', env_val('CORS_ORIGINS', ''))));
        $originHost = strtolower((string) (parse_url($origin, PHP_URL_HOST) ?? ''));
        $originPort = parse_url($origin, PHP_URL_PORT);
        $originAuthority = $originPort ? ($originHost . ':' . $originPort) : $originHost;

        $reqHostRaw = $_SERVER['HTTP_X_FORWARDED_HOST'] ?? $_SERVER['HTTP_HOST'] ?? '';
        $reqHost = strtolower(trim(explode(',', $reqHostRaw)[0]));
        $isSameHost = ($reqHost !== '' && $originAuthority === $reqHost);

        $isAllowed = $isSameHost || in_array($origin, $allowedList, true) || !is_prod();

        if (!$isAllowed) {
            if ($method === 'OPTIONS') {
                http_response_code(403);
                exit;
            }
            json_response(['message' => 'CORS policy: Origin not allowed'], 403);
        }

        header('Access-Control-Allow-Origin: ' . $origin);
        header('Vary: Origin');
        header('Access-Control-Allow-Credentials: true');
        header('Access-Control-Allow-Methods: GET, POST, PUT, PATCH, DELETE, OPTIONS');
        header('Access-Control-Allow-Headers: Content-Type, Authorization');
    }

    if ($method === 'OPTIONS') {
        http_response_code(204);
        exit;
    }
}

// ---------------------------------------------------------------------------
// Response & Request helpers
// ---------------------------------------------------------------------------
function json_response(mixed $data, int $status = 200): never
{
    http_response_code($status);
    header('Content-Type: application/json; charset=utf-8');
    echo json_encode($data, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    exit;
}

function get_json_body(): array
{
    static $parsed = null;
    if ($parsed !== null) {
        return $parsed;
    }

    $contentType = strtolower($_SERVER['CONTENT_TYPE'] ?? '');
    $raw = file_get_contents('php://input');
    if ($raw === false) {
        $raw = '';
    }

    if (strlen($raw) > 524288) { // 512 KB cap
        json_response(['message' => 'Payload too large.'], 413);
    }

    if ($raw === '' && !empty($_POST)) {
        $parsed = sanitize_input($_POST);
        return $parsed;
    }

    if (str_contains($contentType, 'application/x-www-form-urlencoded') && $raw !== '') {
        $form = [];
        parse_str($raw, $form);
        $parsed = sanitize_input($form);
        return $parsed;
    }

    if ($raw === '') {
        $parsed = [];
        return $parsed;
    }

    $decoded = json_decode($raw, true);
    if (json_last_error() !== JSON_ERROR_NONE) {
        json_response(['message' => 'Invalid JSON payload.'], 400);
    }

    $parsed = is_array($decoded) ? sanitize_input($decoded) : [];
    return $parsed;
}

function sanitize_input(mixed $val): mixed
{
    if (!is_array($val)) {
        return $val;
    }

    $isList = array_is_list($val);
    $clean = [];
    foreach ($val as $k => $v) {
        if (!$isList) {
            $ks = (string) $k;
            if (
                str_starts_with($ks, '$') ||
                str_contains($ks, '.') ||
                $ks === '__proto__' ||
                $ks === 'constructor' ||
                $ks === 'prototype'
            ) {
                continue;
            }
            $clean[$ks] = sanitize_input($v);
        } else {
            $clean[] = sanitize_input($v);
        }
    }
    return $clean;
}

function pick_fields(array $source, array $allowedKeys): array
{
    $out = [];
    foreach ($allowedKeys as $key) {
        if (array_key_exists($key, $source) && $source[$key] !== null) {
            $out[$key] = $source[$key];
        }
    }
    return $out;
}

function esc_html(mixed $str): string
{
    return htmlspecialchars((string) ($str ?? ''), ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8');
}

function resolve_base_url(?array $config = null): string
{
    $autoDetect = $config['seo']['autoDetectHostname'] ?? true;
    $canonical = trim((string) ($config['seo']['canonicalBaseUrl'] ?? ''));
    if ($autoDetect === false && $canonical !== '') {
        return rtrim($canonical, '/');
    }

    $protoRaw = $_SERVER['HTTP_X_FORWARDED_PROTO'] ?? ((!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off') ? 'https' : 'http');
    $proto = trim(explode(',', $protoRaw)[0]);

    $hostRaw = $_SERVER['HTTP_X_FORWARDED_HOST'] ?? $_SERVER['HTTP_HOST'] ?? 'localhost';
    $host = trim(explode(',', $hostRaw)[0]);

    return $proto . '://' . $host;
}

// ---------------------------------------------------------------------------
// Simple file-based rate limiter (works on shared cPanel without Redis)
// ---------------------------------------------------------------------------
function rate_limit(string $bucket, int $maxRequests, int $windowSeconds = 900, string $message = 'Too many requests, please try again later.'): void
{
    $ipRaw = $_SERVER['HTTP_CF_CONNECTING_IP']
        ?? $_SERVER['HTTP_X_FORWARDED_FOR']
        ?? $_SERVER['REMOTE_ADDR']
        ?? 'unknown';
    $ip = trim(explode(',', $ipRaw)[0]);
    $key = md5($bucket . '|' . $ip);
    $dir = rtrim(sys_get_temp_dir(), '/\\') . '/pharma_rl';

    if (!is_dir($dir)) {
        @mkdir($dir, 0700, true);
    }

    $file = $dir . '/' . $key . '.json';
    $now = time();
    $hits = [];

    $fp = @fopen($file, 'c+');
    if (!$fp) {
        return;
    }

    if (flock($fp, LOCK_EX)) {
        $raw = stream_get_contents($fp);
        if (is_string($raw) && $raw !== '') {
            $decoded = json_decode($raw, true);
            if (is_array($decoded)) {
                foreach ($decoded as $ts) {
                    if (is_int($ts) && ($now - $ts) < $windowSeconds) {
                        $hits[] = $ts;
                    }
                }
            }
        }

        if (count($hits) >= $maxRequests) {
            flock($fp, LOCK_UN);
            fclose($fp);
            header('Retry-After: ' . $windowSeconds);
            json_response(['message' => $message], 429);
        }

        $hits[] = $now;
        ftruncate($fp, 0);
        rewind($fp);
        fwrite($fp, json_encode($hits));
        fflush($fp);
        flock($fp, LOCK_UN);
    }
    fclose($fp);
}

// ---------------------------------------------------------------------------
// MySQL PDO Connection & Row Helpers (zero Composer packages needed!)
// ---------------------------------------------------------------------------
function get_db(): PDO
{
    static $pdo = null;
    if ($pdo !== null) {
        return $pdo;
    }

    $host = env_val('DB_HOST', 'localhost');
    $port = env_val('DB_PORT', '3306');
    $name = env_val('DB_NAME', '');
    $user = env_val('DB_USER', '');
    $pass = env_val('DB_PASS', '');

    if ($name === '' || $user === '') {
        json_response([
            'message' => 'Database credentials missing. Set DB_NAME, DB_USER, and DB_PASS in api/.env.',
        ], 500);
    }

    $dsn = "mysql:host={$host};port={$port};dbname={$name};charset=utf8mb4";
    try {
        $pdo = new PDO($dsn, $user, $pass, [
            PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
            PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
            PDO::ATTR_EMULATE_PREPARES => false,
        ]);
        $pdo->exec("SET time_zone = '+00:00'");
        return $pdo;
    } catch (Throwable $e) {
        error_log('MySQL Connection Error: ' . $e->getMessage());
        json_response(['message' => 'Database connection failed.'], 500);
    }
}

function new_id(): string
{
    return bin2hex(random_bytes(12)); // 24-hex-char ID matching MongoDB ObjectId format
}

function is_valid_id(mixed $id): bool
{
    return is_string($id) && preg_match('/^[a-fA-F0-9]{24}$/', $id) === 1;
}

function sql_now(): string
{
    $ms = (int) floor((microtime(true) - floor(microtime(true))) * 1000);
    return gmdate('Y-m-d H:i:s') . '.' . str_pad((string) $ms, 3, '0', STR_PAD_LEFT);
}

function parse_sql_date(mixed $val): ?string
{
    if (!is_string($val) || trim($val) === '') {
        return null;
    }
    $ts = strtotime($val);
    if ($ts === false) {
        return null;
    }
    return gmdate('Y-m-d H:i:s', $ts) . '.000';
}

function format_iso_date(?string $sqlDt): ?string
{
    if ($sqlDt === null || trim($sqlDt) === '') {
        return null;
    }
    $ts = strtotime($sqlDt . ' UTC');
    if ($ts === false) {
        return null;
    }
    $ms = '000';
    if (preg_match('/\.(\d{1,3})/', $sqlDt, $m) === 1) {
        $ms = str_pad($m[1], 3, '0', STR_PAD_RIGHT);
    }
    return gmdate('Y-m-d\TH:i:s', $ts) . '.' . $ms . 'Z';
}

function decode_json_col(mixed $raw, mixed $fallback): mixed
{
    if (!is_string($raw) || trim($raw) === '') {
        return $fallback;
    }
    $decoded = json_decode($raw, true);
    return (json_last_error() === JSON_ERROR_NONE) ? $decoded : $fallback;
}

function encode_json_col(mixed $val): string
{
    return (string) json_encode($val, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
}

function row_to_config(array $row): array
{
    return [
        '_id' => (string) $row['_id'],
        'siteName' => (string) ($row['siteName'] ?? 'Pharma Universal'),
        'tagline' => (string) ($row['tagline'] ?? 'A Trusted Online Pharmacy'),
        'logo' => (string) ($row['logo'] ?? ''),
        'banners' => decode_json_col($row['banners'] ?? null, []),
        'heroContent' => decode_json_col($row['heroContent'] ?? null, new stdClass()),
        'contact' => decode_json_col($row['contact'] ?? null, new stdClass()),
        'seo' => decode_json_col($row['seo'] ?? null, new stdClass()),
        'localization' => decode_json_col($row['localization'] ?? null, new stdClass()),
        'currencies' => decode_json_col($row['currencies'] ?? null, []),
        'aiChat' => decode_json_col($row['aiChat'] ?? null, new stdClass()),
        'socialLinks' => decode_json_col($row['socialLinks'] ?? null, new stdClass()),
    ];
}

function row_to_product(array $row, ?array $catMap = null): array
{
    $catId = $row['category'] ?? null;
    $category = $catId;
    if ($catMap !== null && is_string($catId) && isset($catMap[$catId])) {
        $category = $catMap[$catId];
    }

    return [
        '_id' => (string) $row['_id'],
        'name' => (string) ($row['name'] ?? ''),
        'fullName' => (string) ($row['fullName'] ?? ''),
        'slug' => (string) ($row['slug'] ?? ''),
        'image' => (string) ($row['image'] ?? ''),
        'category' => $category,
        'isAvailable' => (bool) ((int) ($row['isAvailable'] ?? 1)),
        'onFooter' => (bool) ((int) ($row['onFooter'] ?? 0)),
        'onSale' => (bool) ((int) ($row['onSale'] ?? 0)),
        'features' => array_values((array) decode_json_col($row['features'] ?? null, [])),
        'packages' => array_values((array) decode_json_col($row['packages'] ?? null, [])),
        'tags' => array_values((array) decode_json_col($row['tags'] ?? null, [])),
        'description' => (string) ($row['description'] ?? ''),
        'createdAt' => format_iso_date($row['createdAt'] ?? null),
        'updatedAt' => format_iso_date($row['updatedAt'] ?? null),
    ];
}

function get_category_map(): array
{
    $stmt = get_db()->query('SELECT `_id`, `name`, `label`, `slug`, `image` FROM `categories`');
    $map = [];
    foreach ($stmt->fetchAll() as $c) {
        $map[$c['_id']] = $c;
    }
    return $map;
}

function fetch_products_populated(): array
{
    $catMap = get_category_map();
    $stmt = get_db()->query('SELECT * FROM `products`');
    return array_map(fn($row) => row_to_product($row, $catMap), $stmt->fetchAll());
}

function row_to_order(array $row): array
{
    return [
        '_id' => (string) $row['_id'],
        'user' => $row['user'] ?? null,
        'items' => array_values((array) decode_json_col($row['items'] ?? null, [])),
        'billingDetails' => decode_json_col($row['billingDetails'] ?? null, new stdClass()),
        'totalAmount' => (float) ($row['totalAmount'] ?? 0),
        'status' => (string) ($row['status'] ?? 'Pending'),
        'paymentMethod' => (string) ($row['paymentMethod'] ?? 'Direct Bank Transfer'),
        'createdAt' => format_iso_date($row['createdAt'] ?? null),
        'updatedAt' => format_iso_date($row['updatedAt'] ?? null),
    ];
}

function row_to_offer(array $row): array
{
    return [
        '_id' => (string) $row['_id'],
        'title' => (string) ($row['title'] ?? ''),
        'subtitle' => (string) ($row['subtitle'] ?? ''),
        'code' => (string) ($row['code'] ?? ''),
        'discountText' => (string) ($row['discountText'] ?? ''),
        'badgeText' => (string) ($row['badgeText'] ?? 'LIMITED OFFER'),
        'link' => (string) ($row['link'] ?? '/shop'),
        'image' => (string) ($row['image'] ?? ''),
        'accentColor' => (string) ($row['accentColor'] ?? '#7CB342'),
        'validUntil' => format_iso_date($row['validUntil'] ?? null),
        'isActive' => (bool) ((int) ($row['isActive'] ?? 1)),
        'priority' => (int) ($row['priority'] ?? 0),
        'createdAt' => format_iso_date($row['createdAt'] ?? null),
        'updatedAt' => format_iso_date($row['updatedAt'] ?? null),
    ];
}

function row_to_blog(array $row): array
{
    return [
        '_id' => (string) $row['_id'],
        'title' => (string) ($row['title'] ?? ''),
        'slug' => (string) ($row['slug'] ?? ''),
        'excerpt' => (string) ($row['excerpt'] ?? ''),
        'content' => (string) ($row['content'] ?? ''),
        'image' => (string) ($row['image'] ?? ''),
        'author' => (string) ($row['author'] ?? 'Editorial Team'),
        'category' => (string) ($row['category'] ?? 'Health'),
        'tags' => array_values((array) decode_json_col($row['tags'] ?? null, [])),
        'isPublished' => (bool) ((int) ($row['isPublished'] ?? 1)),
        'publishedAt' => format_iso_date($row['publishedAt'] ?? null),
        'createdAt' => format_iso_date($row['createdAt'] ?? null),
        'updatedAt' => format_iso_date($row['updatedAt'] ?? null),
    ];
}

function row_to_setting(array $row): array
{
    return [
        '_id' => (string) $row['_id'],
        'key' => (string) ($row['settingKey'] ?? ''),
        'value' => decode_json_col($row['value'] ?? null, null),
        'description' => $row['description'] ?? null,
        'createdAt' => format_iso_date($row['createdAt'] ?? null),
        'updatedAt' => format_iso_date($row['updatedAt'] ?? null),
    ];
}

function user_to_public(array $row): array
{
    return [
        '_id' => (string) $row['_id'],
        'firstName' => (string) ($row['firstName'] ?? ''),
        'lastName' => (string) ($row['lastName'] ?? ''),
        'email' => (string) ($row['email'] ?? ''),
        'phone' => $row['phone'] ?? null,
        'address' => $row['address'] ?? null,
        'city' => $row['city'] ?? null,
        'state' => $row['state'] ?? null,
        'zip' => $row['zip'] ?? null,
        'country' => (string) ($row['country'] ?? 'United States (US)'),
        'isAdmin' => (bool) ((int) ($row['isAdmin'] ?? 0)),
        'createdAt' => format_iso_date($row['createdAt'] ?? null),
        'updatedAt' => format_iso_date($row['updatedAt'] ?? null),
    ];
}

function get_config_row(): ?array
{
    $stmt = get_db()->query('SELECT * FROM `configs` LIMIT 1');
    $row = $stmt->fetch();
    return $row ? row_to_config($row) : null;
}

// ---------------------------------------------------------------------------
// JWT (pure PHP HS256, zero extra vendor packages)
// ---------------------------------------------------------------------------
function get_jwt_secret(): string
{
    $secret = trim(env_val('JWT_SECRET', ''));
    if (strlen($secret) >= 32) {
        return $secret;
    }

    if (is_prod()) {
        json_response(['message' => 'Server JWT_SECRET must be configured with at least 32 characters.'], 500);
    }

    static $devSecret = null;
    if ($devSecret === null) {
        $devSecret = bin2hex(random_bytes(32));
    }
    return $devSecret;
}

function b64url_encode(string $data): string
{
    return rtrim(strtr(base64_encode($data), '+/', '-_'), '=');
}

function b64url_decode(string $data): string|false
{
    $remainder = strlen($data) % 4;
    if ($remainder) {
        $data .= str_repeat('=', 4 - $remainder);
    }
    return base64_decode(strtr($data, '-_', '+/'), true);
}

function sign_jwt(array $user, int $ttlSeconds = 604800): string
{
    $now = time();
    $header = ['alg' => 'HS256', 'typ' => 'JWT'];
    $payload = [
        'id' => (string) $user['_id'],
        'role' => !empty($user['isAdmin']) ? 'admin' : 'user',
        'iss' => JWT_ISSUER,
        'iat' => $now,
        'exp' => $now + $ttlSeconds,
    ];

    $h = b64url_encode((string) json_encode($header));
    $p = b64url_encode((string) json_encode($payload));
    $sig = hash_hmac('sha256', $h . '.' . $p, get_jwt_secret(), true);

    return $h . '.' . $p . '.' . b64url_encode($sig);
}

function verify_jwt(string $token): ?array
{
    $parts = explode('.', $token);
    if (count($parts) !== 3) {
        return null;
    }

    [$h, $p, $s] = $parts;
    $sig = b64url_decode($s);
    if ($sig === false) {
        return null;
    }

    $expected = hash_hmac('sha256', $h . '.' . $p, get_jwt_secret(), true);
    if (!hash_equals($expected, $sig)) {
        return null;
    }

    $headerJson = b64url_decode($h);
    $payloadJson = b64url_decode($p);
    if ($headerJson === false || $payloadJson === false) {
        return null;
    }

    $header = json_decode($headerJson, true);
    $payload = json_decode($payloadJson, true);
    if (!is_array($header) || !is_array($payload)) {
        return null;
    }

    if (($header['alg'] ?? '') !== 'HS256') {
        return null;
    }
    if (($payload['iss'] ?? '') !== JWT_ISSUER) {
        return null;
    }
    if (empty($payload['exp']) || time() >= (int) $payload['exp']) {
        return null;
    }
    if (empty($payload['id']) || !is_valid_id($payload['id'])) {
        return null;
    }

    return $payload;
}

function get_bearer_token(): ?string
{
    $header = $_SERVER['HTTP_AUTHORIZATION']
        ?? $_SERVER['REDIRECT_HTTP_AUTHORIZATION']
        ?? '';

    if ($header === '' && function_exists('getallheaders')) {
        $headers = getallheaders();
        foreach ($headers as $k => $v) {
            if (strtolower((string) $k) === 'authorization') {
                $header = (string) $v;
                break;
            }
        }
    }

    if (!is_string($header) || !str_starts_with($header, 'Bearer ')) {
        return null;
    }

    $token = trim(substr($header, 7));
    return $token !== '' ? $token : null;
}

function find_user_by_id(string $id): ?array
{
    $stmt = get_db()->prepare('SELECT * FROM `users` WHERE `_id` = ? LIMIT 1');
    $stmt->execute([$id]);
    $row = $stmt->fetch();
    return $row ?: null;
}

function get_optional_user(): ?array
{
    $token = get_bearer_token();
    if ($token === null) {
        return null;
    }
    $decoded = verify_jwt($token);
    if ($decoded === null) {
        return null;
    }
    return find_user_by_id($decoded['id']);
}

function require_auth(): array
{
    $token = get_bearer_token();
    if ($token === null) {
        json_response(['message' => 'Authentication required.'], 401);
    }
    $decoded = verify_jwt($token);
    if ($decoded === null) {
        json_response(['message' => 'Invalid or expired session.'], 401);
    }
    $user = find_user_by_id($decoded['id']);
    if (!$user) {
        json_response(['message' => 'Invalid or expired session.'], 401);
    }
    return $user;
}

function require_admin(): array
{
    $user = require_auth();
    if (empty((int) ($user['isAdmin'] ?? 0))) {
        json_response(['message' => 'Access denied. Admin only.'], 403);
    }
    return $user;
}

// ---------------------------------------------------------------------------
// Password hashing (bcryptjs-compatible $2b$12$ hashes)
// ---------------------------------------------------------------------------
function hash_password(string $password): string
{
    $hash = password_hash($password, PASSWORD_BCRYPT, ['cost' => 12]);
    if (str_starts_with($hash, '$2y$')) {
        return '$2b$' . substr($hash, 4);
    }
    return $hash;
}

function verify_password(string $password, string $hash): bool
{
    return password_verify($password, $hash);
}

function authenticate_credentials(mixed $emailRaw, mixed $passwordRaw): array
{
    if (!is_string($emailRaw) || !is_string($passwordRaw)) {
        return ['status' => 400, 'error' => 'Email and password must be valid strings.'];
    }

    $email = strtolower(trim($emailRaw));
    if (preg_match(EMAIL_REGEX, $email) !== 1 || $passwordRaw === '' || strlen($passwordRaw) > 128) {
        return ['status' => 400, 'error' => 'Please provide a valid email and password.'];
    }

    $pdo = get_db();
    $stmt = $pdo->prepare('SELECT * FROM `users` WHERE `email` = ? LIMIT 1');
    $stmt->execute([$email]);
    $user = $stmt->fetch();

    if (!$user) {
        verify_password($passwordRaw, DUMMY_PASSWORD_HASH);
        return ['status' => 401, 'error' => 'Invalid credentials'];
    }

    if (!empty($user['lockUntil'])) {
        $lockTs = strtotime($user['lockUntil'] . ' UTC');
        if ($lockTs !== false && $lockTs > time()) {
            return ['status' => 429, 'error' => 'Account temporarily locked due to multiple failed login attempts. Try again later.'];
        }
    }

    $storedHash = (string) ($user['password'] ?? '');
    if ($storedHash === '' || !verify_password($passwordRaw, $storedHash)) {
        $attempts = (int) ($user['failedLoginAttempts'] ?? 0) + 1;
        if ($attempts >= MAX_LOGIN_ATTEMPTS) {
            $lockUntil = gmdate('Y-m-d H:i:s', time() + LOCK_TIME_SECONDS) . '.000';
            $upd = $pdo->prepare('UPDATE `users` SET `failedLoginAttempts` = ?, `lockUntil` = ? WHERE `_id` = ?');
            $upd->execute([$attempts, $lockUntil, $user['_id']]);
        } else {
            $upd = $pdo->prepare('UPDATE `users` SET `failedLoginAttempts` = ? WHERE `_id` = ?');
            $upd->execute([$attempts, $user['_id']]);
        }
        return ['status' => 401, 'error' => 'Invalid credentials'];
    }

    if (!empty($user['failedLoginAttempts']) || !empty($user['lockUntil'])) {
        $upd = $pdo->prepare('UPDATE `users` SET `failedLoginAttempts` = 0, `lockUntil` = NULL WHERE `_id` = ?');
        $upd->execute([$user['_id']]);
    }

    return ['user' => $user];
}

// ---------------------------------------------------------------------------
// Lightweight file-based SSE event queue for shared cPanel hosting
// ---------------------------------------------------------------------------
function sse_events_file(): string
{
    return rtrim(sys_get_temp_dir(), '/\\') . '/pharma_sse_events.json';
}

function publish_sse_event(string $event, array $payload, ?string $targetOrderId = null, ?string $targetUserId = null): void
{
    $file = sse_events_file();
    $fp = @fopen($file, 'c+');
    if (!$fp) {
        return;
    }

    if (flock($fp, LOCK_EX)) {
        $raw = stream_get_contents($fp);
        $events = (is_string($raw) && $raw !== '') ? json_decode($raw, true) : [];
        if (!is_array($events)) {
            $events = [];
        }

        $now = microtime(true);
        $events = array_values(array_filter($events, fn($e) => is_array($e) && ($now - ($e['ts'] ?? 0)) < 120));
        $events[] = [
            'id' => uniqid('', true),
            'ts' => $now,
            'event' => $event,
            'payload' => $payload,
            'targetOrderId' => $targetOrderId,
            'targetUserId' => $targetUserId,
        ];
        if (count($events) > 100) {
            $events = array_slice($events, -100);
        }

        ftruncate($fp, 0);
        rewind($fp);
        fwrite($fp, json_encode($events));
        fflush($fp);
        flock($fp, LOCK_UN);
    }
    fclose($fp);
}

function read_sse_events_since(float $sinceTs): array
{
    $file = sse_events_file();
    if (!is_file($file)) {
        return [];
    }
    $raw = @file_get_contents($file);
    if (!is_string($raw) || $raw === '') {
        return [];
    }
    $events = json_decode($raw, true);
    if (!is_array($events)) {
        return [];
    }
    return array_values(array_filter($events, fn($e) => is_array($e) && (float) ($e['ts'] ?? 0) > $sinceTs));
}
