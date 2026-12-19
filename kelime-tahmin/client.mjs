export const alphabet = 'ABCÇDEFGĞHIİJKLMNOÖPRSŞTUÜVYZ';
export const maxGuesses = 6;
export const normalize = word => word.normalize('NFC').toLocaleUpperCase('tr-TR');
const dateFormat = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Europe/Istanbul', year: 'numeric', month: '2-digit', day: '2-digit'
});
const dayMs = 86_400_000;
const dayNumber = day => Date.parse(day + 'T00:00:00Z') / dayMs;

export function dayKey(now = new Date()) {
    const parts = Object.fromEntries(dateFormat.formatToParts(now).map(part => [part.type, part.value]));
    return [parts.year, parts.month, parts.day].join('-');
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

export function streak(history, mode, today) {
    let value = 0, best = 0, previous;
    for (const [id, won] of Object.entries(history).sort(([a], [b]) =>
        mode === 'daily' ? a.localeCompare(b) : Number(a.startsWith('server-')) - Number(b.startsWith('server-')) || (Number(a) - Number(b) || 0))) {
        if (mode === 'daily' && dayNumber(id) - dayNumber(previous) !== 1) value = 0;
        value = won ? value + 1 : 0;
        best = Math.max(best, value);
        previous = id;
    }
    if (mode === 'daily' && dayNumber(today) - dayNumber(previous) > 1) value = 0;
    return { value, best };
}

