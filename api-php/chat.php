<?php
declare(strict_types=1);

// ---------------------------------------------------------------------------
// AI Provider Client & Pharmacy Chat Engine (parity with aiClient.js + chatEngine.js)
// ---------------------------------------------------------------------------

function mask_api_key(string $rawKey = ''): string
{
    $s = trim($rawKey);
    if ($s === '') {
        return '';
    }
    if (strlen($s) <= 8) {
        return '••••••••';
    }
    return substr($s, 0, 4) . '••••' . substr($s, -4);
}

function get_stored_ai_providers(): array
{
    $stmt = get_db()->prepare('SELECT `value` FROM `settings` WHERE `settingKey` = ? LIMIT 1');
    $stmt->execute([AI_PROVIDERS_KEY]);
    $row = $stmt->fetch();
    if (!$row) {
        return [];
    }
    $val = decode_json_col($row['value'] ?? null, []);
    return is_array($val) ? array_values($val) : [];
}

function to_masked_providers(array $providers): array
{
    $out = [];
    foreach ($providers as $p) {
        if (!is_array($p)) {
            continue;
        }
        $key = (string) ($p['apiKey'] ?? '');
        $out[] = [
            'id' => $p['id'] ?? '',
            'label' => $p['label'] ?? '',
            'provider' => $p['provider'] ?? 'openrouter',
            'model' => $p['model'] ?? '',
            'baseUrl' => $p['baseUrl'] ?? '',
            'isActive' => ($p['isActive'] ?? true) !== false,
            'hasKey' => trim($key) !== '',
            'maskedKey' => mask_api_key($key),
            'apiKey' => '',
        ];
    }
    return $out;
}

function http_json_request(string $url, string $method = 'POST', array $headers = [], ?array $body = null, int $timeout = 20): array
{
    if (!function_exists('curl_init')) {
        throw new RuntimeException('PHP cURL extension is required for external API requests.');
    }

    $ch = curl_init($url);
    $headerLines = [];
    foreach ($headers as $k => $v) {
        $headerLines[] = $k . ': ' . $v;
    }

    curl_setopt_array($ch, [
        CURLOPT_RETURNTRANSFER => true,
        CURLOPT_CUSTOMREQUEST => $method,
        CURLOPT_HTTPHEADER => $headerLines,
        CURLOPT_TIMEOUT => $timeout,
        CURLOPT_CONNECTTIMEOUT => 10,
        CURLOPT_IPRESOLVE => CURL_IPRESOLVE_V4,
        CURLOPT_SSL_VERIFYPEER => true,
    ]);

    if ($body !== null) {
        curl_setopt($ch, CURLOPT_POSTFIELDS, json_encode($body, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES));
    }

    $raw = curl_exec($ch);
    $err = curl_error($ch);
    $status = (int) curl_getinfo($ch, CURLINFO_HTTP_CODE);
    curl_close($ch);

    if ($raw === false) {
        throw new RuntimeException($err !== '' ? $err : 'HTTP request failed');
    }

    $json = json_decode($raw, true);
    if ($status < 200 || $status >= 300) {
        $errMsg = (string) ($json['error']['message']
            ?? $json['message']
            ?? (is_string($raw) ? substr($raw, 0, 180) : ''));
        if (trim($errMsg) === '') {
            $errMsg = "HTTP {$status}";
        }
        throw new RuntimeException($errMsg, $status);
    }

    return is_array($json) ? $json : [];
}

function normalize_openai_url(string $rawUrl, string $fallbackUrl): string
{
    $url = trim($rawUrl) !== '' ? trim($rawUrl) : $fallbackUrl;
    if (preg_match('#/(chat/completions|completions|responses)/?$#i', $url) === 1) {
        return $url;
    }
    return rtrim($url, '/') . '/chat/completions';
}

function sanitize_chat_history(array $history): array
{
    $filtered = [];
    foreach ($history as $m) {
        if (!is_array($m)) {
            continue;
        }
        $role = $m['role'] ?? '';
        $text = $m['text'] ?? '';
        if (($role === 'user' || $role === 'assistant') && is_string($text) && trim($text) !== '') {
            $filtered[] = [
                'role' => $role,
                'content' => substr(trim($text), 0, 1200),
            ];
        }
    }
    return array_slice($filtered, -8);
}

function extract_openai_text(array $data): string
{
    $content = $data['choices'][0]['message']['content'] ?? null;
    if (is_string($content) && trim($content) !== '') {
        return trim($content);
    }
    if (is_array($content)) {
        $joined = implode('', array_map(fn($part) => is_array($part) ? (string) ($part['text'] ?? '') : '', $content));
        if (trim($joined) !== '') {
            return trim($joined);
        }
    }
    if (isset($data['output_text']) && is_string($data['output_text']) && trim($data['output_text']) !== '') {
        return trim($data['output_text']);
    }
    if (isset($data['content']) && is_array($data['content'])) {
        $joined = implode('', array_map(fn($c) => is_array($c) ? (string) ($c['text'] ?? '') : '', $data['content']));
        if (trim($joined) !== '') {
            return trim($joined);
        }
    }
    return '';
}

