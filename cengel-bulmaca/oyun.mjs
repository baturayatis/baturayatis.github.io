import { trackGame } from '/assets/portal-analytics.mjs';
import { directions, gridFor, normalLetter } from './model.mjs';

const byId = id => document.getElementById(id);
const board = byId('cengel-board');
const viewport = byId('board-scroll');
const reset = byId('confirm-reset');
const status = byId('status');
const clock = byId('timer');
const year = byId('archive-year');
const month = byId('archive-month');
const today = byId('today');
const calendar = byId('calendar');
const sharing = byId('share');
const autoCheck = byId('auto-check');
const preferenceKey = 'atis.cengel.auto-check';
try { autoCheck.checked = localStorage.getItem(preferenceKey) === 'on'; } catch {}
let checkPreference = 0;
const offline = location.protocol === 'file:';
const marks = { a: ['→', '↳'], d: ['↓', '↴'] };
const photoSources = {
    compass: './gorseller/compass.jpg',
    kite: './gorseller/kite.jpg',
    umbrella: './gorseller/umbrella.jpg',
    g04: './gorseller/g04.jpg',
    g05: './gorseller/g05.jpg',
    g06: './gorseller/g06.jpg',
    g07: './gorseller/g07.jpg',


};
const clueArrow = entry => marks[entry.direction][Number(entry.bent)];
const tools = { check: byId('check'), hint: byId('hint'), undo: byId('undo'), reset: byId('reset') };
const clueUI = { direction: byId('clue-direction'), meta: byId('clue-meta'), text: byId('clue-text'), toggle: byId('switch-direction') };
let puzzle, grid, progress, server, active, selected, lastClue;
let queued = Promise.resolve(), saveTimer, edit = 0, pending = false, switching = false;
let requestBusy = false, nextCalendarCheck = 0;
let letters = new Map(), clues = new Map(), checks = new Set(), correct = new Set(), undoStack = [];

function makeButton(text, className = '') {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = className;
    button.textContent = text;
    return button;
}

function renderClock() {
    const seconds = progress?.seconds ?? 0;
    clock.textContent = [Math.floor(seconds / 60), seconds % 60]
        .map(part => String(part).padStart(2, '0')).join(':');
    clock.dateTime = 'PT' + seconds + 'S';
}

function notice(text = '') {
    status.textContent = text;
}

async function request(data) {
    const response = await fetch('./oyun-api.php', {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data),
    });
    const result = await response.json();
    if (!response.ok && response.status !== 409) throw new Error(result.error || 'Oyun açılamadı.');
    return result;
}

function updateStats(result) {
    const { clean, assisted, streak } = result.stats;
    byId('stats').textContent = `İpucusuz: ${clean} · İpuçlu: ${assisted} · Günlük seri: ${streak}`;

}

function updateRun(run) {
    progress = { ...run, started: run.seconds > 0 || Object.keys(run.letters).length > 0 };
    renderClock();
}

function applyFeedback(result) {
    const stillSame = pos => result.run.letters[pos] &&
        result.run.letters[pos] === progress.letters[pos];
    checks = new Set((result.wrong ?? []).filter(stillSame));
    correct = new Set((result.correct ?? []).filter(stillSame));
}

