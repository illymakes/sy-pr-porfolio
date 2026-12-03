<?php
// Read-only, same-origin endpoint. Files are written by Pages CMS, never by this endpoint.
declare(strict_types=1);
header('Content-Type: application/json; charset=utf-8');
header('X-Content-Type-Options: nosniff');
header('Cache-Control: no-store');
if ($_SERVER['REQUEST_METHOD'] !== 'GET' && $_SERVER['REQUEST_METHOD'] !== 'HEAD') {
    http_response_code(405);
    header('Allow: GET, HEAD');
    echo '{"error":"Method not allowed"}';
    exit;
}

function readEntry(string $file): array {
    $contents = file_get_contents($file);
    if ($contents === false) {
        throw new RuntimeException('Could not read content');
    }
    $entry = json_decode($contents, true, 512, JSON_THROW_ON_ERROR);
    if (!is_array($entry)) {
        throw new RuntimeException('Invalid content entry');
    }
    return $entry;
}

// Explicit references determine the display order; unlisted entries remain visible.
function readCollection(string $root, string $name, array $orderedIds = []): array {
    $files = glob($root . '/' . $name . '/*.json');
    if ($files === false) {
        throw new RuntimeException('Collection unavailable');
    }
    $items = [];
    foreach ($files as $file) {
        $item = readEntry($file);
        // Derive the reference key from the actual filename, not editable content.
        $item['id'] = 'content/' . $name . '/' . basename($file);
        $items[] = $item;
    }
    $positions = [];
    foreach ($orderedIds as $id) {
        if (!is_string($id)) continue;
        $id = ltrim($id, '/');
        if (!isset($positions[$id])) $positions[$id] = count($positions);
    }
    usort($items, static function (array $a, array $b) use ($positions): int {
        $aPosition = $positions[$a['id']] ?? PHP_INT_MAX;
        $bPosition = $positions[$b['id']] ?? PHP_INT_MAX;
        if ($aPosition !== $bPosition) return $aPosition <=> $bPosition;
        // Unlisted items append automatically, sorted by display name and stable ID.
        return strcasecmp((string) ($a['title'] ?? $a['name'] ?? ''), (string) ($b['title'] ?? $b['name'] ?? ''))
            ?: strcmp($a['id'], $b['id']);
    });
    return $items;
}

try {
    $root = dirname(__DIR__) . '/content';
    $order = readEntry($root . '/portfolio-order.json');
    $projectOrder = is_array($order['projects'] ?? null) ? $order['projects'] : [];
    $categoryOrder = is_array($order['categories'] ?? null) ? $order['categories'] : [];
    $projects = array_values(array_filter(readCollection($root, 'projects', $projectOrder), static function (array $p): bool {
        return ($p['published'] ?? false) === true;
    }));
    $data = [
        'page' => readEntry($root . '/portfolio.json'),
        'categories' => readCollection($root, 'categories', $categoryOrder),
        'companies' => readCollection($root, 'companies'),
        'projects' => $projects,
    ];
    echo json_encode($data, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE | JSON_THROW_ON_ERROR);
} catch (Throwable $e) {
    error_log('Portfolio content: ' . $e->getMessage());
    http_response_code(500);
    echo '{"error":"Portfolio content is temporarily unavailable"}';
}
