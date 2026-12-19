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

