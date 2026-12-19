<?php
declare(strict_types=1);
ini_set('display_errors', '0');
header_remove('X-Powered-By');
header('Content-Type: application/json; charset=UTF-8');
header('Cache-Control: private, no-store, max-age=0');
header('X-Content-Type-Options: nosniff');

function reply(array $data, int $status = 200): void {
    http_response_code($status);
    echo json_encode($data, JSON_UNESCAPED_UNICODE | JSON_THROW_ON_ERROR);
    exit;
}

try {
    if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
        header('Allow: POST');
        reply(['error' => 'POST gerekli.'], 405);
    }
    $origin = getenv('ATIS_CENGEL_ORIGIN') ?: 'https://oyun.atisajans.com';
    if (($_SERVER['HTTP_ORIGIN'] ?? '') !== $origin ||
        strtolower(trim(explode(';', $_SERVER['CONTENT_TYPE'] ?? '')[0])) !== 'application/json') {
        reply(['error' => 'İstek kabul edilmedi.'], 403);
    }
    $raw = file_get_contents('php://input', false, null, 0, 8193);
    $input = is_string($raw) && strlen($raw) <= 8192 ? json_decode($raw, true) : null;
    if (!is_array($input)) reply(['error' => 'Geçersiz istek.'], 400);
    $defaultPrivate = dirname(__DIR__, 2) . '/oyun-yedekleri/.atis-oyun-cengel/private/cengel';
    $private = realpath(getenv('ATIS_CENGEL_PRIVATE') ?: $defaultPrivate);
    $web = realpath($_SERVER['DOCUMENT_ROOT']);
    if (!$private || !$web || $private === $web || strpos($private, $web . DIRECTORY_SEPARATOR) === 0) {
        throw new RuntimeException('private directory');
    }
    require $private . '/engine.php';
    cengel($private, $origin, $input);
} catch (Throwable $error) {
    error_log('Çengel: ' . $error->getMessage());
    reply(['error' => 'Oyun şu anda açılamıyor.'], 503);
}
