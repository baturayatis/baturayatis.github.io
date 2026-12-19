<?php
declare(strict_types=1);

function takeSlot(string $private, int $now): void {
    $key = hash('sha256', $_SERVER['REMOTE_ADDR'] ?? '');
    $file = fopen("$private/rate/" . substr($key, 0, 3), 'c+');
    if (!$file || !flock($file, LOCK_EX)) throw new RuntimeException('rate lock');
    $slot = intdiv($now, 60);
    $bucket = json_decode(stream_get_contents($file), true);
    $counts = ($bucket['slot'] ?? null) === $slot ? $bucket['counts'] : [];
    if (($counts[$key] ?? 0) >= 240) {
        fclose($file);
        header('Retry-After: ' . (60 - $now % 60));
        reply(['error' => 'Çok fazla istek. Biraz sonra yeniden dene.'], 429);
    }
    $counts[$key] = ($counts[$key] ?? 0) + 1;
    rewind($file);
    ftruncate($file, 0);
    fwrite($file, json_encode(['slot' => $slot, 'counts' => $counts], JSON_THROW_ON_ERROR));
    fclose($file);
}

function boardDetails(array $board): array {
    $solution = $words = $public = [];
    foreach ($board['entries'] as $id => [$r, $c, $direction, $answer, $short, $clue, $image, $bent]) {
        $letters = preg_split('//u', $answer, -1, PREG_SPLIT_NO_EMPTY);
        $step = $direction === 'a' ? 1 : $board['width'];
        $first = $r * $board['width'] + $c + ($bent ? intdiv($board['width'], $step) : $step);
        foreach ($letters as $n => $letter) {
            $pos = $first + $n * $step;
            $solution[$pos] = $letter;
            $words[$id][] = $pos;
        }
        $public[] = [$r, $c, $direction, count($letters), $short, $clue, $image, $bent];
    }
    $board['entries'] = $public;
    return [$board, $solution, $words];
}

function newRun(): array {
    return ['letters' => [], 'revealed' => [], 'hints' => 0, 'start' => null, 'finish' => null, 'revision' => 0, 'checks' => []];
}

function stats(array $runs, string $today): array {
    $clean = $assisted = 0;
    $dates = [];
    foreach ($runs as $id => $run) {
        if (!$run['finish']) continue;
        if ($run['hints']) $assisted++;
        else {
            $clean++;
            if (preg_match('/^\d{4}-\d{2}-\d{2}$/D', (string)$id) && $run['finishDay'] === $id) $dates[$id] = true;
        }
    }
    $day = new DateTimeImmutable($today, new DateTimeZone('Europe/Istanbul'));
    if (!isset($dates[$today])) $day = $day->modify('-1 day');
    $streak = 0;
    while (isset($dates[$day->format('Y-m-d')])) {
        $streak++;
        $day = $day->modify('-1 day');
    }
    return ['clean' => $clean, 'assisted' => $assisted, 'streak' => $streak];
}

