// Original fruit icon set for Atış Ajans Oyun. All coordinates use a 64 × 64 viewBox.
const palettes = {
    red: ['#ffb19a', '#f34c49', '#ab1739'],
    scarlet: ['#ffa17f', '#ef344f', '#9f153c'],
    green: ['#f4f7a3', '#b2cf51', '#598634'],
    leaf: ['#c4f18d', '#66a948', '#2e6d47'],
    purple: ['#e9b7ff', '#9e59d9', '#57288c'],
    blue: ['#a3bdf6', '#657ed3', '#333a8a'],
    gold: ['#fff2b0', '#ffc944', '#d98620'],
    lemon: ['#fffbbe', '#ffe34c', '#dfa716'],
    orange: ['#ffe29c', '#ffad38', '#eb6225'],
    peach: ['#ffeed0', '#ff9e79', '#e6536a'],
    brown: ['#e1a475', '#a36948', '#593b39'],
    cream: ['#fffdf5', '#fff1cc', '#d7a675'],
    kiwi: ['#f2f9b3', '#accb57', '#629443'],
    ruby: ['#ffa48f', '#d73756', '#7b173e'],
    mango: ['#fff2a4', '#ffb63c', '#e65747']
};

const fruits = [
    ['Elma', ({ path, leaf, stem, glint }) => [
        stem('M32 22q-2-9 4-16'), leaf('M34 16q3-11 17-10-3 11-17 10Z'),
        path('red', 'M32 21c-8-6-18-5-23 3-7 11 3 31 13 32 4 1 7-2 10-2s6 3 10 2c10-1 19-22 12-32-5-8-15-9-22-3Z'),
        glint(18, 27, 6, 3, -36), path('#94183e', 'M24 21q8 6 16 0-8 9-16 0Z', .42)
    ]],
    ['Armut', ({ path, leaf, stem, glint }) => [
        stem('M31 15q-1-6 5-10'), leaf('M34 13q4-8 14-6-4 8-14 6Z'),
        path('green', 'M32 13c-9 0-9 11-13 17-3 5-9 8-9 15 0 14 42 17 44 0 1-7-6-11-10-16-4-5-4-16-12-16Z'),
        glint(22, 38, 7, 3.5, -41)
    ]],
    ['Üzüm', ({ orb, leaf, stem }) => [
        stem('M30 19q3-9 13-12'), leaf('M33 15q-10-10-23-6 4 10 23 6Z'),
        ...[[20,24,9],[43,23,9],[29,23,9],[19,35,8],[42,35,8],[31,34,9],[24,45,8],[37,45,8],[31,52,7]].map(args => orb('purple', ...args))
    ]],
    ['Muz', ({ path, glint }) => [
        path('gold', 'M47 10l5-2c5 13 2 28-7 37C33 57 17 57 7 48l2-5c14 3 29-4 34-16 2-5 3-11 4-17Z'),
        path('lemon', 'M44 10l5-2c3 16-3 29-14 36-9 5-23 7-29 1l2-4C24 42 38 34 42 22q2-6 2-12Z'),
        path('#875732', 'M45 10l1-6 7 2-1 6ZM6 45l4 2-1 4-4-3Z'),
        glint(29, 40, 10, 1.8, -29)
    ]],
    ['Çilek', ({ path, leaf, dots, glint }) => [
        path('scarlet', 'M32 17C21 10 7 16 8 28c1 10 15 27 23 28 9 1 23-18 25-28 2-12-13-18-24-11Z'),
        leaf('M30 19q-1-8 3-13l3 2-2 9q8-6 16-2l-9 5 5 5-12-2-6 5-1-7-11 1 7-6Z'),
        glint(19, 24, 5, 2.6, -32),
        dots('#ffdd9a', [[16,31],[25,30],[35,31],[46,29],[21,39],[31,39],[41,38],[28,47],[35,47]], .9, 1.4, -20)
    ]],
    ['Erik', ({ path, leaf, stem, glint }) => [
        stem('M32 18q0-7 9-12'), leaf('M34 14q10-9 19-5-5 8-19 5Z'),
        path('purple', 'M32 15c-15-4-24 8-23 22 1 13 11 21 23 20 13-1 24-14 22-27-2-11-10-17-22-15Z'),
        path('#733582', 'M35 17q-14 12-11 26-7-14 11-26Z', .45), glint(18, 28, 7, 3, -55)
    ]],
    ['Şeftali', ({ path, leaf, glint }) => [
        leaf('M32 18Q22 4 9 8q5 12 23 10ZM33 17q3-10 18-11-3 10-18 11Z'),
        path('peach', 'M31 17c-8-6-20-1-24 8-6 15 7 26 24 33 15-6 28-17 25-30-3-11-14-16-25-11Z'),
        path('#c63764', 'M33 19q19 19-1 35 12-17 1-35Z', .40), glint(17, 26, 7, 3.5, -42)
    ]],
    ['Portakal', ({ orb, leaf, stem, dots }) => [
        stem('M32 17q0-8 5-11'), leaf('M34 13q8-10 19-5-7 8-19 5Z'),
        orb('orange', 31, 35, 22), dots('#d96d25', [[40,44],[45,39],[35,48],[46,33],[29,49],[36,42],[49,36]], .85, .65)
    ]],
    ['Karpuz', ({ path, dots, glint }) => [
        path('leaf', 'M5 23q26-6 54 0C58 43 47 55 32 56 17 55 6 43 5 23Z'),
        path('green', 'M7 22q25-5 50 0C54 42 46 51 32 51 18 51 10 42 7 22Z'),
        path('scarlet', 'M9 21q23-4 46 0C52 38 45 47 32 47S12 38 9 21Z'),
        glint(25, 23, 12, 2, -5),
        dots('#6c2444', [[18,29],[26,34],[36,30],[45,27],[33,40],[43,35]], 1.2, 2, 19)
    ]],
    ['Ananas', ({ path, leaf, glint }) => [
        leaf('M25 23Q25 13 15 8q10-2 16 9-2-10 2-15 6 6 3 15 6-8 15-8-8 6-11 15Z'),
        path('gold', 'M32 20c-13 0-19 9-19 21 0 13 7 17 19 17s19-4 19-17c0-12-6-21-19-21Z'),
        '<path d="m19 30 24 24m-18-30 23 23m-33-9 18 18m12-26L21 54m18-30L16 47m33-9L31 56" fill="none" stroke="#a86825" stroke-opacity=".52" stroke-width="1.5" stroke-linecap="round"/>',
        glint(23, 31, 6, 2, -49)
    ]],
    ['Limon', ({ path, leaf, glint, dots }) => [
        leaf('M43 18Q46 7 58 8q-3 10-15 10Z'),
        path('lemon', 'M14 22C22 13 37 10 47 15l5-1q5 1 2 7c5 10 1 21-8 29-9 8-23 9-31 5l-6 1q-5-1-3-6l3-5c-3-8 0-17 5-23Z'),
        glint(23, 23, 9, 3, -28), dots('#d3972c', [[44,46],[48,42],[39,49],[50,38]], .8, .65)
    ]],
    ['Kiraz', ({ orb, leaf, stem }) => [
        stem('M16 34Q22 10 37 7m9 30Q41 19 37 7'), leaf('M37 10q9-10 19-5-5 9-19 5Z'),
        orb('ruby', 45, 43, 13), orb('scarlet', 19, 42, 14)
    ]],
    ['Nar', ({ path, glint, orb }) => [
        path('ruby', 'M24 16 21 7l8 4 4-6 5 6 8-4-4 10c10 5 15 14 13 24-1 11-11 17-23 17S9 53 8 41c-1-11 5-20 16-25Z'),
        path('#901a3f', 'm24 16 8 2 10-1-9 4Z', .65), glint(20, 27, 8, 3.3, -42),
        ...[[42,48,4.8],[50,46,4.8],[48,54,5],[56,51,4.3],[40,55,3.8]].map(args => orb('red', ...args))
    ]],
    ['Kivi', ({ orb, dots, glint }) => [
        orb('brown', 26, 32, 20, 22), orb('brown', 38, 40, 21, 19),
        orb('kiwi', 37, 37, 20, 17), orb('cream', 37, 37, 7, 5),
        dots('#514038', [[26,32],[31,28],[37,27],[44,29],[48,34],[48,40],[42,45],[35,46],[29,44],[25,39]], 1, 1.5, -30),
        glint(28, 26, 6, 2.1, -32)
    ]],
    ['Ayva', ({ path, stem, leaf, glint, dots }) => [
        stem('M33 19q-1-8 4-13'), leaf('M33 15q-12-9-21-5 5 9 21 5Z'),
        path('gold', 'M31 18c-7-5-14-3-17 4-3 5-2 11-5 16-5 8 1 19 13 19 5 1 8-1 12 0 14 3 25-7 22-17-2-5-5-9-6-15-1-9-13-12-19-7Z'),
        glint(20, 31, 8, 3, -64), dots('#bc7d34', [[43,45],[48,41],[39,48],[46,49]], .7, .7)
    ]],
    ['Hindistan cevizi', ({ orb, path }) => [
        orb('brown', 27, 29, 21, 24), orb('brown', 35, 41, 24, 16),
        orb('cream', 34, 37, 22, 13), orb('#faf0db', 34, 37, 15, 8.5),
        path('#fffaf0', 'M20 37q5-8 20-7-11 2-16 9Z', .85),
        '<path d="M12 27q2-12 11-17m-5 12q2-7 8-11m19 39q7-2 11-7" fill="none" stroke="#75472f" stroke-opacity=".52" stroke-linecap="round" stroke-width="1.4"/>'
    ]],
    ['Yaban mersini', ({ orb, leaf, path }) => [
        leaf('M27 22Q16 8 7 13q3 10 20 9Z'),
        orb('blue', 43, 23, 13), orb('blue', 21, 37, 14), orb('blue', 41, 43, 15),
        path('#3c4181', 'm42 14 3 3 5-1-1 4 3 3-5 1-3 4-2-4-5-1 3-4-1-4Zm-24 13 3 3 4-1-1 4 3 3-5 1-3 4-2-4-5-1 3-3-1-4Zm19 3 4 4 6-1-2 5 4 3-5 1-3 5-3-4-6-1 4-4-2-4Z', .7)
    ]],
    ['Mango', ({ path, leaf, stem, glint }) => [
        stem('M38 17q1-8 8-10'), leaf('M41 13Q23 4 15 11q9 7 26 2Z'),
        path('mango', 'M37 16c12-5 25 3 21 17-4 13-20 22-35 23C9 57 4 46 10 37c4-6 14-6 19-15q3-5 8-6Z'),
        glint(39, 22, 8, 3, -20), path('#f25e56', 'M58 32C53 50 34 57 21 56q22-3 37-24Z', .45)
    ]]
];

