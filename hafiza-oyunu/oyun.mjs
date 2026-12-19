import { trackGame } from '/assets/portal-analytics.mjs';
import { dayKey, flip, levels, newGame, validGame } from './model.mjs';
import { backArt, cardArt } from './art.mjs';

const byId = id => document.getElementById(id);
const board = byId('cards');
const levelSelect = byId('level');
const packSelect = byId('pack');
const status = byId('status');
const soundButton = byId('sound');
const modeButtons = [...document.querySelectorAll('[data-mode]')];
const prefix = 'atis-oyun:hafiza:v1:';

function read(key) {
    try { return JSON.parse(localStorage.getItem(prefix + key)); } catch { return null; }
}

function write(key, value) {
    try { localStorage.setItem(prefix + key, JSON.stringify(value)); } catch {}
}

const settings = read('settings');
let level = Object.hasOwn(levels, settings?.level) ? settings.level : 'easy';
let pack = [...packSelect.options].some(option => option.value === settings?.pack) ? settings.pack : 'fruit';
let mode = settings?.mode === 'endless' ? 'endless' : 'daily';
let sound = settings?.sound === true;
let day, game, records, cards, key;
let mismatchTimer, clockStart = null, audio;
let lastSaved = 0;

const formatTime = milliseconds => {
    const seconds = Math.floor(milliseconds / 1000);
    return Math.floor(seconds / 60) + ':' + String(seconds % 60).padStart(2, '0');
};
const finished = () => game.matched.length === game.deck.length;
const elapsed = () => game.elapsed + (clockStart === null ? 0 : performance.now() - clockStart);

function pauseClock() {
    game.elapsed = elapsed();
    clockStart = null;
}

function save() {
    lastSaved = performance.now();
    write(key, { day, game: { ...game, elapsed: elapsed() }, records });
}

function saveSettings() {
    write('settings', { level, pack, mode, sound });
}

function updateTime() {
    byId('elapsed').textContent = formatTime(elapsed());
}

function render() {
    cards.forEach(({ button, label }, index) => {
        const matched = game.matched.includes(index);
        const open = game.open.includes(index);
        const face = matched ? 'matched' : open ? 'open' : '';
        if (face) button.dataset.face = face;
        else delete button.dataset.face;
        button.setAttribute('aria-label', `Kart ${index + 1}, ${face ? label : 'kapalı'}${matched ? ', eşleşti' : ''}`);
        button.setAttribute('aria-disabled', String(Boolean(face) || game.open.length === 2));
    });
    byId('moves').textContent = game.moves;
    byId('pairs').textContent = `${game.matched.length / 2} / ${levels[level]}`;
    updateTime();
}

function buildBoard() {
    board.dataset.level = level;
    cards = game.deck.map((symbol, index) => {
        const { label, svg } = cardArt(pack, symbol);
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'memory-card';
        button.innerHTML = `<span class="memory-card-inner"><span class="memory-face memory-back">${backArt}</span><span class="memory-face memory-front">${svg}</span></span>`;
        button.addEventListener('click', () => choose(index));
        return { button, label };
    });
    board.replaceChildren(...cards.map(card => card.button));
}

function load(restart = false) {
    if (game) {
        pauseClock();
        save();
    }
    clearTimeout(mismatchTimer);
    day = mode === 'daily' ? dayKey() : null;
    key = [mode, level, pack].join(':');
    const saved = read(key);
    records = saved?.records ?? { wins: 0, bestMoves: null, bestTime: null };
    const canResume = saved?.day === day && validGame(saved.game, levels[level]);
    game = !restart && canResume ? saved.game :
        newGame(levels[level], day ? `${day}:${level}:${pack}` : null, canResume ? saved.game.deck : null);
    if (game.open.length === 2) game.open = [];

    levelSelect.value = level;
    packSelect.value = pack;
    soundButton.setAttribute('aria-pressed', String(sound));
    modeButtons.forEach(button => button.setAttribute('aria-pressed', String(button.dataset.mode === mode)));
    buildBoard();
    render();
    status.textContent = finished() ? 'Tüm çiftleri buldun!' :
        game.open.length || game.moves ? 'Oyunun kaldığı yerden devam ediyor.' : 'İlk kartını seç.';
    saveSettings();
    save();
}