function submit(action = 'save', extra = {}) {
    clearTimeout(saveTimer);
    queued = queued.catch(() => {}).then(async () => {
        if (!server || !puzzle || (action === 'save' && !pending)) return;
        const revision = edit;
        const preference = checkPreference;
        const automatic = autoCheck.checked;
        const submitted = { ...progress.letters };
        const result = await request({ action, id: server.id, token: server.token, autoCheck: automatic && action !== 'check',
            revision: server.run.revision, letters: submitted, ...extra });
        if (!result.run) throw new Error(result.error || 'İşlem tamamlanamadı.');
        server = result;
        updateStats(result);
        if (revision === edit || result.error || result.run.finish) {
            pending = false;
            const alreadySolved = isSolved();
            if (!result.error && action === 'reset') analyticsRun = {};
            updateRun(result.run);
            if (!result.error && !alreadySolved && result.run.finish) trackGame(analyticsRun, 'win', true);
            if (result.error) undoStack = [];
        }
        if (!result.error && (action === 'check' || (automatic && preference === checkPreference))) {
            applyFeedback(result);
        } else {
            for (const pos of [...checks, ...correct]) {
                if (action === 'reset' || result.error || progress.letters[pos] !== submitted[pos]) {
                    checks.delete(pos);
                    correct.delete(pos);
                }
            }
        }
        repaint();
        if (result.error) notice(result.error);
        else if (result.run.finish) notice('Bulmacayı tamamladın!');
        else if (action === 'check') {
            const filled = Object.keys(progress.letters).length;
            notice(checks.size ? checks.size + ' harf uyuşmuyor.' : !filled ? 'Tahta henüz boş.' : 'Yazdığın harfler doğru.');
        } else if (action === 'letter' || action === 'word') notice('İpucu işlendi.');
        else if (action === 'save' && !pending && Object.keys(progress.letters).length === grid.positions.length) {
            notice(automatic ? 'Tüm hücreler dolu. Bazı harfler uyuşmuyor.' : 'Tüm hücreler dolu. İşaretlemek için Tahtayı kontrol et düğmesini kullan.');
        } else if (action === 'reset') {
            undoStack = [];
            select(grid.order[0].id, undefined, true, true);
            notice('Yazdığın harfler temizlendi.');
        }
    }).catch(error => {
        notice(error.message || 'Kayıt bağlantısı kesildi.');
        throw error;
    });
    return queued;
}

function save() {
    edit++;
    pending = true;
    clearTimeout(saveTimer);
    saveTimer = setTimeout(() => submit().catch(() => {}), 450);
}

window.addEventListener('pagehide', () => {
    if (!pending || !server || requestBusy) return;
    fetch('./oyun-api.php', { method: 'POST', keepalive: true,
        headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'save',
            id: server.id, token: server.token, revision: server.run.revision, letters: progress.letters })
    }).catch(() => {});
});

function wordName(entry) {
    return directions[entry.direction].label + ', ' + entry.positions.length + ' harf: ' + entry.clue;
}

function setPosition(tile, row, col, height = 1, width = 1) {
    tile.style.gridRow = (row + 1) + ' / span ' + height;
    tile.style.gridColumn = (col + 1) + ' / span ' + width;
}

function makeClue(entry, split = false) {
    const button = makeButton('', entry.image ? 'photo-button' : 'clue-button');
    button.setAttribute('aria-label', wordName(entry));
    button.title = wordName(entry);
    if (entry.image) {
        const image = document.createElement('img');
        image.src = photoSources[entry.image];
        image.alt = '';
        button.append(image);
    } else {
        const caption = document.createElement('span');
        caption.className = 'clue-caption';
        caption.textContent = entry.short;
        button.append(caption);
        if (split) {
            button.classList.add('split');
            const arrow = document.createElement('span');
            arrow.className = 'clue-axis';
            arrow.setAttribute('aria-hidden', 'true');
            arrow.textContent = clueArrow(entry);
            button.append(arrow);
        }
    }
    button.addEventListener('click', () => select(entry.id, undefined, true));
    clues.set(entry.id, button);
    return button;
}

function makeLetter(data, pos) {
    const button = makeButton('', 'letter');
    const value = document.createElement('span');
    value.className = 'letter-value';
    button.append(value);
    const sides = new Map();
    for (const id of data.starts) {
        const entry = grid.entries[id];
        const fromLeft = (entry.direction === 'a') !== entry.bent;
        const side = fromLeft ? 'from-left' : 'from-top';
        const arrow = document.createElement('span');
        arrow.className = 'start ' + side;
        if (sides.has(side)) {
            sides.get(side).classList.add('paired');
            arrow.classList.add('paired', 'offset');
        }
        sides.set(side, arrow);
        arrow.dataset.arrow = (entry.bent ? 'bend-' : '') + entry.direction;
        arrow.setAttribute('aria-hidden', 'true');
        button.append(arrow);
    }
    button.addEventListener('click', () => {
        const other = active === data.words[0] ? data.words[1] : data.words[0];
        const id = selected === pos && other !== undefined
            ? other : data.words.includes(active) ? active : data.words[0];
        select(id, pos, true);
    });
    letters.set(pos, { button, value });
    return button;
}

