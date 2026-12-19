(() => {
    const root = document.documentElement;
    const preference = matchMedia('(prefers-color-scheme: dark)');
    const storageKey = 'atis-oyun:theme';
    const template = document.createElement('template');
    template.innerHTML = `
        <header class="top">
            <div class="wrap top-inner">
                <a class="brand" href="/">
                    <span class="brand-logo"><img src="/assets/logo.svg" alt="Atış Ajans"></span>
                    <span class="brand-section">Oyun</span>
                </a>
                <button type="button" id="theme">
                    <svg data-icon="sun" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" aria-hidden="true">
                        <circle cx="12" cy="12" r="4"/>
                        <path d="M12 2v2m0 16v2M2 12h2m16 0h2M4.9 4.9l1.4 1.4m11.4 11.4 1.4 1.4m0-14.2-1.4 1.4M6.3 17.7l-1.4 1.4"/>
                    </svg>
                    <svg data-icon="moon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round" aria-hidden="true">
                        <path d="M21 13.1A9 9 0 0 1 10.9 3 9 9 0 1 0 21 13.1Z"/>
                    </svg>
                </button>
            </div>
        </header>`;

    function applyPreference(value) {
        if (value === 'dark' || value === 'light') root.dataset.theme = value;
        else delete root.dataset.theme;
    }
    try { applyPreference(localStorage.getItem(storageKey)); } catch {}

    customElements.define('atis-game-header', class extends HTMLElement {
        connectedCallback() {
            if (this.firstElementChild) return;
            this.append(template.content.cloneNode(true));
            const button = this.querySelector('button');
            const sun = button.querySelector('[data-icon="sun"]');
            const moon = button.querySelector('[data-icon="moon"]');
            const isDark = () => (root.dataset.theme || (preference.matches ? 'dark' : 'light')) === 'dark';
            const update = () => {
                const dark = isDark();
                const label = dark ? 'Açık temaya geç' : 'Koyu temaya geç';
                button.setAttribute('aria-label', label);
                button.title = label;
                sun.toggleAttribute('hidden', !dark);
                moon.toggleAttribute('hidden', dark);
            };
            button.addEventListener('click', () => {
                applyPreference(isDark() ? 'light' : 'dark');
                try { localStorage.setItem(storageKey, root.dataset.theme); } catch {}
                update();
            });
            preference.addEventListener('change', update);
            addEventListener('storage', event => {
                if (event.key !== storageKey && event.key !== null) return;
                applyPreference(event.newValue);
                update();
            });
            update();
        }
    });
})();


(() => {
    const games = new Set(['/okey', '/101-okey', '/sudoku', '/solitaire', '/kelime-tahmin', '/cengel-bulmaca', '/hafiza-oyunu']);
    const path = location.pathname.replace(/\/index\.html$/, '').replace(/\/$/, '');
    if (path && !games.has(path)) return;

    function mountAds() {
        const style = document.createElement('style');
        style.textContent = `
        :is(.catalog-ad, .game-page-ad) { width: min(100%, 970px); margin-inline: auto; text-align: center; border: 0; }
        .game-page-ad.wrap { width: min(calc(100% - 2rem), 970px); padding-block-start: 150px; margin-block: 0 1rem; }
        .game-page-ad.wrap:has(> ins[data-ad-status="unfilled"]) { margin-block:0; padding-block:0; block-size:0; overflow:clip; }
        .catalog-ad:has(> ins[data-ad-status="unfilled"]),
        :is(.catalog-ad, .game-page-ad):has(> ins > iframe[id^="aswift_"][data-load-complete="true"]:only-child:not([src],[srcdoc],[style],[width],[height])) { display: none; }
        :is(.catalog-ad, .game-page-ad):has(> ins:empty:not([data-ad-status])) { margin-block: 0; padding-block: 0; }
        :is(.catalog-ad, .game-page-ad):has(> ins:empty:not([data-ad-status])) > p { display: none; }
            .catalog-ad > .adsbygoogle, .game-page-ad > .adsbygoogle { width: 100%; margin-inline: auto; text-align: center; }
            .game-page-ad > p { margin: 0 0 .5rem; color: var(--muted); font-size: .8rem; }
        `;
        document.head.append(style);
        if (!games.has(path)) return;

        const game = document.querySelector('main#icerik');
        if (!game || document.querySelector('.game-page-ad')) return;
        const ad = document.createElement('aside');
        ad.className = 'wrap game-page-ad';
        ad.setAttribute('aria-label', 'Reklam');
        const label = document.createElement('p');
        label.textContent = 'Reklam';
        const slot = document.createElement('ins');
        slot.className = 'adsbygoogle';
        slot.style.display = 'block';
        slot.dataset.adClient = 'ca-pub-7355811720661881';
        slot.dataset.adSlot = '4819615087';
        slot.dataset.adFormat = 'auto';
        // Bound the initial request to the portrait width, even when starting in landscape.
        const shortEdge = Math.min(window.screen.width, window.screen.height);
        const phone = matchMedia('(max-width: 600px), (max-width: 1100px) and (max-height: 550px)').matches
            || (matchMedia('(any-pointer: coarse)').matches && shortEdge <= 600);
        if (phone) {
            const portrait = Math.min(shortEdge || 352, innerWidth);
            ad.style.width = 'min(100%, ' + Math.max(300, Math.min(320, portrait - 20)) + 'px)';
        }
        slot.dataset.fullWidthResponsive = phone ? 'false' : 'true';
        ad.append(label, slot);
        game.after(ad);

        const script = document.createElement('script');
        script.async = true;
        script.crossOrigin = 'anonymous';
        script.src = 'https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=' + slot.dataset.adClient;
        script.addEventListener('error', () => ad.remove(), { once: true });
        (window.adsbygoogle = window.adsbygoogle || []).push({});
        document.head.append(script);
    }

    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mountAds, { once: true });
    else mountAds();
})();
