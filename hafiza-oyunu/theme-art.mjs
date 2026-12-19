// Original 3D-style card artwork. Each design uses a 32 × 32 viewBox.
const palettes = {
    coral: ['#ffb49d', '#f47766', '#bd3852'],
    rose: ['#ffd0d9', '#eb77a2', '#a94982'],
    red: ['#ffab94', '#ed5259', '#a62949'],
    orange: ['#ffdf9d', '#f4a34a', '#cd613c'],
    gold: ['#fff3b8', '#f9cb59', '#cb8b2e'],
    lime: ['#eff6af', '#b8d26a', '#719b49'],
    green: ['#b8e9b3', '#66bc88', '#398571'],
    mint: ['#b0f2e2', '#57c5ba', '#358c98'],
    sky: ['#c4ebff', '#75b9ed', '#4475bc'],
    blue: ['#bbcfff', '#7694ee', '#4d55ac'],
    violet: ['#e5c8ff', '#aa82e4', '#7250a8'],
    berry: ['#f5c1eb', '#ce76be', '#873b96'],
    ink: ['#8798b1', '#515e7b', '#28334b'],
    pearl: ['#fffefa', '#e2e9f3', '#a2afc5'],
    cream: ['#fff6df', '#f2d6a8', '#cc9f76'],
    brown: ['#e9bc99', '#b47e61', '#805449']
};

// Layers are listed back to front. Ellipse layers can include a rotation.
const path = (color, d) => [color, d];
const oval = (color, x, y, rx, ry = rx, angle = 0) => [color, x, y, rx, ry, angle];
const line = (color, d, width = 1.2) => [color, d, width];
const eye = (x, y, size = .9) => [
    oval('#3e344b', x, y, size, size * 1.12),
    oval('#fff9f5', x - .24, y - .32, size * .34)
];
const eyes = (left, right, y, size) => [...eye(left, y, size), ...eye(right, y, size)];
const wheel = (x, y, size = 3.35) => [oval('ink', x, y, size), oval('pearl', x, y, size * .45)];
const gloss = (x, y, rx, ry, angle = -30) => oval('gloss', x, y, rx, ry, angle);
const smile = d => line('#754454', d, .8);