let nextFruitId = 0;

export function fruitArt(index) {
    const [label, draw] = fruits[index];
    const id = `fruit${nextFruitId++}-`;
    const used = new Set();
    const paint = color => {
        if (!palettes[color]) return color;
        used.add(color);
        return `url(#${id}${color})`;
    };
    const path = (color, d, opacity = 1) =>
        `<path fill="${paint(color)}" d="${d}"${opacity < 1 ? ` opacity="${opacity}"` : ''}/>`;
    const orb = (color, x, y, rx, ry = rx, rotation = 0) =>
        `<ellipse fill="${paint(color)}" cx="${x}" cy="${y}" rx="${rx}" ry="${ry}"${rotation ? ` transform="rotate(${rotation} ${x} ${y})"` : ''}/>`;
    const shadow = `<ellipse cx="32" cy="56" rx="27" ry="6" fill="url(#${id}shadow)"/>`;
    const art = draw({
        path, orb,
        leaf: d => path('leaf', d),
        stem: d => `<path d="${d}" fill="none" stroke="#795136" stroke-width="2.6" stroke-linecap="round"/>`,
        glint: (x, y, rx, ry, rotation) =>
            orb(`url(#${id}gloss)`, x, y, rx, ry, rotation),
        dots: (color, points, rx, ry, rotation) =>
            points.map(([x, y]) => orb(color, x, y, rx, ry, rotation)).join('')
    }).join('');
    const gradients = [...used].map(color => {
        const [light, base, shade] = palettes[color];
        return `<radialGradient id="${id}${color}" cx=".31" cy=".23" r=".86"><stop stop-color="${light}"/><stop offset=".53" stop-color="${base}"/><stop offset="1" stop-color="${shade}"/></radialGradient>`;
    }).join('');
    return {
        label,
        svg: `<svg viewBox="0 0 64 64" aria-hidden="true"><defs>${gradients}<radialGradient id="${id}shadow"><stop stop-color="#233456" stop-opacity=".32"/><stop offset="1" stop-color="#233456" stop-opacity="0"/></radialGradient><radialGradient id="${id}gloss"><stop stop-color="white" stop-opacity=".62"/><stop offset="1" stop-color="white" stop-opacity="0"/></radialGradient></defs>${shadow}${art}</svg>`
    };
}
