const measurementId = 'G-LCDY1E1Z29';
const gameIds = new Set(['okey', '101-okey', 'sudoku', 'solitaire', 'hafiza-oyunu', 'kelime-tahmin', 'cengel-bulmaca']);
const path = location.pathname.split('/')[1];
const gameId = gameIds.has(path) ? path : '';
const storageKey = 'atis-games-analytics';
const disableKey = 'ga-disable-' + measurementId;
const runs = new WeakMap();
const keyedRuns = new Map();
let preference;
let loaded = false;
let pageSent = false;
try { preference = localStorage.getItem(storageKey); } catch { /* Session choice still works. */ }

function send(name, extra = {}) {
    if (preference !== 'yes') return;
    window.gtag('event', name, {
        send_to: measurementId,
        page_location: location.origin + location.pathname,
        page_title: document.title,
        ...(gameId ? { game_id: gameId } : {}),
        ...extra
    });
}

function enable() {
    window[disableKey] = false;
    if (!loaded) {
        loaded = true;
        window.dataLayer = window.dataLayer || [];
        window.gtag = window.gtag || function () { window.dataLayer.push(arguments); };
        window.gtag('js', new Date());
        window.gtag('config', measurementId, {
            send_page_view: false,
            cookie_domain: location.hostname,
            cookie_prefix: 'atis_games',
            allow_google_signals: false,
            allow_ad_personalization_signals: false
        });
        const tag = document.createElement('script');
        tag.async = true;
        tag.src = 'https://www.googletagmanager.com/gtag/js?id=' + measurementId;
        document.head.append(tag);
    }
    if (!pageSent) {
        pageSent = true;
        send('page_view');
    }
}

export function trackGame(run, outcome = '', resumed = false) {
    if (!gameId || preference !== 'yes' || !run) return;
    const records = typeof run === 'object' ? runs : keyedRuns;
    let record = records.get(run);
    if (!record) {
        record = { complete: false };
        records.set(run, record);
        if (!resumed) send('game_start');
    }
    if (outcome && !record.complete) {
        record.complete = true;
        send('game_complete', { game_outcome: outcome });
    }
}

if (!path || gameId) {
    const main = document.querySelector('main');
    if (main) {
        const panel = document.createElement('div');
        panel.style.cssText = 'padding:.65rem;margin:.6rem 0;border:1px solid var(--line,#aaa);border-radius:.65rem;background:var(--panel,Canvas);color:var(--text,CanvasText);font-size:.9rem';
        const prompt = document.createElement('div');
        prompt.textContent = 'Ziyaretleri ve oyun istatistiklerini ölçmek için analitik çerezlerine izin veriyor musun?';
        function button(label, action) {
            const element = document.createElement('button');
            element.type = 'button';
            element.textContent = label;
            element.style.cssText = 'max-width:100%;margin:.35rem .35rem 0 0;padding:.4rem .6rem;min-height:36px';
            element.addEventListener('click', action);
            return element;
        }
        const renderChoice = () => {
            panel.hidden = preference === 'yes' || preference === 'no';
            settings.hidden = !panel.hidden;
        };
        const choose = value => {
            preference = value;
            try { localStorage.setItem(storageKey, value); } catch { /* Keep the current page choice. */ }
            if (value === 'yes') enable();
            else window[disableKey] = true;
            renderChoice();
            settings.focus();
        };
        const accept = button('Analitiğe izin ver', () => choose('yes'));
        const reject = button('Analitiği reddet', () => choose('no'));
        const settings = button('Analitik tercihleri', () => { panel.hidden = false; settings.hidden = true; accept.focus(); });
        panel.append(prompt, accept, reject);
        main.prepend(panel);
        main.append(settings);
        renderChoice();
    }
    if (preference === 'yes') enable();
    addEventListener('storage', event => {
        if (event.key !== storageKey) return;
        preference = event.newValue;
        if (preference === 'yes') enable();
        else window[disableKey] = true;
    });
}