function rollDay() {
    if (mode === 'daily' && day !== dayKey()) {
        load();
        status.textContent = 'Yeni günün kartları hazır.';
        return true;
    }
    return false;
}

function playSound(event) {
    if (!sound) return;
    const Audio = window.AudioContext || window.webkitAudioContext;
    if (!Audio) return;
    try {
        audio ??= new Audio();
        audio.resume().catch(() => {});
        const notes = { open: [440], miss: [240], match: [523, 659], win: [523, 659, 784] }[event];
        notes.forEach((frequency, index) => {
            const start = audio.currentTime + index * .095;
            const oscillator = audio.createOscillator();
            const volume = audio.createGain();
            oscillator.frequency.value = frequency;
            volume.gain.setValueAtTime(.0001, start);
            volume.gain.exponentialRampToValueAtTime(.08, start + .012);
            volume.gain.exponentialRampToValueAtTime(.0001, start + .13);
            oscillator.connect(volume);
            volume.connect(audio.destination);
            oscillator.start(start);
            oscillator.stop(start + .14);
        });
    } catch {}
}

function choose(index) {
    if (rollDay()) {
        cards[index].button.focus();
        return;
    }
    const resumed = Boolean(game.moves || game.open.length);
    const result = flip(game, index);
    if (!result) return;
    trackGame(game, result === 'win' ? 'win' : '', resumed);
    clockStart ??= performance.now();
    playSound(result);
    if (result === 'win') {
        pauseClock();
        records.wins++;
        records.bestMoves = Math.min(records.bestMoves ?? Infinity, game.moves);
        records.bestTime = Math.min(records.bestTime ?? Infinity, game.elapsed);
    }
    status.textContent = {
        open: `${cards[index].label}. Eşini bulmak için bir kart daha seç.`,
        miss: `Kartlar farklı. ${cards[game.open[0]]?.label ?? ''} ve ${cards[index].label}.`,
        match: `Eşleşti. ${cards[index].label}.`,
        win: `Tüm çiftleri ${game.moves} hamlede ve ${formatTime(game.elapsed)} sürede buldun!`
    }[result];
    if (result === 'miss') {
        mismatchTimer = setTimeout(() => {
            game.open = [];
            render();
            save();
        }, 780);
    }
    render();
    save();
}

modeButtons.forEach(button => button.addEventListener('click', () => {
    if (mode === button.dataset.mode) return;
    mode = button.dataset.mode;
    load();
}));
levelSelect.addEventListener('change', () => { level = levelSelect.value; load(); });
packSelect.addEventListener('change', () => { pack = packSelect.value; load(); });
byId('restart').addEventListener('click', () => load(true));
soundButton.addEventListener('click', () => {
    sound = !sound;
    soundButton.setAttribute('aria-pressed', String(sound));
    saveSettings();
    if (sound) playSound('match');
});
byId('stats').addEventListener('click', () => {
    rollDay();
    const modeLabel = mode === 'daily' ? 'Günlük' : 'Sınırsız';
    byId('stats-filter').textContent = [modeLabel, levelSelect.selectedOptions[0].text, packSelect.selectedOptions[0].text].join(' / ');
    byId('wins').textContent = records.wins;
    byId('best-moves').textContent = records.bestMoves ?? '—';
    byId('best-time').textContent = records.bestTime === null ? '—' : formatTime(records.bestTime);
    byId('statistics').showModal();
});
document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
        pauseClock();
        save();
    } else if (!rollDay() && !finished() && (game.open.length || game.moves)) {
        clockStart = performance.now();
    }
});
addEventListener('pagehide', () => { pauseClock(); save(); });

load();
let lastDayCheck = performance.now();
setInterval(() => {
    if (document.hidden) return;
    const now = performance.now();
    if (now - lastDayCheck >= 10000) {
        lastDayCheck = now;
        rollDay();
    }
    if (clockStart === null) return;
    updateTime();
    if (now - lastSaved >= 1000) save();
}, 250);
