<?php
declare(strict_types=1);

function letters(string $word): array {
    return preg_split('//u', $word, -1, PREG_SPLIT_NO_EMPTY);
}

function marks(string $guess, string $answer): array {
    $guess = letters($guess);
    $answer = letters($answer);
    $remaining = [];
    $result = array_fill(0, 5, 'absent');
    foreach ($guess as $i => $letter) {
        if ($letter === $answer[$i]) {
            $result[$i] = 'exact';
        } else {
            $remaining[$answer[$i]] = ($remaining[$answer[$i]] ?? 0) + 1;
        }
    }
    foreach ($guess as $i => $letter) {
        if ($result[$i] !== 'exact' && ($remaining[$letter] ?? 0) > 0) {
            $result[$i] = 'present';
            $remaining[$letter]--;
        }
    }
    return $result;
}

function newGame(string $id, string $answer): array {
    return ['id' => $id, 'answer' => $answer, 'guesses' => [], 'result' => null];
}

function publicGame(array $game): array {
    if ($game['result'] === null) unset($game['answer']);
    return $game;
}