const animals = [
    ['Kedi', [
        path('orange', 'M6 15 5 5q0-2 2-1l8 5h3l8-5q2-1 2 1l-2 10c5 8-1 13-10 13S1 23 6 15Z'),
        path('rose', 'm7 7 6 4-5 3Zm18 0-6 4 5 3Z'),
        oval('cream', 16, 22.5, 7, 4), ...eyes(11,21,17),
        path('#ac6070','M14 21q2-1 4 0l-2 1.8Z'), smile('M16 22.5q-1 3-3 1m3-1q1 3 3 1'),
        line('#fff3de','m7 21-4-1m4 3H3m22-2 4-1m-4 3h4', .85)
    ]],
    ['Köpek', [
        oval('cream',16,17,10,11), path('brown','M9 8Q4 7 2.8 17c-1 7 5 7 6 1l2-8Zm14 0q5-1 6.2 9c1 7-5 7-6 1l-2-8Z'),
        oval('brown',21,15,3.6,4.2,20), oval('pearl',16,22,6,4), ...eyes(12,21,15),
        oval('ink',16,20,2,1.45), smile('M16 21.4q-1 3-3 2m3-2q1 3 3 2')
    ]],
    ['Tavşan', [
        oval('pearl',11,10,3.2,8.6,-15), oval('pearl',21,10,3.2,8.6,15),
        oval('rose',11,8.8,1.5,5.5,-15), oval('rose',21,8.8,1.5,5.5,15),
        oval('pearl',16,21,10.2,8.1), oval('cream',16,25,5.4,3), ...eyes(12,20,20),
        oval('rose',16,23,1.5,1), smile('M16 23.5v1.1m-2 .5q2 2 4 0')
    ]],
    ['Tilki', [
        path('orange','M2.5 4Q8 4 14 11h4q6-7 11.5-7L27 18q-3 6-11 10Q8 24 5 18Z'),
        path('brown','m5 6 7 6-6 3Zm22 0-7 6 6 3Z'),
        path('cream','M5 18q6-1 11 5 5-6 11-5-1 6-11 11Q6 24 5 18Z'),
        ...eyes(11,21,17), oval('ink',16,25.5,1.7,1), gloss(10,14,3,1.2)
    ]],
    ['Ayı', [
        oval('brown',8,8,4.8), oval('brown',24,8,4.8), oval('cream',8,8,2.5), oval('cream',24,8,2.5),
        oval('brown',16,17.5,11.7,10.6), oval('cream',16,22,6.5,4.8), ...eyes(11.5,20.5,16),
        oval('ink',16,20.5,2,1.35), smile('M16 21.5v1.5m-2 .2q2 2 4 0')
    ]],
    ['Baykuş', [
        path('violet','M5 4q4 0 7 4a12 12 0 0 1 8 0q3-4 7-4l-1 9c5 14-3 16-10 16S1 27 6 13Z'),
        oval('berry',16,23,6.5,5), oval('cream',11,15,5.3), oval('cream',21,15,5.3),
        ...eyes(11,21,15,1.65), path('gold','M13.5 19q2.5-2 5 0L16 23Z')
    ]],
    ['Balık', [
        path('blue','m21 14 7-5q2-1 1.6 1.6L28 16l1.6 5.4Q30 24 28 23l-7-5Z'),
        path('sky','M4 16Q9 6 17 9q6 2 7 7-1 6-7 8Q9 26 4 16Z'),
        path('mint','M15 15q5 1 5 4l-5 1Z'), line('#e8fcff','M10 11q5 4 1 10',.85),
        ...eye(8,15,1.15), gloss(15,12,4,1.5)
    ]],
    ['Kaplumbağa', [
        oval('green',12,22,3,4,23), oval('green',23,22,3,4,-23),
        path('green','M23 20q2-4 6-2l-2 3Z'), oval('lime',6,18.5,4.4,3.5),
        path('green','M8 20c0-8 4-13 10-13s10 5 10 13q-10 5-20 0Z'),
        path('lime','m13 13 5-4 5 4-2.2 5.5h-5.6Z'), line('#e6f8bb','M10 20q7 2 15-1',1),
        ...eye(5,18, .65)
    ]],
    ['Kelebek', [
        path('violet','M16 15C9 1-1 4 3 14q2 4 8 5-8 3-4 8 5 4 9-5 4 9 9 5 4-5-4-8 6-1 8-5C33 4 23 1 16 15Z'),
        oval('rose',8.5,12,4,2.6,48), oval('rose',23.5,12,4,2.6,-48),
        oval('sky',10.5,23,2.5,1.8,-29), oval('sky',21.5,23,2.5,1.8,29),
        oval('ink',16,18,1.45,6), line('#74648e','M15.5 13q-1-5-3.5-5m4.5 5q1-5 3.5-5',.9)
    ]],
    ['Arı', [
        oval('sky',12.5,10.5,3.7,6.3,-38), oval('pearl',20,10.5,3.7,6.3,38),
        path('brown','m6 18-4 2 4 2Z'), oval('gold',16,20,11,7.2),
        path('ink','M10 14q-3 6 0 12l3 1q-2-7 0-14Zm6-1q-2 7 0 14l3-.2q-2-7 0-13Z'),
        ...eye(23,19,1.1), gloss(23,16,2.8,1.1)
    ]],
    ['Penguen', [
        oval('orange',11.5,27,4,2.1), oval('orange',20.5,27,4,2.1),
        oval('ink',16,16.2,9,12.2), oval('ink',7.8,20,2.5,6,24), oval('ink',24.2,20,2.5,6,-24),
        path('pearl','M16 13q-6-5-7 3c-3 7 1 11 7 11s10-4 7-11q-1-8-7-3Z'),
        ...eyes(12.7,19.3,14,.85), path('gold','M13 17q3-1.5 6 0l-3 3.7Z')
    ]],
    ['Fil', [
        oval('blue',8.3,13,6,8,-20), oval('blue',23.7,13,6,8,20),
        oval('rose',7.5,13,3.4,5.4,-20), oval('rose',24.5,13,3.4,5.4,20),
        path('sky','M16 6c-5 0-8 4-8 9 0 5 3 6 6 6v3q0 3-3 2l-1 2c4 4 9 1 9-3v-4q5-2 5-6c0-5-3-9-8-9Z'),
        ...eyes(12,20,15), gloss(15,10,4,1.8)
    ]],
    ['Aslan', [
        path('brown','M16 2q3 0 4.5 3 5-2 6 3 4 1 3.5 5 2 3-1 6 1 5-4 6-1 5-6 4-3 3-6 0-5 1-6-4-5-1-4-6-3-3-1-6-.5-4 3.5-5 1-5 6-3Q13 2 16 2Z'),
        oval('gold',16,16.5,9.3,10.1), oval('cream',16,21,5.2,4.2), ...eyes(12,20,15),
        oval('ink',16,19.3,1.6,1), smile('M16 20v1.4m-2 .4q2 2 4 0')
    ]],
    ['Kurbağa', [
        oval('green',9,10,5), oval('green',23,10,5), oval('lime',16,18.5,13.4,9.4),
        oval('cream',9,10,3), oval('cream',23,10,3), ...eyes(9,23,10,1.05),
        oval('rose',7.5,19,2,1.15), oval('rose',24.5,19,2,1.15), line('#54844c','M9 19q7 7 14 0',1.1)
    ]],
    ['Yengeç', [
        line('#c34d55','M9 21l-5 4m6-3-3 5m16-6 5 4m-6-3 3 5',1.55),
        path('coral','M9 18C3 17 1 10 5 6l2 4 4-3c3 4 2 7-1 8Zm14 0c6-1 8-8 4-12l-2 4-4-3c-3 4-2 7 1 8Z'),
        oval('red',16,19.5,9.4,6.3), oval('cream',12.5,15,2), oval('cream',19.5,15,2),
        ...eyes(12.5,19.5,15,.8), smile('M13.5 21q2.5 2.5 5 0')
    ]],
    ['Ahtapot', [
        path('berry','M7 16C4 1 28 1 25 16q0 4 4 5 2 5-3 5-4 0-5-4 2 7-2 7-3 0-3-6 0 6-3 6-4 0-2-7-1 4-5 4-5 0-3-5 4-1 4-5Z'),
        gloss(12,9,5,2), ...eyes(12,20,15), oval('rose',9,17.5,1.7,.8), oval('rose',23,17.5,1.7,.8),
        smile('M14 18q2 2.4 4 0')
    ]],
    ['Tavuk', [
        line('#bd783a','M13 24v5l-2 1m8-6v5l-2 1',1.25),
        path('red','M17 7q-2-5 1-5 1 0 2 3 1-5 3-3l1 3q4-2 3 2l-4 4Z'),
        path('pearl','M4 13q4 3 7 2 3-1 4-5c2-6 10-5 12 0 1 3-1 5-2 7 2 6-4 10-11 10-8 0-12-5-10-14Z'),
        oval('cream',13,20,5,3,-19), path('gold','m25 11 5 2-5 2Z'), ...eye(23,10.5,.78),
        oval('rose',25,16,1.4,1.8)
    ]],
    ['Fare', [
        oval('pearl',8,9,5.8), oval('pearl',24,9,5.8), oval('rose',8,9,3.6), oval('rose',24,9,3.6),
        path('pearl','M16 8c-10 0-16 8-10 14l8 7q2 1 4 0l8-7c6-6 0-14-10-14Z'),
        ...eyes(11.5,20.5,16), oval('rose',16,23,1.85,1.25),
        line('#8f7f96','m11 22-6-1m6 3-5 1m15-3 6-1m-6 3 5 1',.75)
    ]]
];

