import { apply, deal, DRAW, isColumn, isFoundation, moves, replay, sourceCard, suit, rank, top, WASTE, won } from './model.mjs';

export function hash(value) {
    let seed = 2166136261;
    for (const char of value) seed = Math.imul(seed ^ char.charCodeAt(0), 16777619);
    return seed >>> 0;
}

export function shuffled(seed) {
    const deck = Array.from({ length: 52 }, (_, index) => index);
    for (let i = 51; i > 0; i--) {
        seed = (seed + 0x6d2b79f5) >>> 0;
        let random = Math.imul(seed ^ seed >>> 15, 1 | seed);
        random ^= random + Math.imul(random ^ random >>> 7, 61 | random);
        const j = Math.floor(((random ^ random >>> 14) >>> 0) / 4294967296 * (i + 1));
        [deck[i], deck[j]] = [deck[j], deck[i]];
    }
    return deck;
}

function position(state) {
    return state.foundation.join(',') + '|' + state.stock.join(',') + '|' + state.waste.join(',') + '|' +
        state.piles.map((pile, i) => state.hidden[i] + ':' + pile.join(',')).sort().join('/');
}

function priority(state, action) {
    const [from, offset, to] = action;
    if (from === DRAW) return 0;
    const card = sourceCard(state, from, offset);
    const reveals = isColumn(from) && offset > 0 && offset === state.hidden[from];
    if (isFoundation(to)) {
        const safe = state.foundation.every((height, index) => index % 2 === suit(card) % 2 || height >= rank(card) - 1);
        return (safe ? 50 : 12) + (reveals ? 20 : 0);
    }
    if (isFoundation(from)) return -12;
    if (reveals) return 35;
    if (from === WASTE) return 21;
    return 4;
}

// A bounded depth-first search of legal positions. A timeout rejects the candidate.
export function solve(deck, draw, limit = 1800) {
    const initial = deal(deck);
    const visited = new Set([position(initial)]);
    const route = [];
    const stack = [];
    const push = state => {
        const actions = moves(state, { reduced: true });
        if (state.stock.length || state.waste.length) actions.push([DRAW]);
        actions.sort((a,b) => priority(state,b) - priority(state,a));
        stack.push({ state, actions, cursor: 0 });
    };
    push(initial);
    while (stack.length && visited.size < limit) {
        const frame = top(stack);
        if (frame.cursor === frame.actions.length) {
            stack.pop();
            route.pop();
            continue;
        }
        const action = frame.actions[frame.cursor++];
        const next = apply(frame.state, action, draw);
        if (won(next)) return [...route, action];
        const key = position(next);
        if (visited.has(key) || route.length >= 220) continue;
        visited.add(key);
        route.push(action);
        push(next);
    }
    return null;
}

export async function findDeal(start, draw, { exclude, cancelled = () => false } = {}) {
    for (let attempt = 0; !cancelled(); attempt++) {
        const seed = (start + Math.imul(attempt, 0x9e3779b9)) >>> 0;
        if (seed !== exclude) {
            const deck = shuffled(seed);
            const solution = solve(deck, draw);
            if (solution && won(top(replay(deck, solution, draw)))) return { seed, solution };
        }
        if (attempt % 2 === 1) await new Promise(resolve => setTimeout(resolve, 0));
    }
    return null;
}
