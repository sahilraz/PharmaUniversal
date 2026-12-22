<?php
declare(strict_types=1);

require_once __DIR__ . '/config.php';
require_once __DIR__ . '/mail.php';
require_once __DIR__ . '/chat.php';
require_once __DIR__ . '/seo.php';

send_security_headers();
handle_cors();

// Normalize request path so this works at /api/* on cPanel OR directly with php -S
$method = strtoupper($_SERVER['REQUEST_METHOD'] ?? 'GET');
$uriPath = (string) (parse_url($_SERVER['REQUEST_URI'] ?? '/', PHP_URL_PATH) ?? '/');
$scriptDir = rtrim(str_replace('\\', '/', dirname($_SERVER['SCRIPT_NAME'] ?? '')), '/');

if ($scriptDir !== '' && $scriptDir !== '/' && str_starts_with($uriPath, $scriptDir)) {
    $route = substr($uriPath, strlen($scriptDir));
} else {
    $route = $uriPath;
}

$route = '/' . ltrim($route, '/');
if (str_starts_with($route, '/index.php')) {
    $route = '/' . ltrim(substr($route, 10), '/');
}
if ($route === '/api') {
    $route = '/';
} elseif (str_starts_with($route, '/api/')) {
    $route = substr($route, 4);
}
if ($route !== '/') {
    $route = rtrim($route, '/');
}

// SEO endpoints
if ($method === 'GET' && $route === '/robots.txt') {
    serve_robots_txt();
}
if ($method === 'GET' && $route === '/sitemap.xml') {
    serve_sitemap_xml();
}

// Global API rate limit
if ($route !== '/chat/stream') {
    rate_limit('api_global', 300, 900);
}

// ---------------------------------------------------------------------------
// Translation proxy helper (Google Translate + MyMemory fallback + file cache)
// ---------------------------------------------------------------------------
function translate_single_text(string $text, string $targetLang): string
{
    $cacheFile = rtrim(sys_get_temp_dir(), '/\\') . '/pharma_translate_cache.json';
    $cacheKey = $targetLang . '::' . $text;
    static $cache = null;
    if ($cache === null) {
        $raw = is_file($cacheFile) ? @file_get_contents($cacheFile) : '';
        $decoded = (is_string($raw) && $raw !== '') ? json_decode($raw, true) : [];
        $cache = is_array($decoded) ? $decoded : [];
    }

    if (isset($cache[$cacheKey]) && is_string($cache[$cacheKey])) {
        return $cache[$cacheKey];
    }

    $translated = null;

    try {
        $url = 'https://translate.googleapis.com/translate_a/single?client=gtx&sl=en&tl=' . rawurlencode($targetLang) . '&dt=t&q=' . rawurlencode($text);
        $data = http_json_request($url, 'GET', [], null, 4);
        if (isset($data[0]) && is_array($data[0])) {
            $joined = implode('', array_map(fn($item) => is_array($item) ? (string) ($item[0] ?? '') : '', $data[0]));
            if ($joined !== '') {
                $translated = $joined;
            }
        }
    } catch (Throwable) {
        // Fallback below
    }

    if ($translated === null && strlen($text) <= 500) {
        try {
            $url = 'https://api.mymemory.translated.net/get?q=' . rawurlencode($text) . '&langpair=' . rawurlencode('en|' . $targetLang);
            $data = http_json_request($url, 'GET', [], null, 5);
            $candidate = (string) ($data['responseData']['translatedText'] ?? '');
            if ($candidate !== '' && ($data['responseStatus'] ?? 0) == 200 && !str_contains($candidate, 'MYMEMORY WARNING')) {
                $translated = $candidate;
            }
        } catch (Throwable) {
            // Return original text
        }
    }

    if ($translated !== null) {
        if (count($cache) >= 5000) {
            $cache = array_slice($cache, -4000, null, true);
        }
        $cache[$cacheKey] = $translated;
        @file_put_contents($cacheFile, json_encode($cache, JSON_UNESCAPED_UNICODE));
        return $translated;
    }

    return $text;
}

// ---------------------------------------------------------------------------
// Generic MySQL helpers for config & partial updates
// ---------------------------------------------------------------------------
function save_config_merged(array $payload): array
{
    $pdo = get_db();
    $jsonCols = ['banners', 'heroContent', 'contact', 'seo', 'localization', 'currencies', 'aiChat', 'socialLinks'];

    $stmt = $pdo->query('SELECT * FROM `configs` LIMIT 1');
    $existing = $stmt->fetch();

    if (!$existing) {
        $id = new_id();
        $row = [
            '_id' => $id,
            'siteName' => (string) ($payload['siteName'] ?? 'Pharma Universal'),
            'tagline' => (string) ($payload['tagline'] ?? 'A Trusted Online Pharmacy'),
            'logo' => (string) ($payload['logo'] ?? ''),
            'banners' => encode_json_col($payload['banners'] ?? []),
            'heroContent' => encode_json_col($payload['heroContent'] ?? new stdClass()),
            'contact' => encode_json_col($payload['contact'] ?? new stdClass()),
            'seo' => encode_json_col($payload['seo'] ?? new stdClass()),
            'localization' => encode_json_col($payload['localization'] ?? new stdClass()),
            'currencies' => encode_json_col($payload['currencies'] ?? []),
            'aiChat' => encode_json_col($payload['aiChat'] ?? new stdClass()),
            'socialLinks' => encode_json_col($payload['socialLinks'] ?? new stdClass()),
        ];
        $ins = $pdo->prepare(
            'INSERT INTO `configs` (`_id`, `siteName`, `tagline`, `logo`, `banners`, `heroContent`, `contact`, `seo`, `localization`, `currencies`, `aiChat`, `socialLinks`) ' .
            'VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'
        );
        $ins->execute(array_values($row));
        return get_config_row() ?? [];
    }

    $sets = [];
    $params = [];
    foreach ($payload as $col => $val) {
        if (!in_array($col, CONFIG_FIELDS, true)) {
            continue;
        }
        $sets[] = "`{$col}` = ?";
        $params[] = in_array($col, $jsonCols, true) ? encode_json_col($val) : (string) $val;
    }

    if (!empty($sets)) {
        $params[] = $existing['_id'];
        $upd = $pdo->prepare('UPDATE `configs` SET ' . implode(', ', $sets) . ' WHERE `_id` = ?');
        $upd->execute($params);
    }

    return get_config_row() ?? [];
}

// ===========================================================================
// PUBLIC STOREFRONT ROUTES
// ===========================================================================

if ($method === 'GET' && $route === '/config') {
    json_response(get_config_row());
}

if ($method === 'GET' && $route === '/categories') {
    $rows = get_db()->query('SELECT `_id`, `name`, `label`, `slug`, `image` FROM `categories`')->fetchAll();
    json_response($rows);
}

if ($method === 'GET' && $route === '/products') {
    json_response(fetch_products_populated());
}

if ($method === 'GET' && $route === '/offers') {
    $nowSql = sql_now();
    $stmt = get_db()->prepare(
        'SELECT * FROM `offers` WHERE `isActive` = 1 AND (`validUntil` IS NULL OR `validUntil` >= ?) ' .
        'ORDER BY `priority` DESC, `createdAt` DESC'
    );
    $stmt->execute([$nowSql]);
    json_response(array_map('row_to_offer', $stmt->fetchAll()));
}

if ($method === 'GET' && $route === '/blogs') {
    $rows = get_db()->query('SELECT * FROM `blogs` WHERE `isPublished` = 1 ORDER BY `publishedAt` DESC, `createdAt` DESC')->fetchAll();
    json_response(array_map('row_to_blog', $rows));
}

