// Çengel Bulmaca – tarayıcı içinde çalışan oyun motoru.
// Eskiden sunucudaki oyun-api.php + engine.php'nin yaptığı işi yapar; ilerleme localStorage'da tutulur.
// Takvimdeki hazır bulmacalar bitince, serbest bulmacalar ve eski bulmacalar sırayla yeni günlere dağıtılır.

const STORE = 'atis.cengel.yerel-v1';
const DAY = 86_400_000;
const LETTER = /^[ABCÇDEFGĞHIİJKLMNOÖPRSŞTUÜVYZ]$/u;
const istanbulDay = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Europe/Istanbul', year: 'numeric', month: '2-digit', day: '2-digit'
});
const dayNum = id => Date.parse(id + 'T00:00:00Z') / DAY;
const idOf = n => new Date(n * DAY).toISOString().slice(0, 10);

let dataPromise;
function loadData() {
    dataPromise ??= Promise.all([
        fetch('./data/takvim.json').then(r => r.json()),
        fetch('./data/serbest.json').then(r => r.json())
    ]).then(([calendar, free]) => {
        calendar.sort((a, b) => a.date.localeCompare(b.date));
        return { calendar, extra: [...free, ...calendar], first: calendar[0].date, last: calendar[calendar.length - 1].date };
    });
    return dataPromise;
}

function boardFor(data, id) {
    if (id < data.first) return null;
    if (id <= data.last) {
        const found = data.calendar.find(b => b.date === id);
        return found ? { ...found } : null;
    }
    const index = dayNum(id) - dayNum(data.last) - 1;
    return { ...data.extra[index % data.extra.length], date: id };
}

function archiveDates(data, today) {
    const dates = data.calendar.map(b => b.date).filter(d => d <= today);
    for (let n = dayNum(data.last) + 1; n <= dayNum(today); n++) dates.push(idOf(n));
    return dates;
}

function boardDetails(board) {
    const solution = {}, words = {}, entries = [];
    board.entries.forEach(([r, c, direction, answer, short, clue, image, bent], id) => {
        const letters = Array.from(answer);
        const step = direction === 'a' ? 1 : board.width;
        const first = r * board.width + c + (bent ? Math.trunc(board.width / step) : step);
        letters.forEach((letter, n) => {
            const pos = first + n * step;
            solution[pos] = letter;
            (words[id] ||= []).push(pos);
        });
        entries.push([r, c, direction, letters.length, short, clue, image, bent]);
    });
    return [{ ...board, entries }, solution, words];
}

const newRun = () => ({ letters: {}, revealed: [], hints: 0, start: null, finish: null, revision: 0, checks: {} });

function stats(runs, today) {
    let clean = 0, assisted = 0;
    const dates = new Set();
    for (const [id, run] of Object.entries(runs)) {
        if (!run.finish) continue;
        if (run.hints) assisted++;
        else {
            clean++;
            if (/^\d{4}-\d{2}-\d{2}$/.test(id) && run.finishDay === id) dates.add(id);
        }
    }
    let n = dayNum(today);
    if (!dates.has(today)) n--;
    let streak = 0;
    while (dates.has(idOf(n))) { streak++; n--; }
    return { clean, assisted, streak };
}

function readRuns() {
    try { return JSON.parse(localStorage.getItem(STORE))?.runs || {}; } catch { return {}; }
}
function writeRuns(runs) {
    try { localStorage.setItem(STORE, JSON.stringify({ runs })); } catch {}
}

