import { trackGame } from '/assets/portal-analytics.mjs';
import { localApi } from './yerel-api.mjs';
import { alphabet, maxGuesses, normalize, dayKey, feedback, streak } from './client.mjs';

const byId = id => document.getElementById(id);
const board = byId('board');
const keyboard = byId('keyboard');
const status = byId('status');
const dialog = byId('statistics');
const storageKey = 'atis-oyun:kelime-tahmin:v1';
const effects = window.AtisGameAudio.bind(byId('sound'), storageKey + ':sound');
const marks = { exact: ['●', 'doğru yerde'], present: ['◐', 'başka yerde'], absent: ['–', 'eşleşmedi'] };
const rankings = ['absent', 'present', 'exact'];
const modeButtons = document.querySelectorAll('[data-mode]');
const keys = new Map();
let mode = 'daily', draft = '', today = dayKey(), nextDay = 0, busy = false;
const games = { daily: null, endless: null };
let history = { daily: {}, endless: {} };
let legacyDaily;
try {
    const saved = JSON.parse(localStorage.getItem(storageKey));
    if (saved?.history?.daily && saved?.history?.endless) history = saved.history;
    if (saved?.daily?.result && Array.isArray(saved.daily.guesses) && typeof saved.daily.answer === 'string') {
        legacyDaily = { ...saved.daily, guesses: saved.daily.guesses.map(word => ({
            word, marks: feedback(word, saved.daily.answer)
        })) };
    }
    const recent = JSON.parse(localStorage.getItem(storageKey + ':server'));
    if (recent) {
        Object.assign(history.daily, recent.daily);
        Object.assign(history.endless, recent.endless);
    }
} catch {}

const current = () => games[mode];
function save(game) {
    if (!game?.result) return;
    const id = mode === 'daily' ? game.id : ('server-' + game.id);
    if (!Object.hasOwn(history[mode], id)) history[mode][id] = game.result === 'win';
    try { localStorage.setItem(storageKey + ':server', JSON.stringify(history)); } catch {}
}

async function request(action = 'state') {
    if (busy) return;
    busy = true;
    const game = current();
    try {
        const response = await localApi({ action, mode, game: game?.id, count: game?.guesses.length,
            ...(action === 'guess' ? { word: draft.toLocaleLowerCase('tr-TR') } : {}) });
        const data = response.data;
        if (data.game) {
            today = data.today;
            nextDay = data.nextDay;
            const legacy = mode === 'daily' && legacyDaily?.id === today;
            if (legacy || response.ok || game?.id !== data.game.id) draft = '';
            games[mode] = legacy ? legacyDaily : data.game;
            if (!legacy && response.ok && action === 'guess' && data.game.guesses.length > (game?.guesses.length ?? 0)) {
                effects.play(data.game.result === 'win' ? 'win' : data.game.result ? 'loss' : 'guess');
                trackGame(mode + ':' + data.game.id, data.game.result === 'win' ? 'win' : data.game.result ? 'loss' : '', data.game.guesses.length > 1);
            }
            save(current());
            render();
        }
        if (data.error) { notice(data.error); if (action === 'guess') effects.play('miss'); }
    } catch {
        notice('Bağlantı kurulamadı. Biraz sonra tekrar dene.');
    } finally {
        busy = false;
    }
}

function notice(text = '') { status.textContent = text; }

function render() {
    const game = current();
    if (!game) return;
    const keyMarks = new Map();
    for (const button of modeButtons) button.setAttribute('aria-pressed', String(button.dataset.mode === mode));
    for (let row = 0; row < maxGuesses; row++) {
        const played = game.guesses[row];
        const letters = played ? normalize(played.word) : (!game.result && row === game.guesses.length ? draft : '');
        const result = played?.marks || [];
        const tiles = board.children[row].children;
        for (let column = 0; column < 5; column++) {
            const tile = tiles[column], letter = letters[column] || '', mark = result[column];
            tile.className = 'tile' + (mark ? ' ' + mark : '');
            tile.firstChild.textContent = letter;
            tile.lastChild.textContent = mark ? marks[mark][0] : '';
            if (mark) {
                tile.setAttribute('aria-label', letter + ', ' + marks[mark][1]);
                if (rankings.indexOf(mark) > rankings.indexOf(keyMarks.get(letter))) keyMarks.set(letter, mark);
            } else {
                tile.setAttribute('aria-label', letter || 'Boş');
            }
        }
    }
    for (const [letter, button] of keys) {
        const mark = keyMarks.get(letter);
        button.className = mark || '';
        button.setAttribute('aria-label', mark ? letter + ', ' + marks[mark][1] : letter);
    }
    byId('actions').hidden = !game.result;
    byId('again').hidden = mode !== 'endless';
    notice(game.result ? (game.result === 'win' ? 'Bildin! ' : 'Hakların doldu. ') + 'Kelime ' + normalize(game.answer) + '.' : '');
}

function syncDay() {
    if (mode === 'daily' && nextDay && Date.now() >= nextDay) request();
}

