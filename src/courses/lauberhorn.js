// The Lauberhorn, Wengen.
//
// Published figures used here: start 2315 m, finish 1287 m, length 4480 m, 87 % (41°) at the
// Hundschopf, the order, altitude, intermediate time and turn direction of the named sections,
// the Alpweg being about 3 m wide and the railway underpass about 9 m.
// The distances of the sections are not published. They are worked out from altitude and
// intermediate time. Turn radii and cross slopes are a reconstruction, not a land survey.
export default {
  id: 'lauberhorn',
  name: 'Lauberhorn',
  event: 'Lauberhorn Race',
  place: 'Wengen, Switzerland',
  startAltitude: 2315,
  finishAltitude: 1287,
  length: 4480,
  runout: 200,
  startHeading: 212, // degrees, 0 = north, positive = east
  record: 142.58,
  recordNote: 'Course record 2:22.58 (2025)',
  qualifyTime: 165,
  air: 1.02, // density, kg/m³; thinner than on the Streif, the course lies 560 m higher
  seed: 1930,

  // [distance along the slope (m), gradient (%)]
  gradient: [
    [-40, 2], [0, 8], [14, 27.1], [70, 19.2], [200, 21.5], [300, 31.8], [420, 38.6], [490, 31.8], [504, 18], [514, 56], [560, 43],
    [640, 19.7], [707, 23.7], [800, 35.9], [900, 33.8], [1000, 33.8], [1056, 25.8], [1090, 8.3], [1150, 4.1], [1238, 6.6], [1320, 9.3], [1400, 11.2],
    [1470, 9], [1508, 9.5], [1518, 87], [1536, 87], [1550, 66], [1580, 44], [1640, 14.9], [1674, 7], [1686, 46], [1712, 34], [1750, 7.6],
    [1811, 8.5], [1900, 27.4], [1955, 27.4], [2050, 20], [2110, 13.9], [2132, 12], [2230, 32.8], [2262, 17], [2274, 48], [2310, 42], [2350, 2.5],
    [2393, 2.5], [2430, 13.7], [2560, 17.7], [2700, 16.4], [2850, 20.2], [2960, 25.3], [3080, 38], [3193, 45.5], [3280, 34.8], [3420, 31.5], [3520, 23.2],
    [3600, 12.4], [3648, 7.5], [3780, 9.9], [3856, 8.8], [3868, 48], [3905, 40], [3930, 25.8], [4000, 19.9], [4082, 12.9], [4150, 10.6], [4214, 15],
    [4300, 40.7], [4378, 41.9], [4390, 74], [4416, 74], [4440, 41], [4465, 17.8], [4480, 8], [4520, 2], [4580, -4], [4680, -10],
  ],

  // [from (m), to (m), change of direction in degrees, positive = right]
  turns: [
    [60, 270, 44],       // the long right-hander after the start
    [310, 470, -24],
    [720, 830, 24],      // Traversenschuss
    [870, 1000, -22],
    [1034, 1140, -50],   // sharp left into the traverse
    [1216, 1388, 74],    // Panoramakurve
    [1396, 1446, -22],   // the tight S before the Hundschopf
    [1450, 1504, 26],
    [1560, 1660, -50],   // turning left after the landing
    [1698, 1770, 36],    // Minschkante
    [1800, 1946, 96],    // Canadian Corner
    [1980, 2090, -18],
    [2108, 2176, 74],    // Kernen-S, right ...
    [2190, 2258, -74],   // ... and left, with the bridge in between
    [2462, 2570, 30],    // Langentrejen
    [2614, 2734, -36],
    [2780, 2894, 38],
    [2940, 3040, -32],
    [3070, 3130, 30],
    [3138, 3230, -38],   // left into the Haneggschuss
    [3630, 3720, -30],   // Seilersboden
    [3734, 3826, 32],
    [3830, 3900, 24],    // Silberhornsprung, in a right turn
    [3924, 3996, -32],   // Wegscheide
    [4002, 4070, 30],
    [4080, 4190, -10],
    [4198, 4282, 54],    // Ziel-S
    [4286, 4374, -54],
  ],

  // [distance, cross slope]; negative = falls away to the right
  crossSlope: [
    [0, 0], [120, 0.04], [300, 0], [700, 0.03], [900, -0.03], [1030, 0], [1060, 0.05], [1130, -0.14], [1220, -0.12],
    [1290, 0.03], [1390, 0], [1500, 0], [1570, 0.04], [1660, 0], [1740, 0.05], [1800, 0.07], [1860, 0.13], [1930, 0.08],
    [1970, 0], [2110, 0], [2150, -0.10], [2182, 0], [2216, 0.10], [2260, 0], [2500, -0.05], [2670, 0.06], [2840, -0.06],
    [2990, 0.05], [3100, -0.05], [3180, 0.08], [3260, 0], [3670, 0.06], [3775, -0.06], [3840, 0], [3960, 0.03], [4030, -0.05],
    [4100, 0], [4240, 0.05], [4284, 0], [4324, -0.04], [4380, 0], [4480, 0],
  ],

  // [distance, metres from the racing line to the left net, ... to the right net]
  width: [
    [-40, 7, 7], [10, 9, 9], [120, 18, 18], [400, 22, 22], [600, 24, 24], [900, 24, 24], [1050, 20, 24], [1160, 16, 20],
    [1300, 22, 16], [1400, 14, 14], [1480, 9, 9], [1512, 8, 8], [1545, 12, 14], [1610, 20, 18], [1690, 15, 15],
    [1760, 20, 17], [1870, 24, 18], [1940, 13, 12], [1975, 5.2, 5.2], [2085, 5.2, 5.2], [2126, 10, 9], [2150, 11, 10], [2176, 6.5, 6.5],
    [2192, 6.5, 6.5], [2218, 10, 11], [2262, 12, 12], [2330, 11, 11], [2374, 4.9, 4.9], [2412, 4.9, 4.9], [2450, 12, 12], [2560, 17, 17],
    [3080, 17, 17], [3180, 19, 21], [3300, 23, 23], [3600, 22, 22], [3820, 18, 18], [3900, 18, 18], [4060, 14, 14],
    [4180, 15, 15], [4240, 19, 17], [4320, 18, 19], [4400, 22, 22], [4480, 24, 24], [4530, 34, 34], [4680, 38, 38],
  ],

  // [from, to, height of the bumps in metres]
  bumps: [
    [80, 480, 0.03], [560, 1040, 0.045], [1110, 1230, 0.055], [1240, 1480, 0.03], [1590, 1930, 0.045], [2110, 2360, 0.03],
    [2450, 3080, 0.028], [3200, 3560, 0.045], [3640, 3830, 0.03], [3910, 4070, 0.06], [4076, 4200, 0.075], [4204, 4380, 0.045],
  ],

  // [from, to, 0..1]: polished ice, less grip
  ice: [[1040, 1220, 0.35], [1400, 1510, 0.3], [1560, 1660, 0.35], [1800, 1940, 0.55], [2120, 2250, 0.4], [3930, 4070, 0.35], [4200, 4400, 0.85]],

  sections: [
    { s: 0, name: 'Start', info: 'The longest downhill of the World Cup', diff: 1 },
    { s: 490, name: 'Russisprung', info: 'First big jump · 40 to 50 m', diff: 2 },
    { s: 707, name: 'Traversenschuss', info: 'Fast rolls · up to 130 km/h', diff: 2 },
    { s: 1056, name: 'Traverse', info: 'Sharp left, then falling away to the right', diff: 2 },
    { s: 1238, name: 'Panoramakurve', info: 'The long right-hander', diff: 2 },
    { s: 1410, name: 'Hundschopf', info: '87 % · jump over the rock nose', diff: 3 },
    { s: 1660, name: 'Minschkante', info: 'Blind roll, then right', diff: 3 },
    { s: 1800, name: 'Canadian Corner', info: 'Falls away to the outside', diff: 3 },
    { s: 1955, name: 'Alpweg', info: 'A narrow farm track · stay in the tuck', diff: 2 },
    { s: 2116, name: 'Kernen-S', info: 'Brake! Right, bridge, left', diff: 3 },
    { s: 2258, name: 'Wasserstation', info: 'Short drop, then under the railway', diff: 2 },
    { s: 2430, name: 'Langentrejen', info: 'The long glide', diff: 1 },
    { s: 3150, name: 'Haneggschuss', info: 'The fastest stretch · up to 150 km/h', diff: 2 },
    { s: 3630, name: 'Seilersboden', info: 'Left and right on the flat', diff: 1 },
    { s: 3848, name: 'Silberhornsprung', info: 'Jump in a right turn', diff: 3 },
    { s: 3916, name: 'Wegscheide', info: 'Rough turns through the forest', diff: 2 },
    { s: 4078, name: 'Österreicherloch', info: 'Rolls and dips', diff: 2 },
    { s: 4200, name: 'Ziel-S', info: 'Ice, and tired legs', diff: 3 },
    { s: 4376, name: 'Zielschuss', info: 'The last drop', diff: 3 },
  ],

  splits: [1066, 1682, 2420, 3600],
  splitNames: ['Traverse', 'Minschkante', 'Wasserstation', 'Haneggschuss'],
  speedTraps: [{ s: 1000, name: 'Traversenschuss' }, { s: 3530, name: 'Haneggschuss' }],
  jumps: [505, 1512, 1678, 2266, 3860, 4384],

  // [distance, shift of the gate from the racing line (m, positive = right), width]
  gates: [
    [60, 0], [120, 1], [200, 1], [270, 0.5], [340, -0.5], [410, -0.5], [480, 0], [600, 0], [690, 0], [770, 1], [850, 0],
    [930, -1], [1010, 0], [1062, -1], [1104, -1.5], [1170, 0], [1230, 0], [1280, 1.5], [1332, 1.5], [1380, 0.5], [1422, -1],
    [1476, 1], [1504, 0, 9], [1586, -1], [1628, -1.5], [1668, 0], [1726, 1.5], [1782, 0], [1838, 1.5], [1890, 1.5], [1944, 0.5, 9],
    [2000, 0, 8], [2060, 0, 8], [2112, 0], [2150, 1.5, 9], [2183, 0, 9], [2216, -1.5, 9], [2258, 0], [2340, 0], [2440, 0], [2516, 1],
    [2590, 0], [2674, -1], [2756, 0], [2838, 1], [2916, 0], [2990, -1], [3056, 0], [3100, 1], [3176, -1], [3250, 0], [3350, 0],
    [3450, 0], [3550, 0], [3628, 0], [3674, -1], [3724, 0], [3776, 1], [3848, 0.5], [3916, 0.5], [3960, -1], [4032, 1], [4080, 0],
    [4140, 0], [4200, 0], [4244, 1.5], [4284, 0], [4326, -1.5], [4370, 0], [4456, 0],
  ].map(([s, shift, width = 10]) => ({ s, shift, width })),

  // Ground beside the nets: [distance, half width, height], negative = gully
  earth: [[2184, 13, -7], [2393, 9, 6]],

  // ---- Everything around the piste --------------------------------------------------------
  winText: 'You win the Lauberhorn!',
  maxGradient: 0.87,
  expectedTop: 168, // km/h, upper limit in the tests

  world: {
    gateText: 'WENGEN', bibText: 'LAUBERHORN',
    banners: ['LAUBERHORN', 'WENGEN', 'JUNGFRAU', '2315 m'],
    startSign: 'LAUBERHORN · 2315 m',
    finishSign: ['LAUBERHORN RACE', 'WENGEN', '2315 m → 1287 m'],
    flag: 'SUI',
    sun: { azimuth: 196, height: 0.6 },
    far: {
      home: [1000, 420], opposite: [-250, 1500],
      // Wetterhorn side, Eiger, Mönch, Jungfrau, Lauterbrunnen Breithorn: [bearing, distance, height above the finish]
      ridge: [[70, 6900, 1500], [90, 5500, 1850], [97, 5300, 2680], [107, 5500, 2230], [119, 5400, 2820], [138, 5700, 2120], [155, 5500, 2870], [166, 6000, 2250], [180, 7200, 2650], [200, 8400, 2500], [216, 8800, 1700]],
    },

    // Trackside TV cameras: [distance, side, height]
    tv: [
      [34, 1, 2.2], [150, 1, 4], [300, -1, 4], [440, 1, 4], [556, -1, 2.6], [690, 1, 5], [850, -1, 4], [1010, 1, 5], [1120, 1, 4],
      [1240, -1, 4], [1370, -1, 5], [1480, 1, 3], [1580, 1, 4], [1700, -1, 3], [1800, 1, 4], [1910, -1, 6], [2030, 1, 3], [2130, -1, 3.5],
      [2200, 1, 3.5], [2290, -1, 3], [2362, 1, 2.6], [2450, -1, 2.6], [2600, 1, 4], [2760, -1, 4], [2920, 1, 4], [3060, -1, 4], [3220, 1, 5],
      [3400, -1, 3], [3560, 1, 4], [3720, 1, 4], [3830, -1, 3], [3915, 1, 3], [4010, -1, 4], [4140, 1, 3], [4240, -1, 5], [4340, 1, 5],
      [4440, -1, 3.4], [4510, 1, 3.4], [4600, -1, 5],
    ],
    // How loud the spectators are: [from, to, 0..1]
    crowdZones: [[-20, 120, 0.3], [480, 620, 0.25], [1380, 1940, 0.85], [2100, 2430, 0.6], [3840, 3960, 0.4], [4180, 4400, 0.8], [4400, 4700, 1]],
    // Spectators: [from, to, side, depth, number]
    crowd: [
      [15, 110, -1, 8, 70], [500, 610, 1, 12, 70], [1100, 1220, -1, 12, 60], [1390, 1500, -1, 10, 110], [1530, 1700, 1, 34, 620], [1700, 1800, -1, 22, 260],
      [1790, 1940, -1, 30, 460], [2120, 2170, -1, 14, 130], [2200, 2260, 1, 14, 150], [2270, 2360, -1, 12, 140], [2420, 2500, 1, 10, 80],
      [3160, 3260, -1, 10, 70], [3840, 3930, 1, 12, 130], [4080, 4200, -1, 10, 80], [4206, 4290, -1, 22, 260], [4290, 4400, 1, 24, 380], [4380, 4450, -1, 20, 260],
      [4540, 4640, -1, 10, 220], [4540, 4640, 1, 10, 220],
    ],
    stands: [4500],
    flags: [4400, 4560],
    tallNets: [[1040, 1240], [1390, 1960], [2110, 2360], [3190, 3280], [3630, 4080], [4190, 4440]],
    // Advertising boards: [from, to, side]
    boards: [
      [20, 70, 1], [180, 250, -1], [430, 480, 1], [540, 620, -1], [780, 830, -1], [960, 1030, 1], [1070, 1140, 1], [1270, 1370, -1], [1400, 1440, 1],
      [1570, 1650, 1], [1690, 1760, -1], [1830, 1930, -1], [2130, 2165, -1], [2204, 2250, 1], [2280, 2350, -1], [2450, 2500, 1], [2620, 2690, 1],
      [2800, 2870, -1], [3080, 3120, -1], [3160, 3230, 1], [3380, 3440, -1], [3640, 3700, 1], [3740, 3800, -1], [3870, 3910, -1], [3940, 3990, 1],
      [4210, 4280, -1], [4296, 4360, 1], [4400, 4560, -1], [4400, 4560, 1],
    ],
    // How densely the forest stands left and right of the nets: [distance, 0..1]. Bare alp at the top.
    forestLeft: [[-60, 0], [1900, 0], [1990, 0.12], [2300, 0.1], [2450, 0.3], [2650, 0.65], [3000, 0.8], [3160, 0.5], [3400, 0.6], [3640, 0.7], [3880, 1], [4080, 1], [4200, 0.4], [4300, 0.2], [4420, 0.02]],
    forestRight: [[-60, 0], [1960, 0], [2080, 0.15], [2300, 0.08], [2500, 0.35], [2700, 0.8], [3060, 0.9], [3200, 0.6], [3450, 0.45], [3640, 0.8], [3880, 1], [4100, 1], [4240, 0.35], [4400, 0.02]],
    treeline: 520,
    // [distance, offset, width, height, length, rotation]
    huts: [
      [-20, 28, 9, 5.5, 12, -2.2],
      [2070, 46, 15, 9, 24, -1.4], [2020, -40, 8, 5, 10, 1.7],            // Wengernalp
      [2300, 34, 8, 5, 10, -1.6],                                       // water station
      [2560, -44, 7, 4.5, 9, 1.6], [2930, 45, 7, 4.5, 8, -1.7], [3330, -46, 8, 5, 10, 1.5], [3700, 46, 7, 4.5, 9, -1.5],
      [4250, 47, 10, 6, 12, -1.6], [4420, -48, 11, 7, 13, 1.4], [4390, 49, 10, 6.5, 13, -1.4],
    ],
    cameraTowers: [[520, 28], [1090, 28], [1530, -16], [1790, 21], [2240, -16], [3300, 28], [3890, -23], [4300, -23]],
    town: { walls: [0x8a5a35, 0x7a4a2a, 0x9a6a42, 0xf1e6d2, 0x6b4226, 0xe9dcc4], churches: [[400, -60, 20, false]] },
    // Rocks beside the piste: [distance, offset from the net, side, size]
    rocks: [
      [1494, 1.5, -1, 3.5], [1500, 2.2, 1, 4], [1507, 1.6, -1, 6], [1512, 1.8, 1, 6.5], [1517, 3, -1, 7], [1521, 3.2, 1, 7.5], [1527, 6, -1, 6], [1531, 7, 1, 7],
      [1514, 11, -1, 9], [1518, 13, 1, 10], [1540, 10, -1, 5], [1684, 5, -1, 4], [1690, 9, -1, 6], [1688, 6, 1, 4.5], [2278, 5, 1, 4], [2284, 8, 1, 5], [2280, 6, -1, 4],
      [1000, 16, 1, 5], [640, 20, -1, 6], [4386, 6, -1, 3.5], [4392, 8, 1, 4],
    ],
    bridges: [[2175, 2193]],
    railway: { s: 2393, reach: 300 },   // cog railway crossing above the piste
  },
};