if ($method === 'GET' && preg_match('#^/blogs/([^/]+)$#', $route, $m)) {
    $slug = strtolower(rawurldecode($m[1]));
    $stmt = get_db()->prepare('SELECT * FROM `blogs` WHERE `slug` = ? AND `isPublished` = 1 LIMIT 1');
    $stmt->execute([$slug]);
    $row = $stmt->fetch();
    if (!$row) {
        json_response(['message' => 'Blog post not found'], 404);
    }
    json_response(row_to_blog($row));
}

// ===========================================================================
// PHARMAASSIST AI CHAT & REAL-TIME SSE STREAM
// ===========================================================================

if ($method === 'GET' && $route === '/chat/stream') {
    @ini_set('output_buffering', 'off');
    @ini_set('zlib.output_compression', '0');
    while (ob_get_level() > 0) {
        @ob_end_flush();
    }
    @set_time_limit(35);

    header('Content-Type: text/event-stream; charset=utf-8');
    header('Cache-Control: no-cache, no-transform');
    header('Connection: keep-alive');
    header('X-Accel-Buffering: no');

    $watchedOrderCode = trim((string) ($_GET['orderId'] ?? ''));
    $watchedEmail = strtolower(trim((string) ($_GET['email'] ?? '')));

    $verifiedOrderId = null;
    if ($watchedOrderCode !== '' && $watchedEmail !== '') {
        try {
            $lookup = lookup_verified_order($watchedOrderCode, $watchedEmail);
            if (!empty($lookup['order']['_id'])) {
                $verifiedOrderId = (string) $lookup['order']['_id'];
            }
        } catch (Throwable) {
            // ignore
        }
    }

    $verifiedUserId = null;
    $optUser = get_optional_user();
    if ($optUser && !empty($optUser['_id'])) {
        $verifiedUserId = (string) $optUser['_id'];
    }

    try {
        $pdo = get_db();
        $inStockCount = (int) $pdo->query('SELECT COUNT(*) FROM `products` WHERE `isAvailable` = 1')->fetchColumn();
        $activeOfferCount = (int) $pdo->query('SELECT COUNT(*) FROM `offers` WHERE `isActive` = 1')->fetchColumn();
        echo "event: connected\n";
        echo 'data: ' . json_encode([
            'status' => 'live',
            'serverTime' => gmdate('Y-m-d\TH:i:s.000\Z'),
            'inStockCount' => $inStockCount,
            'activeOfferCount' => $activeOfferCount,
            'watchingOrderId' => $verifiedOrderId,
        ]) . "\n\n";
    } catch (Throwable) {
        echo "event: connected\n";
        echo 'data: ' . json_encode(['status' => 'live', 'serverTime' => gmdate('Y-m-d\TH:i:s.000\Z')]) . "\n\n";
    }
    @flush();

    $lastTs = microtime(true);
    $endTime = time() + 25;
    $tick = 0;
    while (time() < $endTime && !connection_aborted()) {
        sleep(1);
        $tick++;

        $events = read_sse_events_since($lastTs);
        foreach ($events as $ev) {
            $evTs = (float) ($ev['ts'] ?? 0);
            if ($evTs > $lastTs) {
                $lastTs = $evTs;
            }
            $tOrder = $ev['targetOrderId'] ?? null;
            $tUser = $ev['targetUserId'] ?? null;
            if ($tOrder !== null || $tUser !== null) {
                $orderMatch = ($tOrder !== null && $verifiedOrderId !== null && $tOrder === $verifiedOrderId);
                $userMatch = ($tUser !== null && $verifiedUserId !== null && $tUser === $verifiedUserId);
                if (!$orderMatch && !$userMatch) {
                    continue;
                }
            }
            echo 'event: ' . $ev['event'] . "\n";
            echo 'data: ' . json_encode($ev['payload'], JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES) . "\n\n";
            @flush();
        }

        if ($tick % 10 === 0) {
            echo ": heartbeat\n\n";
            @flush();
        }
    }
    exit;
}

if ($method === 'POST' && $route === '/chat') {
    rate_limit('chat', 150, 900);
    $body = get_json_body();
    $message = $body['message'] ?? null;

    if (!is_string($message) || trim($message) === '') {
        json_response(['message' => 'Message text is required.'], 400);
    }
    if (strlen($message) > 1000) {
        json_response(['message' => 'Message must be 1000 characters or fewer.'], 400);
    }

    $cfg = get_config_row() ?? [];
    if (isset($cfg['aiChat']['enabled']) && $cfg['aiChat']['enabled'] === false) {
        json_response(['message' => 'AI chat assistant is currently disabled by administrator.'], 503);
    }

    try {
        $result = generate_pharma_chat_reply([
            'message' => trim($message),
            'history' => is_array($body['history'] ?? null) ? $body['history'] : [],
            'orderLookup' => is_array($body['orderLookup'] ?? null) ? $body['orderLookup'] : null,
            'user' => get_optional_user(),
            'currencySymbol' => is_string($body['currencySymbol'] ?? null) ? substr($body['currencySymbol'], 0, 6) : '$',
            'currencyRate' => (isset($body['currencyRate']) && (float) $body['currencyRate'] > 0) ? (float) $body['currencyRate'] : 1.0,
            'currencyCode' => is_string($body['currencyCode'] ?? null) ? substr($body['currencyCode'], 0, 6) : 'USD',
            'aiProviders' => get_stored_ai_providers(),
        ]);
        $result['timestamp'] = gmdate('Y-m-d\TH:i:s.000\Z');
        json_response($result);
    } catch (Throwable $e) {
        error_log('PharmaAssist chat error: ' . $e->getMessage());
        json_response(['message' => 'Unable to process chat request right now.'], 500);
    }
}

if ($method === 'POST' && $route === '/chat/order-status') {
    rate_limit('chat', 150, 900);
    $body = get_json_body();
    $orderId = (string) ($body['orderId'] ?? '');
    $email = (string) ($body['email'] ?? '');

    try {
        $lookup = lookup_verified_order($orderId, $email, get_optional_user());
        if (empty($lookup['order'])) {
            json_response(['message' => 'No matching order found. Please verify your Order Number and billing email.'], 404);
        }
        json_response([
            'order' => format_order_summary($lookup['order']),
            'timestamp' => gmdate('Y-m-d\TH:i:s.000\Z'),
        ]);
    } catch (Throwable $e) {
        error_log('Order status lookup error: ' . $e->getMessage());
        json_response(['message' => 'Failed to look up order status.'], 500);
    }
}

// ===========================================================================
// TRANSLATION PROXY
// ===========================================================================

if ($method === 'POST' && $route === '/translate') {
    rate_limit('translate', 400, 900);
    $body = get_json_body();
    $targetLang = $body['targetLang'] ?? null;
    $texts = $body['texts'] ?? null;

    if (!is_string($targetLang) || !is_array($texts)) {
        json_response(['message' => 'targetLang and texts[] are required.'], 400);
    }

    $baseLang = strtolower(explode('-', $targetLang)[0]);
    if ($baseLang === '' || $baseLang === 'en') {
        $identity = [];
        foreach (array_slice($texts, 0, 40) as $item) {
            if (is_string($item)) {
                $identity[$item] = $item;
            }
        }
        json_response(['translations' => (object) $identity]);
    }

    $allowedTargets = ['es', 'fr', 'de', 'hi', 'ar', 'ja', 'pt', 'it', 'nl', 'zh'];
    if (!in_array($baseLang, $allowedTargets, true)) {
        json_response(['message' => 'Unsupported target language.'], 400);
    }

    $unique = [];
    foreach ($texts as $t) {
        if (is_string($t) && trim($t) !== '' && strlen($t) <= 1500 && !in_array($t, $unique, true)) {
            $unique[] = $t;
            if (count($unique) >= 35) {
                break;
            }
        }
    }

    $translations = [];
    foreach ($unique as $t) {
        $translations[$t] = translate_single_text($t, $baseLang);
    }
    json_response(['translations' => (object) $translations]);
}