const objects = [
    ['Anahtar', [
        path('gold','M13 13 28 26q2 2 0 4L24 29l-3-3 2-2-2-2-2 2-6-6Z'),
        path('gold','M13 3a7.5 7.5 0 1 0 0 15 7.5 7.5 0 1 0 0-15Zm0 4.5a3 3 0 1 1 0 6 3 3 0 1 1 0-6Z'),
        gloss(9.5,7,3,1), line('#fff4be','m18 18 7 7',.95)
    ]],
    ['Şemsiye', [
        line('#596280','M16 3v22q0 5-4 4-2-.5-2-3',1.8),
        path('violet','M2 17a14 13 0 0 1 28 0q-4-2.5-9 0-5-3-10 0-5-2.5-9 0Z'),
        path('rose','M11 17q0-10 5-13 5 3 5 13-5-3-10 0Z'), gloss(9,9,4,1.6,-40)
    ]],
    ['Kitap', [
        path('blue','M2 7q8-4 14 0 6-4 14 0v19q-7-2-14 2-7-4-14-2Z'),
        path('pearl','M4 6q6-2 12 2v17q-5-3-12-2Z'), path('cream','M16 8q5-4 12-2v17q-6-1-12 2Z'),
        line('#b49593','M7 11q4 0 6 2m-6 2q4 0 6 2m6-4q3-2 6-2m-6 6q3-2 6-2',.85),
        path('red','M22 6.5l2-.5v11l-1.3-.8-1.4 1.2Z')
    ]],
    ['Makas', [
        path('pearl','M11 18 26 3q2-1 1 2l-4 9-7 7ZM21 18 6 3Q4 2 5 5l4 9 7 7Z'),
        path('coral','M8 17a6 6 0 1 0 0 12 6 6 0 1 0 0-12Zm0 3.5a2.5 2.5 0 1 1 0 5 2.5 2.5 0 1 1 0-5Zm16-3.5a6 6 0 1 0 0 12 6 6 0 1 0 0-12Zm0 3.5a2.5 2.5 0 1 1 0 5 2.5 2.5 0 1 1 0-5Z'),
        oval('ink',16,17,1.2)
    ]],
    ['Ampul', [
        path('ink','M11.5 21h9v5.5q-1.5 3.5-4.5 3.5t-4.5-3.5Z'),
        path('gold','M10.5 22C10.5 18 6 16 6 11a10 10 0 1 1 20 0c0 5-4.5 7-4.5 11Z'),
        line('#a4693f','M16 21v-6l-3-3m3 3 3-3',1.1), line('#c8d6e6','M12 24h8m-7 2.5h6',1),
        gloss(12,7,4,2,-39)
    ]],
    ['Fincan', [
        line('#5986b2','M22 11h3c7 0 5 10-2 10',3),
        oval('blue',15,25,13,3), path('sky','M5 10h19v6q-1 8-9.5 8T5 16Z'),
        oval('cream',14.5,10.2,9.4,2.9), oval('brown',14.5,10.7,7,1.8),
        line('#b2a5c3','M12 5q-1.7-2 .3-3.8m5 3.8q-1.7-2 .3-3.8',.95), gloss(9,15,1.6,3,0)
    ]],
    ['Saat', [
        oval('mint',16,16,13.2), oval('pearl',16,15.7,10.25), oval('cream',16,15.7,8.9),
        line('#688795','M16 7.5v1.3m0 13.8v1.3m-8.2-8.2h1.3m13.8 0h1.3',1),
        line('#475471','M16 10v6l4.6 2.5',1.65), oval('coral',16,16,1.3)
    ]],
    ['Kamera', [
        path('violet','M5 9h5l2-4h8l2 4h5q3 0 3 3v11q0 4-4 4H6q-4 0-4-4V12q0-3 3-3Z'),
        path('ink','M2 14h28v9q0 4-4 4H6q-4 0-4-4Z'), oval('pearl',16,17.5,7.8),
        oval('blue',16,17.5,6.3), oval('ink',16,17.5,4.2), gloss(14,15,3,1.4),
        oval('cream',25.5,12,1.5,1)
    ]],
    ['Gözlük', [
        line('#4f5f7e','M4 13 2 8m26 5 2-5m-18 7q4-3 8 0',1.9),
        path('ink','M2 11h12v6a6 6 0 1 1-12 0Zm16 0h12v6a6 6 0 1 1-12 0Z'),
        path('sky','M4 13h8v4a4 4 0 1 1-8 0Zm16 0h8v4a4 4 0 1 1-8 0Z'),
        line('#f4fcff','m6 17 3-3m13 3 3-3',1.1)
    ]],
    ['Çanta', [
        line('#926044','M11 11V7q0-2 2-2h6q2 0 2 2v4',2.5),
        path('brown','M6 9h20q3 0 3 3v11q0 4-4 4H7q-4 0-4-4V12q0-3 3-3Z'),
        path('orange','M6 9h20q3 0 3 3v4q-13 7-26 0v-4q0-3 3-3Z'),
        path('gold','M13.5 16h5v5h-5Z'), oval('brown',16,18.6,.73)
    ]],
    ['Kalem', [
        path('cream','m3 22 5-5 7 7-5 5-7 1Z'), path('ink','m3 26 4 3-4 1Z'),
        path('gold','M5 21 22 4l7 7-17 17Z'), path('orange','m8 24 17-17 2 2-17 17Z'),
        path('pearl','m19 7 3-3 7 7-3 3Z'), path('rose','m22 4 2-2q2-1 5 2.5t2 5.5l-2 1Z')
    ]],
    ['Davul', [
        path('red','M4 13h24v10c0 8-24 8-24 0Z'), oval('cream',16,13,12,4.1),
        line('#ffefba','m5 23 6-5 5 8 5-8 6 5',1.3),
        line('#9a6147','m7 3 12 5m6-5-11 7',1.7), oval('gold',19,8,1.45), oval('gold',14,10,1.4)
    ]],
    ['Kilit', [
        line('#9aaac1','M9 15V9a7 7 0 1 1 14 0v6',3.2),
        line('#ecf4ff','M9 11V9q0-5 4-6',1),
        path('gold','M7 13h18q2 0 2 2v10q0 4-4 4H9q-4 0-4-4V15q0-2 2-2Z'),
        path('brown','M14.7 22a2 2 0 1 1 2.6 0l.5 3h-3.6Z'), gloss(11,17,4,1.5)
    ]],
    ['Tarak', [
        path('mint','M4 6h24q2 0 2 2v3q0 2-2 2v11q0 2-2 2t-2-2V13h-2v11q0 2-2 2t-2-2V13h-2v11q0 2-2 2t-2-2V13h-2v11q0 2-2 2t-2-2V13H4q-2 0-2-2V8q0-2 2-2Z'),
        line('#e4fffa','M5 8.5h21',1.15), gloss(9,10,5,1)
    ]],
    ['Balon', [
        line('#797b9f','M16 23q5 3 1 6l-2 2',.95),
        path('berry','M16 2C9 2 5 7 5 12c0 7 7 11 11 11s11-4 11-11C27 7 23 2 16 2Zm0 20 3 4h-6Z'),
        gloss(12,8,5,2.2,-49)
    ]],
    ['Fener', [
        path('gold','M9 9 5 2h22l-4 7Z'), oval('cream',16,5,7.8,2.1),
        path('blue','M8 8h16l-3 7v12q0 3-5 3t-5-3V15Z'),
        path('ink','M8 8h16v3H8Zm3 15h10v4H11Z'), oval('sky',16,18,1.9,2.7),
        gloss(13,13,2,4,0)
    ]],
    ['Çekiç', [
        path('brown','M14 11h4v17q0 2-2 2h-2q-2 0-2-2l1-15Z'),
        path('coral','M13 20h5v8q0 2-2 2h-2q-2 0-2-2Z'),
        path('ink','M5 5h17q5 0 7 6l-2 1-5-3h-4v5H5Z'), path('pearl','M3 4h5v11H3Z'),
        gloss(13,7,6,1.5,0)
    ]],
    ['Kulaklık', [
        line('#6a5498','M5 20v-6a11 11 0 0 1 22 0v6',3.2),
        line('#d9c1fb','M6 13Q8 4 16 4t10 9',1.3),
        path('violet','M6 16h2q3 0 3 3v6q0 4-4 4-5 0-5-5v-3q0-5 4-5Zm20 0h-2q-3 0-3 3v6q0 4 4 4 5 0 5-5v-3q0-5-4-5Z'),
        oval('ink',9,23,2.3,5.5), oval('ink',23,23,2.3,5.5)
    ]]
];