function renderGrid() {
    letters = new Map();
    clues = new Map();
    board.style.setProperty('--cols', puzzle.width);
    board.style.setProperty('--rows', puzzle.height);
    const fragment = document.createDocumentFragment();
    for (const [pos, data] of grid.cells.entries()) {
        if (data.photo || !data.solution && !data.clues.length) continue;
        const row = Math.floor(pos / puzzle.width);
        const col = pos % puzzle.width;
        const tile = document.createElement('div');
        tile.className = 'cengel-cell';
        tile.classList.toggle('last-col', col === puzzle.width - 1);
        tile.classList.toggle('last-row', row === puzzle.height - 1);
        setPosition(tile, row, col);
        if (data.solution) {
            const right = col + 1 < puzzle.width ? grid.cells[pos + 1] : null;
            const below = grid.cells[pos + puzzle.width];
            if (right?.solution && !right.words.some(id => data.words.includes(id))) tile.classList.add('wall-right');
            if (below?.solution && !below.words.some(id => data.words.includes(id))) tile.classList.add('wall-bottom');
            tile.append(makeLetter(data, pos));
        } else {
            for (const id of data.clues.slice().sort((a, b) => grid.entries[a].direction.localeCompare(grid.entries[b].direction))) {
                tile.append(makeClue(grid.entries[id], data.clues.length === 2));
            }
        }
        fragment.append(tile);
    }
    if (grid.photo) {
        const { row, col, height, width } = grid.photo;
        const tile = document.createElement('div');
        tile.className = 'cengel-cell photo-cell';
        setPosition(tile, row, col, height, width);
        tile.append(makeClue(grid.entries.find(entry => entry.image)));
        fragment.append(tile);
    }
    board.replaceChildren(fragment);
    fitClues();

    const listItems = grid.order.map(entry => {
        const item = document.createElement('li');
        const button = makeButton(clueArrow(entry) + ' ' + entry.clue);
        button.setAttribute('aria-label', wordName(entry));
        button.addEventListener('click', () => select(entry.id, undefined, true, true));
        item.append(button);
        return item;
    });
    byId('clue-list').replaceChildren(...listItems);
}

function fitClues() {
    for (const button of clues.values()) {
        const caption = button.querySelector('.clue-caption');
        if (!caption) continue;
        caption.style.fontSize = '';
        let size = parseFloat(getComputedStyle(caption).fontSize);
        while (size > 4 && (caption.getBoundingClientRect().height > button.clientHeight - 2 ||
            caption.scrollWidth > caption.clientWidth)) {
            size -= .25;
            caption.style.fontSize = size + 'px';
        }
    }
}

new ResizeObserver(fitClues).observe(board);

function revealSelection() {
    const button = letters.get(selected)?.button;
    if (!button) return;
    const box = button.getBoundingClientRect();
    const area = viewport.getBoundingClientRect();
    if (viewport.classList.contains('is-zoomed')) {
        if (box.left < area.left || box.right > area.right) viewport.scrollLeft += box.left - area.left - (area.width - box.width) / 2;
        if (box.top < area.top || box.bottom > area.bottom) viewport.scrollTop += box.top - area.top - (area.height - box.height) / 2;
    }
}

function isSolved() {
    return Boolean(progress.finish);
}

function repaint() {
    const entry = grid.entries[active];
    const wordPositions = new Set(entry.positions);
    const solved = isSolved();
    for (const [pos, { button, value }] of letters) {
        const letter = progress.letters[pos] || '';
        value.textContent = letter;
        button.tabIndex = pos === selected ? 0 : -1;
        button.classList.toggle('in-word', wordPositions.has(pos));
        button.classList.toggle('selected', pos === selected);
        button.classList.toggle('wrong', checks.has(pos));
        button.classList.toggle('correct', correct.has(pos));
        button.classList.toggle('revealed', progress.revealed.includes(pos));
        const row = Math.floor(pos / puzzle.width) + 1;
        const col = pos % puzzle.width + 1;
        button.setAttribute('aria-label', row + '. satır, ' + col + '. sütun, ' + (letter || 'Boş') +
            (checks.has(pos) ? ', hatalı' : correct.has(pos) ? ', doğru' : ''));
    }
    for (const [id, button] of clues) {
        button.tabIndex = -1;
        button.classList.toggle('current', id === active);
    }
    if (lastClue !== active) {
        clueUI.direction.textContent = clueArrow(entry);
        clueUI.meta.textContent = directions[entry.direction].label + ' · ' + entry.positions.length + ' harf';
        clueUI.text.textContent = entry.clue;
        lastClue = active;
    }
    clueUI.toggle.hidden = grid.cells[selected].words.length < 2;
    const filled = Object.keys(progress.letters).length;
    byId('progress-text').textContent = filled + ' / ' + grid.positions.length + ' harf' + (solved ? ' · Çözüldü' : '');
    byId('hint-count').textContent = progress.hints ? 'Açılan harf: ' + progress.hints : 'Henüz harf açılmadı';
    tools.hint.disabled = solved || offline;
    tools.check.disabled = solved || offline;
    byId('word-hint').disabled = solved || offline;
    sharing.hidden = !solved;
    tools.undo.disabled = !undoStack.length;
    tools.reset.disabled = solved || !filled;
}

