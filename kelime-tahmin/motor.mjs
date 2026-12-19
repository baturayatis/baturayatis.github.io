export const alphabet = 'ABCÇDEFGĞHIİJKLMNOÖPRSŞTUÜVYZ';
export const maxGuesses = 6;
export const normalize = word => word.normalize('NFC').toLocaleUpperCase('tr-TR');
const dateFormat = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Europe/Istanbul', year: 'numeric', month: '2-digit', day: '2-digit'
});
const dayMs = 86_400_000;
const dayNumber = day => Date.parse(day + 'T00:00:00Z') / dayMs;
const epoch = dayNumber('2026-01-01');

export function dayKey(now = new Date()) {
    const parts = Object.fromEntries(dateFormat.formatToParts(now).map(part => [part.type, part.value]));
    return [parts.year, parts.month, parts.day].join('-');
}

export function dailyAnswer(day, answers) {
    const offset = dayNumber(day) - epoch;
    return answers[((offset % answers.length) + answers.length) % answers.length];
}

export function feedback(guess, answer) {
    const unused = new Map();
    const marks = Array.from(guess, (letter, i) => {
        if (letter === answer[i]) return 'exact';
        unused.set(answer[i], (unused.get(answer[i]) || 0) + 1);
        return 'absent';
    });
    return marks.map((mark, i) => {
        const letter = guess[i];
        if (mark === 'exact' || !unused.get(letter)) return mark;
        unused.set(letter, unused.get(letter) - 1);
        return 'present';
    });
}

export function submit(game, guess, dictionary) {
    if (game.result) return { error: 'Oyun tamamlandı.' };
    if (guess.length !== 5) return { error: 'Beş harf gir.' };
    if (game.guesses.includes(guess)) return { error: 'Bu kelimeyi zaten denedin.' };
    if (!dictionary.has(guess)) return { error: 'Bu kelime listede yok.' };
    const guesses = [...game.guesses, guess];
    const result = guess === game.answer ? 'win' : guesses.length === maxGuesses ? 'loss' : null;
    return { game: { ...game, guesses, result } };
}

export function streak(history, mode, today) {
    let value = 0, best = 0, previous;
    for (const [id, won] of Object.entries(history).sort(([a], [b]) =>
        mode === 'daily' ? a.localeCompare(b) : Number(a) - Number(b))) {
        if (mode === 'daily' && dayNumber(id) - dayNumber(previous) !== 1) value = 0;
        value = won ? value + 1 : 0;
        best = Math.max(best, value);
        previous = id;
    }
    if (mode === 'daily' && dayNumber(today) - dayNumber(previous) > 1) value = 0;
    return { value, best };
}

export function shareText(game, mode) {
    const symbols = { exact: '🟦', present: '🟧', absent: '⬜' };
    return ['Kelime Tahmin · ' + (mode === 'daily' ? game.id : 'Sınırsız'),
        (game.result === 'win' ? game.guesses.length : '×') + '/6',
        ...game.guesses.map(guess => feedback(guess, game.answer).map(mark => symbols[mark]).join('')),
        'https://baturayatis.github.io/kelime-tahmin/'].join('\n');
}
