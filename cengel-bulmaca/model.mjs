export const directions = { a: { row: 0, col: 1, label: 'Sağa', arrow: '→' }, d: { row: 1, col: 0, label: 'Aşağı', arrow: '↓' } };
const alphabet = /^[ABCÇDEFGĞHIİJKLMNOÖPRSŞTUÜVYZ]$/u;
const dateFormat = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Istanbul', year: 'numeric', month: '2-digit', day: '2-digit' });
export const dayKey = (now = new Date()) => dateFormat.format(now);

export function normalLetter(value) {
    const folded = value.normalize('NFC').toLocaleUpperCase('tr-TR')
        .replaceAll('Â', 'A').replaceAll('Î', 'İ').replaceAll('Û', 'U');
    return alphabet.test(folded) ? folded : '';
}

export function gridFor(puzzle) {
    const { width, height, picture } = puzzle;
    const inside = (r, c) => r >= 0 && r < height && c >= 0 && c < width;
    const cells = Array.from({ length: width * height }, () => ({ clues: [], words: [], starts: [] }));
    const photo = picture ? { row: picture[0], col: picture[1], height: picture[2], width: picture[3] } : null;
    if (photo) {
        if (photo.height < 1 || photo.width < 1 || !inside(photo.row, photo.col) ||
            !inside(photo.row + photo.height - 1, photo.col + photo.width - 1)) throw new Error('Geçersiz görsel alanı');
        for (let r = photo.row; r < photo.row + photo.height; r++) {
            for (let c = photo.col; c < photo.col + photo.width; c++) cells[r * width + c].photo = true;
        }
    }
    const entries = puzzle.entries.map(([row, col, direction, answer, short, clue, image, bent = false], id) => {
        const step = directions[direction];
        if (!step || !inside(row, col)) throw new Error('Geçersiz soru');
        const clueId = row * width + col;
        const origin = cells[clueId];
        if (origin.solution || (photo && Boolean(origin.photo) !== Boolean(image)) ||
            origin.clues.some(other => puzzle.entries[other][2] === direction)) throw new Error('Geçersiz soru hücresi');
        origin.clues.push(id);
        const positions = Array.from(answer, (letter, i) => {
            const r = row + (bent ? step.col : step.row) + i * step.row;
            const c = col + (bent ? step.row : step.col) + i * step.col;
            if (!inside(r, c) || normalLetter(letter) !== letter) throw new Error('Geçersiz cevap hücresi');
            const pos = r * width + c;
            const cell = cells[pos];
            if (cell.photo || cell.clues.length || (cell.solution && cell.solution !== letter) ||
                cell.words.some(other => puzzle.entries[other][2] === direction)) throw new Error('Geçersiz kesişim');
            cell.solution = letter;
            cell.words.push(id);
            return pos;
        });
        cells[positions[0]].starts.push(id);
        return { id, row, col, clueId, direction, short, clue, image, bent, positions };
    });
    if (photo && entries.filter(entry => entry.image).length !== 1) throw new Error('Görselin sorusu eksik');
    const order = entries.slice().sort((a, b) => a.clueId - b.clueId || a.direction.localeCompare(b.direction));
    return { cells, entries, order, photo, positions: cells.flatMap((cell, pos) => cell.solution ? [pos] : []) };
}