function select(id, position, focus = false, revealBoard = false) {
    const entry = grid.entries[id];
    active = id;
    selected = position ?? entry.positions.find(pos => !progress.letters[pos]) ?? entry.positions[0];
    repaint();
    if (focus) letters.get(selected).button.focus({ preventScroll: true });
    revealSelection();
    if (revealBoard) viewport.scrollIntoView({ block: 'nearest' });
}

function changeDirection() {
    const other = grid.cells[selected].words.find(id => id !== active);
    if (other !== undefined) select(other, selected, true);
}

function stepWord(delta = 1, preferOpen = false) {
    const start = grid.order.findIndex(entry => entry.id === active);
    const next = Array.from({ length: grid.order.length }, (_, i) =>
        grid.order[(start + (i + 1) * delta + grid.order.length) % grid.order.length]);
    const entry = (preferOpen && next.find(item => item.positions.some(pos => !progress.letters[pos]))) || next[0];
    select(entry.id, undefined, true);
}

function move(row, col) {
    let r = Math.floor(selected / puzzle.width);
    let c = selected % puzzle.width;
    for (;;) {
        r += row;
        c += col;
        if (r < 0 || c < 0 || r >= puzzle.height || c >= puzzle.width) return;
        const pos = r * puzzle.width + c;
        const words = grid.cells[pos].words;
        if (!words.length) continue;
        const direction = row ? 'd' : 'a';
        const matching = words.find(id => grid.entries[id].direction === direction);
        select(words.includes(active) ? active : matching ?? words[0], pos, true);
        return;
    }
}

function snapshot() {
    undoStack.push({ letters: { ...progress.letters }, active, selected });
    if (undoStack.length > 75) undoStack.shift();
}

function change(pos, value) {
    if (progress.revealed.includes(pos) || (progress.letters[pos] || '') === value) return;
    snapshot();
    trackGame(analyticsRun, '', progress.started);
    progress.started = true;
    if (value) progress.letters[pos] = value;
    else delete progress.letters[pos];
    progress.revealed = progress.revealed.filter(item => item !== pos);
    checks.delete(pos);
    correct.delete(pos);
    save();
}

function validateCompletion() {
    if (isSolved()) notice('Bulmacayı tamamladın!');
    else if (Object.keys(progress.letters).length === grid.positions.length) notice('Tüm kutular dolu. Sonuç sunucuda kontrol ediliyor.');
    else notice();
}

function type(value) {
    if (offline || switching || requestBusy || isSolved()) return;
    change(selected, value);
    const positions = grid.entries[active].positions;
    const next = positions[positions.indexOf(selected) + 1];
    if (isSolved()) repaint();
    else if (next !== undefined) select(active, next, true);
    else stepWord(1, true);
    validateCompletion();
}

function erase() {
    if (offline || switching || requestBusy || isSolved()) return;
    const positions = grid.entries[active].positions;
    const pos = progress.letters[selected] ? selected : positions[positions.indexOf(selected) - 1] ?? selected;
    change(pos, '');
    select(active, pos, true);
    notice();
}

const monthLabel = new Intl.DateTimeFormat('tr-TR', { month: 'long', timeZone: 'UTC' });
const dateLabel = new Intl.DateTimeFormat('tr-TR', { dateStyle: 'medium', timeZone: 'UTC' });
function options(select, values, preferred, label = value => value) {
    select.replaceChildren(...values.map(value => new Option(label(value), value)));
    if (values.includes(preferred)) select.value = preferred;
    select.disabled = !values.length;
}

