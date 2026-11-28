// Where the planets really are: heliocentric ecliptic longitudes from the
// Keplerian elements in NASA/JPL's "Approximate Positions of the Planets"
// (E. M. Standish, Table 1, valid 1800–2050; error under a degree for the
// planets, which is far below what the orrery can show).
// https://ssd.jpl.nasa.gov/planets/approx_pos.html
//
// Each element is [value at J2000, change per Julian century]:
// a (AU), e, I (deg), L mean longitude (deg), ϖ longitude of perihelion (deg),
// Ω longitude of the ascending node (deg).

const ELEMENTS = {
  mercury: [[0.38709927, 0.00000037], [0.20563593, 0.00001906], [7.00497902, -0.00594749], [252.2503235, 149472.67411175], [77.45779628, 0.16047689], [48.33076593, -0.12534081]],
  venus: [[0.72333566, 0.0000039], [0.00677672, -0.00004107], [3.39467605, -0.0007889], [181.9790995, 58517.81538729], [131.60246718, 0.00268329], [76.67984255, -0.27769418]],
  earth: [[1.00000261, 0.00000562], [0.01671123, -0.00004392], [-0.00001531, -0.01294668], [100.46457166, 35999.37244981], [102.93768193, 0.32327364], [0, 0]],
  mars: [[1.52371034, 0.00001847], [0.0933941, 0.00007882], [1.84969142, -0.00813131], [-4.55343205, 19140.30268499], [-23.94362959, 0.44441088], [49.55953891, -0.29257343]],
  jupiter: [[5.202887, -0.00011607], [0.04838624, -0.00013253], [1.30439695, -0.00183714], [34.39644051, 3034.74612775], [14.72847983, 0.21252668], [100.47390909, 0.20469106]],
  saturn: [[9.53667594, -0.0012506], [0.05386179, -0.00050991], [2.48599187, 0.00193609], [49.95424423, 1222.49362201], [92.59887831, -0.41897216], [113.66242448, -0.28867794]],
  uranus: [[19.18916464, -0.00196176], [0.04725744, -0.00004397], [0.77263783, -0.00242939], [313.23810451, 428.48202785], [170.9542763, 0.40805281], [74.01692503, 0.04240589]],
  neptune: [[30.06992276, 0.00026291], [0.00859048, 0.00005105], [1.77004347, 0.00035372], [-55.12002969, 218.45945325], [44.96476227, -0.32241464], [131.78422574, -0.00508664]],
};

const DEG = Math.PI / 180;
const J2000_MS = Date.UTC(2000, 0, 1, 12, 0, 0);
const DAY_MS = 86_400_000;

function normalizeDegrees(value) {
  return ((value % 360) + 360) % 360;
}

function solveKepler(meanAnomaly, eccentricity) {
  let eccentric = meanAnomaly + eccentricity * Math.sin(meanAnomaly);

  for (let step = 0; step < 8; step += 1) {
    eccentric -= (eccentric - eccentricity * Math.sin(eccentric) - meanAnomaly) / (1 - eccentricity * Math.cos(eccentric));
  }

  return eccentric;
}

// Heliocentric ecliptic longitude (degrees, 0 = vernal equinox) at a time.
export function heliocentricLongitude(planetId, timeMs) {
  const elements = ELEMENTS[planetId];

  if (!elements) {
    return null;
  }

  const centuries = (timeMs - J2000_MS) / DAY_MS / 36525;
  const [a, e, inclination, meanLongitude, perihelion, node] = elements.map(
    ([value, rate]) => value + rate * centuries,
  );
  const argumentOfPerihelion = (perihelion - node) * DEG;
  const meanAnomaly = normalizeDegrees(meanLongitude - perihelion) * DEG;
  const eccentric = solveKepler(meanAnomaly, e);

  const xOrbit = a * (Math.cos(eccentric) - e);
  const yOrbit = a * Math.sqrt(1 - e * e) * Math.sin(eccentric);
  const cosW = Math.cos(argumentOfPerihelion);
  const sinW = Math.sin(argumentOfPerihelion);
  const cosO = Math.cos(node * DEG);
  const sinO = Math.sin(node * DEG);
  const cosI = Math.cos(inclination * DEG);

  const x = (cosW * cosO - sinW * sinO * cosI) * xOrbit + (-sinW * cosO - cosW * sinO * cosI) * yOrbit;
  const y = (cosW * sinO + sinW * cosO * cosI) * xOrbit + (-sinW * sinO + cosW * cosO * cosI) * yOrbit;

  return normalizeDegrees(Math.atan2(y, x) / DEG);
}

// The Moon's geocentric ecliptic longitude (degrees), to about a degree:
// mean longitude plus the largest periodic term.
export function moonLongitude(timeMs) {
  const days = (timeMs - J2000_MS) / DAY_MS;
  const meanLongitude = 218.316 + 13.176396 * days;
  const meanAnomaly = (134.963 + 13.064993 * days) * DEG;
  return normalizeDegrees(meanLongitude + 6.289 * Math.sin(meanAnomaly));
}