function call_ai_provider(array $provider, string $systemPrompt, array $history, string $userMessage): array
{
    $type = strtolower((string) ($provider['provider'] ?? ''));
    $apiKey = trim((string) ($provider['apiKey'] ?? ''));
    $model = trim((string) ($provider['model'] ?? ''));

    if ($apiKey === '') {
        throw new RuntimeException('API key is empty');
    }

    $safeHistory = sanitize_chat_history($history);

    if ($type === 'gemini') {
        $chosenModel = $model !== '' ? $model : 'gemini-2.0-flash';
        $endpoint = 'https://generativelanguage.googleapis.com/v1beta/models/' . rawurlencode($chosenModel) . ':generateContent?key=' . rawurlencode($apiKey);

        $contents = [];
        foreach ($safeHistory as $m) {
            $contents[] = [
                'role' => $m['role'] === 'assistant' ? 'model' : 'user',
                'parts' => [['text' => $m['content']]],
            ];
        }
        $contents[] = ['role' => 'user', 'parts' => [['text' => $userMessage]]];

        $data = http_json_request($endpoint, 'POST', ['Content-Type' => 'application/json'], [
            'systemInstruction' => ['parts' => [['text' => $systemPrompt]]],
            'contents' => $contents,
            'generationConfig' => [
                'temperature' => 0.4,
                'maxOutputTokens' => 750,
            ],
        ]);

        $parts = $data['candidates'][0]['content']['parts'] ?? [];
        $text = trim(implode('', array_map(fn($p) => is_array($p) ? (string) ($p['text'] ?? '') : '', is_array($parts) ? $parts : [])));
        if ($text === '') {
            throw new RuntimeException('Empty response from Gemini');
        }
        return ['text' => $text, 'provider' => 'gemini', 'model' => $chosenModel];
    }

    $headers = [
        'Content-Type' => 'application/json',
        'Authorization' => 'Bearer ' . $apiKey,
    ];
    $baseUrl = (string) ($provider['baseUrl'] ?? '');

    if ($type === 'openrouter') {
        $endpoint = normalize_openai_url($baseUrl, 'https://openrouter.ai/api/v1/chat/completions');
        $chosenModel = $model !== '' ? $model : 'openai/gpt-4o-mini';
        $headers['HTTP-Referer'] = 'https://pharmauniversal.com';
        $headers['X-Title'] = 'PharmaUniversal';
    } elseif ($type === 'openai') {
        $endpoint = normalize_openai_url($baseUrl, 'https://api.openai.com/v1/chat/completions');
        $chosenModel = $model !== '' ? $model : 'gpt-4o-mini';
    } elseif ($type === 'agentrouter') {
        $endpoint = normalize_openai_url($baseUrl, 'https://agentrouter.org/v1/chat/completions');
        $chosenModel = $model !== '' ? $model : 'gpt-4o-mini';
    } elseif ($type === 'custom') {
        if (trim($baseUrl) === '') {
            throw new RuntimeException('Custom provider requires a Base URL');
        }
        $endpoint = normalize_openai_url($baseUrl, $baseUrl);
        $chosenModel = $model !== '' ? $model : 'gpt-4o-mini';
    } else {
        throw new RuntimeException("Unsupported AI provider: {$type}");
    }

    $messages = array_merge(
        [['role' => 'system', 'content' => $systemPrompt]],
        $safeHistory,
        [['role' => 'user', 'content' => $userMessage]]
    );

    $data = http_json_request($endpoint, 'POST', $headers, [
        'model' => $chosenModel,
        'messages' => $messages,
        'temperature' => 0.4,
        'max_tokens' => 750,
    ]);

    $text = extract_openai_text($data);
    if ($text === '') {
        throw new RuntimeException("Empty response from {$type}");
    }
    return ['text' => $text, 'provider' => $type, 'model' => $chosenModel];
}

function generate_with_providers(array $providers, string $systemPrompt, array $history, string $userMessage): ?array
{
    foreach ($providers as $provider) {
        if (!is_array($provider) || ($provider['isActive'] ?? true) === false || trim((string) ($provider['apiKey'] ?? '')) === '') {
            continue;
        }
        try {
            $res = call_ai_provider($provider, $systemPrompt, $history, $userMessage);
            if (!empty($res['text'])) {
                $res['label'] = $provider['label'] ?: $provider['provider'];
                return $res;
            }
        } catch (Throwable $e) {
            error_log('AI provider failed (' . ($provider['provider'] ?? '?') . '): ' . $e->getMessage());
        }
    }
    return null;
}

function test_ai_provider(array $provider): array
{
    $start = microtime(true);
    $res = call_ai_provider(
        $provider,
        'You are a connectivity test assistant. Reply briefly.',
        [],
        'Reply with OK and confirm the model is ready.'
    );
    return [
        'ok' => true,
        'provider' => $res['provider'],
        'model' => $res['model'],
        'latencyMs' => (int) round((microtime(true) - $start) * 1000),
        'sample' => substr($res['text'], 0, 140),
    ];
}

// ---------------------------------------------------------------------------
// Order & Product formatting + verification helpers
// ---------------------------------------------------------------------------

function chat_strip_html(string $html = ''): string
{
    $s = preg_replace('#<style[^>]*>.*?</style>#is', ' ', $html) ?? $html;
    $s = preg_replace('#<script[^>]*>.*?</script>#is', ' ', $s) ?? $s;
    $s = strip_tags($s);
    $s = str_ireplace(['&nbsp;', '&amp;'], [' ', '&'], $s);
    return trim(preg_replace('/\s+/', ' ', $s) ?? $s);
}

function format_product_summary(array $product): array
{
    $packages = is_array($product['packages'] ?? null) ? $product['packages'] : [];
    usort($packages, fn($a, $b) => ((float) ($a['price'] ?? 0)) <=> ((float) ($b['price'] ?? 0)));

    $lowest = $packages[0] ?? null;
    $highest = !empty($packages) ? $packages[count($packages) - 1] : null;
    $cleanDesc = chat_strip_html((string) ($product['description'] ?? ''));

    $catName = 'Medicines';
    $catSlug = '';
    if (is_array($product['category'] ?? null)) {
        $catName = (string) ($product['category']['name'] ?? 'Medicines');
        $catSlug = (string) ($product['category']['slug'] ?? '');
    }

    return [
        '_id' => (string) ($product['_id'] ?? ''),
        'name' => (string) ($product['name'] ?? ''),
        'fullName' => (string) ($product['fullName'] ?? $product['name'] ?? ''),
        'slug' => (string) ($product['slug'] ?? ''),
        'image' => (string) ($product['image'] ?? ''),
        'category' => $catName,
        'categorySlug' => $catSlug,
        'inStock' => ($product['isAvailable'] ?? true) !== false,
        'onSale' => !empty($product['onSale']),
        'features' => array_slice(is_array($product['features'] ?? null) ? array_values($product['features']) : [], 0, 5),
        'packages' => array_map(fn($pkg) => [
            'label' => (string) ($pkg['label'] ?? ''),
            'price' => (float) ($pkg['price'] ?? 0),
            'mrp' => (float) ($pkg['mrp'] ?? $pkg['price'] ?? 0),
        ], $packages),
        'minPrice' => $lowest ? (float) ($lowest['price'] ?? 0) : 0.0,
        'maxPrice' => $highest ? (float) ($highest['price'] ?? 0) : 0.0,
        'summary' => $cleanDesc !== '' ? (substr($cleanDesc, 0, 220) . (strlen($cleanDesc) > 220 ? '...' : '')) : '',
    ];
}