function archiveOptions(preferred, selectedYear, selectedMonth) {
    const available = [...(server?.archive ?? [])].reverse();
    options(year, [...new Set(available.map(date => date.slice(0, 4)))], selectedYear ?? preferred?.slice(0, 4));
    const months = available.filter(date => date.startsWith(year.value + '-'));
    options(month, [...new Set(months.map(date => date.slice(5, 7)))], selectedMonth ?? preferred?.slice(5, 7),
        value => monthLabel.format(new Date(`2000-${value}-01T00:00:00Z`)));
    const dates = months.filter(date => date.startsWith(`${year.value}-${month.value}-`));
    options(calendar, dates, preferred, value => dateLabel.format(new Date(value + 'T00:00:00Z')));
    if (!dates.includes(preferred) && dates.length) {
        calendar.prepend(new Option('Tarih seç', ''));
        calendar.value = '';
    }
}

let analyticsRun = {};
async function load(id) {
    analyticsRun = {};
    if (switching) return;
    switching = true;
    try {
        if (pending) await submit();
        const preference = checkPreference;
        const result = await request({ action: 'state', autoCheck: autoCheck.checked, ...(id ? { id } : {}) });
        server = result;
        if (requestedDate || id || location.search) {
            const url = new URL(location.href);
            if (id) url.searchParams.set('tarih', id);
            else url.searchParams.delete('tarih');
            history.replaceState(null, '', url);
        }
        archiveOptions(result.id);
        updateStats(result);
        byId('cengel-board').closest('section').hidden = !result.board;
        document.querySelector('.cengel-tools').hidden = !result.board;
        byId('clue-details').hidden = !result.board;
        autoCheck.disabled = !result.board;
        if (!result.board) {
            puzzle = grid = progress = undefined;
            sharing.hidden = true;
            byId('share-text').hidden = true;
            byId('clue-list').replaceChildren();
            notice('Bugün için hazır bulmaca yok. Arşivden bir tarih seçebilirsin.');
            return;
        }
        const { board: publicBoard } = result;
        puzzle = { ...publicBoard, entries: publicBoard.entries.map(([r, c, axis, length, ...clue]) =>
            [r, c, axis, 'A'.repeat(length), ...clue]) };
        grid = gridFor(puzzle);
        undoStack = [];
        checks.clear();
        correct.clear();
        lastClue = undefined;
        viewport.scrollTo(0, 0);
        updateRun(result.run);
        if (preference === checkPreference && autoCheck.checked) applyFeedback(result);
        renderGrid();
        select(grid.order[0].id);
        notice();
    } catch (error) {
        if (server) archiveOptions(server.id);
        notice(error.message || 'Oyun açılamadı.');
    } finally {
        switching = false;
    }
}

const requestedDate = new URLSearchParams(location.search).get('tarih');
load(requestedDate || undefined);
today.addEventListener('click', () => load());
year.addEventListener('change', () => archiveOptions('', year.value));
month.addEventListener('change', () => archiveOptions('', year.value, month.value));
calendar.addEventListener('change', () => { if (calendar.value) load(calendar.value); });
sharing.addEventListener('click', async () => {
    if (!progress?.finish) return;
    const result = `Atış Ajans Oyun · Çengel Bulmaca 13×13\n${server.id} · ${clock.textContent} · ${progress.hints ? 'İpuçlu' : 'İpucusuz'}\nhttps://baturayatis.github.io/cengel-bulmaca/`;
    try {
        await navigator.clipboard.writeText(result);
        notice('Sonuç kopyalandı.');
    } catch {
        const field = byId('share-text');
        field.hidden = false;
        field.value = result;
        field.select();
    }
});

clueUI.toggle.addEventListener('click', changeDirection);
byId('zoom').addEventListener('click', event => {
    const enlarged = viewport.classList.toggle('is-zoomed');
    event.currentTarget.setAttribute('aria-pressed', String(enlarged));
    event.currentTarget.textContent = enlarged ? 'Küçült' : 'Büyüt';
    if (enlarged) requestAnimationFrame(revealSelection);
});

