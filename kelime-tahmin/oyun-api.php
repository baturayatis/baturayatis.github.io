<?php
declare(strict_types=1);
ini_set('display_errors', '0');
header('Content-Type: application/json; charset=UTF-8');
header('Cache-Control: private, no-store, max-age=0');
header('X-Content-Type-Options: nosniff');

function reply(array $data, int $status = 200): void {
    http_response_code($status);
    echo json_encode($data, JSON_UNESCAPED_UNICODE | JSON_INVALID_UTF8_SUBSTITUTE);
    exit;
}

try {
    if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
        header('Allow: POST');
        reply(['error' => 'POST gerekli.'], 405);
    }
    $origin = getenv('ATIS_GAME_ORIGIN') ?: 'https://oyun.atisajans.com';
    if (($_SERVER['HTTP_ORIGIN'] ?? '') !== $origin ||
        strtolower(trim(explode(';', $_SERVER['CONTENT_TYPE'] ?? '')[0])) !== 'application/json') {
        reply(['error' => 'İstek kabul edilmedi.'], 403);
    }
    $raw = file_get_contents('php://input', false, null, 0, 2049);
    $input = strlen($raw) <= 2048 ? json_decode($raw, true) : null;
    $mode = $input['mode'] ?? '';
    $action = $input['action'] ?? '';
    if (!in_array($mode, ['daily', 'endless'], true) || !in_array($action, ['state', 'guess', 'next'], true)) {
        reply(['error' => 'Geçersiz istek.'], 400);
    }
    $private = getenv('ATIS_GAME_PRIVATE') ?: dirname(__DIR__, 2) . '/oyun-yedekleri/.atis-oyun-kelime';
    require $private . '/engine.php';
    foreach (['sessions', 'rate'] as $dir) {
        $path = "$private/$dir";
        if (!is_dir($path) && !@mkdir($path, 0700) && !is_dir($path)) throw new RuntimeException('storage');
    }

    $now = time();
    $bucket = "$private/rate/" . hash('sha256', $_SERVER['REMOTE_ADDR'] ?? '');
    $file = fopen($bucket, 'c+');
    if (!$file || !flock($file, LOCK_EX)) throw new RuntimeException('rate');
    $recent = json_decode(stream_get_contents($file), true) ?: [];
    $recent = array_values(array_filter($recent, static fn ($t) => $now - $t < 60));
    if (count($recent) >= 90) {
        fclose($file);
        header('Retry-After: 60');
        reply(['error' => 'Çok fazla istek. Bir dakika sonra tekrar dene.'], 429);
    }
    $recent[] = $now;
    rewind($file);
    ftruncate($file, 0);
    fwrite($file, json_encode($recent));
    fclose($file);
    if (random_int(1, 200) === 1) {
        foreach (glob("$private/rate/*") as $old) {
            if (filemtime($old) < $now - 86400) @unlink($old);
        }
    }

    ini_set('session.use_strict_mode', '1');
    ini_set('session.use_only_cookies', '1');
    ini_set('session.gc_maxlifetime', '2592000');
    ini_set('session.gc_probability', '1');
    ini_set('session.gc_divisor', '200');
    session_save_path("$private/sessions");
    session_name('atis_kelime_v2');
    session_set_cookie_params(['lifetime' => 2592000, 'path' => '/kelime-tahmin/', 'secure' => true,
        'httponly' => true, 'samesite' => 'Strict']);
    session_cache_limiter('');
    if (!session_start()) throw new RuntimeException('session');
    $recent = array_values(array_filter($_SESSION['requests'] ?? [], static fn ($t) => $now - $t < 60));
    if (count($recent) >= 40) {
        header('Retry-After: 60');
        reply(['error' => 'Çok fazla istek. Bir dakika sonra tekrar dene.'], 429);
    }
    $_SESSION['requests'] = [...$recent, $now];

    $date = new DateTimeImmutable('now', new DateTimeZone('Europe/Istanbul'));
    $today = $date->format('Y-m-d');
    $calendar = json_decode(file_get_contents("$private/calendar.json"), true, 512, JSON_THROW_ON_ERROR);
    $dailyAnswer = $calendar[$today] ?? null;
    $endless = function (?string $previous) use ($private, $dailyAnswer): array {
        $words = file("$private/endless.txt", FILE_IGNORE_NEW_LINES | FILE_SKIP_EMPTY_LINES);
        $pool = array_values(array_diff($words, [$previous, $dailyAnswer]));
        $available = array_values(array_diff($pool, $_SESSION['endless_seen'] ?? []));
        if (!$available) {
            $_SESSION['endless_seen'] = [];
            $available = $pool;
        }
        $answer = $available[random_int(0, count($available) - 1)];
        $_SESSION['endless_seen'][] = $answer;
        return newGame(bin2hex(random_bytes(12)), $answer);
    };

    if ($mode === 'daily' && ($_SESSION['daily']['id'] ?? '') !== $today) {
        if (!$dailyAnswer) reply(['error' => 'Bugünün bulmacası henüz hazır değil.'], 503);
        $_SESSION['daily'] = newGame($today, $dailyAnswer);
    }
    if ($mode === 'endless' && !isset($_SESSION['endless'])) $_SESSION['endless'] = $endless(null);
    $game = &$_SESSION[$mode];
    $respond = static function (?string $error = null, int $status = 200) use (&$game, $today, $date): void {
        $gameView = publicGame($game);
        session_write_close();
        reply(['today' => $today, 'nextDay' => $date->modify('tomorrow')->setTime(0, 0)->getTimestamp() * 1000,
            'game' => $gameView, 'error' => $error], $status);
    };
    if ($action === 'state') $respond();
    if (($input['game'] ?? null) !== $game['id'] || ($input['count'] ?? null) !== count($game['guesses'])) {
        $respond('Oyun güncellendi. Yeniden dene.', 409);
    }
    if ($action === 'next') {
        if ($mode !== 'endless' || $game['result'] === null) $respond('Önce mevcut oyunu bitir.', 409);
        $game = $endless($game['answer']);
        $respond();
    }
    if ($game['result'] !== null) $respond('Oyun tamamlandı.', 409);
    $word = $input['word'] ?? null;
    if (!is_string($word) || !preg_match('/\A[abcçdefgğhıijklmnoöprsştuüvyz]{5}\z/uD', $word)) {
        $respond('Beş Türkçe harf gir.', 422);
    }
    if (in_array($word, array_column($game['guesses'], 'word'), true)) $respond('Bu kelimeyi zaten denedin.', 422);
    $dictionary = array_flip(file("$private/tahminler.txt", FILE_IGNORE_NEW_LINES | FILE_SKIP_EMPTY_LINES));
    if (!isset($dictionary[$word])) $respond('Bu kelime listede yok.', 422);
    $game['guesses'][] = ['word' => $word, 'marks' => marks($word, $game['answer'])];
    $game['result'] = $word === $game['answer'] ? 'win' : (count($game['guesses']) === 6 ? 'loss' : null);
    $respond();
} catch (Throwable $exception) {
    error_log('Kelime Tahmin: ' . $exception->getMessage());
    reply(['error' => 'Oyun şu anda açılamıyor. Biraz sonra tekrar dene.'], 503);
}
