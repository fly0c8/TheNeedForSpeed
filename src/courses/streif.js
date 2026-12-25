// The Streif, Hahnenkamm, Kitzbühel.
//
// Published figures used here: start 1665 m, finish 805 m, length 3312 m, gradients of
// 51 % (Startschuss), 85 % (Mausefalle), ~72 % (Steilhang), 2 % (flattest), 69 % (Hausbergkante),
// 68 % (Zielschuss), and the distances at which the named sections begin.
// Turn radii and the cross slope are a reconstruction from descriptions, not a land survey.
//
// To add another race, copy this file, change the tables, and list it in courses/index.js.
export default {
  id: 'streif',
  name: 'Streif',
  event: 'Hahnenkamm Race',
  place: 'Kitzbühel, Austria',
  startAltitude: 1665,
  finishAltitude: 805,
  length: 3312,
  runout: 190,
  startHeading: -38, // degrees, 0 = north, positive = east
  record: 111.58,
  recordNote: 'Course record 1:51.58 (1997)',
  qualifyTime: 128,
  air: 1.09, // density, kg/m³
  seed: 1931,

  // [distance along the slope (m), gradient (%)]
  gradient: [
    [-40, 2], [0, 6], [9, 51], [118, 51], [142, 40], [158, 40], [182, 85], [200, 85], [282, 14],
    [312, 14], [345, 22], [430, 22], [480, 38], [520, 72], [630, 68], [690, 48], [752, 14],
    [850, 11], [930, 13], [1040, 9], [1160, 6], [1250, 5], [1286, 3], [1308, 45], [1440, 36], [1535, 30],
    [1580, 11], [1603, 9], [1626, 53], [1672, 46], [1712, 22], [1830, 23], [1905, 16], [2035, 19],
    [2075, 39], [2140, 25], [2260, 15], [2330, 19], [2420, 31], [2530, 25], [2588, 16], [2611, 15],
    [2638, 69], [2662, 68], [2730, 18], [2790, 21], [2880, 25], [2922, 68], [3030, 68], [3098, 14],
    [3140, 16], [3182, 10], [3203, 9], [3222, 36], [3264, 32], [3312, 6], [3345, 3], [3400, -4], [3510, -10],
  ],

  // [from (m), to (m), change of direction in degrees, positive = right]
  turns: [
    [262, 334, -50],    // left out of the Mausefalle
    [338, 446, 106],    // Karussell
    [456, 526, -52],    // into the Steilhang
    [562, 706, 82],     // Steilhang, the long right-hander
    [762, 850, -20],
    [900, 1140, -34],
    [1236, 1290, 22],   // jump right into the Alte Schneise
    [1330, 1540, -30],
    [1640, 1706, 38],   // after the Seidlalm jump
    [1722, 1806, -52],
    [1862, 1996, 92],   // Seidlalmkurve
    [2110, 2290, -20],
    [2342, 2424, -54],  // Oberhausberg
    [2438, 2520, 58],
    [2532, 2598, -26],
    [2622, 2652, 14],   // Hausbergkante
    [2684, 2764, -68],  // the hard left into the traverse
    [2862, 2950, 62],   // into the Zielschuss
    [3090, 3190, -8],
  ],

  // [distance, cross slope]; negative = falls away to the right
  crossSlope: [
    [0, 0], [270, 0], [300, 0.06], [336, 0], [372, -0.14], [430, -0.12], [456, 0], [500, 0.05], [570, 0.02],
    [620, 0.1], [700, 0.08], [750, 0], [900, 0.03], [1280, 0], [1360, -0.1], [1520, -0.08], [1580, 0],
    [1690, -0.05], [1760, 0.07], [1860, 0], [1930, -0.1], [2000, -0.05], [2060, 0], [2370, 0.08],
    [2430, 0], [2480, -0.08], [2560, 0.04], [2610, 0], [2690, 0.06], [2736, -0.02], [2768, -0.28],
    [2856, -0.29], [2905, -0.12], [2960, 0], [3312, 0],
  ],

  // [distance, metres from the racing line to the left net, ... to the right net]
  width: [
    [-40, 7, 7], [10, 8, 8], [150, 13, 13], [230, 18, 18], [300, 21, 21], [380, 25, 18], [480, 17, 20],
    [600, 23, 18], [720, 17, 14], [780, 9, 10], [900, 13, 13], [1250, 16, 15], [1330, 20, 20], [1560, 20, 20],
    [1640, 20, 20], [1780, 19, 21], [1930, 24, 18], [2050, 18, 18], [2280, 18, 18], [2400, 18, 21],
    [2490, 21, 18], [2610, 15, 15], [2700, 17, 24], [2800, 15, 21], [2900, 24, 20], [3040, 25, 25],
    [3200, 23, 23], [3312, 24, 24], [3370, 34, 34], [3510, 38, 38],
  ],

  // [from, to, height of the bumps in metres]
  bumps: [
    [60, 150, 0.03], [285, 440, 0.045], [520, 700, 0.05], [760, 1240, 0.022], [1320, 1530, 0.05],
    [1650, 2000, 0.045], [2080, 2300, 0.03], [2340, 2590, 0.045], [2740, 2870, 0.075], [2930, 3060, 0.04],
  ],

  // [from, to, 0..1]: polished ice, less grip
  ice: [[330, 450, 0.35], [510, 712, 1], [1640, 1800, 0.4], [2345, 2600, 0.45], [2690, 2780, 0.35], [2765, 2900, 0.85]],

  sections: [
    { s: 0, name: 'Startschuss', info: '51 % · 0 to 100 km/h in 8 seconds', diff: 2 },
    { s: 152, name: 'Mausefalle', info: '85 % · the steepest drop, jumps up to 80 m', diff: 3 },
    { s: 330, name: 'Karussell', info: 'Compression turn · up to 3.1 g', diff: 3 },
    { s: 505, name: 'Steilhang', info: '72 % · bare ice, falling away to the net', diff: 3 },
    { s: 748, name: 'Brückenschuss', info: 'The narrowest stretch · carry your speed', diff: 1 },
    { s: 853, name: 'Gschöss', info: '650 m glide · stay in the tuck', diff: 1 },
    { s: 1286, name: 'Alte Schneise', info: '45 % · sidehill through the forest', diff: 2 },
    { s: 1590, name: 'Seidlalm', info: 'Blind jump at the halfway point', diff: 2 },
    { s: 2039, name: 'Lärchenschuss', info: 'Second glide · between the larches', diff: 1 },
    { s: 2335, name: 'Oberhausberg', info: 'Quick direction changes', diff: 2 },
    { s: 2608, name: 'Hausbergkante', info: '69 % · jump, compression, hard left', diff: 3 },
    { s: 2756, name: 'Querfahrt', info: 'Icy, rough traverse · hold the height', diff: 3 },
    { s: 2906, name: 'Zielschuss', info: '68 % · up to 145 km/h', diff: 2 },
    { s: 3186, name: 'Zielsprung', info: 'The last jump', diff: 2 },
  ],

  splits: [520, 1290, 2050, 2700],
  speedTraps: [{ s: 1420, name: 'Alte Schneise' }, { s: 3070, name: 'Zielschuss' }],
  jumps: [160, 1289, 1606, 2614, 3205],

  // [distance, shift of the gate from the racing line (m, positive = right), width]
  gates: [
    [62, 0], [126, 0], [250, 0], [296, -1], [352, 1.5], [396, 1.5], [440, 1], [488, -1], [548, 0], [598, 1],
    [650, 1.5], [704, 1], [770, 0], [850, 0], [930, 0], [1020, 0], [1110, 0], [1200, 0], [1272, 0], [1356, 0], [1430, -0.5],
    [1510, -0.5], [1582, 0], [1666, 1], [1716, 0], [1764, -1.5], [1836, 0], [1896, 1.5], [1948, 1.5], [2010, 0],
    [2090, 0], [2180, 0], [2270, 0], [2334, 0], [2384, -1.5], [2432, 0], [2480, 1.5], [2530, 0], [2572, -0.5],
    [2604, 0], [2668, 0.5], [2722, 1.5, 11], [2788, 0.5, 12], [2846, 0], [2900, 1.5], [2958, 0.5], [3050, 0], [3130, 0],
    [3194, 0], [3276, 0],
  ].map(([s, shift, width = 10]) => ({ s, shift, width })),

  // ---- Everything around the piste --------------------------------------------------------
  winText: 'You win the Hahnenkamm!',
  splitNames: ['Steilhang', 'Alte Schneise', 'Lärchenschuss', 'Hausberg'],
  maxGradient: 0.85,
  expectedTop: 160, // km/h, upper limit in the tests

  world: {
    gateText: 'STREIF', bibText: 'KITZBÜHEL',
    banners: ['STREIF', 'HAHNENKAMM', 'KITZBÜHEL', '1665 m'],
    startSign: 'HAHNENKAMM · 1665 m',
    finishSign: ['HAHNENKAMM RACE', 'KITZBÜHEL', '1665 m → 805 m'],
    flag: 'AUT',
    // Landscape: [base height, relief] of the home mountain and of the far side of the valley
    far: { home: [560, 760], opposite: [90, 1580] },

    // Trackside TV cameras: [distance, side, height]
    tv: [[34, 1, 2.2], [120, -1, 3], [252, 1, 2.6], [330, -1, 6], [430, -1, 5], [540, 1, 5], [690, 1, 4], [748, -1, 2.2], [860, 1, 3.5], [1060, -1, 2.6], [1240, 1, 3], [1340, -1, 3], [1530, 1, 5], [1652, -1, 2.4], [1770, 1, 4.5], [1900, 1, 4], [2020, -1, 4], [2170, 1, 3], [2320, -1, 3.5], [2440, 1, 4.5], [2560, -1, 4], [2690, 1, 6], [2800, 1, 5], [2900, 1, 5], [3000, -1, 7], [3110, 1, 3.4], [3240, -1, 2.6], [3335, 1, 3.4], [3420, -1, 5]],
    // How loud the spectators are: [from, to, 0..1]
    crowdZones: [[-20, 150, 0.35], [170, 440, 0.45], [600, 740, 0.25], [1560, 1700, 0.55], [1880, 2000, 0.3], [2560, 2860, 0.5], [2890, 3230, 0.85], [3230, 3500, 1]],
    // Spectators: [from, to, side, depth, number]
    crowd: [
      [20, 150, -1, 8, 90], [170, 330, 1, 10, 120], [340, 440, -1, 8, 90], [600, 740, 1, 5, 60],
      [1560, 1700, -1, 16, 200], [1880, 2000, -1, 10, 90], [2560, 2660, 1, 10, 110], [2700, 2860, -1, 9, 110],
      [2890, 3225, -1, 26, 620], [2960, 3225, 1, 22, 520], [3375, 3470, -1, 10, 200], [3375, 3470, 1, 10, 200],
    ],
    stands: [3262, 3330],
    flags: [3225, 3400],
    tallNets: [[150, 760], [1300, 2010], [2600, 3080]],
    // Advertising boards: [from, to, side]
    boards: [[20, 70, 1], [175, 260, -1], [300, 330, 1], [350, 430, -1], [560, 730, -1], [770, 830, 1], [880, 930, -1], [1040, 1090, 1], [1230, 1280, -1], [1340, 1380, 1], [1470, 1530, -1], [1650, 1700, -1], [1740, 1790, 1], [1880, 1990, -1], [2110, 2150, 1], [2260, 2310, -1], [2355, 2410, 1], [2445, 2500, -1], [2630, 2660, -1], [2690, 2760, 1], [2880, 2940, -1], [3000, 3370, -1], [3000, 3370, 1]],
    // How densely the forest stands left and right of the nets: [distance, 0..1]
    forestLeft: [[-60, 0.1], [120, 0.15], [260, 0.5], [500, 0.9], [760, 1], [1300, 1], [1560, 0.5], [1640, 0.1], [1980, 0.1], [2080, 0.55], [2330, 0.7], [2560, 0.6], [2640, 0.25], [2760, 0.45], [2900, 0.3], [3000, 0.02]],
    forestRight: [[-60, 0.1], [120, 0.3], [330, 0.8], [700, 1], [1300, 1], [1580, 0.7], [1680, 0.3], [2000, 0.35], [2100, 0.7], [2400, 0.9], [2600, 0.6], [2700, 0.12], [2900, 0.05], [3010, 0.02]],
    larches: [2060, 2420],
    // [distance, offset, width, height, length, rotation]
    huts: [
      [-22, -27, 12, 7, 16, 2.4], [-18, 30, 16, 9, 20, -2.1],     // summit lodge
      [1625, -44, 13, 7, 17, 2.6], [1672, -50, 8, 5, 10, 1.9],    // Seidlalm
      [1010, 40, 7, 4.5, 9, -1.5], [2215, -42, 7, 4.5, 8, 1.7], [2990, -48, 10, 6, 13, 1.4],
    ],
    cameraTowers: [[205, 25], [455, -26], [735, 20], [1595, 26], [2598, 22], [2790, 27], [3105, -31]],
    town: { walls: [0xf1e6d2, 0xf6efe2, 0xe9c9a4, 0xdfe4e6, 0xf0d9b8, 0xe8b7a0], churches: [[330, -70, 27, false], [380, -10, 24, true]] },
    gondola: { from: [3240, 150], to: [20, 95] },
  },
};
