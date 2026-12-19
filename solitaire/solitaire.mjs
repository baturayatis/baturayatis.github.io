import { trackGame } from '/assets/portal-analytics.mjs';
import { apply, autoFinish, dayKey, DRAW, hint, isColumn, legal, rank, replay, sourceCard, suit, suitNames, suitSymbols, top, WASTE, won } from './model.mjs';
import { findDeal, hash, shuffled } from './solver.mjs';

const byId = id => document.getElementById(id);
const table = byId('table');
const upper = byId('upper');
const columns = byId('columns');
const modes = [...document.querySelectorAll('[data-mode]')];
const prefix = 'atis-oyun:solitaire:v1:';
const rankNames = ['As','2','3','4','5','6','7','8','9','10','Vale','Kız','Papaz'];
const initials = 'A23456789TJQK';
const suits = 'SHCD';

function read(key) {
    try { return JSON.parse(localStorage.getItem(prefix + key)); } catch { return null; }
}
function write(key, value) {
    try { localStorage.setItem(prefix + key, JSON.stringify(value)); } catch {}
}

const savedOptions = read('options');
const options = {
    mode: savedOptions?.mode === 'endless' ? 'endless' : 'daily',
    draw: savedOptions?.draw === 3 ? 3 : 1,
    felt: ['green','blue','plum'].includes(savedOptions?.felt) ? savedOptions.felt : 'green',
    back: ['lacivert','bordo','siyah'].includes(savedOptions?.back) ? savedOptions.back :
        savedOptions?.back === 'zumrut' ? 'siyah' : 'lacivert',
    sound: savedOptions?.sound === true
};

let game, selected, highlighted, pointer, skipClick, audio, finishPlan;
let serial = 0;
let clock = null;
let auto = false;
let lastSaved = 0;
let knownDay = dayKey();
const keyFor = () => options.mode + ':' + options.draw;
const state = () => top(game.states);
const elapsed = () => game.elapsed + (clock === null ? 0 : performance.now() - clock);
const formatTime = ms => {
    const seconds = Math.floor(ms / 1000);
    return Math.floor(seconds / 60) + ':' + String(seconds % 60).padStart(2,'0');
};
const say = message => { byId('status').textContent = message; };

function save() {
    if (!game) return;
    const { key, draw, seed, solution, day, actions, awarded } = game;
    write(key, { draw, seed, solution, day, actions, elapsed: elapsed(), awarded });
    lastSaved = performance.now();
}

function pause() {
    if (game) game.elapsed = elapsed();
    clock = null;
}

function session(seed, solution, saved, key, day) {
    const deck = shuffled(seed);
    const draw = options.draw;
    const actions = saved?.actions || [];
    const states = replay(deck, actions, draw);
    if (!states) return null;
    return {
        key, draw, seed, solution, day, actions, states,
        elapsed: Number.isFinite(saved?.elapsed) && saved.elapsed >= 0 ? saved.elapsed : 0,
        awarded: saved?.awarded === true,
        records: read('records:' + key) || { wins: 0, bestMoves: null, bestTime: null, bestScore: null }
    };
}

function restore(saved, key, day) {
    if (!saved || saved.day !== day || saved.draw !== options.draw ||
        !Number.isInteger(saved.seed) || saved.seed < 0 || saved.seed > 0xffffffff ||
        !Array.isArray(saved.actions) || !Array.isArray(saved.solution)) return null;
    const proof = replay(shuffled(saved.seed), saved.solution, options.draw);
    if (!proof || !won(top(proof))) return null;
    return session(saved.seed, saved.solution, saved, key, day);
}

function settingsDisplay() {
    byId('draw').value = options.draw;
    byId('felt').value = options.felt;
    byId('back').value = options.back;
    const sound = byId('sound');
    sound.setAttribute('aria-pressed', String(options.sound));
    sound.textContent = options.sound ? 'Ses efektleri açık' : 'Ses efektleri kapalı';
    table.dataset.felt = options.felt;
    modes.forEach(button => button.setAttribute('aria-pressed', String(button.dataset.mode === options.mode)));
    write('options', options);
}