function format_order_summary(?array $order): ?array
{
    if (!$order) {
        return null;
    }

    $rawId = (string) ($order['_id'] ?? '');
    $shortId = strtoupper(substr($rawId, -6));
    $status = (string) ($order['status'] ?? 'Pending');
    $method = (string) ($order['paymentMethod'] ?? 'Direct Bank Transfer');

    $paymentStatus = 'Awaiting Payment Verification';
    if (in_array($status, ['Paid', 'Processing', 'Shipped', 'Delivered', 'Completed'], true)) {
        $paymentStatus = 'Payment Confirmed';
    } elseif ($status === 'Cancelled') {
        $paymentStatus = 'Cancelled / Not Charged';
    } elseif (stripos($method, 'bank') !== false) {
        $paymentStatus = 'Pending Bank Transfer Settlement';
    }

    $items = is_array($order['items'] ?? null) ? $order['items'] : [];
    $itemCount = 0;
    $formattedItems = [];
    foreach ($items as $it) {
        $qty = (int) ($it['quantity'] ?? 1);
        $itemCount += $qty;
        $formattedItems[] = [
            'name' => (string) ($it['name'] ?? ''),
            'packageName' => (string) ($it['selectedPackage']['name'] ?? ''),
            'quantity' => $qty,
            'price' => (float) ($it['selectedPackage']['price'] ?? 0),
        ];
    }

    $billing = $order['billingDetails'] ?? [];
    $destination = implode(', ', array_filter([$billing['city'] ?? '', $billing['country'] ?? '']));

    return [
        '_id' => $rawId,
        'shortId' => '#' . $shortId,
        'status' => $status,
        'paymentStatus' => $paymentStatus,
        'paymentMethod' => $method,
        'totalAmount' => (float) ($order['totalAmount'] ?? 0),
        'createdAt' => $order['createdAt'] ?? null,
        'updatedAt' => $order['updatedAt'] ?? null,
        'destination' => $destination,
        'itemCount' => $itemCount,
        'items' => $formattedItems,
    ];
}

function lookup_verified_order(string $orderCode = '', string $email = '', ?array $user = null): array
{
    $cleanCode = trim(ltrim($orderCode, '#'));
    $cleanEmail = strtolower(trim($email));
    $pdo = get_db();

    if ($user && !empty($user['_id'])) {
        $stmt = $pdo->prepare('SELECT * FROM `orders` WHERE `user` = ? ORDER BY `createdAt` DESC LIMIT 10');
        $stmt->execute([(string) $user['_id']]);
        $userOrders = array_map('row_to_order', $stmt->fetchAll());

        if ($cleanCode !== '') {
            $needle = strtolower($cleanCode);
            foreach ($userOrders as $o) {
                $oid = strtolower((string) ($o['_id'] ?? ''));
                if ($oid === $needle || substr($oid, -6) === $needle) {
                    return ['order' => $o, 'userOrders' => $userOrders];
                }
            }
        } elseif (!empty($userOrders)) {
            return ['order' => $userOrders[0], 'userOrders' => $userOrders];
        }
    }

    if ($cleanCode === '' || $cleanEmail === '') {
        return ['order' => null, 'missingVerification' => true];
    }

    if (is_valid_id($cleanCode)) {
        $stmt = $pdo->prepare('SELECT * FROM `orders` WHERE `_id` = ? LIMIT 1');
        $stmt->execute([$cleanCode]);
        $row = $stmt->fetch();
        if ($row) {
            $o = row_to_order($row);
            if (strtolower(trim((string) ($o['billingDetails']['email'] ?? ''))) === $cleanEmail) {
                return ['order' => $o];
            }
        }
        return ['order' => null, 'notFound' => true];
    }

    $stmt = $pdo->query('SELECT * FROM `orders` ORDER BY `createdAt` DESC LIMIT 200');
    $needle = strtolower($cleanCode);
    foreach ($stmt->fetchAll() as $row) {
        $o = row_to_order($row);
        $rowEmail = strtolower(trim((string) ($o['billingDetails']['email'] ?? '')));
        if ($rowEmail !== $cleanEmail) {
            continue;
        }
        $oid = strtolower((string) ($o['_id'] ?? ''));
        if ($oid === $needle || substr($oid, -6) === $needle) {
            return ['order' => $o];
        }
    }

    return ['order' => null, 'notFound' => true];
}

function chat_tokenize(string $str): array
{
    $clean = preg_replace('/[^a-z0-9\s-]/', ' ', strtolower(trim($str))) ?? '';
    $parts = preg_split('/\s+/', $clean) ?: [];
    return array_values(array_filter($parts, fn($w) => strlen($w) >= 2));
}

function chat_score_product(array $product, string $queryText, array $meaningfulTokens, array $extraKeywords = []): int
{
    $name = strtolower(trim((string) ($product['name'] ?? '')));
    $fullName = strtolower(trim((string) ($product['fullName'] ?? '')));
    $slug = strtolower(trim((string) ($product['slug'] ?? '')));
    $cat = strtolower(trim((string) ($product['category']['name'] ?? '')));
    $tags = strtolower(implode(' ', is_array($product['tags'] ?? null) ? $product['tags'] : []));
    $features = strtolower(implode(' ', is_array($product['features'] ?? null) ? $product['features'] : []));
    $desc = strtolower(chat_strip_html((string) ($product['description'] ?? '')));
    $q = strtolower(trim($queryText));

    $score = 0;
    if ($q !== '' && ($name === $q || $fullName === $q || $slug === $q)) {
        $score += 100;
    }
    if ($q !== '' && (str_contains($name, $q) || str_contains($fullName, $q))) {
        $score += 60;
    }

    foreach ($meaningfulTokens as $tok) {
        if (str_contains($name, $tok)) {
            $score += 32;
        } elseif (str_contains($fullName, $tok)) {
            $score += 26;
        } elseif (str_contains($slug, $tok)) {
            $score += 22;
        }
        if (str_contains($cat, $tok)) {
            $score += 14;
        }
        if (str_contains($tags, $tok)) {
            $score += 16;
        }
        if (str_contains($features, $tok)) {
            $score += 10;
        }
        if (str_contains($desc, $tok)) {
            $score += 6;
        }
    }

    foreach ($extraKeywords as $kw) {
        if (str_contains($name, $kw) || str_contains($fullName, $kw)) {
            $score += 28;
        } elseif (str_contains($cat, $kw) || str_contains($tags, $kw)) {
            $score += 18;
        } elseif (str_contains($features, $kw) || str_contains($desc, $kw)) {
            $score += 10;
        }
    }

    return $score;
}