const controlled = (action, extra) => {
    if (!puzzle || offline || switching || requestBusy || isSolved()) return;
    requestBusy = true;
    submit(action, extra).catch(() => {}).finally(() => { requestBusy = false; });
};
function refreshFeedback() {
    const id = server?.id;
    const preference = checkPreference;
    if (!puzzle || !autoCheck.checked) return;
    queued = queued.catch(() => {}).then(async () => {
        if (id !== server?.id || preference !== checkPreference || pending || switching) return;
        const result = await request({ action: 'state', id, autoCheck: true });
        if (id !== server?.id || preference !== checkPreference || result.run?.revision !== server.run.revision) return;
        applyFeedback(result);
        repaint();
    }).catch(error => notice(error.message));
}

autoCheck.addEventListener('change', () => {
    checkPreference++;
    try { localStorage.setItem(preferenceKey, autoCheck.checked ? 'on' : 'off'); } catch {}
    checks.clear();
    correct.clear();
    if (puzzle) repaint();
    refreshFeedback();
});

tools.check.addEventListener('click', () => controlled('check', { scope: 'board' }));
tools.hint.addEventListener('click', () => controlled('letter', { entry: active, pos: selected }));
byId('word-hint').addEventListener('click', () => controlled('word', { entry: active }));

function undo() {
    const previous = undoStack.pop();
    if (!previous || switching || requestBusy || isSolved()) return;
    progress.letters = previous.letters;
    for (const pos of progress.revealed) progress.letters[pos] = server.run.letters[pos];
    checks.clear();
    correct.clear();
    save();
    select(previous.active, previous.selected, true);
    notice('Son değişiklik geri alındı.');
}

tools.undo.addEventListener('click', undo);
tools.reset.addEventListener('click', () => { if (!puzzle || switching) return; reset.returnValue = 'cancel'; reset.showModal(); });
reset.addEventListener('close', () => {
    if (reset.returnValue === 'reset') controlled('reset');
});

const keyboard = byId('keyboard');
for (const characters of ['ERTYUIOPĞÜ', 'ASDFGHJKLŞİ', 'ZCVBNMÖÇ']) {
    const row = document.createElement('div');
    row.className = 'cengel-keyrow';
    if (characters.startsWith('Z')) {
        const next = makeButton('Sonraki', 'wide-key');
        next.addEventListener('click', () => puzzle && stepWord());
        row.append(next);
    }
    for (const letter of characters) {
        const button = makeButton(letter);
        button.addEventListener('click', () => puzzle && type(letter));
        row.append(button);
    }
    if (characters.startsWith('Z')) {
        const back = makeButton('Sil', 'wide-key');
        back.addEventListener('click', () => puzzle && erase());
        row.append(back);
    }
    keyboard.append(row);
}

board.addEventListener('keydown', event => {
    if (!puzzle || event.isComposing || event.altKey) return;
    const moves = { ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1] };
    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'z') {
        event.preventDefault();
        undo();
        return;
    }
    if (event.ctrlKey || event.metaKey) return;
    const value = normalLetter(event.key);
    if (!moves[event.key] && !value && !['Backspace', 'Delete', 'Enter', ' '].includes(event.key)) return;
    event.preventDefault();
    if (moves[event.key]) move(...moves[event.key]);
    else if (value) type(value);
    else if (event.key === 'Enter') stepWord(event.shiftKey ? -1 : 1);
    else if (event.key === ' ') changeDirection();
    else erase();
});

setInterval(() => {
    if (!server) return;
    if (!switching && Date.now() >= Math.max(nextCalendarCheck, server.nextDay * 1000)) {
        nextCalendarCheck = Date.now() + 30000;
        if (server.id === server.today) load();
        else request({ action: 'archive' }).then(result => {
            if (switching || !server || result.today < server.today) return;
            server = { ...server, today: result.today, archive: result.archive, nextDay: result.nextDay };
            archiveOptions(server.id);
            updateStats(result);
        }).catch(() => {});
    }
    if (!progress) return;
    if (document.hidden || isSolved() || !progress.started) return;
    progress.seconds++;
    renderClock();
}, 1000);

document.addEventListener('visibilitychange', () => {
    if (document.hidden && pending) submit().catch(() => {});
});