async function load({ fresh = false, restart = false } = {}) {
    pause();
    save();
    clearPointer();
    const id = ++serial;
    auto = false;
    selected = highlighted = null;
    const key = keyFor();
    const stored = read(key);
    const day = options.mode === 'daily' ? dayKey() : null;
    knownDay = dayKey();
    const previous = restore(stored, key, day);
    game = restart && previous ? session(previous.seed, previous.solution, null, key, day) :
        fresh ? null : previous;
    settingsDisplay();
    say(game ? (won(state()) ? 'Tüm kartları hedef destelerine taşıdın!' :
        game.actions.length ? 'Oyunun kaldığı yerden devam ediyor.' : 'Dağılım hazır.') : 'Çözülebilir dağılım aranıyor…');
    render();
    if (!game) {
        const draw = options.draw;
        const start = day ? hash(day + ':' + draw) : crypto.getRandomValues(new Uint32Array(1))[0];
        // Yield to paint the loading state before searching.
        await new Promise(resolve => setTimeout(resolve, 0));
        const result = await findDeal(start, draw, { exclude: day ? undefined : previous?.seed, cancelled: () => id !== serial });
        if (!result || id !== serial) return;
        game = session(result.seed, result.solution, null, key, day);
        say('Dağılım hazır. Bir kart seç veya desteden çek.');
        render();
    }
    save();
}

function stamp(node, name, value) {
    node.dataset[name] = value;
    return node;
}
function slot(label, text, target) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'sol-slot';
    button.textContent = text;
    button.setAttribute('aria-label', label);
    return stamp(button, 'target', target);
}

function cardNode(card, { from, offset = 0, target, down = false, fan, count } = {}) {
    const actionable = !down && (from !== undefined || target !== undefined);
    const node = document.createElement(actionable ? 'button' : 'span');
    node.className = 'sol-card';
    if (actionable) node.type = 'button';
    if (from !== undefined) {
        stamp(node,'source',from);
        stamp(node,'offset',offset);
    }
    if (target !== undefined) stamp(node,'target',target);
    if (down) node.dataset.down = '';
    if (fan !== undefined) node.style.setProperty('--fan',fan);
    const img = document.createElement('img');
    img.alt = '';
    img.draggable = false;
    img.src = down ? './back-' + options.back + '.svg' : './cards/' + initials[rank(card)-1] + suits[suit(card)] + '.svg';
    node.append(img);
    if (down) node.setAttribute('aria-hidden', 'true');
    else {
        node.setAttribute('aria-label', suitNames[suit(card)] + ' ' + rankNames[rank(card)-1]);
        const index = document.createElement('span');
        index.className = 'sol-index';
        if (suit(card) % 2) index.dataset.red = '';
        index.setAttribute('aria-hidden','true');
        index.textContent = (rank(card) === 10 ? '10' : initials[rank(card)-1]) + suitSymbols[suit(card)];
        node.append(index);
    }
    if (count) {
        const indicator = document.createElement('span');
        indicator.className = 'sol-indicator';
        indicator.setAttribute('aria-hidden','true');
        indicator.textContent = count;
        node.append(indicator);
    }
    return node;
}

function updateClock() {
    byId('time').textContent = formatTime(game ? elapsed() : 0);
}

function marks() {
    for (const node of table.querySelectorAll('[data-picked],[data-hint]')) {
        delete node.dataset.picked;
        delete node.dataset.hint;
    }
    if (selected) table.querySelector(`[data-source="${selected[0]}"][data-offset="${selected[1]}"]`)?.setAttribute('data-picked','');
    if (highlighted) {
        const [from, offset, to] = highlighted;
        const source = from === DRAW ? table.querySelector('[data-target="-1"]') :
            table.querySelector(`[data-source="${from}"][data-offset="${offset}"]`);
        source?.setAttribute('data-hint','');
        if (to !== undefined) table.querySelector(`[data-target="${to}"]:last-child`)?.setAttribute('data-hint','');
    }
}