function generate_pharma_chat_reply(array $opts): array
{
    $rawMessage = trim((string) ($opts['message'] ?? ''));
    $history = is_array($opts['history'] ?? null) ? $opts['history'] : [];
    $orderLookup = is_array($opts['orderLookup'] ?? null) ? $opts['orderLookup'] : null;
    $user = $opts['user'] ?? null;
    $currencySymbol = (string) ($opts['currencySymbol'] ?? '$');
    $currencyRate = (float) ($opts['currencyRate'] ?? 1);
    if ($currencyRate <= 0) {
        $currencyRate = 1.0;
    }
    $currencyCode = (string) ($opts['currencyCode'] ?? 'USD');
    $aiProviders = is_array($opts['aiProviders'] ?? null) ? $opts['aiProviders'] : [];

    $formatMoney = fn(float $usd): string => $currencySymbol . number_format($usd * $currencyRate, 2, '.', '');

    $stopWords = [
        'the', 'and', 'for', 'with', 'that', 'this', 'from', 'have', 'what', 'which', 'about',
        'tell', 'need', 'want', 'some', 'any', 'you', 'your', 'are', 'can', 'does', 'is', 'in',
        'on', 'of', 'to', 'me', 'my', 'do', 'medicine', 'medicines', 'drug', 'drugs', 'pill',
        'pills', 'tablet', 'tablets', 'stock', 'available', 'price', 'cost', 'buy', 'order',
        'choose', 'best', 'good', 'recommend', 'please', 'help', 'status', 'payment', 'paid',
        'medication', 'medications', 'support', 'contact', 'refund', 'policy', 'policies',
        'concern', 'concerns', 'prescription', 'prescriptions', 'side', 'effect', 'effects',
    ];

    $conditionRules = [
        [
            'name' => 'Pain Relief & Muscle Ache',
            'triggers' => ['pain', 'ache', 'arthritis', 'backache', 'back pain', 'nerve pain', 'sciatica', 'chronic pain', 'joint', 'muscle', 'spasm', 'migraine', 'headache', 'injury', 'surgery', 'toothache'],
            'keywords' => ['pain', 'tramadol', 'tapentadol', 'citra', 'codeine', 'hydrocodone', 'oxycodone', 'soma', 'carisoprodol', 'dihydrocodeine', 'co-codamol', 'naproxen', 'gabapentin', 'pregabalin'],
            'guidance' => 'For mild-to-severe pain management, always follow the lowest effective dosage and avoid mixing opioid analgesics with alcohol or sedatives.',
        ],
        [
            'name' => 'Anxiety, Panic & Stress Relief',
            'triggers' => ['anxiety', 'panic', 'stress', 'nervous', 'anxious', 'depression', 'mood', 'phobia', 'social anxiety', 'tension', 'worry', 'overthinking'],
            'keywords' => ['anxiety', 'anti depressant', 'antidepressant', 'xanax', 'alprazolam', 'rivotril', 'clonazepam', 'diazepam', 'valium', 'bensedin', 'lorazepam', 'ativan', 'etizolam', 'ssri', 'sertraline', 'fluoxetine', 'alprablue'],
            'guidance' => 'Anxiety and mood medications work best under consistent dosing schedules; never stop long-term therapy abruptly without medical guidance.',
        ],
        [
            'name' => 'Insomnia & Sleep Disorders',
            'triggers' => ['insomnia', 'sleep', 'sleeping', 'sleepless', 'cant sleep', "can't sleep", 'wake up', 'restless', 'jet lag', 'night'],
            'keywords' => ['sleep', 'sleeping', 'insomnia', 'zopiclone', 'zolpidem', 'ambien', 'zoltrate', 'belbien', 'nitrazepam', 'restoril', 'temazepam', 'melatonin'],
            'guidance' => 'Take sleep aids right before bedtime when you have a full 7-8 hours available for uninterrupted rest.',
        ],
        [
            'name' => 'Focus, Alertness & Cognitive Support',
            'triggers' => ['adhd', 'focus', 'concentration', 'fatigue', 'tiredness', 'narcolepsy', 'stay awake', 'alertness', 'study'],
            'keywords' => ['modafinil', 'armodafinil', 'adderall', 'ritalin', 'focus', 'alert'],
            'guidance' => 'Take alertness-promoting medicines early in the morning to prevent nighttime sleep disruption.',
        ],
        [
            'name' => 'Allergies, Infections & General Care',
            'triggers' => ['allergy', 'allergies', 'rash', 'cold', 'flu', 'fever', 'cough', 'infection', 'bacteria', 'antibiotic', 'inflammation', 'weight', 'diabetes', 'blood pressure'],
            'keywords' => ['antibiotic', 'amoxicillin', 'azithromycin', 'allergy', 'cetirizine', 'antihistamine', 'metformin', 'orlistat', 'inflammation'],
            'guidance' => 'Complete full courses for any prescribed antimicrobials and monitor for allergic sensitivity.',
        ],
    ];

    $policyCatalog = [
        ['label' => 'Refunds & Returns Policy', 'path' => '/refund-returns-policy', 'desc' => 'Reshipment or refund eligibility for damaged/undelivered orders'],
        ['label' => 'Delivery & Shipping Policy', 'path' => '/delivery-policy', 'desc' => 'Tracked discreet dispatch (2-4 working days across USA, UK & worldwide)'],
        ['label' => 'Order Processing', 'path' => '/order-processing', 'desc' => 'How orders are verified, packed, and dispatched'],
        ['label' => 'Safe & Secure Payment', 'path' => '/safe-payment', 'desc' => 'Encrypted checkout and bank transfer settlement info'],
        ['label' => 'Privacy Policy', 'path' => '/privacy-policy', 'desc' => 'Confidential customer and billing data handling'],
        ['label' => 'Terms & Conditions', 'path' => '/terms-conditions', 'desc' => 'Store terms of service and buyer guidelines'],
        ['label' => 'Anti-Spam Policy', 'path' => '/antispam-policy', 'desc' => 'Email communication standards'],
    ];

    $q = strtolower($rawMessage);
    $tokens = chat_tokenize($rawMessage);
    $meaningfulTokens = array_values(array_filter($tokens, fn($t) => !in_array($t, $stopWords, true)));

    $allProducts = fetch_products_populated();
    $offerStmt = get_db()->query('SELECT * FROM `offers` WHERE `isActive` = 1 ORDER BY `priority` DESC, `createdAt` DESC LIMIT 5');
    $activeOffers = array_map('row_to_offer', $offerStmt->fetchAll());
    $siteConfig = get_config_row() ?? [];

    $siteName = (string) ($siteConfig['siteName'] ?? 'PharmaUniversal');
    $assistantName = (string) ($siteConfig['aiChat']['assistantName'] ?? 'PharmaAssist AI');
    $supportEmail = (string) ($siteConfig['contact']['supportEmail'] ?? $siteConfig['contact']['email'] ?? 'support@pharmauniversal.com');
    $generalEmail = (string) ($siteConfig['contact']['email'] ?? $supportEmail);
    $supportPhone = (string) ($siteConfig['contact']['phone'] ?? '');
    $address = (string) ($siteConfig['contact']['address'] ?? '');

    $supportCard = [
        'email' => $generalEmail,
        'supportEmail' => $supportEmail,
        'phone' => $supportPhone,
        'address' => $address,
        'contactPath' => '/contact-us',
    ];

    preg_match('/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/', $rawMessage, $emailMatch);
    preg_match('/\b[a-fA-F0-9]{24}\b/', $rawMessage, $fullIdMatch);
    $shortId = '';
    if (preg_match('/#([a-fA-F0-9]{6})\b/', $rawMessage, $m1)) {
        $shortId = $m1[1];
    } elseif (preg_match('/\border\s*(?:id|no|number|#)?\s*[:#-]?\s*([a-fA-F0-9]{6})\b/i', $rawMessage, $m2)) {
        $shortId = $m2[1];
    }

    $effectiveOrderCode = (string) ($orderLookup['orderId'] ?? ($fullIdMatch[0] ?? $shortId));
    $effectiveEmail = (string) ($orderLookup['email'] ?? ($emailMatch[0] ?? ''));

    $asksOrderOrPayment =
        !empty($fullIdMatch) || $shortId !== '' ||
        preg_match('/\b(order status|track order|track my order|where is my order|payment status|did i pay|check order|check my order|order #|transaction status)\b/i', $q) === 1 ||
        (preg_match('/\b(order|track|tracking|payment)\b/i', $q) === 1 && preg_match('/\b(how to pay|payment method|payment option|safe payment|refund|return|policy|cancel|prescription|concern)\b/i', $q) === 0);

    $verifiedOrderSummary = null;
    if ($effectiveOrderCode !== '' && $effectiveEmail !== '') {
        $pre = lookup_verified_order($effectiveOrderCode, $effectiveEmail, $user);
        if (!empty($pre['order'])) {
            $verifiedOrderSummary = format_order_summary($pre['order']);
        }
    }

    if ($asksOrderOrPayment) {
        $lookup = lookup_verified_order($effectiveOrderCode, $effectiveEmail, $user);
        if (!empty($lookup['order'])) {
            $f = format_order_summary($lookup['order']);
            $plural = $f['itemCount'] === 1 ? '' : 's';
            $destLine = $f['destination'] !== '' ? "• **Destination:** {$f['destination']}\n" : '';
            return [
                'intent' => 'order_status',
                'reply' =>
                    "Here is the **live status** for Order **{$f['shortId']}**:\n" .
                    "• **Order Status:** {$f['status']}\n" .
                    "• **Payment Status:** {$f['paymentStatus']} ({$f['paymentMethod']})\n" .
                    "• **Total Amount:** " . $formatMoney($f['totalAmount']) . " ({$f['itemCount']} item{$plural})\n" .
                    $destLine .
                    "\nReal-time alerts are active—if an admin updates this order or confirms payment while this chat is open, I will notify you immediately.",
                'order' => $f,
                'quickReplies' => ['Refund & return policy', 'Contact customer support', 'What medicines are in stock?'],
            ];
        }

        if (!empty($lookup['notFound'])) {
            $codeUp = strtoupper(ltrim($effectiveOrderCode, '#'));
            return [
                'intent' => 'order_verification',
                'requiresOrderVerification' => true,
                'reply' => "I couldn't find an order matching **#{$codeUp}** with email **{$effectiveEmail}**. Please double-check your 6-character Order Number (e.g. `#A1B2C3`) and the billing email used at checkout.",
                'supportCard' => $supportCard,
                'quickReplies' => ['Contact customer support', 'Show active promo codes'],
            ];
        }

        return [
            'intent' => 'order_verification',
            'requiresOrderVerification' => true,
            'reply' => "I can check your **real-time Order & Payment Status** right now. Enter your **Order Number** (6-character code or full ID) and **Billing Email** below, or paste them in chat (e.g., `#A1B2C3 name@email.com`).",
            'quickReplies' => ['Check pain medications', 'Refund & returns policy'],
        ];
    }

    $inStockProducts = array_values(array_filter($allProducts, fn($p) => ($p['isAvailable'] ?? true) !== false));
    $matchedCondition = null;
    foreach ($conditionRules as $rule) {
        foreach ($rule['triggers'] as $trig) {
            if (str_contains($q, $trig)) {
                $matchedCondition = $rule;
                break 2;
            }
        }
    }

    $matchedProductCards = [];
    if ($matchedCondition !== null) {
        $scored = [];
        foreach ($inStockProducts as $p) {
            $score = chat_score_product($p, $rawMessage, $meaningfulTokens, $matchedCondition['keywords']);
            if ($score > 0) {
                $scored[] = ['product' => $p, 'score' => $score];
            }
        }
        usort($scored, fn($a, $b) => $b['score'] <=> $a['score']);
        $top = array_slice($scored, 0, 4);
        $matchedProductCards = !empty($top)
            ? array_map(fn($e) => format_product_summary($e['product']), $top)
            : array_map('format_product_summary', array_slice($inStockProducts, 0, 3));
    } elseif (!empty($meaningfulTokens)) {
        $scored = [];
        foreach ($allProducts as $p) {
            $score = chat_score_product($p, $rawMessage, $meaningfulTokens);
            if ($score >= 16) {
                $scored[] = ['product' => $p, 'score' => $score];
            }
        }
        usort($scored, fn($a, $b) => $b['score'] <=> $a['score']);
        if (!empty($scored)) {
            $topRaw = $scored[0]['product'];
            $topCard = format_product_summary($topRaw);
            if (!$topCard['inStock']) {
                $topCatId = (string) ($topRaw['category']['_id'] ?? $topRaw['category'] ?? '');
                $alts = array_values(array_filter($inStockProducts, function ($p) use ($topCatId) {
                    $c = (string) ($p['category']['_id'] ?? $p['category'] ?? '');
                    return $c !== '' && $c === $topCatId;
                }));
                $matchedProductCards = array_merge([$topCard], array_map('format_product_summary', array_slice($alts, 0, 3)));
            } else {
                $matchedProductCards = array_map(fn($e) => format_product_summary($e['product']), array_slice($scored, 0, 4));
            }
        }
    }

    $asksOffers = preg_match('/\b(offers?|promo|promos|coupons?|discounts?|deals?|code|save)\b/i', $q) === 1;
    $asksSupportContact = preg_match('/\b(support|contact|reach|call|phone|email|helpdesk|help desk|agent|human|complaints?|issues?|problems?|concerns?|damaged|missing|lost)\b/i', $q) === 1;
    $asksRefund = preg_match('/\b(refunds?|returns?|money back|reship|reshipment|replacement|chargeback|cancel)\b/i', $q) === 1;
    $asksPrescription = preg_match('/\b(prescriptions?|rx|doctors?|otc|no prescription|without prescription|eligibility|refills?)\b/i', $q) === 1;
    $asksPolicy = preg_match('/\b(policy|policies|privacy|terms|conditions|antispam|anti-spam|shipping|delivery|processing|how it works|safe payment|payment method)\b/i', $q) === 1;
    $asksMedicationConcern = preg_match('/\b(side effects?|interactions?|safe|safety|dosages?|dose|overdose|pregnant|pregnancy|alcohol|mix|concerns?|warnings?|allergic)\b/i', $q) === 1;

    $attachedOffers = $asksOffers ? array_map(fn($o) => [
        '_id' => (string) ($o['_id'] ?? ''),
        'title' => (string) ($o['title'] ?? ''),
        'discountText' => (string) ($o['discountText'] ?? ''),
        'code' => (string) ($o['code'] ?? ''),
        'link' => (string) ($o['link'] ?? '/shop'),
    ], $activeOffers) : [];

    $attachedPolicyLinks = [];
    if ($asksRefund) {
        $attachedPolicyLinks = array_values(array_filter($policyCatalog, fn($p) => in_array($p['path'], ['/refund-returns-policy', '/delivery-policy', '/contact-us'], true)));
    } elseif ($asksPolicy) {
        $attachedPolicyLinks = array_slice($policyCatalog, 0, 5);
    } elseif ($asksPrescription) {
        $attachedPolicyLinks = [
            ['label' => 'How It Works', 'path' => '/how-it-works', 'desc' => 'Step-by-step ordering guide without hassle'],
            ['label' => 'Frequently Asked Questions', 'path' => '/faq', 'desc' => 'Answers on safety, dosages & approval'],
        ];
    }

    $includeSupportCard = $asksSupportContact || $asksRefund || $asksMedicationConcern;

    $activeProviders = array_values(array_filter($aiProviders, fn($p) => is_array($p) && ($p['isActive'] ?? true) !== false && trim((string) ($p['apiKey'] ?? '')) !== ''));
    if (!empty($activeProviders)) {
        $inStockLines = [];
        foreach (array_slice($inStockProducts, 0, 60) as $p) {
            $packParts = [];
            foreach (($p['packages'] ?? []) as $pk) {
                $packParts[] = ($pk['label'] ?? '') . ': ' . $formatMoney((float) ($pk['price'] ?? 0));
            }
            $packs = !empty($packParts) ? implode(', ', $packParts) : 'N/A';
            $feat = implode('; ', array_slice(is_array($p['features'] ?? null) ? $p['features'] : [], 0, 3));
            $catLabel = $p['category']['name'] ?? 'Medicines';
            $inStockLines[] = "- {$p['fullName']} [Category: {$catLabel}] | IN STOCK | Packs: {$packs}" . ($feat !== '' ? " | Features: {$feat}" : '');
        }
        $outNames = array_slice(array_map(
            fn($p) => (string) ($p['fullName'] ?? $p['name'] ?? ''),
            array_filter($allProducts, fn($p) => ($p['isAvailable'] ?? true) === false)
        ), 0, 20);

        $offerLines = !empty($activeOffers)
            ? implode("\n", array_map(fn($o) => "- {$o['title']}: {$o['discountText']}" . (!empty($o['code']) ? " (Promo Code: {$o['code']})" : ''), $activeOffers))
            : 'None currently active.';

        $orderContext = $verifiedOrderSummary
            ? "Verified User Order {$verifiedOrderSummary['shortId']}: Status={$verifiedOrderSummary['status']}, Payment={$verifiedOrderSummary['paymentStatus']} ({$verifiedOrderSummary['paymentMethod']}), Total=" . $formatMoney($verifiedOrderSummary['totalAmount']) . '.'
            : 'No order has been verified in this session yet (if asked about an order, ask for Order # and billing email or refer to the verification form).';

        $systemPrompt = "You are {$assistantName}, the live AI Pharmacy, Customer Support & Order Concierge for {$siteName}.\n\n" .
            "STORE FACTS & POLICIES:\n" .
            "- Contact Support Email: {$supportEmail}\n" .
            "- Support Phone: " . ($supportPhone !== '' ? $supportPhone : 'Via email/contact form') . "\n" .
            "- Address: " . ($address !== '' ? $address : 'Online Global Pharmacy') . "\n" .
            "- Regions Served & Delivery: Express tracked discreet shipping (typically 2-4 working days) to USA, UK & London, Canada, Australia, and EU.\n" .
            "- Prescriptions: Many wellness/OTC & generic products on {$siteName} are available without uploading a prescription during checkout, while customers must always verify personal eligibility, medical history, and correct dosing with a licensed physician before taking any medication.\n" .
            "- Refunds & Returns: Orders damaged in transit, incorrect items, or verified non-delivery cases qualify for free reshipment or refund resolution via {$supportEmail} (/refund-returns-policy).\n" .
            "- Privacy & Payments: Strict discretion, encrypted checkout, Direct Bank Transfer & verified payment methods (/safe-payment, /privacy-policy).\n" .
            "- Active Currency for this visitor: {$currencyCode}\n\n" .
            "LIVE ACTIVE OFFERS:\n{$offerLines}\n\n" .
            "LIVE CATALOG INVENTORY (STRICT GROUND TRUTH):\n" . implode("\n", $inStockLines) .
            (!empty($outNames) ? "\nCURRENTLY OUT OF STOCK: " . implode(', ', $outNames) : '') .
            "\n\nACTIVE ORDER CONTEXT:\n{$orderContext}\n\n" .
            "STRICT RESPONSE RULES:\n" .
            "1. Only recommend medicines that are marked IN STOCK in the live catalog above. Never claim an out-of-stock or non-existent item is available.\n" .
            "2. When asked about medical concerns, side effects, interactions, or prescriptions: answer helpfully, cite relevant in-stock catalog items if appropriate, give clear safety precautions, and advise consulting a licensed doctor/pharmacist.\n" .
            "3. For refunds, returns, delivery, privacy, or customer support concerns: provide accurate store policy guidance and direct them to {$supportEmail} or the relevant policy page.\n" .
            "4. Keep responses concise (under 180 words unless detailed comparison requested), well-structured with bullet points, and written in clean markdown (**bold**, bullet points). Never invent prices, fake tracking numbers, or unverified order data.";

        $aiReply = generate_with_providers($activeProviders, $systemPrompt, $history, $rawMessage);
        if ($aiReply && !empty($aiReply['text'])) {
            $intent = $matchedCondition ? 'condition_recommendation'
                : ($asksRefund ? 'refund_returns'
                : ($asksPrescription ? 'prescriptions'
                : ($asksSupportContact ? 'support_contact'
                : ($asksPolicy ? 'policies' : 'ai_assistant'))));

            return [
                'intent' => $intent,
                'reply' => $aiReply['text'],
                'poweredBy' => [
                    'provider' => $aiReply['provider'],
                    'model' => $aiReply['model'],
                    'label' => $aiReply['label'],
                ],
                'products' => $matchedProductCards,
                'offers' => $attachedOffers,
                'supportCard' => $includeSupportCard ? $supportCard : null,
                'policyLinks' => $attachedPolicyLinks,
                'quickReplies' => [
                    'Check order & payment status',
                    'Which medicines are in stock?',
                    'Refund & return policy',
                    'Contact customer support',
                ],
            ];
        }
    }

    // Deterministic fallback (zero AI keys required)
    if ($asksOffers) {
        if (empty($activeOffers)) {
            return [
                'intent' => 'offers',
                'reply' => "We regularly update seasonal savings on **{$siteName}**. Browse our full catalog to compare multi-pack discounts (larger pill packs reduce cost per pill).",
                'offers' => [],
                'quickReplies' => ['Best selling medicines in stock', 'Check order status'],
            ];
        }
        $lines = array_map(fn($o) => "• **{$o['title']}** — **{$o['discountText']}**" . (!empty($o['code']) ? " (Code: `{$o['code']}`)" : ''), $activeOffers);
        return [
            'intent' => 'offers',
            'reply' => "Here are the **live active promotions** at **{$siteName}**:\n" . implode("\n", $lines),
            'offers' => $attachedOffers,
            'quickReplies' => ['Medicines for pain relief', 'Medicines for sleep', 'Check order status'],
        ];
    }

    if ($asksRefund) {
        return [
            'intent' => 'refund_returns',
            'reply' =>
                "**Refunds, Returns & Reshipment Policy ({$siteName}):**\n" .
                "• **Damaged, Incorrect or Missing Shipments:** We provide a **free reshipment or refund resolution** once verified by support.\n" .
                "• **Order Modifications / Cancellations:** Contact us before dispatch for fastest adjustment.\n" .
                "• **How to Request:** Email **{$supportEmail}** with your Order Number (e.g. `#A1B2C3`) and brief issue description.\n\n" .
                "You can review the full policy pages below or reach support directly.",
            'policyLinks' => $attachedPolicyLinks,
            'supportCard' => $supportCard,
            'quickReplies' => ['Check order & payment status', 'Delivery policy', 'Contact support'],
        ];
    }

    if ($asksPrescription) {
        return [
            'intent' => 'prescriptions',
            'reply' =>
                "**Prescriptions & Ordering Guidelines ({$siteName}):**\n" .
                "• **Streamlined Ordering:** Eligible products in our catalog can be ordered directly online without uploading a paper prescription during checkout.\n" .
                "• **Safety Responsibility:** Always verify correct strength, dosage, and potential interactions with your doctor or pharmacist—especially for pain, anxiety, or sleep medications.\n" .
                "• **Quality Assurance:** All treatments are sourced from verified pharmaceutical manufacturers with discreet packaging.",
            'policyLinks' => $attachedPolicyLinks,
            'products' => $matchedProductCards,
            'quickReplies' => ['Medication safety & interactions', 'Which medicines are in stock?', 'Delivery policy'],
        ];
    }

    if ($asksMedicationConcern) {
        return [
            'intent' => 'medication_concern',
            'reply' =>
                "**Medication Safety, Interactions & Concerns:**\n" .
                "• **Drug Interactions:** Never combine central nervous system medications (such as opioid pain relievers, benzodiazepines, or sleep aids) with alcohol or other sedatives.\n" .
                "• **Dosage & Side Effects:** Start with the lowest recommended strength, never exceed daily limits, and stop immediately if you experience severe allergic reactions, dizziness, or breathing difficulty.\n" .
                "• **Personal Guidance:** For specific side-effect or dosage concerns, contact our support desk (**{$supportEmail}**) or a licensed healthcare professional.",
            'products' => $matchedProductCards,
            'supportCard' => $supportCard,
            'quickReplies' => ['Prescriptions & ordering rules', 'Which medicines are in stock?', 'Contact customer support'],
        ];
    }

    if ($asksSupportContact) {
        return [
            'intent' => 'support_contact',
            'reply' =>
                "**Customer Support & Help Desk ({$siteName}):**\n" .
                "• **Support Email:** {$supportEmail}\n" .
                ($supportPhone !== '' ? "• **Phone:** {$supportPhone}\n" : '') .
                ($address !== '' ? "• **Office:** {$address}\n" : '') .
                "• You can also track an existing order/payment live right here or submit an inquiry via our Contact page.",
            'supportCard' => $supportCard,
            'quickReplies' => ['Check my order & payment status', 'Refund & returns policy', 'Delivery policy'],
        ];
    }

    if ($asksPolicy) {
        return [
            'intent' => 'policies',
            'reply' =>
                "**Store Policies & Shipping Information ({$siteName}):**\n" .
                "• **Express Delivery:** Tracked discreet delivery typically arrives within **2–4 working days** across the USA, UK/London, Canada, EU & Australia.\n" .
                "• **Payments & Privacy:** Encrypted checkout with strict confidentiality and anti-spam protection.\n" .
                "• Browse our full policy documents below:",
            'policyLinks' => $attachedPolicyLinks,
            'quickReplies' => ['Refund & returns policy', 'Check order & payment status', 'Contact support'],
        ];
    }

    if ($matchedCondition !== null) {
        $lines = array_map(fn($p) => "• **{$p['fullName']}** ({$p['category']}) — In Stock from **" . $formatMoney($p['minPrice']) . '**', $matchedProductCards);
        $qr = array_merge(array_map(fn($p) => 'Tell me about ' . $p['name'], array_slice($matchedProductCards, 0, 2)), ['Prescriptions & safety']);
        return [
            'intent' => 'condition_recommendation',
            'reply' =>
                "For **{$matchedCondition['name']}**, here are **currently in-stock** options from our catalog:\n\n" .
                implode("\n", $lines) .
                "\n\n⚕️ *Medical Note:* {$matchedCondition['guidance']} Always confirm exact suitability and dosage with a qualified doctor before use.",
            'products' => $matchedProductCards,
            'quickReplies' => $qr,
        ];
    }

    if (!empty($matchedProductCards)) {
        $top = $matchedProductCards[0];
        $isSingle = count($matchedProductCards) === 1 || preg_match('/\b(about|stock|available|price|pack|package|details|dose|mg|what is|how does)\b/i', $q) === 1;

        if ($isSingle) {
            if (!empty($top['packages'])) {
                $packLines = implode("\n", array_map(
                    fn($pk) => "  - **{$pk['label']}**: " . $formatMoney($pk['price']) . ($pk['mrp'] > $pk['price'] ? ' ~~' . $formatMoney($pk['mrp']) . '~~' : ''),
                    $top['packages']
                ));
            } else {
                $packLines = '  - Standard pack pricing shown on product page';
            }

            return [
                'intent' => 'medicine_detail',
                'reply' =>
                    "**{$top['fullName']}** (*{$top['category']}*)\n" .
                    "• **Live Stock Status:** " . ($top['inStock'] ? '✅ **In Stock & Ready to Dispatch**' : '❌ **Currently Out of Stock**') . "\n" .
                    (!empty($top['features']) ? '• **Key Highlights:** ' . implode(' • ', $top['features']) . "\n" : '') .
                    "• **Available Packages:**\n{$packLines}\n" .
                    ($top['summary'] !== '' ? "\n{$top['summary']}" : '') .
                    ((!$top['inStock'] && count($matchedProductCards) > 1) ? "\n\nSince this item is currently out of stock, I've included **in-stock alternatives** below." : ''),
                'products' => $matchedProductCards,
                'quickReplies' => ['Medication safety & interactions', 'Check order & payment status', 'Show active promo codes'],
            ];
        }

        $lines = array_map(
            fn($p) => "• **{$p['fullName']}** — " . ($p['inStock'] ? '✅ In Stock (' . $formatMoney($p['minPrice']) . '+)' : '❌ Out of Stock'),
            $matchedProductCards
        );
        return [
            'intent' => 'medicine_search',
            'reply' =>
                'Here are the live catalog matches for your query (**' . count($inStockProducts) . " medicines** currently in stock overall):\n" .
                implode("\n", $lines),
            'products' => $matchedProductCards,
            'quickReplies' => array_merge(array_map(fn($p) => 'Tell me about ' . $p['name'], array_slice($matchedProductCards, 0, 2)), ['Check order status']),
        ];
    }

    $sample = array_map('format_product_summary', array_slice($inStockProducts, 0, 4));
    $catNames = array_slice(array_values(array_unique(array_filter(array_map(fn($p) => $p['category']['name'] ?? '', $inStockProducts)))), 0, 6);
    $catText = !empty($catNames) ? (' across **' . implode(', ', $catNames) . '**') : '';

    return [
        'intent' => 'greeting_overview',
        'reply' =>
            "Hello! I'm **{$assistantName}**, your live pharmacy concierge for **{$siteName}**.\n\n" .
            'Currently we have **' . count($inStockProducts) . " medicines in stock**{$catText}. Ask me about:\n" .
            "• **Live Stock, Packs & Prices** — *\"Is Rivotril in stock?\"*\n" .
            "• **Condition Options & Safety** — *\"Medicine for insomnia / anxiety / pain\"*, *\"Prescriptions & interactions\"*\n" .
            "• **Live Order & Payment Status** — *\"Track my order\"*\n" .
            "• **Support, Refunds & Policies** — *\"Refund policy\"* or *\"Contact support\"*",
        'products' => $sample,
        'quickReplies' => [
            'Which medicines are in stock?',
            'Medicine for anxiety',
            'Check order & payment status',
            'Refund & returns policy',
            'Contact support',
        ],
    ];
}
