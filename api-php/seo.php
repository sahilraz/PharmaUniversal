<?php
declare(strict_types=1);

function serve_robots_txt(): never
{
    try {
        $config = get_config_row() ?? [];
        $baseUrl = resolve_base_url($config);

        header('Cache-Control: public, max-age=3600');
        header('Content-Type: text/plain; charset=utf-8');
        echo "User-agent: *\nAllow: /\nDisallow: /admin\nDisallow: /api/\n\nSitemap: {$baseUrl}/sitemap.xml\n";
    } catch (Throwable) {
        header('Content-Type: text/plain; charset=utf-8');
        echo "User-agent: *\nAllow: /\nDisallow: /api/\n";
    }
    exit;
}

function serve_sitemap_xml(): never
{
    try {
        $pdo = get_db();
        $config = get_config_row() ?? [];
        $baseUrl = resolve_base_url($config);

        $products = $pdo->query('SELECT `slug`, `updatedAt`, `isAvailable` FROM `products`')->fetchAll();
        $categories = $pdo->query('SELECT `slug` FROM `categories`')->fetchAll();
        $blogs = $pdo->query('SELECT `slug`, `updatedAt`, `publishedAt` FROM `blogs` WHERE `isPublished` = 1')->fetchAll();

        $rawRegions = !empty($config['seo']['targetRegions']) && is_array($config['seo']['targetRegions'])
            ? $config['seo']['targetRegions']
            : [['hreflang' => 'en-US'], ['hreflang' => 'es-US']];
        $regions = [];
        $seenHreflangs = [];
        foreach ($rawRegions as $r) {
            $h = trim((string) ($r['hreflang'] ?? ''));
            $low = strtolower($h);
            if ($h !== '' && !isset($seenHreflangs[$low])) {
                $seenHreflangs[$low] = true;
                $regions[] = ['hreflang' => $h];
            }
        }
        if (!isset($seenHreflangs['en-us'])) {
            array_unshift($regions, ['hreflang' => 'en-US']);
        }

        $nowIso = gmdate('Y-m-d\TH:i:s.000\Z');
        $staticPaths = [
            '/', '/shop', '/about', '/faq', '/how-it-works', '/contact-us',
            '/why-shop-with-us', '/safe-payment', '/delivery-policy',
            '/privacy-policy', '/terms-conditions', '/refund-returns-policy',
            '/order-processing', '/blog', '/refer-a-friend',
        ];

        $entries = [];
        foreach ($staticPaths as $p) {
            $entries[] = [
                'loc' => $baseUrl . $p,
                'priority' => $p === '/' ? '1.0' : '0.8',
                'lastmod' => $nowIso,
            ];
        }
        foreach ($categories as $c) {
            if (!empty($c['slug'])) {
                $entries[] = [
                    'loc' => $baseUrl . '/product-category/' . rawurlencode((string) $c['slug']),
                    'priority' => '0.85',
                    'lastmod' => $nowIso,
                ];
            }
        }
        foreach ($products as $p) {
            if (empty((int) ($p['isAvailable'] ?? 1)) || empty($p['slug'])) {
                continue;
            }
            $entries[] = [
                'loc' => $baseUrl . '/shop/' . rawurlencode((string) $p['slug']),
                'priority' => '0.9',
                'lastmod' => format_iso_date($p['updatedAt'] ?? null) ?? $nowIso,
            ];
        }
        foreach ($blogs as $b) {
            if (!empty($b['slug'])) {
                $entries[] = [
                    'loc' => $baseUrl . '/blog?post=' . rawurlencode((string) $b['slug']),
                    'priority' => '0.75',
                    'lastmod' => format_iso_date($b['updatedAt'] ?? $b['publishedAt'] ?? null) ?? $nowIso,
                ];
            }
        }

        header('Cache-Control: public, max-age=3600');
        header('Content-Type: application/xml; charset=utf-8');
        echo '<?xml version="1.0" encoding="UTF-8"?>' . "\n";
        echo '<?xml-stylesheet type="text/xsl" href="/sitemap.xsl"?>' . "\n";
        echo '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">' . "\n";

        foreach ($entries as $entry) {
            $loc = esc_html($entry['loc']);
            $lastmod = esc_html($entry['lastmod']);
            echo "  <url>\n";
            echo "    <loc>{$loc}</loc>\n";
            echo "    <lastmod>{$lastmod}</lastmod>\n";
            echo "    <changefreq>weekly</changefreq>\n";
            echo "    <priority>{$entry['priority']}</priority>\n";
            foreach ($regions as $r) {
                $hreflang = esc_html($r['hreflang'] ?? '');
                if ($hreflang !== '') {
                    echo "    <xhtml:link rel=\"alternate\" hreflang=\"{$hreflang}\" href=\"{$loc}\" />\n";
                }
            }
            echo "    <xhtml:link rel=\"alternate\" hreflang=\"x-default\" href=\"{$loc}\" />\n";
            echo "  </url>\n";
        }

        echo "</urlset>\n";
    } catch (Throwable $e) {
        error_log('Sitemap error: ' . $e->getMessage());
        http_response_code(500);
        header('Content-Type: text/plain; charset=utf-8');
        echo 'Failed to generate sitemap';
    }
    exit;
}