function render(arrival) {
    const current = game && state();
    const stockCount = current?.stock.length ?? 0;
    const stock = slot(stockCount ? `Kart çek, destede ${stockCount} kart var` : 'Çekme destesini yenile', '↻', DRAW);
    if (stockCount) {
        const back = cardNode(0, { down: true, count:stockCount });
        stock.replaceChildren(...back.childNodes);
    }
    stock.disabled = !current || (!stockCount && !current.waste.length);
    const waste = document.createElement('div');
    waste.className = 'sol-waste';
    const visible = current?.waste.slice(-game.draw) ?? [];
    if (visible.length) visible.forEach((card, i) =>
        waste.append(cardNode(card, { from: i === visible.length - 1 ? WASTE : undefined, fan: i })));
    else waste.append(slot('Çekilen kartlar','·','waste-empty'));
    waste.firstElementChild.toggleAttribute('disabled', !visible.length);
    upper.replaceChildren(stock, waste);
    for (let i = 0; i < 4; i++) {
        const length = current?.foundation[i];
        upper.append(length ? cardNode(i * 13 + length - 1, { from: i + 7, target: i + 7 }) :
            slot(suitNames[i] + ' hedef destesi',suitSymbols[i],i + 7));
    }
    columns.replaceChildren();
    for (let i = 0; i < 7; i++) {
        const column = document.createElement('div');
        column.className = 'sol-column';
        stamp(column,'column',i);
        const pile = current?.piles[i] ?? [];
        if (!pile.length) column.append(slot(`Boş sütun ${i+1}`,'·',i));
        pile.forEach((card, offset) => {
            const down = offset < current.hidden[i];
            column.append(cardNode(card, {
                from: down ? undefined : i, offset, down, target: offset === pile.length - 1 ? i : undefined
            }));
        });
        columns.append(column);
    }
    if (arrival !== undefined) table.querySelector(`[data-target="${arrival}"]`)?.setAttribute('data-arrive','');
    marks();
    const complete = current && won(current);
    finishPlan = current && !complete ? autoFinish(current, game.draw) : null;
    byId('moves').textContent = game?.actions.length ?? 0;
    byId('score').textContent = current?.score ?? 0;
    byId('undo').disabled = !game?.actions.length || auto;
    byId('hint').disabled = !current || complete || auto;
    byId('auto').disabled = !finishPlan?.length || auto;
    byId('restart').disabled = !current;
    byId('new').disabled = !current;
    updateClock();
}

function playSound(kind) {
    const Audio = window.AudioContext || window.webkitAudioContext;
    if (!options.sound || !Audio) return;
    try {
        audio ||= new Audio();
        audio.resume().catch(() => {});
        const tones = kind === 'win' ? [523,659,784] : kind === 'draw' ? [300] : [470];
        tones.forEach((frequency, i) => {
            const at = audio.currentTime + i * .08;
            const oscillator = audio.createOscillator();
            const volume = audio.createGain();
            oscillator.frequency.value = frequency;
            volume.gain.setValueAtTime(.0001,at);
            volume.gain.exponentialRampToValueAtTime(.07,at+.014);
            volume.gain.exponentialRampToValueAtTime(.0001,at+.12);
            oscillator.connect(volume);
            volume.connect(audio.destination);
            oscillator.start(at);
            oscillator.stop(at+.13);
        });
    } catch {}
}

function rollDay() {
    if (options.mode !== 'daily' || knownDay === dayKey()) return false;
    load();
    return true;
}