function play(action) {
    if (busy) return;
    if (!current()) {
        request();
        return;
    }
    if (mode === 'daily' && nextDay && Date.now() >= nextDay) {
        request();
        return;
    }
    if (current().result) return;
    if (action === 'sil') { if (draft.length) effects.play('erase'); draft = draft.slice(0, -1); }
    else if (action === 'gönder') {
        if (draft.length !== 5) { effects.play('miss'); return notice('Beş harf gir.'); }
        request('guess');
        return;
    } else if (draft.length < 5) { draft += action; effects.play('key'); }
    render();
}

for (let row = 0; row < maxGuesses; row++) {
    const group = document.createElement('div');
    group.className = 'guess';
    group.setAttribute('role', 'group');
    group.setAttribute('aria-label', (row + 1) + '. tahmin');
    for (let column = 0; column < 5; column++) {
        const tile = document.createElement('span');
        tile.className = 'tile';
        tile.setAttribute('role', 'img');
        tile.setAttribute('aria-label', 'Boş');
        const symbol = document.createElement('small');
        symbol.setAttribute('aria-hidden', 'true');
        tile.append(document.createElement('span'), symbol);
        group.append(tile);
    }
    board.append(group);
}

for (const letters of ['ERTYUIOPĞÜ', 'ASDFGHJKLŞİ', 'ZCVBNMÖÇ']) {
    const row = document.createElement('div');
    row.className = 'keyrow';
    for (const letter of letters) {
        const button = document.createElement('button');
        button.type = 'button';
        button.textContent = letter;
        button.dataset.action = letter;
        keys.set(letter, button);
        row.append(button);
    }
    if (letters.startsWith('Z')) {
        const erase = document.createElement('button');
        erase.type = 'button';
        erase.textContent = 'Sil';
        erase.dataset.action = 'sil';
        row.append(erase);
    }
    keyboard.append(row);
}

const send = document.createElement('button');
send.id = 'submit';
send.type = 'button';
send.textContent = 'Tahmini gönder';
send.dataset.action = 'gönder';
keyboard.append(send);
keyboard.addEventListener('click', event => {
    const action = event.target.closest('button')?.dataset.action;
    if (action) play(action);
});

for (const button of modeButtons) button.addEventListener('click', () => {
    if (busy || mode === button.dataset.mode) return;
    mode = button.dataset.mode;
    draft = '';
    for (const control of modeButtons) control.setAttribute('aria-pressed', String(control.dataset.mode === mode));
    if (current()) render();
    else {
        for (const tile of board.querySelectorAll('.tile')) {
            tile.className = 'tile';
            tile.setAttribute('aria-label', 'Boş');
            tile.firstChild.textContent = tile.lastChild.textContent = '';
        }
        for (const [letter, key] of keys) {
            key.className = '';
            key.setAttribute('aria-label', letter);
        }
        byId('actions').hidden = true;
        notice('Oyun hazırlanıyor…');
    }
    request();
});

byId('again').addEventListener('click', async () => {
    if (busy || mode !== 'endless' || !current()?.result) return;
    await request('next');
    send.focus();
});

document.addEventListener('keydown', event => {
    if (dialog.open || event.ctrlKey || event.metaKey || event.altKey || event.isComposing) return;
    const focusedButton = event.target.closest?.('button,a,textarea,input');
    if (event.key === 'Enter' && !focusedButton) play('gönder');
    else if (event.key === 'Backspace' && event.target.tagName !== 'TEXTAREA') {
        event.preventDefault();
        play('sil');
    } else if (event.key.length === 1 && alphabet.includes(normalize(event.key))) play(normalize(event.key));
});

byId('stats').addEventListener('click', () => {
    const results = history[mode];
    const games = Object.values(results);
    const wins = games.filter(Boolean).length;
    const series = streak(results, mode, today);
    byId('stats-mode').textContent = mode === 'daily' ? 'Günlük oyun' : 'Sınırsız oyun';
    const list = byId('stats-values');
    list.replaceChildren();
    for (const [label, value] of [['Oynanan', games.length], ['Galibiyet', wins], ['Mevcut seri', series.value], ['En iyi seri', series.best]]) {
        const item = document.createElement('div');
        const name = document.createElement('dt');
        const count = document.createElement('dd');
        name.textContent = label;
        count.textContent = value;
        item.append(name, count);
        list.append(item);
    }
    dialog.showModal();
});

byId('share').addEventListener('click', async () => {
    const game = current();
    if (!game?.result) return;
    const symbols = { exact: '🟦', present: '🟧', absent: '⬜' };
    const text = ['Kelime Tahmin · ' + (mode === 'daily' ? game.id : 'Sınırsız'),
        (game.result === 'win' ? game.guesses.length : '×') + '/6',
        ...game.guesses.map(row => row.marks.map(mark => symbols[mark]).join('')),
        'https://baturayatis.github.io/kelime-tahmin/'].join('\n');
    try {
        if (navigator.share) await navigator.share({ text });
        else if (navigator.clipboard?.writeText) {
            await navigator.clipboard.writeText(text);
            notice('Sonuç kopyalandı.');
        } else throw new Error('Paylaşım desteklenmiyor');
    } catch (error) {
        if (error.name !== 'AbortError') window.prompt('Sonucu kopyala', text);
    }
});

await request();
setInterval(syncDay, 2000);
document.addEventListener('visibilitychange', () => {
    if (!document.hidden && mode === 'daily') request();
});