function cengel(string $private, string $origin, array $input): void {
    $action = $input['action'] ?? null;
    if (!in_array($action, ['state', 'save', 'check', 'letter', 'word', 'reset', 'archive'], true)) {
        reply(['error' => 'Geçersiz işlem.'], 400);
    }
    umask(0077);
    foreach (['rate', 'sessions'] as $name) {
        $folder = "$private/$name";
        if (!is_dir($folder) && !@mkdir($folder, 0700) && !is_dir($folder)) throw new RuntimeException('storage');
    }
    $now = time();
    takeSlot($private, $now);
    ini_set('session.use_strict_mode', '1');
    ini_set('session.use_only_cookies', '1');
    ini_set('session.gc_maxlifetime', '15552000');
    session_cache_limiter('');
    session_save_path("$private/sessions");
    session_name('atis_cengel_v1');
    $local = PHP_SAPI === 'cli-server' && preg_match('~^http://(?:127\.0\.0\.1|localhost):\d+$~D', $origin);
    session_set_cookie_params(['lifetime' => 15552000, 'path' => '/cengel-bulmaca/', 'secure' => !$local,
        'httponly' => true, 'samesite' => 'Strict']);
    if (!session_start()) throw new RuntimeException('session');

    $day = new DateTimeImmutable('now', new DateTimeZone('Europe/Istanbul'));
    $today = $day->format('Y-m-d');
    $all = json_decode(file_get_contents("$private/takvim.json"), true, 512, JSON_THROW_ON_ERROR);
    $daily = array_column(array_filter($all, static fn($board) => $board['date'] <= $today), null, 'date');
    $_SESSION['runs'] ??= [];
    $archive = array_keys($daily);
    sort($archive, SORT_STRING);
    $availability = ['today' => $today, 'archive' => $archive,
        'nextDay' => $day->modify('tomorrow')->setTime(0, 0)->getTimestamp()];
    $id = $input['id'] ?? $today;
    if ($action === 'archive' || ($action === 'state' && $id === $today && !isset($daily[$today]))) {
        $data = $availability + ['id' => $today, 'board' => null, 'stats' => stats($_SESSION['runs'], $today)];
        session_write_close();
        reply($data);
    }
    if (!is_string($id) || !preg_match('/^\d{4}-\d{2}-\d{2}$/D', $id)) {
        reply(['error' => 'Geçersiz tarih.'], 400);
    }
    if (!isset($daily[$id])) reply(['error' => 'Bu tarihte yayımlanmış bulmaca yok.'], 404);
    $selected = $daily[$id];
    $token = $id;
    [$board, $solution, $words] = boardDetails($selected);
    $_SESSION['runs'][$token] ??= newRun();
    $run = &$_SESSION['runs'][$token];
    $autoCheck = ($input['autoCheck'] ?? false) === true;
    $respond = static function (?string $error = null, int $code = 200, array $wrong = [], array $correct = []) use (
        &$run, $availability, $today, $token, $id, $board, $action, $autoCheck, $solution
    ): void {
        if ($autoCheck && $error === null) {
            $correct = $wrong = [];
            foreach ($run['letters'] as $pos => $letter) {
                if (!isset($solution[$pos])) continue;
                if ($letter === $solution[$pos]) $correct[] = $pos;
                else $wrong[] = $pos;
            }
        }
        $view = $run;
        $view['letters'] = (object)$run['letters'];
        $view['seconds'] = $run['start'] ? max(0, ($run['finish'] ?? time()) - $run['start']) : 0;
        unset($view['start'], $view['finishDay'], $view['checks']);
        $view['finish'] = (bool)$view['finish'];
        $stats = stats($_SESSION['runs'], $today);
        session_write_close();
        $data = $availability + ['id' => $id, 'token' => $token, 'run' => $view,
            'stats' => $stats, 'wrong' => $wrong, 'correct' => $correct, 'error' => $error];
        if ($action === 'state') $data['board'] = $board;
        reply($data, $code);
    };
    if ($action === 'state') $respond();
    if (($input['token'] ?? null) !== $token || ($input['revision'] ?? null) !== $run['revision']) {
        $respond('Oyun başka bir sekmede değişti.', 409);
    }
    if ($run['finish']) $respond();
    if ($action === 'reset') {
        $run = ['hints' => $run['hints'], 'start' => $run['start'], 'revision' => $run['revision'] + 1, 'checks' => $run['checks'] ?? []] + newRun();
        $respond();
    }
    $submitted = $input['letters'] ?? null;
    if (!is_array($submitted) || count($submitted) > count($solution)) $respond('Harfler geçersiz.', 422);
    foreach ($submitted as $pos => $letter) {
        if (!is_int($pos) || !isset($solution[$pos]) || !is_string($letter) ||
            !preg_match('/\A[ABCÇDEFGĞHIİJKLMNOÖPRSŞTUÜVYZ]\z/u', $letter)) $respond('Harfler geçersiz.', 422);
    }
    $entry = $input['entry'] ?? null;
    $wholeBoard = $action === 'check' && ($input['scope'] ?? null) === 'board';
    if ($action !== 'save' && !$wholeBoard && (!is_int($entry) || !isset($words[$entry]))) $respond('Soru geçersiz.', 422);
    if ($action === 'letter' && !in_array($input['pos'] ?? null, $words[$entry], true)) $respond('Hücre geçersiz.', 422);
    foreach ($run['revealed'] as $pos) $submitted[$pos] = $solution[$pos];
    if ($submitted) $run['start'] ??= $now;
    $wrong = $correct = [];
    if ($action === 'check') {
        $checkKey = $wholeBoard ? 'board' : $entry;
        if (($run['checks'][$checkKey] ?? 0) >= 8) {
            $respond($wholeBoard ? 'Tahta için kontrol sınırına ulaştın.' : 'Bu soru için kontrol sınırına ulaştın.', 422);
        }
        $run['checks'][$checkKey] = ($run['checks'][$checkKey] ?? 0) + 1;
        $positions = $wholeBoard ? array_keys($submitted) : $words[$entry];
        foreach ($positions as $pos) {
            if (!isset($submitted[$pos])) continue;
            if ($submitted[$pos] === $solution[$pos]) $correct[] = $pos;
            else $wrong[] = $pos;
        }
    }
    if ($action === 'letter' || $action === 'word') {
        $positions = $action === 'letter' ? [$input['pos']] : $words[$entry];
        foreach ($positions as $pos) {
            if (($submitted[$pos] ?? null) === $solution[$pos]) continue;
            $submitted[$pos] = $solution[$pos];
            $run['revealed'][] = $pos;
            $run['hints']++;
            $run['start'] ??= $now;
        }
    }
    $run['letters'] = $submitted;
    $run['revision']++;
    if (count($submitted) === count($solution) && !$wrong && $submitted == $solution) {
        $run['finish'] = $now;
        $run['finishDay'] = $today;
    }
    $respond(null, 200, $wrong, $correct);
}
