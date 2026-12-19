// Kelime Tahmin – tarayıcı içinde çalışan oyun motoru.
// Eskiden sunucudaki oyun-api.php'nin yaptığı işi yapar; durum localStorage'da tutulur.
import { feedback } from './client.mjs';

const STORE = 'atis-oyun:kelime-tahmin:yerel-v1';
const lower = word => word.normalize('NFC').toLocaleLowerCase('tr-TR');
const turkishWord = /^[abcçdefgğhıijklmnoöprsştuüvyz]{5}$/u;
const istanbulDay = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Europe/Istanbul', year: 'numeric', month: '2-digit', day: '2-digit'
});

let dataPromise;
function loadData() {
    dataPromise ??= Promise.all([
        fetch('./data/calendar.json').then(r => r.json()),
        fetch('./data/endless.txt').then(r => r.text()),
        fetch('./data/tahminler.txt').then(r => r.text())
    ]).then(([calendar, endless, guesses]) => ({
        calendar,
        endless: endless.split('\n').map(w => w.trim()).filter(Boolean),
        dictionary: new Set(guesses.split('\n').map(w => w.trim()).filter(Boolean))
    }));
    return dataPromise;
}

function readState() {
    try { return JSON.parse(localStorage.getItem(STORE)) || {}; } catch { return {}; }
}
function writeState(state) {
    try { localStorage.setItem(STORE, JSON.stringify(state)); } catch {}
}

function todayInfo() {
    const parts = Object.fromEntries(istanbulDay.formatToParts(new Date()).map(p => [p.type, p.value]));
    const today = `${parts.year}-${parts.month}-${parts.day}`;
    // İstanbul (UTC+3) gece yarısı
    const nextDay = Date.parse(today + 'T00:00:00+03:00') + 86_400_000;
    return { today, nextDay };
}

function marks(guess, answer) {
    return feedback(Array.from(guess), Array.from(answer));
}

const newGame = (id, answer) => ({ id, answer, guesses: [], result: null });
const publicGame = game => {
    const view = { ...game, guesses: game.guesses.map(g => ({ ...g })) };
    if (view.result === null) delete view.answer;
    return view;
};
const randomId = () => Array.from(crypto.getRandomValues(new Uint8Array(12)), b => b.toString(16).padStart(2, '0')).join('');

export async function localApi({ action = 'state', mode, game: gameId, count, word } = {}) {
    const { today, nextDay } = todayInfo();
    const reply = (data, status = 200) => ({ ok: status >= 200 && status < 300, status, data });
    if (!['daily', 'endless'].includes(mode) || !['state', 'guess', 'next'].includes(action)) {
        return reply({ error: 'Geçersiz istek.' }, 400);
    }
    let data;
    try { data = await loadData(); } catch { return reply({ error: 'Oyun şu anda açılamıyor. Biraz sonra tekrar dene.' }, 503); }
    const state = readState();
    const dailyAnswer = data.calendar[today] ?? null;

    const endlessGame = previous => {
        const pool = data.endless.filter(w => w !== previous && w !== dailyAnswer);
        let available = pool.filter(w => !(state.endlessSeen || []).includes(w));
        if (!available.length) { state.endlessSeen = []; available = pool; }
        const answer = available[Math.floor(Math.random() * available.length)];
        (state.endlessSeen ||= []).push(answer);
        return newGame(randomId(), answer);
    };

    if (mode === 'daily' && state.daily?.id !== today) {
        if (!dailyAnswer) return reply({ today, nextDay, error: 'Bugünün bulmacası henüz hazır değil.' }, 503);
        state.daily = newGame(today, dailyAnswer);
    }
    if (mode === 'endless' && !state.endless) state.endless = endlessGame(null);
    const game = state[mode];
    const respond = (error = null, status = 200) => {
        writeState(state);
        return reply({ today, nextDay, game: publicGame(state[mode]), error }, status);
    };

    if (action === 'state') return respond();
    if (gameId !== game.id || count !== game.guesses.length) return respond('Oyun güncellendi. Yeniden dene.', 409);
    if (action === 'next') {
        if (mode !== 'endless' || game.result === null) return respond('Önce mevcut oyunu bitir.', 409);
        state.endless = endlessGame(game.answer);
        return respond();
    }
    if (game.result !== null) return respond('Oyun tamamlandı.', 409);
    const guess = typeof word === 'string' ? lower(word) : '';
    if (!turkishWord.test(guess)) return respond('Beş Türkçe harf gir.', 422);
    if (game.guesses.some(g => g.word === guess)) return respond('Bu kelimeyi zaten denedin.', 422);
    if (!data.dictionary.has(guess)) return respond('Bu kelime listede yok.', 422);
    game.guesses.push({ word: guess, marks: marks(guess, game.answer) });
    game.result = guess === game.answer ? 'win' : (game.guesses.length === 6 ? 'loss' : null);
    return respond();
}
