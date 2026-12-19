/* Original procedural sound effects. No downloads, music, microphone or external services. */
(() => {
    'use strict';
    function create(enabled) {
        let ctx, output, noise, armed = false;
        const active = new Set();
        function unlock() {
            if (!enabled()) return;
            armed = true;
            try {
                const Audio = window.AudioContext || window.webkitAudioContext;
                if (!Audio) return;
                if (!ctx) {
                    ctx = new Audio();
                    output = ctx.createGain();
                    output.gain.value = .7;
                    output.connect(ctx.destination);
                    noise = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * .24), ctx.sampleRate);
                    const data = noise.getChannelData(0);
                    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
                }
                if (ctx.state === 'suspended' || ctx.state === 'interrupted') ctx.resume().catch(() => {});
            } catch {}
        }
        // Capture the first real interaction (including keyboard use), before async game logic.
        for (const event of ['pointerdown','keydown','click']) {
            document.addEventListener(event, e => {
                if (e.isTrusted && (!ctx || ctx.state !== 'running')) unlock();
            }, {capture:true, passive:true});
        }
        function stop() {
            for (const source of active) {
                try { source.stop(); } catch {}
            }
            active.clear();
        }
        function run(source, nodes, start, duration) {
            active.add(source);
            source.onended = () => {
                active.delete(source);
                for (const node of nodes) { try { node.disconnect(); } catch {} }
            };
            source.start(start);
            source.stop(start + duration);
        }
        function envelope(gain, at, duration, volume, attack = .004) {
            gain.gain.setValueAtTime(.0001, at);
            gain.gain.exponentialRampToValueAtTime(volume, at + attack);
            gain.gain.exponentialRampToValueAtTime(.0001, at + duration);
        }
        function knock(at, freq, duration=.055, volume=.16, q=1) {
            const src = ctx.createBufferSource(), filter = ctx.createBiquadFilter(), gain = ctx.createGain();
            src.buffer = noise;
            filter.type = 'bandpass'; filter.frequency.value = freq; filter.Q.value = q;
            envelope(gain, at, duration, volume);
            src.connect(filter).connect(gain).connect(output);
            run(src, [src,filter,gain], at, duration);
        }
        function tone(at, freq, duration=.12, volume=.08, end=freq, type='sine') {
            const osc = ctx.createOscillator(), gain = ctx.createGain();
            osc.type = type;
            osc.frequency.setValueAtTime(freq, at);
            osc.frequency.exponentialRampToValueAtTime(end, at + duration * .9);
            envelope(gain, at, duration, volume, .008);
            osc.connect(gain).connect(output);
            run(osc, [osc,gain], at, duration);
        }
        function play(kind) {
            if (!enabled() || document.hidden || !armed) return;
            try {
                if (!ctx || ctx.state !== 'running') {
                    unlock();
                    // A resume can be pending immediately after a gesture. Limit queued
                    // events to active user interaction, never background/initial renders.
                    if (!ctx || (ctx.state !== 'running' && !navigator.userActivation?.isActive)) return;
                }
                const t = ctx.currentTime + .008;
                const tile = (at,f=1050,v=.17) => {
                    knock(at,f,.065,v,1.5); tone(at,180,.07,.045,105,'triangle');
                    knock(at+.016,f*1.7,.028,v*.32,1.2);
                };
                const card = (at,v=.14) => { knock(at,1950,.095,v,.65); knock(at+.045,690,.045,v*.56,.9); };
                const key = (at,f=640) => { knock(at,1450,.034,.09,1.2); tone(at,f,.055,.035,f*.92,'triangle'); };
                const notes = (frequencies, step=.11, volume=.085) => frequencies.forEach((f,i) =>
                    tone(t+i*step,f,.19,volume,f,'sine'));
                switch (kind) {
                    case 'tile': tile(t); break;
                    case 'tileDraw': tile(t,1560,.12); break;
                    case 'tileDrop': tile(t,830,.19); break;
                    case 'tileGroup': [0,.055,.12].forEach((d,i)=>tile(t+d,960+i*120,.11)); break;
                    case 'dice': [0,.063,.14,.225,.33,.45].forEach((d,i)=>tile(t+d,1350+i*75,.13-i*.009)); break;
                    case 'piece': tile(t,620,.15); break;
                    case 'hit': tile(t,850,.20); tile(t+.085,590,.14); break;
                    case 'card': card(t); break;
                    case 'cardDraw': card(t,.17); knock(t+.075,1080,.06,.10); break;
                    case 'cardFlip': knock(t,2650,.08,.13,.8); knock(t+.04,880,.04,.09); break;
                    case 'match': card(t,.09); notes([523.25,659.25],.09,.065); break;
                    case 'key': key(t); break;
                    case 'erase': key(t,350); break;
                    case 'note': key(t,860); break;
                    case 'correct': tone(t,660,.085,.06,784,'triangle'); break;
                    case 'miss': tone(t,260,.14,.065,175,'triangle'); break;
                    case 'guess': notes([440,554.37],.08,.06); break;
                    case 'win': notes([523.25,659.25,783.99,1046.5],.095,.08); break;
                    case 'loss': notes([349.23,261.63],.14,.055); break;
                    case 'undo': knock(t,700,.07,.12); tone(t,440,.08,.04,330); break;
                    default: key(t,520);
                }
            } catch {}
        }
        document.addEventListener('visibilitychange', () => { if (document.hidden) stop(); });
        window.addEventListener('pagehide', stop);
        return {play, unlock, stop};
    }
    function bind(button, key) {
        let enabled = true;
        try { enabled = localStorage.getItem(key) !== 'off'; } catch {}
        const player = create(() => enabled);
        const update = () => {
            button.setAttribute('aria-pressed', String(enabled));
            button.textContent = enabled ? '♪ Ses açık' : '♪ Ses kapalı';
        };
        update();
        button.addEventListener('click', () => {
            enabled = !enabled;
            try { localStorage.setItem(key, enabled ? 'on' : 'off'); } catch {}
            update();
            if (enabled) { player.unlock(); player.play('key'); } else player.stop();
        });
        return player;
    }
    window.AtisGameAudio = {create, bind};
})();