export async function localApi(input = {}) {
    const reply = (data, status = 200) => ({ ok: status >= 200 && status < 300, status, data });
    const action = input.action;
    if (!['state', 'save', 'check', 'letter', 'word', 'reset', 'archive'].includes(action)) {
        return reply({ error: 'Geçersiz işlem.' }, 400);
    }
    let data;
    try { data = await loadData(); } catch { return reply({ error: 'Oyun şu anda açılamıyor.' }, 503); }

    const now = Math.floor(Date.now() / 1000);
    const parts = Object.fromEntries(istanbulDay.formatToParts(new Date()).map(p => [p.type, p.value]));
    const today = `${parts.year}-${parts.month}-${parts.day}`;
    const nextDay = Math.floor((Date.parse(today + 'T00:00:00+03:00') + DAY) / 1000);
    const runs = readRuns();
    const availability = { today, archive: archiveDates(data, today), nextDay };
    const id = input.id ?? today;
    const todayBoard = boardFor(data, today);

    if (action === 'archive' || (action === 'state' && id === today && !todayBoard)) {
        return reply({ ...availability, id: today, board: null, stats: stats(runs, today) });
    }
    if (typeof id !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(id)) return reply({ error: 'Geçersiz tarih.' }, 400);
    const selected = id <= today ? boardFor(data, id) : null;
    if (!selected) return reply({ error: 'Bu tarihte yayımlanmış bulmaca yok.' }, 404);

    const token = id;
    const [board, solution, words] = boardDetails(selected);
    runs[token] ??= newRun();
    let run = runs[token];
    const autoCheck = input.autoCheck === true;
    const solutionCount = Object.keys(solution).length;

    const respond = (error = null, code = 200, wrong = [], correct = []) => {
        if (autoCheck && error === null) {
            correct = []; wrong = [];
            for (const [pos, letter] of Object.entries(run.letters)) {
                if (!(pos in solution)) continue;
                (letter === solution[pos] ? correct : wrong).push(Number(pos));
            }
        }
        runs[token] = run;
        writeRuns(runs);
        const view = { ...run, letters: { ...run.letters } };
        view.seconds = run.start ? Math.max(0, (run.finish ?? Math.floor(Date.now() / 1000)) - run.start) : 0;
        delete view.start; delete view.finishDay; delete view.checks;
        view.finish = Boolean(view.finish);
        const result = { ...availability, id, token, run: view, stats: stats(runs, today), wrong, correct, error };
        if (action === 'state') result.board = board;
        return reply(result, code);
    };

    if (action === 'state') return respond();
    if (input.token !== token || input.revision !== run.revision) return respond('Oyun başka bir sekmede değişti.', 409);
    if (run.finish) return respond();
    if (action === 'reset') {
        run = { ...newRun(), hints: run.hints, start: run.start, revision: run.revision + 1, checks: run.checks || {} };
        return respond();
    }

    const raw = input.letters;
    if (!raw || typeof raw !== 'object' || Object.keys(raw).length > solutionCount) return respond('Harfler geçersiz.', 422);
    const submitted = {};
    for (const [key, letter] of Object.entries(raw)) {
        const pos = Number(key);
        if (!Number.isInteger(pos) || !(pos in solution) || typeof letter !== 'string' || !LETTER.test(letter)) {
            return respond('Harfler geçersiz.', 422);
        }
        submitted[pos] = letter;
    }
    const entry = input.entry;
    const wholeBoard = action === 'check' && input.scope === 'board';
    if (action !== 'save' && !wholeBoard && (!Number.isInteger(entry) || !words[entry])) return respond('Soru geçersiz.', 422);
    if (action === 'letter' && !words[entry].includes(input.pos)) return respond('Hücre geçersiz.', 422);
    for (const pos of run.revealed) submitted[pos] = solution[pos];
    if (Object.keys(submitted).length) run.start ??= now;

    let wrong = [], correct = [];
    if (action === 'check') {
        const checkKey = wholeBoard ? 'board' : entry;
        run.checks ||= {};
        if ((run.checks[checkKey] ?? 0) >= 8) {
            return respond(wholeBoard ? 'Tahta için kontrol sınırına ulaştın.' : 'Bu soru için kontrol sınırına ulaştın.', 422);
        }
        run.checks[checkKey] = (run.checks[checkKey] ?? 0) + 1;
        const positions = wholeBoard ? Object.keys(submitted).map(Number) : words[entry];
        for (const pos of positions) {
            if (!(pos in submitted)) continue;
            (submitted[pos] === solution[pos] ? correct : wrong).push(pos);
        }
    }
    if (action === 'letter' || action === 'word') {
        const positions = action === 'letter' ? [input.pos] : words[entry];
        for (const pos of positions) {
            if (submitted[pos] === solution[pos]) continue;
            submitted[pos] = solution[pos];
            run.revealed.push(pos);
            run.hints++;
            run.start ??= now;
        }
    }
    run.letters = submitted;
    run.revision++;
    const filled = Object.keys(submitted).length === solutionCount;
    if (filled && !wrong.length && Object.keys(solution).every(pos => submitted[pos] === solution[pos])) {
        run.finish = now;
        run.finishDay = today;
    }
    return respond(null, 200, wrong, correct);
}
