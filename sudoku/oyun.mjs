import { puzzles } from './bulmacalar.mjs';
import { solve, difficulty, randomSource, transform, dayKey, dailySeed, peers, isComplete, formatTime } from './motor.mjs';

const get = id => document.getElementById(id);
const levels = ['Kolay','Orta','Zor','Uzman'];
const key = 'atis-oyun:sudoku:v1';
const effects = window.AtisGameAudio.bind(get('sound'), key + ':sound');
const cells = [];
const grid = get('grid');
let state = { games: {}, stats: {}, mode: 'daily', level: 0 };
try {
    const saved = JSON.parse(localStorage.getItem(key));
    if (saved?.games && saved?.stats && levels[saved.level] && ['daily','endless'].includes(saved.mode)) state = saved;
} catch {}
let today = dayKey();
let selected = 0, game, draftMessage = '', tick = Date.now();
const scope = () => state.mode + ':' + state.level;
const id = () => scope() + (state.mode === 'daily' ? ':' + today : '');
function save() {
    try { localStorage.setItem(key, JSON.stringify(state)); } catch {}
}
function makeGame() {
    const random = state.mode === 'daily' ? randomSource(dailySeed(today,state.level)) : Math.random;
    const pool = puzzles[state.level];
    const template = pool[Math.floor(random() * pool.length)];
    // The transformed grid is rechecked in case scan order changes its technique rating.
    let givens = Array.from(template, Number);
    for (let attempt = 0; attempt < 8; attempt++) {
        const candidate = transform(template, random);
        if (difficulty(candidate) === state.level && candidate.join('') !== game?.givens.join('')) {
            givens = candidate;
            break;
        }
    }
    const result = solve(givens);
    if (result.count !== 1) throw new Error('Geçersiz bulmaca');
    return { givens, solution: result.solution, values: [...givens], notes: Array(81).fill(0), undo: [],
        errors: 0, hints: 0, seconds: 0, complete: false, noteMode: false };
}
function activate() {
    game = state.games[id()] ??= makeGame();
    selected = Math.max(0, game.givens.indexOf(0));
    const oldDaily = Object.keys(state.games).filter(key => key.startsWith('daily:') && !key.endsWith(':' + today));
    for (const old of oldDaily) delete state.games[old];
    tick = Date.now();
    draftMessage = '';
    save();
    render();
}
function elapsed() {
    const now = Date.now();
    if (!document.hidden && !game.complete) {
        const extra = Math.max(0, Math.floor((now - tick) / 1000));
        if (extra) { game.seconds += extra; tick += extra * 1000; }
    }
}
function render() {
    for (const button of document.querySelectorAll('[data-mode]')) button.setAttribute('aria-pressed', String(button.dataset.mode === state.mode));
    get('level').value = state.level;
    const chosen = game.values[selected];
    for (let i = 0; i < 81; i++) {
        const { holder, button } = cells[i];
        const value = game.values[i];
        const wrong = value && value !== game.solution[i];
        holder.classList.toggle('given', Boolean(game.givens[i]));
        holder.classList.toggle('selected', selected === i);
        holder.setAttribute('aria-selected', String(selected === i));
        holder.classList.toggle('related', peers[selected].includes(i));
        holder.classList.toggle('match', Boolean(chosen && value === chosen));
        holder.classList.toggle('wrong', Boolean(wrong));
        button.tabIndex = selected === i ? 0 : -1;
        const noteDigits = Array.from({length:9}, (_, n) => game.notes[i] & (1 << n) ? n + 1 : '');
        const content = value || noteDigits.filter(Boolean).join(', ') || 'boş';
        button.setAttribute('aria-label', `${Math.floor(i / 9) + 1}. satır, ${i % 9 + 1}. sütun, ${value ? content : content === 'boş' ? content : 'notlar ' + content}${wrong ? ', hatalı' : ''}${game.givens[i] ? ', sabit' : ''}`);
        if (!value && game.notes[i]) {
            const pencil = document.createElement('span');
            pencil.className = 'pencil';
            pencil.setAttribute('aria-hidden','true');
            for (const digit of noteDigits) {
                const n = document.createElement('span');
                n.textContent = digit;
                pencil.append(n);
            }
            button.replaceChildren(pencil);
        } else button.textContent = value || '';
    }
    get('timer').textContent = formatTime(game.seconds);
    get('errors').textContent = game.errors;
    get('notes').setAttribute('aria-pressed', String(game.noteMode));
    get('undo').disabled = game.complete || !game.undo.length;
    get('notes').disabled = get('erase').disabled = get('hint').disabled = game.complete;
    get('next').hidden = state.mode !== 'endless';
    if (game.complete) AtisGameResult.show(get('status'), 'win', 'Sudoku tamamlandı · '+formatTime(game.seconds)+' · '+game.errors+' hata');
    else { AtisGameResult.clear(get('status')); get('status').textContent = draftMessage; }
}
function select(i, focus = false) {
    selected = i;
    render();
    if (focus) cells[i].button.focus({preventScroll:true});
}
function edit(value, hint = false) {
    if (game.complete || game.givens[selected]) return;
    const i = selected, old = game.values[i], oldNotes = game.notes[i];
    const pencil = game.noteMode && value && !hint;
    if (pencil && old) return;
    const next = pencil ? old : value;
    const newNotes = pencil ? oldNotes ^ (1 << (value - 1)) : 0;
    if (next === old && newNotes === oldNotes) return;
    game.undo.push({ i, old, oldNotes });
    if (game.undo.length > 120) game.undo.shift();
    game.values[i] = next;
    game.notes[i] = newNotes;
    if (hint) game.hints++;
    if (next && next !== game.solution[i]) game.errors++;
    draftMessage = hint ? 'Doğru sayı yerleştirildi.' : next && next !== game.solution[i] ? 'Bu sayı çözümle eşleşmiyor.' : '';
    elapsed();
    const solved = isComplete(game.values, game.solution);
    effects.play(solved ? 'win' : pencil ? 'note' : !next ? 'erase' : next !== game.solution[i] ? 'miss' : 'correct');
    if (solved) {
        game.complete = true;
        const stats = state.stats[scope()] ??= { completed:0, best:null, total:0, errors:0 };
        stats.completed++;
        stats.total += game.seconds;
        stats.errors += game.errors;
        stats.best = stats.best === null ? game.seconds : Math.min(stats.best,game.seconds);
    }
    save();
    render();
}
function undo() {
    if (game.complete) return;
    const last = game.undo.pop();
    if (!last) return;
    game.values[last.i] = last.old;
    game.notes[last.i] = last.oldNotes;
    const restoreFocus = grid.contains(document.activeElement);
    selected = last.i;
    draftMessage = 'Son hamle geri alındı.';
    effects.play('undo');
    save();
    render();
    if (restoreFocus) cells[selected].button.focus({preventScroll:true});
}
function toggleNotes() {
    if (game.complete) return;
    game.noteMode = !game.noteMode;
    draftMessage = game.noteMode ? 'Not modu açık.' : 'Not modu kapalı.';
    save();
    render();
}
for (let r = 0; r < 9; r++) {
    const row = document.createElement('div');
    row.className = 'sudoku-row';
    row.setAttribute('role','row');
    for (let c = 0; c < 9; c++) {
        const index = r * 9 + c;
        const holder = document.createElement('div');
        holder.className = 'sudoku-cell';
        holder.setAttribute('role','gridcell');
        const button = document.createElement('button');
        button.type = 'button';
        button.addEventListener('click', () => select(index,true));
        holder.append(button);
        row.append(holder);
        cells.push({ holder, button });
    }
    grid.append(row);
}
for (let n = 1; n <= 9; n++) {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = n;
    button.addEventListener('click', () => edit(n));
    get('numpad').append(button);
}
get('notes').addEventListener('click', toggleNotes);
get('erase').addEventListener('click', () => edit(0));
get('undo').addEventListener('click', undo);
get('hint').addEventListener('click', () => {
    if (game.values[selected] === game.solution[selected]) {
        const index = game.values.findIndex((n,i) => n !== game.solution[i]);
        if (index < 0) return;
        selected = index;
    }
    edit(game.solution[selected], true);
});
get('next').addEventListener('click', () => {
    if (!game.complete && (game.values.some((n,i) => n !== game.givens[i]) || game.notes.some(Boolean)) &&
        !confirm('Mevcut sınırsız bulmacayı bırakıp yeni bulmaca açılsın mı?')) return;
    state.games[id()] = makeGame();
    activate();
});
for (const button of document.querySelectorAll('[data-mode]')) button.addEventListener('click', () => {
    if (state.mode === button.dataset.mode) return;
    elapsed();
    state.mode = button.dataset.mode;
    activate();
});
get('level').addEventListener('change', event => {
    elapsed();
    state.level = Number(event.target.value);
    activate();
});
const dialog = get('statistics');
get('stats').addEventListener('click', () => {
    const info = state.stats[scope()] ?? { completed:0, best:null, total:0, errors:0 };
    get('stats-mode').textContent = `${state.mode === 'daily' ? 'Günlük' : 'Sınırsız'} · ${levels[state.level]}`;
    const list = get('stats-values');
    list.replaceChildren();
    for (const [label,value] of [['Çözülen',info.completed],['En iyi süre',info.best === null ? '—' : formatTime(info.best)],
        ['Ortalama süre',info.completed ? formatTime(Math.round(info.total / info.completed)) : '—'],['Toplam hata',info.errors]]) {
        const item = document.createElement('div'), name = document.createElement('dt'), count = document.createElement('dd');
        name.textContent = label;
        count.textContent = value;
        item.append(name,count);
        list.append(item);
    }
    dialog.showModal();
});
document.addEventListener('keydown', event => {
    if (dialog.open || event.isComposing || event.target.matches('select,input,textarea')) return;
    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'z') {
        event.preventDefault();
        undo();
        return;
    }
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    if (/^[1-9]$/.test(event.key)) { event.preventDefault(); edit(Number(event.key)); }
    else if (['0','Backspace','Delete'].includes(event.key)) { event.preventDefault(); edit(0); }
    else if (event.key.toLowerCase() === 'n') toggleNotes();
    else if (grid.contains(event.target)) {
        const delta = { ArrowLeft:-1, ArrowRight:1, ArrowUp:-9, ArrowDown:9 }[event.key];
        if (delta) {
            event.preventDefault();
            select((selected + delta + 81) % 81,true);
        }
    }
});
activate();
function heartbeat() {
    const date = dayKey();
    elapsed();
    if (date !== today) {
        today = date;
        if (state.mode === 'daily') activate();
    }
    get('timer').textContent = formatTime(game.seconds);
    save();
}
setInterval(heartbeat,1000);
document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
        if (!game.complete) game.seconds += Math.max(0,Math.floor((Date.now() - tick) / 1000));
        tick = Date.now();
        save();
    } else {
        tick = Date.now();
        heartbeat();
    }
});
addEventListener('pagehide', save);