// ===========================================================================
// AUTH ROUTES
// ===========================================================================

if ($method === 'POST' && $route === '/auth/register') {
    rate_limit('auth', 15, 900, 'Too many authentication attempts. Please try again in 15 minutes.');
    $body = get_json_body();

    $firstName = $body['firstName'] ?? '';
    $lastName = $body['lastName'] ?? '';
    $email = $body['email'] ?? '';
    $password = $body['password'] ?? '';

    if (
        !is_string($firstName) || trim($firstName) === '' ||
        !is_string($lastName) || trim($lastName) === '' ||
        !is_string($email) || preg_match(EMAIL_REGEX, strtolower(trim($email))) !== 1 ||
        !is_string($password) || strlen($password) < 8 || strlen($password) > 128
    ) {
        json_response([
            'message' => 'Valid firstName, lastName, email, and a password of at least 8 characters are required.',
        ], 400);
    }

    $normalizedEmail = strtolower(trim($email));
    $pdo = get_db();
    $chk = $pdo->prepare('SELECT `_id` FROM `users` WHERE `email` = ? LIMIT 1');
    $chk->execute([$normalizedEmail]);
    if ($chk->fetch()) {
        json_response(['message' => 'User already exists'], 400);
    }

    $id = new_id();
    $now = sql_now();
    $country = (is_string($body['country'] ?? null) && trim($body['country']) !== '') ? trim($body['country']) : 'United States (US)';
    $ins = $pdo->prepare(
        'INSERT INTO `users` (`_id`, `firstName`, `lastName`, `email`, `password`, `phone`, `address`, `city`, `state`, `zip`, `country`, `isAdmin`, `failedLoginAttempts`, `createdAt`, `updatedAt`) ' .
        'VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, 0, ?, ?)'
    );
    $ins->execute([
        $id,
        trim($firstName),
        trim($lastName),
        $normalizedEmail,
        hash_password($password),
        (is_string($body['phone'] ?? null) && trim($body['phone']) !== '') ? trim($body['phone']) : null,
        (is_string($body['address'] ?? null) && trim($body['address']) !== '') ? trim($body['address']) : null,
        (is_string($body['city'] ?? null) && trim($body['city']) !== '') ? trim($body['city']) : null,
        (is_string($body['state'] ?? null) && trim($body['state']) !== '') ? trim($body['state']) : null,
        (is_string($body['zip'] ?? null) && trim($body['zip']) !== '') ? trim($body['zip']) : null,
        $country,
        $now,
        $now,
    ]);

    $public = user_to_public(find_user_by_id($id) ?? ['_id' => $id]);
    json_response(['user' => $public, 'token' => sign_jwt($public, 7 * 86400)], 201);
}

if ($method === 'POST' && $route === '/auth/login') {
    rate_limit('auth', 15, 900, 'Too many authentication attempts. Please try again in 15 minutes.');
    $body = get_json_body();
    $result = authenticate_credentials($body['email'] ?? null, $body['password'] ?? null);
    if (isset($result['error'])) {
        json_response(['message' => $result['error']], $result['status']);
    }
    $public = user_to_public($result['user']);
    json_response(['user' => $public, 'token' => sign_jwt($public, 7 * 86400)]);
}

if ($method === 'POST' && $route === '/auth/admin/login') {
    rate_limit('auth', 15, 900, 'Too many authentication attempts. Please try again in 15 minutes.');
    $body = get_json_body();
    $result = authenticate_credentials($body['email'] ?? null, $body['password'] ?? null);
    if (isset($result['error'])) {
        json_response(['message' => $result['error']], $result['status']);
    }
    if (empty((int) ($result['user']['isAdmin'] ?? 0))) {
        json_response(['message' => 'Access denied. Admin only.'], 403);
    }
    $public = user_to_public($result['user']);
    json_response(['user' => $public, 'token' => sign_jwt($public, 12 * 3600)]);
}

if ($method === 'GET' && $route === '/auth/me') {
    json_response(user_to_public(require_auth()));
}

if ($method === 'PATCH' && $route === '/auth/profile') {
    $user = require_auth();
    $body = get_json_body();
    $allowed = ['firstName', 'lastName', 'phone', 'address', 'city', 'state', 'zip', 'country'];
    $keys = array_keys($body);

    if (empty($keys)) {
        json_response(['message' => 'Invalid updates!'], 400);
    }

    $sets = [];
    $params = [];
    foreach ($keys as $k) {
        if (!in_array($k, $allowed, true)) {
            json_response(['message' => 'Invalid updates!'], 400);
        }
        if (!is_string($body[$k])) {
            json_response(['message' => "Field {$k} must be a string."], 400);
        }
        $sets[] = "`{$k}` = ?";
        $params[] = trim($body[$k]);
    }
    $sets[] = '`updatedAt` = ?';
    $params[] = sql_now();
    $params[] = $user['_id'];

    $upd = get_db()->prepare('UPDATE `users` SET ' . implode(', ', $sets) . ' WHERE `_id` = ?');
    $upd->execute($params);
    json_response(user_to_public(find_user_by_id((string) $user['_id']) ?? $user));
}

// ===========================================================================
// ORDER ROUTES
// ===========================================================================