function commit(action) {
    if (!game || won(state())) return false;
    const next = apply(state(), action, game.draw);
    if (!next) return false;
    if (!document.hidden) clock ??= performance.now();
    game.states.push(next);
    game.actions.push(action);
    selected = highlighted = null;
    const solved = won(next);
    trackGame(game, solved ? 'win' : '', game.actions.length > 1);
    if (solved) {
        pause();
        if (!game.awarded) {
            const record = read('records:' + game.key) || game.records;
            record.wins++;
            record.bestMoves = Math.min(record.bestMoves ?? Infinity, game.actions.length);
            record.bestTime = Math.min(record.bestTime ?? Infinity, game.elapsed);
            record.bestScore = Math.max(record.bestScore ?? 0, next.score);
            game.records = record;
            game.awarded = true;
            write('records:' + game.key, record);
        }
        playSound('win');
        say(`Kazandın! ${game.actions.length} hamle · ${formatTime(game.elapsed)} · ${next.score} puan`);
    } else if (action[0] === DRAW) {
        playSound('draw');
        say(next.stock.length && !next.waste.length ? 'Çekme destesi yenilendi.' : 'Üstteki açık kartı oynayabilirsin.');
    } else {
        playSound('move');
        say('Kart taşındı.');
    }
    render(action[2]);
    if (!won(next) && !hint(next,game.draw).action) {
        say('Geçerli hamle kalmadı. Geri alabilir veya dağılımı baştan oynayabilirsin.');
    }
    save();
    return true;
}

const coordinates = node => [Number(node.dataset.source), Number(node.dataset.offset)];
const targetOf = node => {
    const found = node?.closest('[data-target],[data-column]');
    if (!found || !table.contains(found)) return undefined;
    const target = Number(found.dataset.target ?? found.dataset.column);
    return Number.isInteger(target) ? target : undefined;
};

table.addEventListener('click', event => {
    if (skipClick && event.detail) { skipClick = false; return; }
    if (!game || auto || rollDay() || won(state())) return;
    const target = targetOf(event.target);
    if (target === DRAW) { commit([DRAW]); return; }
    if (selected && target !== undefined && commit([...selected,target])) return;
    const source = event.target.closest('[data-source]');
    if (source) {
        selected = coordinates(source);
        highlighted = null;
        marks();
        say('Kart seçildi. Hedef desteyi veya sütunu seç.');
    } else if (selected && target !== undefined) say('Bu hedefe kart bırakılamaz.');
});
table.addEventListener('dblclick', event => {
    const source = event.target.closest('[data-source]');
    if (!source || !game || auto || rollDay() || won(state())) return;
    const from = coordinates(source);
    const card = sourceCard(state(), ...from);
    if (card !== undefined) commit([...from, 7 + suit(card)]);
});
table.addEventListener('keydown', event => {
    if (event.key !== 'Escape') return;
    clearPointer();
    selected = highlighted = null;
    marks();
});

function clearPointer() {
    if (!pointer) return;
    pointer.ghost?.remove();
    delete pointer.node.dataset.dragging;
    if (table.hasPointerCapture(pointer.id)) table.releasePointerCapture(pointer.id);
    pointer = null;
}
table.addEventListener('pointerdown', event => {
    skipClick = false;
    const node = event.target.closest('[data-source]');
    if (!event.isPrimary || event.button !== 0 || !node || !game || auto || won(state())) return;
    pointer = { id:event.pointerId, node, x:event.clientX, y:event.clientY, from:coordinates(node) };
});
window.addEventListener('pointermove', event => {
    if (!pointer || pointer.id !== event.pointerId) return;
    if (!pointer.ghost && Math.hypot(event.clientX-pointer.x,event.clientY-pointer.y) > 7) {
        if (!pointer.node.isConnected) { clearPointer(); return; }
        table.setPointerCapture(pointer.id);
        const ghost = pointer.node.querySelector('img').cloneNode();
        ghost.className = 'sol-ghost';
        ghost.style.width = pointer.node.getBoundingClientRect().width + 'px';
        pointer.ghost = ghost;
        pointer.node.dataset.dragging = '';
        document.body.append(ghost);
    }
    if (pointer.ghost) {
        pointer.ghost.style.left = event.clientX + 'px';
        pointer.ghost.style.top = event.clientY + 'px';
    }
});
window.addEventListener('pointerup', event => {
    if (!pointer || pointer.id !== event.pointerId) return;
    const { from, ghost } = pointer;
    const target = targetOf(document.elementFromPoint(event.clientX,event.clientY));
    clearPointer();
    if (!ghost) return;
    skipClick = true;
    if (!auto && !rollDay() && target !== undefined && commit([...from,target])) return;
    say('Kart bırakılabilecek bir hedef seç.');
});
window.addEventListener('pointercancel', clearPointer);
table.addEventListener('dragstart', event => event.preventDefault());

