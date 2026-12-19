const digits = 0x1ff;
const indices = Array.from({ length: 81 }, (_, i) => i);
const row = i => Math.floor(i / 9);
const col = i => i % 9;
export const box = i => Math.floor(row(i) / 3) * 3 + Math.floor(col(i) / 3);
const rows = Array.from({length:9}, (_, n) => indices.filter(i => row(i) === n));
const cols = Array.from({length:9}, (_, n) => indices.filter(i => col(i) === n));
const boxes = Array.from({length:9}, (_, n) => indices.filter(i => box(i) === n));
const units = [...rows, ...cols, ...boxes];
export const peers = indices.map(i => indices.filter(j => i !== j && (row(i) === row(j) || col(i) === col(j) || box(i) === box(j))));
const bits = Array.from({length:9}, (_, i) => 1 << i);
const number = bit => Math.log2(bit) + 1;
const mask = n => 1 << (n - 1);
const single = m => m && !(m & (m - 1));
const available = (grid, i) => peers[i].reduce((m, peer) => grid[peer] ? m & ~mask(grid[peer]) : m, digits);

export function solve(source, limit = 2) {
    const grid = [...source];
    if (grid.length !== 81 || grid.some((n, i) => !Number.isInteger(n) || n < 0 || n > 9 || n && peers[i].some(j => grid[j] === n))) {
        return { count: 0, solution: null };
    }
    let count = 0, solution = null;
    function search() {
        let position = -1, choices = [], best = 10;
        for (const i of indices) {
            if (grid[i]) continue;
            const possible = bits.filter(bit => available(grid, i) & bit);
            if (!possible.length) return;
            if (possible.length < best) {
                position = i;
                choices = possible;
                best = possible.length;
                if (best === 1) break;
            }
        }
        if (position === -1) {
            count++;
            solution ??= [...grid];
            return;
        }
        for (const bit of choices) {
            grid[position] = number(bit);
            search();
            if (count >= limit) break;
        }
        grid[position] = 0;
    }
    search();
    return { count, solution };
}

export function difficulty(source) {
    const grid = [...source];
    const notes = grid.map((n, i) => n ? 0 : available(grid, i));
    let tier = 0;
    function place(i, bit) {
        grid[i] = number(bit);
        notes[i] = 0;
        for (const j of peers[i]) notes[j] &= ~bit;
    }
    function eliminate(cells, bit) {
        let changed = false;
        for (const i of cells) {
            if (notes[i] & bit) changed = true;
            notes[i] &= ~bit;
        }
        return changed;
    }
    while (grid.includes(0)) {
        const naked = notes.findIndex(single);
        if (naked >= 0) { place(naked, notes[naked]); continue; }
        let changed = false;
        for (const unit of units) {
            for (const bit of bits) {
                const candidates = unit.filter(i => notes[i] & bit);
                if (candidates.length === 1) { place(candidates[0], bit); changed = true; break; }
            }
            if (changed) break;
        }
        if (changed) { tier = Math.max(tier, 1); continue; }

        // Locked candidates in both directions between a box and a line.
        for (const unit of units) {
            for (const bit of bits) {
                const candidates = unit.filter(i => notes[i] & bit);
                if (candidates.length < 2) continue;
                for (const crossing of [rows[row(candidates[0])], cols[col(candidates[0])], boxes[box(candidates[0])]]) {
                    if (crossing !== unit && candidates.every(i => crossing.includes(i))) {
                        if (eliminate(crossing.filter(i => !unit.includes(i)), bit)) changed = true;
                    }
                }
            }
        }
        if (changed) { tier = 2; continue; }
        for (const unit of units) {
            for (const i of unit) {
                const pair = notes[i];
                if (bits.filter(bit => pair & bit).length !== 2) continue;
                const matching = unit.filter(j => notes[j] === pair);
                if (matching.length === 2 && eliminate(unit.filter(j => !matching.includes(j)), pair)) changed = true;
            }
        }
        if (changed) { tier = 2; continue; }
        return 3;
    }
    return tier;
}

export function randomSource(seed) {
    let n = seed >>> 0;
    return () => {
        n = (n + 0x6d2b79f5) >>> 0;
        let value = Math.imul(n ^ (n >>> 15), n | 1);
        value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
        return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
    };
}

export function shuffle(values, random) {
    values = [...values];
    for (let i = values.length - 1; i > 0; i--) {
        const j = Math.floor(random() * (i + 1));
        [values[i], values[j]] = [values[j], values[i]];
    }
    return values;
}

export function transform(puzzle, random) {
    const symbols = [0, ...shuffle([1,2,3,4,5,6,7,8,9], random)];
    const order = () => shuffle([0,1,2], random).flatMap(band =>
        shuffle([0,1,2], random).map(i => band * 3 + i));
    const r = order(), c = order(), transpose = random() < .5;
    return indices.map(i => symbols[Number(puzzle[transpose ? c[col(i)] * 9 + r[row(i)] : r[row(i)] * 9 + c[col(i)]])]);
}

const dateFormat = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Europe/Istanbul', year:'numeric', month:'2-digit', day:'2-digit'
});
export function dayKey(now = new Date()) {
    const p = Object.fromEntries(dateFormat.formatToParts(now).map(part => [part.type, part.value]));
    return p.year + '-' + p.month + '-' + p.day;
}

export function dailySeed(day, tier) {
    return Number(day.replaceAll('-', '')) * 17 + tier * 101;
}

export function isComplete(values, solution) {
    return values.every((value, i) => value === solution[i]);
}

export function formatTime(seconds) {
    const mins = Math.floor(seconds / 60);
    return String(mins).padStart(2, '0') + ':' + String(seconds % 60).padStart(2, '0');
}
