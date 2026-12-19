export const suitNames = ['Maça','Kupa','Sinek','Karo'];
export const suitSymbols = ['♠','♥','♣','♦'];
export const rank = card => card % 13 + 1;
export const suit = card => Math.floor(card / 13);
export const top = pile => pile[pile.length - 1];
export const stacksOn = (card, target) => target === undefined ? rank(card) === 13 :
    rank(card) + 1 === rank(target) && suit(card) % 2 !== suit(target) % 2;
export const won = state => state.foundation.every(length => length === 13);

const localDay = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Istanbul', year: 'numeric', month: '2-digit', day: '2-digit' });
export const dayKey = (date = new Date()) => localDay.format(date);

export function deal(deck) {
    const piles = Array.from({ length: 7 }, () => []);
    let card = 0;
    for (let row = 0; row < 7; row++) {
        for (let column = row; column < 7; column++) piles[column].push(deck[card++]);
    }
    return { piles, hidden: [0,1,2,3,4,5,6], stock: deck.slice(28).reverse(), waste: [], foundation: [0,0,0,0], score: 0 };
}

// Columns are 0–6, foundations 7–10, waste 11. Offsets identify runs.
export const WASTE = 11;
export const DRAW = -1;
export const isColumn = pile => Number.isInteger(pile) && pile >= 0 && pile < 7;
export const isFoundation = pile => Number.isInteger(pile) && pile >= 7 && pile < 11;

export function sourceCard(state, from, offset) {
    if (!Number.isInteger(offset) || offset < 0) return;
    if (isColumn(from)) return offset >= state.hidden[from] ? state.piles[from][offset] : undefined;
    if (offset !== 0) return;
    if (from === WASTE) return top(state.waste);
    if (isFoundation(from) && state.foundation[from - 7]) return (from - 7) * 13 + state.foundation[from - 7] - 1;
}

export function legal(state, action) {
    if (!Array.isArray(action)) return false;
    const [from, offset, to] = action;
    if (from === DRAW) return action.length === 1 && Boolean(state.stock.length || state.waste.length);
    if (action.length !== 3 || from === to) return false;
    const card = sourceCard(state, from, offset);
    if (card === undefined) return false;
    if (isColumn(to)) return stacksOn(card, top(state.piles[to]));
    return isFoundation(to) && !isFoundation(from) && suit(card) === to - 7 &&
        rank(card) === state.foundation[to - 7] + 1 &&
        (!isColumn(from) || offset === state.piles[from].length - 1);
}

export function apply(state, action, draw) {
    if (!legal(state, action) || (draw !== 1 && draw !== 3)) return null;
    const next = { ...state };
    const [from, offset, to] = action;
    if (from === DRAW) {
        if (!state.stock.length) {
            next.stock = state.waste.slice().reverse();
            next.waste = [];
        } else {
            const split = Math.max(0, state.stock.length - draw);
            next.stock = state.stock.slice(0, split);
            next.waste = [...state.waste, ...state.stock.slice(split).reverse()];
        }
        return next;
    }
    const card = sourceCard(state, from, offset);
    let run = [card];
    next.piles = state.piles.slice();
    if (from === WASTE) next.waste = state.waste.slice(0, -1);
    else if (isColumn(from)) {
        run = state.piles[from].slice(offset);
        next.piles[from] = state.piles[from].slice(0, offset);
        if (offset && offset === state.hidden[from]) {
            next.hidden = state.hidden.slice();
            next.hidden[from]--;
            next.score += 5;
        }
    }
    if (isColumn(to)) next.piles[to] = [...state.piles[to], ...run];
    if (isFoundation(from) || isFoundation(to)) {
        next.foundation = state.foundation.slice();
        if (isFoundation(from)) {
            next.foundation[from - 7]--;
            next.score = Math.max(0, next.score - 10);
        } else {
            next.foundation[to - 7]++;
            next.score += 10;
        }
    } else if (from === WASTE) next.score += 5;
    return next;
}

export function moves(state, { reduced = false, foundationBack = true } = {}) {
    const result = [];
    const firstEmpty = state.piles.findIndex(pile => !pile.length);
    const add = (from, offset, card) => {
        const finish = [from, offset, 7 + suit(card)];
        if (legal(state, finish)) result.push(finish);
        for (let to = 0; to < 7; to++) {
            if (reduced && !state.piles[to].length && (to !== firstEmpty || (isColumn(from) && offset === 0))) continue;
            if (to !== from && stacksOn(card, top(state.piles[to]))) result.push([from, offset, to]);
        }
    };
    if (state.waste.length) add(WASTE, 0, top(state.waste));
    state.piles.forEach((pile, from) => {
        for (let offset = state.hidden[from]; offset < pile.length; offset++) add(from, offset, pile[offset]);
    });
    if (foundationBack) state.foundation.forEach((length, index) => {
        if (length) add(7 + index, 0, index * 13 + length - 1);
    });
    return result;
}

export function hint(state, draw) {
    const actions = moves(state, { reduced: true, foundationBack: false });
    actions.sort((a,b) => Number(isFoundation(b[2])) - Number(isFoundation(a[2])));
    if (actions.length) return { action: actions[0] };
    const seen = new Set();
    let remainder = state;
    while (legal(remainder, [DRAW])) {
        const key = remainder.stock.join(',') + '/' + remainder.waste.join(',');
        if (seen.has(key)) break;
        seen.add(key);
        remainder = apply(remainder, [DRAW], draw);
        if (moves(remainder, { reduced: true, foundationBack: false }).some(([from]) => from === WASTE)) {
            return { action: [DRAW] };
        }
    }
    const back = moves(state, { reduced: true });
    if (back.length) return { action: back[0] };
    const sideways = moves(state);
    return sideways.length ? { action: sideways[0], noProgress: true } : { action: null };
}

export function autoFinish(state, draw) {
    if (state.hidden.some(Boolean)) return null;
    const actions = [];
    const seen = new Set();
    let next = state;
    while (!won(next)) {
        let action = moves(next, { foundationBack: false }).find(move => isFoundation(move[2]));
        if (action) seen.clear();
        else {
            const key = next.stock.join(',') + '/' + next.waste.join(',');
            if (seen.has(key) || !legal(next, [DRAW])) return null;
            seen.add(key);
            action = [DRAW];
        }
        actions.push(action);
        next = apply(next, action, draw);
    }
    return actions;
}

export function replay(deck, actions, draw) {
    const states = [deal(deck)];
    for (const action of actions) {
        if (won(top(states))) return null;
        const next = apply(top(states), action, draw);
        if (!next) return null;
        states.push(next);
    }
    return states;
}