byId('undo').addEventListener('click', () => {
    if (!game?.actions.length || auto || rollDay()) return;
    game.actions.pop();
    game.states.pop();
    selected = highlighted = null;
    say('Son hamle geri alındı.');
    render();
    save();
});
byId('hint').addEventListener('click', () => {
    if (!game || auto || rollDay() || won(state())) return;
    const index = game.actions.length;
    const onRoute = index < game.solution.length && game.actions.every((action,i) =>
        action.join() === game.solution[i].join());
    const result = onRoute ? { action:game.solution[index] } : hint(state(),game.draw);
    selected = null;
    highlighted = result.action;
    marks();
    if (!highlighted) say('Geçerli hamle kalmadı. Geri alabilir veya dağılımı baştan oynayabilirsin.');
    else if (result.noProgress) say('İlerleten bir hamle bulunamadı. İşaretlenen sütun değişimi geçerli.');
    else say(highlighted[0] === DRAW ? 'Çekme destesini kullan.' : 'İşaretli kartı işaretli hedefe taşı.');
});
byId('auto').addEventListener('click', async () => {
    if (!finishPlan?.length || auto || rollDay()) return;
    const id = serial;
    const route = finishPlan;
    auto = true;
    render();
    for (const action of route) {
        if (serial !== id || rollDay() || !commit(action)) break;
        if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
            await new Promise(resolve => setTimeout(resolve, action[0] === DRAW ? 35 : 80));
        }
    }
    if (serial === id) {
        auto = false;
        render();
    }
});

modes.forEach(button => button.addEventListener('click', () => {
    if (options.mode === button.dataset.mode) return;
    options.mode = button.dataset.mode;
    load();
}));
byId('draw').addEventListener('change', event => { options.draw = Number(event.target.value); load(); });
byId('restart').addEventListener('click', () => { if (!rollDay()) load({ restart:true }); });
byId('new').addEventListener('click', () => {
    options.mode = 'endless';
    load({ fresh:true });
});
byId('settings').addEventListener('click', () => byId('preferences').showModal());
byId('felt').addEventListener('change', event => { options.felt = event.target.value; settingsDisplay(); });
byId('back').addEventListener('change', event => { options.back = event.target.value; settingsDisplay(); render(); });
byId('sound').addEventListener('click', () => {
    options.sound = !options.sound;
    settingsDisplay();
    if (options.sound) playSound('move');
});
byId('stats').addEventListener('click', () => {
    const record = read('records:' + keyFor()) || game?.records;
    byId('stats-filter').textContent = (options.mode === 'daily' ? 'Günlük' : 'Sınırsız') + ` · ${options.draw} kart çekiş`;
    byId('wins').textContent = record?.wins ?? 0;
    byId('best-moves').textContent = record?.bestMoves ?? '—';
    byId('best-time').textContent = record?.bestTime == null ? '—' : formatTime(record.bestTime);
    byId('best-score').textContent = record?.bestScore ?? '—';
    byId('statistics').showModal();
});

document.addEventListener('visibilitychange', () => {
    if (document.hidden) { pause(); save(); }
    else if (!rollDay() && game?.actions.length && !won(state())) clock = performance.now();
});
addEventListener('pagehide', () => { pause(); save(); });
setInterval(() => {
    if (document.hidden) return;
    if (rollDay()) return;
    if (clock !== null) {
        updateClock();
        if (performance.now() - lastSaved >= 1250) save();
    }
}, 500);

load();