const vehicles = [
    ['Otomobil', [
        path('coral','M3 15h4l4-7h10l6 7q3 0 3 3v5H2v-5q0-2 1-3Z'),
        path('sky','m9.5 15 3-5h7l4 5Z'), line('#fff3ee','M16 10v5',1),
        oval('cream',28,17.5,1.5,1), ...wheel(8,23), ...wheel(24,23)
    ]],
    ['Otobüs', [
        path('gold','M5 6h22q3 0 3 3v14H2V9q0-3 3-3Z'),
        path('blue','M4.5 9h23v7h-23Z'), line('#ffe7a3','M10 9v7m6-7v7m6-7v7',1),
        oval('cream',28,19,1.5,1), ...wheel(8,23), ...wheel(24,23)
    ]],
    ['Kamyon', [
        path('blue','M16 12h8l5 5v6H16Z'), path('sky','M22 13h2l4 4h-6Z'),
        path('mint','M2 7h17v15H2Z'), line('#ccfcf2','M5 10h11m-11 3h11m-11 3h11',.85),
        ...wheel(7,23), ...wheel(24,23)
    ]],
    ['Bisiklet', [
        oval('ink',7.5,22,6), oval('pearl',7.5,22,4.2), oval('ink',24.5,22,6), oval('pearl',24.5,22,4.2),
        line('#539891','M7.5 22 13 13h8l-5 9H7.5m17 0-4-13h5m-9.5 13-4-12',1.65),
        line('#595776','M10 10h5m8-1h3',1.65), oval('mint',16,22,1.5)
    ]],
    ['Uçak', [
        path('blue','M4 17l10-5h4l10 5 2 5-12-3h-4L2 22Z'),
        path('sky','m13 21 6-1 5 7v2l-8-2-8 2v-2Z'),
        path('pearl','M12.5 20V9q0-5 3.5-7 3.5 2 3.5 7v11q0 6-3.5 8-3.5-2-3.5-8Z'),
        path('blue','M13.4 10q2.6-3.5 5.2 0v3h-5.2Z')
    ]],
    ['Helikopter', [
        line('#63728d','M8 22l-2 5m11-4 2 4M3 27h20m-10-12V7M3 7h22',1.5),
        path('green','M10 13q5-2 10 2l7 2 3-3v8H18c-12 6-21-6-8-9Z'),
        path('sky','M10 14q-5 0-6 5h9v-5Z'), gloss(17,16,4,1.15)
    ]],
    ['Yelkenli', [
        line('#899bb8','M16.5 3v21',1.25), path('pearl','M15 5v15H4Z'),
        path('violet','M18 7 28 20H18Z'), path('brown','M2 22h28l-5 5q-10 3-18 0Z'),
        line('#6bb2da','M3 29q3-1.5 6 0t6 0 6 0 6 0',1.2)
    ]],
    ['Tren', [
        path('red','M2 22l3-6h15v-5h8v12H2Z'), path('blue','M6 7h14v11H6Z'),
        path('sky','M8 9h9v5H8Z'), path('ink','M5 5h16v3H5Zm18 3h4v6h-4Z'),
        ...wheel(8,24,3), ...wheel(16,24,3), ...wheel(24,24,3)
    ]],
    ['Roket', [
        path('gold','M14 24h4q2 4-2 7-4-3-2-7Z'),
        path('coral','M12 15 5 22v5l7-3Zm8 0 7 7v5l-7-3Z'),
        path('pearl','M16 2c6 4 8 13 4 22h-8c-4-9-2-18 4-22Z'),
        path('coral','M11.6 9q1.2-4.8 4.4-7 3.2 2.2 4.4 7Z'),
        oval('blue',16,14,3.2), oval('sky',16,14,2.25), gloss(15.3,13,1.3,.8)
    ]],
    ['Traktör', [
        path('lime','M5 7h12v9h10q3 0 3 3v5H5Z'), path('sky','M7 9h8v6H7Z'),
        path('ink','M4 6h14v2H4Zm19 4h2v7h-2Z'),
        ...wheel(9,22,6.4), ...wheel(25,24,4.3)
    ]],
    ['Ambulans', [
        path('pearl','M2 8h18v4h5l5 6v6H2Z'), path('sky','M21 13h3l4 5h-7Z'),
        path('red','M2 20h28v2H2Zm7-10h3v3h3v3h-3v3H9v-3H6v-3h3Z'),
        path('blue','M16 5h5v3h-5Z'), ...wheel(8,24), ...wheel(24,24)
    ]],
    ['İtfaiye aracı', [
        line('#8494af','m4 13 20-8m-19 5 18-8m-15 9-1-3m6 1-1-3m6 1-1-3m6 1-1-3',1.25),
        path('red','M2 14h16v-3h7l5 6v7H2Z'), path('sky','M21 13h3l4 5h-7Z'),
        path('pearl','M4 17h11v4H4Z'), ...wheel(8,24), ...wheel(24,24)
    ]],
    ['Motosiklet', [
        ...wheel(7,23,5.1), ...wheel(25,23,5.1), line('#8a9cbc','m25 23-5-14h5M7 23l5-8h8l-4 8Z',1.9),
        path('coral','M11 13h9q2 0 2 3l-3 4h-5l-2-4H8Z'), path('ink','M5 12h8v3H6Z'),
        oval('cream',24,12,2.1,1.35)
    ]],
    ['Denizaltı', [
        line('#63769e','M16 14V6h6',2),
        path('orange','M11 9h9v6h-9Z'), path('gold','m24 17 6-3v11l-6-3Z'),
        oval('gold',15,20,13,7), ...[8,15,22].flatMap(x => [oval('orange',x,19.5,2.8),oval('blue',x,19.5,1.9)]),
        gloss(12,15.7,5,1.6,-8)
    ]],
    ['Kepçe', [
        line('#d69333','m14 16 6-10 7 6v7',2.8), path('gold','M23 18h7l-2 5h-5Z'),
        path('gold','M4 20V10h10l4 10Z'), path('sky','M6 12h7l2 5H6Z'),
        path('ink','M6 19h13a5 5 0 0 1 0 10H6a5 5 0 0 1 0-10Z'),
        ...[6,12.5,19].map(x=>oval('pearl',x,24,2.2))
    ]],
    ['Balonlu hava aracı', [
        line('#9b745f','m12 20 2 6m6-6-2 6',1.35), path('brown','M12 25h8l-1.5 5h-5Z'),
        path('rose','M16 2c-7 0-12 4-12 9 0 6 7 12 12 12s12-6 12-12c0-5-5-9-12-9Z'),
        path('gold','M16 2c-6 3-7 12 0 21 7-9 6-18 0-21Z'),
        gloss(10,7,4,1.8,-35)
    ]],
    ['Teleferik', [
        line('#76849b','m2 9 28-6m-14 3v8',1.7),
        path('violet','M9 12h14q4 0 4 4v8q0 4-4 4H9q-4 0-4-4v-8q0-4 4-4Z'),
        path('sky','M7 16h18v6H7Z'), line('#eee5ff','M13 16v6m6-6v6',1.2),
        gloss(11,14,4.6,1.1,0)
    ]],
    ['Feribot', [
        path('cream','M10 7h12v7H10Z'), path('pearl','M5 13h21v8H5Z'),
        path('sky','M7 15h17v4H7Z'), line('#f3f8ff','M12 15v4m7-4v4',1.05),
        path('blue','M2 20h28l-5 7H7Z'), line('#6bb2da','M2 29q3-1.5 7 0t7 0 7 0 7 0',1.2)
    ]]
];

