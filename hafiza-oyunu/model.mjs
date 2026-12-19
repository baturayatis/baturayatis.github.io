export const levels = { easy: 6, medium: 8, hard: 12, expert: 18 };

export function dayKey(date = new Date()) {
    const parts = new Intl.DateTimeFormat('en', {
        timeZone: 'Europe/Istanbul', year: 'numeric', month: '2-digit', day: '2-digit'
    }).formatToParts(date);
    const part = type => parts.find(entry => entry.type === type).value;
    return [part('year'), part('month'), part('day')].join('-');
}

function seededRandom(key) {
    let state = 2166136261;
    for (const character of key) state = Math.imul(state ^ character.charCodeAt(0), 16777619);
    return () => {
        state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
        return state / 4294967296;
    };
}

function shuffle(items, random) {
    for (let index = items.length - 1; index > 0; index--) {
        const other = Math.floor(random() * (index + 1));
        [items[index], items[other]] = [items[other], items[index]];
    }
    return items;
}

export function newGame(pairs, dailySeed, previousDeck, random = Math.random) {
    if (dailySeed) random = seededRandom(dailySeed);
    const symbols = shuffle(Array.from({ length: 18 }, (_, index) => index), random).slice(0, pairs);
    const deck = shuffle([...symbols, ...symbols], random);
    if (!dailySeed && previousDeck?.join() === deck.join()) {
        const different = deck.findIndex(symbol => symbol !== deck[0]);
        [deck[0], deck[different]] = [deck[different], deck[0]];
    }
    return { deck, matched: [], open: [], moves: 0, elapsed: 0 };
}

export function flip(game, index) {
    if (!Number.isInteger(index) || index < 0 || index >= game.deck.length ||
        game.open.length === 2 || game.open.includes(index) || game.matched.includes(index)) return;
    game.open.push(index);
    if (game.open.length === 1) return 'open';
    game.moves++;
    const [first, second] = game.open;
    if (game.deck[first] !== game.deck[second]) return 'miss';
    game.matched.push(first, second);
    game.open = [];
    return game.matched.length === game.deck.length ? 'win' : 'match';
}

export function validGame(game, pairs) {
    if (!game || !Array.isArray(game.deck) || game.deck.length !== pairs * 2 ||
        !Array.isArray(game.matched) || !Array.isArray(game.open) ||
        game.matched.length % 2 || game.open.length > 2 ||
        !Number.isSafeInteger(game.moves) || game.moves < game.matched.length / 2 ||
        !Number.isFinite(game.elapsed) || game.elapsed < 0) return false;
    const counts = new Map();
    for (const symbol of game.deck) {
        if (!Number.isInteger(symbol) || symbol < 0 || symbol >= 18) return false;
        counts.set(symbol, (counts.get(symbol) || 0) + 1);
    }
    const shown = [...game.matched, ...game.open];
    return [...counts.values()].every(count => count === 2) &&
        new Set(shown).size === shown.length &&
        shown.every(index => Number.isInteger(index) && index >= 0 && index < game.deck.length) &&
        game.matched.every((index, position) => game.deck[index] === game.deck[game.matched[position ^ 1]]);
}