if ($method === 'POST' && $route === '/orders') {
    rate_limit('orders', 25, 900, 'Too many order submissions. Please try again later.');
    $body = get_json_body();
    $items = $body['items'] ?? null;
    $billing = $body['billingDetails'] ?? null;
    $paymentMethod = $body['paymentMethod'] ?? 'Direct Bank Transfer';

    if (!is_array($items) || count($items) < 1 || count($items) > 50) {
        json_response(['message' => 'Order must contain between 1 and 50 items.'], 400);
    }

    if (
        !is_array($billing) ||
        !is_string($billing['firstName'] ?? null) || trim($billing['firstName']) === '' ||
        !is_string($billing['lastName'] ?? null) || trim($billing['lastName']) === '' ||
        !is_string($billing['email'] ?? null) || preg_match(EMAIL_REGEX, trim($billing['email'])) !== 1 ||
        !is_string($billing['address'] ?? null) || trim($billing['address']) === '' ||
        !is_string($billing['city'] ?? null) || trim($billing['city']) === '' ||
        !is_string($billing['state'] ?? null) || trim($billing['state']) === '' ||
        !is_string($billing['zip'] ?? null) || trim($billing['zip']) === ''
    ) {
        json_response(['message' => 'Complete and valid billing details are required.'], 400);
    }

    $productIds = [];
    foreach ($items as $item) {
        $pid = is_array($item) ? ($item['product'] ?? null) : null;
        if (!is_valid_id($pid)) {
            json_response(['message' => 'One or more products have invalid IDs.'], 400);
        }
        $productIds[] = $pid;
    }

    $pdo = get_db();
    $uniqueIds = array_values(array_unique($productIds));
    $placeholders = implode(',', array_fill(0, count($uniqueIds), '?'));
    $stmt = $pdo->prepare("SELECT * FROM `products` WHERE `_id` IN ({$placeholders})");
    $stmt->execute($uniqueIds);
    $productMap = [];
    foreach ($stmt->fetchAll() as $row) {
        $p = row_to_product($row);
        $productMap[$p['_id']] = $p;
    }

    $verifiedItems = [];
    $computedTotal = 0.0;
    foreach ($items as $item) {
        $pid = (string) $item['product'];
        $dbProduct = $productMap[$pid] ?? null;
        if (!$dbProduct || empty($dbProduct['isAvailable'])) {
            json_response(['message' => 'One or more products are unavailable.'], 400);
        }

        $qtyRaw = $item['quantity'] ?? null;
        if (!is_numeric($qtyRaw) || (float) $qtyRaw != (int) $qtyRaw || (int) $qtyRaw < 1 || (int) $qtyRaw > 100) {
            json_response(['message' => 'Invalid item quantity.'], 400);
        }
        $qty = (int) $qtyRaw;

        $selPkg = is_array($item['selectedPackage'] ?? null) ? $item['selectedPackage'] : [];
        $reqPkgName = trim((string) ($selPkg['label'] ?? $selPkg['name'] ?? ''));
        $reqPkgPrice = $selPkg['price'] ?? null;

        $matchedPkg = null;
        $fallbackPkg = null;
        foreach (($dbProduct['packages'] ?? []) as $pkg) {
            $label = trim((string) ($pkg['label'] ?? ''));
            if ($label === $reqPkgName) {
                if ($fallbackPkg === null) {
                    $fallbackPkg = $pkg;
                }
                if ($reqPkgPrice === null || (float) ($pkg['price'] ?? 0) === (float) $reqPkgPrice) {
                    $matchedPkg = $pkg;
                    break;
                }
            }
        }
        $matchedPkg = $matchedPkg ?? $fallbackPkg;
        if (!$matchedPkg) {
            json_response(['message' => 'Invalid package selected for ' . ($dbProduct['name'] ?? 'product') . '.'], 400);
        }

        $unitPrice = (float) ($matchedPkg['price'] ?? 0);
        $computedTotal += $unitPrice * $qty;
        $verifiedItems[] = [
            'product' => $pid,
            'name' => (string) ($dbProduct['name'] ?? ''),
            'image' => (string) ($dbProduct['image'] ?? ''),
            'selectedPackage' => [
                'name' => trim((string) ($matchedPkg['label'] ?? '')),
                'price' => $unitPrice,
            ],
            'quantity' => $qty,
        ];
    }

    $verifiedUser = get_optional_user();
    $orderId = new_id();
    $now = sql_now();
    $sanitizedBilling = [
        'firstName' => trim($billing['firstName']),
        'lastName' => trim($billing['lastName']),
        'email' => strtolower(trim($billing['email'])),
        'phone' => is_string($billing['phone'] ?? null) ? trim($billing['phone']) : '',
        'address' => trim($billing['address']),
        'city' => trim($billing['city']),
        'state' => trim($billing['state']),
        'zip' => trim($billing['zip']),
        'country' => (is_string($billing['country'] ?? null) && trim($billing['country']) !== '') ? trim($billing['country']) : 'United States (US)',
    ];
    $safePayment = (is_string($paymentMethod) && trim($paymentMethod) !== '') ? substr(trim($paymentMethod), 0, 100) : 'Direct Bank Transfer';

    $ins = $pdo->prepare(
        'INSERT INTO `orders` (`_id`, `user`, `items`, `billingDetails`, `totalAmount`, `status`, `paymentMethod`, `createdAt`, `updatedAt`) ' .
        'VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)'
    );
    $ins->execute([
        $orderId,
        $verifiedUser ? (string) $verifiedUser['_id'] : null,
        encode_json_col($verifiedItems),
        encode_json_col($sanitizedBilling),
        round($computedTotal, 2),
        'Pending',
        $safePayment,
        $now,
        $now,
    ]);

    $fetch = $pdo->prepare('SELECT * FROM `orders` WHERE `_id` = ? LIMIT 1');
    $fetch->execute([$orderId]);
    $created = row_to_order($fetch->fetch());

    send_order_emails($created);
    json_response($created, 201);
}

if ($method === 'GET' && $route === '/orders/my-orders') {
    $user = require_auth();
    $stmt = get_db()->prepare('SELECT * FROM `orders` WHERE `user` = ? ORDER BY `createdAt` DESC');
    $stmt->execute([(string) $user['_id']]);
    json_response(array_map('row_to_order', $stmt->fetchAll()));
}

// ===========================================================================
// ADMIN-PROTECTED ROOT CONFIG & SETTINGS ROUTES
// ===========================================================================

if ($method === 'POST' && $route === '/config') {
    require_admin();
    json_response(save_config_merged(pick_fields(get_json_body(), CONFIG_FIELDS)));
}

if ($method === 'POST' && $route === '/settings') {
    require_admin();
    $body = get_json_body();
    $key = $body['key'] ?? null;
    if (!is_string($key) || trim($key) === '' || !array_key_exists('value', $body)) {
        json_response(['message' => 'Valid setting key and value are required.'], 400);
    }

    $trimmedKey = trim($key);
    $pdo = get_db();
    $stmt = $pdo->prepare('SELECT `_id` FROM `settings` WHERE `settingKey` = ? LIMIT 1');
    $stmt->execute([$trimmedKey]);
    $existing = $stmt->fetch();
    $now = sql_now();
    $desc = is_string($body['description'] ?? null) ? $body['description'] : null;

    if ($existing) {
        if ($desc !== null) {
            $upd = $pdo->prepare('UPDATE `settings` SET `value` = ?, `description` = ?, `updatedAt` = ? WHERE `_id` = ?');
            $upd->execute([encode_json_col($body['value']), $desc, $now, $existing['_id']]);
        } else {
            $upd = $pdo->prepare('UPDATE `settings` SET `value` = ?, `updatedAt` = ? WHERE `_id` = ?');
            $upd->execute([encode_json_col($body['value']), $now, $existing['_id']]);
        }
        $id = $existing['_id'];
    } else {
        $id = new_id();
        $ins = $pdo->prepare('INSERT INTO `settings` (`_id`, `settingKey`, `value`, `description`, `createdAt`, `updatedAt`) VALUES (?, ?, ?, ?, ?, ?)');
        $ins->execute([$id, $trimmedKey, encode_json_col($body['value']), $desc, $now, $now]);
    }

    $get = $pdo->prepare('SELECT * FROM `settings` WHERE `_id` = ? LIMIT 1');
    $get->execute([$id]);
    json_response(row_to_setting($get->fetch()));
}

if ($method === 'GET' && preg_match('#^/settings/([^/]+)$#', $route, $m)) {
    require_admin();
    $key = rawurldecode($m[1]);
    if ($key === AI_PROVIDERS_KEY) {
        json_response(['message' => 'Use /api/admin/ai-config for AI provider credentials.'], 403);
    }
    $stmt = get_db()->prepare('SELECT * FROM `settings` WHERE `settingKey` = ? LIMIT 1');
    $stmt->execute([$key]);
    $row = $stmt->fetch();
    if (!$row) {
        json_response(['message' => 'Setting not found'], 404);
    }
    json_response(row_to_setting($row));
}

// ===========================================================================
// ADMIN API ROUTES
// ===========================================================================