const shapes = [
    ['Daire','coral','M4 15a11.5 11.5 0 1 0 23 0 11.5 11.5 0 1 0-23 0Z'],
    ['Üçgen','gold','M14 4q1.5-2.6 3 0l12 21q1 2-1.6 2H3.5q-2.6 0-1.5-2Z'],
    ['Kare','mint','M7 4h17q3 0 3 3v17q0 3-3 3H7q-3 0-3-3V7q0-3 3-3Z'],
    ['Beşgen','rose','M14 4q1.5-1.2 3 0l10 7.3q1 .8.5 2.4l-4 12q-.4 1.2-2 1.2h-12q-1.5 0-2-1.2l-4-12q-.5-1.6.5-2.4Z'],
    ['Altıgen','blue','M9 5h13q1 0 1.6 1.1l5.8 9q.7 1.2 0 2.3l-5.8 8.5q-.6 1.1-1.6 1.1H9q-1 0-1.6-1.1l-5.8-8.5q-.7-1.1 0-2.3l5.8-9Q8 5 9 5Z'],
    ['Sekizgen','orange','M11 4h9q1 0 2 1l6 6v10l-7 7H10l-7-7V11l6-6q1-1 2-1Z'],
    ['Yıldız','gold','M14.5 3q1-2 2 0l3.2 7.1 7.8 1q2.2.3.7 1.9l-5.7 5.3 1.4 7.6q.4 2-1.5 1l-6.9-3.8-6.9 3.8q-1.9 1-1.5-1l1.4-7.6L2.8 13q-1.5-1.6.7-1.9l7.8-1Z'],
    ['Baklava','violet','M14 3.4q1.5-1.4 3 0L28 14q1.5 1.5 0 3L17 27.6q-1.5 1.4-3 0L3 17q-1.5-1.5 0-3Z'],
    ['Yarım daire','green','M2.5 22a13 13 0 0 1 26 0q0 1.5-1.8 1.5H4.3q-1.8 0-1.8-1.5Z'],
    ['Yamuk','lime','M9 5h13q1 0 1.5 1.1l5.7 18q.7 2-1.5 2H3.3q-2.2 0-1.5-2l5.7-18Q8 5 9 5Z'],
    ['Paralelkenar','sky','M10 6h18q2 0 1 2L22 24q-.5 1-2 1H2.7q-2 0-1.1-2l6.8-16q.5-1 1.6-1Z'],
    ['Oval','berry','M2 15.5a13.5 9.5 0 1 0 27 0 13.5 9.5 0 1 0-27 0Z'],
    ['Halka','red','M3 15.5a12.5 12.5 0 1 0 25 0 12.5 12.5 0 1 0-25 0Zm7 0a5.5 5.5 0 1 1 11 0 5.5 5.5 0 1 1-11 0Z'],
    ['Artı','violet','M12 3h7q1.5 0 1.5 1.5v6h6q1.5 0 1.5 1.5v7q0 1.5-1.5 1.5h-6v6q0 1.5-1.5 1.5h-7q-1.5 0-1.5-1.5v-6h-6Q3 20.5 3 19v-7q0-1.5 1.5-1.5h6v-6Q10.5 3 12 3Z'],
    ['Hilal','gold','M23 4C10-1 2 8 3 18c1 9 12 14 21 8q2-1.5 0-1.7c-12-.8-15-15-1-19Q24 4.4 23 4Z'],
    ['Ok','green','M2.5 11h14V5q0-2 2-1L29 14q1.4 1.5 0 3L18.5 27q-2 1-2-1v-6h-14Q1 20 1 18.5v-6Q1 11 2.5 11Z'],
    ['Dikdörtgen','blue','M5 7h21q3 0 3 3v11q0 3-3 3H5q-3 0-3-3V10q0-3 3-3Z'],
    ['Kalp','rose','M15.5 8q5-7.5 11-3c8 6-1 15-9.3 22q-1.7 1.4-3.4 0C5.5 20-3.5 11 4.5 5q6-4.5 11 3Z']
].map(([label, color, d]) => [label, [
    [palettes[color][2], d, 0, 'translate(.8 1.4)'],
    path(color, d)
]]);