if (str_starts_with($route, '/admin/')) {
    $adminUser = require_admin();
    $pdo = get_db();

    // Dashboard stats
    if ($method === 'GET' && $route === '/admin/stats') {
        $totalOrders = (int) $pdo->query('SELECT COUNT(*) FROM `orders`')->fetchColumn();
        $totalProducts = (int) $pdo->query('SELECT COUNT(*) FROM `products`')->fetchColumn();
        $totalUsers = (int) $pdo->query('SELECT COUNT(*) FROM `users`')->fetchColumn();
        $totalCategories = (int) $pdo->query('SELECT COUNT(*) FROM `categories`')->fetchColumn();
        $totalRevenue = (float) ($pdo->query('SELECT COALESCE(SUM(`totalAmount`), 0) FROM `orders`')->fetchColumn() ?: 0);

        $recentRows = $pdo->query('SELECT * FROM `orders` ORDER BY `createdAt` DESC LIMIT 5')->fetchAll();
        json_response([
            'stats' => [
                'totalOrders' => $totalOrders,
                'totalProducts' => $totalProducts,
                'totalUsers' => $totalUsers,
                'totalCategories' => $totalCategories,
                'totalRevenue' => $totalRevenue,
            ],
            'recentOrders' => array_map('row_to_order', $recentRows),
        ]);
    }

    // --- Admin Products CRUD ---
    if ($method === 'GET' && $route === '/admin/products') {
        json_response(fetch_products_populated());
    }
    if ($method === 'POST' && $route === '/admin/products') {
        $p = pick_fields(get_json_body(), PRODUCT_FIELDS);
        $id = new_id();
        $now = sql_now();
        $catId = is_string($p['category'] ?? null) ? $p['category'] : null;

        try {
            $ins = $pdo->prepare(
                'INSERT INTO `products` (`_id`, `name`, `fullName`, `slug`, `image`, `category`, `isAvailable`, `onFooter`, `onSale`, `features`, `packages`, `tags`, `description`, `createdAt`, `updatedAt`) ' .
                'VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'
            );
            $ins->execute([
                $id,
                (string) ($p['name'] ?? ''),
                (string) ($p['fullName'] ?? $p['name'] ?? ''),
                (string) ($p['slug'] ?? ''),
                (string) ($p['image'] ?? ''),
                $catId,
                empty($p) || ($p['isAvailable'] ?? true) ? 1 : 0,
                !empty($p['onFooter']) ? 1 : 0,
                !empty($p['onSale']) ? 1 : 0,
                encode_json_col(array_values((array) ($p['features'] ?? []))),
                encode_json_col(array_values((array) ($p['packages'] ?? []))),
                encode_json_col(array_values((array) ($p['tags'] ?? []))),
                (string) ($p['description'] ?? ''),
                $now,
                $now,
            ]);
        } catch (Throwable $e) {
            error_log('Create product error: ' . $e->getMessage());
            json_response(['message' => 'Failed to create product'], 400);
        }

        $get = $pdo->prepare('SELECT * FROM `products` WHERE `_id` = ? LIMIT 1');
        $get->execute([$id]);
        $created = row_to_product($get->fetch());
        publish_sse_event('stock_updated', [
            'action' => 'created',
            'productId' => $created['_id'],
            'name' => $created['name'],
            'slug' => $created['slug'],
            'inStock' => $created['isAvailable'],
            'timestamp' => gmdate('Y-m-d\TH:i:s.000\Z'),
        ]);
        json_response($created, 201);
    }
    if (preg_match('#^/admin/products/([^/]+)$#', $route, $m)) {
        $id = $m[1];
        if (!is_valid_id($id)) {
            json_response(['message' => 'Invalid resource identifier.'], 400);
        }

        if ($method === 'PUT') {
            $p = pick_fields(get_json_body(), PRODUCT_FIELDS);
            $chk = $pdo->prepare('SELECT `_id` FROM `products` WHERE `_id` = ? LIMIT 1');
            $chk->execute([$id]);
            if (!$chk->fetch()) {
                json_response(['message' => 'Product not found'], 404);
            }

            $sets = ['`updatedAt` = ?'];
            $params = [sql_now()];
            foreach ($p as $k => $v) {
                if (in_array($k, ['features', 'packages', 'tags'], true)) {
                    $sets[] = "`{$k}` = ?";
                    $params[] = encode_json_col(array_values((array) $v));
                } elseif (in_array($k, ['isAvailable', 'onFooter', 'onSale'], true)) {
                    $sets[] = "`{$k}` = ?";
                    $params[] = $v ? 1 : 0;
                } else {
                    $sets[] = "`{$k}` = ?";
                    $params[] = (string) $v;
                }
            }
            $params[] = $id;
            try {
                $upd = $pdo->prepare('UPDATE `products` SET ' . implode(', ', $sets) . ' WHERE `_id` = ?');
                $upd->execute($params);
            } catch (Throwable $e) {
                error_log('Update product error: ' . $e->getMessage());
                json_response(['message' => 'Failed to update product'], 400);
            }

            $get = $pdo->prepare('SELECT * FROM `products` WHERE `_id` = ? LIMIT 1');
            $get->execute([$id]);
            $updated = row_to_product($get->fetch());
            publish_sse_event('stock_updated', [
                'action' => 'updated',
                'productId' => $updated['_id'],
                'name' => $updated['name'],
                'slug' => $updated['slug'],
                'inStock' => $updated['isAvailable'],
                'timestamp' => gmdate('Y-m-d\TH:i:s.000\Z'),
            ]);
            json_response($updated);
        }
        if ($method === 'DELETE') {
            $get = $pdo->prepare('SELECT * FROM `products` WHERE `_id` = ? LIMIT 1');
            $get->execute([$id]);
            $row = $get->fetch();
            if (!$row) {
                json_response(['message' => 'Product not found'], 404);
            }
            $del = $pdo->prepare('DELETE FROM `products` WHERE `_id` = ?');
            $del->execute([$id]);
            publish_sse_event('stock_updated', [
                'action' => 'deleted',
                'productId' => $row['_id'],
                'name' => $row['name'],
                'slug' => $row['slug'],
                'inStock' => false,
                'timestamp' => gmdate('Y-m-d\TH:i:s.000\Z'),
            ]);
            json_response(['message' => 'Product deleted']);
        }
    }

    // --- Admin Categories CRUD ---
    if ($method === 'GET' && $route === '/admin/categories') {
        $rows = $pdo->query('SELECT `_id`, `name`, `label`, `slug`, `image` FROM `categories`')->fetchAll();
        json_response($rows);
    }
    if ($method === 'POST' && $route === '/admin/categories') {
        $c = pick_fields(get_json_body(), CATEGORY_FIELDS);
        $id = new_id();
        try {
            $ins = $pdo->prepare('INSERT INTO `categories` (`_id`, `name`, `label`, `slug`, `image`) VALUES (?, ?, ?, ?, ?)');
            $ins->execute([
                $id,
                (string) ($c['name'] ?? ''),
                (string) ($c['label'] ?? $c['name'] ?? ''),
                (string) ($c['slug'] ?? ''),
                isset($c['image']) ? (string) $c['image'] : null,
            ]);
        } catch (Throwable $e) {
            error_log('Create category error: ' . $e->getMessage());
            json_response(['message' => 'Failed to create category'], 400);
        }
        $get = $pdo->prepare('SELECT `_id`, `name`, `label`, `slug`, `image` FROM `categories` WHERE `_id` = ? LIMIT 1');
        $get->execute([$id]);
        json_response($get->fetch(), 201);
    }
    if (preg_match('#^/admin/categories/([^/]+)$#', $route, $m)) {
        $id = $m[1];
        if (!is_valid_id($id)) {
            json_response(['message' => 'Invalid resource identifier.'], 400);
        }

        if ($method === 'PUT') {
            $chk = $pdo->prepare('SELECT `_id` FROM `categories` WHERE `_id` = ? LIMIT 1');
            $chk->execute([$id]);
            if (!$chk->fetch()) {
                json_response(['message' => 'Category not found'], 404);
            }
            $c = pick_fields(get_json_body(), CATEGORY_FIELDS);
            if (!empty($c)) {
                $sets = [];
                $params = [];
                foreach ($c as $k => $v) {
                    $sets[] = "`{$k}` = ?";
                    $params[] = (string) $v;
                }
                $params[] = $id;
                try {
                    $upd = $pdo->prepare('UPDATE `categories` SET ' . implode(', ', $sets) . ' WHERE `_id` = ?');
                    $upd->execute($params);
                } catch (Throwable $e) {
                    error_log('Update category error: ' . $e->getMessage());
                    json_response(['message' => 'Failed to update category'], 400);
                }
            }
            $get = $pdo->prepare('SELECT `_id`, `name`, `label`, `slug`, `image` FROM `categories` WHERE `_id` = ? LIMIT 1');
            $get->execute([$id]);
            json_response($get->fetch());
        }
        if ($method === 'DELETE') {
            $del = $pdo->prepare('DELETE FROM `categories` WHERE `_id` = ?');
            $del->execute([$id]);
            if ($del->rowCount() === 0) {
                json_response(['message' => 'Category not found'], 404);
            }
            json_response(['message' => 'Category deleted']);
        }
    }

    // --- Admin Orders CRUD ---
    if ($method === 'GET' && $route === '/admin/orders') {
        $rows = $pdo->query('SELECT * FROM `orders` ORDER BY `createdAt` DESC')->fetchAll();
        json_response(array_map('row_to_order', $rows));
    }
    if (preg_match('#^/admin/orders/([^/]+)$#', $route, $m)) {
        $id = $m[1];
        if (!is_valid_id($id)) {
            json_response(['message' => 'Invalid resource identifier.'], 400);
        }

        if ($method === 'PUT') {
            $status = get_json_body()['status'] ?? null;
            if (!is_string($status) || !in_array($status, ALLOWED_ORDER_STATUSES, true)) {
                json_response(['message' => 'Invalid order status.'], 400);
            }
            $chk = $pdo->prepare('SELECT `_id` FROM `orders` WHERE `_id` = ? LIMIT 1');
            $chk->execute([$id]);
            if (!$chk->fetch()) {
                json_response(['message' => 'Order not found'], 404);
            }
            $upd = $pdo->prepare('UPDATE `orders` SET `status` = ?, `updatedAt` = ? WHERE `_id` = ?');
            $upd->execute([$status, sql_now(), $id]);
            $get = $pdo->prepare('SELECT * FROM `orders` WHERE `_id` = ? LIMIT 1');
            $get->execute([$id]);
            $order = row_to_order($get->fetch());
            publish_sse_event(
                'order_updated',
                ['order' => format_order_summary($order), 'timestamp' => gmdate('Y-m-d\TH:i:s.000\Z')],
                $order['_id'],
                !empty($order['user']) ? (string) $order['user'] : null
            );
            json_response($order);
        }
        if ($method === 'DELETE') {
            $del = $pdo->prepare('DELETE FROM `orders` WHERE `_id` = ?');
            $del->execute([$id]);
            if ($del->rowCount() === 0) {
                json_response(['message' => 'Order not found'], 404);
            }
            json_response(['message' => 'Order deleted']);
        }
    }

    // --- Admin Users CRUD ---
    if ($method === 'GET' && $route === '/admin/users') {
        $rows = $pdo->query('SELECT * FROM `users`')->fetchAll();
        json_response(array_map('user_to_public', $rows));
    }
    if ($method === 'PUT' && preg_match('#^/admin/users/([^/]+)/password$#', $route, $m)) {
        $id = $m[1];
        if (!is_valid_id($id)) {
            json_response(['message' => 'Invalid resource identifier.'], 400);
        }
        $password = get_json_body()['password'] ?? null;
        if (!is_string($password) || strlen($password) < 8 || strlen($password) > 128) {
            json_response(['message' => 'Password must be between 8 and 128 characters.'], 400);
        }
        if (!find_user_by_id($id)) {
            json_response(['message' => 'User not found'], 404);
        }
        $upd = $pdo->prepare('UPDATE `users` SET `password` = ?, `updatedAt` = ? WHERE `_id` = ?');
        $upd->execute([hash_password($password), sql_now(), $id]);
        json_response(['message' => 'Password updated successfully']);
    }
    if (preg_match('#^/admin/users/([^/]+)$#', $route, $m)) {
        $id = $m[1];
        if (!is_valid_id($id)) {
            json_response(['message' => 'Invalid resource identifier.'], 400);
        }
        $target = find_user_by_id($id);
        if (!$target) {
            json_response(['message' => 'User not found'], 404);
        }

        if ($method === 'PUT') {
            $payload = pick_fields(get_json_body(), ['firstName', 'lastName', 'phone', 'address', 'city', 'state', 'zip', 'country', 'isAdmin']);
            if (array_key_exists('isAdmin', $payload)) {
                if (!is_bool($payload['isAdmin'])) {
                    json_response(['message' => 'isAdmin must be a boolean.'], 400);
                }
                if ($payload['isAdmin'] === false) {
                    if ((string) $target['_id'] === (string) $adminUser['_id']) {
                        json_response(['message' => 'You cannot revoke your own admin privileges.'], 400);
                    }
                    $adminCount = (int) $pdo->query('SELECT COUNT(*) FROM `users` WHERE `isAdmin` = 1')->fetchColumn();
                    if (!empty((int) ($target['isAdmin'] ?? 0)) && $adminCount <= 1) {
                        json_response(['message' => 'Cannot remove the last administrator.'], 400);
                    }
                }
            }
            $sets = ['`updatedAt` = ?'];
            $params = [sql_now()];
            foreach ($payload as $k => $v) {
                $sets[] = "`{$k}` = ?";
                $params[] = $k === 'isAdmin' ? ($v ? 1 : 0) : (string) $v;
            }
            $params[] = $id;
            $upd = $pdo->prepare('UPDATE `users` SET ' . implode(', ', $sets) . ' WHERE `_id` = ?');
            $upd->execute($params);
            json_response(user_to_public(find_user_by_id($id) ?? $target));
        }
        if ($method === 'DELETE') {
            if ((string) $target['_id'] === (string) $adminUser['_id']) {
                json_response(['message' => 'You cannot delete your own account.'], 400);
            }
            if (!empty((int) ($target['isAdmin'] ?? 0))) {
                $adminCount = (int) $pdo->query('SELECT COUNT(*) FROM `users` WHERE `isAdmin` = 1')->fetchColumn();
                if ($adminCount <= 1) {
                    json_response(['message' => 'Cannot delete the last administrator.'], 400);
                }
            }
            $del = $pdo->prepare('DELETE FROM `users` WHERE `_id` = ?');
            $del->execute([$id]);
            json_response(['message' => 'User deleted']);
        }
    }

    // --- Admin Settings & Config ---
    if ($method === 'GET' && $route === '/admin/settings') {
        $stmt = $pdo->prepare('SELECT * FROM `settings` WHERE `settingKey` != ?');
        $stmt->execute([AI_PROVIDERS_KEY]);
        json_response(array_map('row_to_setting', $stmt->fetchAll()));
    }
    if ($method === 'PUT' && $route === '/admin/config') {
        $config = save_config_merged(pick_fields(get_json_body(), CONFIG_FIELDS));
        publish_sse_event('chat_config_updated', [
            'enabled' => ($config['aiChat']['enabled'] ?? true) !== false,
            'assistantName' => $config['aiChat']['assistantName'] ?? 'PharmaAssist AI',
            'timestamp' => gmdate('Y-m-d\TH:i:s.000\Z'),
        ]);
        json_response($config);
    }

    // --- Admin AI Config ---
    if ($method === 'GET' && $route === '/admin/ai-config') {
        $cfg = get_config_row() ?? [];
        json_response([
            'aiChat' => [
                'enabled' => ($cfg['aiChat']['enabled'] ?? true) !== false,
                'assistantName' => $cfg['aiChat']['assistantName'] ?? 'PharmaAssist AI',
                'welcomeMessage' => $cfg['aiChat']['welcomeMessage'] ?? '',
            ],
            'providers' => to_masked_providers(get_stored_ai_providers()),
        ]);
    }
    if ($method === 'PUT' && $route === '/admin/ai-config') {
        $body = get_json_body();
        $aiChatIn = $body['aiChat'] ?? null;
        $providersIn = $body['providers'] ?? null;

        $cfg = get_config_row() ?? [];
        $currentAiChat = is_array($cfg['aiChat'] ?? null) ? $cfg['aiChat'] : [];

        if (is_array($aiChatIn)) {
            $nextAiChat = [
                'enabled' => ($aiChatIn['enabled'] ?? true) !== false,
                'assistantName' => (is_string($aiChatIn['assistantName'] ?? null) && trim($aiChatIn['assistantName']) !== '')
                    ? substr(trim($aiChatIn['assistantName']), 0, 80)
                    : 'PharmaAssist AI',
                'welcomeMessage' => is_string($aiChatIn['welcomeMessage'] ?? null)
                    ? substr(trim($aiChatIn['welcomeMessage']), 0, 600)
                    : ($currentAiChat['welcomeMessage'] ?? ''),
            ];
            $savedCfg = save_config_merged(['aiChat' => $nextAiChat]);
            $currentAiChat = $savedCfg['aiChat'] ?? $nextAiChat;
        }

        $existing = get_stored_ai_providers();
        $existingById = [];
        foreach ($existing as $p) {
            if (is_array($p) && isset($p['id'])) {
                $existingById[(string) $p['id']] = $p;
            }
        }

        $nextProviders = $existing;
        if (is_array($providersIn)) {
            $nextProviders = [];
            foreach (array_slice($providersIn, 0, 50) as $idx => $p) {
                if (!is_array($p)) {
                    continue;
                }
                $op = strtolower(trim((string) ($p['provider'] ?? 'openrouter')));
                $safeOp = in_array($op, ALLOWED_AI_OPERATORS, true) ? $op : 'openrouter';
                $id = (is_string($p['id'] ?? null) && trim($p['id']) !== '') ? trim($p['id']) : ('ai_' . time() . '_' . $idx);
                $prev = $existingById[$id] ?? null;
                $incomingKey = is_string($p['apiKey'] ?? null) ? trim($p['apiKey']) : '';

                $nextProviders[] = [
                    'id' => $id,
                    'label' => is_string($p['label'] ?? null) ? substr(trim($p['label']), 0, 80) : '',
                    'provider' => $safeOp,
                    'model' => is_string($p['model'] ?? null) ? substr(trim($p['model']), 0, 140) : '',
                    'baseUrl' => is_string($p['baseUrl'] ?? null) ? substr(trim($p['baseUrl']), 0, 300) : '',
                    'apiKey' => $incomingKey !== '' ? $incomingKey : (string) ($prev['apiKey'] ?? ''),
                    'isActive' => ($p['isActive'] ?? true) !== false,
                ];
            }
        }

        $stmt = $pdo->prepare('SELECT `_id` FROM `settings` WHERE `settingKey` = ? LIMIT 1');
        $stmt->execute([AI_PROVIDERS_KEY]);
        $existingSetting = $stmt->fetch();
        $now = sql_now();
        if ($existingSetting) {
            $upd = $pdo->prepare('UPDATE `settings` SET `value` = ?, `updatedAt` = ? WHERE `_id` = ?');
            $upd->execute([encode_json_col($nextProviders), $now, $existingSetting['_id']]);
        } else {
            $ins = $pdo->prepare('INSERT INTO `settings` (`_id`, `settingKey`, `value`, `description`, `createdAt`, `updatedAt`) VALUES (?, ?, ?, ?, ?, ?)');
            $ins->execute([new_id(), AI_PROVIDERS_KEY, encode_json_col($nextProviders), 'Configured AI operator keys & models for PharmaAssist AI', $now, $now]);
        }

        publish_sse_event('chat_config_updated', [
            'enabled' => ($currentAiChat['enabled'] ?? true) !== false,
            'assistantName' => $currentAiChat['assistantName'] ?? 'PharmaAssist AI',
            'timestamp' => gmdate('Y-m-d\TH:i:s.000\Z'),
        ]);

        json_response([
            'aiChat' => $currentAiChat,
            'providers' => to_masked_providers($nextProviders),
        ]);
    }
    if ($method === 'POST' && $route === '/admin/ai-config/test') {
        $body = get_json_body();
        $id = $body['id'] ?? null;
        $existing = get_stored_ai_providers();
        $saved = null;
        if ($id !== null) {
            foreach ($existing as $p) {
                if ((string) ($p['id'] ?? '') === (string) $id) {
                    $saved = $p;
                    break;
                }
            }
        }

        $resolvedKey = (is_string($body['apiKey'] ?? null) && trim($body['apiKey']) !== '')
            ? trim($body['apiKey'])
            : (string) ($saved['apiKey'] ?? '');

        if ($resolvedKey === '') {
            json_response(['message' => 'Enter an API key first before testing.'], 400);
        }

        try {
            $res = test_ai_provider([
                'provider' => $body['provider'] ?? $saved['provider'] ?? 'openrouter',
                'model' => $body['model'] ?? $saved['model'] ?? '',
                'baseUrl' => array_key_exists('baseUrl', $body) ? $body['baseUrl'] : ($saved['baseUrl'] ?? ''),
                'apiKey' => $resolvedKey,
            ]);
            json_response($res);
        } catch (Throwable $e) {
            json_response(['message' => $e->getMessage() ?: 'AI provider connection test failed.'], 400);
        }
    }

    // --- Admin Offers CRUD ---
    if ($method === 'GET' && $route === '/admin/offers') {
        $rows = $pdo->query('SELECT * FROM `offers` ORDER BY `priority` DESC, `createdAt` DESC')->fetchAll();
        json_response(array_map('row_to_offer', $rows));
    }
    if ($method === 'POST' && $route === '/admin/offers') {
        $o = pick_fields(get_json_body(), OFFER_FIELDS);
        $id = new_id();
        $now = sql_now();
        $validUntil = parse_sql_date($o['validUntil'] ?? null);
        try {
            $ins = $pdo->prepare(
                'INSERT INTO `offers` (`_id`, `title`, `subtitle`, `code`, `discountText`, `badgeText`, `link`, `image`, `accentColor`, `validUntil`, `isActive`, `priority`, `createdAt`, `updatedAt`) ' .
                'VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'
            );
            $ins->execute([
                $id,
                trim((string) ($o['title'] ?? '')),
                trim((string) ($o['subtitle'] ?? '')),
                strtoupper(trim((string) ($o['code'] ?? ''))),
                trim((string) ($o['discountText'] ?? '')),
                trim((string) ($o['badgeText'] ?? 'LIMITED OFFER')),
                trim((string) ($o['link'] ?? '/shop')),
                trim((string) ($o['image'] ?? '')),
                trim((string) ($o['accentColor'] ?? '#7CB342')),
                $validUntil,
                ($o['isActive'] ?? true) ? 1 : 0,
                (int) ($o['priority'] ?? 0),
                $now,
                $now,
            ]);
        } catch (Throwable $e) {
            error_log('Create offer error: ' . $e->getMessage());
            json_response(['message' => 'Failed to create offer'], 400);
        }
        $get = $pdo->prepare('SELECT * FROM `offers` WHERE `_id` = ? LIMIT 1');
        $get->execute([$id]);
        $offer = row_to_offer($get->fetch());
        publish_sse_event('offer_updated', [
            'action' => 'created',
            'title' => $offer['title'],
            'discountText' => $offer['discountText'],
            'code' => $offer['code'],
            'isActive' => $offer['isActive'],
            'timestamp' => gmdate('Y-m-d\TH:i:s.000\Z'),
        ]);
        json_response($offer, 201);
    }
    if (preg_match('#^/admin/offers/([^/]+)$#', $route, $m)) {
        $id = $m[1];
        if (!is_valid_id($id)) {
            json_response(['message' => 'Invalid resource identifier.'], 400);
        }

        if ($method === 'PUT') {
            $chk = $pdo->prepare('SELECT `_id` FROM `offers` WHERE `_id` = ? LIMIT 1');
            $chk->execute([$id]);
            if (!$chk->fetch()) {
                json_response(['message' => 'Offer not found'], 404);
            }
            $body = get_json_body();
            $o = pick_fields($body, OFFER_FIELDS);
            $sets = ['`updatedAt` = ?'];
            $params = [sql_now()];
            foreach ($o as $k => $v) {
                if ($k === 'code') {
                    $sets[] = '`code` = ?';
                    $params[] = strtoupper(trim((string) $v));
                } elseif ($k === 'validUntil') {
                    $sets[] = '`validUntil` = ?';
                    $params[] = parse_sql_date($v);
                } elseif ($k === 'isActive') {
                    $sets[] = '`isActive` = ?';
                    $params[] = $v ? 1 : 0;
                } elseif ($k === 'priority') {
                    $sets[] = '`priority` = ?';
                    $params[] = (int) $v;
                } else {
                    $sets[] = "`{$k}` = ?";
                    $params[] = trim((string) $v);
                }
            }
            if (array_key_exists('validUntil', $body) && ($body['validUntil'] === null || $body['validUntil'] === '')) {
                $sets[] = '`validUntil` = NULL';
            }
            $params[] = $id;
            $upd = $pdo->prepare('UPDATE `offers` SET ' . implode(', ', $sets) . ' WHERE `_id` = ?');
            $upd->execute($params);

            $get = $pdo->prepare('SELECT * FROM `offers` WHERE `_id` = ? LIMIT 1');
            $get->execute([$id]);
            $offer = row_to_offer($get->fetch());
            publish_sse_event('offer_updated', [
                'action' => 'updated',
                'title' => $offer['title'],
                'discountText' => $offer['discountText'],
                'code' => $offer['code'],
                'isActive' => $offer['isActive'],
                'timestamp' => gmdate('Y-m-d\TH:i:s.000\Z'),
            ]);
            json_response($offer);
        }
        if ($method === 'DELETE') {
            $del = $pdo->prepare('DELETE FROM `offers` WHERE `_id` = ?');
            $del->execute([$id]);
            if ($del->rowCount() === 0) {
                json_response(['message' => 'Offer not found'], 404);
            }
            json_response(['message' => 'Offer deleted']);
        }
    }

    // --- Admin Blogs CRUD ---
    if ($method === 'GET' && $route === '/admin/blogs') {
        $rows = $pdo->query('SELECT * FROM `blogs` ORDER BY `publishedAt` DESC, `createdAt` DESC')->fetchAll();
        json_response(array_map('row_to_blog', $rows));
    }
    if ($method === 'POST' && $route === '/admin/blogs') {
        $b = pick_fields(get_json_body(), BLOG_FIELDS);
        $slug = !empty($b['slug']) && is_string($b['slug'])
            ? strtolower(trim($b['slug']))
            : trim((string) preg_replace('/[^a-z0-9]+/', '-', strtolower((string) ($b['title'] ?? ''))), '-');
        $id = new_id();
        $now = sql_now();
        $publishedAt = parse_sql_date($b['publishedAt'] ?? null) ?? $now;
        try {
            $ins = $pdo->prepare(
                'INSERT INTO `blogs` (`_id`, `title`, `slug`, `excerpt`, `content`, `image`, `author`, `category`, `tags`, `isPublished`, `publishedAt`, `createdAt`, `updatedAt`) ' .
                'VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'
            );
            $ins->execute([
                $id,
                trim((string) ($b['title'] ?? '')),
                $slug,
                trim((string) ($b['excerpt'] ?? '')),
                (string) ($b['content'] ?? ''),
                trim((string) ($b['image'] ?? '')),
                trim((string) ($b['author'] ?? 'Editorial Team')),
                trim((string) ($b['category'] ?? 'Health')),
                encode_json_col(array_values((array) ($b['tags'] ?? []))),
                ($b['isPublished'] ?? true) ? 1 : 0,
                $publishedAt,
                $now,
                $now,
            ]);
        } catch (Throwable $e) {
            error_log('Create blog error: ' . $e->getMessage());
            json_response(['message' => 'Failed to create blog post'], 400);
        }
        $get = $pdo->prepare('SELECT * FROM `blogs` WHERE `_id` = ? LIMIT 1');
        $get->execute([$id]);
        json_response(row_to_blog($get->fetch()), 201);
    }
    if (preg_match('#^/admin/blogs/([^/]+)$#', $route, $m)) {
        $id = $m[1];
        if (!is_valid_id($id)) {
            json_response(['message' => 'Invalid resource identifier.'], 400);
        }

        if ($method === 'PUT') {
            $chk = $pdo->prepare('SELECT `_id` FROM `blogs` WHERE `_id` = ? LIMIT 1');
            $chk->execute([$id]);
            if (!$chk->fetch()) {
                json_response(['message' => 'Blog post not found'], 404);
            }
            $b = pick_fields(get_json_body(), BLOG_FIELDS);
            $sets = ['`updatedAt` = ?'];
            $params = [sql_now()];
            foreach ($b as $k => $v) {
                if ($k === 'slug') {
                    $sets[] = '`slug` = ?';
                    $params[] = strtolower(trim((string) $v));
                } elseif ($k === 'tags') {
                    $sets[] = '`tags` = ?';
                    $params[] = encode_json_col(array_values((array) $v));
                } elseif ($k === 'isPublished') {
                    $sets[] = '`isPublished` = ?';
                    $params[] = $v ? 1 : 0;
                } elseif ($k === 'publishedAt') {
                    $sets[] = '`publishedAt` = ?';
                    $params[] = parse_sql_date($v);
                } else {
                    $sets[] = "`{$k}` = ?";
                    $params[] = (string) $v;
                }
            }
            $params[] = $id;
            try {
                $upd = $pdo->prepare('UPDATE `blogs` SET ' . implode(', ', $sets) . ' WHERE `_id` = ?');
                $upd->execute($params);
            } catch (Throwable $e) {
                error_log('Update blog error: ' . $e->getMessage());
                json_response(['message' => 'Failed to update blog post'], 400);
            }
            $get = $pdo->prepare('SELECT * FROM `blogs` WHERE `_id` = ? LIMIT 1');
            $get->execute([$id]);
            json_response(row_to_blog($get->fetch()));
        }
        if ($method === 'DELETE') {
            $del = $pdo->prepare('DELETE FROM `blogs` WHERE `_id` = ?');
            $del->execute([$id]);
            if ($del->rowCount() === 0) {
                json_response(['message' => 'Blog post not found'], 404);
            }
            json_response(['message' => 'Blog post deleted']);
        }
    }
}

json_response(['message' => 'API route not found'], 404);