const themes = { animals, objects, vehicles, shapes };
let nextThemeIconId = 0;

export function themeArt(pack, index) {
    const [label, layers] = themes[pack][index];
    const id = `cardart${nextThemeIconId++}-`;
    const used = new Set();
    const paint = color => {
        if (color.startsWith('#')) return color;
        used.add(color);
        return `url(#${id}${color})`;
    };
    const artwork = layers.map(([color, first, second, third, fourth, angle]) => {
        const fill = paint(color);
        if (typeof first === 'number') {
            const transform = angle ? ` transform="rotate(${angle} ${first} ${second})"` : '';
            return `<ellipse cx="${first}" cy="${second}" rx="${third}" ry="${fourth}" fill="${fill}"${transform}/>`;
        }
        if (second) return `<path d="${first}" fill="none" stroke="${fill}" stroke-width="${second}" stroke-linecap="round" stroke-linejoin="round"/>`;
        return `<path d="${first}" fill="${fill}"${third ? ` transform="${third}"` : ''}/>`;
    }).join('');
    const glossDefinition = used.delete('gloss') ?
        `<radialGradient id="${id}gloss"><stop stop-color="#fff" stop-opacity=".67"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient>` : '';
    const gradients = [...used].map(color => {
        const [light, mid, dark] = palettes[color];
        return `<radialGradient id="${id}${color}" cx=".3" cy=".22" r=".88"><stop stop-color="${light}"/><stop offset=".54" stop-color="${mid}"/><stop offset="1" stop-color="${dark}"/></radialGradient>`;
    }).join('');
    const shadow = `<radialGradient id="${id}shadow"><stop stop-color="#233456" stop-opacity=".32"/><stop offset="1" stop-color="#233456" stop-opacity="0"/></radialGradient>`;
    return {
        label,
        svg: `<svg viewBox="0 0 32 32" aria-hidden="true"><defs>${shadow}${glossDefinition}${gradients}</defs><ellipse cx="16" cy="28.2" rx="14" ry="2.9" fill="url(#${id}shadow)"/><g fill-rule="evenodd">${artwork}</g></svg>`
    };
}
